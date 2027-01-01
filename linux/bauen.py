#!/usr/bin/env python3
"""Baut Dartwurf_<Version>.deb für Debian, Ubuntu und Mint, geht auch unter Windows. Aufruf: python bauen.py [zielordner]
Die Version steht nur an einer Stelle: unten auf der Seite in index.html"""
import io, re, sys, tarfile, time
from pathlib import Path

WEB = Path(__file__).resolve().parent.parent
V = re.search(r'<footer id="fuss">.* Version (\d+\.\d+\.\d+)', (WEB / 'index.html').read_text('utf-8')).group(1)
ZIEL = Path(sys.argv[1] if len(sys.argv) > 1 else WEB.parent / '3_Sonstiges') / f'Dartwurf_{V}.deb'
APP = 'usr/share/dartwurfanalyse/'

seite = ['index.html', 'wurf.js', 'logo.svg', 'start.sh', *(p.relative_to(WEB).as_posix() for p in sorted(WEB.glob('stimme/*/*.mp3')))]
daten = {APP + n: (WEB / n).read_bytes() for n in seite}
daten['usr/share/icons/hicolor/scalable/apps/dartwurfanalyse.svg'] = daten[APP + 'logo.svg']
daten['usr/bin/dartwurfanalyse'] = f'#!/bin/sh\nexec sh /{APP}start.sh\n'.encode()
daten['usr/share/applications/dartwurfanalyse.desktop'] = '''[Desktop Entry]
Type=Application
Name=Dartwurfanalyse
Comment=Misst deinen Wurfarm mit der Webcam
Exec=dartwurfanalyse
Icon=dartwurfanalyse
Categories=Education;Sports;
Terminal=false
'''.encode()
daten['usr/share/doc/dartwurfanalyse/copyright'] = '''Dartwurfanalyse, Copyright MeisterTR
https://github.com/MeisterTR/Dartwurfanalyse
Lizenz: GPL-3.0, Text unter /usr/share/common-licenses/GPL-3
'''.encode()
# python3 startet den kleinen Server, Chromium zeigt die Seite (Chrome geht auch)
steuerung = f'''Package: dartwurfanalyse
Version: {V}
Architecture: all
Maintainer: MeisterTR <6328382+MeisterTR@users.noreply.github.com>
Installed-Size: {sum(map(len, daten.values())) // 1024 + 1}
Depends: python3
Recommends: chromium | chromium-browser | google-chrome-stable, xdg-utils
Section: misc
Priority: optional
Homepage: https://github.com/MeisterTR/Dartwurfanalyse
Description: Dartwurf mit der Webcam auswerten
 Eine Kamera seitlich zum Wurfarm misst jeden Wurf, Autodarts liefert den
 Treffer dazu. Die Seite läuft im Browser, der Server nur auf diesem Rechner.
'''.encode()


def tar(dateien):
    puffer = io.BytesIO()
    with tarfile.open(fileobj=puffer, mode='w:gz', format=tarfile.GNU_FORMAT) as t:
        ordner = {o.as_posix() for n in dateien for o in Path(n).parents}   # dpkg legt fehlende Ordner nicht selbst an
        for name in sorted(ordner | set(dateien)):
            i = tarfile.TarInfo('./' if name == '.' else './' + name)
            i.mtime, i.uname, i.gname = int(time.time()), 'root', 'root'
            if name in ordner:
                i.type, i.mode = tarfile.DIRTYPE, 0o755
                t.addfile(i)
            else:
                i.size, i.mode = len(dateien[name]), 0o755 if name.startswith('usr/bin/') or name.endswith('.sh') else 0o644
                t.addfile(i, io.BytesIO(dateien[name]))
    return puffer.getvalue()


# Ein .deb ist ein ar-Archiv aus genau diesen drei Dateien in dieser Reihenfolge
with open(ZIEL, 'wb') as f:
    f.write(b'!<arch>\n')
    for name, inhalt in (('debian-binary', b'2.0\n'), ('control.tar.gz', tar({'control': steuerung})), ('data.tar.gz', tar(daten))):
        f.write(f'{name:<16}{int(time.time()):<12}{0:<6}{0:<6}{100644:<8}{len(inhalt):<10}`\n'.encode() + inhalt + b'\n' * (len(inhalt) % 2))
print('fertig:', ZIEL)
