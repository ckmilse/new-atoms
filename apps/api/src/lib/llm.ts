import OpenAI from "openai";
import type { GenerationEvent } from "@forge/shared";
import { env } from "./env.js";

/**
 * 百炼采用 OpenAI 兼容协议，统一从服务端访问，避免把长期 API Key 暴露给浏览器。
 * 未配置 Key 时使用可解释的本地 fallback，方便前端先联调完整流程。
 */
export function createLlmClient() {
  if (!env.DASHSCOPE_API_KEY) return null;
  return new OpenAI({ apiKey: env.DASHSCOPE_API_KEY, baseURL: env.BAILIAN_BASE_URL });
}

function createPlanSurface(prompt: string): GenerationEvent {
  const surfaceId = `plan-${crypto.randomUUID()}`;
  const catalogId = "https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json";

  return {
    type: "a2ui",
    surfaceId,
    messages: [
      {
        version: "1.0",
        createSurface: { surfaceId, catalogId },
      },
      {
        version: "1.0",
        updateComponents: {
          surfaceId,
          components: [
            {
              id: "root",
              component: "Card",
              child: "summary",
              title: "第一版产品方案",
            },
            {
              id: "summary",
              component: "Text",
              text: { literalString: `已根据「${prompt}」整理出首版方案。` },
            },
          ],
        },
      },
    ],
  };
}

export async function* generatePlan(prompt: string) {
  const client = createLlmClient();
  if (!client) {
    const messages = [
      "产品经理：理解目标用户和核心任务",
      "设计师：确定页面信息层级与视觉方向",
      "工程师：生成可交互的页面结构",
      "审阅者：检查空状态、错误状态和下一步迭代",
    ];
    for (const message of messages) {
      await new Promise((resolve) => setTimeout(resolve, 350));
      yield { type: "status" as const, message };
    }
    yield { type: "delta" as const, content: `已根据“${prompt}”生成第一版产品方案。` };
    yield createPlanSurface(prompt);
    return;
  }

  const stream = await client.chat.completions.create({
    model: "qwen3.7-plus",
    stream: true,
    temperature: 0.4,
    messages: [
      { role: "system", content: "你是 Forge 的产品构建智能体。请用中文简洁描述你正在完成的产品拆解和页面方案。" },
      { role: "user", content: prompt },
    ],
  });
  for await (const chunk of stream) {
    const content = chunk.choices[0]?.delta?.content;
    if (content) yield { type: "delta" as const, content };
  }
  yield createPlanSurface(prompt);
}
