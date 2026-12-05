#!/usr/bin/env bash
set -Eeuo pipefail

repo=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)
api=/opt/forge
web=/srv/forge-web
data=/var/lib/forge
service=forge
health=http://127.0.0.1:4000/health
site=${FORGE_SITE_URL:-https://www.lifeworkpost.com}

die() { printf '%s\n' "$*" >&2; exit 1; }
[[ $EUID == 0 ]] || die "请在 ECS 上以 root 运行部署脚本。"
[[ -d $api && -d $web && -f $api/apps/api/.env && -d $data ]] || die "未找到现有部署或环境配置，请先完成首次部署。"
systemctl is-active --quiet caddy || die "Caddy 未运行，请先检查站点服务。"

# 同一台机器只允许一个发布过程，避免两次发布互相覆盖。
exec 9>/run/lock/forge-deploy.lock
flock -n 9 || die "已有 Forge 部署正在执行。"
cd "$repo"
[[ -z $(git status --porcelain --untracked-files=no) ]] || die "源码目录有未提交修改，请先处理再部署。"

if [[ -s ${NVM_DIR:-$HOME/.nvm}/nvm.sh ]]; then
  # nvm 脚本会读取可选变量，加载期间临时关闭未定义变量检查。
  set +u
  source "${NVM_DIR:-$HOME/.nvm}/nvm.sh"
  nvm use 22
  set -u
fi
command -v pnpm >/dev/null || die "未找到 pnpm。"
node -e 'if (Number(process.versions.node.split(".")[0]) < 22) process.exit(1); require("node:sqlite")' \
  || die "部署需要带 node:sqlite 的 Node.js 22 或更新版本。"

printf '%s\n' "更新源码并构建"
git pull --ff-only
pnpm install --frozen-lockfile
VITE_API_MODE=https VITE_API_BASE_URL= pnpm build
[[ -s apps/api/dist/server.js && -s apps/web/dist/index.html ]] || die "构建产物不完整。"

api_stage=""
web_stage=""
restart_needed=0
success=0
cleanup() {
  local code=$?
  trap - EXIT
  set +e
  if (( ! success && restart_needed )); then
    printf '%s\n' "发布失败，正在恢复上一版。" >&2
    systemctl stop "$service"
    if [[ -d $api_stage/previous ]]; then
      [[ ! -e $api ]] || mv -- "$api" "$api_stage/failed"
      mv -- "$api_stage/previous" "$api"
    fi
    if [[ -d $web_stage/previous ]]; then
      [[ ! -e $web ]] || mv -- "$web" "$web_stage/failed"
      mv -- "$web_stage/previous" "$web"
    fi
    systemctl start "$service"
  fi
  if (( ! success && ! restart_needed )); then
    [[ -z $api_stage ]] || rm -rf -- "$api_stage"
    [[ -z $web_stage ]] || rm -rf -- "$web_stage"
  fi
  exit "$code"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
api_stage=$(mktemp -d /opt/forge-release.XXXXXX)
web_stage=$(mktemp -d /srv/forge-web-release.XXXXXX)
install -d -m 755 "$api_stage/next" "$web_stage/next"

# 保留 pnpm 的相对链接；旧环境配置独立复制，生成数据始终留在持久目录。
tar -cf - node_modules apps/api/dist apps/api/package.json apps/api/node_modules \
  packages/shared/dist packages/shared/package.json packages/shared/node_modules \
  | tar -C "$api_stage/next" -xf -
install -o forge -g forge -m 600 "$api/apps/api/.env" "$api_stage/next/apps/api/.env"
# 保留上一版指纹资源，已打开页面在发布期间仍可加载原有资源。
if [[ -d $web/assets ]]; then /usr/bin/cp -a -- "$web/assets" "$web_stage/next/"; fi
/usr/bin/cp -a -- apps/web/dist/. "$web_stage/next/"

node --input-type=module -e '
  import fs from "node:fs";
  const file = process.argv[1];
  if (fs.existsSync(file) && JSON.parse(fs.readFileSync(file, "utf8"))
      .some(p => p.tasks?.some(t => t.status === "running"))) {
    console.error("仍有生成任务，请等任务结束后再部署。");
    process.exit(1);
  }
' "$data/projects.json"

printf '%s\n' "发布 API 和前端"
restart_needed=1
systemctl stop "$service"
mv -- "$api" "$api_stage/previous"
mv -- "$api_stage/next" "$api"
mv -- "$web" "$web_stage/previous"
mv -- "$web_stage/next" "$web"
systemctl start "$service"

healthy=0
for ((attempt = 0; attempt < 15; attempt++)); do
  if curl -fsS --max-time 2 "$health" >/dev/null 2>&1; then healthy=1; break; fi
  sleep 1
done
(( healthy )) || die "新版 API 健康检查失败。"
curl -fsS --max-time 10 "$site/" >/dev/null || die "公网首页验证失败。"
status=$(curl -sS --max-time 10 -o /dev/null -w '%{http_code}' "$site/api/auth/session")
[[ $status == 401 || $status == 200 ]] || die "公网 API 返回 HTTP $status。"
success=1
printf '部署成功。提交 %s\n上一版 API：%s/previous\n上一版前端：%s/previous\n' \
  "$(git rev-parse --short HEAD)" "$api_stage" "$web_stage"
