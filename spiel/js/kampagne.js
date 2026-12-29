'use strict';
// Kampagne: Kapitel, Freischaltung über den Fuhrpark, Wetter und die Auswahl, was als Nächstes passiert.

const START = [['fustw', 'pmitte'], ['fustw', 'pborb'], ['rtw', 'f1']];
const WETTER = {
  schnee: { n: 'Schnee', text: 'Seit heute Nacht schneit es ohne Pause. Alle Wege dauern länger.', tempo: .7, mehr: 1.3, w: { schnee: 7, unfall: 2.5, sani: 1.6, einsam: 1.6 } },
  sturm: { n: 'Sturm', text: 'Unwetterwarnung für das ganze Ruhrgebiet. Rechne mit Bäumen auf der Straße.', tempo: .85, mehr: 1.2, w: { sturm: 7, hilfe: 2.5, melder: 1.6 } },
  hitze: { n: 'Hitze', text: '36 Grad und seit Wochen kein Regen. Die Nerven liegen blank.', tempo: 1, mehr: 1.1, w: { wald: 6, sani: 2, ruhe: 1.6, schlaeger: 1.6 } },
};
// Was die ersten Einsatzarten an Fahrzeugen voraussetzen
const BEDARF = { auto: { flucht: { fustw: 2 }, kollaps: { fustw: 1, rtw: 1 } }, ruhe: { gewalt: { fustw: 2 } }, brust: { '*': { rtw: 1 }, stillstand: { rtw: 1, nef: 1 } }, tonne: { '*': { hlf: 1 }, zuendler: { hlf: 1, fustw: 1 }, haus: { hlf: 2, rtw: 1 } }, einbruch: { taeter: { fustw: 2 }, geisel: { fustw: 2, sek: 1 } }, laden: { messer: { fustw: 2, rtw: 1 } } };
for (const id in BEDARF) for (const q of TYPEN[id].verl) q.b = BEDARF[id][q.id] || BEDARF[id]['*'] || { fustw: 1 };
for (const [id, gr] of Object.entries({ auto: 'Verkehr', ruhe: 'Polizei', einbruch: 'Polizei', laden: 'Polizei', brust: 'Rettung', tonne: 'Feuerwehr' })) TYPEN[id].gr = gr;

