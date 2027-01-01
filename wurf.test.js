// node wurf.test.js
const assert = require('node:assert');
const fs = require('node:fs');
const { schwaeche, streukreis, tagVon, formtage, formUrteil, FORMTAGE, einheiten, feldText, schnittGesagt, wasZaehlt, GRUENDE, winkel, glaetten, Wurferkenner, treffer, zuordnen, zielpunkt, testAuswerten, bestbereich, lage, WERTE, gleichmaessig, lageImBild, mittelbahn, besteBahnen, boardAdresse, feldGesagt, rundeGesagt, gutGeworfen, zuGestreckt, alleAnsagen, tondatei, saeubern, issueAdresse, kameraNamen } = require('./wurf.js');

// Zufall mit festem Startwert, damit der Test immer gleich läuft
let saat = 7;
const zufall = () => ((saat = (saat * 16807) % 2147483647) / 2147483647 - 0.5) * 2;

// Künstlicher Arm: Oberarm 150 px, Unterarm 130 px. heben = Winkel des Oberarms (0 = waagerecht, 90 = hängt)
function arm(ellbogenwinkel, heben = 10, rauschen = 2, driftX = 0) {
  const r = Math.PI / 180;
  const n = () => zufall() * rauschen;
  const s = { x: 400 + n(), y: 300 + n() };
  const e = { x: 400 + driftX + Math.cos(heben * r) * 150 + n(), y: 300 + Math.sin(heben * r) * 150 + n() };
  const u = (heben - (180 - ellbogenwinkel)) * r;
  return [s, e, { x: e.x + Math.cos(u) * 130 + n(), y: e.y + Math.sin(u) * 130 + n() }];
}

// Stützpunkte [ms, Winkel, Heben, Drift] werden linear verbunden
function abspielen(punkte, fps, erkenner = new Wurferkenner(30)) {
  const raus = [];
  for (let t = 0; t <= punkte.at(-1)[0]; t += 1000 / fps) {
    const i = Math.max(1, punkte.findIndex((p) => p[0] >= t));
    const [a, b] = [punkte[i - 1], punkte[i]];
    const k = (t - a[0]) / (b[0] - a[0]);
    const v = (j, std) => (a[j] ?? std) + k * ((b[j] ?? std) - (a[j] ?? std));
    const w = erkenner.push(t, ...arm(v(1), v(2, 10), 2, v(3, 0)));
    if (w) raus.push(w);
  }
  return raus;
}

const wurf = (t0, drift = 0) => [
  [t0, 95], [t0 + 700, 95], [t0 + 1100, 50], [t0 + 1200, 50],
  [t0 + 1340, 165, 10, drift], [t0 + 1900, 165, 10, drift], [t0 + 2300, 95],
];

for (const fps of [25, 30, 60]) {
  const drei = abspielen([...wurf(0), ...wurf(2500), ...wurf(5000)], fps);
  assert.equal(drei.length, 3, `drei Würfe bei ${fps} fps, erkannt: ${drei.length}`);
  for (const w of drei) {
    assert(Math.abs(w.ausholen - 50) < 6, `Ausholen ${w.ausholen}`);
    assert(Math.abs(w.strecken - 165) < 6, `Strecken ${w.strecken}`);
    assert(w.ellbogen < 1.5, `Ellbogen ruhig: ${w.ellbogen}`);
    assert(w.nachhalten > 400, `Nachhalten ${w.nachhalten}`);
    assert(w.ausholzeit > 200 && w.ausholzeit < 450 && w.ellbogenAus < 1.5, `Ausholwerte ${w.ausholzeit} ${w.ellbogenAus}`);
    // Ausholen gehört dazu: die Bahn beginnt beim Zielen (95°), dreht am hintersten Punkt und geht nach vorn
    assert(w.um >= 4 && Math.abs(winkel(...w.bahn[0].map(([x, y]) => ({ x, y }))) - 95) < 9, `Ausholen ab ${w.um}`);
    assert(Math.abs(winkel(...w.bahn[w.um].map(([x, y]) => ({ x, y }))) - 50) < 6, 'Umkehrpunkt');
    const [hand0, hand1] = [w.bahn[w.um][2], w.bahn.at(-1)[2]];
    assert(w.bahn.length >= 3 && hand1[0] - hand0[0] > 100, `Bahn geht nach vorn: ${hand0} -> ${hand1}`);
  }
}

// Akku oder dunkler Raum: nur 15 Bilder/s, Arm sofort zurückgezogen, also oft nur auf einem Bild gestreckt.
// Der frühere Medianfilter hat so am 30.12.2026 8 von 21 echten Würfen verpasst.
const kurz = (t0) => [[t0, 85], [t0 + 400, 47], [t0 + 500, 47], [t0 + 630, 160], [t0 + 830, 85], [t0 + 1900, 85]];
let erkannt = 0;
for (let i = 0; i < 64; i++) erkannt += abspielen([[0, 85], ...kurz(500 + i)], 15.6).length;
assert(erkannt >= 62, `15 Bilder/s: ${erkannt} von 64`);
// Ein einzelnes falsch erkanntes Bild ist trotzdem kein Wurf
assert.equal(abspielen([[0, 85], [1000, 85], [1033, 165], [1066, 85], [2500, 85]], 30).length, 0, 'Messfehler');

