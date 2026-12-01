@echo off
echo ======================================================================
echo            ULTRON AI - STARTING CHROME DESKTOP BRIDGE (NO EXTENSION)
echo ======================================================================
echo.
echo Step 1: Checking Python installation...
python --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Python is not installed or not in PATH!
    echo Please install Python from https://python.org and check "Add to PATH".
    pause
    exit /b 1
)

echo [OK] Python found.
echo.
echo Step 2: Launching Python Chrome Bridge...
echo This will connect directly to Google Chrome via DevTools Protocol
echo and give Ultron full access to open/close/switch tabs.
echo.
python "%~dp0python\chrome_runner.py" --auto-launch
pause
