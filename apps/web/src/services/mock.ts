import type { GenerationEvent, Project } from "@forge/shared";
import overview from "../mock/overview.json";
import projectsSeed from "../mock/projects.json";
import type { OverviewData, ProjectDetail } from "./types";

let projects: Project[] = projectsSeed as Project[];

const wait = (ms = 180) => new Promise((resolve) => setTimeout(resolve, ms));

export async function mockGetOverview(): Promise<OverviewData> {
  await wait();
  return { ...overview, recentProjects: projects.slice(0, 5) } as OverviewData;
}

export async function mockGetProjects(): Promise<Project[]> {
  await wait();
  return [...projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function mockGetProject(id: string): Promise<ProjectDetail> {
  await wait();
  const project = projects.find((item) => item.id === id);
  if (!project) throw new Error("项目不存在");
  return { ...project, currentVersion: project.status === "ready" ? "v1" : undefined };
}

export async function mockCreateProject(prompt: string): Promise<Project> {
  await wait();
  const now = new Date().toISOString();
  const project: Project = {
    id: `mock-${Date.now()}`,
    title: prompt.slice(0, 28),
    prompt,
    status: "draft",
    createdAt: now,
    updatedAt: now,
  };
  projects = [project, ...projects];
  return project;
}

export async function mockGeneration(
  projectId: string,
  onEvent: (event: GenerationEvent) => void,
  onFinish: () => void,
) {
  const project = await mockGetProject(projectId);
  const messages = [
    "产品经理：理解目标用户和核心任务",
    "设计师：确定页面信息层级与视觉方向",
    "工程师：生成可交互的页面结构",
    "审阅者：检查空状态、错误状态和下一步迭代",
  ];

  for (const message of messages) {
    await wait(350);
    onEvent({ type: "status", message });
  }
  onEvent({ type: "delta", content: `已根据“${project.prompt}”生成第一版产品方案。` });
  onEvent({ type: "complete", versionId: "mock-v1" });
  projects = projects.map((item) =>
    item.id === projectId ? { ...item, status: "ready", updatedAt: new Date().toISOString() } : item,
  );
  onFinish();
}
