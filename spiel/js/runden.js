'use strict';
// Rundenmodus am Einsatzort: Zeit steht, jede Kraft bekommt eine Folge von Schritten, dann laufen alle Pläne gleichzeitig.
// Schritte: geh {x,y} | tu {a} | versorg {ziel} | warte | stellung {blick} | loesch

const Runden = {
  an: e => !!e && !S.echtzeit && S.drin === e && !!e.szene && !e.haken && e.phase !== 'fertig' && (!e.szene.team().length || e.szene.team().some(p => !p.auto)),
  steht(e) { return this.an(e) && !e.szene.runde.laeuft; },
  tempo(e) { const r = e.szene.runde; return !this.an(e) ? 1 : !r.laeuft ? 0 : r.modus === 'warten' && !r.gefahr ? 5 : 1; },
  eigene: s => s.team().filter(p => !p.auto && p.zustand !== 'im Wagen'),
  tutWas: p => !!(p.plan.length && !p.hakt || p.auftrag || p.weg.length || p.loescht || p.traegt || p.freigabe && p.stellung),
  bereit: p => !(p.plan.length || p.auftrag || p.loescht || p.traegt || p.stellung),
  bewaffnet: s => s.leute.some(a => a.taeter && a.waffe && a.bekannt && !a.gesichert && !a.weg_),
  gefahr(s) { return this.bewaffnet(s) || s.taktisch && !s.sicher || s.suche && !s.leute.some(a => a.taeter && a.gesichert) || s.brennt || s.leute.some(a => a.taeter && a.flucht && !a.gesichert && !a.weg_) || !!s.flags.rennt; },
  laenge(s) { return this.bewaffnet(s) ? 3 : 5; },

  // ---------- Ablauf ----------
  start(s) {
    const r = s.runde; if (r.laeuft || s.fragen.length || s.fertig) return; if (!S.tempo) S.tempo = 1;
    const l = this.eigene(s); for (const p of l) { p.hakt = false; p.haktT = 0; p.war = this.tutWas(p); }
    r.gefahr = this.gefahr(s) && s.leute.some(a => a.taeter && a.zuSehen && !a.gesichert);
    r.modus = !l.some(p => p.war) ? 'warten' : this.gefahr(s) ? 'runde' : 'ruhig'; r.bis = r.modus === 'runde' ? this.laenge(s) : r.modus === 'ruhig' ? 25 : r.gefahr ? this.laenge(s) : 60;
    r.nr++; r.t = 0; r.frei = 0; r.grund = ''; r.stopp = null; r.laeuft = true; r.kennt = new Set(s.offen().map(a => a.id));
  },
  halt(s, grund) { const r = s.runde; if (r.laeuft && !r.stopp) r.stopp = grund; },
  ende(s, grund) { const r = s.runde; r.laeuft = false; r.grund = grund; r.stopp = null; },
  pruefen(s, dt) {
    const r = s.runde; r.t += dt; if (r.stopp) { this.ende(s, r.stopp); return; }
    if (r.t >= r.bis) { this.ende(s, r.modus === 'warten' && !r.gefahr ? 'Es ist nichts passiert.' : 'Runde vorbei.'); return; }
    const l = this.eigene(s), neu = s.offen().find(a => a.prio > 0 && !r.kennt.has(a.id));
    if (r.modus === 'warten') { if (neu) this.ende(s, `Neu: ${neu.l}.`); return; }
    const hakt = l.find(p => p.hakt); if (hakt && !l.some(p => p !== hakt && this.tutWas(p))) { this.ende(s, `${hakt.name} kommt nicht weiter, der Weg ist versperrt.`); return; }
    const fertig = l.find(p => p.war && !this.tutWas(p));
    if (r.modus === 'runde') { if (r.t > .3 && !l.some(p => this.tutWas(p))) { r.frei += dt; if (r.frei > .6) this.ende(s, 'Alle Aufträge erledigt.'); } else r.frei = 0; return; }
    // Ruhige Lage: anhalten, sobald jemand frei ist und es für ihn etwas zu tun gibt
    if (fertig) { r.frei += dt; const vergeben = new Set(s.leute.filter(q => q.auftrag).map(q => q.auftrag.a)); if (s.offen(fertig.rolle).some(a => a.prio > 0 && !vergeben.has(a) && !l.some(q => q.plan.some(c => c.a === a))) || r.frei > 3) this.ende(s, `${fertig.name} ist fertig.`); }
  },

  // ---------- Schritte ausführen ----------
  schritt(s, p, dt) {
    const c = p.plan[0]; if (!c) return; const weiter = () => { p.plan.shift(); p.hakt = false; p.haktT = 0; };
    if (!c.los && c.art !== 'warte') { p.stellung = false; p.freigabe = false; p.loescht = false; p.auftrag = null; p.weg = []; }
    if (c.art === 'geh') {
      if (c.los && !p.weg.length && Math.hypot(p.x - c.x, p.y - c.y) < .75) { weiter(); return; }
      if (!c.los || !p.weg.length && s.t > (p.nachT || 0)) {
        c.los = true; p.nachT = s.t + .4; const ok = s.gehe(p, c.x, c.y); if (!ok && !p.weg.length) { p.haktT = (p.haktT || 0) + .4; if (p.haktT > 1.6) p.hakt = true; } else { p.haktT = 0; p.hakt = false; }
      }
    } else if (c.art === 'tu') {
      if (p.auftrag) return; const a = c.a, z = a.ziel;
      if (c.los && !(a.kurz === 'Überwältigen' && a.wenn(s))) {
        const f = z.taeter && z.aufgegeben && !z.gesichert && s.aufgaben.find(q => q.ziel === z && q.kurz === 'Festnehmen');
        if (f && a !== f && f.wenn(s) && !s.leute.some(q => q !== p && q.auftrag && q.auftrag.a === f)) { p.plan[0] = { art: 'tu', a: f, x: z.x, y: z.y, weg: [] }; return; }
        weiter(); return;
      }
      if (a.fertig) { weiter(); return; }
      if (!a.wenn(s)) { c.wart = (c.wart || 0) + dt; if (c.wart > 2) weiter(); return; }
      c.los = true; s.zuteilen(p, a);
    } else if (c.art === 'versorg') {
      if (p.auftrag) return; c.los = true; const z = c.ziel, andere = new Set(s.leute.filter(q => q !== p && q.auftrag).map(q => q.auftrag.a)), l = s.offen(p.rolle).filter(a => a.ziel === z && a.prio > 0 && !andere.has(a)).sort((a, b) => b.prio - a.prio)[0];
      if (l) { c.leer = 0; s.zuteilen(p, l); } else { c.leer = (c.leer || 0) + dt; if (z.weg_ || c.leer > 1.5) weiter(); }
    } else if (c.art === 'warte') {
      p.weg = []; const alle = this.eigene(s).filter(q => q.plan.some(k => k.art === 'warte') && !q.hakt); if (alle.every(q => q.plan[0].art === 'warte')) for (const q of alle) { q.plan.shift(); q.zeichenT = s.t; }
    } else if (c.art === 'stellung') { s.inStellung(p); if (c.blick !== undefined) p.blick = c.blick; weiter(); }
    else if (c.art === 'loesch') { p.loescht = true; weiter(); }
  },

  // ---------- Planen ----------
  // Türen, die jemand laut Plan öffnet, zählen für die Wegsuche schon als offen
  geplantOffen(s) { const t = new Set(); for (const p of s.team()) { for (const c of p.plan) if (c.a && c.a.tuer && c.a.kurz !== 'Kamera unter der Tür') t.add(c.a.tuer); if (p.auftrag && p.auftrag.a.tuer && p.auftrag.a.kurz !== 'Kamera unter der Tür') t.add(p.auftrag.a.tuer); } return t; },
  weg(s, p, von, x, y) { const zu = [...this.geplantOffen(s)].filter(t => t.ab); zu.forEach(t => { t.ab = false; }); const r = s.wegSuchen({ x: von.x, y: von.y, rolle: p.rolle }, x, y); zu.forEach(t => { t.ab = true; }); return r; },
  endOrt(p) { for (let i = p.plan.length - 1; i >= 0; i--) if (p.plan[i].x !== undefined) return { x: p.plan[i].x, y: p.plan[i].y }; return { x: p.x, y: p.y }; },
  gehen(s, p, x, y) {
    // Nicht aufeinander stellen: daneben ausweichen, wenn dort schon jemand steht oder hin will
    const belegt = (a, b) => this.eigene(s).some(q => { if (q === p) return false; const o = this.endOrt(q); return Math.hypot(o.x - a, o.y - b) < .7; });
    if (belegt(x, y)) for (const [i, j] of [[.9, 0], [-.9, 0], [0, .9], [0, -.9], [.9, .9], [-.9, .9]]) if (s.frei(x + i, y + j) && !belegt(x + i, y + j) && s.linie({ x, y }, { x: x + i, y: y + j })) { x += i; y += j; break; }
    const r = this.weg(s, p, this.endOrt(p), x, y); if (!r.ok || !r.w.length) return r.ok; const z = r.w[r.w.length - 1];
    p.plan.push({ art: 'geh', x: z.x, y: z.y, weg: r.w }); return true;
  },
  tun(s, p, a) {
    const c = this.zuZiel(s, p, s.ortVon(a), a.r); if (!c) return false; p.plan.push({ art: 'tu', a, ...c }); return true;
  },
  versorgen(s, p, z) { const c = this.zuZiel(s, p, z, 1.4); if (!c) return false; p.plan.push({ art: 'versorg', ziel: z, ...c }); return true; },
  zuZiel(s, p, ziel, reich) {
    const z = ziel.rolle && !ziel.einheit && !ziel.zuSehen && ziel.lx !== undefined ? { x: ziel.lx, y: ziel.ly } : ziel, von = this.endOrt(p), da = q => abst(q, z) <= reich && (reich <= 1.6 || s.linie(q, z));
    if (da(von)) return { x: von.x, y: von.y, weg: [] };
    const w = this.weg(s, p, von, z.x, z.y).w, i = w.findIndex(da); if (i >= 0) { const k = w.slice(0, i + 1); return { x: k[i].x, y: k[i].y, weg: k }; }
    const l = w[w.length - 1] || von; return abst(l, z) <= reich + .6 ? { x: l.x, y: l.y, weg: w } : null;
  },
  zurueck(p) { if (p.plan.length) { const c = p.plan.pop(); if (c.los) { p.auftrag = null; p.weg = []; } } else this.leeren(p); },
  leeren(p) { p.plan = []; p.auftrag = null; p.weg = []; p.loescht = false; p.hakt = false; },
  name: c => ({ geh: 'Gehen', warte: 'Auf Zeichen warten', stellung: 'In Stellung', loesch: 'Löschen', versorg: 'Versorgen' })[c.art] || c.a.kurz,
  text(p) { return p.plan.filter((c, i) => c.art !== 'geh' || i === p.plan.length - 1).map(c => this.name(c)).join(', '); },

  // Linie, Halte und der Ort am Ende der Runde, für das Bild
  vorschau(s, p) {
    const pu = [{ x: p.x, y: p.y }], marken = []; let t = this.laenge(s), geist = null; const v = TEMPO_ROLLE[p.rolle] * (p.traegt ? .6 : 1);
    const strecke = w => { for (const q of w) { const a = pu[pu.length - 1], d = Math.hypot(q.x - a.x, q.y - a.y) / v; if (!geist) { if (d > t) geist = { x: a.x + (q.x - a.x) * t / d, y: a.y + (q.y - a.y) * t / d, i: pu.length, w: Math.atan2(q.y - a.y, q.x - a.x) }; else t -= d; } pu.push({ x: q.x, y: q.y }); } };
    for (const c of p.plan) {
      strecke(c.los && p.weg.length ? p.weg : c.los ? [] : c.weg || []); const o = pu[pu.length - 1]; marken.push({ x: o.x, y: o.y, c });
      if (!geist) { const d = c.art === 'warte' ? 1e9 : c.art === 'versorg' ? 1e9 : c.a ? (p.auftrag && c.los ? p.auftrag.rest : c.a.dauer) : 0; if (d >= t) geist = { x: o.x, y: o.y, i: pu.length, w: null }; else t -= d; }
    }
    return { pu, marken, geist };
  },
};
