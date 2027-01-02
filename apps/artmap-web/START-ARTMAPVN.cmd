@echo off
setlocal
cd /d "%~dp0"
if /i not "%PROCESSOR_ARCHITECTURE%"=="AMD64" if /i not "%PROCESSOR_ARCHITEW6432%"=="AMD64" (
  echo ArtmapVN currently supports Windows x64 only.
  exit /b 1
)
where curl.exe >nul 2>nul || goto missing
where tar.exe >nul 2>nul || goto missing
where powershell.exe >nul 2>nul || goto missing
if not exist runtime-cache mkdir runtime-cache
call :download "https://nodejs.org/dist/v24.24.0/node-v24.24.0-win-x64.zip" "runtime-cache\node-win.zip" "97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc"
if errorlevel 1 goto fail
if not exist "runtime-cache\node-v24.24.0-win-x64\node.exe" (
  tar.exe -xf runtime-cache\node-win.zip -C runtime-cache
  if errorlevel 1 goto fail
)
call :download "https://github.com/Project-OSRM/osrm-backend/releases/download/v26.4.0/node_osrm-v26.4.0-8-win32-x64-Release.tar.gz" "runtime-cache\osrm-win.tar.gz" "56d98df8a5217baed89c1f0f621fb9b9fbec3204c9ae4c3330f72d343789aa76"
if errorlevel 1 goto fail
if not exist "runtime-cache\osrm\binding_napi_v8\osrm-routed.exe" (
  if not exist runtime-cache\osrm mkdir runtime-cache\osrm
  tar.exe -xzf runtime-cache\osrm-win.tar.gz -C runtime-cache\osrm
  if errorlevel 1 goto fail
)
"runtime-cache\node-v24.24.0-win-x64\node.exe" launch.mjs %*
if errorlevel 1 goto fail
exit /b 0
:download
set "ARTMAP_DOWNLOAD=%~1"
set "ARTMAP_ARCHIVE=%~2"
set "ARTMAP_SHA=%~3"
if exist "%ARTMAP_ARCHIVE%" goto verify
echo Downloading verified official runtime %ARTMAP_ARCHIVE%
curl.exe --fail --location --retry 2 --max-time 240 --output "%ARTMAP_ARCHIVE%.part" "%ARTMAP_DOWNLOAD%"
if errorlevel 1 exit /b 1
call :verify_hash "%ARTMAP_ARCHIVE%.part"
if errorlevel 1 exit /b 1
move /y "%ARTMAP_ARCHIVE%.part" "%ARTMAP_ARCHIVE%" >nul
if errorlevel 1 exit /b 1
:verify
call :verify_hash "%ARTMAP_ARCHIVE%"
exit /b %ERRORLEVEL%
:verify_hash
rem Use the built-in .NET SHA256 provider, no PowerShell module autoload dependency.
set "ARTMAP_CHECK=%~1"
powershell.exe -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; $f=[IO.File]::OpenRead($env:ARTMAP_CHECK); $sha=[Security.Cryptography.SHA256]::Create(); try { $h=[BitConverter]::ToString($sha.ComputeHash($f)).Replace('-','').ToLowerInvariant() } finally { $sha.Dispose(); $f.Dispose() }; if($h -ne $env:ARTMAP_SHA){Write-Error 'Runtime checksum mismatch';exit 1}"
exit /b %ERRORLEVEL%
:missing
echo This portable launcher requires standard Windows 10/11 curl.exe, tar.exe and PowerShell.
:fail
echo ArtmapVN could not launch. See RELEASE-START.md. If a download failed, check the connection and retry.
if /i not "%~1"=="--smoke" pause
exit /b 1
