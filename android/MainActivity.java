package de.meistertr.dartwurf;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.view.WindowManager;
import android.webkit.*;
import org.json.JSONArray;
import java.io.*;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;

/** Hülle um die Webseite: liefert sie aus den App-Dateien, gibt die Kamera frei und führt den festen Ordner. */
public class MainActivity extends Activity {
  private static final String START = "http://localhost/index.html";
  private WebView web;
  private ValueCallback<Uri[]> dateiwahl;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    web = new WebView(this);
    web.setBackgroundColor(0xff14171a);
    setContentView(web);
    WebView.setWebContentsDebuggingEnabled((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setDatabaseEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    web.addJavascriptInterface(new Ordner(), "App");
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
        Uri u = r.getUrl();
        if (!"localhost".equals(u.getHost()) || u.getPort() != -1) return null;   // Netz und Board normal laden
        String pfad = u.getPath().substring(1);
        String typ = pfad.endsWith(".html") ? "text/html" : pfad.endsWith(".js") ? "text/javascript"
            : pfad.endsWith(".svg") ? "image/svg+xml" : pfad.endsWith(".mp3") ? "audio/mpeg" : "application/octet-stream";
        try {
          return new WebResourceResponse(typ, "utf-8", getAssets().open(pfad));
        } catch (IOException e) {
          return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
        }
      }
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        Uri u = r.getUrl();
        if ("localhost".equals(u.getHost())) return false;
        // Nur die eigene GitHub-Seite (Fehler melden) darf hinaus, und nur nach einem Tippen
        if (r.hasGesture() && "https".equals(u.getScheme()) && "github.com".equals(u.getHost()) && u.getPath().startsWith("/MeisterTR/Dartwurfanalyse/"))
          try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (android.content.ActivityNotFoundException e) { }
        return true;
      }
    });
    web.setWebChromeClient(new WebChromeClient() {
      @Override public void onPermissionRequest(PermissionRequest r) {
        r.grant(new String[] { PermissionRequest.RESOURCE_VIDEO_CAPTURE });
      }
      @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
        if (dateiwahl != null) dateiwahl.onReceiveValue(null);
        dateiwahl = cb;
        startActivityForResult(p.createIntent().setType("*/*"), 1);
        return true;
      }
    });
    if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED)
      requestPermissions(new String[] { Manifest.permission.CAMERA }, 1);
    web.loadUrl(START);
  }

  @Override protected void onActivityResult(int anfrage, int ergebnis, Intent daten) {
    if (dateiwahl == null) return;
    dateiwahl.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(ergebnis, daten));
    dateiwahl = null;
  }

  @Override public void onBackPressed() {
    if (web.canGoBack()) web.goBack(); else moveTaskToBack(true);
  }

  /** Dokumente/Dartwurfanalyse, nur eigene dart-*.json */
  private static class Ordner {
    private final File dir = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOCUMENTS), "Dartwurfanalyse");

    @JavascriptInterface public boolean schreiben(String name, String inhalt) {
      if (!name.matches("dart-[\\w-]+\\.json")) return false;
      try {
        dir.mkdirs();
        File neu = new File(dir, name + ".neu.json");   // erst fertig schreiben, dann ersetzen
        Files.write(neu.toPath(), inhalt.getBytes("UTF-8"));
        Files.move(neu.toPath(), new File(dir, name).toPath(), StandardCopyOption.REPLACE_EXISTING);
        return true;
      } catch (IOException e) {
        return false;
      }
    }

    @JavascriptInterface public String lesen() {
      JSONArray alle = new JSONArray();
      File[] dateien = dir.listFiles((d, n) -> n.matches("dart-\\d{4}-\\d\\d-\\d\\d\\.json"));
      if (dateien != null)
        for (File f : dateien)
          try { alle.put(new String(Files.readAllBytes(f.toPath()), "UTF-8")); } catch (IOException ignored) { }
      return alle.toString();
    }
  }
}