const KAPITEL = [
  { n: 'Die kleine Wache', text: 'Willkommen in der Leitstelle Essen. Ich bin Marlene Voss und leite den Laden. Zwei Streifen, ein Rettungswagen, mehr gibt die Stadt uns nicht. Zeig ihnen, dass wir mehr können.', ziel: 'Schließe 6 Einsätze ab', ok: () => S.geloest >= 6, lohn: 3000, danach: 'Der Stadtrat hat zugeschaut. Es gibt Geld für neue Fahrzeuge.' },
  { n: 'Wo Rauch ist', text: 'Wenn es brennt, rufen wir bisher in Bochum an. Das ist peinlich. Kauf uns ein eigenes Löschfahrzeug, dann übernehmen wir auch Brände und technische Hilfe.', ziel: 'Kaufe ein Löschfahrzeug', ok: () => Kampagne.hat('hlf', 1), lohn: 2000, danach: 'Die Feuerwache Mitte hat ihr erstes Fahrzeug getauft. Es heißt Hilde.' },
  { n: 'Jede Minute zählt', text: 'Letzte Woche kam ein Notarzt zu spät, weil er aus Mülheim anfahren musste. Das passiert uns nicht noch einmal.', ziel: 'Besitze ein Notarztfahrzeug und 3 Streifenwagen', ok: () => Kampagne.hat('nef', 1) && Kampagne.hat('fustw', 3), lohn: 3000, danach: 'Dr. Aydin fährt ab jetzt für uns. Trinkt viel Kaffee, irrt sich selten.' },
  { n: 'Gute Nase', text: 'In den Parks wird gedealt, und wir suchen ständig vermisste Leute. Ein Diensthund würde uns Stunden sparen. Sein Name ist Watson.', ziel: 'Kaufe eine Hundestreife und erreiche Ruf 55', ok: () => Kampagne.hat('hund', 1) && S.ruf >= 55, lohn: 4000, danach: 'Watson hat seinen ersten Fall gelöst. Und ein Leberwurstbrot vom Schreibtisch.' },
  { n: 'Tausend Menschen', text: 'Demos, Fußball, Jahrmarkt: Wo viele Menschen sind, reichen zwei Streifen nicht. Mit einem Gruppenwagen dürfen wir solche Lagen führen.', ziel: 'Schließe eine Großlage ab', ok: () => Object.keys(S.grossT).length >= 1, lohn: 6000, danach: 'Die Zeitung schreibt: Leitstelle behält die Nerven.' },
  { n: 'Hitze und Eis', text: 'Der Wetterdienst rechnet mit einem extremen Jahr. Wir brauchen mehr Fahrzeuge für Feuer, Schnee und Sturm.', ziel: 'Besitze 2 Löschfahrzeuge und 3 Rettungswagen', ok: () => Kampagne.hat('hlf', 2) && Kampagne.hat('rtw', 3), lohn: 6000, danach: 'Soll der Winter ruhig kommen.' },
  { n: 'Die im Dunkeln', text: 'Es gibt Einsätze, da sollte keine normale Streife durch die Tür gehen. Das Innenministerium erlaubt uns ein eigenes SEK. Bezahlen müssen wir es selbst.', ziel: 'Stelle ein SEK auf', ok: () => Kampagne.hat('sek', 1), lohn: 7000, danach: 'Das SEK ist da. Sie reden wenig.' },
  { n: 'Achtzig Jahre alt', text: 'Unter Essen liegen noch immer Bomben aus dem Krieg. Und manche Leute bauen neue. Wir brauchen Entschärfer.', ziel: 'Stelle ein Entschärferteam auf', ok: () => Kampagne.hat('ent', 1), lohn: 7000, danach: 'Ihr Motto: Wenn du uns rennen siehst, renn mit.' },
  { n: 'Stadt im Ausnahmezustand', text: 'Staatsbesuch, Derby, Unwetter. Irgendwann kommt alles auf einmal. Ich glaube, wir sind so weit. Du auch?', ziel: 'Schließe 6 verschiedene Großlagen ab', ok: () => Object.keys(S.grossT).length >= 6, lohn: 15000, danach: 'Ich gehe in den Ruhestand. Der Schreibtisch gehört jetzt dir. Pass auf die Stadt auf.' },
];

