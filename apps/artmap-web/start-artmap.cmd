@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo ArtmapVN needs Node.js 24 or later. & pause & exit /b 1)
if not exist dist\index.html (echo Run npm ci then npm run build first. & pause & exit /b 1)
start "" http://127.0.0.1:4173
node --use-env-proxy server.mjs
pause