// Nächsten Pfeil hochnehmen: Der hängende Arm streckt sich, 0,6 s später folgt schon der Wurf.
// So fehlte am 30.12.2026 fast immer der zweite Pfeil einer Aufnahme.
for (const fps of [15.6, 30, 60]) {
  const zwei = abspielen([[0, 95, 85], [800, 95, 85], [1150, 155, 85], [1350, 165, 85], [1600, 90, 10], [1750, 45, 10], [1900, 158, 10], [2100, 150, 10], [2500, 95, 10], [4000, 95, 10]], fps);
  // Der hängende Arm vom Pfeilholen gehört nicht zum Ausholen
  for (const [s, , h] of zwei[0]?.bahn ?? []) assert(h[1] - s[1] <= 0.8 * 150, 'hängende Hand in der Bahn');
  assert(zwei.length === 1 && zwei[0].ausholen < 60 && zwei[0].strecken > 140, `Pfeil hochnehmen bei ${fps}: ${JSON.stringify(zwei.map((w) => [w.t, w.ausholen, w.strecken]))}`);
}

// Mittlere Bewegung: gleiche Würfe, anders im Bild (Ort, Größe, Seite, Bilder/s), müssen genau übereinanderliegen
const im = (bahn, x, y, k, r) => bahn.map((a) => a.map((q) => [x + r * k * q[0], y + k * q[1]]));
const [w60] = abspielen(wurf(0), 60);
const [w25] = abspielen(wurf(0), 25);
const da = lageImBild(w60.bahn, w60.um);
const mb = mittelbahn([{ um: w60.um, bahn: im(w60.bahn, 50, 20, 0.7, 1) }, { um: w60.um, bahn: im(w60.bahn, 900, 0, 1.3, -1) }, w25], da);
const soll = gleichmaessig(w60.bahn, w60.um);
assert.deepEqual(soll[20], w60.bahn[w60.um], 'hinterster Punkt liegt bei jedem Wurf in der Mitte');
assert.equal(besteBahnen([{ wuerfe: [1, 2, 3, 4, 5].map((a) => ({ bahn: w60.bahn, treffer: { ziel: 'T20', abstand: a } })) }], 'T20', true).length, 0, 'ohne Ausholen zählt nicht mit');
const fehler = Math.max(...mb.flatMap((a, i) => a.map((q, m) => Math.hypot(q[0] - soll[i][m][0], q[1] - soll[i][m][1]))));
assert(mb.length === 41 && fehler < 0.1 * da.l, `Mittel weicht ${fehler} px ab`);
// Echter Wurf, bei dem die Hand nach dem Strecken noch 6 cm absinkt: Das Ende liegt vor dem Absinken
const sinkt = [[753, 191], [777, 172], [855, 172], [897, 184], [995, 189], [1014, 192], [1016, 193], [1013, 209], [1020, 227], [1021, 254]].map((q) => [[619, 235], [800, 320], q]);
assert.deepEqual(gleichmaessig(sinkt).at(-1)[2], [1014, 192]);
const zu = (abstand, ziel = 'T20') => ({ bahn: w60.bahn, treffer: { ziel, abstand } });
assert.equal(besteBahnen([{ wuerfe: [1, 2, 3, 4].map((a) => zu(a)).concat(zu(5, 'T19')) }], 'T20').length, 0);
assert.deepEqual(besteBahnen([{ wuerfe: [9, 2, 7, 4, 1, 3].map((a) => zu(a)) }], 'T20').map((x) => x.treffer.abstand), [1, 2, 3, 4, 7]);

// Arm noch gestreckt, dann kurz zielen, dann ausholen: Das Ausholen beginnt beim Zielen, nicht bei der Streckung davor
for (const fps of [15.6, 30, 60]) {
  for (let i = 0; i < 20; i++) { // jedes Mal anderes Rauschen und andere Lage der Bilder
    const [w] = abspielen([[0, 165], [300 + i, 95], [500 + i, 95], [800 + i, 50], [900 + i, 50], [1040 + i, 165], [2500, 165]], fps);
    const erster = winkel(...w.bahn[0].map(([x, y]) => ({ x, y })));
    assert(w.ausholzeit > 150 && w.ausholzeit < 350 && erster < 110, `Zielen bei ${fps}, Lauf ${i}: ${w.ausholzeit} ms ab ${erster}°`);
  }
}

// 25 px Drift bei 150 px Oberarm = 30 cm sind 5 cm
const [mitDrift] = abspielen(wurf(0, 25), 30);
assert(Math.abs(mitDrift.ellbogen - 5) < 1.5, `Drift ${mitDrift.ellbogen}`);

// Kein Wurf: Zielen, langsam strecken (Pfeile ziehen), Arm fallen lassen
assert.equal(abspielen([[0, 95], [3000, 85]], 30).length, 0, 'Zielen');
assert.equal(abspielen([[0, 60], [500, 60], [1700, 165], [3500, 165]], 30).length, 0, 'langsam');
assert.equal(abspielen([[0, 70], [500, 70], [800, 170, 88], [2500, 170, 88]], 30).length, 0, 'Arm fallen lassen');

