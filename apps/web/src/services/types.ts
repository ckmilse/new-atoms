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
  previewUrl?: string;
  currentVersion?: string;
  events?: GenerationEvent[];
};
