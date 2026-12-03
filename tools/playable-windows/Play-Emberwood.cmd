@echo off
setlocal
where node.exe >nul 2>&1
if errorlevel 1 (
  echo Node.js 20.19 or newer is required.
  pause
  exit /b 1
)
node.exe "%~dp0Serve-Emberwood.cjs" %*
if errorlevel 1 (
  if /I not "%~1"=="--no-browser" pause
  exit /b 1
)
