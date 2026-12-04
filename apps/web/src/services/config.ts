// 开发环境默认走本地 mock；生产构建默认走 HTTPS，部署时可用环境变量覆盖。
const mode = import.meta.env.VITE_API_MODE ?? (import.meta.env.DEV ? "mock" : "https");

export const serviceConfig = {
  mode: mode === "https" ? "https" : "mock",
  baseUrl: (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, ""),
};
