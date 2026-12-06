import Fastify from "fastify";
import cors from "@fastify/cors";
import {
  applyTemplateDetails, createProjectSchema, templateDetailsSchema,
} from "@forge/shared";
import { env } from "./lib/env.js";
import type { Project } from "@forge/shared";
import { setTimeout as delay } from "node:timers/promises";
import { z } from "zod";
import { readAppStorage, writeAppStorage, STORAGE_KEY_PATTERN, STORAGE_VALUE_BYTES } from "./lib/app-storage.js";
import { createPrompt, listPrompts } from "./lib/prompt-library.js";
import { generateSources } from "./lib/agent.js";
import { addImage, buildPreview, decodeImage, sourceFiles } from "./lib/preview.js";
import { store, put, workspace, publish, preview, type Task, type Version } from "./lib/project-store.js";
import {
  CONSOLE_USERNAME,
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  createSession,
  destroySession,
  isValidSession,
  readCookie,
  verifyCredentials,
} from "./lib/auth.js";

const LOGIN_CLEANUP_INTERVAL_MS = 60_000;
const MAX_TRACKED_LOGIN_IPS = 10_000;
const SESSION_RETRY_AFTER_SECONDS = 60;
const MAX_TEMPLATE_TITLE_CHARS = 80;
const MAX_TEMPLATE_DESCRIPTION_CHARS = 300;
const RECENT_PROJECT_LIMIT = 5;
const PROJECT_TITLE_CHARS = 28;
const MAX_ATTACHMENT_NAME_CHARS = 255;
const MAX_ATTACHMENT_BASE64_CHARS = 1_398_104;
const GENERATION_BODY_LIMIT_BYTES = 1_600_000;
const MAX_TASK_LOG_ENTRIES = 100;
const MAX_TASK_ERROR_CHARS = 600;
const TASK_STREAM_INTERVAL_MS = 600;
const MESSAGES = {
  "sessionExpired": "登录已失效，请重新登录",
  "tooManyFailures": "登录失败次数过多，请稍后再试",
  "tooManyLogins": "登录请求过多，请稍后再试",
  "invalidCredentials": "账号或密码错误",
  "invalidTemplate": "请填写有效的标题和提示词",
  "projectMissing": "项目不存在",
  "invalidPrompt": "请输入 3 至 20,000 个字符",
  "invalidGeneration": "生成请求不合法",
  "projectBusy": "这个项目已有生成任务",
  "baseMissing": "基准版本不存在",
  "invalidImage": "请选择不超过 1 MB 的 PNG、JPEG 或 WebP 图片",
  "preparing": "正在准备 React 工作区",
  "compiling": "正在编译并保存预览",
  "generationFailed": "生成失败",
  "taskMissing": "生成任务不存在",
  "versionMissing": "版本不存在"
} as const;

const agentSteps = [
  { title: "产品经理", description: "理解目标用户，拆出最小可行路径" },
  { title: "设计师", description: "确定视觉方向与页面信息层级" },
  { title: "工程师", description: "生成可交互的页面与代码结构" },
  { title: "审阅者", description: "检查关键流程与错误状态" },
];

// ECS 上由本机 Caddy 转发，客户端直连时不能用转发头更换限流身份。
export const app = Fastify({ logger: true, trustProxy: (address, hop) =>
  hop === 0 && ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(address),
});
await app.register(cors, { origin: env.WEB_ORIGIN, credentials: true, methods: ["GET", "HEAD", "POST", "PUT"] });

app.addHook("onRequest", async (request, reply) => {
  const isPublic = request.url === "/health" || request.url === "/api/auth/login";
  if (isPublic) return;

  const session = readCookie(request.headers.cookie, SESSION_COOKIE);
  if (!isValidSession(session)) return reply.code(401).send({ message: MESSAGES.sessionExpired });
});

