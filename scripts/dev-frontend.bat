@echo off
echo ========================================================
echo   LES COMMISSIONAIRES — VITE FRONTEND EN MODE DEV (PORT 3000)
echo ========================================================

cd /d "%~dp0\..\frontend"
call npm run dev
pause