// Treffer
const p = (segmentName, segmentNumber, multiplier, x, y) => ({ segmentName, segmentNumber, multiplier, coordsX: x / 170, coordsY: y / 170 });
// Echte Pfeile vom 30.12.2026
const echt = [['S1', 1, 0.2047, 0.4967], ['S12', 12, -0.1976, 0.3408], ['S4', 4, 0.1265, 0.1192]];
for (const [segmentName, segmentNumber, coordsX, coordsY] of echt) {
  const t = treffer({ bed: 'SingleInner', multiplier: 1, segmentName, segmentNumber, coordsX, coordsY }, 'T20');
  assert(t.feld === segmentName && t.abstand > 20 && t.abstand < 100, JSON.stringify(t));
}
assert(treffer(p('T20', 20, 3, 0, 103), 'T20').abstand < 0.1);
assert(Math.abs(treffer(p('S1', 1, 1, 40, 123), 'T20').abstand - Math.hypot(40, 20)) < 0.1);
assert.equal(treffer(p('T20', 20, 3, 0, -103), 'T20').abstand, null, 'y falsch herum muss auffallen');
assert.equal(treffer({ segmentName: 'T20', segmentNumber: 20, multiplier: 3 }, 'T20').abstand, null);
assert.equal(treffer(undefined, 'T20').feld, '?');
// Echter Fehlwurf vom 30.12.2026: neben der Wertung, zählt als schlechtester Pfeil und nie als „in der 20“
const m1 = treffer({ segmentName: 'M1', segmentNumber: 1, multiplier: 0, bed: 'Outside', coordsX: 32.86 / 170, coordsY: 185.97 / 170 }, 'T20');
assert(Math.abs(m1.abstand - 89.2) < 0.2, 'M1 ' + m1.abstand);
assert(Math.abs(zielpunkt('D6').x - 166) < 0.1 && Math.abs(zielpunkt('D6').y) < 0.1, '6 liegt rechts');

// Zuordnung: Abpraller (Wurf 1 ohne Treffer) darf Wurf 2 nicht verschieben
const w = [{ t: 1000 }, { t: 3500 }];
assert.equal(zuordnen(w, [{ t: 4200, treffer: 'B' }], 4500).length, 1, 'noch warten');
assert.equal(zuordnen(w, [{ t: 4200, treffer: 'B' }], 5300).length, 0);
assert.deepEqual([w[0].treffer, w[1].treffer], [undefined, 'B']);
zuordnen(w, [{ t: 9000, treffer: 'C' }], 11000);
assert.deepEqual(w.at(-1), { t: 9000, treffer: 'C' }, 'Treffer ohne Bewegung geht nicht verloren');


// ---- Testauswertung mit simulierten Werfern ----
saat = 4711; // eigener Startwert, damit neue Tests weiter oben die Quoten nicht verschieben
const normal = () => Array.from({ length: 12 }, () => (zufall() + 1) / 2).reduce((a, b) => a + b) - 6;
const serie = (n, aendern = () => {}) => Array.from({ length: n }, (_, i) => {
  const w = { ausholen: 50 + normal() * 3, strecken: 165 + normal() * 3, ellbogen: 3 + normal() * 0.5, schulter: 1 + normal() * 0.2, nachhalten: 500 + normal() * 60, ausholzeit: 400 + normal() * 40, ellbogenAus: 2 + normal() * 0.3, dx: normal() * 20, dy: normal() * 20 };
  aendern(w, i);
  const { dx, dy, ...rest } = w;
  return { ...rest, treffer: { feld: 'S20', ziel: 'T20', dx, dy, abstand: Math.hypot(dx, dy) } };
});
const anteil = (n, aendern, muster) => Array.from({ length: 600 }, () => testAuswerten(serie(n, aendern)).tipps.some((t) => muster.test(t.titel))).filter(Boolean).length / 600;

