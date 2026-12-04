@echo off
setlocal
cd /d "%~dp0"
set "PATH=%~dp0.venv\Scripts;%PATH%"
set "NO_PROXY=openspeech.bytedance.com,api.deepseek.com,localhost,127.0.0.1"
set "no_proxy=openspeech.bytedance.com,api.deepseek.com,localhost,127.0.0.1"
set "IA_HIDE_CONSOLE=1"
if exist ".venv\Scripts\pythonw.exe" if exist "frontend\dist" (
  start "" ".venv\Scripts\pythonw.exe" start.py --mode desktop %*
  exit /b 0
)
".venv\Scripts\python.exe" start.py --mode desktop %*
if errorlevel 1 (
  echo.
  echo [ERROR] Failed to start. Check the log above.
  pause
)
