<p align="center">
  <img src="docs/banner.png" width="100%" alt="MeisterTR: Keine Probleme, sondern Lösungen.">
</p>

<p align="center">
  <img src="logo.svg" width="160" alt="Logo: ein Wurfarm mit der Flugbahn eines Pfeils">
</p>

<h1 align="center">Dartwurfanalyse</h1>

<p align="center">
  <b>Eine Kamera seitlich zum Wurfarm misst jeden Wurf, Autodarts liefert den Treffer dazu.</b><br>
  So siehst du, was bei deinen guten Pfeilen anders ist als bei den schlechten. Für Windows, Linux, Android und im Browser.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/läuft_in-Chrome-555555" alt="Läuft in Chrome">
  <img src="https://img.shields.io/badge/Treffer-Autodarts_Board_Manager-41BDF5" alt="Treffer vom Autodarts Board Manager">
  <img src="https://img.shields.io/badge/getestet_an-einem_Board-FF7A2F" alt="Getestet an einem Board">
  <a href="LICENSE"><img src="https://img.shields.io/badge/Lizenz-GPL--3.0-blue" alt="Lizenz: GPL-3.0"></a>
</p>

<p align="center">
  <a href="https://www.paypal.com/paypalme/MeisterTR"><img src="https://img.shields.io/badge/%E2%98%95_Buy_me_a_coffee-PayPal-FFB02E?style=for-the-badge" alt="Buy me a coffee über PayPal"></a>
</p>

<p align="center">
  <img src="docs/werbebild.jpg" width="100%" alt="Dartwurfanalyse auf Laptop, Tablet und Handy in einem Dartraum">
</p>

> [!NOTE]
> Inoffizielles Projekt, keine Verbindung zu Autodarts oder Winmau.

## Inhalt