// Rein zufällige Werfer: Es darf fast nie etwas bemängelt werden
for (const n of [21, 30, 60]) {
  const falsch = anteil(n, undefined, /./);
  console.log(`Fehlalarm bei ${n} Pfeilen: ${Math.round(falsch * 100)} %`);
  assert(falsch < 0.18, `zu viele Fehlalarme bei ${n}: ${falsch}`);
}
// Echte Schwächen müssen gefunden werden
const faelle = [
  ['20 mm rechts', (w) => { w.dx += 20; }, /weit rechts/],
  ['20 mm tief', (w) => { w.dy -= 20; }, /zu tief/],
  ['Schulter stört', (w) => { w.schulter = 1 + Math.abs(normal()) * 2; w.dy = normal() * 6 - (w.schulter - 1) * 18; }, /Schulter/],
  ['Ausholtempo schwankt', (w) => { w.ausholzeit = 450 + normal() * 170; }, /Ausholdauer/],
  ['Ellbogen beim Ausholen stört', (w) => { w.ellbogenAus = 2 + Math.abs(normal()) * 4; w.dy = normal() * 6 - (w.ellbogenAus - 2) * 9; }, /beim Ausholen/],
  ['Höhe streut', (w) => { w.dy *= 2.2; }, /in der Höhe/],
  ['ermüdet', (w, i) => { w.dx *= 0.3 + i / 10; w.dy *= 0.3 + i / 10; }, /Gegen Ende/],
];
for (const [name, aendern, muster] of faelle) {
  const treffsicher = anteil(21, aendern, muster);
  console.log(`${name}: in ${Math.round(treffsicher * 100)} % gefunden (21 Pfeile)`);
  assert(treffsicher > 0.6, name + ' ' + treffsicher);
}
// Ellbogen und Nachhalten laufen über das Loslassen hinaus: anzeigen ja, als Tipp oder Grund nie
{
  const w = serie(30, (w) => { w.ellbogen = 5 + Math.abs(normal()) * 9; w.nachhalten = 450 + normal() * 250; w.dy = normal() * 6 - w.ellbogen * 9; });
  const e = testAuswerten(w);
  assert(e.konstanz.some((k) => k.k === 'ellbogen') && !/Ellbogen wandert|Nachhalten/.test(JSON.stringify([e.tipps, e.schlecht])), JSON.stringify(e.tipps));
  // Schulter: über 16 % der Oberarmlänge gibt es einen Hinweis, darunter nicht
  const s = (cm, oberarm) => testAuswerten(serie(21, (x) => { x.schulter = cm + normal() * 0.2; }), undefined, oberarm).tipps.some((t) => /Oberarmlänge/.test(t.titel));
  assert(s(5.4, 30) && !s(4.2, 30) && !s(5.4, 38));
}
// Was zählt: ein echter Zusammenhang wird gefunden, reiner Zufall fast nie, Überkorrigieren wird erkannt
{
  const viele = (f) => Array.from({ length: 16 }, () => ({ wuerfe: serie(21, f) }));
  const mit = wasZaehlt(viele((w) => { const z = normal(); w.strecken = 160 + 5 * z; w.dy = 12 * normal() + 12 * z; }));
  assert(mit.pfeile === 336 && mit.paare === 320 && mit.werte.find((d) => d.k === 'strecken').r > 0.15, JSON.stringify(mit.werte.map((d) => d.r)));
  const falsch = Array.from({ length: 60 }, () => wasZaehlt(viele())).filter((z) => z.werte.some((d) => d.r > 0) || z.folge < -0.1).length / 60;
  console.log(`Fehlalarm „Was zählt“: ${Math.round(falsch * 100)} %`);
  assert(falsch < 0.12, falsch);
  let vor = 0;
  const gegen = wasZaehlt(viele((w) => { w.dy = 15 * normal() - 0.3 * vor; w.dx = 15 * normal(); vor = w.dy; }));
  assert(gegen.folge < -0.1, 'Überkorrigieren ' + gegen.folge);
  assert.equal(wasZaehlt([]).pfeile, 0);
}
// Rat: zu dem, was die Treffer verschiebt, nicht zum größten Wackler
{
  const w = serie(21, (x, i) => { x.strecken = 165 + [-9, 0, 9][i % 3]; x.ausholzeit = 400 + [500, -500, 0][i % 3]; });
  const was = (r, pfeile) => ({ pfeile, werte: WERTE.map((d) => ({ k: d.k, r: r[d.k] ?? 0 })) });
  const rat = (z) => testAuswerten(w, undefined, 30, z).tipps.find((t) => /ungleichmäßig|Treffer zu verschieben/.test(t.titel));
  assert.match(rat().titel, /^Ausholdauer ist am ungleichmäßigsten/);
  assert.match(rat(was({ strecken: 0.27 }, 300)).titel, /^Strecken schwankt .* scheint bei dir die Treffer zu verschieben/);
  assert.equal(rat(was({}, 300)), undefined);
  assert.match(rat(was({ strecken: 0.27 }, 63)).text, /ab 200 Pfeilen, bisher sind es 63/);
  // Nur seitlich mitgewandert zählt auch
  const seite = wasZaehlt(Array.from({ length: 16 }, () => ({ wuerfe: serie(21, (x) => { const z = normal(); x.strecken = 165 + 5 * z; x.dx = 40 + 10 * normal() + 10 * z; x.dy = 10 * normal(); }) })));
  assert(seite.werte.find((d) => d.k === 'strecken').r > 0.4, JSON.stringify(seite.werte.map((d) => [d.k, d.r])));
}
// Links und rechts: Prüfliste, aber nur einmal
{
  const tipps = (f) => testAuswerten(serie(30, f)).tipps.map((t) => t.text).join(' | ');
  const liste = (s) => s.split('Ellbogen zeigt zum Ziel').length - 1;
  assert.equal(liste(tipps((x, i) => { x.dx = 40 + (i % 3) * 4; x.dy = [-9, 0, 9][i % 3]; })), 1, 'Versatz nach rechts');
  assert.equal(liste(tipps((x, i) => { x.dx = [-50, 0, 50][i % 3]; x.dy = [-9, 0, 9][(i + 1) % 3]; })), 1, 'seitliche Streuung');
  assert.equal(liste(tipps((x, i) => { x.dy = -40 + [-9, 0, 9][(i + 1) % 3]; x.dx = [-9, 0, 9][i % 3]; })), 0, 'nur zu tief: keine Liste');
}
// Einordnung und Bestbereich
const knapp = testAuswerten([5, 10, 15, 20, 25, 30, 75].map((abstand) => ({ treffer: { feld: abstand > 70 ? 'M20' : 'S20', ziel: 'T20', dx: 0, dy: abstand, abstand } })));
assert(knapp.imFeld === 6 && knapp.schlecht[0].feld === 'M20');
const noten = testAuswerten([5, 10, 15, 20, 25, 30, 90].map((abstand) => ({ treffer: { feld: 'S20', ziel: 'T20', dx: abstand, dy: 0, abstand } }))).noten;
assert.deepEqual(noten, ['gut', 'gut', 'gut', 'gut', 'mittel', 'mittel', 'schlecht']);
assert.deepEqual(bestbereich([{ wuerfe: serie(30) }]), { fehlen: 10 });
// Wer nur mit 170° gut trifft, dessen Bestbereich liegt bei 170°, auch wenn er meist 160° streckt
const lang = Array.from({ length: 5 }, () => ({ wuerfe: serie(40, (w, i) => { const g = i % 4 === 0; w.strecken = (g ? 170 : 160) + normal(); w.dx = (g ? 0.2 : 1.5) * 20 * normal(); w.dy = (g ? 0.2 : 1.5) * 20 * normal(); }) }));
const best = bestbereich(lang);
assert(best.beste.length === 30 && Math.abs(best.je.strecken.mitte - 170) < 2, JSON.stringify(best.je.strecken));
const [, S] = WERTE;
assert.deepEqual([lage(S, 160, best.je.strecken), lage(S, 170, best.je.strecken), lage(S, 180, best.je.strecken)], [-1, 0, 1]);
assert.equal(lage(WERTE[2], 0, { von: 1, bis: 2 }), 0, 'ruhigerer Ellbogen ist nie schlecht');
assert(testAuswerten(serie(21, (w) => { w.strecken -= 5; }), best).tipps.some((t) => /^Strecken: diesmal typisch 1\d\d°, bei deinen besten Würfen 1(69|7\d)°/.test(t.titel)));
// Wer wirft wie immer, bekommt vom Bestbereich fast nie einen Tipp
const alt = bestbereich(Array.from({ length: 8 }, () => ({ wuerfe: serie(25) })));
const blind = Array.from({ length: 200 }, () => testAuswerten(serie(21), alt).tipps.some((t) => /diesmal/.test(t.titel))).filter(Boolean).length / 200;
console.log(`Fehlalarm Bestbereich: ${Math.round(blind * 100)} %`);
assert(blind < 0.08, 'Bestbereich ' + blind);
// Winzige Unterschiede im Ausholen sind Messrauschen, auch wenn sie zufällig zur Höhe passen
assert(!testAuswerten(serie(21, (w) => { w.ausholen = 50 + w.dy / 100; })).tipps.some((t) => /ausholst/.test(t.titel)));
// Ein verrissener Wurf wird mit Grund genannt, gleiche Würfe nicht
const verrissen = (w, i) => { w.dx /= 3; w.dy /= 3; if (i === 6) Object.assign(w, { dy: -90, strecken: 140 }); };
const eins = testAuswerten(serie(21, verrissen));
assert.equal(eins.schlecht[0].nr, 7);
const hoehe = anteil(21, verrissen, /vor allem in der Höhe/);
console.log(`Höhenstreuung wegen eines Ausreißers: ${Math.round(hoehe * 100)} %`);
assert(hoehe < 0.1, 'ein Ausreißer ist keine Höhenstreuung ' + hoehe);
assert.match(eins.schlecht[0].anders[0], /^Strecken 140°, bei guten Würfen 16\d°$/);
// Ohne Autodarts und mit wenigen Pfeilen darf nichts abstürzen
assert.equal(testAuswerten([]).tipps.length, 0);
assert.equal(testAuswerten(serie(21).map(({ treffer, ...r }) => r)).konstanz.length, 7);
assert.equal(testAuswerten(serie(21).map(({ treffer }) => ({ treffer }))).ohneBewegung, 21);

