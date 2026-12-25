@echo off
rem Ethica Architectonics - double-click to start the dev server and open the browser.
rem Close: press Ctrl+C in this window (answer Y), or just close the window.
cd /d "%~dp0"
if not exist node_modules (
  echo node_modules not found - running npm install first. This takes a minute.
  call npm install
)
call npm run dev -- --open
pause
