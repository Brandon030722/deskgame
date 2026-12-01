# DeskGame Windows One-Line Installer (Client & Host with Tailscale)
[Console]::InputEncoding = [System.Text.Encoding]::UTF8
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

$RepoUrl = if ($env:DESKGAME_REPO_URL) { $env:DESKGAME_REPO_URL } else { "https://github.com/Brandon030722/deskgame.git" }
$RawBase = if ($env:DESKGAME_RAW_BASE) { $env:DESKGAME_RAW_BASE } else { "https://raw.githubusercontent.com/Brandon030722/deskgame/main" }
$InstallDir = if ($env:DESKGAME_DIR) { $env:DESKGAME_DIR } else { Join-Path $env:USERPROFILE "DeskGame" }
$Mode = if ($env:DESKGAME_MODE) { $env:DESKGAME_MODE.Trim().ToLower() } else { "" }

function Refresh-SessionPath {
    $machinePath = [System.Environment]::GetEnvironmentVariable("Path", "Machine")
    $userPath = [System.Environment]::GetEnvironmentVariable("Path", "User")
    $env:Path = "$machinePath;$userPath"
}

function Find-TailscaleExe {
    foreach ($p in @("C:\Program Files\Tailscale\tailscale.exe", "C:\Program Files (x86)\Tailscale\tailscale.exe")) {
        if (Test-Path $p) { return $p }
    }
    $cmd = Get-Command tailscale -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    return $null
}

function Ensure-WingetPackage {
    param(
        [string]$DisplayName,
        [string]$WingetId,
        [string]$FallbackUrl
    )
    $hasWinget = [bool](Get-Command winget -ErrorAction SilentlyContinue)
    if ($hasWinget) {
        Write-Host "[安装] 正在通过 winget 安装 $DisplayName ($WingetId)..." -ForegroundColor Green
        winget install -e --id $WingetId --accept-source-agreements --accept-package-agreements
        Refresh-SessionPath
    } else {
        Write-Host "[提示] 当前系统未检测到 winget，正在为您打开 $DisplayName 官方下载页..." -ForegroundColor Yellow
        Start-Process $FallbackUrl
        Read-Host "请手动完成 $DisplayName 安装后，按【回车】继续" | Out-Null
        Refresh-SessionPath
    }
}

function Ensure-TailscaleWindows {
    if (Find-TailscaleExe) {
        Write-Host "[Tailscale] 已检测到 Windows 版 Tailscale 客户端。" -ForegroundColor Green
        return
    }
    Ensure-WingetPackage -DisplayName "Tailscale" -WingetId "Tailscale.Tailscale" -FallbackUrl "https://tailscale.com/download/windows"
}

function Test-Node22 {
    $nodeCmd = Get-Command node -ErrorAction SilentlyContinue
    if (-not $nodeCmd) { return $false }
    try {
        $verText = (& node -v).Trim().TrimStart('v')
        $parts = $verText.Split('.')
        $major = [int]$parts[0]
        $minor = [int]$parts[1]
        return ($major -gt 22) -or ($major -eq 22 -and $minor -ge 5)
    } catch {
        return $false
    }
}

