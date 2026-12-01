#!/usr/bin/env bash
set -euo pipefail

REPO_URL="${DESKGAME_REPO_URL:-https://github.com/Brandon030722/deskgame.git}"
RAW_BASE="${DESKGAME_RAW_BASE:-https://raw.githubusercontent.com/Brandon030722/deskgame/main}"
INSTALL_DIR="${DESKGAME_DIR:-$HOME/DeskGame}"
MODE="${DESKGAME_MODE:-}"

export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if [ -d "$HOME/.nvm/versions/node" ]; then
  LATEST_NVM_BIN="$(find "$HOME/.nvm/versions/node" -maxdepth 2 -name bin -type d 2>/dev/null | sort -V | tail -n 1 || true)"
  if [ -n "$LATEST_NVM_BIN" ]; then
    export PATH="$LATEST_NVM_BIN:$PATH"
  fi
fi

while [ "$#" -gt 0 ]; do
  case "$1" in
    --client|client) MODE="client" ;;
    --host|host) MODE="host" ;;
    --dir) shift; INSTALL_DIR="${1:-$INSTALL_DIR}" ;;
    *) ;;
  esac
  shift || true
done

read_tty() {
  local prompt="$1"
  local default_val="${2:-}"
  local reply=""
  if [ -r /dev/tty ]; then
    printf "%s" "$prompt" >/dev/tty
    IFS= read -r reply </dev/tty || true
  fi
  if [ -z "$reply" ]; then
    reply="$default_val"
  fi
  printf "%s" "$reply"
}

ensure_tailscale_mac() {
  if [ -d "/Applications/Tailscale.app" ] || command -v tailscale >/dev/null 2>&1; then
    echo "[Tailscale] 已检测到 Tailscale 客户端。"
    return 0
  fi

  echo "[Tailscale] 正在准备安装 Mac 版 Tailscale（异地联机必需，完全免费）..."
  if command -v brew >/dev/null 2>&1; then
    echo "[Tailscale] 正在通过 Homebrew 安装 tailscale-app ..."
    brew install --cask tailscale-app || true
  else
    echo "[Tailscale] 未检测到 Homebrew，请从官方页面或 Mac App Store 安装 Tailscale。"
    open "https://tailscale.com/download/mac" 2>/dev/null || true
    read_tty "安装完成后按【回车】继续: " "" >/dev/null
  fi
}

install_client_mac() {
  echo ""
  echo ">>> 开始部署【Mac 好友客户端（含 Tailscale，免装 Node.js）】"
  ensure_tailscale_mac

  local desktop_dir="$HOME/Desktop"
  local launcher="$desktop_dir/打开星屑桌游.command"
  mkdir -p "$desktop_dir"

  echo "[下载] 正在生成桌面一键加入脚本: $launcher"
  curl -fsSL "$RAW_BASE/%E5%AE%A2%E6%88%B7%E7%AB%AF%E4%B8%80%E9%94%AE%E5%8A%A0%E5%85%A5_Mac.command" -o "$launcher"
  chmod +x "$launcher"

  echo ""
  echo "[完成] Mac 好友客户端已部署完毕！"
  echo "       以后只需双击桌面的「打开星屑桌游.command」即可一键连上房主开玩。"
  echo ""

  if [ -r /dev/tty ]; then
    bash "$launcher" </dev/tty
  fi
}

check_node_22() {
  if ! command -v node >/dev/null 2>&1; then
    return 1
  fi
  local ver major minor
  ver="$(node -v | sed 's/^v//')"
  major="${ver%%.*}"
  minor="${ver#*.}"
  minor="${minor%%.*}"
  if [ "$major" -gt 22 ] || { [ "$major" -eq 22 ] && [ "$minor" -ge 5 ]; }; then
    return 0
  fi
  return 1
}

install_host_mac() {
  echo ""
  echo ">>> 开始部署【Mac 房主主机（含 Tailscale + Node.js + 全套桌游服务）】"

  if ! command -v git >/dev/null 2>&1; then
    echo "[依赖] 未检测到 git，尝试安装命令行开发工具或 Homebrew git..."
    if command -v brew >/dev/null 2>&1; then
      brew install git
    else
      xcode-select --install 2>/dev/null || true
      echo "[错误] 请先完成 git / Xcode Command Line Tools 安装后重新运行本命令。"
      exit 1
    fi
  fi

  if ! check_node_22; then
    echo "[依赖] 需要 Node.js 22.5+ (内置 node:sqlite)..."
    if command -v brew >/dev/null 2>&1; then
      echo "[依赖] 正在通过 Homebrew 安装 Node.js..."
      brew install node
    else
      echo "[错误] 请先前往 https://nodejs.org/ 安装 Node.js 22 LTS 后重新运行本命令。"
      open "https://nodejs.org/" 2>/dev/null || true
      exit 1
    fi
  fi

  ensure_tailscale_mac

  if [ -d "$INSTALL_DIR/.git" ]; then
    echo "[代码] 检测到已有仓库 $INSTALL_DIR，正在拉取最新代码..."
    git -C "$INSTALL_DIR" pull --ff-only || true
  else
    echo "[代码] 正在克隆项目到 $INSTALL_DIR ..."
    git clone "$REPO_URL" "$INSTALL_DIR"
  fi

  chmod +x \
    "$INSTALL_DIR/启动桌游主机_Mac.command" \
    "$INSTALL_DIR/启动桌游主机_Tailscale_Mac.command" \
    "$INSTALL_DIR/客户端一键加入_Mac.command" \
    "$INSTALL_DIR/install-mac.sh" 2>/dev/null || true

  echo "[构建] 正在安装依赖并编译前后端..."
  (
    cd "$INSTALL_DIR"
    npm install
    npm run build
    npm run build:web
  )

  local desktop_shortcut="$HOME/Desktop/启动星屑桌游主机.command"
  mkdir -p "$HOME/Desktop"
  cat > "$desktop_shortcut" <<EOF
#!/usr/bin/env bash
exec "$INSTALL_DIR/启动桌游主机_Tailscale_Mac.command" "\$@"
EOF
  chmod +x "$desktop_shortcut"

  echo ""
  echo "[完成] Mac 房主主机已全部安装编译完成！"
  echo "       项目目录 : $INSTALL_DIR"
  echo "       桌面图标 : $desktop_shortcut"
  echo ""

  if [ -r /dev/tty ]; then
    exec "$INSTALL_DIR/启动桌游主机_Tailscale_Mac.command" </dev/tty
  fi
}

echo ""
echo "===================================================================="
echo "     星屑私密桌游藏书阁 (DeskGame) — macOS 一键部署引导 (含 Tailscale)"
echo "===================================================================="

if [ -z "$MODE" ]; then
  echo "  请选择部署角色："
  echo "    [1] 好友客户端（只来玩桌游：自动装 Tailscale + 生成桌面入口，免装 Node.js）"
  echo "    [2] 房主主机  （用来开服：自动装 Tailscale + 拉取源码编译 + 一键开服）"
  echo ""
  choice="$(read_tty "请输入 1 或 2 [默认 1]: " "1")"
  case "$choice" in
    2) MODE="host" ;;
    *) MODE="client" ;;
  esac
fi

if [ "$MODE" = "host" ]; then
  install_host_mac
else
  install_client_mac
fi
