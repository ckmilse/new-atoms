import "dotenv/config";
import { z } from "zod";

const DEFAULT_API_PORT = 4000;
const MIN_TASK_TIMEOUT_MS = 1_000;
const MAX_TASK_TIMEOUT_MS = 900_000;
const DEFAULT_TASK_TIMEOUT_MS = 360_000;

export const env = z.object({
  HOST: z.string().default("127.0.0.1"),
  PORT: z.coerce.number().default(DEFAULT_API_PORT),
  WEB_ORIGIN: z.string().default("http://localhost:5173"),
  DASHSCOPE_API_KEY: z.string().optional(),
  BAILIAN_TASK_TIMEOUT_MS: z.coerce.number().int().min(MIN_TASK_TIMEOUT_MS).max(MAX_TASK_TIMEOUT_MS).default(DEFAULT_TASK_TIMEOUT_MS),
  BAILIAN_BASE_URL: z.string().default("https://dashscope.aliyuncs.com/compatible-mode/v1"),
  DATABASE_URL: z.string().optional(),
}).parse(process.env);
