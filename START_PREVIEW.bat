@echo off
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 goto pyserver
where python >nul 2>nul
if %errorlevel%==0 goto pythonserver
start "" "%~dp0index.html"
exit /b
:pyserver
start "Mount Edge Preview Server" /D "%~dp0" cmd /k "py -m http.server 8765"
timeout /t 2 >nul
start "" http://127.0.0.1:8765/index.html
exit /b
:pythonserver
start "Mount Edge Preview Server" /D "%~dp0" cmd /k "python -m http.server 8765"
timeout /t 2 >nul
start "" http://127.0.0.1:8765/index.html
exit /b