const Kampagne = {
  zahl: art => (S.flotte || []).filter(f => f[0] === art).length,
  hat: (art, n) => Kampagne.zahl(art) >= n,
  frei: q => !P.passend || Object.entries(q.b || {}).every(([a, n]) => Kampagne.hat(a, n)),
  // Welche Einsatzarten sind schon möglich?
  stand(id) { const T = TYPEN[id], n = T.verl.filter(q => this.frei(q)).length; return { n, von: T.verl.length }; },
  fehlt(id) { const f = {}; let best = null; for (const q of TYPEN[id].verl) { const m = Object.entries(q.b || {}).filter(([a, n]) => !this.hat(a, n)).map(([a, n]) => [a, n - this.zahl(a)]); if (!best || m.length && m.reduce((s, x) => s + x[1] * ARTEN[x[0]].preis, 0) < best.w) best = { m, w: m.reduce((s, x) => s + x[1] * ARTEN[x[0]].preis, 0) }; } return best.m; },
  // Was schaltet der Kauf dieses Fahrzeugs frei?
  neuMit(art) { const hat = this.hat, erg = []; for (const id in TYPEN) { const vor = TYPEN[id].verl.filter(q => this.frei(q)).length; S.flotte.push([art, '']); const nach = TYPEN[id].verl.filter(q => this.frei(q)).length; S.flotte.pop(); if (nach > vor) erg.push([TYPEN[id].n, nach - vor, vor === 0]); } return erg.sort((a, b) => b[2] - a[2]); },
  liste(art) {
    const m = [], W = S.wetter && WETTER[S.wetter]; for (const id in TYPEN) { const T = TYPEN[id]; if (id === S.letzterTyp && art !== 'gross') continue; if (T.wetter && T.wetter !== 'hitze' && T.wetter !== S.wetter) continue; const g = P.art[id] ?? 1; if (g <= 0) continue; const L = T.verl.filter(q => q.art === art && this.frei(q)); for (const q of L) { const l = S.zuletzt[id + q.id], alt = l === undefined ? 9 : S.schicht - l, schwer = SCHWER.includes(art); m.push({ id, v: q, w: g / Math.sqrt(L.length) * (W && W.w[id] || (T.wetter ? .35 : 1)) * (l === undefined ? 1.4 : schwer && alt < 2 ? .1 : alt < 1 ? .2 : 1) * (S.einsaetze.some(e => e.typ === id && e.v.id === q.id) ? .1 : 1) }); } } return m;
  },
  waehle(art) {
    let m = []; for (const a of art === 'gross' ? ['gross'] : art === 'eskal' ? ['eskal', 'klein', 'normal'] : art === 'klein' ? ['klein', 'normal'] : ['normal', 'klein']) { m = this.liste(a); if (m.length) break; }
    if (!m.length) { if (art === 'gross') return null; S.letzterTyp = null; m = this.liste('normal'); if (!m.length) m = [{ id: 'auto', v: TYPEN.auto.verl[0], w: 1 }]; }
    let r = zufall() * m.reduce((s, x) => s + x.w, 0); for (const x of m) if ((r -= x.w) <= 0) return x; return m[m.length - 1];
  },
  plane() {
    const fl = S.flotte.length, erste = S.schicht === 1; S.wetter = !erste && chance(P.wetter) ? wahl(['schnee', 'sturm', 'hitze']) : null; const W = S.wetter && WETTER[S.wetter];
    const n = Math.max(3, Math.round(klemme(6 + fl * .55, 6, 18) * zahl(.85, 1.15) * P.anrufe * (W ? W.mehr : 1))), rund = x => Math.floor(x) + (chance(x % 1) ? 1 : 0), eskal = erste ? 0 : Math.min(n, S.schicht === 2 ? Math.min(1, rund(n * P.eskal)) : rund(n * P.eskal)), klein = Math.min(n - eskal, rund(n * P.klein));
    const lage = [...Array(n - eskal - klein).fill('normal'), ...Array(klein).fill('klein'), ...Array(eskal).fill('eskal')]; let folge = mische(lage);
    // Eskalationen verteilen, solange es nicht zu viele sind
    if (eskal && eskal * 3 <= n) for (let i = 0; i < 400; i++) { folge = mische(lage); let l = -9, ok = folge[0] !== 'eskal' && folge[1] !== 'eskal'; folge.forEach((a, j) => { if (a === 'eskal') { if (j - l < 3) ok = false; l = j; } }); if (ok) break; }
    const je = fl <= 5 ? 2 : 3, wellen = Math.ceil(n / je), t = []; for (let w = 0; w < wellen; w++) { let z = 500 + (ENDE - 14000) * w / wellen + zahl(0, 27000 / wellen); if (!w) z = 260; for (let i = 0; i < je && t.length < n; i++) { t.push(z); z += zahl(260, 1100); } }
    S.plan = t.map((z, i) => ({ t: z, art: folge[i] })); S.vorschau = [];
    if (W) S.vorschau.push(W.text);
    if (!erste && chance(P.gross)) { const x = this.waehle('gross'); if (x) { const g = zahl(40000, 135000); S.plan = [...S.plan.filter(p => !(p.art === 'eskal' && Math.abs(p.t - g) < 6000)), { t: g, art: 'gross', x }].sort((a, b) => a.t - b.t); if (TYPEN[x.id].vorschau) S.vorschau.push(`Für ${uhrzeit(g)} angekündigt: ${TYPEN[x.id].vorschau}`); } }
    S.heftig = W ? W.n : n >= 16 ? 'heftig' : n <= 8 ? 'ruhig' : 'normal';
  },
  jetzt: () => KAPITEL[S.kapitel] || null,
  // Am Ende der Schicht oder nach einem Kauf: Kapitel geschafft?
  pruefen() { const erg = []; while (KAPITEL[S.kapitel] && KAPITEL[S.kapitel].ok()) { const k = KAPITEL[S.kapitel++]; S.geld += k.lohn; erg.push(k); } if (erg.length) S.geschafft = [...(S.geschafft || []), ...erg.map(k => KAPITEL.indexOf(k))]; return erg; },
};
