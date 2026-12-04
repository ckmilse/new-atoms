import Fastify from "fastify";
import cors from "@fastify/cors";
import {
  createProjectSchema,
  generationStreamEventSchema,
} from "@forge/shared";
import { env } from "./lib/env.js";
import { generatePlan } from "./lib/llm.js";
import {
  CONSOLE_USERNAME,
  SESSION_COOKIE,
  createSession,
  destroySession,
  isValidSession,
  readCookie,
  verifyCredentials,
} from "./lib/auth.js";

type Project = { id: string; title: string; prompt: string; status: string; createdAt: string; updatedAt: string };
const projects = new Map<string, Project>();

const agentSteps = [
  { title: "产品经理", description: "理解目标用户，拆出最小可行路径" },
  { title: "设计师", description: "确定视觉方向与页面信息层级" },
  { title: "工程师", description: "生成可交互的页面与代码结构" },
  { title: "审阅者", description: "检查关键流程与错误状态" },
];

const app = Fastify({ logger: true });
await app.register(cors, { origin: env.WEB_ORIGIN, credentials: true });

app.addHook("onRequest", async (request, reply) => {
  const isPublic = request.url === "/health" || request.url === "/api/auth/login";
  if (isPublic) return;

  const session = readCookie(request.headers.cookie, SESSION_COOKIE);
  if (!isValidSession(session)) return reply.code(401).send({ message: "登录已失效，请重新登录" });
});

app.get("/health", async () => ({ ok: true, service: "forge-api" }));
app.post("/api/auth/login", async (request, reply) => {
  const body = request.body as { username?: unknown; password?: unknown };
  const username = typeof body?.username === "string" ? body.username : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!verifyCredentials(username, password)) {
    return reply.code(401).send({ message: "账号或密码错误" });
  }

  const token = createSession();
  reply.header(
    "Set-Cookie",
    `${SESSION_COOKIE}=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=28800`,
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
app.get("/api/projects", async () => [...projects.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
app.get("/api/overview", async () => {
  const allProjects = [...projects.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return {
    stats: { weeklyBuilds: allProjects.length, generatedVersions: allProjects.filter((project) => project.status === "ready").length, averageFirstBuildSeconds: 46, workspaceStatus: "online" },
    agentSteps,
    recentProjects: allProjects.slice(0, 5),
  };
});
app.get("/api/projects/:id", async (request, reply) => {
  const project = projects.get((request.params as { id: string }).id);
  if (!project) return reply.code(404).send({ message: "项目不存在" });
  return { ...project, currentVersion: project.status === "ready" ? "v1" : undefined };
});
app.post("/api/projects", async (request, reply) => {
  const parsed = createProjectSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ message: "prompt 至少需要 3 个字符" });
  const now = new Date().toISOString();
  const project: Project = { id: crypto.randomUUID(), title: parsed.data.prompt.slice(0, 28), prompt: parsed.data.prompt, status: "draft", createdAt: now, updatedAt: now };
  projects.set(project.id, project);
  return reply.code(201).send(project);
});

app.get("/api/projects/:id/generations/stream", async (request, reply) => {
  const { id } = request.params as { id: string };
  const project = projects.get(id);
  if (!project) return reply.code(404).send({ message: "项目不存在" });
  reply.hijack();
  reply.raw.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive", "Access-Control-Allow-Origin": env.WEB_ORIGIN });
  project.status = "generating";
  const streamId = crypto.randomUUID();
  let sequence = 0;

  const writeEvent = (payload: unknown) => {
    const event = generationStreamEventSchema.parse({
      streamId,
      eventId: crypto.randomUUID(),
      sequence: ++sequence,
      emittedAt: new Date().toISOString(),
      payload,
    });

    // SSE id 让浏览器能记录最后一条消息，sequence 则由业务层保证严格顺序。
    reply.raw.write(`id: ${event.eventId}\n`);
    reply.raw.write(`event: generation\n`);
    reply.raw.write(`data: ${JSON.stringify(event)}\n\n`);
  };

  for await (const event of generatePlan(project.prompt)) {
    writeEvent(event);
  }
  project.status = "ready";
  project.updatedAt = new Date().toISOString();
  writeEvent({ type: "complete", versionId: crypto.randomUUID() });
  reply.raw.end();
});

app.listen({ port: env.PORT, host: "0.0.0.0" }).then(() => app.log.info(`Forge API listening on ${env.PORT}`));
