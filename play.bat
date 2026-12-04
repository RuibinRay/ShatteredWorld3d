@echo off
rem Shattered Worlds 3D: serves this folder on this computer only and opens the game.
cd /d "%~dp0.."
start "" http://localhost:4195/sw3d/index.html
py -3 -m http.server 4195 --bind 127.0.0.1
