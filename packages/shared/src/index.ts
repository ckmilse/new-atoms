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
  z.object({
    type: z.literal("a2ui"),
    surfaceId: z.string(),
    messages: z.array(z.record(z.unknown())).max(100),
  }),
  z.object({ type: z.literal("complete"), versionId: z.string() }),
  z.object({ type: z.literal("error"), message: z.string() }),
]);

export const generationStreamEventSchema = z.object({
  streamId: z.string().min(1),
  eventId: z.string().min(1),
  sequence: z.number().int().positive(),
  emittedAt: z.string().datetime(),
  payload: generationEventSchema,
});

export type Project = z.infer<typeof projectSchema>;
// SSE 事件在前端展示时需要统一读取 message/content，因此保留可选字段。
export type GenerationEvent = {
  type: "status" | "delta" | "a2ui" | "complete" | "error";
  message?: string;
  content?: string;
  versionId?: string;
  surfaceId?: string;
  messages?: Record<string, unknown>[];
};

export type GenerationStreamEvent = z.infer<
  typeof generationStreamEventSchema
>;

export type ChatMessagePart =
  | { type: "text"; text: string }
  | {
      type: "a2ui";
      surfaceId: string;
      messages: Record<string, unknown>[];
    };

export { anniversaryPrompt, builtInPrompts, type PromptTemplate } from "./prompts.js";

export * from "./template-guides.js";
