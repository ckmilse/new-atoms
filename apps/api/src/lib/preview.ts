import { PREVIEW_STORAGE_RUNTIME } from "./preview-storage-runtime.js";
import { build } from "esbuild";
import { createRequire } from "node:module";
import { createHash, randomBytes } from "node:crypto";
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { dirname, join, posix } from "node:path";
import { z } from "zod";

const MAX_SOURCE_PATH_CHARS = 160;
const MAX_IMAGE_BYTES = 1024 * 1024;
const MAX_PROJECT_IMAGE_BYTES = 5 * MAX_IMAGE_BYTES;
const MAX_TOOL_BATCH_FILES = 20;
const MAX_SOURCE_FILE_CHARS = 50_000;
const MAX_READ_RESULT_CHARS = 120_000;
const MAX_PROJECT_SOURCE_FILES = 40;
const MAX_PROJECT_SOURCE_CHARS = 250_000;
const PREVIEW_NONCE_BYTES = 18;
const MESSAGES = {
  "imageQuota": "项目图片总大小不能超过 5 MB",
  "readQuota": "一次读取的源码过大",
  "sourceQuota": "项目源码超出预览限额",
  "requiredEntry": "不能删除模板入口",
  "unknownTool": "未知文件工具"
} as const;

const require = createRequire(import.meta.url);
const dependencies = new Map(
  ["react", "react/jsx-runtime", "react-dom", "react-dom/client"].map((name) => [name, require.resolve(name)]),
);
const editable = z.string().max(MAX_SOURCE_PATH_CHARS).regex(/^src\/(?:[\w-]+\/)*[\w-]+\.(?:tsx?|css)$/)
  .refine((path) => path !== "src/main.tsx");
const required = new Set(["src/App.tsx", "src/styles.css"]);
const entry = 'import React from "react"; import {createRoot} from "react-dom/client"; import App from "./App"; import "./styles.css"; createRoot(document.getElementById("root")!).render(<App />);';

const assetPath = /^src\/assets\/[a-f0-9]{64}\.(?:png|jpg|webp)$/;

export function decodeImage(data: string) {
  // 以实际字节签名识别图片，上传名称不参与类型判断。
  const bytes = Buffer.from(data, "base64");
  if (!bytes.length || bytes.length > MAX_IMAGE_BYTES || bytes.toString("base64") !== data) return;
  if (bytes.length >= 24 && bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"))
      && bytes.toString("ascii", 12, 16) === "IHDR") return { bytes, extension: "png" };
  if (bytes.length >= 5 && bytes.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex"))
      && bytes.subarray(-2).equals(Buffer.from("ffd9", "hex"))) return { bytes, extension: "jpg" };
  if (bytes.length >= 20 && bytes.toString("ascii", 0, 4) === "RIFF"
      && bytes.toString("ascii", 8, 12) === "WEBP"
      && bytes.readUInt32LE(4) === bytes.length - 8) return { bytes, extension: "webp" };
}

export async function addImage(root: string, image: NonNullable<ReturnType<typeof decodeImage>>) {
  // 内容哈希生成文件名，重复上传复用资源，原始文件名不会成为磁盘路径。
  const path = `src/assets/${createHash("sha256").update(image.bytes).digest("hex")}.${image.extension}`;
  const files = await sourceFiles(root);
  const bytes = [...files.values()].reduce((sum, file) => sum + (Buffer.isBuffer(file) ? file.length : 0), 0);
  if (!files.has(path) && bytes + image.bytes.length > MAX_PROJECT_IMAGE_BYTES) throw new Error(MESSAGES.imageQuota);
  await mkdir(join(root, "src/assets"), { recursive: true });
  await writeFile(join(root, path), image.bytes);
  return path;
}

export async function sourceFiles(root: string) {
  const files = new Map<string, string | Buffer>();
  async function visit(folder: string) {
    for (const entry of await readdir(join(root, folder), { withFileTypes: true })) {
      const path = posix.join(folder, entry.name);
      if (entry.isDirectory()) await visit(path);
      if (entry.isFile() && assetPath.test(path)) files.set(path, await readFile(join(root, path)));
      if (entry.isFile() && editable.safeParse(path).success) files.set(path, await readFile(join(root, path), "utf8"));
    }
  }
  await visit("src");
  return files;
}