- [Was es kann](#was-es-kann)
- [Passt es zu mir?](#passt-es-zu-mir)
- [In vier Schritten loslegen](#in-vier-schritten-loslegen)
- [So hängt alles zusammen](#so-hängt-alles-zusammen)
- [Datenschutz](#datenschutz)
- [Kaffee ausgeben](#kaffee-ausgeben)
- [Lizenz und Dank](#lizenz-und-dank)
- Ausführlich: [Einrichtung](docs/Einrichtung.md) · [Funktionen im Detail](docs/Funktionen.md) · [Änderungen](CHANGELOG.md)

## Was es kann

| | |
|---|---|
| **Wurf messen** | Ausholen, Abwurf, Ellbogen, Schulter und Nachhalten, für jeden Pfeil |
| **Treffer dazu** | Feld und Abstand zum Ziel kommen von Autodarts |
| **Tests** | 21 bis 99 Pfeile auf ein Ziel oder eine Runde, danach höchstens drei Punkte zum Verbessern |
| **Geführte Einheit** | aufwärmen, messen, dann die eigene Schwäche üben |
| **Ansagen** | Treffer, „Gut!“, „Pfeile ziehen“ und die Richtung bei schlechten Würfen, Frauen- oder Männerstimme |
| **Fortschritt** | Tagebuch mit Kalender, Streukreis und einem Form-Urteil, das Zufall nicht als Fortschritt verkauft |
| **Mehrere Personen** | jede mit eigenen Würfen und eigenem Bestbereich |
| **Deine Daten** | bleiben auf deinem Gerät, auf Wunsch zusätzlich als Datei je Tag in einem Ordner |

Ohne Autodarts misst die Seite nur die Bewegung. Mehr unter [Funktionen im Detail](docs/Funktionen.md).

## Passt es zu mir?

| Was | Stand |
|---|---|
| **Windows mit Chrome und Webcam** | getestet, mit echten Würfen |
| **Windows-Programm (EXE)** | neu, auf einem Rechner mit echten Würfen getestet |
| **Android-Tablet (App)** | getestet, mit echten Würfen (Galaxy Tab S10 Lite) |
| **Autodarts Board Manager** | getestet an einem Board (Version 3.0.2), andere Versionen ungetestet |
| **Android-Handy (App)** | Kamera und Board gehen auf einem Gerät, noch nicht beim Werfen ausprobiert |
| **Linux (Paket)** | neu, unter Debian 13 mit Chromium und Testkamera geprüft, noch nicht mit echten Würfen |
| **iPhone, Firefox, Safari** | ungetestet |

## In vier Schritten loslegen

**Du brauchst:** eine Kamera, für die Treffer ein Board mit Autodarts und beim Start Internet.

1. **[Herunterladen](https://github.com/MeisterTR/Dartwurfanalyse/releases/latest)**, unten unter „Assets“:

   | Gerät | Datei |
   |---|---|
   | **Windows** 10 oder 11 mit Webcam | `Dartwurf_….exe` |
   | **Android** ab Version 11 | `Dartwurf_….apk` |
   | **Linux** mit Debian, Ubuntu oder Mint | `Dartwurf_….deb` |
   | **Im Browser** unter Windows oder Linux (Chrome, braucht [Python](https://www.python.org/)) | `Dartwurfanalyse_….zip` |

2. **Starten:**
   - **Windows:** die EXE doppelklicken, eine Installation gibt es nicht. Sie ist nicht signiert, beim ersten Mal warnt Windows deshalb: „Weitere Informationen“ → „Trotzdem ausführen“.
   - **Android:** die APK antippen und das Installieren aus dieser Quelle erlauben. Beim ersten Start die Kamera erlauben.
   - **Linux:** das Paket mit `sudo apt install ./Dartwurf_….deb` installieren, danach steht „Dartwurfanalyse“ im Startmenü. Die Seite öffnet sich in Chrome oder Chromium → [Anleitung](docs/Einrichtung.md#starten)
   - **Browser:** ZIP entpacken und `start.cmd` doppelklicken. Die Seite öffnet sich unter `http://localhost:8092`. Unter Linux startest du sie im Terminal mit `sh start.sh`.
3. **Kamera aufstellen:** genau seitlich zum Wurfarm, auf Schulterhöhe, 2 bis 3 m entfernt → [Anleitung](docs/Einrichtung.md#kamera-aufstellen)
4. **Unter Einstellungen** „Board suchen“, Wurfarm und Oberarmlänge eintragen, dann unter „Werfen“ den Test starten.

## So hängt alles zusammen

```mermaid
flowchart LR
    K["Webcam seitlich"] --> S["Dartwurfanalyse im Browser"]
    B["Autodarts Board Manager"] -->|Treffer im Heimnetz| S
    S --> D["Würfe auf deinem Gerät"]
```

## Datenschutz

> [!IMPORTANT]
> Kamerabild und Würfe werden nicht hochgeladen. Die Bewegungserkennung [MediaPipe](https://www.npmjs.com/package/@mediapipe/tasks-vision) wird aber beim Start von jsDelivr und Google geladen (rund 23 MB, du brauchst also Internet), und laut ihren [Hinweisen](https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/NOTICE) sendet sie **Leistungs- und Nutzungsdaten an Google**.

Nach einem Test speichert die Seite ein Standbild, auf dem du zu sehen bist. Es bleibt im Browser und steckt in der Datei von „Alles als Datei sichern“. Gib diese Datei nicht weiter, wenn du das nicht willst.

**Fehler melden** (Einstellungen → Hilfe) öffnet einen vorbereiteten, öffentlichen Eintrag auf GitHub. Darin stehen Version, Gerät und die letzten Ereignisse, keine Würfe und keine Bilder. Namen und Netzadressen werden entfernt, und abgeschickt wird erst, wenn du es dort selbst tust.

## Kaffee ausgeben

Die Dartwurfanalyse ist kostenlos und bleibt es. Wenn sie dir beim Training hilft, freue ich mich über einen Kaffee:

[![Buy me a coffee über PayPal](https://img.shields.io/badge/%E2%98%95_Buy_me_a_coffee-PayPal-FFB02E?style=for-the-badge)](https://www.paypal.com/paypalme/MeisterTR)

## Lizenz und Dank

[GPL-3.0](LICENSE): Du darfst das Programm nutzen, ändern und weitergeben. Gibst du eine Fassung weiter, muss ihr Quellcode unter derselben Lizenz offen sein.

- Bewegungserkennung: [MediaPipe](https://github.com/google-ai-edge/mediapipe) und das Pose-Modell von Google, Apache 2.0
- Fenster des Windows-Programms: [WebView2](https://www.nuget.org/packages/Microsoft.Web.WebView2) von Microsoft, © Microsoft Corporation, [Lizenztext](windows/WebView2-Lizenz.txt)
- Ansagen: erzeugt mit [Qwen3-TTS](https://github.com/QwenLM/Qwen3-TTS) (Apache 2.0) mit eigens entworfenen Stimmen, keine echten Personen

<sub>Das Bild ist gerendert und zeigt echte Wurfdaten unter dem Testnamen „Anna“.</sub>

<sub>© 2026 Tobias Rensen (MeisterTR)</sub>
