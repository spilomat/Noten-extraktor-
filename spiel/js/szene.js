'use strict';
// Einsatzstelle: Regeln für Bewegung, Sicht, Türen, Feuer, Rauch, Patienten und Täter.
// Läuft auch ohne Bild, damit abgegebene Einsätze nach denselben Regeln ablaufen.

const WAGEN_L = { fustw: 4.6, nef: 4.6, rtw: 6, hlf: 7.4, sek: 5.6, grukw: 5.8, hund: 4.8, ent: 6 };
const TEMPO_ROLLE = { pol: 2.6, bepo: 2.4, hf: 2.7, ent: 1.9, sek: 2.4, psch: 2.2, rd: 2.3, na: 2.3, fw: 2.2, ziv: 1.5 };
let laufNr = 1;

class Szene {
  constructor(einsatz, ort, spiegel) {
    this.e = einsatz; this.m = Orte.bauen(ort, spiegel); this.ort = ort; this.t = 0;
    const { b, h } = this.m; this.b = b; this.h = h;
    this.leute = []; this.ziele = []; this.aufgaben = []; this.funk = []; this.uhren = []; this.fragen = []; this.flags = {}; this.wagen = [];
    this.gesehen = new Uint8Array(b * h * 4); this.sichtbar = new Uint8Array(b * h * 4);
    this.feuer = new Float32Array(b * h); this.rauch = new Float32Array(b * h); this.brennt = false;
    this.qual = 1; this.noten = []; this.fertig = false; this.bedarf = new Set(); this.taktisch = false; this.sicher = true; this.suche = false; this.sichtT = 0; this.kiT = 0; this.spritzer = []; this.zeichen = [];
    this.runde = { nr: 0, laeuft: false, t: 0, bis: 0, grund: '', stopp: null, modus: '' };
    for (const [x, y] of [this.m.punkte.sammel]) this.sammel = { x: x + .5, y: y + .5 };
  }
  p(n) { const [x, y] = this.m.punkte[n]; return { x: x + .5, y: y + .5 }; }
  zelle(x, y) { x = Math.floor(x); y = Math.floor(y); return x < 0 || y < 0 || x >= this.b || y >= this.h ? '#' : this.m.z[y][x]; }
  tuerBei(x, y) { x = Math.floor(x); y = Math.floor(y); return this.m.tueren.find(t => t.x === x && t.y === y); }
  tuer(id) { return this.m.tueren.find(t => t.id === id); }
  sperrt(x, y) { const z = this.zelle(x, y); return z === '#' || z === 'o' || z === 'h' || z === 'X' || z === 'T'; }
  sichtDicht(x, y) { const z = this.zelle(x, y); if (z === '#' || z === 'X') return true; if (z === 'D') return this.tuerBei(x, y)?.zu; return false; }
  drinnen(x, y) { const z = this.zelle(x, y); return z === '_' || z === 'D' || z === 'X' || (z === 'h' && this.m.raeume.some(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h)); }

