@echo off
rem Shattered Worlds 3D: serves this folder on this computer only and opens the game.
rem tools\serve.py and not http.server: after an update the browser ran a mix of old and new files.
cd /d "%~dp0"
start "" http://localhost:4195/sw3d/index.html
py -3 tools\serve.py 4195 || pause
