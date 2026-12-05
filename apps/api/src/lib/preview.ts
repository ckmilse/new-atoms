import { build } from "esbuild";
import { createRequire } from "node:module";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { dirname, join, posix } from "node:path";
import { z } from "zod";

const require = createRequire(import.meta.url);
const dependencies = new Map(
  ["react", "react/jsx-runtime", "react-dom", "react-dom/client"].map((name) => [name, require.resolve(name)]),
);
const editable = z.string().max(160).regex(/^src\/(?:[\w-]+\/)*[\w-]+\.(?:tsx?|css)$/)
  .refine((path) => path !== "src/main.tsx");
const required = new Set(["src/App.tsx", "src/styles.css"]);
const entry = 'import React from "react"; import {createRoot} from "react-dom/client"; import App from "./App"; import "./styles.css"; createRoot(document.getElementById("root")!).render(<App />);';

export async function sourceFiles(root: string) {
  const files = new Map<string, string>();
  async function visit(folder: string) {
    for (const entry of await readdir(join(root, folder), { withFileTypes: true })) {
      const path = posix.join(folder, entry.name);
      if (entry.isDirectory()) await visit(path);
      if (entry.isFile() && editable.safeParse(path).success) files.set(path, await readFile(join(root, path), "utf8"));
    }
  }
  await visit("src");
  return files;
}

export async function buildPreview(files: Map<string, string>) {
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
        contents: modules.get(path), loader: path.endsWith(".css") ? "css" : path.endsWith(".tsx") ? "tsx" : "ts",
      }));
    } }],
  });
  const script = result.outputFiles.find((file) => file.path.endsWith(".js"))!.text;
  const css = result.outputFiles.find((file) => file.path.endsWith(".css"))?.text ?? "";
  // 只允许模板内这一段 bundle 执行，模型源码中的标签不能提前闭合 script/style。
  const nonce = randomBytes(18).toString("base64");
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'"><title>Forge 预览</title><style>${css.replace(/<\/style/gi, "<\\/style")}</style><div id="root"></div><script nonce="${nonce}">${script.replace(/<\/script/gi, "<\\/script")}</script></html>`;
}

const paths = z.array(editable).min(1).max(20);
const writes = z.array(z.object({ path: editable, content: z.string().max(50_000) })).min(1).max(20);
export async function editSources(root: string, name: string, input: unknown) {
  const files = await sourceFiles(root);
  const args = z.record(z.unknown()).parse(input);
  switch (name) {
    case "list_files": return [...files.keys()].sort();
    case "read_files": {
      const requested = paths.parse(args.paths);
      const result = requested.map((path) => ({ path, content: files.get(path) ?? null }));
      if (JSON.stringify(result).length > 120_000) throw new Error("一次读取的源码过大");
      return result;
    }
    case "write_files": {
      const changes = writes.parse(args.files);
      for (const { path, content } of changes) files.set(path, content);
      if (files.size > 40 || [...files.values()].join("").length > 250_000) throw new Error("项目源码超出预览限额");
      for (const { path, content } of changes) {
        await mkdir(dirname(join(root, path)), { recursive: true });
        await writeFile(join(root, path), content);
      }
      return { written: changes.map(({ path }) => path) };
    }
    case "delete_files": {
      const requested = paths.parse(args.paths);
      if (requested.some((path) => required.has(path))) throw new Error("不能删除模板入口");
      for (const path of requested) await rm(join(root, path), { force: true });
      return { deleted: requested };
    }
    case "build_preview": await buildPreview(files); return { ok: true };
    default: throw new Error("未知文件工具");
  }
}
