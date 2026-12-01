#!/usr/bin/env bash
set -euo pipefail

export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"

CONFIG_FILE="$HOME/.deskgame-client.conf"
DEFAULT_PORT="3001"
DEFAULT_INVITE="deskgame2026"

find_tailscale_bin() {
  for p in \
    "/Applications/Tailscale.app/Contents/MacOS/Tailscale" \
    "$(command -v tailscale 2>/dev/null || true)" \
    "/opt/homebrew/bin/tailscale" \
    "/usr/local/bin/tailscale"; do
    if [ -n "$p" ] && [ -x "$p" ]; then
      echo "$p"
      return 0
    fi
  done
  return 1
}

get_tailscale_ip() {
  local bin="${1:-}"
  if [ -n "$bin" ]; then
    local ip
    ip="$("$bin" ip -4 2>/dev/null | head -n 1 || true)"
    if [ -n "$ip" ]; then
      echo "$ip"
      return 0
    fi
  fi
  return 1
}

normalize_url() {
  local raw="$1"
  raw="$(echo "$raw" | tr -d '[:space:]')"
  if [ -z "$raw" ]; then
    echo ""
    return 0
  fi
  if [[ "$raw" != http://* && "$raw" != https://* ]]; then
    raw="http://$raw"
  fi
  local host_part="${raw#http://}"
  host_part="${host_part#https://}"
  host_part="${host_part%%/*}"
  if [[ "$host_part" != *:* ]]; then
    raw="${raw%/}:$DEFAULT_PORT"
  fi
  echo "${raw%/}"
}

echo ""
echo "===================================================================="
echo "          星屑私密桌游藏书阁 (DeskGame) — Mac 好友客户端"
echo "===================================================================="
echo ""

TS_BIN="$(find_tailscale_bin || true)"
if [ -z "$TS_BIN" ] && [ ! -d "/Applications/Tailscale.app" ]; then
  echo "[1/3] 未检测到 Tailscale 客户端（异地联机必需，完全免费）"
  if command -v brew >/dev/null 2>&1; then
    read -r -p "是否现在用 Homebrew 自动安装 Mac 版 Tailscale？[Y/n]: " install_ans
    install_ans="${install_ans:-Y}"
    if [[ "$install_ans" =~ ^[Yy]$ ]]; then
      echo "[安装] 正在安装 Tailscale (brew install --cask tailscale-app)..."
      brew install --cask tailscale-app || true
      TS_BIN="$(find_tailscale_bin || true)"
    fi
  else
    echo "  未检测到 Homebrew，正在为您打开 Tailscale 官方下载页..."
    echo "  您也可以直接在 Mac App Store 搜索「Tailscale」一键安装。"
    open "https://tailscale.com/download/mac" 2>/dev/null || true
    read -r -p "安装完成后请按【回车】继续..."
    TS_BIN="$(find_tailscale_bin || true)"
  fi
else
  echo "[1/3] 已检测到本机 Tailscale 客户端。"
fi

TS_IP="$(get_tailscale_ip "$TS_BIN" || true)"
if [ -z "$TS_IP" ]; then
  echo "[2/3] 正在唤起 Tailscale，请在屏幕右上角菜单栏点击 Tailscale 登录并开启连接..."
  open -a Tailscale 2>/dev/null || true
  echo "      提示：如果房主发了分享链接，请在浏览器点击接受 Share 邀请。"
  read -r -p "Tailscale 登录并连上后按【回车】检测（若和房主在同一 Wi-Fi 也可直接回车继续）: "
  TS_BIN="$(find_tailscale_bin || true)"
  TS_IP="$(get_tailscale_ip "$TS_BIN" || true)"
fi

if [ -n "$TS_IP" ]; then
  echo "[2/3] Tailscale 已连通！本机虚拟 IP: $TS_IP"
else
  echo "[2/3] 暂未检出 Tailscale 100.x IP（若与房主同 Wi-Fi 可直接输入房主 192.168.x.x 地址）。"
fi

SAVED_URL=""
if [ -f "$CONFIG_FILE" ]; then
  SAVED_URL="$(cat "$CONFIG_FILE" 2>/dev/null | head -n 1 || true)"
fi

echo ""
echo "[3/3] 请输入房主发来的桌游主机地址（例如 100.88.12.34 或 100.88.12.34:3001）"
if [ -n "$SAVED_URL" ]; then
  read -r -p "房主地址 [直接回车使用上次地址 $SAVED_URL]: " INPUT_URL
  INPUT_URL="${INPUT_URL:-$SAVED_URL}"
else
  read -r -p "房主地址: " INPUT_URL
fi

TARGET_URL="$(normalize_url "$INPUT_URL")"
if [ -z "$TARGET_URL" ]; then
  echo "[提示] 未输入房主地址，已退出。随时重新双击本脚本即可加入！"
  read -r -p "按回车键退出..."
  exit 0
fi

echo "$TARGET_URL" > "$CONFIG_FILE"

echo ""
echo "[检测] 正在测试连接 $TARGET_URL/api/health ..."
if curl -fsS --connect-timeout 4 "$TARGET_URL/api/health" >/dev/null 2>&1; then
  echo "[成功] 房主桌游主机连接畅通！入场口令默认: $DEFAULT_INVITE"
  echo "[打开] 正在用默认浏览器打开 $TARGET_URL ..."
  open "$TARGET_URL"
else
  echo "[警告] 暂时未能连上 $TARGET_URL，请核对以下 3 点："
  echo "  1. 房主电脑上的 DeskGame 主机脚本是否处于运行中？"
  echo "  2. 双方 Tailscale 是否都已登录开启，且房主已将主机 Share 分享给你的账号？"
  echo "  3. 如果电脑开了其他全局/TUN 代理软件，请先关闭或放行 100.64.0.0/10 网段。"
  read -r -p "是否仍要尝试在浏览器中打开该地址？[y/N]: " open_anyway
  if [[ "$open_anyway" =~ ^[Yy]$ ]]; then
    open "$TARGET_URL"
  fi
fi

echo ""
read -r -p "操作完成，按回车键关闭窗口..."
