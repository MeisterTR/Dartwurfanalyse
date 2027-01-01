// Rechenteil der Dartwurfanalyse, ohne Browser nutzbar (Test: node wurf.test.js)
// Punkte in Pixeln (y nach unten), Zeiten in ms.

const CFG = {
  minStreckung: 50, // Grad: so weit muss der Ellbogen aufgehen
  maxDauer: 450, // ms: so schnell muss das passieren, langsamer = kein Wurf
  maxAusholen: 100, // Grad: so weit muss der Arm vorher gebeugt sein, sonst wurde er nur gehoben (echte Würfe: 30 bis 73)
  endWinkel: 130, // Grad: so gestreckt muss der Arm am Ende sein
  spitze: 250, // ms: so lange nach der Erkennung wird die volle Streckung gesucht
  nachlauf: 800, // ms: so lange wird das Nachhalten beobachtet
  sprung: 30, // Grad: so weit darf ein einzelnes Bild über oder unter beiden Nachbarn liegen, der Rest gilt als Messfehler
  vorlauf: 1200, // ms: so weit vor dem hintersten Punkt wird nach dem Beginn des Ausholens gesucht
  maxLuecke: 200, // ms ohne Armpunkte, danach fängt die Erkennung neu an
};

const abstand = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function median(a) {
  const s = [...a].sort((x, y) => x - y);
  return (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2;
}

// Winkel bei b in Grad, 180 = gestreckter Arm
function winkel(a, b, c) {
  const d = Math.atan2(a.y - b.y, a.x - b.x) - Math.atan2(c.y - b.y, c.x - b.x);
  const g = Math.abs((d * 180) / Math.PI) % 360;
  return g > 180 ? 360 - g : g;
}

// Punkte des mittleren von drei Bildern, Ausreißer durch den mittleren Wert ersetzt. Am Handy kommen die drei Bilder
// von drei Erkennungen, und eine davon greift manchmal daneben. Liegen die Bilder weit auseinander, bliebe
// vom gestreckten Arm nichts übrig, dann gilt der Punkt wie gemessen.
function glaetten(vor, mitte, nach) {
  if (!vor.punkte || !mitte.punkte || !nach.punkte || nach.t - vor.t > 90) return mitte.punkte;
  return mitte.punkte.map((p, i) => Object.fromEntries(['x', 'y', 'visibility'].map((k) => [k, [vor.punkte[i][k], p[k], nach.punkte[i][k]].sort((a, b) => a - b)[1]])));
}

class Wurferkenner {
  constructor(oberarmCm = 30, cfg = CFG) {
    this.oberarmCm = oberarmCm;
    this.cfg = cfg;
    this.reset();
  }

  reset() {
    this.p = [];
    this.start = null; // weitestes Ausholen des laufenden Wurfs
    this.tErkannt = 0;
  }

  // s, e, h = Schulter, Ellbogen, Handgelenk. Gibt den fertigen Wurf zurück, sonst null.
  push(t, s, e, h) {
    const c = this.cfg;
    const p = this.p;
    if (p.length && t - p.at(-1).t > c.maxLuecke) this.reset();
    this.p.push({ t, s, e, h, roh: winkel(s, e, h) });
    if (this.p.length < 3) return null;

    // Einzelne Ausreißer kappen, deshalb ein Bild Verzug. Kein Median: Bei 15 Bildern/s ist der Arm
    // oft nur auf einem einzigen Bild gestreckt, der Median hat solche Würfe verschluckt.
    const [a, b, d] = this.p.slice(-3);
    b.w = Math.max(Math.min(a.roh, d.roh) - c.sprung, Math.min(Math.max(a.roh, d.roh) + c.sprung, b.roh));
    this.p = this.p.filter((x) => t - x.t < c.maxDauer + c.nachlauf + 500 + c.vorlauf);

    if (!this.start) {
      const fenster = this.p.filter((x) => x.w !== undefined && b.t - x.t <= c.maxDauer);
      const min = fenster.reduce((m, x) => (x.w <= m.w ? x : m));
      if (b.w >= c.endWinkel && b.w - min.w >= c.minStreckung) {
        this.start = min;
        this.tErkannt = b.t;
      }
      return null;
    }
    if (b.t - this.tErkannt < c.spitze) return null;

    // Kein Wurf (null) wird sofort verworfen: Beim Hochnehmen des nächsten Pfeils streckt sich der Arm auch,
    // und der echte Wurf folgt oft schon innerhalb des Nachlaufs. Was nach der Streckung kam, bleibt deshalb erhalten.
    const wurf = this.auswerten();
    if (wurf && b.t - this.tErkannt < c.nachlauf) return null;
    this.start = null;
    this.p = this.p.filter((x) => x.t >= this.ende.t);
    return wurf;
  }

  auswerten() {
    const { start, tErkannt, cfg } = this;
    const q = this.p.filter((x) => x.w !== undefined && x.t >= start.t);
    const ende = this.ende = q.filter((x) => x.t <= tErkannt + cfg.spitze).reduce((m, x) => (x.w > m.w ? x : m));
    const vor = q.filter((x) => x.t <= ende.t);
    const oberarm = median(vor.map((x) => abstand(x.s, x.e)));
    // Hand weit unter der Schulter: Arm nur fallen gelassen, nicht geworfen
    if (ende.h.y - ende.s.y > 0.8 * oberarm || start.w > cfg.maxAusholen) return null;

    // Ausholen: rückwärts vom hintersten Punkt, solange die Hand nicht unten hängt (Pfeil holen).
    // Die Suche endet, wo der Arm kurz ruhig stand (Zielen), sonst liefe sie bis in die Bewegung davor.
    // Es beginnt, wo der Ellbogen zuletzt noch fast so weit offen war wie dort.
    const davor = [];
    for (let i = this.p.indexOf(start) - 1; i >= 0; i--) {
      const x = this.p[i];
      if (x.w === undefined || start.t - x.t > cfg.vorlauf || x.h.y - x.s.y > 0.8 * oberarm) break;
      davor.unshift(x);
      // Ruhig: höchstens 6° Unterschied über gut 0,1 s, und schon deutlich offener als am hintersten Punkt
      const kurz = davor.filter((y) => y.t - x.t <= 150);
      const w = kurz.map((y) => y.w);
      if (kurz.at(-1).t - x.t >= 100 && Math.max(...w) - Math.min(...w) <= 6 && Math.min(...w) - start.w >= 10) break;
    }
    const offen = Math.max(start.w, ...davor.map((x) => x.w));
    const hub = offen - start.w;
    const aus = hub < 10 ? [] : davor.slice(davor.findLastIndex((x) => x.w >= offen - 0.1 * hub)); // unter 10° ist kein Ausholen zu sehen

    const cm = this.oberarmCm / oberarm;
    // Werte der Ausholphase, nur wenn eine zu sehen ist. Dauer ohne das Zielen davor und das Anhalten danach.
    const hinten = aus.length ? {
      ausholzeit: [...aus, start].find((x) => x.w <= start.w + 0.1 * hub).t - aus[0].t,
      ellbogenAus: Math.max(...aus.map((x) => abstand(x.e, start.e))) * cm,
    } : {};
    const nach = q.filter((x) => x.t >= ende.t);
    const ab = nach.find((x) => x.w < ende.w - 20 || x.h.y - ende.h.y > oberarm / 2);
    return {
      t: tErkannt,
      ausholen: start.w,
      ...hinten,
      strecken: ende.w,
      ellbogen: Math.max(...vor.map((x) => abstand(x.e, start.e))) * cm,
      schulter: Math.max(...vor.map((x) => abstand(x.s, start.s))) * cm,
      nachhalten: (ab ?? nach.at(-1)).t - ende.t,
      // Weg des Arms vom Zielen über den hintersten Punkt (bahn[um]) bis zur Streckung, je Bild Schulter, Ellbogen, Hand in Pixeln
      um: aus.length,
      bahn: [...aus, ...vor].map((x) => [x.s, x.e, x.h].map((p) => [Math.round(p.x), Math.round(p.y)])),
    };
  }
}

// ---- Scheibe und Autodarts ----
const FELDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
// Autodarts (/api/state, v2.1.1) liefert je Pfeil segmentName, segmentNumber, multiplier, bed, coordsX, coordsY.
// y zeigt nach oben. Dass 1 = Außenkante Doppelring (170 mm) ist, ist eine Annahme,
// deshalb prüft passtZumFeld() jeden Pfeil, bevor ein Abstand angezeigt wird.
const RADIUS = 170;

// Eingabe des Nutzers -> Adresse des Board Managers, z. B. „192.168.1.20“ -> „http://192.168.1.20:3180“, null = keine Adresse
function boardAdresse(text) {
  const t = text.trim();
  try {
    const u = new URL(/^https?:\/\//i.test(t) ? t : 'http://' + t);
    if (u.username || !/^[\w.:[\]-]+$/.test(u.hostname)) return null;
    if (!u.port && u.protocol === 'http:') u.port = '3180';
    return u.origin;
  } catch { return null; }
}

function zielpunkt(name) {
  if (name === 'Bull') return { x: 0, y: 0 };
  const w = (FELDER.indexOf(+name.slice(1)) * 18 * Math.PI) / 180;
  const r = name[0] === 'T' ? 103 : 166;
  return { x: Math.sin(w) * r, y: Math.cos(w) * r };
}

function passtZumFeld(pfeil, x, y) {
  const nr = pfeil.segmentNumber;
  const r = Math.hypot(x, y);
  if (nr === 25 || nr === 50) return r < 19; // welche Nummer Autodarts beim Bull meldet, ist noch nicht geprüft
  if (!FELDER.includes(nr)) return r > 160;
  const grad = ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360;
  const diff = Math.abs(((grad - FELDER.indexOf(nr) * 18 + 540) % 360) - 180);
  const daneben = /^M/.test(pfeil.segmentName); // z. B. M1: außerhalb der Wertung, in Richtung der 1
  const ring = daneben ? [165, 400] : { 2: [159, 173], 3: [96, 110] }[pfeil.multiplier]
    ?? { SingleInner: [13, 102], SingleOuter: [104, 165] }[pfeil.bed] ?? [13, 165];
  return diff <= 11 && r >= ring[0] && r <= ring[1];
}

// Autodarts-Pfeil -> { feld, ziel, dx, dy, abstand } in mm vom Ziel aus (dx rechts, dy oben), abstand null = Koordinaten unklar
function treffer(pfeil, ziel) {
  const x = pfeil?.coordsX * RADIUS;
  const y = pfeil?.coordsY * RADIUS;
  const ok = Number.isFinite(x) && Number.isFinite(y) && passtZumFeld(pfeil, x, y);
  const z = zielpunkt(ziel);
  return { feld: String(pfeil?.segmentName ?? '?'), ziel, dx: x - z.x, dy: y - z.y, abstand: ok ? abstand({ x, y }, z) : null };
}

// Hängt Treffer an den letzten passenden Wurf. Erst nach 1 s, weil ein Wurf erst nach dem Nachlauf fertig ist.
// Hat die Kamera den Wurf nicht erfasst, kommt der Treffer ohne Bewegungswerte in die Liste.
function zuordnen(wuerfe, offen, jetzt) {
  return offen.filter((o) => {
    if (jetzt - o.t < 1000) return true;
    const w = wuerfe.findLast((x) => !x.treffer && o.t >= x.t && o.t - x.t < 3000);
    if (w) w.treffer = o.treffer;
    else {
      wuerfe.push({ t: o.t, treffer: o.treffer });
      wuerfe.sort((x, y) => x.t - y.t);
    }
    return false;
  });
}

// ---- Bewegung ----
// Mit Ausholen (um > 0) sind es zwei Hälften, damit bei jedem Wurf der hinterste Punkt an derselben Stelle liegt.
function gleichmaessig(bahn, um = 0) {
  if (!um) return schritte(bahn, 41, true);
  return [...schritte(bahn.slice(0, um + 1), 21), ...schritte(bahn.slice(um), 21, true).slice(1)];
}

// Bringt ein Stück Armbahn auf n gleich lange Schritte der Hand. `vorn`: endet, sobald die Hand vorne steht.
// So lassen sich Würfe mit verschieden vielen Bildern vergleichen. Das Tempo geht dabei verloren.
function schritte(bahn, n, vorn) {
  const schritt = bahn.slice(1).map((x, i) => Math.hypot(x[2][0] - bahn[i][2][0], x[2][1] - bahn[i][2][1]));
  const max = Math.max(...schritt);
  const steht = !vorn ? -1 : schritt.findIndex((s, i) => i > schritt.indexOf(max) && s < 0.3 * max); // danach sinkt die Hand nur noch ab
  const weg = [0];
  for (const s of steht < 0 ? schritt : schritt.slice(0, steht + 1)) weg.push(weg.at(-1) + s);
  return Array.from({ length: n }, (_, i) => {
    const z = weg.at(-1) * (i / (n - 1));
    const j = Math.max(1, weg.findIndex((w) => w >= z));
    const k = (z - weg[j - 1]) / (weg[j] - weg[j - 1] || 1);
    return bahn[j].map((p, m) => p.map((v, a) => bahn[j - 1][m][a] + k * (v - bahn[j - 1][m][a])));
  });
}

// Lage im Bild: Schulter beim Ausholen, Länge des Oberarms, Wurfrichtung (1 = nach rechts)
function lageImBild(bahn, um = 0) {
  const [s] = bahn[um];
  return { x: s[0], y: s[1], l: median(bahn.map(([a, b]) => Math.hypot(a[0] - b[0], a[1] - b[1]))), r: bahn.at(-1)[2][0] < s[0] ? -1 : 1 };
}

// Mittlere Bewegung mehrerer Würfe, eingepasst in die Lage `ziel`. Schulter und Oberarm werden zur Deckung gebracht,
// damit auch Würfe aus Tests mit anderer Kamerastellung dazupassen.
// Vereinfacht: gleicht Abstand und Seite der Kamera aus, nicht ihren Blickwinkel
function mittelbahn(wuerfe, ziel) {
  const alle = wuerfe.map((w) => {
    const { x, y, l, r } = lageImBild(w.bahn, w.um);
    return gleichmaessig(w.bahn, w.um).map((arm) => arm.map((p) => [((p[0] - x) / l) * r, (p[1] - y) / l]));
  });
  return alle[0].map((arm, i) => arm.map((_, m) => [
    ziel.x + ziel.r * ziel.l * mittel(alle.map((b) => b[i][m][0])),
    ziel.y + ziel.l * mittel(alle.map((b) => b[i][m][1])),
  ]));
}

// Beste 15 % der letzten 200 Würfe auf dieses Ziel, mindestens 5. Weniger = noch kein Mittel (leere Liste).
// Nur gleiches Ziel: Für die 19 endet die Hand mehrere cm tiefer als für die 20.
function besteBahnen(tests, ziel, mitAusholen) {
  const alle = tests.flatMap((t) => t.wuerfe).filter((w) => w.bahn && (!mitAusholen || w.um) && w.treffer?.ziel === ziel && w.treffer.abstand != null).slice(-200);
  if (alle.length < 5) return [];
  return alle.sort((a, b) => a.treffer.abstand - b.treffer.abstand).slice(0, Math.max(5, Math.round(alle.length * 0.15)));
}

const mittel = (a) => a.reduce((s, x) => s + x, 0) / a.length;
// Robust (MAD): ein einzelner Messfehler der Kamera soll nicht als ungleichmäßiger Wurf zählen
function streuung(a) {
  const m = median(a);
  return 1.4826 * median(a.map((x) => Math.abs(x - m)));
}
const zahl = (x, n = 0) => x.toLocaleString('de-DE', { minimumFractionDigits: n, maximumFractionDigits: n });

// ---- Testauswertung ----
// richtwert: ab dieser Streuung gilt ein Wert als schwankend. Eigene Startwerte, keine Norm.
// offen: in diese Richtung gibt es kein Zuviel (weniger Wackeln, längeres Nachhalten)
// hoch, tief: Ansage, wenn ein schlechter Wurf darüber oder darunter lag
// Kein Wert hat ein festes Soll, verglichen wird mit den eigenen guten Würfen. richtwert = übliche Streuung innerhalb einer Serie,
// für beide Ellbogenwerte aus 17 echten Serien (Median 2,0 und 2,3 cm), sonst über dem Messrauschen (Schulter 0,6 bis 1,6 cm).
// nurZeigen: steht in der Tabelle, gilt aber nie als Grund. Beides läuft über das Loslassen hinaus, dort bewegt sich der Ellbogen
// auch bei Guten, und der Pfeil ist schon weg. Quellen: Projektnotiz, Abschnitt Wurftechnik.
const WERTE = [
  { k: 'ausholen', name: 'Ausholen', einheit: '°', n: 0, richtwert: 5, mehr: 'Wenn du weniger weit ausholst', hoch: 'weniger weit ausgeholt als sonst', tief: 'weiter ausgeholt als sonst', tipp: 'Immer gleich weit ausholen, kurz anhalten, dann erst werfen.' },
  { k: 'strecken', name: 'Strecken', einheit: '°', n: 0, richtwert: 5, mehr: 'Wenn du den Arm weiter streckst', hoch: 'den Arm weiter gestreckt als sonst', tief: 'den Arm weniger gestreckt als sonst', tipp: 'Den Arm jedes Mal gleich weit Richtung Ziel durchstrecken.' },
  { k: 'ellbogen', name: 'Ellbogen wandert', einheit: ' cm', n: 1, richtwert: 2.5, offen: 'unten', nurZeigen: true },
  { k: 'schulter', name: 'Schulter wandert', einheit: ' cm', n: 1, richtwert: 1.5, offen: 'unten', mehr: 'Wenn die Schulter mehr wandert', hoch: 'die Schulter mehr bewegt als sonst', tipp: 'Oberkörper ruhig halten, nur der Arm bewegt sich.' },
  { k: 'nachhalten', name: 'Nachhalten', einheit: ' ms', n: 0, richtwert: 120, offen: 'oben', nurZeigen: true },
  { k: 'ausholzeit', name: 'Ausholdauer', einheit: ' ms', n: 0, richtwert: 100, mehr: 'Wenn du langsamer ausholst', hoch: 'langsamer ausgeholt als sonst', tief: 'schneller ausgeholt als sonst', tipp: 'Jedes Mal im gleichen Tempo nach hinten führen, nicht reißen.' },
  { k: 'ellbogenAus', name: 'Ellbogen beim Ausholen', einheit: ' cm', n: 1, richtwert: 2.5, offen: 'unten', mehr: 'Wenn der Ellbogen beim Ausholen mehr wandert', hoch: 'den Ellbogen beim Ausholen mehr bewegt als sonst', tipp: 'Beim Ausholen nur den Unterarm bewegen, der Ellbogen bleibt stehen.' },
];
const GRUENDE = WERTE.filter((d) => !d.nurZeigen);
const spalte = (wuerfe, k) => wuerfe.map((w) => w[k]).filter((v) => v != null);
const mitWert = (w, v) => zahl(v, w.n) + w.einheit;

function rang(a) {
  const s = [...a].sort((p, q) => p - q);
  return a.map((x) => (s.indexOf(x) + s.lastIndexOf(x)) / 2);
}

// Rangkorrelation nach Spearman. Rückgabe r, oder 0 wenn der Zusammenhang nicht deutlich ist (t < 3).
function zusammenhang(paare) {
  const n = paare.length;
  if (n < 12) return 0;
  const [a, b] = [rang(paare.map((p) => p[0])), rang(paare.map((p) => p[1]))];
  const [ma, mb] = [mittel(a), mittel(b)];
  const oben = a.reduce((s, x, i) => s + (x - ma) * (b[i] - mb), 0);
  const unten = Math.sqrt(a.reduce((s, x) => s + (x - ma) ** 2, 0) * b.reduce((s, x) => s + (x - mb) ** 2, 0));
  const r = unten ? oben / unten : 0;
  return Math.abs(r) * Math.sqrt((n - 2) / Math.max(1e-9, 1 - r * r)) >= 3 ? r : 0;
}

// Persönlicher Bestbereich aus den besten 15 % der letzten 200 Würfe (so viele nimmt auch die Studie arXiv 2604.01130).
// Gibt { beste, je } zurück oder { fehlen }, solange es unter 40 Würfe sind.
function bestbereich(tests) {
  const alle = tests.flatMap((t) => t.wuerfe).filter((w) => w.treffer?.abstand != null && w.ausholen != null).slice(-200);
  if (alle.length < 40) return { fehlen: 40 - alle.length };
  const beste = alle.sort((a, b) => a.treffer.abstand - b.treffer.abstand).slice(0, Math.max(10, Math.round(alle.length * 0.15)));
  const je = Object.fromEntries(WERTE.flatMap((d) => {
    const v = spalte(beste, d.k);
    if (v.length < 5) return []; // Ausholwerte gibt es erst bei neueren Würfen
    const breite = Math.max(streuung(v), d.richtwert / 2);
    return [[d.k, { mitte: median(v), breite, von: Math.max(0, median(v) - breite), bis: median(v) + breite }]];
  }));
  return { beste, je, abstand: median(alle.map((w) => w.treffer.abstand)) };
}
// -1 = unter dem Bestbereich, 0 = drin, 1 = darüber
const lage = (d, v, b) => (v < b.von && d.offen !== 'unten' ? -1 : v > b.bis && d.offen !== 'oben' ? 1 : 0);
const bereichText = (d, b) => (d.offen === 'unten' ? 'bis ' + mitWert(d, b.bis) : d.offen === 'oben' ? 'ab ' + mitWert(d, b.von) : `${zahl(b.von, d.n)}–${mitWert(d, b.bis)}`);

// ---- Sprachansagen ----
// Jeder Satz ist eine Tondatei in stimme/<Stimme>/. Was hier dazukommt, muss auch in alleAnsagen() stehen.
const PFEILE = ['Erster Pfeil', 'Zweiter Pfeil', 'Dritter Pfeil'];
const WOHIN = ['zu weit rechts', 'zu weit links', 'zu hoch', 'zu tief'];
const OHNE_TIPP = 'Keine deutliche Schwäche.';
const tondatei = (satz) => satz.toLowerCase().replace(/[äöüß]/g, (c) => ({ ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' })[c]).replace(/[^a-z0-9]+/g, '-').replace(/-$/, '') + '.mp3';
// Am Testende: mittlerer Abstand zum Ziel. Auf 5 mm gerundet, sonst bräuchte jeder Millimeter eine eigene Tondatei.
const satzSchnitt = (v) => (v > 150 ? 'Im Schnitt mehr als 150 Millimeter vom Ziel.' : `Im Schnitt ${v} Millimeter vom Ziel.`);
function schnittGesagt(wuerfe) {
  const a = wuerfe.map((w) => w.treffer?.abstand).filter((v) => v != null);
  return a.length ? [satzSchnitt(Math.max(5, Math.round(mittel(a) / 5) * 5))] : [];
}

function alleAnsagen() {
  const richtungen = [...WOHIN, ...WOHIN.slice(0, 2).flatMap((x) => WOHIN.slice(2).map((y) => x + ' und ' + y))];
  return [...new Set([
    ...FELDER.flatMap((n) => ['S' + n, 'D' + n, 'T' + n]).concat('M1', 'S25', 'Bull', '?').map(feldGesagt),
    'Gut.', 'Zu gestreckt.', 'Pfeile ziehen.', ...PFEILE.flatMap((p) => WOHIN.map((g) => `${p}: ${g}.`)), ...GRUENDE.flatMap((d) => [d.hoch, d.tief]).filter(Boolean).map((g) => `Mehrmals ${g}.`),
    'Test fertig.', 'Aufwärmen.', 'Jetzt wird gemessen.', 'Jetzt üben.', 'Zweiter Durchgang.', 'Einheit fertig.', OHNE_TIPP, ...Array.from({ length: 31 }, (_, i) => satzSchnitt(5 * (i + 1))), ...GRUENDE.map((d) => d.tipp), ...richtungen.map((r) => `Du wirfst im Schnitt ${r}.`),
    'Deine Pfeile streuen vor allem in der Höhe.', 'Deine Pfeile streuen vor allem seitlich.', 'Gegen Ende wirst du ungenauer.', 'Am Anfang warst du ungenauer.',
    'Autodarts hängt.', 'Autodarts ist gestoppt.', 'Autodarts meldet einen Fehler.', 'Autodarts antwortet nicht.',
  ])];
}

// Autodarts nennt den grünen Ring nur „25“, in Tabellen liest sich das wie eine Pfeilnummer oder ein Maß
const feldText = (feld) => (/^S?25$/.test(feld) ? 'Bull 25' : feld);
function feldGesagt(feld) {
  if (/^M/.test(feld)) return 'daneben';
  if (/bull|50|^D25/i.test(feld)) return 'Bull';
  const [, ring, nr] = feld.match(/^([SDT]?)(\d+)$/) ?? [];
  return nr ? ({ T: 'Triple ', D: 'Doppel ' }[ring] ?? '') + nr : 'nicht erkannt';
}

const zaehlt = (t) => (t.ziel === 'Bull' ? t.abstand <= 16 : t.feld[0] !== 'M' && t.feld.slice(1) === t.ziel.slice(1));
const genau = (t) => (t.ziel === 'Bull' ? t.abstand <= 6.4 : t.feld === t.ziel);

// Was hängt bei dieser Person mit den Treffern zusammen? Über alle Serien, aber nur innerhalb jeder Serie verglichen,
// sonst zählten Tagesform und Kamerastandort mit. Gefragt ist: Liegt der Pfeil weiter weg, wenn der Wert anders ist als üblich?
// Links und rechts sieht die Kamera von der Seite nicht, deshalb eine Liste zum Selbstprüfen (übliche Trainertipps)
const SEITE = 'Prüfe: Füße bei jedem Wurf an derselben Stelle. Ellbogen zeigt zum Ziel, nicht nach außen. Hand geht gerade zum Ziel und bleibt kurz stehen. Alle Finger lassen den Pfeil los, ohne ihn zu verdrehen.';
const AB_PFEILE = 200; // darunter gehen auch echte Zusammenhänge im Zufall unter
function wasZaehlt(tests) {
  const serien = tests.map((t) => t.wuerfe.filter((w) => w.treffer?.abstand != null)).filter((s) => s.length >= 8);
  const werte = WERTE.map((d) => {
    const je = serien.map((s) => s.filter((w) => w[d.k] != null)).filter((p) => p.length >= 8);
    // Weicht der Wert vom Üblichen ab, liegt der Pfeil weiter weg
    const weg = zusammenhang(je.flatMap((p) => {
      const m = median(spalte(p, d.k));
      const [a, b] = [rang(p.map((w) => Math.abs(w[d.k] - m))), rang(p.map((w) => w.treffer.abstand))];
      return a.map((x, i) => [x / p.length, b[i] / p.length]);
    }));
    // Wandern die Treffer mit dem Wert mit, seitlich oder in der Höhe? Je Serie um die Mittelwerte, damit Ziel und Kamera nicht mitspielen
    const mit = ['dx', 'dy'].map((k) => Math.abs(zusammenhang(je.flatMap((p) => {
      const [m, h] = [mittel(spalte(p, d.k)), mittel(p.map((w) => w.treffer[k]))];
      return p.map((w) => [w[d.k] - m, w.treffer[k] - h]);
    }))));
    return { ...d, r: Math.max(0, weg, ...mit) };
  });
  // Gleicht jemand Fehlwürfe zu stark aus, landet der nächste Pfeil auf der anderen Seite (van Beers u. a. 2013: Anfänger −0,09, Experten 0,01)
  let [oben, unten, paare] = [0, 0, 0];
  for (const s of serien) for (const k of ['dx', 'dy']) {
    const m = mittel(s.map((w) => w.treffer[k]));
    const v = s.reduce((x, w) => x + (w.treffer[k] - m) ** 2, 0) / s.length;
    unten += v * (s.length - 1);
    for (let i = 1; i < s.length; i++) if (s[i].treffer.ziel === s[i - 1].treffer.ziel) {
      oben += (s[i].treffer[k] - m) * (s[i - 1].treffer[k] - m) + v / s.length; // das eigene Mittel drückt den Wert um 1/n
      paare += 0.5;
    }
  }
  return { pfeile: serien.flat().filter((w) => w.ausholen != null).length, werte, paare, folge: unten ? oben / unten : 0 };
}

// Was am Arm deutlich anders war als bei den guten Würfen, das Auffälligste zuerst
function auffaellig(w, gute) {
  return GRUENDE.flatMap((d) => {
    const v = spalte(gute, d.k);
    if (w[d.k] == null || v.length < 3) return [];
    const z = (w[d.k] - median(v)) / Math.max(streuung(v), d.richtwert / 2);
    // Länger nachhalten oder weniger wandern als sonst ist nie der Grund für einen schlechten Wurf
    const schlimm = d.offen === 'oben' ? -z : d.offen === 'unten' ? z : Math.abs(z);
    return schlimm > 2 ? [{ z: schlimm, kurz: z > 0 ? d.hoch : d.tief, text: `${d.name} ${mitWert(d, w[d.k])}, bei guten Würfen ${mitWert(d, median(v))}` }] : [];
  }).sort((a, b) => b.z - a.z);
}

// Lob direkt nach dem Pfeil. Beides muss stimmen:
// 1. nah am Ziel: genau getroffen, oder „gut“ wie auf der Tafel (nähere Hälfte der Serie). Unter 6 Treffern zählt der typische Abstand aller gespeicherten Würfe.
// 2. Arm wie bei den eigenen besten Würfen, am Anfang wie bei den guten dieser Serie. Ohne Vergleich kein Lob.
function gutGeworfen(w, wuerfe, best) {
  if (w?.treffer?.abstand == null || w.ausholen == null) return false;
  const h = wuerfe.filter((x) => x.treffer?.abstand != null);
  const serie = median(h.map((x) => x.treffer.abstand));
  const grenze = h.length >= 6 ? serie : best?.abstand ?? -1;
  const gute = best?.beste ?? h.filter((x) => x !== w && x.ausholen != null && x.treffer.abstand <= serie);
  return (genau(w.treffer) || w.treffer.abstand <= grenze) && gute.length >= 3 && !auffaellig(w, gute).length;
}

// Sofort nach dem Pfeil, damit man weiß, welcher es war. Schwelle wie beim Lob, „Gut“ und das hier schließen sich also aus
const WEIT = WERTE.find((d) => d.k === 'strecken').hoch;
const zuGestreckt = (w, best) => !!best?.beste && auffaellig(w, best.beste).some((a) => a.kurz === WEIT);

// Sätze nach der Aufnahme: Pfeile ziehen, dazu was an schlechten Pfeilen anders war. n = Pfeile im Board
function rundeGesagt(wuerfe, n, best) {
  const { noten } = testAuswerten(wuerfe, best);
  const h = wuerfe.map((w, i) => ({ ...w, note: noten[i] })).filter((w) => w.treffer);
  const letzte = h.slice(-n);
  const saetze = letzte.flatMap((w, i) => {
    if (w.note !== 'schlecht') return [];
    const { dx, dy } = w.treffer;
    return [`${PFEILE[n - letzte.length + i]}: ${Math.abs(dx) > Math.abs(dy) ? WOHIN[dx > 0 ? 0 : 1] : WOHIN[dy > 0 ? 2 : 3]}.`];
  });
  // Arm: höchstens ein Hinweis, nur was in dieser Aufnahme mindestens zweimal anders war und nicht schon in der davor.
  // Bei fünf Werten je Wurf ist sonst oft zufällig einer auffällig, und der Grund für den Fehlwurf ist er damit nicht.
  const gute = best?.beste ?? h.filter((w) => w.note === 'gut');
  const mehrmals = (l) => l.flatMap((w) => auffaellig(w, gute).map((a) => a.kurz)).filter((x, i, alle) => alle.indexOf(x) < i);
  const vorher = mehrmals(h.slice(0, -n).slice(-3));
  const neu = mehrmals(letzte).find((x) => !vorher.includes(x));
  return ['Pfeile ziehen.', ...saetze, ...(neu ? [`Mehrmals ${neu}.`] : [])];
}

// Mittlerer Abstand von der eigenen Mitte. Ohne √(n/(n−1)) sähen kurze Serien besser aus als lange
function streukreis(treffer) {
  const n = treffer.length;
  const mitte = { x: mittel(treffer.map((t) => t.dx)), y: mittel(treffer.map((t) => t.dy)) };
  const r = treffer.map((t) => Math.hypot(t.dx - mitte.x, t.dy - mitte.y));
  const m = mittel(r);
  return { mitte, streukreis: m * Math.sqrt(n / (n - 1)), unsicher: 1.96 * Math.sqrt(mittel(r.map((v) => (v - m) ** 2)) / n) };
}

// ---- Trainingstage ---- Ein Test mit 21 Pfeilen schwankt um ±13 %, erst ganze Tage zeigen etwas
const tagVon = (t) => new Date(t.datum).toLocaleDateString('sv'); // JJJJ-MM-TT nach Ortszeit
const TAG_AB = 20; // Pfeile auf ein Ziel, darunter ist ein Tag zu ungenau
function formtage(tests, ziel) {
  const tage = new Map();
  for (const t of tests) for (const { treffer: x } of t.wuerfe) {
    if (x?.abstand == null || x.ziel !== ziel || t.art === 'warm') continue;
    const tag = tagVon(t);
    if (!tage.has(tag)) tage.set(tag, []);
    tage.get(tag).push(x);
  }
  return [...tage].filter(([, l]) => l.length >= TAG_AB).sort(([a], [b]) => a.localeCompare(b)).map(([tag, l]) => ({ tag, n: l.length, ...streukreis(l) }));
}

// Die ersten sechs gegen die letzten sechs Trainingstage, vorher findet kein Verfahren echten Fortschritt. 2,5 = Unterschied geteilt
// durch seine Unsicherheit: Bei gleichem Können steht an einem beliebigen Tag in rund 2 % der Fälle „besser“ da (wurf.test.js)
const FORMTAGE = 6;
function formUrteil(tage) {
  if (tage.length < 2 * FORMTAGE) return { urteil: null, fehlen: 2 * FORMTAGE - tage.length };
  const [a, b] = [tage.slice(0, FORMTAGE), tage.slice(-FORMTAGE)].map((l) => l.map((t) => Math.log(t.streukreis)));
  const [ma, mb] = [mittel(a), mittel(b)];
  const varianz = (l, m) => l.reduce((x, v) => x + (v - m) ** 2, 0) / (l.length - 1);
  const t = (ma - mb) / Math.sqrt((varianz(a, ma) + varianz(b, mb)) / FORMTAGE);
  return { anfang: Math.exp(ma), jetzt: Math.exp(mb), urteil: t > 2.5 ? 'besser' : t < -2.5 ? 'schlechter' : 'offen' };
}

// Eine Einheit endet nach 30 Minuten ohne Serie. Das Datum einer Serie ist ihr Ende, die Dauer steht in den Wurfzeiten
const PAUSE = 30 * 60e3;
function einheiten(tests) {
  const liste = [];
  for (const t of tests) {
    const bis = Date.parse(t.datum);
    const von = bis - ((t.wuerfe.at(-1)?.t - t.wuerfe[0]?.t) || 0);
    const e = liste.at(-1);
    if (e && von - e.bis < PAUSE) e.bis = Math.max(bis, e.bis); else liste.push({ von, bis });
  }
  return liste;
}

// ---- Geführte Einheit ---- Was nach dem Messen geübt wird: erst ein regelmäßiger Versatz (am leichtesten zu ändern),
// sonst das klar ungenaueste Ziel (ab 100 Pfeilen je Ziel, darunter ist „am schlechtesten“ meist Zufall), sonst die Runde
function schwaeche(tests, ziel) {
  const je = {};
  for (const t of tests) if (t.art !== 'warm') for (const { treffer: x } of t.wuerfe) if (x?.abstand != null) (je[x.ziel] ??= []).push(x);
  const l = (je[ziel] ?? []).slice(-100);
  if (l.length >= 30) {
    const { mitte, streukreis: k } = streukreis(l);
    const ab = Math.max(8, (2 * k) / Math.sqrt(l.length));
    const teile = [Math.abs(mitte.x) > ab && { mm: Math.abs(mitte.x), wohin: WOHIN[mitte.x > 0 ? 0 : 1] }, Math.abs(mitte.y) > ab && { mm: Math.abs(mitte.y), wohin: WOHIN[mitte.y > 0 ? 2 : 3] }].filter(Boolean);
    if (teile.length) return {
      ziel, grund: `Auf ${ziel} wirfst du im Schnitt ${teile.map((t) => `${zahl(t.mm)} mm ${t.wohin}`).join(' und ')}. Stand oder Zielpunkt anpassen.`,
      ansage: `Du wirfst im Schnitt ${teile.map((t) => t.wohin).join(' und ')}.`,
    };
  }
  const kreise = Object.entries(je).filter(([, l]) => l.length >= 100).map(([z, l]) => [z, streukreis(l.slice(-300)).streukreis]).sort((a, b) => b[1] - a[1]);
  if (kreise.length > 1 && kreise[0][1] > 1.1 * mittel(kreise.slice(1).map((x) => x[1]))) return { ziel: kreise[0][0], grund: `Auf ${kreise[0][0]} streust du am meisten.` };
  return { ziel: 'Runde', grund: 'Nichts sticht heraus, deshalb die Runde über alle Ziele.' };
}

function testAuswerten(wuerfe, best, oberarm = 30, was) {
  const m = wuerfe.map((w, i) => ({ ...w, nr: i + 1 }));
  const h = m.filter((w) => w.treffer?.abstand != null);
  const e = { noten: m.map(() => null), pfeile: m.length, gewertet: h.length, ohneBewegung: m.filter((w) => w.ausholen == null).length, schlecht: [], tipps: [] };

  // Wie konstant ist die Bewegung?
  e.konstanz = WERTE.flatMap((w) => {
    const v = spalte(m, w.k);
    if (v.length < 6) return [];
    const s = streuung(v);
    const b = best?.je?.[w.k];
    return [{ ...w, bereich: b, dort: b && v.filter((x) => lage(w, x, b) === 0).length / v.length, typisch: median(v), streuung: s, urteil: s <= w.richtwert ? 'konstant' : s <= 2 * w.richtwert ? 'schwankt' : 'schwankt stark' }];
  });
  // Geraten wird zu dem, was bei dir die Treffer verschiebt, nicht zu dem, was am meisten wackelt.
  // Das lässt sich erst ab vielen Pfeilen sagen, bis dahin zählt die Schwankung.
  const genug = was?.pfeile >= AB_PFEILE;
  const einfluss = (k) => (genug ? was.werte.find((d) => d.k === k.k).r : 1);
  const wackler = e.konstanz.filter((k) => !k.nurZeigen && k.urteil !== 'konstant' && einfluss(k))
    .sort((a, b) => (einfluss(b) * b.streuung) / b.richtwert - (einfluss(a) * a.streuung) / a.richtwert)[0];
  const wacklerTipp = wackler && {
    titel: genug ? `${wackler.name} schwankt (± ${mitWert(wackler, wackler.streuung)}) und scheint bei dir die Treffer zu verschieben.`
      : `${wackler.name} ist am ungleichmäßigsten (± ${mitWert(wackler, wackler.streuung)}).`,
    text: wackler.tipp + (wackler.bereich ? ` Bei deinen besten Würfen: ${bereichText(wackler, wackler.bereich)}.` : '')
      + (genug || !was ? '' : ` Ob das deine Treffer verschiebt, zeigt sich erst ab ${AB_PFEILE} Pfeilen, bisher sind es ${was.pfeile}.`),
    ansage: wackler.tipp };

  if (h.length < 6) {
    if (wacklerTipp) e.tipps.push(wacklerTipp);
    return e;
  }

  // Einzige Grenze aus fremden Messungen, die eine Webcam prüfen kann: Jansenberger, 404 Werfer, unter 13 % der Oberarmlänge ideal, über 16 % auffällig
  const schulter = e.konstanz.find((k) => k.k === 'schulter');
  const anteil = schulter && schulter.typisch / oberarm;
  const schulterTipp = anteil > 0.16 && { titel: `Die Schulter wandert typisch ${mitWert(schulter, schulter.typisch)}, das sind ${zahl(100 * anteil)} % deiner Oberarmlänge.`, text: 'Bei 404 vermessenen Werfern galten unter 13 % als ideal, über 16 % als auffällig. ' + schulter.tipp, ansage: schulter.tipp };

  // Wo landen die Pfeile?
  const x = h.map((w) => w.treffer.dx);
  const y = h.map((w) => w.treffer.dy);
  const std = (a) => Math.sqrt((mittel(a.map((v) => (v - mittel(a)) ** 2)) * a.length) / (a.length - 1));
  e.imFeld = h.filter((w) => zaehlt(w.treffer)).length;
  e.genau = h.filter((w) => genau(w.treffer)).length;
  e.abstand = median(h.map((w) => w.treffer.abstand));
  e.schnitt = mittel(h.map((w) => w.treffer.abstand));
  Object.assign(e, streukreis(h.map((w) => w.treffer)));

  // Einordnung: gut = nähere Hälfte, schlecht = deutlich weiter weg als sonst (und nicht nur knapp neben dem Ziel)
  const note = (w) => (w.treffer?.abstand == null ? null : w.treffer.abstand <= e.abstand ? 'gut' : w.treffer.abstand > Math.max(20, 1.6 * e.abstand) ? 'schlecht' : 'mittel');
  e.noten = m.map(note);

  // Schlechte Würfe, verglichen mit den eigenen besten, am Anfang mit den guten dieses Tests
  const gut = best?.beste ?? h.filter((w) => note(w) === 'gut');
  e.schlecht = h.filter((w) => note(w) === 'schlecht').sort((a, b) => b.treffer.abstand - a.treffer.abstand).map((w) => {
    const anders = auffaellig(w, gut).slice(0, 2);
    return { nr: w.nr, feld: w.treffer.feld, abstand: w.treffer.abstand, erfasst: w.ausholen != null, anders: anders.map((a) => a.text), kurz: anders[0]?.kurz };
  });

  // Was verbessern? Nur, was sich deutlich vom Zufall abhebt.
  const n = h.length;
  const [sx, sy] = [std(x), std(y)];
  const weg = (v, s) => (Math.abs(v) > 8 && Math.abs(v) > (2.5 * s) / Math.sqrt(n) ? Math.abs(v) : 0);
  const richtung = [
    weg(e.mitte.x, sx) && `${zahl(weg(e.mitte.x, sx))} mm zu weit ${e.mitte.x > 0 ? 'rechts' : 'links'}`,
    weg(e.mitte.y, sy) && `${zahl(weg(e.mitte.y, sy))} mm zu ${e.mitte.y > 0 ? 'hoch' : 'tief'}`,
  ].filter(Boolean);
  if (richtung.length) e.tipps.push({ titel: `Du wirfst im Schnitt ${richtung.join(' und ')}.`, text: 'Das passiert regelmäßig, ist also kein Zufall und am leichtesten zu ändern: Stand oder Zielpunkt anpassen und den Test wiederholen.' + (weg(e.mitte.x, sx) ? ' ' + SEITE : ''), ansage: `Du wirfst im Schnitt ${richtung.join(' und ').replace(/\d+ mm /g, '')}.` });

  const abseits = e.konstanz.filter((k) => !k.nurZeigen && k.bereich && lage(k, k.typisch, k.bereich) && Math.abs(k.typisch - k.bereich.mitte) > 1.5 * k.bereich.breite)
    .sort((a, b) => Math.abs(b.typisch - b.bereich.mitte) / b.bereich.breite - Math.abs(a.typisch - a.bereich.mitte) / a.bereich.breite)[0];
  if (abseits) e.tipps.push({ titel: `${abseits.name}: diesmal typisch ${mitWert(abseits, abseits.typisch)}, bei deinen besten Würfen ${mitWert(abseits, abseits.bereich.mitte)}.`, text: 'Taste dich an deinen Bestbereich heran, er steht beim Werfen in der Tabelle neben dem letzten Wert.', ansage: abseits.tipp });

  if (schulterTipp && abseits?.k !== 'schulter') e.tipps.push(schulterTipp);

  const kandidaten = GRUENDE.flatMap((d) => {
    const p = h.filter((w) => w[d.k] != null);
    // Schwankt ein Wert kaum, ist ein Zusammenhang nur Messrauschen
    if (p.length < 12 || streuung(spalte(p, d.k)) < d.richtwert / 4) return [];
    const weit = zusammenhang(p.map((w) => [w[d.k], w.treffer.abstand]));
    const hoch = zusammenhang(p.map((w) => [w[d.k], w.treffer.dy]));
    return [
      { r: weit, d, text: `${d.mehr}, landet der Pfeil ${weit > 0 ? 'weiter weg vom Ziel' : 'näher am Ziel'}.` },
      { r: hoch, d, text: `${d.mehr}, landet der Pfeil ${hoch > 0 ? 'höher' : 'tiefer'}.` },
    ];
  }).filter((c) => c.r).sort((a, b) => Math.abs(b.r) - Math.abs(a.r));
  if (kandidaten[0]) e.tipps.push({ titel: kandidaten[0].text, text: kandidaten[0].d.tipp, ansage: kandidaten[0].d.tipp });
  if (wacklerTipp && wackler.k !== kandidaten[0]?.d.k && wackler.k !== abseits?.k) e.tipps.push(wacklerTipp);

  // Ohne die extremsten 10 %, sonst reicht ein einziger verrissener Pfeil für ein falsches Urteil
  const kern = (a) => {
    const m = median(a);
    return std([...a].sort((p, q) => Math.abs(p - m) - Math.abs(q - m)).slice(0, -Math.ceil(a.length / 10)));
  };
  const [kx, ky] = [kern(x), kern(y)];
  if (ky > 1.8 * kx) e.tipps.push({ titel: `Deine Pfeile streuen vor allem in der Höhe (${zahl(ky)} mm, seitlich ${zahl(kx)} mm).`, text: 'Das kommt meist vom Loslassen: gleiches Tempo, gleicher Moment. Den Moment selbst kann die Webcam nicht messen.', ansage: 'Deine Pfeile streuen vor allem in der Höhe.' });
  if (kx > 1.8 * ky) e.tipps.push({ titel: `Deine Pfeile streuen vor allem seitlich (${zahl(kx)} mm, in der Höhe ${zahl(ky)} mm).`, text: 'Das sieht die Kamera von der Seite nicht. ' + (e.tipps.some((t) => t.text.includes(SEITE)) ? 'Die Prüfliste steht oben.' : SEITE), ansage: 'Deine Pfeile streuen vor allem seitlich.' });

  const verlauf = zusammenhang(h.map((w) => [w.nr, w.treffer.abstand]));
  if (verlauf > 0) e.tipps.push({ titel: 'Gegen Ende wirst du ungenauer.', text: 'Öfter kurze Pausen machen, lieber mehrere kurze Tests als einen langen.', ansage: 'Gegen Ende wirst du ungenauer.' });
  if (verlauf < 0) e.tipps.push({ titel: 'Am Anfang warst du ungenauer.', text: 'Vor dem Test ein paar Aufnahmen einwerfen.', ansage: 'Am Anfang warst du ungenauer.' });
  e.tipps = e.tipps.slice(0, 3);
  return e;
}

// ---- Fehler melden ---- Das Issue ist öffentlich. Deshalb raus: Namen, Netzadressen und Ordner (darin steckt oft der Windows-Name)
function saeubern(text, privat = []) {
  let s = String(text)
    .replace(/\b[a-z][a-z+.-]*:\/\/[^\s)"'“]*\//gi, '').replace(/\b[a-z][a-z+.-]*:\/\/[^\s)"'“]+/gi, '[Adresse]')
    .replace(/\b[a-z]:\\(?:[^\n"'“\\]*\\)*/gi, '').replace(/\b\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?/g, '[Adresse]');
  // Auch einzelne Teile eines Namens, die langen zuerst
  const worte = privat.flatMap((p) => [p, ...String(p).split(/\s+/)]).filter((w) => w?.length > 1).sort((a, b) => b.length - a.length);
  for (const w of worte) s = s.replace(new RegExp(`(?<![\\p{L}\\d])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\d])`, 'giu'), '[privat]');
  return s;
}

// GitHub nimmt nur kurze Adressen an. Wer nicht angemeldet ist, läuft über die Anmeldeseite, dort ist alles doppelt verschlüsselt:
// 5600 Zeichen gingen, 7000 nicht (31.12.2026). Zu Langes fällt hinten weg, dort stehen die ältesten Zeilen.
const ISSUE = 'https://github.com/MeisterTR/Dartwurfanalyse/issues/new';
function issueAdresse(was, text) {
  const ganz = (s) => String(s).replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '');
  const titel = ganz(was).trim().slice(0, 120) || 'Fehler';
  const zeilen = ganz(text).replaceAll('```', "'''").trimEnd().split('\n');
  for (;;) {
    const url = `${ISSUE}?title=${encodeURIComponent(titel)}&body=${encodeURIComponent(`**Was ist passiert?**\n${titel}\n\n**Protokoll**\n\`\`\`text\n${zeilen.join('\n')}\n\`\`\`\n`)}`;
    if (encodeURIComponent(url).length <= 5600 || !zeilen.length) return { url, text: zeilen.join('\n') };
    if (zeilen.length > 1) zeilen.pop(); else zeilen[0] = ganz(zeilen[0].slice(0, -50));
    if (zeilen.length === 1 && !zeilen[0]) zeilen.pop();
  }
}

// Android nennt Kameras nur „camera 0, facing back“. Gezählt wird je Seite nach dieser Nummer, Rückkamera 1 ist die kleinste.
// Andere Namen (Webcams am Rechner) bleiben, wie sie sind.
const KAMERASEITE = { back: 'Rückkamera', front: 'Frontkamera' };
function kameraNamen(namen) {
  const a = namen.map((n) => /^camera2? (\d+), facing (back|front)$/i.exec(n));
  return namen.map((n, i) => {
    if (!a[i]) return n;
    const seite = a[i][2].toLowerCase();
    return `${KAMERASEITE[seite]} ${1 + a.filter((x) => x && x[2].toLowerCase() === seite && +x[1] < +a[i][1]).length}`;
  });
}

if (typeof module !== 'undefined') {
  module.exports = { AB_PFEILE, schwaeche, streukreis, tagVon, formtage, formUrteil, FORMTAGE, einheiten, feldText, schnittGesagt, wasZaehlt, GRUENDE, gutGeworfen, zuGestreckt, testAuswerten, zusammenhang, CFG, FELDER, winkel, glaetten, Wurferkenner, zielpunkt, passtZumFeld, treffer, zuordnen, mittel, streuung, bestbereich, lage, WERTE, median, gleichmaessig, lageImBild, mittelbahn, besteBahnen, boardAdresse, feldGesagt, rundeGesagt, alleAnsagen, tondatei, OHNE_TIPP, saeubern, issueAdresse, kameraNamen };
}
