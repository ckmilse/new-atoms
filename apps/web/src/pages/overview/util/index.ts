import type { Project } from "@forge/shared";

export async function createProject(prompt: string): Promise<Project> {
  const response = await fetch("/api/projects", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt }) });
  if (!response.ok) throw new Error("项目创建失败");
  return response.json() as Promise<Project>;
}
