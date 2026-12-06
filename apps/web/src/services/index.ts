import { applyTemplateDetails, builtInPrompts, type PromptTemplate, type TemplateDetails } from "@forge/shared";
import type { GenerationEvent, Project } from "@forge/shared";
import { serviceConfig } from "./config";
import { mockCreateProject, mockGeneration, mockGetOverview, mockGetProject, mockGetProjects } from "./mock";
import type { GenerationTask, OverviewData, ProjectDetail } from "./types";

const MOCK_SESSION_KEY = "forge_mock_session";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  // 所有 JSON 请求统一从这里经过，后续可在此集中加入鉴权、超时、重试和错误上报。
  const response = await fetch(`${serviceConfig.baseUrl}${path}`, {
    ...init,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  if (!response.ok) {
    const errorBody = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new Error(errorBody?.message ?? `请求失败（${response.status}）`);
  }
  return response.json() as Promise<T>;
}

export const api = {
  getPrompts() {
    return serviceConfig.mode === "mock" ? Promise.resolve(builtInPrompts) : request<PromptTemplate[]>("/api/prompts");
  },
  createPrompt(fields: Omit<PromptTemplate, "id">) {
    return request<PromptTemplate>("/api/prompts", { method: "POST", body: JSON.stringify(fields) });
  },
  realMode: serviceConfig.mode !== "mock",
  startGeneration(id: string, prompt: string, requestId: string, baseVersionId?: string, image?: { name: string; data: string }) {
    return request<unknown>(`/api/projects/${id}/generations`, {
      method: "POST", body: JSON.stringify({ prompt, requestId, baseVersionId, image }),
    });
  },
  trackTask(id: string, taskId: string, onTask: (task: GenerationTask) => void) {
    const stream = new EventSource(`${serviceConfig.baseUrl}/api/projects/${id}/generations/${taskId}/stream`, { withCredentials: true });
    stream.addEventListener("task", (event: MessageEvent<string>) => {
      const task = JSON.parse(event.data) as GenerationTask;
      if (task.status !== "running") stream.close();
      onTask(task);
    });
    return () => stream.close();
  },
  readAppStorage(id: string, key: string) {
    return request<{ value: unknown }>(`/api/projects/${id}/storage/${encodeURIComponent(key)}`, { cache: "no-store" });
  },
  writeAppStorage(id: string, key: string, value: unknown) {
    return request<{ ok: true }>(`/api/projects/${id}/storage/${encodeURIComponent(key)}`, {
      method: "PUT", body: JSON.stringify({ value }),
    });
  },
  getPreview(id: string, versionId: string) {
    return request<{ html: string }>(`/api/projects/${id}/versions/${versionId}/preview`);
  },
  login(username: string, password: string): Promise<{ username: string }> {
    if (serviceConfig.mode === "mock") {
      // mock 模式只为本地开发提供登录流程，不在前端复制后端密码；真实环境必须由后端校验。
      if (username !== "newAtoms" || !password) return Promise.reject(new Error("账号或密码错误"));
      localStorage.setItem(MOCK_SESSION_KEY, username);
      return Promise.resolve({ username });
    }
    return request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
  },
  getSession(): Promise<{ username: string; authenticated: boolean }> {
    if (serviceConfig.mode === "mock") {
      const username = localStorage.getItem(MOCK_SESSION_KEY);
      return Promise.resolve({ username: username ?? "newAtoms", authenticated: username === "newAtoms" });
    }
    return request("/api/auth/session");
  },
  logout(): Promise<{ ok: boolean }> {
    if (serviceConfig.mode === "mock") {
      localStorage.removeItem(MOCK_SESSION_KEY);
      return Promise.resolve({ ok: true });
    }
    return request("/api/auth/logout", { method: "POST" });
  },
  getOverview(): Promise<OverviewData> {
    return serviceConfig.mode === "mock" ? mockGetOverview() : request("/api/overview");
  },
  getProjects(): Promise<Project[]> {
    return serviceConfig.mode === "mock" ? mockGetProjects() : request("/api/projects");
  },
  getProject(id: string): Promise<ProjectDetail> {
    return serviceConfig.mode === "mock" ? mockGetProject(id) : request(`/api/projects/${id}`);
  },
  createProject(prompt: string, template?: TemplateDetails): Promise<Project> {
    if (serviceConfig.mode === "mock") {
      const result = applyTemplateDetails(prompt, template);
      return result.prompt ? mockCreateProject(result.prompt) : Promise.reject(new Error(result.error));
    }
    return request("/api/projects", { method: "POST", body: JSON.stringify({ prompt, template }) });
  },
  subscribeGeneration(
    projectId: string,
    onEvent: (event: GenerationEvent) => void,
    onFinish: () => void,
    onStreamError?: (message: string) => void,
  ) {
    if (serviceConfig.mode === "mock") {
      let cancelled = false;
      void mockGeneration(projectId, (event) => !cancelled && onEvent(event), () => !cancelled && onFinish());
      return () => { cancelled = true; };
    }
    const stream = new EventSource(`${serviceConfig.baseUrl}/api/projects/${projectId}/generations/stream`);
    let lastSequence = 0;
    const handleMessage = (message: MessageEvent<string>) => {
      try {
        const event = JSON.parse(message.data) as { sequence: number; payload: GenerationEvent };
        if (event.sequence !== lastSequence + 1) throw new Error("生成流消息顺序不连续，请重试");
        lastSequence = event.sequence;
        onEvent(event.payload);
        if (["complete", "error"].includes(event.payload.type)) { stream.close(); onFinish(); }
      } catch (error) {
        onStreamError?.(error instanceof Error ? error.message : "生成流消息格式不正确");
        stream.close(); onFinish();
      }
    };
    stream.addEventListener("generation", handleMessage);
    stream.onerror = () => { onStreamError?.("生成流连接中断"); stream.close(); onFinish(); };
    return () => { stream.removeEventListener("generation", handleMessage); stream.close(); };
  },
};

export type { OverviewData, ProjectDetail } from "./types";
