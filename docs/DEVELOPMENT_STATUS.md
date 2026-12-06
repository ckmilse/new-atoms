# Forge · 项目进度与阿里云上线

更新日期：2026-12-06

当前实现、接口出入参与整体架构见 [Forge 当前架构与 API](./ARCHITECTURE_AND_API.md)。

## 当前进度

- 已在本地跑通真实百炼模型生成。首次输入生成欢迎页 v1，第二轮把同一个项目改成十周年庆网站 v2，右侧 iframe 成功加载新版。周年庆页面内的年份切换与报名仍需验收。
- 工作台已支持左侧对话、右侧预览、流式任务进度、失败重试和版本切换。模型有五个文件与构建工具，Fastify 用 esbuild 编译 React，保存为自包含 HTML。
- 版本持久化已通过本地重启验证。单进程使用 `projects.json` 保存项目、任务与版本索引，每项目一个 bare Git 仓库，HTML 产物单独落盘。Prisma 数据模型仍保留，当前运行不依赖 PostgreSQL。
- 已部署到阿里云 ECS，Caddy 提供 [公网 HTTPS](https://www.lifeworkpost.com/)，Forge API 由 systemd 常驻。最近一次核查首页为 200，本机后端健康检查通过。仓库提供 `scripts/deploy-ecs.sh`。
- 已实现图片附件、Markdown 摘要渲染、SQLite 提示词库、内置模板资料清单，以及生成前姓名和电话格式校验。真实模型本地已完成首版与迭代验证。
- 登录页预填账号并已实现按来源的失败限流。评审使用单账号，项目归属隔离与生成额度控制仍待完善。交付前仍需从公网完整复测登录、生成、历史预览与源码公开权限。

## 阿里云购买清单

| 资源 | 怎么选 |
| --- | --- |
| ECS 一台 | 单机 Demo 起步建议 Linux x86_64、2 vCPU、4 GiB、40 GiB 系统盘。这是低并发起始配置，部署后按实际构建内存和产物占用调整。 |
| 公网 IPv4 与带宽 | 创建 ECS 时启用随实例分配的公网 IPv4 并配置公网带宽。已有固定公网 IPv4 时无需另购 EIP。 |
| 域名与 HTTPS | 复用已有域名的子域名。没有可用域名时，注册一个用于交付。DNS A 记录指向 ECS 公网 IPv4，Caddy 自动签发和续期证书。 |
| 百炼模型调用 | 复用已在本地跑通的百炼 API Key 与对应地域的接口配置，确认模型额度和云主机出站连通性。 |
| 云盘与备份 | Demo 可先用 ECS 系统盘存持久数据。若要在替换实例时保留数据，再考虑独立云盘；交付前至少备份一次整个 Forge 数据目录。 |

地域先按现有域名和截止时间选。已有可用于阿里云接入的备案域名，可评估内地 ECS。若无备案且交付时间紧，可评估中国香港 ECS，并实际检查评审访问和到百炼的连通性。中国内地提供公网 Web 服务需核对备案及接入条件，中国香港无需工信部 ICP 备案，公安联网备案等要求按官方说明核对。

首版暂不采购 RDS、OSS、Redis、负载均衡、CDN 或远程 Git 服务。

官方参考：[ECS 自定义购买](https://help.aliyun.com/en/ecs/user-guide/create-an-instance-by-using-the-wizard) · [备案服务器检查](https://help.aliyun.com/zh/icp-filing/basic-icp-service/user-guide/icp-filing-server-access-information-check) · [不同场景备案说明](https://help.aliyun.com/zh/icp-filing/basic-icp-service/product-overview/faq-about-icp-filing-applications-in-different-scenarios) · [Caddy HTTPS](https://caddyserver.com/docs/automatic-https)

## 上线步骤

1. **处理评审入口。** 公网开放真实生成前，补匿名会话、项目归属校验、生成频率和全局并发上限，生产 Cookie 启用 Secure。当前单账号版本可先用于受控联调。提审要求评审无需注册，并能按交付说明进入 Demo。
2. **准备 ECS。** 安装 Node.js 22、仓库指定的 pnpm、Git 和 Caddy。创建普通服务用户和 `/var/lib/forge` 数据目录，仅授予服务用户所需写权限。安全组放行公网 80/443，22 仅限维护来源。Fastify 绑定 `127.0.0.1:4000`。
3. **部署指定 Git 提交。** 在服务器检出待发布提交，运行 `pnpm install --frozen-lockfile` 与 `VITE_API_MODE=https VITE_API_BASE_URL= pnpm build`。用 systemd 管理 API，从仓库根目录运行 `node apps/api/dist/server.js`。以受限权限的环境文件配置 `NODE_ENV=production`、`HOST=127.0.0.1`、`PORT=4000`、`WEB_ORIGIN=https://你的域名`、`FORGE_DATA_DIR=/var/lib/forge`、`DASHSCOPE_API_KEY` 和按需配置的 `BAILIAN_BASE_URL`。联调仍使用单账号时还需设置强密码 `FORGE_CONSOLE_PASSWORD`。
4. **配置域名和同源转发。** Caddy 托管 `apps/web/dist`，深层前端路由回退 `index.html`，`/api/*` 原样转发到内网 Fastify。确认 SSE 日志逐条到达。部署文件必须可被 Caddy 读取，模型 Key 和数据目录只供 API 使用。参考 [安全组](https://help.aliyun.com/zh/ecs/user-guide/start-using-security-groups) · [Caddy 单页应用配置](https://caddyserver.com/docs/caddyfile/patterns#single-page-apps-spas) · [Caddy 代理与流式响应](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy#streaming)。
5. **验收与交付。** 无痕打开 HTTPS 地址，验证真实模型首版、对话修改、预览年份切换与表单、历史版本、刷新和重启恢复。用第二个匿名会话验收项目隔离。验证超限有明确反馈、失败时可继续预览上一版。确认笔试要求的 Forge GitHub 源码链接公开可读，再填写回收文档。
6. **备份与回滚。** 保留前一个发布提交或构建产物。暂停新生成并等待任务结束后，备份整个 `FORGE_DATA_DIR`，确保索引、Git 和 HTML 属于同一快照。代码回滚时保留数据，确需恢复数据前另存当前目录，避免覆盖评审期间新生成的版本。

避免把个人本地数据直接带到评审环境。若想展示已生成的周年庆案例，单独准备公开演示项目，并保留一个可现场输入的新建示例。
