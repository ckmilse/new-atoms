import { z } from "zod";

export const createProjectSchema = z.object({
  prompt: z.string().trim().min(3).max(20_000),
});

export const projectSchema = z.object({
  id: z.string(),
  title: z.string(),
  prompt: z.string(),
  status: z.enum(["draft", "generating", "ready", "failed"]),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const generationEventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("status"), message: z.string() }),
  z.object({ type: z.literal("delta"), content: z.string() }),
  z.object({ type: z.literal("complete"), versionId: z.string() }),
  z.object({ type: z.literal("error"), message: z.string() }),
]);

export type Project = z.infer<typeof projectSchema>;
// SSE 事件在前端展示时需要统一读取 message/content，因此保留可选字段。
export type GenerationEvent = {
  type: "status" | "delta" | "complete" | "error";
  message?: string;
  content?: string;
  versionId?: string;
};
