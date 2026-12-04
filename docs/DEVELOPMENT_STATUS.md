# Forge · AI Native 构建台开发进度

更新时间：2026-12-04

## 一、项目定位

Forge 是一个 AI Native 应用构建台 Demo。用户输入自然语言需求后，由后端智能体模拟或调用百炼模型生成产品方案，并通过 SSE 将生成过程实时展示在控制台中。

当前项目处于“可交互原型”阶段：前端主流程已经跑通，控制台登录和基础会话校验已接入，AI 消息协议和 A2UI 渲染层已经搭建，但项目数据、会话消息和生成版本仍未接入真实数据库。

## 二、当前完成情况

### 1. 工程结构

- Monorepo 结构已建立。
- `apps/web`：React、TypeScript、Vite、Ant Design。
- `apps/api`：Fastify、SSE、百炼 OpenAI 兼容接口。
- `packages/shared`：共享 Zod schema 和 TypeScript 类型。
- `prisma`：PostgreSQL 数据模型已定义。
- 页面按照页面目录、组件、工具函数和样式拆分。
- TSX 和 LESS 已完成可维护性整理，避免超长单行 JSX。

### 2. 控制台页面

当前已具备以下页面和路由：

- `/`：总览页
  - 新建项目输入框
  - 常用需求建议
  - 构建统计卡片
  - 智能体团队步骤
- `/projects`：项目管理页
  - 项目列表空状态
  - 新建项目入口
- `/projects/:id`：项目详情页
  - 实时预览卡片
  - 智能体工作流
  - 继续迭代输入框
  - 生成日志

侧边栏、工作台入口、导航选中态和移动端基础布局已经完成。菜单选中态使用 Forge 品牌绿色，工作台入口当前是静态展示，不具备工作区切换功能。

### 3. 控制台登录和鉴权

已完成：

- 新增 `/login` 登录页，使用 Ant Design 表单和 Forge 品牌视觉样式。
- 后端固定控制台账号为 `newAtoms`，密码仅保存在后端代码中，前端不参与密码比对。
- 登录成功后由后端签发 HttpOnly 会话 Cookie，会话有效期为 8 小时。
- 控制台业务接口和生成 SSE 接口统一进行会话校验。
- 支持退出登录并清除服务端会话。
- 不设计用户 UID 或用户表，当前使用内存会话 Map，并为后续替换为持久化 session store 保留接口边界。
- 开发环境默认 mock 登录，账号使用 `newAtoms`，密码填写任意非空内容即可，便于未启动 API 时联调页面路由。

当前登录方案仍是单账号原型，不包含用户管理、权限角色、工作区隔离或持久化会话。

### 4. AI 生成链路

当前流程如下：

```text
用户输入需求
  ↓
POST /api/projects
  ↓
创建内存项目
  ↓
GET /api/projects/:id/generations/stream
  ↓
本地 fallback 或百炼模型
  ↓
SSE 推送 status / delta / a2ui / complete
  ↓
前端实时渲染生成日志和 A2UI 卡片
```

未配置 `DASHSCOPE_API_KEY` 时，后端使用本地 fallback，便于联调完整流程。配置后会调用百炼 `qwen3.7-plus`，当前模型输出仍以文本流为主，服务端在生成结束后附加一张结构化 A2UI 方案卡片。

### 5. A2UI 接入

已接入：

- `@a2ui/react@0.17.0`
- `@a2ui/web_core@0.17.0`
- A2UI Basic Catalog
- 公共 `ChatMessageRenderer`
- 公共 `A2UIMessage`
- A2UI 消息解析失败时的局部降级

当前公共渲染入口位于：

- `apps/web/src/components/chat/ChatMessageRenderer.tsx`
- `apps/web/src/components/chat/A2UIMessage.tsx`

消息渲染已经按类型预留扩展：

```text
text / markdown → 文本渲染器
a2ui            → A2UI Surface
tool            → 工具结果渲染器
error           → 错误渲染器
```

目前 A2UI 主要用于生成日志中的结构化卡片，尚未形成完整的独立 Chat 页面。

### 6. SSE 时序和校验

SSE 每条消息使用统一信封：

```json
{
  "streamId": "stream-uuid",
  "eventId": "event-uuid",
  "sequence": 3,
  "emittedAt": "2026-12-04T12:00:00.000Z",
  "payload": {
    "type": "a2ui",
    "surfaceId": "surface-uuid",
    "messages": []
  }
}
```

