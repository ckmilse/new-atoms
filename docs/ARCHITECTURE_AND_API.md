# Forge 当前架构与 API

更新日期：2026-12-06。本文按当前源码记录接口，以仓库部署版本为准。

## 整体架构

```mermaid
flowchart LR
    Browser["浏览器 · React 工作台"]
    Preview["沙箱 iframe · 单文件预览"]
    Bailian["阿里云百炼 · 模型与工具调用"]
    subgraph ECS["阿里云 ECS"]
        Caddy["Caddy · HTTPS 与同源代理"]
        Web["/srv/forge-web · 前端构建产物"]
        API["Fastify · 127.0.0.1:4000"]
        Agent["生成智能体 · 文件工具"]
        Work["临时 Git 工作区"]
        Build["esbuild · React 编译"]
        subgraph Data["持久磁盘 · FORGE_DATA_DIR"]
            Index["projects.json · 项目、任务、版本"]
            Prompts["prompts.sqlite · 提示词库"]
            Git["repos/ · 每项目 bare Git 仓库"]
            HTML["artifacts/ · 版本 HTML"]
        end
    end
    Browser -->|"HTTPS /api 与前端路由"| Caddy
    Caddy -->|"静态文件与前端路由回退"| Web
    Caddy -->|"/api 反向代理"| API
    API -.->|"经 Caddy 推送 SSE 任务快照"| Browser
    API --> Index
    API --> Prompts
    API -->|"启动生成"| Agent
    Agent <-->|"提示词、工具请求、工具结果"| Bailian
    Agent -->|"校验后读写"| Work
    Git -->|"检出基准提交"| Work
    Work -->|"构建成功后提交源码与图片"| Git
    Work --> Build
    Build -->|"单文件 index.html"| HTML
    HTML -->|"读取指定版本"| API
    Browser -->|"获取 HTML 后设置 srcdoc"| Preview
```

Caddy 和 Forge 由 systemd 管理。API 的部署目录是 `/opt/forge/apps/api`。本地从 `apps/api` 启动时，默认数据目录是 `apps/api/.forge-data`；ECS 使用 `/var/lib/forge`。生成工作区在任务结束后清理，已提交的源码与图片仍可从 Git 检出。会话暂存在 API 进程内，重启后需要重新登录。当前部署无需 PostgreSQL。

### 生成与恢复

1. 工作台保存项目草稿，再用独立请求启动生成。指定 `baseVersionId` 时从该版本开始；省略时使用最新成功版本，首轮则初始化 React 模板。
2. 模型返回工具调用，API 在临时工作区执行并回传工具结果。成功后保存 Git 提交和预览 HTML，再发布版本索引。失败时保留上一版。
3. 浏览器用 SSE 接收任务快照。任务结束后立即查询项目详情，拿到版本 ID 再加载预览。项目详情查询同时作为兜底，当前源码中生成中每 5 秒、空闲每 30 秒查询一次。
4. 浏览器关闭或 SSE 断开时后台任务继续。API 重启会把中断任务标记为失败，用户可重试。当前模型上限为每任务 56 轮、单次请求 3 分钟、任务默认 6 分钟，可通过 `BAILIAN_TASK_TIMEOUT_MS` 配置总时限。

## API 契约

外部入口使用同源 HTTPS。JSON 请求体使用 `application/json`。除 `GET /health` 和 `POST /api/auth/login` 外，接口需要会话 Cookie `forge_session`。业务错误通常是 `{ message: string }`，未登录或会话失效返回 `401`。

### 登录与提示词

| 方法和路径 | 入参 | 成功响应 |
| --- | --- | --- |
| `GET /health` | 无 | `200 { ok: true, service: "forge-api" }`。用于后端本机健康检查。 |
| `POST /api/auth/login` | JSON `{ username: string, password: string }` | `200 { username }`，通过 `Set-Cookie` 发放会话。凭据错误 `401`，失败限流 `429`。 |
| `GET /api/auth/session` | 会话 Cookie | `200 { username, authenticated }`。无有效会话时在路由前返回 `401`。 |
| `POST /api/auth/logout` | 会话 Cookie | `200 { ok: true }`，同时清除 Cookie。 |
| `GET /api/prompts` | 无 | `200 PromptTemplate[]`。 |
| `POST /api/prompts` | JSON `{ title, description?, prompt }`，标题 1–80 字符、简介最多 300 字符、提示词 3–20,000 字符 | `201 PromptTemplate`；资料不合规返回 `400`。 |

