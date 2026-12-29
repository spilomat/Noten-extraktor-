'use strict';
// Spielablauf: Schicht, zwei Uhren, Einheiten auf der Stadtkarte, Notrufe, Regisseur, Geld.

const ENDE = 172800, ZIEL = 480; // 48 Stunden, Zielzeit in Spielsekunden
const S = {
  phase: 'start', uhr: 0, tempo: 1, drin: null, schicht: 1, geld: 4000, ruf: 50, einheiten: [], einsaetze: [], plan: [], log: [], punkte: { pol: 0, fw: 0, rd: 0, ls: 0 }, skills: {},
  gewaehlt: null, gespraech: null, auswahl: new Set(), melder: [], typHaken: {}, selbst: {}, gefragt: {}, zuletzt: {}, stadtAus: false, flotte: null, letzterTyp: null, wetter: null, vorschau: [], kapitel: 0, geloest: 0, grossT: {}, geschafft: [], nachEskal: 9, ruhigeSchichten: 0,
};
const FLOTTE = [['fustw', 'pmitte'], ['fustw', 'pmitte'], ['fustw', 'pnord'], ['fustw', 'pborb'], ['fustw', 'psteele'], ['fustw', 'psued'], ['fustw', 'pkupf'], ['rtw', 'f1'], ['rtw', 'f2'], ['rtw', 'f4'], ['rtw', 'f5'], ['rtw', 'f31'], ['nef', 'f4'], ['nef', 'f1'], ['hlf', 'f1'], ['hlf', 'f2'], ['hlf', 'f4'], ['hlf', 'f5'], ['sek', 'psued'], ['grukw', 'psued'], ['grukw', 'psued'], ['hund', 'pmitte'], ['ent', 'psued']]; // voller Fuhrpark für einzelne Übungseinsätze
const SCHWER = ['eskal', 'gross'];

