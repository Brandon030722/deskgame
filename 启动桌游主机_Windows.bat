@echo off
chcp 65001 >nul
setlocal EnableExtensions
cd /d "%~dp0"

if "%PORT%"=="" set "PORT=3001"
if "%SERVER_INVITE_CODE%"=="" set "SERVER_INVITE_CODE=deskgame2026"

title DeskGame - 星屑私密桌游主机 (Port %PORT%)

where node >nul 2>nul
if errorlevel 1 (
    echo.
    echo [错误] 未在本机检测到 Node.js！
    echo 请先安装 Node.js 22 LTS 或更高版本：https://nodejs.org/
    echo 安装完成后，重新双击本脚本即可一键开服。
    echo.
    pause
    exit /b 1
)

net session >nul 2>nul
if %errorlevel%==0 (
    netsh advfirewall firewall show rule name="DeskGame Host TCP %PORT%" >nul 2>nul
    if errorlevel 1 (
        netsh advfirewall firewall add rule name="DeskGame Host TCP %PORT%" dir=in action=allow protocol=TCP localport=%PORT% >nul 2>nul
        if not errorlevel 1 (
            echo [防火墙] 已自动添加入站放行规则：DeskGame Host TCP %PORT%
        )
    )
) else (
    echo [提示] 若好友通过 Radmin / Tailscale / 同 Wi-Fi 连不上，请右键本脚本选择“以管理员身份运行”一次，自动放行端口 %PORT%。
)

node "scripts\launch-host.mjs" %*
set "EXIT_CODE=%ERRORLEVEL%"

if not "%EXIT_CODE%"=="0" (
    echo.
    echo [异常退出] 桌游主机已停止，错误码: %EXIT_CODE%
    pause
)

exit /b %EXIT_CODE%
