@echo off
chcp 65001 >nul
setlocal EnableExtensions
cd /d "%~dp0"

title DeskGame - 星屑桌游好友客户端 (Tailscale)

if exist "scripts\client-join-windows.ps1" (
    powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\client-join-windows.ps1"
) else (
    powershell -NoProfile -ExecutionPolicy Bypass -Command "irm 'https://raw.githubusercontent.com/Brandon030722/deskgame/main/scripts/client-join-windows.ps1' | iex"
)

exit /b %ERRORLEVEL%
