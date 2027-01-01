#!/bin/sh
# Startet die Dartwurfanalyse unter http://localhost:8092 (dort liegen die gespeicherten Würfe). Terminal offen lassen.
cd "$(dirname "$0")" || exit 1
echo "Dartwurfanalyse: http://localhost:8092 (in Chrome oder Chromium öffnen, Strg+C beendet)"
(sleep 1; xdg-open http://localhost:8092) >/dev/null 2>&1 &
exec python3 -m http.server 8092 --bind 127.0.0.1
