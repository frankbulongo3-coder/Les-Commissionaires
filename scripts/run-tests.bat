@echo off
echo ========================================================
echo   LES COMMISSIONAIRES — EXECUTION SUITE DE TESTS QA
echo ========================================================

cd /d "%~dp0\.."
node tests/e2e-api-test.js
pause
