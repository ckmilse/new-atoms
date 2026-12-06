import { APIConnectionTimeoutError } from "openai";
import { env } from "./env.js";
import type { ChatCompletionMessageParam, ChatCompletionTool } from "openai/resources/chat/completions";
import { createLlmClient } from "./llm.js";
import { editSources } from "./preview.js";

const SYSTEM_PROMPT = "你是 Forge React 单页应用生成智能体。先读取现有文件，再按用户指令修改，保留无关功能。入口 src/App.tsx 默认导出组件，src/styles.css 已被平台导入。可编辑 src 下 TS/TSX/CSS。list_files 中的项目图片可通过相对路径引用。平台管理 main.tsx 和 HTML。只可使用 React、ReactDOM 和项目内相对导入。预览运行在隔离 iframe 中。需要跨刷新保存时，使用平台注入的 await window.forge.storage.get(\"todos\") 和 await window.forge.storage.set(\"todos\", nextTodos)。get 无记录时返回 null，set 接受 JSON 值。保持业务 key 跨版本稳定。先异步读取并校验数据后再允许写入，避免首屏默认值覆盖旧数据。修改后及时 await 保存，失败时显示错误，成功后再确认状态已保存。不要用 localStorage、URL hash 或 window.name 代替。对于旧待办源码请移除旧持久化实现，保留其它功能。用工具提交完整源文件，调用 build_preview 并修复诊断。实际修改源码并成功构建后，用简短 Markdown 总结完成内容。先写一句概述，再用列表给出最多五项可在预览里验证的交互。";
const MODEL_NAME = "qwen3.7-plus";
const MAX_MODEL_ROUNDS = 56;
const MAX_RESPONSE_TOKENS = 6_000;
const MODEL_REQUEST_TIMEOUT_MS = 180_000;
const MODEL_REQUEST_RETRIES = 0;
const MAX_TOOL_CALLS_PER_ROUND = 20;
const MAX_SUMMARY_CHARS = 2_000;
const MAX_SAMPLE_TITLE_CHARS = 100;
const MESSAGES = {
  "sampleMode": "本地样例模式：生成可交互的任务清单",
  "sampleSummary": "本地交互样例",
  "taskTimeout": "模型生成超过任务时限，请重试或缩小本次需求。",
  "requestTimeout": "百炼模型单次响应超时，请稍后重试。",
  "emptyResponse": "模型没有返回生成结果",
  "unchangedSources": "模型没有修改项目源码",
  "defaultSummary": "已更新 React 应用",
  "toolFailed": "工具执行失败",
  "tooManyCalls": "模型工具调用超出限制",
  "tooManyRounds": "生成超过工具调用轮数，请缩小需求后重试"
} as const;

const pathArray = { type: "array", items: { type: "string" } };
const tool = (name: string, description: string, properties: Record<string, unknown> = {}): ChatCompletionTool => ({
  type: "function", function: { name, description, parameters: { type: "object", properties, required: Object.keys(properties) } },
});
const tools = [
  tool("list_files", "列出工作区中可编辑的 React 源文件"),
  tool("read_files", "读取路径对应的完整源码", { paths: pathArray }),
  tool("write_files", "创建或替换完整文件，不接受差异补丁", {
    files: {
      type: "array", items: { type: "object", required: ["path", "content"], properties: { path: { type: "string" }, content: { type: "string" } } },
    }
  }),
  tool("delete_files", "删除无需保留的可编辑文件", { paths: pathArray }),
  tool("build_preview", "检查当前 React 源码是否能编译"),
];

