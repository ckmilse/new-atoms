import OpenAI from "openai";
import { env } from "./env.js";

/**
 * 百炼采用 OpenAI 兼容协议，统一从服务端访问，避免把长期 API Key 暴露给浏览器。
 * 未配置 Key 时使用可解释的本地 fallback，由生成智能体切换到本地交互样例。
 */
export function createLlmClient() {
  if (!env.DASHSCOPE_API_KEY) return null;
  return new OpenAI({ apiKey: env.DASHSCOPE_API_KEY, baseURL: env.BAILIAN_BASE_URL });
}