const LOGIN_FAILURE_LIMIT = 5;
const LOGIN_WINDOW_MS = 15 * 60_000;
const failuresByIp = new Map<string, { count: number; expiresAt: number }>();
let nextLoginCleanup = 0;

app.get("/health", async () => ({ ok: true, service: "forge-api" }));
app.post("/api/auth/login", async (request, reply) => {
  const now = Date.now();
  // 定期清掉冷却结束的记录，避免独立来源长期堆积在内存里。
  if (now >= nextLoginCleanup) {
    for (const [ip, entry] of failuresByIp) {
      if (entry.expiresAt <= now) failuresByIp.delete(ip);
    }
    nextLoginCleanup = now + LOGIN_CLEANUP_INTERVAL_MS;
  }
  const entry = failuresByIp.get(request.ip);
  const recent = entry && entry.expiresAt > now ? entry : undefined;
  if (recent && recent.count >= LOGIN_FAILURE_LIMIT) {
    return reply.header("Retry-After", String(Math.ceil((recent.expiresAt - now) / 1000)))
      .code(429).send({ message: MESSAGES.tooManyFailures });
  }
  const body = request.body as { username?: unknown; password?: unknown };
  const username = typeof body?.username === "string" ? body.username : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!verifyCredentials(username, password)) {
    if (recent || failuresByIp.size < MAX_TRACKED_LOGIN_IPS) {
      failuresByIp.set(request.ip, { count: (recent?.count ?? 0) + 1, expiresAt: recent?.expiresAt ?? now + LOGIN_WINDOW_MS });
    } else {
      return reply.header("Retry-After", String(SESSION_RETRY_AFTER_SECONDS)).code(429).send({ message: MESSAGES.tooManyLogins });
    }
    return reply.code(401).send({ message: MESSAGES.invalidCredentials });
  }

  failuresByIp.delete(request.ip);
  const token = createSession();
  reply.header(
    "Set-Cookie",
    `${SESSION_COOKIE}=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_MAX_AGE_SECONDS}`,
  );
  return { username: CONSOLE_USERNAME };
});
app.get("/api/auth/session", async (request) => ({
  username: CONSOLE_USERNAME,
  authenticated: isValidSession(readCookie(request.headers.cookie, SESSION_COOKIE)),
}));
app.post("/api/auth/logout", async (request, reply) => {
  destroySession(readCookie(request.headers.cookie, SESSION_COOKIE));
  reply.header("Set-Cookie", `${SESSION_COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`);
  return { ok: true };
});
const list = () => [...store.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
const publicProject = ({ versions, tasks, ...project }: ReturnType<typeof list>[number]) => project;
app.get("/api/prompts", async () => listPrompts());
const promptTemplate = createProjectSchema.extend({
  title: z.string().trim().min(1).max(MAX_TEMPLATE_TITLE_CHARS),
  description: z.string().trim().max(MAX_TEMPLATE_DESCRIPTION_CHARS).default(""),
});
app.post("/api/prompts", async (request, reply) => {
  const parsed = promptTemplate.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ message: MESSAGES.invalidTemplate });
  return reply.code(201).send(createPrompt(parsed.data));
});
app.get("/api/projects", async () => list().map(publicProject));
app.get("/api/overview", async () => {
  const projects = list();
  return {
    stats: { weeklyBuilds: projects.length, generatedVersions: projects.reduce((sum, p) => sum + p.versions.length, 0), averageFirstBuildSeconds: 0, workspaceStatus: "online" },
    agentSteps,
    recentProjects: projects.slice(0, RECENT_PROJECT_LIMIT).map(publicProject),
  };
});
app.get<{ Params: { id: string } }>("/api/projects/:id", async ({ params }, reply) => {
  const project = store.get(params.id);
  if (!project) return reply.code(404).send({ message: MESSAGES.projectMissing });
  return { ...publicProject(project), currentVersion: project.versions.at(-1)?.id, versions: project.versions, tasks: project.tasks };
});
app.post("/api/projects", async (request, reply) => {
  const parsed = createProjectSchema.extend({ template: templateDetailsSchema.optional() }).safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ message: MESSAGES.invalidPrompt });
  const result = applyTemplateDetails(parsed.data.prompt, parsed.data.template);
  if (!result.prompt) return reply.code(400).send({ message: result.error });
  // 先保存草稿，模板和 Git 工作区在首次生成时按需初始化。
  const now = new Date().toISOString();
  const project: Project = { id: crypto.randomUUID(), title: parsed.data.prompt.slice(0, PROJECT_TITLE_CHARS), prompt: result.prompt, status: "draft", createdAt: now, updatedAt: now };
  put({ ...project, versions: [], tasks: [] });
  return reply.code(201).send(project);
});

