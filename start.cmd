@echo off
rem Startet die Dartwurfanalyse unter http://localhost:8092 (dort liegen die gespeicherten Wuerfe). Fenster offen lassen.
cd /d "%~dp0"
start "" http://localhost:8092
python -m http.server 8092 --bind 127.0.0.1
pause