// Würfe von früher haben keine Ausholwerte: kein Bestbereich dafür, sonst alles wie gehabt
const frueher = bestbereich([{ wuerfe: serie(60).map(({ ausholzeit, ellbogenAus, ...w }) => w) }]);
assert(!frueher.je.ausholzeit && !frueher.je.ellbogenAus && frueher.je.strecken);
assert(testAuswerten(serie(21), frueher).konstanz.some((k) => k.k === 'ausholzeit' && !k.bereich));

// Gründe für schlechte Würfe: nur in die Richtung, die schadet
{
  const wurf = (abstand, mehr) => ({ ausholen: 45, strecken: 160, ellbogen: 6, schulter: 2, nachhalten: 400, treffer: { feld: 'S20', ziel: 'T20', dx: abstand, dy: 0, abstand }, ...mehr });
  const gruende = (mehr) => testAuswerten([...Array.from({ length: 9 }, (_, i) => wurf(10 + i, { nachhalten: 390 + i * 3 })), wurf(90, mehr)]).schlecht[0].anders.join();
  assert.equal(gruende({ nachhalten: 800, ellbogen: 1, schulter: 0 }), '');
  assert.equal(gruende({ nachhalten: 100, ellbogen: 12 }), '');
  assert.match(gruende({ schulter: 6 }), /^Schulter wandert 6/);
}

