#!/bin/sh
# Startet die Dartwurfanalyse unter http://localhost:8092 (dort liegen die gespeicherten Würfe). Terminal offen lassen.
# Auch das Linux-Paket (linux/bauen.py) startet hierüber. Läuft der Server schon, öffnet sich nur die Seite.
cd "$(dirname "$0")" || exit 1
echo "Dartwurfanalyse: http://localhost:8092 (braucht Chrome oder Chromium, Strg+C beendet)"
(sleep 1; for b in google-chrome chromium chromium-browser xdg-open; do command -v $b && exec $b http://localhost:8092; done) >/dev/null 2>&1 &
exec python3 -m http.server 8092 --bind 127.0.0.1
