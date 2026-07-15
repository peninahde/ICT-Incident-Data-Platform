@echo off
cd /d "%~dp0"

echo.
echo Starting IATED...
echo.

docker compose up --build -d

echo.
echo Waiting for everything to start...
timeout /t 6 /nobreak > nul

start http://localhost

echo.
echo Done. The website is at http://localhost
echo To stop the site, run:  docker compose down
echo.
pause