// Sprachansagen
{
  assert.deepEqual(['T19', 'S3', 'D20', 'M19', 'Bull', 'S25', 'D25', '?'].map(feldGesagt), ['Triple 19', '3', 'Doppel 20', 'daneben', 'Bull', '25', 'Bull', 'nicht erkannt']);
  const w = (dx, dy, mehr) => ({ ausholen: 45, strecken: 160, ellbogen: 6, schulter: 2, nachhalten: 400, treffer: { feld: 'S20', ziel: 'T20', dx, dy, abstand: Math.hypot(dx, dy) }, ...mehr });
  const gut = Array.from({ length: 6 }, (_, i) => w(10 + i, 0));
  // Lob: nur wenn Abstand und Arm stimmen
  const arm = { ausholen: 60, strecken: 160, ellbogen: 5, schulter: 2, nachhalten: 500 };
  const pfeil = (feld, abstand, anders) => ({ ...arm, ...anders, treffer: { feld, abstand, ziel: 'T20' } });
  const serie = [10, 15, 20, 30, 40, 50, 60].map((a) => pfeil('S20', a));
  const lob = (w, vorher = serie, best) => gutGeworfen(w, [...vorher, w], best);
  assert(lob(pfeil('S20', 18)) && !lob(pfeil('S20', 45)), 'Arm gut: der Abstand entscheidet');
  assert(!lob(pfeil('S20', 18, { strecken: 130 })) && !lob(pfeil('T20', 5, { schulter: 6 })), 'nah dran, aber Arm anders als sonst: kein Lob');
  assert(lob(pfeil('S20', 18, { nachhalten: 100, ellbogen: 9, schulter: 0 })), 'Nachhalten und Ellbogen zählen nicht, ruhiger ist kein Fehler');
  assert(!lob(pfeil('T20', 5), []) && !lob(pfeil('T20', 5, { ausholen: null })) && !lob(pfeil('S20', null)), 'ohne Vergleich, Bewegung oder Abstand kein Lob');
  const alt = { beste: serie, abstand: 25 };
  assert(lob(pfeil('S20', 18), [], alt) && !lob(pfeil('S20', 28), [], alt), 'mit gespeicherten Würfen ab dem ersten Pfeil');
  for (const a of [5, 18, 25, 29, 33, 45]) { // Tafel und Stimme müssen dasselbe sagen, wenn der Arm stimmt
    const w = pfeil('S20', a);
    assert.equal(lob(w, serie, alt), testAuswerten([...serie, w]).noten.at(-1) === 'gut', `${a} mm: Tafel und Lob widersprechen sich`);
  }
  assert(zuGestreckt(pfeil('S20', 18, { strecken: 175 }), alt) && !zuGestreckt(pfeil('S20', 18, { strecken: 145 }), alt) && !zuGestreckt(pfeil('S20', 18), alt), 'nur zu weit gestreckt');
  assert(!zuGestreckt(pfeil('S20', 18, { strecken: 175 })) && !lob(pfeil('S20', 18, { strecken: 175 }), [], alt), 'ohne Vergleich still, nie zusammen mit Lob');
  const runde = (...x) => rundeGesagt(...x).join(' ');
  assert.equal(runde([...gut, w(9, 0), w(8, 0), w(7, 0)], 3), 'Pfeile ziehen.');
  assert.equal(runde([...gut, w(90, 0, { strecken: 175 }), w(8, 0), w(-5, -80)], 3), 'Pfeile ziehen. Erster Pfeil: zu weit rechts. Dritter Pfeil: zu tief.', 'einmal anders ist noch kein Muster');
  const lang = { strecken: 175 };
  assert.equal(runde([...gut, w(90, 0, lang), w(8, 0), w(7, 0, lang)], 3), 'Pfeile ziehen. Erster Pfeil: zu weit rechts. Mehrmals den Arm weiter gestreckt als sonst.');
  assert.equal(runde([...gut, w(9, 0, { strecken: 175 }), w(8, 0, { strecken: 145 }), w(7, 0)], 3), 'Pfeile ziehen.', 'einmal zu weit, einmal zu wenig ist kein Muster');
  const best = { beste: gut, abstand: 12, je: {} };
  assert.equal(runde([...gut, w(9, 0, lang), w(8, 0, lang), w(7, 0), w(9, 0, lang), w(8, 0, lang), w(7, 0)], 3, best), 'Pfeile ziehen.', 'zweimal hintereinander dasselbe sagen nervt');
  // Schlechte Pfeile früherer Aufnahmen nicht wiederholen, Bewegungen ohne Treffer nicht mitzählen
  assert.equal(runde([...gut, w(90, 0), { ...w(0, 0), treffer: undefined }, w(8, 0), w(7, 0), w(-70, 9)], 3), 'Pfeile ziehen. Dritter Pfeil: zu weit links.');
  assert.equal(runde([w(9, 0), w(300, 0)], 2), 'Pfeile ziehen.'); // unter 6 Treffern gibt es noch keinen Vergleich
  assert.deepEqual(['25', 'S25', 'S20', 'M5', 'Bull'].map(feldText), ['Bull 25', 'Bull 25', 'S20', 'M5', 'Bull']);
  const ab = (...a) => schnittGesagt(a.map((abstand) => ({ treffer: { abstand } })));
  assert.deepEqual([ab(40, 53), ab(1), ab(300), ab()], [['Im Schnitt 45 Millimeter vom Ziel.'], ['Im Schnitt 5 Millimeter vom Ziel.'], ['Im Schnitt mehr als 150 Millimeter vom Ziel.'], []]);
  for (let v = 0; v <= 200; v++) assert(alleAnsagen().includes(ab(v)[0]), v + ' mm ohne Satz');
  // Was gesagt werden kann, steht in der Liste, und jeder Satz hat seine eigene Datei
  const alle = new Set(alleAnsagen());
  for (let i = 0; i < 300; i++) {
    const z = () => (Math.random() - 0.5) * 2;
    const l = Array.from({ length: 21 }, (_, j) => w(z() * 60 + (i % 3 - 1) * 40, z() * 60 + (i % 5 - 2) * 20, { ausholen: 45 + z() * (i % 4) * 8, strecken: 160 + z() * (j % 7 ? 2 : 30), ellbogen: 6 + z() * 5, schulter: 2 + z() * (i % 2) * 2, nachhalten: 400 + z() * 350, ausholzeit: 250 + z() * (i % 3) * 100, ellbogenAus: 3 + z() * 2 }));
    for (const satz of [...rundeGesagt(l, 3), ...testAuswerten(l).tipps.map((t) => t.ansage)]) assert(alle.has(satz), 'keine Tondatei für: ' + satz);
  }
  assert.equal(new Set([...alle].map(tondatei)).size, alle.size);
  for (const stimme of ['frau', 'mann']) for (const satz of alle) assert(fs.existsSync(`${__dirname}/stimme/${stimme}/${tondatei(satz)}`), `${stimme}: ${tondatei(satz)} fehlt`);
  // Jeder Grund, der vorkommen kann, hat Worte
  for (const d of GRUENDE) assert(d.tipp && d.mehr && (d.offen === 'oben' ? d.tief && !d.hoch : d.offen === 'unten' ? d.hoch && !d.tief : d.hoch && d.tief), d.k);
}