const generation = createProjectSchema.extend({ requestId: z.string().uuid(), baseVersionId: z.string().uuid().optional(),
  image: z.object({ name: z.string().trim().min(1).max(MAX_ATTACHMENT_NAME_CHARS), data: z.string().max(MAX_ATTACHMENT_BASE64_CHARS) }).optional(),
});
app.post<{ Params: { id: string } }>("/api/projects/:id/generations", { bodyLimit: GENERATION_BODY_LIMIT_BYTES }, async ({ params, body }, reply) => {
  const project = store.get(params.id);
  if (!project) return reply.code(404).send({ message: MESSAGES.projectMissing });
  const parsed = generation.safeParse(body);
  if (!parsed.success) return reply.code(400).send({ message: MESSAGES.invalidGeneration });
  const { requestId, prompt, baseVersionId } = parsed.data;
  // 客户端重试可复用同一请求 ID，避免重复调用模型或创建版本。
  const previous = project.tasks.find((task) => task.id === requestId);
  if (previous) return previous;
  if (project.status === "generating") return reply.code(409).send({ message: MESSAGES.projectBusy });
  const base = baseVersionId ? project.versions.find((version) => version.id === baseVersionId) : project.versions.at(-1);
  if (baseVersionId && !base) return reply.code(404).send({ message: MESSAGES.baseMissing });
  // 在创建任务前校验附件，避免无效上传进入工作区或触发模型调用。
  const attachment = parsed.data.image;
  const image = attachment && decodeImage(attachment.data);
  if (attachment && !image) return reply.code(400).send({ message: MESSAGES.invalidImage });
  const task: Task = { id: requestId, prompt, imageName: attachment?.name, baseVersionId: base?.id, status: "running", logs: [MESSAGES.preparing] };
  put({ ...project, status: "generating", updatedAt: new Date().toISOString(), tasks: [...project.tasks, task] });

  // 任务由服务端继续执行，关闭浏览器或断开日志订阅都不会取消生成。
  void (async () => {
    let job: Awaited<ReturnType<typeof workspace>> | undefined;
    const update = (change: Partial<Task>, version?: Version) => {
      const current = store.get(project.id)!;
      const status = change.status === "failed" ? (current.versions.length ? "ready" : "failed") : version ? "ready" : "generating";
      put({
        ...current, status, updatedAt: new Date().toISOString(),
        tasks: current.tasks.map((entry) => entry.id === task.id ? { ...entry, ...change } : entry),
        versions: version ? [...current.versions, version] : current.versions,
      });
    };
    const log = (message: string) => {
      task.logs = [...task.logs, message].slice(-MAX_TASK_LOG_ENTRIES);
      update({ logs: task.logs });
    };
    try {
      job = await workspace(project.id, base?.commit);
      const imagePath = image && await addImage(job.path, image);
      const summary = await generateSources(job.path, prompt, log, imagePath);
      log(MESSAGES.compiling);
      const html = await buildPreview(await sourceFiles(job.path));
      const commit = await publish(project.id, job.path, task.id, html);
      // 构建产物与 Git 提交都已落盘，才把新版本加入用户可见的列表。
      update({ status: "complete", versionId: task.id }, {
        id: task.id, number: project.versions.length + 1, commit, summary, createdAt: new Date().toISOString(),
      });
    } catch (error) {
      app.log.warn({ err: error }, "Generation failed");
      update({ status: "failed", error: error instanceof Error ? error.message.replaceAll(job?.path ?? "___", "").slice(0, MAX_TASK_ERROR_CHARS) : MESSAGES.generationFailed });
    } finally {
      await job?.cleanup().catch((error) => app.log.warn(error));
    }
  })().catch((error) => app.log.error(error, "Could not persist generation state"));
  return reply.code(202).send(task);
});

