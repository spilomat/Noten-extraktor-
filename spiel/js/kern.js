'use strict';
// Kleine Helfer, Zufall und Stammdaten. Alles liegt global, damit das Spiel per Doppelklick ohne Server läuft.

let zufall = (() => { let s = Date.now() >>> 0; const f = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.saat = n => { s = n >>> 0; }; return f; })();
const chance = p => zufall() < p;
const zahl = (a, b) => a + zufall() * (b - a);
const ganz = (a, b) => Math.floor(zahl(a, b + 1));
const wahl = l => l[Math.floor(zufall() * l.length)];
const mische = l => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = ganz(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const klemme = (v, a, b) => Math.max(a, Math.min(b, v));
const abst = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const euro = n => Math.round(n).toLocaleString('de-DE') + ' €';
const mmss = s => { s = Math.max(0, Math.round(s)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
const TAGE = ['Fr', 'Sa', 'So'];
// Stadtuhr: Sekunden seit Schichtbeginn, Freitag 08:00
const uhrzeit = s => { const m = Math.floor(s / 60) + 480; return TAGE[Math.min(2, Math.floor(m / 1440))] + ' ' + String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };

// ---------- Regler: alles, was man selbst feinjustieren kann ----------
const pz = v => Math.round(v * 100) + ' %', mal = v => String(Math.round(v * 100) / 100).replace('.', ',') + 'x';
const REGLER = [
  { g: 'Wie viel passiert', l: [
    { id: 'anrufe', n: 'Anrufe je Schicht', min: .4, max: 2.5, s: .1, std: 1, f: mal }, { id: 'klein', n: 'Einsätze mit kleiner Wendung', min: 0, max: .7, s: .05, std: .28, f: pz }, { id: 'eskal', n: 'Einsätze, die eskalieren', min: 0, max: .6, s: .02, std: .16, f: pz },
    { id: 'gross', n: 'Chance auf eine Großlage je Schicht', min: 0, max: 1, s: .05, std: .35, f: pz }, { id: 'wetter', n: 'Chance auf Schnee, Sturm oder Hitze', min: 0, max: 1, s: .05, std: .3, f: pz }, { id: 'geheim', n: 'Passanten mit Geheimnis', min: 0, max: .6, s: .02, std: .12, f: pz }] },
  { g: 'Schwierigkeit', l: [
    { id: 'glueck', n: 'Erfolgschance bei Zugriff und Ansprache', min: -.3, max: .3, s: .05, std: 0, f: v => (v > 0 ? '+' : '') + Math.round(v * 100) + ' %' }, { id: 'gefahr', n: 'Verletzungsgefahr für deine Kräfte', min: 0, max: 2, s: .1, std: 1, f: mal }, { id: 'fahrt', n: 'Fahrtempo der Einheiten', min: .5, max: 2, s: .1, std: 1, f: mal },
    { id: 'geduld', n: 'Geduld der Anrufer', min: 20, max: 180, s: 10, std: 60, f: v => v + ' s' }, { id: 'lohn', n: 'Verdienst', min: .4, max: 3, s: .1, std: 1, f: mal }, { id: 'preis', n: 'Preise für Fahrzeuge', min: .3, max: 2, s: .1, std: 1, f: mal }] },
  { g: 'Tempo', l: [
    { id: 'runde', n: 'Länge einer Runde', min: 4, max: 16, s: 1, std: 8, f: v => v + ' s' }, { id: 'rundeT', n: 'Länge bei bewaffneten Tätern', min: 3, max: 12, s: 1, std: 6, f: v => v + ' s' }, { id: 'echt', n: 'Starttempo in Echtzeit', min: .25, max: 2, s: .25, std: .5, f: mal }, { id: 'stadt', n: 'Tempo der Stadt', min: .5, max: 2, s: .1, std: 1, f: mal }] },
];
const P = { passend: true, art: {} }; for (const g of REGLER) for (const r of g.l) P[r.id] = r.std;
const Regler = {
  VORLAGEN: { ruhig: { anrufe: .7, klein: .2, eskal: .08, gross: .2, wetter: .2, gefahr: .6, glueck: .1 }, normal: {}, heftig: { anrufe: 1.6, klein: .35, eskal: .32, gross: .75, wetter: .55, gefahr: 1.3, glueck: -.05, geheim: .2 } },
  laden() { try { const d = JSON.parse(localStorage.getItem('einsatzlage-regler')); if (d) { for (const g of REGLER) for (const r of g.l) if (typeof d[r.id] === 'number') P[r.id] = klemme(d[r.id], r.min, r.max); if (d.art) P.art = d.art; if (typeof d.passend === 'boolean') P.passend = d.passend; } } catch (e) { /* Standardwerte */ } },
  sichern() { try { localStorage.setItem('einsatzlage-regler', JSON.stringify(P)); } catch (e) { /* ohne Speicher spielbar */ } },
  vorlage(n) { for (const g of REGLER) for (const r of g.l) P[r.id] = this.VORLAGEN[n][r.id] ?? r.std; if (n === 'normal') { P.art = {}; P.passend = true; } this.sichern(); },
};

const FARBE = { pol: '#4c9dff', fw: '#ff5a48', rd: '#f2efe6' };
const ORG = { pol: 'Polizei', fw: 'Feuerwehr', rd: 'Rettungsdienst', ls: 'Leitstelle' };

const ARTEN = {
  fustw: { n: 'Streifenwagen', k: 'FuStW', org: 'pol', team: ['pol', 'pol'], preis: 3000, kosten: 20 },
  rtw: { n: 'Rettungswagen', k: 'RTW', org: 'rd', team: ['rd', 'rd'], preis: 4500, kosten: 40 },
  nef: { n: 'Notarztfahrzeug', k: 'NEF', org: 'rd', team: ['na', 'rd'], preis: 5000, kosten: 60 },
  hlf: { n: 'Löschfahrzeug', k: 'HLF', org: 'fw', team: ['fw', 'fw', 'fw', 'fw'], preis: 7500, kosten: 90 },
  grukw: { n: 'Gruppenwagen', k: 'GruKw', org: 'pol', team: ['bepo', 'bepo', 'bepo', 'bepo', 'bepo', 'bepo'], preis: 11000, kosten: 150 },
  sek: { n: 'SEK', k: 'SEK', org: 'pol', team: ['sek', 'sek', 'sek', 'psch'], preis: 18000, kosten: 500 },
  hund: { n: 'Hundestreife', k: 'Hund', org: 'pol', team: ['hf', 'pol'], preis: 5500, kosten: 40 },
  ent: { n: 'Entschärfer', k: 'Entschärfer', org: 'pol', team: ['ent', 'ent'], preis: 13000, kosten: 200 },
};
const ROLLE = {
  hf: { n: 'Hundeführer', art: 'hund' }, ent: { n: 'Entschärfer', art: 'ent' },
  pol: { n: 'Polizist', art: 'fustw' }, bepo: { n: 'Bereitschaftspolizei', art: 'grukw' }, sek: { n: 'SEK Zugriff', art: 'sek' }, psch: { n: 'Präzisionsschütze', art: 'sek' },
  rd: { n: 'Sanitäter', art: 'rtw' }, na: { n: 'Notarzt', art: 'nef' }, fw: { n: 'Feuerwehr', art: 'hlf' },
};
const NACHNAMEN = 'Albrecht Aydin Becker Brandt Dombrowski Ehlers Fischer Grabowski Hartmann Jansen Kaya Koch Kowalski Krause Lehmann Lorenz Malik Neumann Nowak Özdemir Peters Pohl Reimann Richter Sander Schulte Simon Stein Vogt Wagner Weiß Winter Yilmaz Zimmermann'.split(' ');

const STATUS = { 1: 'frei über Funk', 2: 'auf Wache', 3: 'Anfahrt', 4: 'am Einsatzort', 6: 'nicht bereit', 7: 'Patient an Bord', 8: 'am Krankenhaus', 9: 'fährt heim' };

// Fähigkeiten: Punkte verdient jede Organisation im Dienst selbst
const SKILLS = [
  { id: 'polfahrt', org: 'pol', n: 'Schnelle Anfahrt', t: 'Streifen und SEK fahren 20 % schneller', p: 4 },
  { id: 'deesk', org: 'pol', n: 'Deeskalation', t: 'Ansprechen gelingt deutlich öfter', p: 5 },
  { id: 'ramme', org: 'pol', n: 'Ramme', t: 'Streifen öffnen verschlossene Türen dreimal so schnell', p: 6 },
  { id: 'schlauch', org: 'fw', n: 'Schneller Schlauchaufbau', t: 'Angriffsleitung steht in der halben Zeit', p: 3 },
  { id: 'waerme', org: 'fw', n: 'Wärmebildkamera', t: 'Feuerwehr sieht durch Rauch', p: 5 },
  { id: 'rdfahrt', org: 'rd', n: 'Schneller Abtransport', t: 'Rettungsdienst fährt 20 % schneller', p: 4 },
  { id: 'medizin', org: 'rd', n: 'Erweiterte Maßnahmen', t: 'Sanitäter stabilisieren fast so gut wie der Notarzt', p: 6 },
  { id: 'ruhig', org: 'ls', n: 'Anrufer beruhigen', t: 'Eine Frage mehr pro Notruf', p: 4 },
  { id: 'wider', org: 'ls', n: 'Widersprüche markieren', t: 'Falsche Antworten werden nach dem Gespräch markiert', p: 7 },
];

// Kurze Töne ohne Dateien
const Ton = {
  an: true, ctx: null,
  start() { try { this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)(); this.ctx.resume(); } catch (e) { this.ctx = null; } },
  piep(f, d = .09, wann = 0, laut = .05) {
    if (!this.an || !this.ctx) return;
    const t = this.ctx.currentTime + wann, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.frequency.value = f; g.gain.setValueAtTime(laut, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t + d);
  },
  klingeln() { for (const w of [0, .12, .24, .6, .72, .84]) this.piep(880, .1, w); },
  funk() { this.piep(1250, .05); this.piep(950, .06, .07); },
  frage() { this.piep(520, .12); this.piep(700, .16, .13); },
  gut() { this.piep(660, .1); this.piep(880, .16, .1); },
  schlecht() { this.piep(300, .2); this.piep(220, .3, .18); },
};
