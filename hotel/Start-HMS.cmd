@echo off
setlocal
cd /d "%~dp0"
set "HMS_PORT=5188"
node -e "if(Number(process.versions.node.split('.')[0])<24) process.exit(1)" >nul 2>&1
if errorlevel 1 (
 echo Node.js 24 or newer is required.
 pause
 exit /b 1
)
if not exist "dist\index.html" (
 echo Missing built application. Extract the complete ZIP first.
 pause
 exit /b 1
)
echo Leave this window open while using the local desk. Press Ctrl+C to stop it.
node launch.mjs
if errorlevel 1 pause
