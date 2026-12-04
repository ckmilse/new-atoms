import Fastify from "fastify";
import cors from "@fastify/cors";
import sensible from "@fastify/sensible";
import { createProjectSchema } from "@forge/shared";
import { env } from "./lib/env.js";
import { generatePlan } from "./lib/llm.js";

type Project = { id: string; title: string; prompt: string; status: string; createdAt: string; updatedAt: string };
const projects = new Map<string, Project>();

const app = Fastify({ logger: true });
await app.register(cors, { origin: env.WEB_ORIGIN });
await app.register(sensible);

app.get("/health", async () => ({ ok: true, service: "forge-api" }));
app.get("/api/projects", async () => [...projects.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
app.post("/api/projects", async (request, reply) => {
  const parsed = createProjectSchema.safeParse(request.body);
  if (!parsed.success) return reply.badRequest("prompt 至少需要 3 个字符");
  const now = new Date().toISOString();
  const project: Project = { id: crypto.randomUUID(), title: parsed.data.prompt.slice(0, 28), prompt: parsed.data.prompt, status: "draft", createdAt: now, updatedAt: now };
  projects.set(project.id, project);
  return reply.code(201).send(project);
});

app.get("/api/projects/:id/generations/stream", async (request, reply) => {
  const { id } = request.params as { id: string };
  const project = projects.get(id);
  if (!project) return reply.notFound("项目不存在");
  reply.hijack();
  reply.raw.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive", "Access-Control-Allow-Origin": env.WEB_ORIGIN });
  project.status = "generating";
  for await (const event of generatePlan(project.prompt)) {
    reply.raw.write(`data: ${JSON.stringify(event)}\n\n`);
  }
  project.status = "ready";
  project.updatedAt = new Date().toISOString();
  reply.raw.write(`data: ${JSON.stringify({ type: "complete", versionId: crypto.randomUUID() })}\n\n`);
  reply.raw.end();
});

app.listen({ port: env.PORT, host: "0.0.0.0" }).then(() => app.log.info(`Forge API listening on ${env.PORT}`));
