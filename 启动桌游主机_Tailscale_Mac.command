#!/usr/bin/env bash
set -euo pipefail

cd "$(cd "$(dirname "$0")" && pwd)"

export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if [ -d "$HOME/.nvm/versions/node" ]; then
  LATEST_NVM_BIN="$(find "$HOME/.nvm/versions/node" -maxdepth 2 -name bin -type d 2>/dev/null | sort -V | tail -n 1 || true)"
  if [ -n "$LATEST_NVM_BIN" ]; then
    export PATH="$LATEST_NVM_BIN:$PATH"
  fi
fi

export PORT="${PORT:-3001}"
export SERVER_INVITE_CODE="${SERVER_INVITE_CODE:-deskgame2026}"

if ! command -v node >/dev/null 2>&1; then
  echo ""
  echo "[错误] 未在本机检测到 Node.js！"
  echo "请先安装 Node.js 22 LTS 或更高版本：https://nodejs.org/"
  read -r -p "按回车键退出..."
  exit 1
fi

node "scripts/launch-tailscale-host.mjs" "$@"
