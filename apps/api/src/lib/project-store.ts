import { execFile } from "node:child_process";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import type { Project } from "@forge/shared";

const GIT_TIMEOUT_MS = 15_000;
const PROJECT_INDEX_MODE = 0o600;
const MESSAGES = {
  "interrupted": "服务重启中断了生成，请重试"
} as const;

export type Version = { id: string; number: number; commit: string; summary: string; createdAt: string };
export type Task = { id: string; prompt: string; imageName?: string; baseVersionId?: string; status: "running" | "complete" | "failed"; logs: string[]; error?: string; versionId?: string };
type StoredProject = Project & { versions: Version[]; tasks: Task[] };
const root = resolve(process.env.FORGE_DATA_DIR ?? ".forge-data");
const index = join(root, "projects.json");
mkdirSync(root, { recursive: true });
const initial: StoredProject[] = (() => {
  try { return JSON.parse(readFileSync(index, "utf8")); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return []; throw error; }
})();
export const store = new Map(initial.map((project) => [project.id, project]));

// 单个 API 进程负责项目索引，先写临时文件再原子替换，避免读取到未写完的 JSON。
export function put(project: StoredProject) {
  const next = new Map(store).set(project.id, project);
  const temp = index + ".tmp";
  writeFileSync(temp, JSON.stringify([...next.values()]), { mode: PROJECT_INDEX_MODE });
  renameSync(temp, index);
  store.set(project.id, project);
}

// 进程重启后原任务已停止，把遗留状态切到可重试。
for (const project of initial.filter(({ status }) => status === "generating")) {
  put({
    ...project, status: project.versions.length ? "ready" : "failed",
    tasks: project.tasks.map((task) => task.status === "running"
      ? { ...task, status: "failed", error: MESSAGES.interrupted } : task),
  });
}

const run = promisify(execFile);
const git = (cwd: string, ...args: string[]) => run("git", ["-c", "core.hooksPath=/dev/null", "-c", "user.name=Forge", "-c", "user.email=forge@localhost", ...args], { cwd, timeout: GIT_TIMEOUT_MS });
const repo = (projectId: string) => join(root, "repos", projectId + ".git");
const artifact = (projectId: string, versionId: string) => join(root, "artifacts", projectId, versionId);

export async function workspace(projectId: string, commit?: string) {
  const repository = repo(projectId);
  await mkdir(repository, { recursive: true });
  await git(repository, "init", "--bare", "--quiet");
  const dir = join(root, "workspaces");
  await mkdir(dir, { recursive: true });
  const path = await mkdtemp(join(dir, projectId + "-"));
  const cleanup = () => rm(path, { recursive: true, force: true });
  try {
    await git(path, "clone", "--quiet", "--no-checkout", repository, ".");
    // 迭代从选中的提交开始，旧版本和其他历史分支继续保留。
    if (commit) await git(path, "checkout", "--quiet", "--detach", commit);
    else {
      await mkdir(join(path, "src"), { recursive: true });
      await writeFile(join(path, "src/App.tsx"), "export default function App() { return <main><h1>新应用</h1></main>; }");
      await writeFile(join(path, "src/styles.css"), "");
    }
    return { path, cleanup };
  } catch (error) {
    await cleanup();
    throw error;
  }
}

export async function publish(projectId: string, path: string, id: string, html: string) {
  const location = artifact(projectId, id);
  await mkdir(location, { recursive: true });
  await git(path, "add", "--", "src");
  await git(path, "commit", "--quiet", "--allow-empty", "-m", "Forge generation " + id);
  const { stdout } = await git(path, "rev-parse", "HEAD");
  await writeFile(join(location, "index.html"), html);
  // 为每个生成结果保留独立引用，后续可以从任意历史版本继续修改。
  await git(path, "push", "--quiet", "origin", "HEAD:refs/heads/versions/" + id);
  return stdout.trim();
}

export function preview(projectId: string, versionId: string) {
  return readFile(join(artifact(projectId, versionId), "index.html"), "utf8");
}