app.get<{ Params: { id: string; taskId: string } }>("/api/projects/:id/generations/:taskId/stream", async ({ params }, reply) => {
  const getTask = () => store.get(params.id)?.tasks.find(({ id }) => id === params.taskId);
  if (!getTask()) return reply.code(404).send({ message: MESSAGES.taskMissing });
  reply.hijack();
  reply.raw.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    "X-Accel-Buffering": "no",
    "Access-Control-Allow-Origin": env.WEB_ORIGIN,
    "Access-Control-Allow-Credentials": "true",
  });
  // SSE 只读取任务快照，重连会收到当前状态，不会重复启动生成。
  let previous = "";
  while (!reply.raw.destroyed) {
    const task = getTask();
    if (!task) break;
    const snapshot = JSON.stringify(task);
    if (snapshot !== previous) {
      reply.raw.write(`event: task\ndata: ${snapshot}\n\n`);
      previous = snapshot;
    }
    if (task.status !== "running") break;
    await delay(TASK_STREAM_INTERVAL_MS);
  }
  reply.raw.end();
});

app.get<{ Params: { id: string; versionId: string } }>("/api/projects/:id/versions/:versionId/preview", async ({ params }, reply) => {
  const version = store.get(params.id)?.versions.find(({ id }) => id === params.versionId);
  if (!version) return reply.code(404).send({ message: MESSAGES.versionMissing });
  return { html: await preview(params.id, version.id) };
});

type StorageParams = { id: string; key: string };
app.get<{ Params: StorageParams }>("/api/projects/:id/storage/:key", async ({ params }, reply) => {
  if (!store.has(params.id)) return reply.code(404).send({ message: MESSAGES.projectMissing });
  if (!STORAGE_KEY_PATTERN.test(params.key)) return reply.code(400).send({ message: "存储键格式不合法" });
  return reply.header("Cache-Control", "no-store").send({ value: readAppStorage(params.id, params.key) });
});
app.put<{ Params: StorageParams }>("/api/projects/:id/storage/:key", {
  bodyLimit: STORAGE_VALUE_BYTES + 1024,
}, async ({ params, body }, reply) => {
  if (!store.has(params.id)) return reply.code(404).send({ message: MESSAGES.projectMissing });
  if (!STORAGE_KEY_PATTERN.test(params.key)) return reply.code(400).send({ message: "存储键格式不合法" });
  if (!body || typeof body !== "object" || !Object.hasOwn(body, "value")) {
    return reply.code(400).send({ message: "请提供 JSON 存储值" });
  }
  const value = JSON.stringify((body as { value: unknown }).value);
  if (!value || Buffer.byteLength(value) > STORAGE_VALUE_BYTES) {
    return reply.code(413).send({ message: "单项存储值最多 64 KiB" });
  }
  if (!writeAppStorage(params.id, params.key, value)) {
    return reply.code(409).send({ message: "该项目最多保存 32 个存储键" });
  }
  return { ok: true };
});

if (process.env.FORGE_INJECT_ONLY !== "1") {
  app.listen({ port: env.PORT, host: env.HOST }).catch((error) => {
    app.log.error(error);
    process.exitCode = 1;
  });
}
