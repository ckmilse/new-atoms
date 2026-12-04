import "dotenv/config";
import { z } from "zod";

export const env = z.object({
  PORT: z.coerce.number().default(4000),
  WEB_ORIGIN: z.string().default("http://localhost:5173"),
  DASHSCOPE_API_KEY: z.string().optional(),
  BAILIAN_BASE_URL: z.string().default("https://dashscope.aliyuncs.com/compatible-mode/v1"),
  DATABASE_URL: z.string().optional(),
}).parse(process.env);
