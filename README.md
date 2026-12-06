# Forge · AI Native 构建台

ROOT 全栈岗位笔试 Demo 的 Monorepo 工程。

## 技术栈

- `apps/web`: React + TypeScript + Vite
- `apps/api`: Node.js + Fastify + SSE
- `packages/shared`: 前后端共享的 Zod schema 与类型
- `prisma`: PostgreSQL 数据模型
- 百炼：通过 OpenAI 兼容协议调用，API Key 只存在后端环境变量

## 本地运行

需要 Node.js 22、pnpm 和 Git。在仓库根目录运行：

```sh
pnpm install
pnpm --filter @forge/shared build
FORGE_CONSOLE_PASSWORD='替换成你的本地密码' VITE_API_MODE=https pnpm dev
```

浏览器打开 http://localhost:5173，使用账号 `newAtoms` 和刚设置的密码。开发服务器通过代理访问同源 API。API 默认监听本机的 4000 端口。

不设置 `DASHSCOPE_API_KEY` 时，真实 API 会生成可操作的本地 React 任务清单样例，适合验证编译、Git 版本和 iframe。要使用百炼模型，在启动前通过本机环境提供 `DASHSCOPE_API_KEY`，或在 `apps/api/.env` 配置。单纯以 mock 模式打开前端只能查看界面。

项目索引、Git 仓库和 HTML 产物保存在 API 目录的 `.forge-data` 中，可用绝对路径 `FORGE_DATA_DIR` 覆盖。本地方案使用单进程文件索引，可跨重启保留版本。公开部署前仍需接入评审会话、访问隔离与生成额度控制。
