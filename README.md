# Forge · AI Native 构建台

ROOT 全栈岗位笔试 Demo 的 Monorepo 工程。

## 技术栈

- `apps/web`: React + TypeScript + Vite
- `apps/api`: Node.js + Fastify + SSE
- `packages/shared`: 前后端共享的 Zod schema 与类型
- `prisma`: PostgreSQL 数据模型
- 百炼：通过 OpenAI 兼容协议调用，API Key 只存在后端环境变量

## 启动

```bash
pnpm install
cp .env.example .env
pnpm dev
```

前端：`http://localhost:5173`，API：`http://localhost:4000/health`。

未配置 `DASHSCOPE_API_KEY` 时，后端会使用本地 fallback 模拟智能体流程，方便先验证产品交互；配置后会调用百炼 `qwen3.7-plus` 并通过 SSE 推送生成内容。

下一步接入 Prisma repository、真正的项目版本文件、代码沙箱预览和鉴权。
