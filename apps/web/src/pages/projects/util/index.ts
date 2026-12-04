export function getProjectStatusLabel(status: string) {
  if (status === "ready") return "已完成";
  if (status === "generating") return "生成中";
  return "草稿";
}
