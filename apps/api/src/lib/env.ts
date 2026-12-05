import "dotenv/config";
import { z } from "zod";

export const env = z.object({
  HOST: z.string().default("127.0.0.1"),
  PORT: z.coerce.number().default(4000),
  WEB_ORIGIN: z.string().default("http://localhost:5173"),
  DASHSCOPE_API_KEY: z.string().optional(),
  BAILIAN_TASK_TIMEOUT_MS: z.coerce.number().int().min(1000).max(900_000).default(360_000),
  BAILIAN_BASE_URL: z.string().default("https://dashscope.aliyuncs.com/compatible-mode/v1"),
  DATABASE_URL: z.string().optional(),
}).parse(process.env);