// Adresse des Board Managers, wie Leute sie eintippen
for (const [ein, aus] of [['192.168.1.20', 'http://192.168.1.20:3180'], [' 192.168.1.20:4000 ', 'http://192.168.1.20:4000'], ['http://dart-pc:3180/config', 'http://dart-pc:3180'],
  ['localhost', 'http://localhost:3180'], ['https://dart.example.org', 'https://dart.example.org'], ['', null], ['http://', null], ['javascript:alert(1)', null], ['a b', null], ['http://nutzer:wort@pc', null]]) assert.equal(boardAdresse(ein), aus, ein);

// ---- Trainingstage ----
{
  const t = (x, y, ziel = 'T20') => ({ treffer: { dx: x, dy: y, abstand: Math.hypot(x, y), ziel, feld: 'S20' } });
  const vier = [t(10, 5), t(-10, 5), t(0, 15), t(0, -5)].map((w) => w.treffer);
  assert.ok(Math.abs(streukreis(vier).streukreis - 10 * Math.sqrt(4 / 3)) < 1e-9);
  assert.deepEqual(streukreis(vier).mitte, { x: 0, y: 5 });
  const tag = (d, n, ziel) => ({ datum: new Date(2026, 0, d, 18).toISOString(), wuerfe: Array.from({ length: n }, (_, i) => t(i % 7, i % 5, ziel)) });
  const tage = formtage([tag(2, 12), tag(1, 25), tag(2, 12), tag(3, 19), tag(3, 30, 'Bull')], 'T20');
  assert.deepEqual(tage.map((x) => [x.tag, x.n]), [['2026-01-01', 25], ['2026-01-02', 24]]); // Tag 3 hat zu wenig auf T20
  assert.equal(tagVon({ datum: new Date(2026, 0, 5, 0, 10).toISOString() }), '2026-01-05'); // Ortszeit, nicht Weltzeit
  // Zwei Serien mit 10 und 31 Minuten Pause: zwei Einheiten, die erste beginnt mit dem ersten Wurf
  const um = (min, dauer) => ({ datum: new Date(Date.UTC(2026, 0, 1, 12, min)).toISOString(), wuerfe: [{ t: 0 }, { t: dauer * 6e4 }] });
  assert.deepEqual(einheiten([um(2, 2), um(14, 2), um(47, 2)]).map((e) => (e.bis - e.von) / 6e4), [14, 2]);
  assert.equal(einheiten([{ datum: new Date().toISOString(), wuerfe: [t(1, 1)] }]).length, 1);

  // Schwäche: Versatz vor ungenauestem Ziel vor Runde
  const serie = (ziel, n, weit, dy = 0, art = '30') => ({ art, wuerfe: Array.from({ length: n }, (_, i) => t(weit * Math.cos(i), weit * Math.sin(i) + dy, ziel)) });
  const tief = schwaeche([serie('T20', 30, 30, -20)], 'T20');
  assert.deepEqual([tief.ziel, tief.ansage], ['T20', 'Du wirfst im Schnitt zu tief.']);
  assert.match(tief.grund, /(19|20) mm zu tief/);
  assert.equal(schwaeche([serie('T20', 120, 30), serie('Bull', 120, 45), serie('T19', 120, 31)], 'T20').ziel, 'Bull');
  assert.equal(schwaeche([serie('T20', 120, 30), serie('Bull', 99, 60)], 'T20').ziel, 'Runde');
  assert.equal(schwaeche([serie('T20', 120, 30, -40, 'warm')], 'T20').ziel, 'Runde'); // Aufwärmen zählt nicht
  assert.equal(formtage([{ ...serie('T20', 30, 10, 0, 'warm'), datum: new Date().toISOString() }], 'T20').length, 0);

  // Fehlalarm und Trefferquote bei 60 Pfeilen je Tag, 8 % Tagesform
  const g = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
  const quote = (besser, T) => { let k = 0; for (let i = 0; i < 4000; i++) k += formUrteil(Array.from({ length: T }, (_, d) => ({ streukreis: 45 * (1 - (besser * d) / (T - 1)) * Math.exp(0.11 * g()) }))).urteil === 'besser'; return k / 4000; };
  assert.deepEqual(formUrteil(Array(FORMTAGE * 2 - 1).fill({ streukreis: 40 })), { urteil: null, fehlen: 1 });
  const [falsch, echt] = [quote(0, 20), quote(0.3, 40)];
  console.log(`Form-Urteil „besser“: ${(100 * falsch).toFixed(1)} % ohne Fortschritt, ${(100 * echt).toFixed(0)} % bei 30 % Fortschritt`);
  assert.ok(falsch < 0.03 && echt > 0.9);
}
// Glätten: Ein Ausreißer verschwindet, eine gleichmäßige Bewegung bleibt, bei wenig Bildern bleibt alles wie gemessen
{
  const b = (t, x) => ({ t, punkte: x == null ? undefined : [{ x, y: 1, visibility: 1 }] });
  assert.equal(glaetten(b(0, 10), b(33, 90), b(66, 14))[0].x, 14);
  assert.equal(glaetten(b(0, 10), b(33, 20), b(66, 40))[0].x, 20);
  assert.equal(glaetten(b(0, 10), b(66, 90), b(132, 14))[0].x, 90);
  assert.equal(glaetten(b(0), b(33, 90), b(66, 14))[0].x, 90);
}
// Arm nur heben (118 auf 178 Grad) ist kein Wurf, dieselbe Bewegung aus 50 Grad schon
for (const [von, erwartet] of [[118, 0], [50, 1]]) {
  const e = new Wurferkenner();
  let n = 0;
  for (let t = 0; t < 3000; t += 33) if (e.push(t, ...Object.values(arm(t < 1000 ? von : Math.min(178, von + (t - 1000) * 0.6), 0, 0)))) n++;
  assert.equal(n, erwartet, 'Heben aus ' + von);
}

