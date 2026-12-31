# Einrichtung

[← zurück zur Startseite](../README.md)

## Starten

`start.cmd` startet einen kleinen Server nur auf deinem Rechner und öffnet `http://localhost:8092`. Das Fenster offen lassen. Ohne Windows:

```sh
python -m http.server 8092 --bind 127.0.0.1
```

Die Würfe werden je Adresse gespeichert. Öffne die Seite deshalb immer gleich.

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

Zum Ausprobieren per USB-Kabel: `adb reverse tcp:8092 tcp:8092`, dann am Handy in Chrome `http://localhost:8092` öffnen.

## Wenn etwas nicht geht

| Problem | Lösung |
|---|---|
| Kamera startet nicht | Seite über `start.cmd` öffnen und die Kamera erlauben |
| Wenig Bilder je Sekunde | mehr Licht, Netzteil, Gerät abkühlen lassen |
| Scheibe bleibt rot | Der Grund steht daneben: Pfeile ziehen, Board gestoppt, Kamera aus |
| Ansagen neu erzeugen | die Sätze stehen in `alleAnsagen()` in `wurf.js` |

Test der Rechenfunktionen: `node wurf.test.js`