function Install-ClientWindows {
    Write-Host ""
    Write-Host ">>> 开始部署【Windows 好友客户端（含 Tailscale，免装 Node.js）】" -ForegroundColor Cyan
    Ensure-TailscaleWindows

    $clientDir = Join-Path $env:USERPROFILE ".deskgame"
    New-Item -ItemType Directory -Force -Path $clientDir | Out-Null

    $psScriptPath = Join-Path $clientDir "client-join-windows.ps1"
    Write-Host "[下载] 正在下载客户端加入脚本到 $psScriptPath ..." -ForegroundColor Cyan
    Invoke-WebRequest -Uri "$RawBase/scripts/client-join-windows.ps1" -OutFile $psScriptPath -UseBasicParsing

    $desktopDir = [Environment]::GetFolderPath("Desktop")
    $desktopBat = Join-Path $desktopDir "打开星屑桌游.bat"
    $batContent = "@echo off`r`nchcp 65001 >nul`r`npowershell -NoProfile -ExecutionPolicy Bypass -File `"$psScriptPath`"`r`n"
    [System.IO.File]::WriteAllText($desktopBat, $batContent, (New-Object System.Text.UTF8Encoding($false)))

    Write-Host ""
    Write-Host "[完成] Windows 好友客户端部署成功！" -ForegroundColor Green
    Write-Host "       以后只需双击桌面上的「打开星屑桌游.bat」即可一键连上房主进房。" -ForegroundColor Green
    Write-Host ""

    & powershell -NoProfile -ExecutionPolicy Bypass -File $psScriptPath
}

function Install-HostWindows {
    Write-Host ""
    Write-Host ">>> 开始部署【Windows 房主主机（含 Tailscale + Node.js + 全套桌游服务）】" -ForegroundColor Cyan

    if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
        Ensure-WingetPackage -DisplayName "Git" -WingetId "Git.Git" -FallbackUrl "https://git-scm.com/download/win"
    }
    if (-not (Test-Node22)) {
        Ensure-WingetPackage -DisplayName "Node.js 22 LTS" -WingetId "OpenJS.NodeJS.LTS" -FallbackUrl "https://nodejs.org/"
    }
    Ensure-TailscaleWindows

    if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
        Write-Host "[错误] 尚未检测到 git 命令，请重开一次 PowerShell 后再次运行本命令。" -ForegroundColor Red
        return
    }
    if (-not (Test-Node22)) {
        Write-Host "[错误] 尚未检测到 Node.js 22.5+，请重开一次 PowerShell 后再次运行本命令。" -ForegroundColor Red
        return
    }

    if (Test-Path (Join-Path $InstallDir ".git")) {
        Write-Host "[代码] 检测到已有仓库 $InstallDir，正在拉取最新代码..." -ForegroundColor Cyan
        & git -C $InstallDir pull --ff-only
    } else {
        Write-Host "[代码] 正在克隆项目到 $InstallDir ..." -ForegroundColor Cyan
        & git clone $RepoUrl $InstallDir
    }

    Push-Location $InstallDir
    try {
        Write-Host "[构建] 正在安装依赖并编译前后端..." -ForegroundColor Cyan
        & npm.cmd install
        & npm.cmd run build
        & npm.cmd run build:web
    } finally {
        Pop-Location
    }

    $isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole(
        [Security.Principal.WindowsBuiltInRole]::Administrator
    )
    if ($isAdmin) {
        netsh advfirewall firewall show rule name="DeskGame Host TCP 3001" >$null 2>$null
        if ($LASTEXITCODE -ne 0) {
            netsh advfirewall firewall add rule name="DeskGame Host TCP 3001" dir=in action=allow protocol=TCP localport=3001 >$null 2>$null
            Write-Host "[防火墙] 已自动放行 Windows 防火墙 TCP 3001 端口！" -ForegroundColor Green
        }
    } else {
        Write-Host "[提示] 若好友无法连入 3001 端口，请右键桌面图标选择“以管理员身份运行”一次即可自动放行防火墙。" -ForegroundColor Yellow
    }

    $desktopDir = [Environment]::GetFolderPath("Desktop")
    $desktopBat = Join-Path $desktopDir "启动星屑桌游主机.bat"
    $hostBat = Join-Path $InstallDir "启动桌游主机_Tailscale_Windows.bat"
    $batContent = "@echo off`r`nchcp 65001 >nul`r`ncall `"$hostBat`" %*`r`n"
    [System.IO.File]::WriteAllText($desktopBat, $batContent, (New-Object System.Text.UTF8Encoding($false)))

    Write-Host ""
    Write-Host "[完成] Windows 房主主机部署完成！" -ForegroundColor Green
    Write-Host "       项目目录 : $InstallDir" -ForegroundColor Green
    Write-Host "       桌面图标 : $desktopBat" -ForegroundColor Green
    Write-Host ""

    & cmd.exe /c "`"$hostBat`""
}

Write-Host ""
Write-Host "====================================================================" -ForegroundColor Yellow
Write-Host "    星屑私密桌游藏书阁 (DeskGame) — Windows 一键部署引导 (含 Tailscale)" -ForegroundColor Yellow
Write-Host "====================================================================" -ForegroundColor Yellow

if (-not $Mode) {
    Write-Host "  请选择部署角色："
    Write-Host "    [1] 好友客户端（只来玩桌游：自动装 Tailscale + 生成桌面入口，免装 Node.js）"
    Write-Host "    [2] 房主主机  （用来开服：自动装 Git/Node/Tailscale + 拉取编译 + 一键开服）"
    Write-Host ""
    $choice = Read-Host "请输入 1 或 2 [默认 1]"
    if ($choice.Trim() -eq "2") { $Mode = "host" } else { $Mode = "client" }
}

if ($Mode -eq "host") {
    Install-HostWindows
} else {
    Install-ClientWindows
}
