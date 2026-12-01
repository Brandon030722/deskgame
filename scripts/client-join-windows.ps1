# DeskGame Windows Client One-Click Join Script (with Tailscale)
[Console]::InputEncoding = [System.Text.Encoding]::UTF8
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

$ConfigFile = Join-Path $env:USERPROFILE ".deskgame-client.conf"
$DefaultPort = 3001
$DefaultInvite = "deskgame2026"

function Find-TailscaleExe {
    $candidates = @(
        "C:\Program Files\Tailscale\tailscale.exe",
        "C:\Program Files (x86)\Tailscale\tailscale.exe"
    )
    foreach ($p in $candidates) {
        if (Test-Path $p) { return $p }
    }
    $cmd = Get-Command tailscale -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    return $null
}

function Get-TailscaleIPv4 {
    param([string]$TsExe)
    if ($TsExe) {
        try {
            $out = & $TsExe ip -4 2>$null
            if ($out) {
                $first = ($out | Select-Object -First 1).Trim()
                if ($first -match '^\d+\.\d+\.\d+\.\d+$') { return $first }
            }
        } catch {}
    }
    return $null
}

function Normalize-TargetUrl {
    param([string]$Raw)
    $clean = $Raw.Trim()
    if (-not $clean) { return "" }
    if ($clean -notmatch '^https?://') {
        $clean = "http://$clean"
    }
    try {
        $uri = [System.Uri]$clean
        if ($uri.IsDefaultPort -and ($clean -notmatch ':\d+(/|$)')) {
            $clean = "$($uri.Scheme)://$($uri.Host):$DefaultPort"
        }
    } catch {
        if ($clean -notmatch ':\d+(/|$)') {
            $clean = "$($clean.TrimEnd('/')):$DefaultPort"
        }
    }
    return $clean.TrimEnd('/')
}

Write-Host ""
Write-Host "====================================================================" -ForegroundColor Yellow
Write-Host "         星屑私密桌游藏书阁 (DeskGame) — Windows 好友客户端" -ForegroundColor Yellow
Write-Host "====================================================================" -ForegroundColor Yellow
Write-Host ""

$tsExe = Find-TailscaleExe
if (-not $tsExe) {
    Write-Host "[1/3] 未检测到 Tailscale 客户端（异地联机必需，完全免费）" -ForegroundColor Cyan
    $hasWinget = [bool](Get-Command winget -ErrorAction SilentlyContinue)
    if ($hasWinget) {
        $ans = Read-Host "是否现在用 winget 自动安装官方 Windows 版 Tailscale？[Y/n]"
        if ([string]::IsNullOrWhiteSpace($ans) -or $ans -match '^[Yy]') {
            Write-Host "[安装] 正在通过 winget 安装 Tailscale..." -ForegroundColor Green
            winget install -e --id Tailscale.Tailscale --accept-source-agreements --accept-package-agreements
            $tsExe = Find-TailscaleExe
        }
    } else {
        Write-Host "未检测到 winget，正在为您打开 Tailscale 官方下载页面..." -ForegroundColor Yellow
        Start-Process "https://tailscale.com/download/windows"
        Read-Host "下载安装 Tailscale 完成后，按【回车】继续" | Out-Null
        $tsExe = Find-TailscaleExe
    }
} else {
    Write-Host "[1/3] 已检测到本机 Tailscale 客户端。" -ForegroundColor Green
}

$tsIp = Get-TailscaleIPv4 -TsExe $tsExe
if (-not $tsIp) {
    Write-Host "[2/3] 正在启动 Tailscale，请在右下角系统托盘点击 Tailscale 登录并开启连接..." -ForegroundColor Cyan
    $guiCandidates = @(
        "C:\Program Files\Tailscale\tailscale-ipn.exe",
        "C:\Program Files (x86)\Tailscale\tailscale-ipn.exe"
    )
    foreach ($gui in $guiCandidates) {
        if (Test-Path $gui) {
            Start-Process $gui
            break
        }
    }
    Write-Host "      提示：如房主发送了分享链接，请在浏览器点开接受 Share 邀请。"
    Read-Host "Tailscale 登录连上后按【回车】检测（若与房主同 Wi-Fi 也可直接回车继续）" | Out-Null
    $tsExe = Find-TailscaleExe
    $tsIp = Get-TailscaleIPv4 -TsExe $tsExe
}

if ($tsIp) {
    Write-Host "[2/3] Tailscale 已连通！本机虚拟 IP: $tsIp" -ForegroundColor Green
} else {
    Write-Host "[2/3] 暂未检出 Tailscale 100.x IP（同 Wi-Fi 可直接输入房主 192.168.x.x 地址）。" -ForegroundColor Yellow
}

$savedUrl = ""
if (Test-Path $ConfigFile) {
    $savedUrl = (Get-Content -Path $ConfigFile -Raw -Encoding UTF8).Trim()
}

Write-Host ""
Write-Host "[3/3] 请输入房主发来的桌游主机地址（例如 100.88.12.34 或 100.88.12.34:3001）" -ForegroundColor Cyan
if ($savedUrl) {
    $inputUrl = Read-Host "房主地址 [直接回车使用上次地址 $savedUrl]"
    if ([string]::IsNullOrWhiteSpace($inputUrl)) { $inputUrl = $savedUrl }
} else {
    $inputUrl = Read-Host "房主地址"
}

$targetUrl = Normalize-TargetUrl -Raw $inputUrl
if (-not $targetUrl) {
    Write-Host "[提示] 未输入房主地址，已退出。随时重新双击本脚本即可加入！" -ForegroundColor Yellow
    Read-Host "按回车键退出" | Out-Null
    exit 0
}

Set-Content -Path $ConfigFile -Value $targetUrl -Encoding UTF8

Write-Host ""
Write-Host "[检测] 正在测试连接 $targetUrl/api/health ..." -ForegroundColor Cyan
$ok = $false
try {
    $resp = Invoke-WebRequest -Uri "$targetUrl/api/health" -TimeoutSec 4 -UseBasicParsing
    if ($resp.StatusCode -eq 200) { $ok = $true }
} catch {
    $ok = $false
}

if ($ok) {
    Write-Host "[成功] 房主桌游主机连接畅通！默认入场口令: $DefaultInvite" -ForegroundColor Green
    Write-Host "[打开] 正在用默认浏览器打开 $targetUrl ..." -ForegroundColor Green
    Start-Process $targetUrl
} else {
    Write-Host "[警告] 暂时未能连上 $targetUrl，请核对以下 3 点：" -ForegroundColor Yellow
    Write-Host "  1. 房主电脑上的 DeskGame 主机脚本是否处于运行中？"
    Write-Host "  2. 双方 Tailscale 是否都已登录开启，且房主已把主机 Share 分享给你的账号？"
    Write-Host "  3. 若本机开了全局/TUN 代理软件，请先关闭或放行 100.64.0.0/10 网段。"
    $openAnyway = Read-Host "是否仍要尝试在浏览器中打开该地址？[y/N]"
    if ($openAnyway -match '^[Yy]') {
        Start-Process $targetUrl
    }
}

Write-Host ""
Read-Host "操作完成，按回车键关闭窗口" | Out-Null
