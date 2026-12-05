import type { GenerationEvent, Project } from "@forge/shared";

export type OverviewStats = {
  weeklyBuilds: number;
  generatedVersions: number;
  averageFirstBuildSeconds: number;
  workspaceStatus: "online" | "offline";
};

export type OverviewData = {
  stats: OverviewStats;
  agentSteps: { title: string; description: string }[];
  recentProjects: Project[];
};

export type ProjectDetail = Project & {
  versions?: { id: string; number: number; summary: string }[];
  tasks?: GenerationTask[];
  currentVersion?: string;
  events?: GenerationEvent[];
};

export type GenerationTask = { id: string; prompt: string; imageName?: string; baseVersionId?: string; status: "running" | "complete" | "failed"; logs: string; error?: string; versionId?: string };
