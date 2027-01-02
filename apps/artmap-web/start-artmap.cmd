@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || (echo ArtmapVN needs Node.js 24.5 or later. & pause & exit /b 1)
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(Math.sign(a-24)===1?0:a===24?Math.sign(b-5)===-1?1:0:1)"
if errorlevel 1 (echo Please install Node.js 24.5 or later. & pause & exit /b 1)
if not exist dist\index.html (echo Run npm ci then npm run build first. & pause & exit /b 1)
if not exist routing.mjs (echo Missing routing.mjs. Please extract the complete ArtmapVN package. & pause & exit /b 1)
set "ARTMAP_OPEN_BROWSER=1"
node --use-env-proxy server.mjs
pause
