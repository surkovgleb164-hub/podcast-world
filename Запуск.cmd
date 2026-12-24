@echo off
cd /d "%~dp0"
set "runtime=node.exe"
if exist "C:\Program Files\WindowsApps\OpenAI.CodexPrimaryRuntime.v26-1221-1159-0_26.1221.1159.0_x64__3k8sg7r9htsxt\dependencies\node\bin\node.exe" set "runtime=C:\Program Files\WindowsApps\OpenAI.CodexPrimaryRuntime.v26-1221-1159-0_26.1221.1159.0_x64__3k8sg7r9htsxt\dependencies\node\bin\node.exe"
"%runtime%" -e "require('node:sqlite')" || (echo Install Node.js 24 from nodejs.org & pause & exit /b 1)
start "" http://127.0.0.1:3177
"%runtime%" server.js
pause