### 项目、任务与预览

| 方法和路径 | 入参 | 成功响应及常见错误 |
| --- | --- | --- |
| `GET /api/overview` | 无 | `200 { stats, agentSteps, recentProjects }`。 |
| `GET /api/projects` | 无 | `200 Project[]`，按更新时间降序。 |
| `POST /api/projects` | JSON `{ prompt, template? }`。提示词去掉首尾空格后为 3–20,000 字符。模板资料为 `{ id: string, values: Record<string, string> }` | `201 Project`，状态为 `draft`；输入或模板字段校验失败返回 `400`。 |
| `GET /api/projects/:id` | 路径 `id` 为项目 ID | `200 { ...Project, currentVersion?, versions: Version[], tasks: Task[] }`。项目不存在返回 `404`。 |
| `POST /api/projects/:id/generations` | JSON `{ prompt, requestId, baseVersionId?, image? }`。提示词规则同上；`requestId` 与可选基准版本 ID 均为 UUID；`image` 为 `{ name: string, data: string }`，数据为纯 Base64，支持不超过 1 MiB 的 PNG、JPEG、WebP | 新任务 `202 Task`，任务 ID 等于 `requestId`；重复 ID 返回已有任务 `200`。输入无效 `400`，项目或基准版本不存在 `404`，项目已有其他运行中任务 `409`。 |
| `GET /api/projects/:id/generations/:taskId/stream` | 项目 ID、任务 ID | `200 text/event-stream`，事件名为 `task`，`data` 是完整 `Task` JSON 快照。到达 `complete` 或 `failed` 后关闭。任务不存在 `404`。 |
| `GET /api/projects/:id/versions/:versionId/preview` | 项目 ID、版本 ID | `200 { html: string }`，返回可用于 `iframe.srcDoc` 的完整 HTML。版本不存在 `404`。 |

单任务详情 `GET /api/projects/:id/generations/:taskId` 和独立版本列表 `GET /api/projects/:id/versions` 尚未注册。当前通过 `GET /api/projects/:id` 返回的 `tasks` 和 `versions` 查询。

### 响应字段

| 对象 | 字段 |
| --- | --- |
| `Project` | `id: string`、`title: string`、`prompt: string`、`status: "draft" \| "generating" \| "ready" \| "failed"`、`createdAt: string`、`updatedAt: string` |
| `Task` | `id: string`、`prompt: string`、`status: "running" \| "complete" \| "failed"`、`logs: string[]`，可选 `imageName: string`、`baseVersionId: string`、`versionId: string`、`error: string` |
| `Version` | `id: string`、`number: number`、`commit: string`、`summary: string`、`createdAt: string`。基准版本 ID 记录在任务中。 |
| `PromptTemplate` | `id: string`、`title: string`、`description: string`、`prompt: string` |
| `OverviewStats` | `weeklyBuilds: number`、`generatedVersions: number`、`averageFirstBuildSeconds: number`、`workspaceStatus: string`。当前实现中 `weeklyBuilds` 使用项目总数，耗时字段返回 0。 |

### 代码入口

- [Fastify 路由与参数校验](../apps/api/src/server.ts)
- [Project 和通用 Zod schema](../packages/shared/src/index.ts)
- [Task、Version 与持久化](../apps/api/src/lib/project-store.ts)
- [提示词持久化](../apps/api/src/lib/prompt-library.ts)
- [前端请求与 SSE](../apps/web/src/services/index.ts)

目前响应类型尚未全部与前端共享。后端实际返回的任务日志为 `string[]`，而前端服务类型中现有声明为 `string`；调用接口时以本文所列后端实际形状为准。

面向更多用户的升级路径见 [Forge 多 ECS 扩容设计](./MULTI_ECS_SCALING_DESIGN.md)。