  // ---------- Raster: jeder steht auf der Mitte eines Feldes von 1 x 1 m ----------
  mitte(a) { return Math.abs(a.x - Math.floor(a.x) - .5) < .02 && Math.abs(a.y - Math.floor(a.y) - .5) < .02; }
  freieZelle(x, y, wer) {
    const X = Math.floor(x), Y = Math.floor(y), voll = (i, j) => this.leute.some(q => q !== wer && !q.weg_ && q.zustand !== 'im Wagen' && Math.floor(q.x) === i && Math.floor(q.y) === j);
    for (let r = 0; r < 5; r++) { let best = null, bd = 1e9; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const q = { x: X + i + .5, y: Y + j + .5 }, d = Math.hypot(i, j); if (d < bd && this.frei(q.x, q.y) && !voll(X + i, Y + j) && (!r || this.linie({ x: X + .5, y: Y + .5 }, q))) { bd = d; best = q; } } if (best) return best; }
    return { x: X + .5, y: Y + .5 };
  }
  wagenZellen() { const f = this.wagenZu = new Uint8Array(this.b * this.h); for (const w of this.wagen) { const l = WAGEN_L[w.einheit.art] / 2; for (let y = Math.floor(w.y - .6); y <= Math.floor(w.y + .6); y++) for (let x = Math.floor(w.zx - l + .3); x <= Math.floor(w.zx + l - .3); x++) if (x >= 0 && y >= 0 && x < this.b && y < this.h) f[y * this.b + x] = 1; } }
  // Steht hier schon eine andere Kraft? Von zweien weicht immer nur eine aus.
  besetzt(a) { const x = Math.floor(a.x), y = Math.floor(a.y); return this.leute.some(q => q !== a && q.einheit && !q.weg_ && q.zustand !== 'im Wagen' && Math.floor(q.x) === x && Math.floor(q.y) === y && (q.verletzt || !q.weg.length && a.weg.length || !q.weg.length === !a.weg.length && q.id < a.id)); }
  anhalten(a) { a.weg = this.mitte(a) || !a.einheit ? [] : [{ x: Math.floor(a.x) + .5, y: Math.floor(a.y) + .5 }]; }
  // Hält eine Kraft auf diesem Feld an: Ziel in Reichweite oder Runde zu Ende
  haeltHier(a) { if (!a.einheit || this.besetzt(a)) return false; if (this.runde.aus && !a.auto) return true; if (a.auftrag && !a.auftrag.a.fertig && this.inReich(a, a.auftrag.a, this.ortVon(a.auftrag.a))) { a.weg = []; return true; } if (a.loescht && a.brandZiel && this.spritztBis(a, a.brandZiel)) { a.weg = []; return true; } return false; }
  spritztBis(a, z) { return abst(a, z) < 5 && this.linie(a, z, 6) || abst(a, z) < 1.8; }

  // ---------- Helfer für Drehbücher ----------
  sag(text, wer = 'Einsatzstelle') { this.funk.push({ t: this.t, wer, text }); if (this.funk.length > 40) this.funk.shift(); Spiel.funkNeu(this.e, wer, text); }
  nach(s, fn) { this.uhren.push({ t: this.t + s, fn }); }
  note(d, text) { this.qual += d; this.noten.push([d, text]); }
  zivil(name, wo, o = {}) {
    const p = Array.isArray(wo) ? { x: wo[0], y: wo[1] } : this.p(wo);
    const a = { id: laufNr++, name, rolle: 'ziv', x: p.x, y: p.y, weg: [], getan: {}, blick: Math.PI / 2, zustand: 'steht', farbe: wahl(['#a8743f', '#6f7f5a', '#8c5a78', '#5f7e94', '#b39a62', '#7b6a94']), haar: wahl(['#2b211b', '#5a3d25', '#8b6a3e', '#c4b8a5']), v: 1.5, bekannt: false, stress: 40, ...o };
    Object.assign(a, this.freieZelle(a.x, a.y, a)); this.leute.push(a); return a;
  }
  patient(a, hp, rate, o = {}) { a.koerper = { hp, rate, untersucht: false, behandelt: false, na: false, stillstand: false, ...o }; if (o.liegt !== false) a.zustand = 'liegt'; a.weg = []; this.aufgabenPatient(a); if (this.t > 1) Runden.halt(this, `${a.name} braucht Hilfe.`); return a; }
  bau(o) { const a = { id: laufNr++, rolle: ['pol'], r: 1.5, dauer: 3, prio: 5, wenn: () => true, tun: () => {}, einmal: true, fertig: false, ...o }; if (a.rolle.includes('pol') && !a.rolle.includes('bepo')) a.rolle = [...a.rolle, 'bepo', 'hf']; return a; }
  aufgabe(o) { const a = this.bau(o); this.aufgaben.push(a); return a; }
  // Grundhandlung als sichtbare Aufgabe: gilt als erledigt, sobald sie irgendwer getan hat
  sollte(a, id, o = {}) { Handeln.fuelle(this, a); const V = Handeln.V[id]; return this.aufgabe({ l: o.l || `${a.name}: ${V.kurz}`, kurz: V.kurz, rolle: o.rolle || V.rolle, ziel: a, r: V.r, dauer: V.dauer, prio: o.prio || 7, einmal: false, verb: id, wenn: () => !a.getan[id] && V.geht(this, a) && (!o.wenn || o.wenn()), tun: p => Handeln.mach(this, a, id, p) }); }
  // Ziele: Sind alle erreicht, ist der Einsatz vorbei
  // Notausgang: Der Einsatzleiter bricht ab. Je mehr offen bleibt, desto teurer.
  abbruch() {
    const krank = this.leute.some(a => a.koerper && !a.weg_ && a.koerper.hp > 0 && !a.koerper.behandelt), wild = this.gegner && this.gegner.waffe && !this.gegner.gesichert || this.brennt || this.demo && this.demo.krawall, preis = wild || krank ? .6 : .2;
    this.frage(wild ? 'Hier ist noch Gefahr. Wirklich abrücken?' : krank ? 'Hier braucht noch jemand Hilfe. Wirklich abrücken?' : 'Alles stehen lassen und abrücken?', [{ l: 'Ja, Einsatz beenden', fn: () => { this.note(-preis, 'Einsatz vorzeitig beendet'); this.schluss('Der Einsatz wurde vorzeitig beendet.'); } }, { l: 'Nein, wir bleiben', fn: () => {} }], { vorsicht: 1 });
  }
  ziel(l, ok) { const z = { l, ok, da: false }; this.ziele.push(z); return z; }
  zielePruefen(dt) { if (!this.ziele.length || this.haelt || this.fragen.length) { this.zielT = 0; return; } let alle = true; for (const z of this.ziele) { const d = !!z.ok(); if (d && !z.da) Ton.piep(880, .08); z.da = d; if (!d) alle = false; } this.zielT = alle ? (this.zielT || 0) + dt : 0; if (this.zielT > 1.6) this.schluss(typeof this.ende === 'function' ? this.ende() : this.ende || 'Einsatz beendet.'); }
  passant(name, wo, o = {}) { return this.zivil(name, wo, { bekannt: true, zufaellig: true, stress: ganz(20, 45), ...o }); }
  auto(id) { return this.m.deko.find(d => d.art === 'auto' && d.id === id); }
  frage(text, wahlen, o = {}) { this.fragen.push({ id: laufNr++, text, wahlen, rest: o.zeit || 40, zeit: o.zeit || 40, vorsicht: o.vorsicht ?? 0, wer: o.wer || this.sprecher() }); Spiel.frageNeu(this.e); Runden.halt(this, 'Deine Entscheidung ist gefragt.'); }
  antwort(i) { const f = this.fragen.shift(); if (!f) return; this.sag('Verstanden: ' + f.wahlen[i].l, 'Leitstelle'); f.wahlen[i].fn(); }
  sprecher() { const a = this.team().find(x => x.rolle !== 'psch'); return a ? a.einheit.name : 'Einsatzstelle'; }
  brauche(art, text, mehr = false) { if (this.fertig || this.bedarf.has(art) || !mehr && this.e.einheiten.some(u => u.art === art && (u.status === 3 || (u.status === 4 && this.leute.some(q => q.einheit === u && !q.verletzt))))) return; this.bedarf.add(art); this.sag(text, this.sprecher()); Spiel.anfrage(this.e, art, text, mehr); }
  schluss(text) {
    if (this.fertig) return; Handeln.abrechnen(this); this.fertig = true; this.fragen = [];
    if (text) this.sag(text, this.sprecher()); Spiel.einsatzFertig(this.e);
  }
  team(r) { return this.leute.filter(a => a.einheit && !a.weg_ && !a.verletzt && (!r || a.rolle === r)); }
  hat(r) { return this.team(r).length > 0; }

  // ---------- Kräfte kommen an ----------
  ankunft(einheit) {
    const i = this.wagen.length, [sx, sy] = this.m.stellplatz[i % this.m.stellplatz.length];
    const w = { einheit, x: -7, y: sy, zx: sx, i }; this.wagen.push(w); this.wagenZellen(); this.bedarf.delete(einheit.art);
    const auto = this.e.haken || einheit.haken;
    ARTEN[einheit.art].team.forEach((r, j) => {
      this.leute.push({ id: laufNr++, einheit, name: einheit.team[j], rolle: r, x: -6, y: sy, weg: [], blick: 0, zustand: 'im Wagen', wagen: w, warte: 2.2 + j * .35, versatz: j, auto, ladung: 0, plan: [] });
    });
  }
  abzug(einheit) { this.leute = this.leute.filter(a => a.einheit !== einheit); this.wagen = this.wagen.filter(w => w.einheit !== einheit); this.wagenZellen(); }

  // ---------- Wege ----------
  frei(x, y) { return !this.sperrt(x, y) && !(this.wagenZu && this.wagenZu[Math.floor(y) * this.b + Math.floor(x)]) && !(this.zelle(x, y) === 'D' && this.tuerBei(x, y).zu && this.tuerBei(x, y).ab); }
  wegSuchen(a, zx, zy) {
    const b = this.b, h = this.h, sx = klemme(Math.floor(a.x), 0, b - 1), sy = klemme(Math.floor(a.y), 0, h - 1); let ex = klemme(Math.floor(zx), 0, b - 1), ey = klemme(Math.floor(zy), 0, h - 1);
    const n = b * h, g = new Float32Array(n).fill(Infinity), her = new Int32Array(n).fill(-1), zu = new Uint8Array(n), start = sy * b + sx;
    const offen = [[0, start]]; g[start] = 0; let best = start, bd = Math.hypot(sx - ex, sy - ey);
    const ziel = ey * b + ex;
    while (offen.length) {
      let mi = 0; for (let i = 1; i < offen.length; i++) if (offen[i][0] < offen[mi][0]) mi = i;
      const [, k] = offen[mi]; offen[mi] = offen[offen.length - 1]; offen.pop(); if (zu[k]) continue; zu[k] = 1;
      const x = k % b, y = (k / b) | 0, d = Math.hypot(x - ex, y - ey); if (d < bd) { bd = d; best = k; } if (k === ziel) { best = k; break; }
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= b || ny >= h || !this.frei(nx, ny)) continue;
        if (dx && dy && (!this.frei(x + dx, y) || !this.frei(x, y + dy) || this.zelle(nx, ny) === 'D' || this.zelle(x, y) === 'D')) continue;
        const nk = ny * b + nx, z = this.m.z[ny][nx], c = g[k] + (dx && dy ? 1.414 : 1) + (z === 'D' && this.tuerBei(nx, ny).zu ? 2 : 0) + (this.feuer[nk] > .15 ? 25 : 0) + (z === '=' && a.rolle === 'ziv' ? .3 : 0);
        if (c < g[nk]) { g[nk] = c; her[nk] = k; offen.push([c + Math.hypot(nx - ex, ny - ey), nk]); }
      }
    }
    const w = []; for (let k = best; k !== start && k >= 0; k = her[k]) w.push({ x: k % b + .5, y: ((k / b) | 0) + .5 });
    w.reverse(); if (!w.length && !this.mitte(a)) w.push({ x: sx + .5, y: sy + .5 });
    return { w, ok: best === ziel };
  }
  gehe(a, x, y) { const r = this.wegSuchen(a, x, y); a.weg = r.w; return r.ok; }
  befehlGehen(a, x, y) { if (a.zustand === 'im Wagen') return; a.auftrag = null; a.loescht = false; a.stellung = false; a.kette = false; this.gehe(a, x, y); }
  linie(a, b, reich = 60) { const d = abst(a, b); if (d > reich) return false; const n = Math.ceil(d / .25); let r = 0; for (let i = 1; i < n; i++) { const x = a.x + (b.x - a.x) * i / n, y = a.y + (b.y - a.y) * i / n; if (this.sichtDicht(x, y)) return false; r += this.rauch[Math.floor(y) * this.b + Math.floor(x)] * .25 || 0; } return r < 2.2; }

  // ---------- Sicht und Nebel ----------
  sichtRechnen() {
    const b = this.b, h = this.h, B = b * 2, sb = this.sichtbar, ge = this.gesehen, R = this.rauch, z = this.m.z; sb.fill(0);
    // undurchsichtige Zellen einmal je Durchlauf sammeln, dann günstig Strahlen ziehen
    const D = this.dicht || (this.dicht = new Uint8Array(b * h)); for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < b; x++, k++) { const c = z[y][x]; D[k] = c === '#' || c === 'X' ? 1 : 0; } for (const t of this.m.tueren) if (t.zu) D[t.y * b + t.x] = 1;
    for (const a of this.team()) {
      if (a.zustand === 'im Wagen') continue;
      const eng = a.rolle === 'psch' && a.stellung, reich = eng ? 42 : this.drinnen(a.x, a.y) ? 16 : 14, halb = eng ? .42 : Math.PI, n = eng ? 110 : 240, klar = !this.brennt || (a.rolle === 'fw' && Spiel.kann('waerme'));
      for (let i = 0; i < n; i++) {
        const w = a.blick - halb + 2 * halb * i / (n - 1), cx = Math.cos(w) * .4, cy = Math.sin(w) * .4; let x = a.x, y = a.y, r = 0;
        for (let q = 0; q < reich; q += .4) {
          if (x < 0 || y < 0 || x >= b || y >= h) break; const gx = x | 0, gy = y | 0, c = gy * b + gx, k = (y * 2 | 0) * B + (x * 2 | 0); sb[k] = 1; ge[k] = 1;
          if (D[c] && q > .4) { const e = gy * 2 * B + gx * 2; sb[e] = sb[e + 1] = sb[e + B] = sb[e + B + 1] = ge[e] = ge[e + 1] = ge[e + B] = ge[e + B + 1] = 1; break; }
          if (!klar) { r += R[c] * .4; if (r > 2.2) break; }
          x += cx; y += cy;
        }
      }
    }
    for (const a of this.leute) if (!a.einheit) { a.zuSehen = !a.versteckt && this.sieht(a.x, a.y); if (a.zuSehen && !a.bekannt) { a.bekannt = true; Runden.halt(this, `${a.name} entdeckt.`); a.erstSicht = this.t; if (a.beiSicht) a.beiSicht(a); } if (a.zuSehen) { if (a.taeter && !a.gesichert && !a.aufgegeben && this.t - (a.sahT ?? this.t) > 2.5) Runden.halt(this, `${a.name} ist wieder zu sehen.`); a.sahT = this.t; a.lx = a.x; a.ly = a.y; } }
    for (const r of this.m.raeume) if (!r.klar) { let c = 0, n = 0; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) { n++; if (this.gesehen[(y * 2) * B + x * 2]) c++; } if (c / n > .62) r.klar = true; }
  }
  sieht(x, y) { return !!this.sichtbar[Math.floor(y * 2) * this.b * 2 + Math.floor(x * 2)]; }
  kennt(x, y) { return !!this.gesehen[Math.floor(y * 2) * this.b * 2 + Math.floor(x * 2)]; }

  // ---------- Aufgaben ----------
  ortVon(a) { const z = typeof a.ziel === 'function' ? a.ziel() : a.ziel; return z; }
  offen(rolle) { return this.aufgaben.filter(a => !a.fertig && (!rolle || a.rolle.includes(rolle)) && (!a.ziel.rolle || a.ziel.bekannt && !a.ziel.versteckt || a.ziel.einheit) && a.wenn(this)); }
  zuteilen(p, a) {
    if (p.zustand === 'im Wagen') return; p.kette = false; p.stellung = false; p.freigabe = false; p.loescht = false; p.auftrag = { a, rest: a.dauer * (a.schnell ? a.schnell() : 1), ganz: a.dauer }; this.zumZiel(p);
  }
  zumZiel(p) { const a = p.auftrag.a, z = this.ortVon(a); p.nachT = this.t + .7; if (!p.auto && Runden.an(this.e) && !this.inReich(p, a, z)) { const c = Runden.platz(this, p, z, a.r, p); if (c) { p.weg = c.weg; if (!p.weg.length) this.anhalten(p); return; } } if (!this.inReich(p, a, z)) { const ok = this.gehe(p, z.x, z.y); if (!ok && !p.weg.length) { p.warteT = this.t + 1.5; } } else this.anhalten(p); }
  inReich(p, a, z) { return abst(p, z) <= a.r && (a.r <= 1.6 || this.linie(p, z)); }
  arbeiten(p, dt) {
    const w = p.auftrag, a = w.a; if (a.fertig || !a.wenn(this)) { p.auftrag = null; return; }
    const z = this.ortVon(a);
    if (this.inReich(p, a, z) && (!p.weg.length || this.mitte(p))) {
      p.weg = []; p.blick = Math.atan2(z.y - p.y, z.x - p.x); w.rest -= dt; p.tut = 1 - w.rest / w.ganz; if (a.waehrend) a.waehrend(p, dt);
      if (w.rest <= 0) { p.auftrag = null; p.tut = 0; if (a.einmal) a.fertig = true; a.tun(p, this); }
    } else if (this.t > (p.nachT || 0)) this.zumZiel(p);
  }
  autoWaehlen(p) {
    const vergeben = new Set(this.leute.filter(q => q.auftrag && q !== p).map(q => q.auftrag.a));
    // Bewaffneter Täter: erst auf die Entscheidung warten, und Streifen lassen dem SEK den Vortritt
    const lage = this.taktisch && !this.sicher, sek = this.leute.some(q => q.rolle === 'sek' && !q.verletzt) || this.e.einheiten.some(u => u.art === 'sek'), halt = lage && (this.fragen.length > 0 || (['pol', 'bepo', 'hf'].includes(p.rolle) && sek));
    let best = null, bw = 1e9;
    for (const a of this.offen(p.rolle)) { if (a.kette) continue; if (halt && a.ziel.taeter && a.ziel.waffe && a.kurz !== 'Festnehmen') continue; if (halt && a.tuer) continue; if (a.prio <= 0 || (vergeben.has(a) && !a.mehrere)) continue; const z = this.ortVon(a), schwer = a.ziel.koerper ? (100 - a.ziel.koerper.hp) * .28 : 0, w = -a.prio * 30 - schwer + abst(p, z); if (w < bw) { bw = w; best = a; } }
    if (best) this.zuteilen(p, best);
    else if (p.rolle === 'fw' && this.brennt && this.flags.schlauch) p.loescht = true;
    else if (this.suche && !halt && POLI.includes(p.rolle)) { const r = this.m.raeume.filter(r => !r.klar).sort((a, b) => abst(p, { x: a.x + a.w / 2, y: a.y + a.h / 2 }) - abst(p, { x: b.x + b.w / 2, y: b.y + b.h / 2 }))[0]; if (r) { p.suchT = this.t; this.gehe(p, r.x + r.w / 2, r.y + r.h / 2); } }
  }
  standardAufgaben() {
    // Türen
    for (const t of this.m.tueren) {
      const z = { x: t.x + .5, y: t.y + .5 }, zu = () => t.zu;
      this.aufgabe({ l: t.n + ' leise öffnen', kurz: 'Leise öffnen', rolle: ['pol', 'sek'], ziel: z, dauer: 2, prio: 0, einmal: false, wenn: () => t.zu && !t.ab, tun: () => { t.zu = false; }, tuer: t });
      this.aufgabe({ l: t.n + ' aufbrechen', kurz: 'Eintreten', rolle: ['pol', 'fw'], ziel: z, dauer: 5, prio: 0, einmal: false, wenn: () => t.zu && t.ab, schnell: () => Spiel.kann('ramme') ? .33 : 1, tun: () => { t.zu = t.ab = false; this.laerm(z); if (t.beiAuf) t.beiAuf(); }, tuer: t });
      this.aufgabe({ l: t.n + ' rammen', kurz: 'Ramme', rolle: ['sek'], ziel: z, dauer: 1.2, prio: 0, einmal: false, wenn: zu, tun: () => { t.zu = t.ab = false; this.laerm(z); if (t.beiAuf) t.beiAuf(); }, tuer: t });
      this.aufgabe({ l: 'Kamera unter ' + t.n, kurz: 'Kamera unter der Tür', rolle: ['sek'], ziel: z, dauer: 2, prio: 0, einmal: false, wenn: zu, tun: p => this.kamera(p, t), tuer: t });
      this.aufgabe({ l: 'Blendgranate durch ' + t.n, kurz: 'Blendgranate', rolle: ['sek'], ziel: z, dauer: 1, prio: 0, einmal: false, wenn: () => this.taktisch, tun: p => this.blend(p, t), tuer: t });
    }
  }
  laerm(z) { this.zeichen.push({ art: 'laut', x: z.x, y: z.y, t: this.t }); for (const a of this.leute) if (a.taeter && abst(a, z) < 14) { a.alarm = true; a.stress = Math.min(100, a.stress + 10); } }
  kamera(p, t) { // kurzer Blick in den Raum hinter der Tür
    const dx = Math.sign(t.x + .5 - p.x) * (this.zelle(t.x + 1.5, t.y + .5) !== '#' && this.zelle(t.x - .5, t.y + .5) !== '#' ? 1 : 0), dy = dx ? 0 : Math.sign(t.y + .5 - p.y);
    const auge = { x: t.x + .5 + dx, y: t.y + .5 + dy }; let n = 0;
    for (const a of this.leute) if (!a.einheit && this.linie(auge, a, 12)) { a.bekannt = true; a.lx = a.x; a.ly = a.y; a.markT = this.t; n++; if (a.beiSicht) { a.beiSicht(a); a.beiSicht = null; } }
    this.sag(n ? `Kamera zeigt ${n} Person${n > 1 ? 'en' : ''} hinter ${t.n}.` : `Hinter ${t.n} ist niemand zu sehen.`, p.einheit.name);
  }
  blend(p, t) {
    t.zu = t.ab = false; const dx = this.zelle(t.x + 1.5, t.y + .5) !== '#' && this.zelle(t.x - .5, t.y + .5) !== '#', z = { x: t.x + .5 + (dx ? Math.sign(t.x + .5 - p.x) * 2.5 : 0), y: t.y + .5 + (dx ? 0 : Math.sign(t.y + .5 - p.y) * 2.5) };
    this.zeichen.push({ art: 'blend', x: z.x, y: z.y, t: this.t }); this.laerm(z);
    for (const a of this.leute) if (!a.einheit && abst(a, z) < 7 && this.linie(z, a)) { a.blind = this.t + 6; a.weg = []; }
  }
  aufgabenPatient(a) {
    const k = a.koerper, ok = () => !a.weg_ && !a.gesperrt && k.hp > 0 && a.zustand !== 'gefesselt' && (this.sicher || !this.taktisch || a.freiRd);
    this.aufgabe({ l: a.name + ' wiederbeleben', kurz: 'Wiederbeleben', rolle: ['pol', 'fw', 'rd', 'na', 'sek'], ziel: a, dauer: 8, prio: 9, einmal: false, wenn: () => ok() && k.stillstand, waehrend: () => { k.cpr = this.t; } });
    this.aufgabe({ l: a.name + ' defibrillieren', kurz: 'Defibrillieren', rolle: ['rd', 'na'], ziel: a, dauer: 4, prio: 10, einmal: false, wenn: () => ok() && k.stillstand, tun: p => { k.cpr = this.t; if (chance(p.rolle === 'na' ? .75 : .5)) { k.stillstand = false; k.rate = .12; k.hp = Math.max(k.hp, 25); this.sag('Wir haben wieder einen Puls.', p.einheit.name); } else this.sag('Kein Erfolg, wir machen weiter.', p.einheit.name); } });
    this.aufgabe({ l: a.name + ' untersuchen', kurz: 'Untersuchen', rolle: ['rd', 'na'], ziel: a, dauer: 3, prio: 8, wenn: () => ok() && !k.stillstand && !k.untersucht, tun: p => { k.untersucht = true; this.sag(`${a.name}: ${k.hp < 35 ? 'kritisch' : k.hp < 65 ? 'ernst, aber ansprechbar' : 'stabil genug für die Untersuchung'}.`, p.einheit.name); if (a.beiUntersucht) a.beiUntersucht(p); } });
    this.aufgabe({ l: a.name + ' behandeln', kurz: 'Behandeln', rolle: ['rd', 'na'], ziel: a, dauer: 6, prio: 7, wenn: () => ok() && !k.stillstand && k.untersucht && !k.behandelt, tun: p => { k.behandelt = true; const gut = p.rolle === 'na' || Spiel.kann('medizin'); k.rate *= gut ? .05 : .35; k.hp = Math.min(100, k.hp + (gut ? 14 : 6)); if (p.rolle === 'na') k.na = true; } });
    this.aufgabe({ l: a.name + ' notärztlich versorgen', kurz: 'Notärztlich versorgen', rolle: ['na'], ziel: a, still: true, dauer: 6, prio: 8, wenn: () => ok() && !k.stillstand && !k.na, tun: () => { k.na = true; k.untersucht = k.behandelt = true; k.rate = 0; k.hp = Math.min(100, k.hp + 18); } });
    this.aufgabe({ l: a.name + ' transportieren', kurz: 'In die Klinik bringen', rolle: ['rd'], ziel: a, dauer: 4, prio: 6, wenn: () => ok() && !k.stillstand && k.behandelt && !a.bleibt && this.team('rd').some(p => p.einheit.art === 'rtw' && !p.einheit.patient), tun: p => { const u = p.einheit.art === 'rtw' && !p.einheit.patient ? p.einheit : this.team('rd').find(q => q.einheit.art === 'rtw' && !q.einheit.patient).einheit; a.weg_ = true; a.zustand = 'weg'; u.patient = { name: a.name, hp: k.hp }; if (a.taeter) a.gesichert = true; this.sag(`${a.name} ist im Wagen, wir fahren in die Klinik.`, u.name); if (a.beiTransport) a.beiTransport(); Spiel.transport(this.e, u); } });
  }
  brand(x, y, n = 1) { for (let i = 0; i < n; i++) { const k = klemme(Math.floor(y) + ganz(-1, 1) * (i ? 1 : 0), 0, this.h - 1) * this.b + klemme(Math.floor(x) + ganz(-1, 1) * (i ? 1 : 0), 0, this.b - 1); if ('_,.hD='.includes(this.m.z[(k / this.b) | 0][k % this.b])) this.feuer[k] = Math.max(this.feuer[k], .4); } this.brennt = true; }

  // ---------- Ein Rechenschritt ----------
  schritt(dt) {
    if (this.fertig) return;
    this.t += dt;
    for (const u of [...this.uhren]) if (this.t >= u.t) { this.uhren.splice(this.uhren.indexOf(u), 1); u.fn(); if (this.fertig) return; }
    if (this.fragen.length) { const f = this.fragen[0]; f.rest -= dt; if (f.rest <= 0) this.antwort(f.vorsicht); }
    for (const w of this.wagen) w.x += (w.zx - w.x) * Math.min(1, dt * 2.6);
    for (const a of [...this.leute]) this.person(a, dt);
    if (this.fertig) return;
    this.sichtT -= dt; if (this.sichtT <= 0) { const w = S.drin === this.e ? .12 : .3; this.sichtT = w; this.sichtRechnen(); if (this.brennt) this.feuerRechnen(w); }
    if (this.demo) { Demo.schritt(this, dt); if (this.fertig) return; }
    this.kiT -= dt; if (this.kiT <= 0) { this.kiT = .4; for (const p of this.team()) if (p.auto && !p.auftrag && !p.loescht && p.zustand !== 'im Wagen' && !p.stellung && !p.kette && p.slot === undefined && (!p.weg.length || this.t - (p.suchT || -9) > 1.5)) { if (p.rolle === 'psch') this.schuetzeAuto(p); else this.autoWaehlen(p); } this.bedarfPruefen(); }
    if (this.pruefen) this.pruefen(dt); if (!this.fertig) this.zielePruefen(dt);
    if (this.runde.laeuft && !this.fertig) Runden.pruefen(this, dt);
  }
  bedarfPruefen() {
    if (this.t < 6) return;
    if (this.taktisch && !this.sicher && this.e.einheiten.length && !POLI.some(r => this.hat(r))) { const art = Spiel.freie('sek').length ? 'sek' : 'fustw'; this.brauche(art, `Alle Kräfte vor Ort sind ausgefallen! Wir brauchen dringend: ${ARTEN[art].n}.`); this.suche = true; this.flags.los = 1; }
    if (!this.team().length) return;
    // Ein Rettungswagen je Patient: fehlende gleich mit anfordern, nicht erst wenn der vorige weg ist
    const wagen = this.e.einheiten.filter(u => u.art === 'rtw' && !u.patient && (u.status === 3 || u.status === 4)).length;
    const kranke = this.leute.filter(a => a.koerper && a.koerper.hp > 0 && a.koerper.untersucht && !a.bleibt && !a.weg_);
    if (kranke.length > wagen && !this.e.anfragen.some(a => a.art === 'rtw')) { this.bedarf.delete('rtw'); this.brauche('rtw', `${kranke[kranke.length - 1].name} muss in die Klinik, wir brauchen noch einen Rettungswagen.`, true); }
    for (const a of this.leute) if (a.koerper && a.koerper.hp > 0 && !a.weg_ && (a.bekannt || a.verletzt) && (this.sicher || !this.taktisch)) {
      if (a.koerper.untersucht && !a.koerper.na && (a.koerper.stillstand || a.koerper.hp < 45) && !this.hat('na')) this.brauche('nef', `${a.name} ist kritisch, bitte einen Notarzt.`);
    }
    for (const a of this.offen()) if (a.prio > 0 && !a.still && !a.rolle.some(r => this.hat(r) || this.leute.some(q => q.einheit && q.rolle === r && !q.verletzt))) { const art = ROLLE[a.rolle[0]].art; this.brauche(art, `Wir brauchen hier: ${ARTEN[art].n}.`); }
  }
  person(a, dt) {
    if (a.weg_) return;
    if (a.zustand === 'im Wagen') { a.warte -= dt; if (a.warte <= 0) { a.zustand = 'steht'; const w = a.wagen; Object.assign(a, this.freieZelle(w.zx - 1 + a.versatz, 22.5, a)); if (!this.leute.some(q => q.einheit === a.einheit && q.zustand === 'im Wagen')) Runden.halt(this, `${a.einheit.name} ist da.`); } return; }
    if (a.koerper) this.koerper(a, dt);
    if (a.verletzt || a.zustand === 'liegt' || a.zustand === 'gefesselt' && !a.folgt) { a.weg = []; return; }
    if (a.blind > this.t) return;
    const k = Math.floor(a.y) * this.b + Math.floor(a.x);
    if (a.rolle === 'ziv' && (this.rauch[k] > .7 || this.feuer[k] > .2)) { if (a.koerper) a.koerper.hp -= 1.2 * dt; else this.patient(a, 70, .3); }
    if (a.taeter) this.taeterKI(a, dt);
    if (a.folgt) { const f = a.folgt; if (f.verletzt || f.weg_ || !this.leute.includes(f)) { a.folgt = null; f.fuehrt = null; } else if (abst(a, f) > 1.3 && (a.folgT || 0) < this.t) { a.folgT = this.t + .4; this.gehe(a, f.x, f.y); } }
    if (a.einheit && !a.auto && a.plan.length && this.runde.laeuft) Runden.schritt(this, a, dt);
    if (a.auftrag) this.arbeiten(a, dt);
    if (a.loescht) this.loeschen(a, dt);
    // In Runden steht jeder allein und mittig auf seinem Feld: wer das nicht tut, rückt ein Feld weiter
    if (a.einheit && !a.auto && !a.weg.length && Runden.an(this.e) && (!this.mitte(a) || this.besetzt(a))) a.weg = [this.freieZelle(a.x, a.y, a)];
    if (a.weg.length && !(this.runde.aus && a.einheit && !a.auto && this.mitte(a) && !this.besetzt(a))) {
      let v = (a.rolle === 'ziv' ? a.v : TEMPO_ROLLE[a.rolle]) * Runden.last(a) * dt;
      if (a.einheit && this.demo) { const q = a.weg[0], w = v / dt; if (this.demo.dicht[Math.floor(q.y) * this.b + Math.floor(q.x)]) v = dt / (1 / w + Runden.GEDRAENGE); }
      while (v > 0 && a.weg.length) {
        const z = a.weg[0], d = Math.hypot(z.x - a.x, z.y - a.y), t = this.zelle(z.x, z.y) === 'D' && this.tuerBei(z.x, z.y);
        if (t && t.zu) { if (t.ab) { a.weg = []; break; } a.tuerT = (a.tuerT || 0) + dt; if (a.tuerT < .5) break; a.tuerT = 0; t.zu = false; if (a.einheit) this.laerm(z); }
        a.blick = d > .05 ? Math.atan2(z.y - a.y, z.x - a.x) : a.blick;
        if (d <= v) { a.x = z.x; a.y = z.y; a.weg.shift(); v -= d; if (this.haeltHier(a)) break; } else { a.x += (z.x - a.x) / d * v; a.y += (z.y - a.y) / d * v; v = 0; }
      }
      if (!a.weg.length && a.einheit && this.mitte(a) && this.besetzt(a)) { const z = this.freieZelle(a.x, a.y, a); if (abst(z, a) > .5) a.weg = [z]; }
      if (!a.weg.length && a.beiZiel) { const f = a.beiZiel; a.beiZiel = null; f(a); }
    }
    if (a.rolle === 'psch' && a.stellung) this.schuetze(a, dt);
  }
  koerper(a, dt) {
    const k = a.koerper; if (k.hp <= 0) return;
    const hilf = k.cpr && this.t - k.cpr < .5;
    k.hp -= (k.stillstand ? (hilf ? .12 : .95) : k.rate) * dt;
    if (k.kollege) k.hp = Math.max(k.hp, 22); // eigene Kräfte sterben im Prototyp nicht
    if (!k.stillstand && k.hp < 18 && k.rate > .02) { k.stillstand = true; a.zustand = 'liegt'; Runden.halt(this, `${a.name} hat einen Herzstillstand!`); this.sag(`${a.name} hat einen Herzstillstand!`); }
    if (k.hp <= 0) { k.hp = 0; a.zustand = 'liegt'; this.note(-.6, `${a.name} ist verstorben`); this.sag(`${a.name} ist verstorben.`); Spiel.tot(this.e); if (a.beiTod) a.beiTod(); }
  }

  // ---------- Feuer ----------
  feuerRechnen(dt) {
    const { b, h, feuer: F, rauch: R } = this; let n = 0; const neu = this.rauch2 || (this.rauch2 = new Float32Array(b * h));
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < b - 1; x++) {
      const k = y * b + x, z = this.m.z[y][x];
      if (F[k] > 0) {
        n++; F[k] = Math.min(1, F[k] + (z === '_' || z === 'h' ? .05 : .02) * dt); R[k] = Math.min(1.6, R[k] + F[k] * 2.4 * dt);
        if (F[k] > .45 && chance((this.drinnen(x, y) ? .055 : this.m.trocken ? .03 : .012) * dt * F[k] * 2)) { const [dx, dy] = wahl([[1, 0], [-1, 0], [0, 1], [0, -1]]), m = k + dy * b + dx, w = this.m.z[y + dy][x + dx]; if ((w === '_' || w === 'h' || w === ',' && F[k] > .8 || w === '.' && this.m.trocken) && !F[m]) F[m] = .12; }
      }
      const dicht = z === '#' || z === 'X' || (z === 'D' && this.tuerBei(x, y).zu); if (dicht) { neu[k] = 0; continue; }
      let s = R[k], c = 1; for (const q of [k - 1, k + 1, k - b, k + b]) { const w = this.m.z[(q / b) | 0][q % b]; if (w === '#' || w === 'X' || w === 'o' || (w === 'D' && this.tuerBei(q % b, (q / b) | 0).zu)) continue; s += R[q]; c++; }
      neu[k] = R[k] + (s / c - R[k]) * Math.min(1, dt * 4) - R[k] * dt * (this.drinnen(x, y) ? .03 : .9);
    }
    [this.rauch, this.rauch2] = [neu, R]; const war = this.brennt; this.brennt = n > 0; this.brandFlaeche = n; this.brandMax = Math.max(this.brandMax || 0, n);
    if (war && !this.brennt && this.beiAus) this.beiAus();
  }
  loeschen(a, dt) {
    if (!this.brennt) { a.loescht = false; this.anhalten(a); return; }
    if (!a.brandZiel || this.feuer[a.brandZiel.k] <= 0 || (a.brandT || 0) < this.t) { let d = 1e9; a.brandZiel = null; a.brandT = this.t + 2; for (let k = 0; k < this.feuer.length; k++) if (this.feuer[k] > 0) { const z = { x: k % this.b + .5, y: ((k / this.b) | 0) + .5, k }, q = abst(a, z); if (q < d) { d = q; a.brandZiel = z; } } }
    const z = a.brandZiel; if (!z) return;
    if (this.spritztBis(a, z) && (!a.weg.length || this.mitte(a))) {
      a.weg = []; a.blick = Math.atan2(z.y - a.y, z.x - a.x); this.spritzer.push({ x: a.x, y: a.y, zx: z.x, zy: z.y, t: this.t });
      const zx = Math.floor(z.x), zy = Math.floor(z.y); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const q = (zy + j) * this.b + zx + i; if (this.feuer[q] > 0) { this.feuer[q] -= (i || j ? .16 : .42) * dt; if (this.feuer[q] < .03) this.feuer[q] = 0; } this.rauch[q] *= 1 - .2 * dt; }
    } else if (!a.weg.length || (a.loeschT || 0) < this.t) { a.loeschT = this.t + 1.2; const w = this.wegSuchen(a, z.x, z.y).w; a.weg = w.slice(0, Math.max(1, w.length - 2)); if (!w.length) this.autoTuer(a); }
  }
  autoTuer(a) { const t = this.m.tueren.filter(t => t.zu && t.ab).sort((p, q) => abst(a, p) - abst(a, q))[0]; const g = t && this.aufgaben.find(q => q.tuer === t && q.rolle.includes('fw') && q.wenn(this)); if (g) this.zuteilen(a, g); }

  // ---------- Täter ----------
  taeter(a, o = {}) {
    Object.assign(a, { taeter: true, waffe: null, aufgegeben: false, gesichert: false, rk: 0, stress: 50, v: 2.3, ...o }); this.taktisch = this.taktisch || !!a.waffe; if (a.waffe) this.sicher = false; this.gegner = a;
    const lebt = () => !a.weg_ && a.zustand !== 'gefesselt' && a.zustand !== 'liegt', stark = p => p.rolle === 'sek';
    this.aufgabe({ l: a.name + ' ansprechen', kurz: 'Ansprechen, zum Aufgeben bewegen', rolle: ['pol', 'sek'], ziel: a, r: 7, dauer: 2.5, prio: a.waffe ? 7 : 6, einmal: false, wenn: () => lebt() && !a.aufgegeben && (a.versuche || 0) < 3 && !(a.blind > this.t), tun: p => {
      a.versuche = (a.versuche || 0) + 1; const n = this.team().filter(q => POLI.includes(q.rolle) && abst(q, a) < 12 && this.linie(q, a)).length;
      if (chance(this.wReden(a, n))) { a.aufgegeben = true; a.weg = []; Runden.halt(this, `${a.name} gibt auf.`); this.sag(`${a.name} gibt auf und hebt die Hände.`, p.einheit.name); this.note(.08, 'Täter durch Ansprache zum Aufgeben gebracht'); } else { a.stress = Math.min(100, a.stress + 9); this.sag(wahl(['Er reagiert nicht.', 'Er schreit uns an, wir sollen verschwinden.', 'Er zögert, gibt aber nicht auf.']), p.einheit.name); }
    } });
    this.aufgabe({ l: a.name + ' überwältigen', kurz: 'Überwältigen', rolle: ['pol', 'sek'], ziel: a, r: 1.5, dauer: 1, prio: 4, einmal: false, mehrere: true, wenn: () => lebt() && !a.aufgegeben, tun: p => {
      const n = this.team().filter(q => abst(q, a) < 3).length;
      if (chance(this.wGriff(a, p, n))) { a.aufgegeben = true; a.weg = []; Runden.halt(this, `${a.name} ist überwältigt.`); this.sag(`${a.name} ist überwältigt.`, p.einheit.name); } else if (a.waffe && chance((stark(p) ? .12 : .45) * P.gefahr)) this.verletzen(p, a); else this.sag('Er reißt sich los!', p.einheit.name);
    } });
    this.aufgabe({ l: a.name + ' festnehmen', kurz: 'Festnehmen', rolle: ['pol', 'sek'], ziel: a, dauer: 2, prio: 9, einmal: false, wenn: () => lebt() && a.aufgegeben, tun: p => this.gefasst(a, p) });
    return a;
  }
  // Aussichten, auch für die Anzeige beim Planen
  wReden(a, n) { if (a.lager) n = Math.min(n, 2); return klemme(.22 + P.glueck + n * .13 + (Spiel.kann('deesk') ? .2 : 0) - a.stress / 400 - (a.geisel ? .12 : 0) - (a.waffe === 'pistole' ? .1 : 0) + (a.mild || 0), .03, 1); }
  wGriff(a, p, n) { return a.blind > this.t ? 1 : klemme((p.rolle === 'sek' ? .82 : p.rolle === 'bepo' ? .6 : p.rolle === 'hf' ? .62 : .4) + P.glueck + (n - 1) * .18 - (a.waffe ? .1 : 0), .03, 1); }
  gefasst(a, p) { a.zustand = 'gefesselt'; a.gesichert = true; a.geisel = null; this.sag(`${a.name} ist festgenommen.`, p.einheit.name); if (a.beiGefasst) a.beiGefasst(p); this.lagePruefen(); }
  lagePruefen() { if (this.taktisch && !this.sicher && !this.leute.some(q => q.taeter && q.waffe && !q.gesichert)) { this.sicher = true; this.sag('Lage ist sicher, Rettungsdienst kann rein.'); } }
  verletzen(p, a) {
    Runden.halt(this, `${p.name} ist verletzt!`); p.plan = []; p.kette = false; if (p.fuehrt) { p.fuehrt.folgt = null; p.fuehrt = null; } p.verletzt = true; p.auftrag = null; p.weg = []; p.einheit.verletzte = (p.einheit.verletzte || 0) + 1; this.note(-.2, `${p.name} wurde verletzt`); this.sag(`Kollege verletzt! ${p.name} braucht Hilfe!`, p.einheit.name);
    p.koerper = { hp: 60, rate: .06, kollege: true }; p.bekannt = true; p.freiRd = false; this.aufgabenPatient(p); this.brauche('rtw', 'Wir brauchen einen Rettungswagen für unseren Kollegen.');
  }
  taeterKI(a, dt) {
    if (a.aufgegeben || a.gesichert) return;
    const g = this.team().filter(q => q.zustand !== 'im Wagen' && abst(q, a) < 15 && this.linie(a, q)); a.sieht = g.length;
    if (a.flieht && !a.flucht && (g.some(q => abst(q, a) < 9) || a.alarm)) { a.flucht = true; Runden.halt(this, `${a.name} flieht!`); this.sag(`${a.name} versucht zu fliehen!`); const z = a.flieht; const t = this.m.tueren.filter(t => t.ab && t.fluchtweg); t.forEach(t => { t.ab = false; }); a.v = 2.4; this.gehe(a, z.x, z.y); a.beiZiel = () => { if (!a.aufgegeben) { a.weg_ = true; a.zustand = 'weg'; if (a.beiFlucht) a.beiFlucht(); } }; }
    if (!g.length || !a.waffe) return; a.rk += dt; const n = g.sort((p, q) => abst(p, a) - abst(q, a))[0]; if (!a.flucht) a.blick = Math.atan2(n.y - a.y, n.x - a.x);
    if (a.rk < 1.1) return;
    if (a.waffe === 'messer') { const d = abst(n, a); if (d < 1.4) { a.rk = 0; if (chance((n.rolle === 'sek' ? .08 : .3) * P.gefahr)) this.verletzen(n, a); } else if (d < 3.2 && a.stress > 62 && !a.weg.length) this.gehe(a, n.x, n.y); }
    if (a.waffe === 'pistole' && (a.stress > 78 || abst(n, a) < 4)) {
      a.rk = -.8; this.zeichen.push({ art: 'schuss', x: a.x, y: a.y, zx: n.x, zy: n.y, t: this.t }); a.schiesst = true;
      if (chance((n.rolle === 'sek' ? .1 : .32) * P.gefahr)) this.verletzen(n, a); else if (g.length && chance(.5)) { const s = g.find(q => q.rolle === 'sek') || n; this.treffer(a, s, 'Notwehr'); }
    }
  }
  treffer(a, p, art) {
    Runden.halt(this, 'Schuss! Der Täter ist getroffen.');
    this.zeichen.push({ art: 'schuss', x: p.x, y: p.y, zx: a.x, zy: a.y, t: this.t }); a.aufgegeben = true; a.gesichert = true; a.geisel = null; a.waffeWar = a.waffe; a.zustand = 'liegt'; a.weg = []; this.patient(a, 45, .35);
    this.note(-.15, art === 'Notwehr' ? 'Schusswechsel mit dem Täter' : 'Täter durch Präzisionsschützen gestoppt'); this.sag(`Täter getroffen und außer Gefecht. ${art === 'Notwehr' ? 'Das war Notwehr.' : 'Schuss wie freigegeben.'}`, p.einheit.name); if (a.beiGefasst) a.beiGefasst(p); this.lagePruefen(); this.brauche('rtw', 'Rettungswagen für den Täter, bitte.');
  }

  // ---------- Präzisionsschütze ----------
  inStellung(p) { p.auftrag = null; p.weg = []; p.stellung = true; p.ruhe = 0; if (this.drinnen(p.x, p.y)) this.sag('Von hier drinnen sehe ich wenig. Draußen wäre besser.', p.einheit.name); else this.sag('Schütze in Stellung.', p.einheit.name); }
  schuetze(p, dt) {
    p.ruhe += dt; if (p.ruhe < 2) return;
    for (const a of this.leute) if (!a.einheit && a.zuSehen && abst(a, p) < 42) a.markT = this.t;
    const z = this.leute.find(a => a.taeter && a.waffe && !a.gesichert && !a.aufgegeben && a.zustand !== 'liegt' && this.imKegel(p, a) && this.linie(p, a, 42)); p.hatZiel = !!z;
    if (z && !p.gemeldet) { p.gemeldet = true; Runden.halt(this, `${p.name} hat den Täter im Visier.`); this.sag('Schütze: Ich habe den Täter im Blick.', p.einheit.name); }
    if (z && p.freigabe) { p.zielt = (p.zielt || 0) + dt; if (p.zielt > 1.4) { p.freigabe = false; p.zielt = 0; this.treffer(z, p, 'Freigabe'); } } else p.zielt = 0;
  }
  imKegel(p, a) { let w = Math.atan2(a.y - p.y, a.x - p.x) - p.blick; while (w > Math.PI) w -= 2 * Math.PI; while (w < -Math.PI) w += 2 * Math.PI; return Math.abs(w) < .42; }
  // Platz draußen mit freier Linie zum Täter, zum Beispiel durch ein Fenster
  schussplatz(p) {
    const g = this.gegner; if (!g || !g.bekannt) return null; const t = { x: g.lx ?? g.x, y: g.ly ?? g.y }; let best = null, bd = 1e9;
    for (let y = 1; y < this.h - 1; y += 1) for (let x = 1; x < this.b - 1; x += 1) { const q = { x: x + .5, y: y + .5 }, d = abst(q, t); if (d < 4 || d > 22 || !this.frei(q.x, q.y) || this.drinnen(q.x, q.y)) continue; const w = abst(q, p); if (w < bd && this.linie(q, t, 42)) { bd = w; best = q; } }
    return best;
  }
  strahl(p, w, max = 42) { for (let d = .5; d < max; d += .25) if (this.sichtDicht(p.x + Math.cos(w) * d, p.y + Math.sin(w) * d)) return d; return max; }
  schuetzeAuto(p) { if (this.sicher || p.stellung) return; const z = this.schussplatz(p) || this.p('drueben'); if (abst(p, z) > 1.5) this.gehe(p, z.x, z.y); else { this.inStellung(p); const g = this.gegner; p.blick = g && g.bekannt ? Math.atan2(g.ly - p.y, g.lx - p.x) : -Math.PI / 2; } }
}
