@echo off
setlocal
pushd "%~dp0" || exit /b 1

where node.exe >nul 2>&1
if errorlevel 1 goto missing_node
where npm.cmd >nul 2>&1
if errorlevel 1 goto missing_node

if not exist "node_modules\electron\package.json" goto install
if not exist "node_modules\tsx\package.json" goto install
goto launch

:install
echo Installing Ultron Desktop dependencies...
call npm.cmd install --include=dev --no-package-lock
if errorlevel 1 goto failed

:launch
if not exist "dist\server.cjs" goto build
if not exist "dist\index.html" goto build
goto desktop

:build
echo Building Ultron Desktop...
call npm.cmd run build
if errorlevel 1 goto failed

:desktop
call npm.cmd run electron:desktop
if errorlevel 1 goto failed
popd
exit /b 0

:missing_node
echo Node.js and npm are required. Install Node.js and add it to PATH.
goto exit_error

:failed
echo Ultron Desktop could not start. See the error above.

:exit_error
pause
popd
exit /b 1
