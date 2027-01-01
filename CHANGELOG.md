# Änderungen

[← zurück zur Startseite](README.md)

Neue Version: Nummer unten auf der Seite (`index.html`) erhöhen, hier eintragen, App neu bauen.

## 1.0.16 (01.01.2027)

- Am Handy und Tablet heißen die Kameras „Rückkamera 1“, „Frontkamera 1“ statt „camera 0, facing back“

## 1.0.15 (01.01.2027)

- Kameras stehen schon vor dem ersten Start in den Einstellungen. Im Browser fragt „Kameras suchen“ vorher nach der Erlaubnis
- Die gewählte Kamera wird gemerkt, eine neu angesteckte Webcam erscheint von selbst
- Paket für Linux (Debian, Ubuntu, Mint) mit Eintrag im Startmenü (`linux/bauen.py`), auf anderen Systemen startet `start.sh`. Die Seite läuft dort in Chrome oder Chromium

## 1.0.14 (31.12.2026)

- „Fehler melden“: Bei einem Programmfehler erscheint ein Hinweis, sonst steht der Knopf unter Einstellungen → Hilfe. Er bereitet einen Eintrag auf GitHub mit Protokoll vor. Du siehst vorher alles, was mitgeht, und sendest selbst ab
- Programm für Windows: eine einzelne EXE mit eigenem Fenster, ohne Python und ohne Installation (`windows/bauen.sh`)
- Die Android-App gibt es jetzt zum Herunterladen

## 1.0.13 (31.12.2026)

- Männerstimme: kurzes „Pfeile ziehen“ statt des langen Satzes

## 1.0.12 (31.12.2026)

- Ansage „Zu gestreckt“ direkt nach dem Pfeil, wenn der Arm deutlich weiter gestreckt war als bei deinen besten Würfen
- Der Tipp zum schwankenden Wert nennt den Bereich deiner besten Würfe und ist vorsichtiger formuliert

## 1.0.11 (31.12.2026)

- Die Meldung oben ist ohne laufenden Test nur noch eine schmale Zeile, im Test bleibt sie groß
- Bei einer Autodarts-Störung ist der Knopf umrandet, der sie behebt
- Tablet: mehr Abstand zwischen Ziel, Pfeilnummer und letztem Treffer

## 1.0.10 (31.12.2026)

- Tablet und PC: Die Dartscheibe sitzt mittig unter dem Kamerabild

## 1.0.9 (31.12.2026)

- „Kamera stoppen“ und Meldungen zur Kamera liegen im Kamerabild, die Dartscheibe bleibt beim Starten an ihrem Platz
- Startbild: „Zum Starten der Kamera tippen“

## 1.0.8 (31.12.2026)

- Ist die Kamera aus, steht dort ein Startbild mit Logo. Antippen startet sie
- Der Hinweis zum Aufstellen erscheint beim Start 30 Sekunden lang im Kamerabild

## 1.0.7 (31.12.2026)

- Geführte Einheit: „Pfeile ziehen“ und die Hinweise kommen nach einem Teilstück nur noch einmal
- Geführte Einheit: Am Ende wird auch das Ergebnis der Messung angesagt, Abstand und wichtigster Rat

## 1.0.6 (31.12.2026)

- Landen die Pfeile oft links oder rechts oder streuen sie seitlich, steht beim Hinweis jetzt eine kurze Prüfliste (Stand, Ellbogen, Hand, Loslassen)

## 1.0.5 (31.12.2026)

- Der Rat nach dem Test richtet sich nach deinen Treffern: Ab 200 Pfeilen nennt er nur noch Werte, mit denen deine Pfeile wandern, nicht mehr einfach den mit der größten Schwankung
- „Was bei dir zählt“ erkennt auch, ob sich die Treffer seitlich oder in der Höhe mit einem Wert verschieben

## 1.0.4 (31.12.2026)

- Boardsuche: Nach dem eigenen Netz werden auch die üblichen Heimnetze durchsucht, falls das Board in einem anderen hängt

## 1.0.3 (31.12.2026)

- Android: Einzelne Ausreißer beim Erkennen des Arms werden herausgefiltert
- Den Arm nur zu heben zählt nicht mehr als Wurf

## 1.0.2 (31.12.2026)

- Android: Die App regelt die Belichtung selbst. Bei wenig Licht bleibt die Kamera bei 30 Bildern je Sekunde, statt langsamer zu werden
- Android: leichteres Erkennungsmodell, damit es auch auf einem warmen Gerät schnell bleibt
- Arm-Hinweis und Bildrate stehen jetzt im Kamerabild

## 1.0.1 (31.12.2026)

- Android: Drei Erkennungen teilen sich die Bilder. Auf einem Galaxy Tab S10 Lite sind das rund doppelt so viele Bilder je Sekunde wie vorher

## 1.0.0 (31.12.2026)

Erste Fassung.

- Wurfarm mit der Kamera messen, Treffer von Autodarts
- Tests mit Auswertung, geführte Einheit, Sprachansagen
- Tagebuch mit Form-Urteil, mehrere Personen
- Handyansicht und Android-App mit festem Speicherordner
