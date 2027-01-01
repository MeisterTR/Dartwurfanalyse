// Hülle um die Webseite für Windows, das Gegenstück zu android/MainActivity.java: ein Fenster mit WebView2 (Edge, in Windows 11 enthalten).
// Liefert die Seite aus der EXE unter http://localhost/, gibt die Kamera frei und führt den festen Ordner Dokumente\Dartwurfanalyse.
// Gebaut mit dem C#-Compiler, der in Windows steckt (C# 5), siehe bauen.sh.
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

static class Programm {
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr fenster);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr fenster, int wie);

  [STAThread] static void Main() {
    bool erstes;
    using (new Mutex(true, "Dartwurfanalyse", out erstes)) {
      if (!erstes) { // läuft schon: dessen Fenster nach vorn, zwei Fenster würden sich beim Speichern in die Quere kommen
        foreach (Process p in Process.GetProcessesByName(Process.GetCurrentProcess().ProcessName))
          if (p.MainWindowHandle != IntPtr.Zero) { ShowWindow(p.MainWindowHandle, 9); SetForegroundWindow(p.MainWindowHandle); }
        return;
      }
      AppDomain.CurrentDomain.AssemblyResolve += delegate(object s, ResolveEventArgs e) {
        byte[] dll = Inhalt(new AssemblyName(e.Name).Name + ".dll");
        return dll == null ? null : Assembly.Load(dll);
      };
      Zeigen();
    }
  }

  [MethodImpl(MethodImplOptions.NoInlining)] static void Zeigen() { // eigene Methode: erst hier werden die eingebetteten DLLs gebraucht
    Application.EnableVisualStyles();
    Application.Run(new Fenster());
  }

  public static byte[] Inhalt(string name) {
    using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream(name)) {
      if (s == null) return null;
      var m = new MemoryStream();
      s.CopyTo(m);
      return m.ToArray();
    }
  }
}

class Fenster : Form {
  const string START = "http://localhost/index.html";
  const string GITHUB = "https://github.com/MeisterTR/Dartwurfanalyse/";
  const string BRUECKE = "if (location.origin === 'http://localhost') { const o = chrome.webview.hostObjects.sync.App; window.App = { schreiben: (n, i) => o.schreiben(n, i), lesen: () => o.lesen() }; }";
  readonly WebView2 web = new WebView2();
  bool zu;

  [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr fenster, int was, ref int wert, int laenge);
  [DllImport("shlwapi.dll", CharSet = CharSet.Unicode)] static extern int AssocQueryString(int art, int was, string typ, string zusatz, StringBuilder aus, ref int laenge);

  public Fenster() {
    Text = "Dartwurfanalyse";
    Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
    BackColor = web.DefaultBackgroundColor = Color.FromArgb(0x14, 0x17, 0x1a);
    StartPosition = FormStartPosition.CenterScreen;
    Rectangle platz = Screen.PrimaryScreen.WorkingArea;
    ClientSize = new Size(Math.Min(1400, platz.Width - 40), Math.Min(940, platz.Height - 60));
    MinimumSize = new Size(400, 500);
    web.Dock = DockStyle.Fill;
    Controls.Add(web);
  }

  protected override void OnHandleCreated(EventArgs e) {
    base.OnHandleCreated(e);
    int dunkel = 1;
    DwmSetWindowAttribute(Handle, 20, ref dunkel, 4); // Titelleiste wie die Seite
  }