当前已经具备：

- 服务端发送前使用共享 Zod schema 校验。
- 前端收到消息后再次校验。
- 使用 `sequence` 检查顺序。
- 重复消息会被丢弃。
- 发现断序会停止当前流并提示重试。
- SSE `id` 与业务 `eventId` 分离，便于后续支持断线恢复。

当前尚未实现基于 `Last-Event-ID` 的服务端断线续传。断线后需要用户重新发起生成。

### 7. 错误兜底

已增加两层 Error Boundary：

- 控制台级 Error Boundary：避免页面级异常导致整个控制台白屏。
- Chat/A2UI 级 Error Boundary：单条异常 Agent 卡片降级，不影响其他消息。

错误日志目前只记录异常对象和组件栈，不主动记录用户输入或模型原文。

## 三、数据库当前状态

Prisma schema 已包含：

- `Project`
- `Conversation`
- `Message`
- `GenerationTask`
- `ProjectVersion`
- `ProjectFile`

`Message` 已预留结构化消息字段：

```prisma
contentType MessageContentType @default(TEXT)
payload     Json?
streamId    String?
sequence    Int?
```

支持的消息类型包括 `TEXT`、`MARKDOWN`、`A2UI`、`TOOL` 和 `ERROR`。

注意：当前 API 仍使用内存 `Map` 保存项目，尚未使用 Prisma repository，也没有生成或执行数据库 migration。接入持久化时需要补充：

1. Prisma migration。
2. Project、Conversation、Message repository。
3. 消息写入事务。
4. `streamId` 和 `sequence` 的服务端分配规则。
5. 历史消息查询和分页接口。

## 四、已知问题和原型限制

### 1. 数据尚未持久化

服务重启后项目和生成记录会丢失，项目列表目前只能展示内存数据。

### 2. 还没有真正的项目版本和代码文件

`ProjectVersion` 和 `ProjectFile` 仅存在于 schema 中，当前没有生成代码、保存文件和版本回滚逻辑。

### 3. 预览仍是静态占位内容

详情页的 Live Preview 是展示用卡片，还没有接入真实代码沙箱或 iframe 预览。

### 4. A2UI 仍使用 Basic Catalog

当前还没有建立 Forge 自有组件 Catalog，也没有把 Ant Design Button、Form、Table、Chart 等组件映射为 A2UI 组件。

### 5. 前端包体积偏大

最近一次生产构建结果：

- JS：约 `1,426.72 kB`
- gzip：约 `434.17 kB`
- CSS：约 `6.08 kB`

A2UI 引入后，JS gzip 体积比接入前增加约 `157.90 kB`。后续应通过动态导入和代码分包，避免 A2UI 依赖进入所有页面的首屏包。

### 6. 鉴权仍为单账号原型

当前已具备基础登录和会话校验，但没有用户、组织、工作区权限和项目访问控制，不能直接用于生产环境。服务重启后，内存会话会失效，需要重新登录。

## 五、验证结果

以下命令已验证通过：

```bash
pnpm typecheck
pnpm build
pnpm --filter @forge/web typecheck
pnpm --filter @forge/web build
pnpm prisma validate
```

构建仍会输出 Vite 的 chunk 体积警告，但不影响构建成功。

## 六、建议开发优先级

### P0：完成真实数据链路

1. 接入 Prisma Client。
2. 将内存项目替换为数据库 repository。
3. 创建 Conversation 和 Message。
4. 保存 SSE 生成事件及最终消息。
5. 增加历史消息查询接口。

### P1：完善 Chat 和 Agent 协议

1. 增加独立 Chat 页面和会话列表。
2. 将文本、Markdown、A2UI、工具结果统一接入消息列表。
3. 支持 `Last-Event-ID` 断线恢复。
4. 建立 Forge A2UI Catalog。
5. 增加 A2UI action 的权限白名单。

### P1：完成生成产品闭环

1. 让模型输出真实的项目文件结构。
2. 保存 `ProjectVersion` 和 `ProjectFile`。
3. 接入代码沙箱预览。
4. 支持版本切换、回滚和重新生成。

### P2：生产化基础能力

1. 将单账号登录替换为用户、组织和工作区权限体系。
2. 将内存 session 替换为 Redis 或数据库持久化会话。
3. API 限流和生成任务取消。
4. 错误监控和审计日志。
5. 前端路由级代码分包。
6. A2UI 组件渲染和消息协议的自动化测试。
