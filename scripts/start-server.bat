@echo off
echo ========================================================
echo   LES COMMISSIONAIRES — DEMARRAGE APPLICATION PRODUCTION
echo   Exploite par Cross Pixel Agency (Goma, RD Congo)
echo   Slogan: "Votre confiance, notre commission."
echo ========================================================

cd /d "%~dp0\..\backend"
echo [1/2] Verification et compilation du backend...
call npm run build

echo [2/2] Demarrage du serveur en production...
echo Interface Web disponible sur : http://localhost:5000
echo API REST disponible sur      : http://localhost:5000/api/v1
node dist/server.js
pause
