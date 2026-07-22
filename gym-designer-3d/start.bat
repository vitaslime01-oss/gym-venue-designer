@echo off
rem Gym 3D Designer launcher - serves parent folder so ../gym-layout.json is reachable
cd /d "%~dp0.."
start "gym3d-server" /min python -m http.server 8323 --bind 127.0.0.1
timeout /t 1 /nobreak >nul
start "" "http://127.0.0.1:8323/gym-designer-3d/index.html"
