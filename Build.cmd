@echo off
cd /d "%~dp0"
"%SystemRoot%\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /codepage:65001 /win32icon:Images\icon.ico /out:PodcastWorld.exe /r:System.Windows.Forms.dll /r:System.Data.dll /r:System.Drawing.dll Database.cs Program.cs
exit /b %errorlevel%
