@echo off
cd /d "%~dp0"
if not exist PodcastWorld.exe call Build.cmd
if not exist PodcastWorld.exe (
 echo Build failed. Check .NET Framework 4.x.
 pause
 exit /b 1
)
start "" "PodcastWorld.exe"