// Fehler melden: nichts Privates, und die Adresse bleibt kurz genug für GitHub
{
  const roh = 'TypeError: x bei Max Mustermann, max und Maxim | at f (file:///C:/Users/geheim/Dart/index.html:12:3) http://192.168.1.5:3180/api/state http://dart-pc:3180 10.0.0.7:80 C:\\Users\\geheim\\a.json tasks-vision@1.5.0';
  const s = saeubern(roh, ['Max Mustermann', 'dart-pc', '']);
  assert(!/geheim|mustermann|dart-pc|192\.|10\.0|\bmax\b/i.test(s), s);
  assert(s.includes('index.html:12:3') && s.includes('Maxim') && s.includes('1.5.0'), s);
  assert.equal(saeubern('a+b (c)', ['a+b', '(c)']), '[privat] [privat]');
  const kurz = issueAdresse('Kamera & Bild', 'eins\n```\nzwei');
  const p = new URL(kurz.url).searchParams;
  assert(p.get('title') === 'Kamera & Bild' && p.get('body').includes("eins\n'''\nzwei") && kurz.url.startsWith('https://github.com/MeisterTR/Dartwurfanalyse/issues/new?'));
  for (const text of [Array.from({ length: 90 }, (_, i) => `${i} Fehler ü × 🎯`).join('\n'), 'ü'.repeat(9000), '🎯'.repeat(4000)]) {
    const { url, text: rest } = issueAdresse('🎯'.repeat(80), text);
    assert(encodeURIComponent(url).length <= 5600 && rest && text.startsWith(rest), 'zu lang oder nicht hinten gekürzt');
  }
}

assert.deepStrictEqual(kameraNamen(['camera 1, facing front', 'camera 3, facing front', 'camera 2, facing back', 'camera 0, facing back', 'HD Webcam']),
  ['Frontkamera 1', 'Frontkamera 2', 'Rückkamera 2', 'Rückkamera 1', 'HD Webcam']);

console.log('alles ok');
