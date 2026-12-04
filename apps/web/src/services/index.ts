import type { GenerationEvent, Project } from "@forge/shared";
import { serviceConfig } from "./config";
import { mockCreateProject, mockGeneration, mockGetOverview, mockGetProject, mockGetProjects } from "./mock";
import type { OverviewData, ProjectDetail } from "./types";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  // 所有 JSON 请求统一从这里经过，后续可在此集中加入鉴权、超时、重试和错误上报。
  const response = await fetch(`${serviceConfig.baseUrl}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  if (!response.ok) throw new Error(`请求失败（${response.status}）`);
  return response.json() as Promise<T>;
}

export const api = {
  getOverview(): Promise<OverviewData> {
    return serviceConfig.mode === "mock" ? mockGetOverview() : request("/api/overview");
  },
  getProjects(): Promise<Project[]> {
    return serviceConfig.mode === "mock" ? mockGetProjects() : request("/api/projects");
  },
  getProject(id: string): Promise<ProjectDetail> {
    return serviceConfig.mode === "mock" ? mockGetProject(id) : request(`/api/projects/${id}`);
  },
  createProject(prompt: string): Promise<Project> {
    return serviceConfig.mode === "mock"
      ? mockCreateProject(prompt)
      : request("/api/projects", { method: "POST", body: JSON.stringify({ prompt }) });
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