export async function generateSources(
  root: string,
  prompt: string,
  emit: (message: string) => void,
  imagePath?: string,
) {
  const client = createLlmClient();
  // 本地演示代码分支：仅在未配置百炼 API Key 时生效，用固定待办样例验证构建与预览。
  if (!client) {
    emit(MESSAGES.sampleMode);
    const title = JSON.stringify(prompt.slice(0, MAX_SAMPLE_TITLE_CHARS));
    await editSources(root, "write_files", {
      files: [
        {
          path: "src/App.tsx", content: `import { useEffect, useRef, useState } from "react";
${imagePath ? `import uploadedImage from "./${imagePath.slice(4)}";` : ""}
type Todo = { id: string; title: string; done: boolean };
const STORAGE_KEY = "todos";
export default function App() {
  const [text, setText] = useState("");
  const [items, setItems] = useState<Todo[]>([]);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const writing = useRef(false);

  // 完成加载才启用写入，避免空列表覆盖数据库里的任务。
  useEffect(() => {
    let active = true;
    window.forge.storage.get(STORAGE_KEY).then((saved: unknown) => {
      if (!active) return;
      if (Array.isArray(saved)) setItems(saved);
      setReady(true);
    }).catch(() => {
      if (active) setError("无法读取任务，请重新打开预览");
    });
    return () => { active = false; };
  }, []);

  async function save(next: Todo[]) {
    if (!ready || writing.current) return false;
    writing.current = true;
    setSaving(true);
    setError("");
    try {
      await window.forge.storage.set(STORAGE_KEY, next);
      setItems(next);
      return true;
    } catch {
      setError("保存失败，请重试");
      return false;
    } finally {
      writing.current = false;
      setSaving(false);
    }
  }

  const disabled = !ready || saving;
  return <main>
    <h1>{${title}}</h1>${imagePath ? '<img src={uploadedImage} alt="上传的图片" style={{ maxWidth: "100%" }} />' : ""}
    <p>共 {items.length} 项 · 已完成 {items.filter(item => item.done).length} 项</p>
    {error && <p role="alert">{error}</p>}
    <form onSubmit={async (event) => {
      event.preventDefault();
      if (!text.trim()) return;
      if (await save([...items, { id: crypto.randomUUID(), title: text.trim(), done: false }])) setText("");
    }}>
      <input aria-label="任务" disabled={disabled} value={text} onChange={event => setText(event.target.value)} placeholder="添加一项任务" />
      <button disabled={disabled}>添加</button>
    </form>
    <ul>{items.map(item => <li key={item.id}>
      <label><input type="checkbox" disabled={disabled} checked={item.done} onChange={() =>
        void save(items.map(value => value.id === item.id ? { ...value, done: !value.done } : value))} /> {item.title}</label>
      <button disabled={disabled} aria-label={"删除 " + item.title} onClick={() =>
        void save(items.filter(value => value.id !== item.id))}>删除</button>
    </li>)}</ul>
  </main>;
}` },
        { path: "src/styles.css", content: "body{margin:0;background:#f4f6ee;color:#193326;font:16px system-ui}main{max-width:38rem;margin:auto;padding:3rem 1.5rem}h1{font-size:2rem;overflow-wrap:anywhere}form{display:flex;gap:.6rem}input,button{font:inherit;padding:.6rem}button{background:#193326;color:white;border:0;border-radius:.4rem}li{margin:.7rem 0}" },
      ]
    });
    return MESSAGES.sampleSummary;
  }

  // 模型按需调用文件工具，工具结果进入下一轮上下文，供模型继续修改或修复构建。
  const messages: ChatCompletionMessageParam[] = [
    { role: "system", content: SYSTEM_PROMPT },
    ...(imagePath ? [{
      role: "system" as const, content:
        `用户本轮附带的图片已保存到 ${imagePath}。按用户要求放置此图。从 src/App.tsx 用相对路径 import 后传给 img 的 src，或在 CSS 用 url(相对路径)。构建器会内嵌图片，无需读取二进制。`
    }] : []),
    { role: "user", content: prompt },
  ];
  let changed = false;
  // 所有工具轮次共用总预算。单次请求也有上限，避免上游连接长时间无响应。
  const deadline = AbortSignal.timeout(env.BAILIAN_TASK_TIMEOUT_MS);
  // 一轮请求可以返回多个工具调用，工具回复按调用 ID 交回模型。
  for (let round = 0; round < MAX_MODEL_ROUNDS; round++) {
    const response = await client.chat.completions.create(
      { model: MODEL_NAME, messages, tools, max_tokens: MAX_RESPONSE_TOKENS },
      { signal: deadline, timeout: MODEL_REQUEST_TIMEOUT_MS, maxRetries: MODEL_REQUEST_RETRIES },
    ).catch((error: unknown) => {
      if (deadline.aborted) throw new Error(MESSAGES.taskTimeout);
      if (error instanceof APIConnectionTimeoutError) throw new Error(MESSAGES.requestTimeout);
      throw error;
    });
    const message = response.choices[0]?.message;
    if (!message) throw new Error(MESSAGES.emptyResponse);
    messages.push(message);
    if (!message.tool_calls?.length) {
      if (!changed) throw new Error(MESSAGES.unchangedSources);
      return message.content?.trim().slice(0, MAX_SUMMARY_CHARS) || MESSAGES.defaultSummary;
    }
    for (const call of message.tool_calls.slice(0, MAX_TOOL_CALLS_PER_ROUND)) {
      emit(`智能体执行 ${call.function.name}`);
      let result: unknown;
      try {
        result = await editSources(root, call.function.name, JSON.parse(call.function.arguments));
        if (["write_files", "delete_files"].includes(call.function.name)) changed = true;
      } catch (error) {
        result = { error: error instanceof Error ? error.message.replaceAll(root, "") : MESSAGES.toolFailed };
      }
      messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(result) });
    }
    if (message.tool_calls.length > MAX_TOOL_CALLS_PER_ROUND) throw new Error(MESSAGES.tooManyCalls);
  }
  throw new Error(MESSAGES.tooManyRounds);
}
