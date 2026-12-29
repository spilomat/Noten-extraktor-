'use strict';
// Rundenmodus am Einsatzort: Zeit steht, jede Kraft bekommt eine Folge von Schritten, dann laufen alle Pläne gleichzeitig.
// Gelaufen wird auf Feldern von 1 x 1 m, eine Kraft je Feld, bei Gefahr nur so weit, wie sie in der Runde kommt.
// Schritte: geh {x,y} | tu {a} | versorg {ziel} | warte | stellung {blick} | loesch | kette {blick}

const Runden = {
  GEDRAENGE: .3, // so viele Sekunden mehr kostet ein Feld voller Menschen
  an: e => !!e && !S.echtzeit && S.drin === e && !!e.szene && !e.haken && e.phase !== 'fertig' && (!e.szene.team().length || e.szene.team().some(p => !p.auto)),
  steht(e) { return this.an(e) && !e.szene.runde.laeuft; },
  tempo(e) { const r = e.szene.runde; return !this.an(e) ? 1 : !r.laeuft ? 0 : r.modus === 'warten' && !r.gefahr ? 5 : 1; },
  eigene: s => s.team().filter(p => !p.auto && p.zustand !== 'im Wagen'),
  tutWas: p => !!(p.plan.length && !p.hakt || p.auftrag || p.weg.length || p.loescht || p.traegt || p.freigabe && p.stellung),
  bereit: p => !(p.plan.length || p.auftrag || p.loescht || p.traegt || p.stellung || p.kette),
  bewaffnet: s => s.leute.some(a => a.taeter && a.waffe && a.bekannt && !a.gesichert && !a.weg_),
  gefahr(s) { return this.bewaffnet(s) || s.taktisch && !s.sicher || s.suche && !s.leute.some(a => a.taeter && a.gesichert) || s.brennt || s.leute.some(a => a.taeter && a.flucht && !a.gesichert && !a.weg_) || !!s.flags.rennt || !!s.flags.heiss; },
  laenge(s) { return this.bewaffnet(s) ? P.rundeT : P.runde; },
  last: p => p.traegt || p.fuehrt ? .6 : 1, // wer jemanden trägt oder führt, ist langsamer
  v: p => TEMPO_ROLLE[p.rolle] * Runden.last(p),

  // ---------- Ablauf ----------
  start(s) {
    const r = s.runde; if (r.laeuft || s.fragen.length || s.fertig) return; if (!S.tempo) S.tempo = 1;
    const l = this.eigene(s); for (const p of l) { p.hakt = false; p.haktT = 0; p.war = this.tutWas(p); }
    r.gefahr = this.gefahr(s) && s.leute.some(a => a.taeter && a.zuSehen && !a.gesichert);
    r.modus = !l.some(p => p.war) ? 'warten' : this.gefahr(s) ? 'runde' : 'ruhig'; r.bis = r.modus === 'runde' ? this.laenge(s) : r.modus === 'ruhig' ? 25 : r.gefahr ? this.laenge(s) : 60;
    r.nr++; r.t = 0; r.frei = 0; r.grund = ''; r.stopp = null; r.aus = null; r.laeuft = true; r.kennt = new Set(s.offen().map(a => a.id));
  },
  halt(s, grund) { const r = s.runde; if (r.laeuft && !r.stopp) r.stopp = grund; },
  // Wer gerade zwischen zwei Feldern ist, läuft noch bis zur nächsten Feldmitte
  ende(s, grund) { const r = s.runde; r.aus = grund; r.ausT = 0; this.auslaufen(s, 0); },
  auslaufen(s, dt) { const r = s.runde; r.ausT += dt; if (r.ausT < 1.2 && this.eigene(s).some(p => !p.verletzt && (!s.mitte(p) || s.besetzt(p)))) return; this.einrasten(s); r.laeuft = false; r.grund = r.aus; r.aus = r.stopp = null; },
  // Nach Echtzeit oder Haken: alle auf die Feldmitte stellen
  einrasten(s) { s.runde.laeuft = false; for (const p of this.eigene(s)) if (!p.verletzt && (!s.mitte(p) || s.besetzt(p))) { Object.assign(p, s.freieZelle(p.x, p.y, p)); if (!p.auftrag) p.weg = []; } },
  pruefen(s, dt) {
    const r = s.runde; r.t += dt; if (r.aus) { this.auslaufen(s, dt); return; } if (r.stopp) { this.ende(s, r.stopp); return; }
    if (r.t >= r.bis) { this.ende(s, r.modus === 'warten' && !r.gefahr ? 'Es ist nichts passiert.' : 'Runde vorbei.'); return; }
    const l = this.eigene(s), neu = s.offen().find(a => a.prio > 0 && !r.kennt.has(a.id));
    if (r.modus === 'warten') { if (neu) this.ende(s, `Neu: ${neu.l}.`); return; }
    const hakt = l.find(p => p.hakt); if (hakt && !l.some(p => p !== hakt && this.tutWas(p))) { this.ende(s, `${hakt.name} kommt nicht weiter, der Weg ist versperrt.`); return; }
    const fertig = l.find(p => p.war && !this.tutWas(p) && !p.kette); if (r.modus === 'ruhig' && !fertig && !l.some(p => this.tutWas(p))) { this.ende(s, 'Die Kette steht.'); return; }
    if (r.modus === 'runde') { if (r.t > .3 && !l.some(p => this.tutWas(p))) { r.frei += dt; if (r.frei > .6) this.ende(s, 'Alle Aufträge erledigt.'); } else r.frei = 0; return; }
    // Ruhige Lage: anhalten, sobald jemand frei ist und es für ihn etwas zu tun gibt
    if (fertig) { r.frei += dt; const vergeben = new Set(s.leute.filter(q => q.auftrag).map(q => q.auftrag.a)); if (s.offen(fertig.rolle).some(a => a.prio > 0 && !vergeben.has(a) && !l.some(q => q.plan.some(c => c.a === a))) || r.frei > .8) this.ende(s, `${fertig.name} ist fertig.`); }
  },

  // ---------- Schritte ausführen ----------
  schritt(s, p, dt) {
    const c = p.plan[0]; if (!c || s.runde.aus) return; const weiter = () => { p.plan.shift(); p.hakt = false; p.haktT = 0; };
    if (!c.los && !c.hin && c.art !== 'warte') { p.kette = false; p.stellung = false; p.freigabe = false; p.loescht = false; p.auftrag = null; s.anhalten(p); }
    if (c.art === 'geh') {
      if (c.los && !p.weg.length && Math.hypot(p.x - c.x, p.y - c.y) < .75) { weiter(); return; }
      if (!c.los || !p.weg.length && s.t > (p.nachT || 0)) {
        const erst = !c.los; c.los = true; p.nachT = s.t + .4; const ok = erst && this.folgt(s, p, c) || s.gehe(p, c.x, c.y); if (!ok && !p.weg.length) { p.haktT = (p.haktT || 0) + .4; if (p.haktT > 1.6) p.hakt = true; } else { p.haktT = 0; p.hakt = false; }
      }
    } else if (c.art === 'tu') {
      if (p.auftrag) return; const a = c.a, z = a.ziel;
      if (c.los && !(a.kurz === 'Überwältigen' && a.wenn(s))) {
        const f = z.taeter && z.aufgegeben && !z.gesichert && s.aufgaben.find(q => q.ziel === z && q.kurz === 'Festnehmen');
        if (f && a !== f && f.wenn(s) && !s.leute.some(q => q !== p && q.auftrag && q.auftrag.a === f)) { p.plan[0] = { art: 'tu', a: f, x: z.x, y: z.y, weg: [] }; return; }
        weiter(); return;
      }
      if (a.fertig) { weiter(); return; }
      // Erst auf das geplante Feld, solange das Ziel noch dort ist, wo es beim Planen war
      if (!c.hin) { c.hin = 1; if (c.weg.length && c.zx !== undefined && Math.hypot(s.ortVon(a).x - c.zx, s.ortVon(a).y - c.zy) < .8 && this.folgt(s, p, c)) return; }
      if (c.hin === 1) { if (p.weg.length && !s.inReich(p, a, s.ortVon(a)) || p.weg.length && c.zx !== undefined && Math.hypot(s.ortVon(a).x - c.zx, s.ortVon(a).y - c.zy) < .8) return; c.hin = 2; }
      if (!a.wenn(s)) { c.wart = (c.wart || 0) + dt; if (c.wart > 2) weiter(); return; }
      c.los = true; s.zuteilen(p, a);
    } else if (c.art === 'versorg') {
      if (p.auftrag) return; c.los = true; const z = c.ziel, andere = new Set(s.leute.filter(q => q !== p && q.auftrag).map(q => q.auftrag.a)), l = s.offen(p.rolle).filter(a => a.ziel === z && a.prio > 0 && !andere.has(a)).sort((a, b) => b.prio - a.prio)[0];
      if (l) { c.leer = 0; s.zuteilen(p, l); } else { c.leer = (c.leer || 0) + dt; if (z.weg_ || c.leer > 1.5) weiter(); }
    } else if (c.art === 'warte') {
      p.weg = []; const alle = this.eigene(s).filter(q => q.plan.some(k => k.art === 'warte') && !q.hakt); if (alle.every(q => q.plan[0].art === 'warte')) for (const q of alle) { q.plan.shift(); q.zeichenT = s.t; }
    } else if (c.art === 'stellung') { s.inStellung(p); if (c.blick !== undefined) p.blick = c.blick; weiter(); }
    else if (c.art === 'loesch') { p.loescht = true; weiter(); }
    else if (c.art === 'kette') { p.kette = true; p.blick = c.blick; weiter(); }
  },

  // ---------- Planen ----------
  // Türen, die jemand laut Plan öffnet, zählen für die Wegsuche schon als offen
  geplantOffen(s) { const t = new Set(); for (const p of s.team()) { for (const c of p.plan) if (c.a && c.a.tuer && c.a.kurz !== 'Kamera unter der Tür') t.add(c.a.tuer); if (p.auftrag && p.auftrag.a.tuer && p.auftrag.a.kurz !== 'Kamera unter der Tür') t.add(p.auftrag.a.tuer); } return t; },
  // Alle erreichbaren Felder mit Laufzeit in Sekunden
  feld(s, p, von) {
    const auf = this.geplantOffen(s), schl = [p.id, von.x, von.y, s.t, s.wagen.length, [...auf].map(t => t.id), s.m.tueren.map(t => (t.zu ? 1 : 0) + (t.ab ? 2 : 0)).join('')].join('|'); if (p.feldS === schl) return p.feld;
    const zu = [...auf].filter(t => t.ab); zu.forEach(t => { t.ab = false; });
    const b = s.b, h = s.h, v = this.v(p), T = new Float64Array(b * h).fill(Infinity), her = new Int32Array(b * h).fill(-1), start = klemme(Math.floor(von.y), 0, h - 1) * b + klemme(Math.floor(von.x), 0, b - 1), eimer = [[start]]; T[start] = 0;
    for (let e = 0; e < eimer.length; e++) for (const k of eimer[e] || []) {
      if (Math.floor(T[k] * 20) !== e) continue; const x = k % b, y = (k / b) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= b || ny >= h || !s.frei(nx, ny)) continue;
        if (dx && dy && (!s.frei(nx, y) || !s.frei(x, ny) || s.zelle(nx, ny) === 'D' || s.zelle(x, y) === 'D')) continue;
        const n = ny * b + nx, t = T[k] + (dx && dy ? 1.414 : 1) / v + (s.zelle(nx, ny) === 'D' && s.tuerBei(nx, ny).zu ? .6 : 0) + (s.feuer[n] > .15 ? 8 : 0) + (s.demo && s.demo.dicht[n] ? (dx && dy ? 1.414 : 1) * this.GEDRAENGE : 0);
        if (t < T[n] - 1e-4) { T[n] = t; her[n] = k; const q = Math.max(e, Math.floor(t * 20)); (eimer[q] || (eimer[q] = [])).push(n); }
      }
    }
    zu.forEach(t => { t.ab = true; }); p.feldS = schl; return p.feld = { T, her, start, b };
  },
  pfad(F, k) { const w = []; for (; k !== F.start && k >= 0; k = F.her[k]) w.push({ x: k % F.b + .5, y: ((k / F.b) | 0) + .5 }); return w.reverse(); },
  // Der geplante Weg gilt, solange er noch frei ist
  folgt(s, p, c) { if (!c.weg || !c.weg.length || Math.max(Math.abs(c.weg[0].x - p.x), Math.abs(c.weg[0].y - p.y)) > 1.1 || !c.weg.every(q => s.frei(q.x, q.y))) return false; p.weg = c.weg.map(q => ({ ...q })); return true; },
  // Felder, auf denen am Ende schon jemand steht
  belegt(s, p) { const v = new Set(); for (const q of s.leute) { if (q === p || p instanceof Set && p.has(q) || q.weg_ || q.zustand === 'im Wagen' || !q.einheit && !q.bekannt) continue; const o = q.einheit && !q.auto ? this.endOrt(q) : !q.einheit && !q.zuSehen && q.lx !== undefined ? { x: q.lx, y: q.ly } : q; v.add(Math.floor(o.y) * s.b + Math.floor(o.x)); if (q.einheit && s.runde.laeuft) { const z = q.weg[q.weg.length - 1] || q; v.add(Math.floor(z.y) * s.b + Math.floor(z.x)); } } return v; },
  // Restzeit der laufenden Runde nach allen geplanten Schritten. Nach einem Zeichen beginnt eine volle Reichweite.
  rest(s, p) {
    let t = this.laenge(s); const v = this.v(p), lang = (von, w) => { let d = 0; for (const q of w) { d += Math.hypot(q.x - von.x, q.y - von.y); von = q; } return d / v; }; let o = p;
    for (const c of p.plan) { if (c.art === 'warte') { t = this.laenge(s); continue; } if (c.art === 'versorg' || c.art === 'loesch') return 0; t -= c.los || c.hin ? lang(p, p.weg) : lang(o, c.weg || []); if (c.a) t -= c.los && p.auftrag ? p.auftrag.rest : c.a.dauer; if (c.x !== undefined) o = c; }
    return Math.max(0, t);
  },
  reichweite(s, p) { return this.gefahr(s) ? this.rest(s, p) : Infinity; },
  endOrt(p) { for (let i = p.plan.length - 1; i >= 0; i--) if (p.plan[i].x !== undefined) return { x: p.plan[i].x, y: p.plan[i].y }; return { x: p.x, y: p.y }; },
  // Gründe: null = geht, sonst warum nicht
  pruefeFeld(s, p, x, y) {
    if (x < 0 || y < 0 || x >= s.b || y >= s.h) return 'weg'; const F = this.feld(s, p, this.endOrt(p)), k = Math.floor(y) * s.b + Math.floor(x); if (!isFinite(F.T[k])) return 'weg'; if (this.belegt(s, p).has(k)) return 'voll'; return F.T[k] > this.reichweite(s, p) + .01 ? 'weit' : null;
  },
  // lang: auch über mehrere Runden
  gehen(s, p, x, y, lang) {
    const nein = this.pruefeFeld(s, p, x, y); if (nein && !(lang && nein === 'weit')) return false; const F = this.feld(s, p, this.endOrt(p)), w = this.pfad(F, Math.floor(y) * s.b + Math.floor(x)); if (!w.length) return true;
    const z = w[w.length - 1]; p.plan.push({ art: 'geh', x: z.x, y: z.y, weg: w }); return true;
  },
  tun(s, p, a) { if (a.kette) { const w = this.gruppe(s, p).filter(q => !q.auftrag && !q.plan.length); return w.length > 0 && this.kette(s, w, a.ziel.x, a.ziel.y, false, Math.max(1, Math.min(3, Math.floor(18 / w.length)))); } const c = this.zuZiel(s, p, s.ortVon(a), a.r); if (!c) return false; p.plan.push({ art: 'tu', a, ...c }); return true; },
  versorgen(s, p, z) { const c = this.zuZiel(s, p, z, 1.5); if (!c) return false; p.plan.push({ art: 'versorg', ziel: z, ...c }); return true; },
  zuZiel(s, p, ziel, reich) { const z = ziel.rolle && !ziel.einheit && !ziel.zuSehen && ziel.lx !== undefined ? { x: ziel.lx, y: ziel.ly } : { x: ziel.x, y: ziel.y }, c = this.platz(s, p, z, reich, this.endOrt(p)); return c && { ...c, zx: z.x, zy: z.y }; },
  // Nächstes freies Feld, von dem aus das Ziel in Reichweite ist
  platz(s, p, z, reich, von) {
    const F = this.feld(s, p, von), voll = this.belegt(s, p); let best = -1, bt = 1e9; const R = Math.ceil(reich);
    for (let y = Math.max(0, Math.floor(z.y) - R); y <= Math.min(s.h - 1, Math.floor(z.y) + R); y++) for (let x = Math.max(0, Math.floor(z.x) - R); x <= Math.min(s.b - 1, Math.floor(z.x) + R); x++) {
      const k = y * s.b + x, q = { x: x + .5, y: y + .5 }; if (F.T[k] >= bt || voll.has(k) || abst(q, z) > reich || reich > 1.6 && !s.linie(q, z)) continue; bt = F.T[k]; best = k;
    }
    if (best < 0) return null; return { x: best % s.b + .5, y: ((best / s.b) | 0) + .5, weg: this.pfad(F, best), zeit: bt };
  },
  // Wie viele Runden eine Aufgabe braucht
  runden(s, p, a) { if (!this.gefahr(s)) return 1; const c = this.zuZiel(s, p, s.ortVon(a), a.r); return c ? Math.max(1, Math.ceil((c.zeit + a.dauer - this.rest(s, p)) / this.laenge(s)) + 1) : 1; },
  // Eine Gruppe ist die Besatzung eines Gruppenwagens. Sie wird wie eine Figur geführt.
  gruppe: (s, p) => p.rolle !== 'bepo' ? [p] : Runden.eigene(s).filter(q => q.einheit === p.einheit),
  // Plätze einer Kette um einen Mittelpunkt: quer = waagerecht, weite = Abstand in Feldern
  kettenPlaetze(s, w, x, y, quer, weite) {
    const m = new Set(w), voll = this.belegt(s, m), l = [...w].sort((a, b) => quer ? a.x - b.x : a.y - b.y), n = l.length, X = Math.floor(x), Y = Math.floor(y), erg = [];
    l.forEach((p, i) => {
      const o = Math.round((i - (n - 1) / 2) * weite), F = this.feld(s, p, p); let gut = null;
      for (const [d, e] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [-1, -1], [3, 0], [-3, 0]]) { const zx = X + (quer ? o + e : d), zy = Y + (quer ? d : o + e), k = zy * s.b + zx; if (zx < 0 || zy < 0 || zx >= s.b || zy >= s.h || voll.has(k) || !isFinite(F.T[k])) continue; gut = { p, x: zx + .5, y: zy + .5, k, F }; break; }
      if (gut) { voll.add(gut.k); erg.push(gut); }
    }); return erg;
  },
  kette(s, w, x, y, quer, weite) {
    const l = this.kettenPlaetze(s, w, x, y, quer, weite); l.forEach((z, i) => { this.leeren(z.p); const weg = this.pfad(z.F, z.k), seite = (i % 2 ? 1 : -1); if (weg.length) z.p.plan.push({ art: 'geh', x: z.x, y: z.y, weg }); z.p.plan.push({ art: 'kette', blick: quer ? seite * Math.PI / 2 : seite > 0 ? 0 : Math.PI }); }); return l.length > 0;
  },
  zurueck(p) { if (p.plan.length) { const c = p.plan.pop(); if (c.art === 'kette' && p.plan.length) p.plan.pop(); if (c.los) { p.auftrag = null; p.weg = []; } } else this.leeren(p); },
  leeren(p) { p.plan = []; p.auftrag = null; p.weg = []; p.loescht = false; p.hakt = false; },
  name: c => ({ geh: 'Gehen', warte: 'Auf Zeichen warten', stellung: 'In Stellung', loesch: 'Löschen', kette: 'Kette halten', versorg: 'Versorgen' })[c.art] || c.a.kurz,
  text(p) { return p.plan.filter((c, i) => c.art !== 'geh' || i === p.plan.length - 1).map(c => this.name(c)).join(', '); },

  // Linie, Halte und der Ort am Ende der Runde, für das Bild
  vorschau(s, p) {
    const pu = [{ x: p.x, y: p.y }], marken = [], striche = []; let ges = 0; let t = this.laenge(s), geist = null; const v = this.v(p);
    const strecke = w => { for (const q of w) { const a = pu[pu.length - 1], d = Math.hypot(q.x - a.x, q.y - a.y) / v; for (let k = Math.ceil(ges + 1e-6); k <= ges + d; k++) { const f = (k - ges) / d; striche.push({ x: a.x + (q.x - a.x) * f, y: a.y + (q.y - a.y) * f, w: Math.atan2(q.y - a.y, q.x - a.x) }); } ges += d; if (!geist) { if (d > t) geist = { x: a.x + (q.x - a.x) * t / d, y: a.y + (q.y - a.y) * t / d, i: pu.length, w: Math.atan2(q.y - a.y, q.x - a.x) }; else t -= d; } pu.push({ x: q.x, y: q.y }); } };
    for (const c of p.plan) {
      strecke(c.los || c.hin ? p.weg : c.weg || []); const o = pu[pu.length - 1]; marken.push({ x: o.x, y: o.y, c });
      if (!geist) { const d = c.art === 'warte' ? 1e9 : c.art === 'versorg' ? 1e9 : c.a ? (p.auftrag && c.los ? p.auftrag.rest : c.a.dauer) : 0; if (d >= t) geist = { x: o.x, y: o.y, i: pu.length, w: null }; else t -= d; }
    }
    return { pu, marken, geist, striche };
  },
};
