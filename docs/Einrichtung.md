# Einrichtung

[← zurück zur Startseite](../README.md)

## Starten

**Windows-Programm (`Dartwurf_….exe`)** und **Android-App (`Dartwurf_….apk`)** von der [Release-Seite](https://github.com/MeisterTR/Dartwurfanalyse/releases/latest): einfach starten. Beide speichern zusätzlich je Tag eine Datei unter `Dokumente/Dartwurfanalyse`.

**Im Browser:** `start.cmd` startet einen kleinen Server nur auf deinem Rechner und öffnet `http://localhost:8092`. Das Fenster offen lassen.

**Linux-Paket (`Dartwurf_….deb`)** für Debian, Ubuntu und Mint: im Terminal in den Ordner mit der Datei wechseln und installieren, `…` durch die Version ersetzen:

```sh
sudo apt install ./Dartwurf_….deb
```

Danach startest du „Dartwurfanalyse“ aus dem Startmenü. Die Seite öffnet sich in Chrome oder Chromium unter `http://localhost:8092`. Fehlt beides, installiert `apt` Chromium mit. Der kleine Server läuft bis zum Abmelden weiter, erreichbar ist er nur auf deinem Rechner. Entfernen: `sudo apt remove dartwurfanalyse`.

**Andere Linux-Systeme:** ZIP entpacken und im Ordner `sh start.sh` ausführen, das braucht Python 3 und Chrome oder Chromium.

Geprüft ist das Paket unter Debian 13 mit einer Testkamera, mit echter Webcam und Board noch nicht. Rückmeldung gern als [Issue](https://github.com/MeisterTR/Dartwurfanalyse/issues).

Die Würfe werden je Adresse gespeichert. Öffne die Seite deshalb immer gleich. Programm, App und Browser haben jeweils eigene Daten: Mitnehmen mit „Alles als Datei sichern“ und „einlesen“.

## Kamera aufstellen

- Genau seitlich zum Wurfarm, auf Schulterhöhe, 2 bis 3 m entfernt
- Schulter, Ellbogen und Hand müssen im Bild bleiben
- Viel Licht, beim Laptop das Netzteil anstecken
- Immer an dieselbe Stelle stellen: Ein anderer Blickwinkel verändert die gemessenen Winkel

## Autodarts verbinden

Unter Einstellungen „Board suchen“ oder die Adresse eintippen: IP des Rechners mit dem Board Manager und `:3180`, zum Beispiel `http://192.168.1.20:3180`. Läuft er auf demselben Rechner: `http://localhost:3180`.

Die Seite liest die Würfe mit. „Starten“, „Stoppen“, „Zurücksetzen“ und „Kalibrieren“ steuern das Board, mit Rückfrage, ob alle Pfeile gezogen sind.

Beachte die [Nutzungsbedingungen von Autodarts](https://autodarts.com/terms). Die Schnittstelle kann sich mit jedem Update ändern.

## Person einstellen

Wurfarm und Oberarmlänge (Schulter bis Ellbogen). Aus der Länge rechnet die Seite die Zentimeter.

## Am Android-Handy

Am einfachsten mit der App (`Dartwurf_….apk`). Ohne App zum Ausprobieren per USB-Kabel: `adb reverse tcp:8092 tcp:8092`, dann am Handy in Chrome `http://localhost:8092` öffnen.

## Wenn etwas nicht geht

| Problem | Lösung |
|---|---|
| Kamera startet nicht | In App und Programm die Kamera in den Geräteeinstellungen erlauben. Im Browser die Seite über `start.cmd` öffnen, unter Linux über `start.sh` |
| Wenig Bilder je Sekunde | mehr Licht, Netzteil, Gerät abkühlen lassen |
| Scheibe bleibt rot | Der Grund steht daneben: Pfeile ziehen, Board gestoppt, Kamera aus |
| Ansagen neu erzeugen | die Sätze stehen in `alleAnsagen()` in `wurf.js` |

Test der Rechenfunktionen: `node wurf.test.js`
