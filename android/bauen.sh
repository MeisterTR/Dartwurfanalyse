#!/bin/sh
# Baut Dartwurf_<Version>.apk ohne Gradle. Aufruf in Git Bash: sh bauen.sh [zielordner]
# Die Version steht nur an einer Stelle: unten auf der Seite in index.html
# Mit DEBUG=1 davor lässt sich die App am PC über USB untersuchen (chrome://inspect), zum Weitergeben ohne bauen.
# Braucht Android SDK (build-tools, platforms) und das JDK aus Android Studio.
set -e
unset MSYS_NO_PATHCONV   # die Pfade unten müssen für die Windows-Programme umgeschrieben werden
HIER=$(cd "$(dirname "$0")" && pwd); WEB="$HIER/.."; V=$(sed -n 's/.*<footer id="fuss">.* Version \([0-9][0-9]*\.[0-9][0-9]*\.[0-9][0-9]*\).*/\1/p' "$WEB/index.html")
[ -n "$V" ] || { echo "Keine Version im Fuß von index.html gefunden"; exit 1; }
IFS=. read -r V1 V2 V3 <<EOF
$V
EOF
ZIEL=${1:-$HIER/../../3_Sonstiges}/Dartwurf_$V.apk
SDK=${ANDROID_HOME:-$LOCALAPPDATA/Android/Sdk}
BT=$(ls -d "$SDK"/build-tools/* | tail -1); JAR=$(ls -d "$SDK"/platforms/*/android.jar | tail -1)
export JAVA_HOME=${JAVA_HOME:-"C:/Program Files/Android/Android Studio/jbr"}
J="$JAVA_HOME/bin"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
mkdir -p "$T/assets" "$T/classes"
cp -r "$WEB/index.html" "$WEB/wurf.js" "$WEB/logo.svg" "$WEB/stimme" "$T/assets/"
"$BT/aapt2" compile --dir "$HIER/res" -o "$T/res.zip"
"$BT/aapt2" link -o "$T/roh.apk" -I "$JAR" --manifest "$HIER/AndroidManifest.xml" "$T/res.zip" \
  --min-sdk-version 30 --target-sdk-version 34 ${DEBUG:+--debug-mode} \
  --replace-version --version-name "$V" --version-code $((V1 * 10000 + V2 * 100 + V3))
"$J/javac" -encoding utf-8 --release 11 -classpath "$JAR" -d "$T/classes" "$HIER/MainActivity.java"
"$BT/d8.bat" --lib "$JAR" --min-api 30 --output "$T" $(find "$T/classes" -name '*.class')
# Die Seite erst hier dazulegen: aapt2 -A schreibt unter Windows Unterordner mit \ und die Töne fehlen dann
(cd "$T" && "$J/jar" uf roh.apk classes.dex assets)
"$BT/zipalign" -f 4 "$T/roh.apk" "$T/fertig.apk"
# Schlüssel: der Entwickler-Schlüssel des Rechners. Ein Update geht nur mit demselben Schlüssel.
"$BT/apksigner.bat" sign --ks "$USERPROFILE/.android/debug.keystore" --ks-pass pass:android --out "$ZIEL" "$T/fertig.apk"
rm -f "$ZIEL.idsig"
echo "fertig: $ZIEL"