const Spiel = {
  kann: id => !!S.skills[id],
  freie: art => S.einheiten.filter(u => u.art === art && (u.status === 1 || u.status === 2)),
  offene: () => S.einsaetze.filter(e => e.phase !== 'fertig'),

  // ---------- Speichern zwischen den Schichten ----------
  stand: () => ({ schicht: S.schicht, geld: S.geld, ruf: S.ruf, flotte: S.flotte, punkte: S.punkte, skills: S.skills, typHaken: S.typHaken, echtzeit: !!S.echtzeit, selbst: S.selbst, gefragt: S.gefragt, zuletzt: S.zuletzt, kapitel: S.kapitel, geloest: S.geloest, grossT: S.grossT, geschafft: S.geschafft, ton: Ton.an }),
  sichern() { try { if (S.uebung) return; localStorage.setItem('einsatzlage-2', JSON.stringify(this.stand())); } catch (e) { /* ohne Speicher spielbar */ } },
  laden() { try { const d = JSON.parse(localStorage.getItem('einsatzlage-2')); if (!d || !Array.isArray(d.flotte)) return false; Ton.an = d.ton !== false; delete d.ton; Object.assign(S, { kapitel: 0, geloest: 0, grossT: {}, geschafft: [], uebung: false }, d); return true; } catch (e) { return false; } },
  neu(voll) { Object.assign(S, { schicht: 1, geld: 3000, ruf: 50, uebung: !!voll, kapitel: 0, geloest: 0, grossT: {}, geschafft: [], wetter: null, flotte: (voll ? FLOTTE : START).map(f => [...f]), punkte: { pol: 0, fw: 0, rd: 0, ls: 0 }, skills: {}, typHaken: {}, selbst: {}, gefragt: {}, zuletzt: {} }); },

  // ---------- Schicht ----------
  schichtStart() {
    const nr = {}; let namen = mische(NACHNAMEN);
    S.einheiten = S.flotte.map(([art, w], i) => {
      const wache = WACHEN.find(x => x.id === w); nr[art] = (nr[art] || 0) + 1; const a = ARTEN[art];
      return { id: i + 1, art, org: a.org, name: (art === 'fustw' ? 'Streife ' : a.k + ' ') + nr[art], wache, x: wache.x, y: wache.y, k: wache.k, status: 2, weg: [], einsatz: null, haken: false, patient: null, platz: S.flotte.slice(0, i).filter(f => f[1] === w).length, team: a.team.map(() => { if (!namen.length) namen = mische(NACHNAMEN); return namen.pop(); }) };
    });
    Object.assign(S, { uhr: 0, tempo: 1, drin: null, einsaetze: [], log: [], gewaehlt: null, gespraech: null, melder: [], phase: 'dienst', letzterTyp: null, nachEskal: 9, verloren: 0, startGeld: S.geld }); S.auswahl.clear();
    Kampagne.plane(); this.sichern(); S.vorschau.forEach((text, i) => S.melder.push({ art: 'info', text, rest: 16 + 4 * i }));
  },
  anruf(art, fest) {
    const x = fest || Kampagne.waehle(art) || Kampagne.waehle('normal'), T = TYPEN[x.id], o = T.platz ? Netz.festerOrt(T.platz) : Netz.zufallsort();
    const e = { id: Date.now() + '' + ganz(100, 999), typ: x.id, T, v: x.v, ...o, phase: 'klingelt', t0: S.uhr, wart: P.geduld, einheiten: [], gesendet: [], fragen: [], text: wahl(T.anfang), haken: !!S.typHaken[x.id], anfragen: [], funk: [], extra: 0, verzug: 0, stich: null, begonnen: false, betreten: false, warteEcht: 0 };
    S.einsaetze.push(e); S.letzterTyp = x.id; S.zuletzt[x.id + x.v.id] = S.schicht; Ton.klingeln(); return e;
  },
  fragenMax: () => 3 + (S.skills.ruhig ? 1 : 0),
  annehmen(e) { if (S.gespraech && S.gespraech !== e) this.auflegen(S.gespraech); e.phase = 'gespraech'; S.gespraech = e; this.waehle(e); },
  waehle(e) { if (S.gewaehlt !== e) S.auswahl.clear(); S.gewaehlt = e; if (e) e.neuFunk = false; },
  fragen(e, i) { if (e.fragen.includes(i) || e.fragen.length >= this.fragenMax()) return; e.fragen.push(i); },
  auflegen(e) { if (e.phase === 'gespraech') { e.phase = 'offen'; S.punkte.ls += .5; } if (S.gespraech === e) S.gespraech = null; },
  stichwort(e, i) {
    e.stich = i; S.auswahl.clear(); const f = Netz.feld(e.k).d;
    for (const [art, n] of Object.entries(e.T.stich[i].k)) this.freie(art).sort((a, b) => f[a.k] - f[b.k]).slice(0, Math.max(0, n - e.einheiten.filter(u => u.art === art).length)).forEach(u => S.auswahl.add(u));
  },
  // Fahrzeit in Spielsekunden
  eta(u, e) { let rest = 0; if (u.weg.length) { let p = u; for (const q of u.weg) { rest += Math.hypot(q.x - p.x, q.y - p.y) / q.v; p = q; if (q.k >= 0) return (rest + Netz.feld(e.k).d[q.k]) / this.schnell(u); } } return Netz.feld(e.k).d[u.k] / this.schnell(u); },
  schnell: u => ((u.org === 'pol' && S.skills.polfahrt) || (u.org === 'rd' && S.skills.rdfahrt) ? 1.2 : 1) * P.fahrt * (S.wetter ? WETTER[S.wetter].tempo : 1),
  zuschuss: () => Math.round(S.ruf * 25 / 10) * 10, // die Stadt zahlt nach Ruf
  fix: () => 250 + 85 * S.flotte.length, // feste Kosten je Schicht
  preis: art => Math.round(ARTEN[art].preis * P.preis / 100) * 100,
  gastPreis: art => 150 + 2 * ARTEN[art].kosten,
  // Hilfe aus der Nachbarstadt: kostet extra, ist aber immer da
  gast(e, art) {
    const K = Netz.knoten, weit = mische([...Array(60)].map(() => ganz(0, K.length - 1))).map(k => ({ k, d: Netz.feld(e.k).d[k] })).filter(q => q.d > 200 && q.d < 1e6).sort((a, b) => Math.abs(a.d - 420) - Math.abs(b.d - 420))[0]; if (!weit) return null; const [x, y] = K[weit.k], a = ARTEN[art], namen = mische(NACHNAMEN);
    const u = { id: 1000 + laufNr++, gast: true, art, org: a.org, name: a.k + ' Nachbarstadt', wache: { k: weit.k, x, y, n: 'Nachbarstadt' }, x, y, k: weit.k, status: 1, weg: [], einsatz: null, haken: false, patient: null, platz: 0, team: a.team.map((_, i) => namen[i]) }; S.einheiten.push(u); e.extra += this.gastPreis(art); this.alarm(e, [u]); this.funkNeu(e, 'Leitstelle', `Hilfe aus der Nachbarstadt ist unterwegs: ${a.n}.`); return u;
  },
  fahre(u, ziel) {
    const kopf = []; for (const q of u.weg) { kopf.push(q); if (q.k >= 0) break; }
    const von = kopf.length ? kopf[kopf.length - 1].k : u.k; u.weg = [...kopf, ...(Netz.weg(von, ziel) || [])]; u.ziel = ziel; u.fährt = true;
  },
  alarm(e, liste) {
    if (e.phase === 'gespraech' && !liste.length) return;
    for (const u of liste) { if (u.status !== 1 && u.status !== 2) continue; u.status = 3; u.einsatz = e; e.einheiten.push(u); if (!e.gesendet.includes(u)) e.gesendet.push(u); e.anfragen = e.anfragen.filter(a => a.art !== u.art); this.fahre(u, e.k); }
    if (e.phase === 'gespraech') this.auflegen(e); if (e.phase === 'klingelt') e.phase = 'offen'; S.auswahl.clear(); Ton.funk();
  },
  naechste(e, art) { const f = this.freie(art).sort((a, b) => this.eta(a, e) - this.eta(b, e))[0]; if (f) { this.alarm(e, [f]); return f; } this.melde(e, `Kein freies Fahrzeug: ${ARTEN[art].n}`, 'warn'); return null; },
  zurueckrufen(u) { const e = u.einsatz; if (u.status !== 3 || !e) return; e.einheiten = e.einheiten.filter(x => x !== u); this.heim(u); },
  heim(u) { u.einsatz = null; u.status = u.gast ? 9 : 1; this.fahre(u, u.wache.k); },

  // ---------- Rückmeldungen aus der Szene ----------
  funkNeu(e, wer, text) { if (!text) return; e.funk.push({ wer, text, uhr: S.uhr }); if (e.funk.length > 60) e.funk.shift(); if (S.drin === e) Ton.funk(); else if (S.gewaehlt !== e) e.neuFunk = true; },
  frageNeu(e) { Ton.frage(); },
  anfrage(e, art, text, mehr) { if (e.phase === 'fertig' || e.anfragen.some(a => a.art === art) || (art === 'sek' && e.szene && e.szene.hat('sek')) || !mehr && e.einheiten.some(u => u.art === art && u.status === 3)) return; e.anfragen.push({ art, text, rest: 14 }); Ton.frage(); },
  melde(e, text, art = 'info') { S.melder.push({ e, text, art, rest: 7 }); if (S.melder.length > 4) S.melder.shift(); },
  tot(e) { S.ruf = klemme(S.ruf - 4, 0, 100); Ton.schlecht(); },
  transport(e, u) {
    e.szene.abzug(u); e.einheiten = e.einheiten.filter(x => x !== u); u.status = 7; u.einsatz = e;
    const f = KLINIKEN.map(k => ({ k, d: Netz.feld(k.k).d[e.k] })).sort((a, b) => a.d - b.d)[0].k; u.klinik = f; u.k = e.k; u.weg = []; this.fahre(u, f.k);
  },
  einsatzFertig(e) {
    e.phase = 'fertig'; e.anfragen = []; const eskal = SCHWER.includes(e.v.art), s = e.szene, an = (e.tAn - e.t0) / 60;
    const tempo = an <= 5.5 ? 1.2 : an <= 8 ? 1.2 - .2 * (an - 5.5) / 2.5 : Math.max(.5, 1 - (an - 8) / 16);
    if (e.falsch) s.note(-.1, 'Stichwort unterschätzt, zu wenig Kräfte zuerst');
    const q = klemme(s.qual, 0, eskal && !e.haken ? 1.25 : 1), grund = (e.v.geld || e.T.geld * (e.v.art === 'klein' ? 1.6 : 1)) * P.lohn, kosten = e.gesendet.reduce((a, u) => a + ARTEN[u.art].kosten, 0) + e.extra;
    e.erg = { q, tempo, an, grund, kosten, geld: Math.round(grund * q * tempo - kosten), noten: s.noten }; S.geld += e.erg.geld; const rd = (q - .75) * (eskal ? 8 : 3); S.ruf = klemme(S.ruf + rd, 0, 100); e.erg.ruf = rd;
    for (const o of new Set(e.gesendet.map(u => u.org))) if (q >= .75) S.punkte[o] += eskal ? 2 : 1;
    S.geloest++; if (e.v.art === 'gross' && q >= .5) S.grossT[e.typ] = (S.grossT[e.typ] || 0) + 1;
    S.log.push(e); for (const u of [...e.einheiten]) { if (u.status === 3 || u.status === 4) { u.x = u.status === 4 ? e.x : u.x; u.y = u.status === 4 ? e.y : u.y; if (u.verletzte) { u.sperre = S.uhr + 21600; u.verletzte = 0; } this.heim(u); } } e.einheiten = [];
    if (e.betreten && !e.warHaken) { S.selbst[e.typ] = (S.selbst[e.typ] || 0) + 1; if (S.selbst[e.typ] >= 2 && !S.gefragt[e.typ] && !S.typHaken[e.typ]) { S.gefragt[e.typ] = 1; S.melder.push({ art: 'angebot', typ: e.typ, text: `${e.T.n} hast du jetzt zweimal selbst geführt. Sollen die Einheiten das ab jetzt selbst entscheiden?`, rest: 60 }); } }
    q >= .7 ? Ton.gut() : Ton.schlecht(); if (S.gewaehlt === e && S.drin !== e) S.gewaehlt = null; if (S.drin !== e) this.melde(null, `${e.T.n} ${e.strasse}: erledigt, ${e.erg.geld >= 0 ? '+' : ''}${euro(e.erg.geld)}`, q >= .7 ? 'gut' : 'warn');
  },

  // ---------- Rein und raus ----------
  rein(e, selbst) { if (!e || !e.szene || e.phase === 'fertig') return; S.drin = e; e.begonnen = true; e.betreten = true; S.gewaehlt = e; if (selbst) this.haken(e, false); S.tempo = S.echtzeit && !e.haken ? P.echt : 1; Szenenbild.start(e.szene); UI.wahl.clear(); const s = e.szene; if (!e.haken && !S.echtzeit) Runden.einrasten(s); else s.runde.laeuft = false; if (Runden.an(e) && !Runden.eigene(s).length) Runden.start(s); },
  raus() { const e = S.drin; if (!e) return; S.drin = null; S.tempo = 1; UI.menueZu(); if (S.uebung && e.phase === 'fertig') { this.neu(); if (UI.merk) Object.assign(S, JSON.parse(UI.merk)); S.phase = 'start'; S.einheiten = []; S.einsaetze = []; S.gewaehlt = null; S.melder = []; return; } if (e.phase === 'fertig') S.gewaehlt = null; Stadtbild.sicht.x = e.x; Stadtbild.sicht.y = e.y; Stadtbild.sicht.z = Math.min(Stadtbild.sicht.z, .12); Stadtbild.alt = true; },
  haken(e, an) { e.haken = an; if (an) e.warHaken = true; if (e.szene) for (const a of e.szene.leute) if (a.einheit) { a.auto = an || a.einheit.haken; if (a.auto) a.plan = []; } if (!an && Runden.an(e)) Runden.einrasten(e.szene); },
  hakenEinheit(u, an) { u.haken = an; if (u.einsatz && u.einsatz.szene) for (const a of u.einsatz.szene.leute) if (a.einheit === u) { a.auto = an || u.einsatz.haken; if (a.auto) a.plan = []; } if (!an && Runden.an(u.einsatz)) Runden.einrasten(u.einsatz.szene); },

  // ---------- Uhren ----------
  ruhe() { return !S.drin && !S.einsaetze.some(e => e.phase !== 'fertig') && !S.einheiten.some(u => u.status === 7) && !S.melder.some(m => m.art === 'angebot'); },
  stadtRate() { return S.tempo * P.stadt * (S.drin ? (S.stadtAus ? 0 : .1 * Runden.tempo(S.drin)) : this.ruhe() ? 60 : 1); },
  rate(e) { if (S.drin === e) return S.tempo * Runden.tempo(e); if (e.haken || !e.begonnen) return this.stadtRate(); return S.tempo * .1 * (S.drin ? .1 : 1); },
  takt(echt) {
    if (S.phase !== 'dienst') return; const dt = Math.min(.1, echt), c = this.stadtRate() * dt; S.uhr += c * 10;
    // Notrufe: der Regisseur hält neue Anrufe zurück, wenn genug los ist
    if (!S.drin && S.plan.length && S.uhr >= S.plan[0].t) { const p = S.plan[0], off = this.offene(); if (off.length >= klemme(Math.ceil(S.flotte.length / 2), 2, 5) || (SCHWER.includes(p.art) && off.some(e => SCHWER.includes(e.v.art))) || off.some(e => e.phase === 'klingelt')) p.t = S.uhr + 200; else { S.plan.shift(); this.anruf(p.art, p.x); } }
    for (const e of [...S.einsaetze]) {
      if (e.phase === 'fertig') continue; const r = this.rate(e) * dt;
      if (e.phase === 'klingelt') { e.wart -= r; if (e.wart <= 0) { e.phase = 'fertig'; e.erg = null; S.verloren++; S.ruf = klemme(S.ruf - 5, 0, 100); this.melde(null, 'Anrufer hat aufgelegt. Niemand ist rangegangen.', 'warn'); } continue; }
      if (e.szene) { for (let rest = r; rest > 0 && e.phase !== 'fertig' && !Runden.steht(e); rest -= .1) e.szene.schritt(Math.min(.1, rest)); if (e.phase === 'fertig') continue; }
      if (e.szene && !e.haken && !e.betreten && !S.drin) { e.warteEcht += dt * Math.min(1, S.tempo); if (e.warteEcht > 25) { this.haken(e, true); this.melde(e, `${e.T.n}: Die Einheiten fangen ohne dich an.`); } }
      for (const a of [...e.anfragen]) if (e.haken && S.drin !== e) { a.rest -= r; if (a.rest <= 0) { a.rest = 6; if (this.freie(a.art).length) this.naechste(e, a.art); else { a.lang = (a.lang || 0) + 1; if (a.lang >= 3 || !S.einheiten.some(u => u.art === a.art)) this.gast(e, a.art); } } }
    }
    for (const u of S.einheiten) this.fahren(u, dt, c);
    for (const m of [...S.melder]) { m.rest -= dt; if (m.rest <= 0) S.melder.splice(S.melder.indexOf(m), 1); }
    if (S.uhr >= ENDE && !this.offene().length && !S.drin) this.schichtEnde();
  },
  fahren(u, dt, c) {
    if (u.sperre && u.status === 2) { u.status = 6; } if (u.status === 6) { if (S.uhr > u.sperre) { u.sperre = 0; u.status = 2; } return; }
    if (u.status === 8) { u.pause -= c * 10; if (u.pause <= 0) { u.patient = null; this.heim(u); } return; }
    if (!u.weg.length) { if (u.fährt) this.angekommen(u); return; }
    let r = (u.status === 3 && u.einsatz ? this.rate(u.einsatz) * dt : c) * 10 * this.schnell(u) * (u.status === 1 ? .8 : 1);
    while (r > 0 && u.weg.length) { const z = u.weg[0], d = Math.hypot(z.x - u.x, z.y - u.y), t = d / z.v; if (t <= r) { r -= t; u.x = z.x; u.y = z.y; if (z.k >= 0) u.k = z.k; u.weg.shift(); } else { u.x += (z.x - u.x) * r / t; u.y += (z.y - u.y) * r / t; r = 0; } }
    if (!u.weg.length) this.angekommen(u);
  },
  angekommen(u) {
    u.fährt = false;
    if (u.gast && u.status === 9) { S.einheiten = S.einheiten.filter(q => q !== u); return; }
    if (u.status === 1) { u.status = 2; return; }
    if (u.status === 7) { u.status = 8; u.pause = 600; return; }
    if (u.status !== 3) return; const e = u.einsatz; if (!e || e.phase === 'fertig') { this.heim(u); return; }
    u.status = 4; u.k = e.k;
    if (!e.szene) {
      e.tAn = S.uhr; e.verzug = klemme((e.tAn - e.t0 - ZIEL / (S.wetter ? WETTER[S.wetter].tempo : 1)) / ZIEL, 0, 1.4); e.falsch = e.v.art === 'eskal' && e.gesendet.length < 2 || e.v.art === 'gross' && Object.keys(e.v.b || {}).filter(a => e.gesendet.some(q => q.art === a)).length < Math.min(2, Object.keys(e.v.b || {}).length); e.phase = 'vorort';
      const s = e.szene = new Szene(e, e.v.ort || e.T.ort, chance(.5)); s.m.schnee = S.wetter === 'schnee' || e.T.wetter === 'schnee'; s.standardAufgaben(); e.v.start(s); s.gesehenAussen(); if (!e.haken) { e.begonnen = true; Ton.frage(); }
    }
    e.szene.ankunft(u); this.funkNeu(e, u.name, 'Sind vor Ort.');
  },

  // ---------- Schichtende ----------
  schichtEnde() { S.geld += this.zuschuss() - this.fix(); S.phase = 'auswertung'; S.ruhigeSchichten = S.log.some(e => e.v.art === 'eskal') ? 0 : S.ruhigeSchichten + 1; for (const k in S.punkte) S.punkte[k] = Math.floor(S.punkte[k]); Kampagne.pruefen(); UI.neu(); },
  kaufen(art) { const a = ARTEN[art]; if (S.geld < this.preis(art)) return; const w = { pol: ['pkett', 'pkupf', 'pborb', 'pnord', 'psteele', 'pmitte'], rd: ['f8', 'f3', 'f31', 'f1', 'f2'], fw: ['f3', 'f8', 'f31', 'f1'] }[a.org]; const zahlen = w.map(i => S.flotte.filter(f => f[0] === art && f[1] === i).length); S.geld -= this.preis(art); S.flotte.push([art, ['sek', 'grukw', 'ent'].includes(art) ? 'psued' : w[zahlen.indexOf(Math.min(...zahlen))]]); Ton.gut(); Kampagne.pruefen(); this.sichern(); },
  lernen(id) { const k = SKILLS.find(s => s.id === id); if (S.skills[id] || S.punkte[k.org] < k.p) return; S.punkte[k.org] -= k.p; S.skills[id] = 1; Ton.gut(); this.sichern(); },
  weiter() { S.schicht++; S.geschafft = []; this.schichtStart(); },
};
Szene.prototype.gesehenAussen = function () { const B = this.b * 2; for (let y = 0; y < this.h; y++) for (let x = 0; x < this.b; x++) if (!this.m.raeume.some(r => r.n !== 'Parkplatz' && x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h)) for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) this.gesehen[(y * 2 + j) * B + x * 2 + i] = 1; };
