#!/bin/sh
# Baut Dartwurf_<Version>.exe, eine einzelne Datei ohne Installation. Aufruf in Git Bash: sh bauen.sh [zielordner]
# Die Version steht nur an einer Stelle: unten auf der Seite in index.html
# Braucht nur Windows (der Compiler liegt bei .NET 4) und drei Dateien aus dem NuGet-Paket Microsoft.Web.WebView2:
# Microsoft.Web.WebView2.Core.dll, Microsoft.Web.WebView2.WinForms.dll (lib/net462) und WebView2Loader.dll (x64).
set -e
HIER=$(cd "$(dirname "$0")" && pwd); WEB="$HIER/.."; V=$(sed -n 's/.*<footer id="fuss">.* Version \([0-9][0-9]*\.[0-9][0-9]*\.[0-9][0-9]*\).*/\1/p' "$WEB/index.html")
[ -n "$V" ] || { echo "Keine Version im Fuß von index.html gefunden"; exit 1; }
WV=${WEBVIEW2:-$HIER/../../3_Sonstiges/WebView2}
ZIEL=${1:-$HIER/../../3_Sonstiges}/Dartwurf_$V.exe
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
w() { cygpath -w "$1"; }
cat > "$T/version.cs" <<ENDE
[assembly: System.Reflection.AssemblyTitle("Dartwurfanalyse")]
[assembly: System.Reflection.AssemblyProduct("Dartwurfanalyse")]
[assembly: System.Reflection.AssemblyCompany("MeisterTR")]
[assembly: System.Reflection.AssemblyVersion("$V.0")]
ENDE
{
  echo "-nologo -target:winexe -platform:x64 -optimize -codepage:65001 -warnaserror"
  echo "-out:\"$(w "$T")\\Dartwurf.exe\""
  echo "-win32icon:\"$(w "$HIER/dartwurf.ico")\""
  echo "-win32manifest:\"$(w "$HIER/app.manifest")\""
  echo "-r:System.Web.Extensions.dll"
  for d in Microsoft.Web.WebView2.Core Microsoft.Web.WebView2.WinForms; do echo "-r:\"$(w "$WV/$d.dll")\""; echo "-res:\"$(w "$WV/$d.dll")\",$d.dll"; done
  echo "-res:\"$(w "$WV/WebView2Loader.dll")\",WebView2Loader.dll"
  W=$(w "$WEB")
  for f in index.html wurf.js logo.svg; do echo "-res:\"$W\\$f\",web/$f"; done
  for s in frau mann; do ls "$WEB/stimme/$s" | grep '\.mp3$' | sed "s|.*|-res:\"$(echo "$W" | sed 's/\\/\\\\/g')\\\\stimme\\\\$s\\\\&\",web/stimme/$s/&|"; done
  echo "\"$(w "$T/version.cs")\" \"$(w "$HIER/Dartwurf.cs")\""
} > "$T/bau.rsp"
"$WINDIR/Microsoft.NET/Framework64/v4.0.30319/csc.exe" -noconfig -r:System.dll -r:System.Core.dll -r:System.Drawing.dll -r:System.Windows.Forms.dll "@$(w "$T/bau.rsp")"
mv "$T/Dartwurf.exe" "$ZIEL"
echo "fertig: $ZIEL"