  protected override async void OnLoad(EventArgs e) {
    base.OnLoad(e);
    try {
      string daten = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Dartwurfanalyse");
      Directory.CreateDirectory(daten);
      string lader = Path.Combine(daten, "WebView2Loader.dll"); // die einzige Datei, die nicht aus dem Speicher geladen werden kann
      byte[] dll = Programm.Inhalt("WebView2Loader.dll");
      if (!File.Exists(lader) || !File.ReadAllBytes(lader).SequenceEqual(dll)) File.WriteAllBytes(lader, dll);
      CoreWebView2Environment.SetLoaderDllFolderPath(daten);
      var umgebung = await CoreWebView2Environment.CreateAsync(null, Path.Combine(daten, "Browser"), new CoreWebView2EnvironmentOptions("--autoplay-policy=no-user-gesture-required"));
      await web.EnsureCoreWebView2Async(umgebung);
      CoreWebView2 w = web.CoreWebView2;
      await w.Profile.SetPermissionStateAsync(CoreWebView2PermissionKind.Camera, "http://localhost", CoreWebView2PermissionState.Allow); // schon vor dem ersten Start, sonst bleibt die Kameraliste leer
      w.Settings.AreDevToolsEnabled = false;
      w.Settings.IsStatusBarEnabled = false;
      w.AddHostObjectToScript("App", new Ordner());
      await w.AddScriptToExecuteOnDocumentCreatedAsync(BRUECKE);
      w.AddWebResourceRequestedFilter("http://localhost/*", CoreWebView2WebResourceContext.All); // ohne Port, ein Board unter localhost:3180 bleibt frei
      w.WebResourceRequested += delegate(object s, CoreWebView2WebResourceRequestedEventArgs r) {
        string pfad = new Uri(r.Request.Uri).AbsolutePath.Substring(1);
        byte[] inhalt = Programm.Inhalt("web/" + pfad);
        string typ = pfad.EndsWith(".html") ? "text/html; charset=utf-8" : pfad.EndsWith(".js") ? "text/javascript; charset=utf-8"
          : pfad.EndsWith(".svg") ? "image/svg+xml" : pfad.EndsWith(".mp3") ? "audio/mpeg" : "application/octet-stream";
        r.Response = inhalt == null ? umgebung.CreateWebResourceResponse(null, 404, "Not Found", "")
          : umgebung.CreateWebResourceResponse(new MemoryStream(inhalt), 200, "OK", "Content-Type: " + typ);
      };
      w.PermissionRequested += delegate(object s, CoreWebView2PermissionRequestedEventArgs r) {
        r.State = r.PermissionKind == CoreWebView2PermissionKind.Camera && r.Uri.StartsWith("http://localhost/") ? CoreWebView2PermissionState.Allow : CoreWebView2PermissionState.Deny;
      };
      w.NavigationStarting += delegate(object s, CoreWebView2NavigationStartingEventArgs r) {
        r.Cancel = !r.Uri.StartsWith("http://localhost/") && r.Uri != "about:blank";
      };
      w.NewWindowRequested += delegate(object s, CoreWebView2NewWindowRequestedEventArgs r) {
        r.Handled = true;
        if (r.IsUserInitiated && r.Uri.StartsWith(GITHUB)) ImBrowser(new Uri(r.Uri).AbsoluteUri); // nur die eigene GitHub-Seite (Fehler melden)
      };
      w.Navigate(START);
    } catch (Exception f) {
      MessageBox.Show(f is WebView2RuntimeNotFoundException
        ? "Es fehlt die „WebView2-Runtime“ von Microsoft. In Windows 11 ist sie enthalten, sonst gibt es sie kostenlos unter https://developer.microsoft.com/microsoft-edge/webview2"
        : "Das Programm konnte nicht starten: " + f.Message, "Dartwurfanalyse", MessageBoxButtons.OK, MessageBoxIcon.Error);
      Close();
    }
  }

  // Windows selbst öffnet nur Adressen bis rund 2000 Zeichen, mit Protokoll sind es mehr. Deshalb den Standardbrowser direkt starten.
  static void ImBrowser(string adresse) {
    int laenge = 1024;
    var programm = new StringBuilder(laenge);
    try {
      if (AssocQueryString(0, 2, "https", "open", programm, ref laenge) == 0 && File.Exists(programm.ToString())) Process.Start(programm.ToString(), "\"" + adresse + "\"");
      else Process.Start(adresse);
    } catch (System.ComponentModel.Win32Exception f) { MessageBox.Show("Der Browser ließ sich nicht öffnen: " + f.Message, "Dartwurfanalyse"); }
  }

  // Die Seite sichert offene Würfe, wenn sie verlassen wird. Deshalb erst verlassen, dann schließen.
  protected override void OnFormClosing(FormClosingEventArgs e) {
    base.OnFormClosing(e);
    if (zu || web.CoreWebView2 == null || e.CloseReason != CloseReason.UserClosing) return;
    zu = e.Cancel = true;
    Hide();
    var spaetestens = new System.Windows.Forms.Timer { Interval = 3000 };
    spaetestens.Tick += delegate { spaetestens.Stop(); Close(); };
    spaetestens.Start();
    web.CoreWebView2.NavigationCompleted += delegate { spaetestens.Interval = 500; }; // die Datenbank darf noch fertig schreiben
    web.CoreWebView2.Navigate("about:blank");
  }
}

/// <summary>Dokumente\Dartwurfanalyse, nur eigene dart-*.json</summary>
[ComVisible(true), ClassInterface(ClassInterfaceType.AutoDual)]
public class Ordner {
  readonly string dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments), "Dartwurfanalyse");

  public bool schreiben(string name, string inhalt) {
    if (!Regex.IsMatch(name, @"\Adart-[\w-]+\.json\z")) return false;
    try {
      Directory.CreateDirectory(dir);
      string ziel = Path.Combine(dir, name), neu = ziel + ".neu.json"; // erst fertig schreiben, dann ersetzen
      File.WriteAllText(neu, inhalt);
      if (File.Exists(ziel)) File.Replace(neu, ziel, null); else File.Move(neu, ziel);
      return true;
    } catch (Exception f) {
      if (f is IOException || f is UnauthorizedAccessException) return false;
      throw;
    }
  }

  public string lesen() {
    if (!Directory.Exists(dir)) return "[]";
    var alle = Directory.GetFiles(dir, "dart-*.json").Where(d => Regex.IsMatch(Path.GetFileName(d), @"\Adart-\d{4}-\d\d-\d\d\.json\z")).Select(File.ReadAllText);
    return new System.Web.Script.Serialization.JavaScriptSerializer { MaxJsonLength = int.MaxValue }.Serialize(alle.ToArray());
  }
}