export async function buildPreview(files: Map<string, string | Buffer>) {
  const modules = new Map([...files, ["src/main.tsx", entry]]);
  // Resolve project imports in memory. Only Forge's installed dependencies enter the native resolver.
  const result = await build({
    entryPoints: ["src/main.tsx"], bundle: true, write: false, outdir: "preview",
    format: "iife", jsx: "automatic", minify: true, logLevel: "silent",
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: [{ name: "forge-source", setup(build) {
      build.onResolve({ filter: /.*/ }, ({ path, importer, kind, namespace }) => {
        if (kind === "entry-point") return { path, namespace: "forge" };
        if (namespace !== "forge") return;
        const dependency = dependencies.get(path);
        if (dependency) return { path: dependency };
        if (!path.startsWith("./") && !path.startsWith("../")) {
          return { errors: [{ text: `Unsupported dependency: ${path}` }] };
        }
        const base = posix.join(posix.dirname(importer), path);
        const resolved = [base, base + ".tsx", base + ".ts", base + "/index.tsx", base + "/index.ts"]
          .find((candidate) => modules.has(candidate));
        return resolved ? { path: resolved, namespace: "forge" } : { errors: [{ text: `Missing file: ${path}` }] };
      });
      build.onLoad({ filter: /.*/, namespace: "forge" }, ({ path }) => ({
        contents: modules.get(path), loader: assetPath.test(path) ? "dataurl" : path.endsWith(".css") ? "css" : path.endsWith(".tsx") ? "tsx" : "ts",
      }));
    } }],
  });
  const script = result.outputFiles.find((file) => file.path.endsWith(".js"))!.text;
  const css = result.outputFiles.find((file) => file.path.endsWith(".css"))?.text ?? "";
  // 只允许模板内这一段 bundle 执行，模型源码中的标签不能提前闭合 script/style。
  const nonce = randomBytes(PREVIEW_NONCE_BYTES).toString("base64");
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'"><title>Forge 预览</title><style>${css.replace(/<\/style/gi, "<\\/style")}</style><div id="root"></div><script nonce="${nonce}">${PREVIEW_STORAGE_RUNTIME}${script.replace(/<\/script/gi, "<\\/script")}</script></html>`;
}

const paths = z.array(editable).min(1).max(MAX_TOOL_BATCH_FILES);
const writes = z.array(z.object({ path: editable, content: z.string().max(MAX_SOURCE_FILE_CHARS) })).min(1).max(MAX_TOOL_BATCH_FILES);
export async function editSources(root: string, name: string, input: unknown) {
  const files = await sourceFiles(root);
  const args = z.record(z.unknown()).parse(input);
  switch (name) {
    case "list_files": return [...files.keys()].sort();
    case "read_files": {
      const requested = paths.parse(args.paths);
      const result = requested.map((path) => ({ path, content: files.get(path) ?? null }));
      if (JSON.stringify(result).length > MAX_READ_RESULT_CHARS) throw new Error(MESSAGES.readQuota);
      return result;
    }
    case "write_files": {
      // 在写盘前按整批变更校验源码用量，图片单独限额。
      const changes = writes.parse(args.files);
      for (const { path, content } of changes) files.set(path, content);
      const sources = [...files.values()].filter((content): content is string => typeof content === "string");
      if (sources.length > MAX_PROJECT_SOURCE_FILES || sources.join("").length > MAX_PROJECT_SOURCE_CHARS) throw new Error(MESSAGES.sourceQuota);
      for (const { path, content } of changes) {
        await mkdir(dirname(join(root, path)), { recursive: true });
        await writeFile(join(root, path), content);
      }
      return { written: changes.map(({ path }) => path) };
    }
    case "delete_files": {
      const requested = paths.parse(args.paths);
      if (requested.some((path) => required.has(path))) throw new Error(MESSAGES.requiredEntry);
      for (const path of requested) await rm(join(root, path), { force: true });
      return { deleted: requested };
    }
    case "build_preview": await buildPreview(files); return { ok: true };
    default: throw new Error(MESSAGES.unknownTool);
  }
}
