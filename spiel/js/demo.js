'use strict';
// Große Lage Demonstration: zwei Lager mit eigener Stimmung, dazwischen die Polizeikette.
// Die Menge läuft leicht und ohne Wegsuche mit. Alle Orte hier sind ungespiegelt gedacht, X() rechnet um.

const Demo = {
  OBEN: 4, UNTEN: 20, MITTE: 23.5,
  X: (s, x) => s.m.gespiegelt ? s.b - x : x,
  max: D => Math.max(D.A.h, D.B.h),
  stufe: h => h < 40 ? 0 : h < 65 ? 1 : h < 85 ? 2 : 3,
  STUFEN: ['friedlich', 'unruhig', 'aggressiv', 'kurz vor Krawall'],
  aktive: s => s.leute.filter(a => a.lager && a.taeter && !a.gesichert && !a.aufgegeben && !a.weg_),
  heiss(s, d, g) { const D = s.demo; for (const k of g ? [g] : ['A', 'B']) D[k].h = klemme(D[k].h + d, 3, 100); },

  // ---------- Aufbau ----------
  basis(s, o = {}) {
    const v = 10 * s.e.verzug, D = s.demo = { t: 0, dauer: o.dauer || 95, A: { n: 'Rettet den Stadtpark', h: (o.a ?? 22) + v }, B: { n: 'Ja zum Einkaufszentrum', h: (o.b ?? 27) + v }, reihen: [], trenn: 0, trennSumme: 0, gruende: [], krawall: false, kT: 0, maxH: 0, pyro: [], phase: 'laeuft', druck: 0, kontakt: 0, opfer: 0, takt: 0, stufe: 0, ruhe: { A: -99, B: -99 }, durchN: 0, durchT: 0, menge: [], dicht: new Uint8Array(s.b * s.h) };
    const stelle = (g, n, x0, x1) => { const z = []; for (let y = this.OBEN + 1; y <= 18; y++) for (let x = x0; x <= x1; x++) { const wx = this.X(s, x + .5); if (s.frei(wx, y + .5)) z.push([x + .5, y + .5]); }
      for (const [x, y] of mische(z).slice(0, n)) D.menge.push({ g, hx: x, hy: y, x: this.X(s, x), y, ph: zahl(0, 6), v: zahl(.9, 1.5), blick: 0, farbe: wahl(g === 'A' ? ['#3f7d5a', '#5d9a6b', '#8fb58a', '#47695a', '#d8d3c4'] : ['#c77b3a', '#b5622f', '#d9a35c', '#8a5536', '#d8d3c4']), haar: wahl(['#2b211b', '#5a3d25', '#8b6a3e', '#c4b8a5']), schild: chance(.22) }); };
    stelle('A', o.nA || 44, 8, 19); stelle('B', o.nB || 22, 28, 36);
    const L = s.zivil('Versammlungsleiterin', 'leitung', { bekannt: true, farbe: '#e6ef5a', stress: 10 }), G = s.zivil('Sprecher der Gegendemo', 'sprecher', { bekannt: true, farbe: '#ffb14d', stress: 20 });
    s.aufgabe({ l: 'Lager trennen: Kette bilden', kurz: 'Kette zwischen den Lagern bilden', rolle: ['bepo'], ziel: { x: this.X(s, this.MITTE), y: 12.5 }, prio: 10, einmal: false, kette: true, wenn: () => D.phase === 'laeuft' && D.trenn < .6 });
    const rede = (wer, g, ex) => {
      s.aufgabe({ l: `Mit ${g === 'A' ? 'der Versammlungsleiterin' : 'dem Sprecher der Gegendemo'} sprechen`, kurz: 'Gespräch führen', ziel: wer, dauer: 4, prio: g === 'A' ? 9 : 8, wenn: () => D.phase === 'laeuft', tun: p => { this.heiss(s, Spiel.kann('deesk') ? -14 : -9, g); D.ruhe[g] = s.t; if (ex) ex(p); } });
      s.aufgabe({ l: `${wer.name}: noch einmal vermitteln`, kurz: 'Noch einmal vermitteln', ziel: wer, dauer: 4, prio: 6, einmal: false, wenn: () => D.phase === 'laeuft' && D[g].h >= 50 && D.ruhe[g] > 0 && s.t - D.ruhe[g] > 25, tun: p => { this.heiss(s, Spiel.kann('deesk') ? -13 : -9, g); D.ruhe[g] = s.t; s.sag('Wir haben noch einmal geredet. Sie wirken auf ihre Leute ein.', p.einheit.name); } });
    };
    rede(L, 'A', p => { s.sag(o.tippA || 'Die Leiterin ist kooperativ. Ihre Ordner halten die Leute zusammen.', p.einheit.name); s.nach(7, () => { if (D.krawall || D.phase !== 'laeuft') return; s.frage('Die Leiterin will spontan noch durch die Innenstadt ziehen. Was sagst du ihr?', [
      { l: 'Erlauben, wir begleiten den Zug', fn: () => { if (s.flags.sperre) { this.heiss(s, -15, 'A'); s.note(.08, 'Demozug auf gesperrter Straße begleitet'); s.sag('Die Straße ist frei, der Zug geht einmal um den Platz. Gute Stimmung.', s.sprecher()); } else { this.heiss(s, 13); s.note(-.1, 'Demozug ohne Straßensperre erlaubt'); s.sag('Hier fahren noch Autos! Beinahe wäre jemand angefahren worden.', s.sprecher()); } } },
      { l: 'Nur ein kurzes Stück auf dem Gehweg', fn: () => { this.heiss(s, -4, 'A'); s.sag('Damit kann sie leben.', s.sprecher()); } },
      { l: 'Ablehnen, sie bleiben auf dem Platz', fn: () => { this.heiss(s, 13, 'A'); s.sag('Das kommt nicht gut an. Es gibt Pfiffe.', s.sprecher()); } }], { vorsicht: 1 }); }); });
    rede(G, 'B', p => s.sag(o.tippB || 'Er sagt, sie wollen nur gehört werden.', p.einheit.name));
    s.aufgabe({ l: 'Straße für den Verkehr sperren', kurz: 'Straße sperren', ziel: s.p('sperre'), dauer: 4, prio: 7, wenn: () => D.phase === 'laeuft', tun: p => { s.flags.sperre = true; s.zeichen.push({ art: 'huetchen', ...s.p('sperre'), t: 1e9 }); s.sag('Straße ist dicht.', p.einheit.name); } });
    s.aufgabe({ l: 'Lautsprecherdurchsage machen', kurz: 'Durchsage machen', ziel: s.p('durchsage'), dauer: 3, prio: 6, einmal: false, wenn: () => D.phase === 'laeuft' && this.max(D) >= 55 && s.t > D.durchT, tun: p => { this.heiss(s, -Math.max(4, 10 - 2 * D.durchN++)); D.durchT = s.t + 14; s.zeichen.push({ art: 'laut', ...s.p('durchsage'), t: s.t }); s.sag('Durchsage: „Bitte bleiben Sie friedlich und halten Sie Abstand.“', p.einheit.name); } });
    if (!o.ohneKollaps && chance(.5)) s.nach(zahl(45, 65), () => { if (D.phase === 'laeuft') this.umgekippt(s, 'A', 'In der Menge ist jemand zusammengebrochen.', 58, .22); });
    return D;
  },
  mitglied(s, g, wo = 'vorn') { const l = s.demo.menge.filter(m => m.g === g && s.frei(m.x, m.y) && m.x > 1 && m.x < s.b - 1).sort((a, b) => (g === 'A' ? 1 : -1) * (b.hx - a.hx)); if (!l.length) return null; const n = Math.ceil(l.length / 3); return wahl(wo === 'vorn' ? l.slice(0, n) : wo === 'hinten' ? l.slice(-n) : l); },
  umgekippt(s, g, text, hp = 62, rate = .2) {
    const D = s.demo, m = this.mitglied(s, g, 'egal'); if (!m) return null; D.menge.splice(D.menge.indexOf(m), 1); const a = s.zivil((chance(.5) ? 'Frau ' : 'Herr ') + kopf(), [m.x, m.y], { bekannt: true, farbe: m.farbe, haar: m.haar });
    s.sag(text, s.sprecher()); s.patient(a, hp, rate); s.brauche('rtw', 'Wir brauchen einen Rettungswagen auf dem Platz.'); return a;
  },
  stoerer(s, g, name, o = {}) {
    const D = s.demo, m = this.mitglied(s, g, o.wo || 'vorn'); if (!m) return null; D.menge.splice(D.menge.indexOf(m), 1);
    const a = s.zivil(name, [m.x, m.y], { bekannt: true, farbe: '#17191d', haar: '#0b0c0e', lager: g }); s.taeter(a, { stress: 60, mild: .04, wurfT: s.t + zahl(5, 9), ...(o.flieht ? { flieht: s.p('flucht') } : {}) });
    a.beiGefasst = () => { const n = s.team().filter(p => abst(p, a) < 4).length; this.heiss(s, n > 1 ? -13 : -6, g); s.note(.05, `${name} festgenommen`); };
    a.beiFlucht = () => { this.heiss(s, -4, g); s.note(-.06, `${name} entkommen`); s.sag(`${name} ist in den Seitenstraßen verschwunden.`, s.sprecher()); }; return a;
  },
  // Bei einer zugespitzten Lage: Aufruhr mit Rädelsführern
  kippt(s) {
    const D = s.demo; D.krawall = true; D.kT = 0; D.wurfT = s.t + 2; s.note(-.2, 'Die Kundgebung ist in Krawall umgeschlagen'); Runden.halt(s, 'Die Lage kippt!'); s.sag('Flaschen fliegen! Hier kippt es gerade!', s.sprecher());
    const g = D.A.h > D.B.h ? 'A' : 'B', namen = ['Rädelsführer', 'Steinewerfer'], da = this.aktive(s).length; for (let i = da; i < 2; i++) this.stoerer(s, i ? g : g === 'A' ? 'B' : 'A', namen[i]);
    if (Spiel.freie('grukw').length) s.brauche('grukw', 'Wir brauchen dringend einen weiteren Gruppenwagen.', true); if (Spiel.freie('rtw').length) s.brauche('rtw', 'Und einen Rettungswagen in Bereitschaft.');
    s.frage('Der Platz ist im Aufruhr. Wie gehen wir vor?', [
      { l: 'Versammlung auflösen, Friedliche gehen lassen', fn: () => { D.raeumen = true; this.heiss(s, -12); s.sag('Die Versammlung ist aufgelöst. Viele gehen schon.', s.sprecher()); } },
      { l: 'Nur die Störer herausholen, Kundgebung läuft weiter', fn: () => { D.gezielt = true; this.heiss(s, -5); s.sag('Verstanden, wir holen nur die Störer raus.', s.sprecher()); } },
      { l: 'Kräfte zurückhalten und abwarten', fn: () => { this.heiss(s, -9); s.note(-.1, 'Im Krawall nur abgewartet'); s.sag('Wir halten Abstand. Die Störer machen aber weiter.', s.sprecher()); } }], { vorsicht: 0, zeit: 20 });
  },
  beruhigt(s) { const D = s.demo; D.krawall = false; D.dauer = Math.min(D.dauer, D.t + 8); s.note(D.gezielt ? .15 : .1, D.gezielt ? 'Störer gezielt herausgeholt, Kundgebung gerettet' : 'Krawall beendet'); Runden.halt(s, 'Die Lage beruhigt sich.'); s.sag('Es wird wieder ruhiger.', s.sprecher()); },

  // ---------- Ein Rechenschritt ----------
  schritt(s, dt) {
    const D = s.demo; D.t += dt; D.takt -= dt; if (D.takt <= 0) { const w = .4 - D.takt; D.takt = .4; this.lage(s, w); if (s.fertig) return; }
    this.laufen(s, dt);
  },
  lage(s, w) {
    const D = s.demo, X = x => this.X(s, x), wache = s.team().filter(p => ['pol', 'bepo', 'sek'].includes(p.rolle) && p.zustand !== 'im Wagen');
    D.dicht.fill(0); for (const m of D.menge) { const k = Math.floor(m.y) * s.b + Math.floor(m.x); if (m.x > 0 && m.x < s.b) D.dicht[k] = 1; }
    // Welche Reihen zwischen den Lagern sind gedeckt?
    const N = this.UNTEN - this.OBEN + 1, steht = wache.filter(p => !p.weg.length && Math.abs(X(p.x) - this.MITTE) < 4.2); let c = 0;
    for (let i = 0; i < N; i++) { const y = this.OBEN + i + .5; D.reihen[i] = steht.some(p => Math.abs(p.y - y) <= (p.rolle === 'bepo' ? 1.6 : 1.1)); if (D.reihen[i]) c++; }
    D.trenn = c / N; if (D.t > 25 && D.phase === 'laeuft') { D.trennSumme += D.trenn * w; D.trennZeit = (D.trennZeit || 0) + w; }
    // Berühren sich die Lager irgendwo?
    let kontakt = false; for (let i = 0; i < N; i++) { if (D.reihen[i]) continue; const y = this.OBEN + i + .5; let a = -9, b = 99; for (const m of D.menge) if (Math.abs(m.y - y) < 1) { const x = X(m.x); if (m.g === 'A') a = Math.max(a, x); else b = Math.min(b, x); } if (b - a < 1.8) { kontakt = true; break; } }
    const st = this.aktive(s), gr = [], plus = (t, v, g) => { gr.push([t, v]); for (const k of g ? [g] : ['A', 'B']) D[k].h = klemme(D[k].h + v * w, 3, 100); };
    if (D.phase === 'laeuft') {
      plus('Grundspannung', .26);
      if (D.trenn >= .75) plus('Kette trennt die Lager', -.22); else if (D.t > 14) plus('Lücke zwischen den Lagern', (1 - D.trenn) * 1.15);
      if (kontakt) { plus('Die Lager geraten aneinander', 2.4); D.kontakt += w; if (D.kontakt > 6 && D.opfer < 3) { D.kontakt = 0; D.opfer++; s.note(-.08, 'Verletzte beim Zusammenstoß der Lager'); this.umgekippt(s, chance(.5) ? 'A' : 'B', 'Handgemenge! Eine Person liegt am Boden.'); } }
      if (st.length) for (const g of ['A', 'B']) { const n = st.filter(a => a.lager === g).length; if (n) plus(n > 1 ? 'Störer in der Menge' : 'Ein Störer in der Menge', .8 * n, g); }
      for (const g of ['A', 'B']) { let n = 0; for (const p of wache) if (!p.auftrag && !p.weg.length && D.menge.filter(m => m.g === g && Math.hypot(m.x - p.x, m.y - p.y) < 1.8).length >= 3) n += p.rolle === 'pol' ? .5 : 1; if (n > 1.5) plus('Zu viele Kräfte mitten in der Menge', Math.min(1.8, (n - 1) * .4), g); }
      for (const g of ['A', 'B']) if (s.t - D.ruhe[g] < 25) plus(g === 'A' ? 'Gespräch mit der Leiterin wirkt' : 'Gespräch mit der Gegendemo wirkt', -.45, g);
      if (D.raeumen) plus('Friedliche verlassen den Platz', -.7);
    }
    D.gruende = [...new Map(gr.map(q => [q[0], q])).values()].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 4); const m = this.max(D), stufe = this.stufe(m); D.maxH = Math.max(D.maxH, m);
    s.flags.heiss = D.phase === 'laeuft' && (m >= 65 || D.krawall || D.druck > 0);
    if (stufe > D.stufe && !D.krawall) { const wer = D.A.h > D.B.h ? D.A : D.B; Runden.halt(s, `Stimmung wird ${['', 'unruhig', 'aggressiv', 'gefährlich'][stufe]}.`); s.sag(stufe === 1 ? `Bei „${wer.n}“ wird es unruhig.` : stufe === 2 ? `Achtung, „${wer.n}“ wird aggressiv.` : 'Das kippt gleich!', s.sprecher()); if (stufe >= 2 && !s.hat('bepo') && Spiel.freie('grukw').length) s.brauche('grukw', 'Wir brauchen hier Bereitschaftspolizei.'); } D.stufe = stufe;
    // Störer werfen und heizen an
    for (const a of st) if (s.t > a.wurfT && !(a.blind > s.t) && D.phase === 'laeuft') { a.wurfT = s.t + zahl(7, 11); this.wurf(s, a, wache, .5); this.heiss(s, 2.5, a.lager); }
    if (!D.krawall && D.phase === 'laeuft' && m >= 95) this.kippt(s);
    if (D.krawall) {
      D.kT += w; if (s.t > D.wurfT) { D.wurfT = s.t + zahl(2.4, 4); const v = this.mitglied(s, D.A.h > D.B.h ? 'A' : 'B'); if (v) this.wurf(s, v, wache, 1); }
      if (m < 62 && !st.length) this.beruhigt(s); else if (D.kT > 95) { s.note(-.3, 'Der Krawall ließ sich nicht mehr einfangen'); s.schluss('Kräfte aus den Nachbarstädten übernehmen und räumen den Platz.'); return; }
    }
    for (const p of s.team()) if (p.auto && p.zustand !== 'im Wagen') this.auto(s, p, st);
    this.ende(s, w, st);
  },
  wurf(s, a, wache, f) {
    const z = wache.map(p => [p, abst(p, a)]).filter(q => q[1] < 13).sort((x, y) => x[1] - y[1])[ganz(0, 1)]?.[0]; if (!z) return; const trifft = chance((z.rolle === 'bepo' ? .035 : z.rolle === 'sek' ? .03 : .11) * f);
    s.zeichen.push({ art: 'wurf', x: a.x, y: a.y, zx: z.x + (trifft ? 0 : zahl(-1.2, 1.2)), zy: z.y + (trifft ? 0 : zahl(-1, 1)), t: s.t }); if (trifft) { s.verletzen(z, a); z.freiRd = true; }
  },
  // Ohne Führung: Gruppenwagen stellen die Kette, zwei Kräfte gehen auf jeden Störer
  auto(s, p, st) {
    if (p.rolle !== 'bepo' && p.rolle !== 'pol') return;
    for (const a of st) { const da = s.team().filter(q => q.auftrag && q.auftrag.a.ziel === a); if (da.length < 2 && !p.auftrag) { const f = s.team().filter(q => q.auto && !q.auftrag && q.zustand !== 'im Wagen' && (q.rolle === 'bepo' || q.rolle === 'pol')).sort((x, y) => abst(x, a) - abst(y, a)); if (f[0] === p) { const g = s.offen(p.rolle).find(q => q.ziel === a && q.kurz === 'Überwältigen'); if (g) { p.slot = undefined; s.zuteilen(p, g); return; } } } }
    if (p.rolle !== 'bepo' || p.auftrag || p.weg.length) return;
    if (p.slot === undefined) { const frei = [5, 8, 11, 14, 17, 20].find(y => !s.team('bepo').some(q => q !== p && q.slot === y)); if (frei === undefined) return; p.slot = frei; }
    const x = this.X(s, this.MITTE), z = { x: Math.floor(x) + .5, y: p.slot + .5 }; if (abst(p, z) > .8) { p.kette = false; s.gehe(p, z.x, z.y); } else p.kette = true;
  },
  // Nach der Kundgebung: Abreise und Auswertung
  ende(s, w, st) {
    const D = s.demo;
    if (D.phase === 'laeuft') {
      if (D.t < D.dauer || D.krawall || s.fragen.length || D.druck > 0 || (st.length || this.max(D) >= 75) && D.t < 210) return; D.phase = 'frage'; s.flags.heiss = false; s.sag('Die Kundgebung ist zu Ende. Jetzt wollen alle nach Hause.', s.sprecher());
      s.frage('Wie sollen die Leute abreisen?', [
        { l: 'Erst die Gegendemo, danach die Demo', fn: () => { D.phase = 'abreise'; D.abT = 0; D.weg = { B: 0, A: 6 }; s.sag('Getrennte Abreise läuft.', s.sprecher()); } },
        { l: 'Alle gleichzeitig, dann ist schnell Ruhe', fn: () => { D.phase = 'abreise'; D.abT = 0; D.weg = { A: 0, B: 0 }; if (D.trenn < .6) { s.note(-.12, 'Lager bei der Abreise nicht getrennt'); this.umgekippt(s, 'B', 'An der Haltestelle gibt es eine Schlägerei!'); } else s.sag('Die Kette hält die Lager auch beim Gehen auseinander.', s.sprecher()); } }], { vorsicht: 0 });
    } else if (D.phase === 'abreise') {
      D.abT += w; const krank = s.leute.some(a => !a.einheit && a.koerper && a.koerper.hp > 0 && !a.weg_ && a.zustand !== 'gefesselt'); if (D.abT < 13 || krank && D.abT < 75) return;
      if (D.maxH < 55) s.note(.12, 'Die Stimmung blieb die ganze Zeit im Griff'); if (D.trennSumme / (D.trennZeit || 1) >= .7) s.note(.08, 'Lager sauber getrennt'); s.schluss('Der Platz ist leer. Kundgebung beendet.');
    }
  },
  // ---------- Bewegung der Menge ----------
  laufen(s, dt) {
    const D = s.demo, N = this.OBEN, frei = (x, y) => x < 0 || x >= s.b || s.frei(x, y), stoert = s.leute.filter(a => !a.weg_ && a.zustand !== 'im Wagen');
    for (const m of D.menge) {
      const G = D[m.g], ri = m.g === 'A' ? 1 : -1, vorn = klemme(m.g === 'A' ? (m.hx - 7) / 13 : (37 - m.hx) / 9, .25, 1), zu = D.reihen[klemme(Math.floor(m.hy) - N, 0, 16)]; let tx, ty = m.hy + Math.sin(D.t * .5 + m.ph) * .25, v = m.v;
      if (D.phase === 'abreise' && D.abT >= D.weg[m.g] || D.raeumen && m.ph > 2.6) { tx = m.g === 'A' ? -4 : s.b + 4; ty = klemme(m.hy, 4.5, 19.5); v = 2.6; }
      else { let stoss = klemme((G.h - 38) / 62, 0, 1) * 6.5; if (D.druck > 0 && m.g === 'B' && m.hy > 8 && m.hy < 16) { stoss = 9; v = 2; } if (zu) stoss = Math.min(stoss, 2.2); tx = m.hx + ri * (stoss * vorn + Math.sin(D.t * .7 + m.ph * 2) * .22); if (D.krawall) v *= 1.5; }
      tx = this.X(s, tx); const dx = tx - m.x, dy = ty - m.y, d = Math.hypot(dx, dy); m.geht = d > .35;
      if (d > .05) { const q = Math.min(1, v * dt / d), nx = m.x + dx * q, ny = m.y + dy * q; if (frei(nx, ny)) { m.x = nx; m.y = ny; } else if (frei(m.x, m.y + v * dt * (m.ph > 3 ? 1 : -1))) m.y += v * dt * (m.ph > 3 ? 1 : -1); }
      const b = m.geht ? Math.atan2(dy, dx) : m.g === 'A' && G.h < 40 ? Math.atan2(11 - m.y, this.X(s, 5) - m.x) : this.X(s, 23.5) > m.x ? 0 : Math.PI; let w = b - m.blick; while (w > Math.PI) w -= 2 * Math.PI; while (w < -Math.PI) w += 2 * Math.PI; m.blick += w * Math.min(1, dt * 5);
      // Kräften und Verletzten Platz machen
      for (const p of stoert) { const ex = m.x - p.x, ey = m.y - p.y, e = Math.hypot(ex, ey); if (e < .95 && e > .01) { const f = (.95 - e) * Math.min(1, dt * 8), nx = m.x + ex / e * f, ny = m.y + ey / e * f; if (frei(nx, ny)) { m.x = nx; m.y = ny; } } }
    }
    if (D.phase === 'abreise' || D.raeumen) D.menge = D.menge.filter(m => m.x > -3 && m.x < s.b + 3);
    if (D.druck > 0) { D.druck -= dt; if (D.druck <= 0 && D.nachDruck) D.nachDruck(); }
    D.pyro = D.pyro.filter(q => D.t - q.t < 26);
  },

  // ---------- Anzeige ----------
  tafel(s) {
    const D = s.demo, balken = G => { const st = D.krawall ? 3 : this.stufe(G.h), w = Math.round(G.h / 4) * 4; return `<div><span>${G.n}<b>${D.krawall ? 'Krawall' : this.STUFEN[st]}</b></span><u><i class="h${st}" style="width:${w}%"></i></u></div>`; };
    const pfeil = v => v > 1.2 ? '▲▲' : v > 0 ? '▲' : '▼'; const rest = Math.max(0, D.dauer - D.t);
    return `<h3>Stimmung</h3><div class="lage">${balken(D.A)}${balken(D.B)}<p><small>${D.phase !== 'laeuft' ? 'Abreise' : D.krawall ? 'Störer festnehmen, Durchsagen machen, Kette halten' : rest > 0 ? `Kundgebung noch etwa ${mmss(Math.ceil(rest / 5) * 5)}` : 'Kundgebung endet, sobald es ruhig ist'}. Lager zu ${Math.round(D.trenn * 10) * 10} % getrennt.</small></p>${D.phase === 'laeuft' ? `<ul>${D.gruende.map(([t, v]) => `<li class="${v > 0 ? 'minus' : 'plus'}"><b>${pfeil(v)}</b>${t}</li>`).join('')}</ul>` : ''}</div>`;
  },
};

TYPEN.demo = {
  n: 'Demonstration', ort: 'platz', geld: 1800, zeichen: 'V', platz: { x: -245, y: -1751, strasse: 'Kennedyplatz' },
  anfang: ['Hier ist das Ordnungsamt. Auf dem Kennedyplatz startet gleich die Kundgebung „Rettet den Stadtpark“. Wir brauchen die Polizei vor Ort.', 'Guten Tag, ich leite die Kundgebung auf dem Kennedyplatz. Es kommen viel mehr Leute als gedacht.'],
  fragen: ['Wie viele Menschen sind da?', 'Gibt es Gegenprotest?', 'Sind Störer angekündigt?', 'Wie ist die Stimmung gerade?', 'Ist Ihnen etwas Ungewöhnliches aufgefallen?'],
  stich: [{ l: 'Kleine Versammlung', k: { fustw: 2 } }, { l: 'Demo mit Gegenprotest', k: { grukw: 1, fustw: 2, rtw: 1 } }, { l: 'Demo mit Störern', k: { grukw: 2, fustw: 2, rtw: 1 } }],
  verl: [
    { id: 'kind', art: 'gross', geld: 1800, w: 'Eine friedliche Kundgebung. In der Menge ging ein Kind verloren.', vz: 'Die vielen Familien auf dem Platz.', a: [['Bestimmt mehrere Hundert, ganz viele Familien.', 'r'], ['Ein paar stehen drüben mit Schildern.', 'r'], ['Im Internet stand was von Krawall.', 'f'], ['Gut! Da vorne tanzen welche.', 'r'], ['Es ist sehr voll, man verliert sich schnell.', 'r']],
      start(s) {
        const D = Demo.basis(s, { a: 16, b: 22, tippA: 'Die Leiterin ist entspannt. Sie sagt, es sind viele Kinder da.' }); s.nach(24, () => {
          s.sag('Eine Mutter ruft um Hilfe: Ihre Tochter Mia, fünf Jahre, ist weg!', s.sprecher()); Runden.halt(s, 'Ein Kind ist verschwunden.'); const orte = mische([['kiosk', 'am Kiosk'], ['brunnen', 'am Brunnen'], ['haltestelle', 'an der Haltestelle']]), da = orte[0][0]; let gefunden = false;
          for (const [o, n] of orte) s.aufgabe({ l: `Mia ${n} suchen`, kurz: `Mia ${n} suchen`, ziel: s.p(o), dauer: 3, prio: 8, wenn: () => !gefunden, tun: p => { if (o !== da) { s.sag(`${n[0].toUpperCase() + n.slice(1)} ist sie nicht.`, p.einheit.name); return; } gefunden = true; const z = s.p(o); s.zivil('Mia', [z.x, z.y], { klein: true, bekannt: true, farbe: '#e06a8c' }); Demo.heiss(s, -8); s.note(.12, 'Vermisstes Kind gefunden'); Runden.halt(s, 'Mia ist gefunden!'); s.sag('Wir haben Mia. Sie ist wohlauf.', p.einheit.name); } });
          s.nach(62, () => { if (gefunden) return; gefunden = true; s.note(-.15, 'Kind nicht rechtzeitig gefunden'); Demo.heiss(s, 8); s.sag('Passanten haben Mia zwei Straßen weiter gefunden. Das hätte schneller gehen müssen.', s.sprecher()); });
        });
      } },
    { id: 'pyro', art: 'gross', geld: 2600, w: 'Zwei Vermummte nutzten die Kundgebung, um Pyrotechnik zu zünden.', vz: 'Die zwei mit den schwarzen Kapuzen trotz des warmen Wetters.', a: [['Schwer zu sagen. Der Platz ist voll.', 'u'], ['Ja, aber die sind harmlos.', 'r'], ['Davon weiß ich nichts.', 'u'], ['Noch gut, es laufen Reden.', 'r'], ['Zwei mit schwarzen Kapuzen, dabei ist es doch warm.', 'r']],
      start(s) {
        const D = Demo.basis(s, { a: 26, b: 28, tippA: 'Die Leiterin kennt die zwei in Schwarz nicht. Sie gehören nicht dazu.' }); s.nach(20, () => {
          const a = Demo.stoerer(s, 'A', 'Vermummter', { wo: 'hinten' }), b = Demo.stoerer(s, 'A', 'Zweiter Vermummter', { wo: 'vorn', flieht: true }); for (const q of [a, b]) if (q) D.pyro.push({ x: q.x, y: q.y, t: D.t }); Demo.heiss(s, 13); Runden.halt(s, 'Pyrotechnik in der Menge!'); s.sag('Zwei Vermummte zünden Fackeln mitten in der Menge!', s.sprecher());
          s.nach(9, () => { if (D.phase === 'laeuft') Demo.umgekippt(s, 'A', 'Jemand hat den Rauch eingeatmet und bekommt schlecht Luft.', 60, .22); });
        });
      } },
    { id: 'vorstoss', art: 'gross', geld: 2800, w: 'Ein Teil der Gegendemo wollte die Bühne stürmen.', vz: 'Die Gruppe, die sich immer weiter nach vorne schob.', a: [['Hier vielleicht vierzig, drüben zwanzig.', 'r'], ['Ja, und die rücken immer näher.', 'r'], ['Einer von drüben brüllt nur rum.', 'r'], ['Angespannt, würde ich sagen.', 'r'], ['Einige tuscheln und zeigen auf die Bühne.', 'r']],
      start(s) {
        const D = Demo.basis(s, { a: 27, b: 38, nB: 26, tippB: 'Der Sprecher wirkt nervös. Er hat nicht alle seine Leute im Griff.' }); s.nach(28, () => {
          if (D.phase !== 'laeuft') return; D.druck = 14; s.flags.heiss = true; Runden.halt(s, 'Die Gegendemo stürmt los!'); s.sag('Eine Gruppe läuft auf die Bühne zu! Wir brauchen die Kette in der Mitte!', s.sprecher());
          D.nachDruck = () => { const m = D.reihen.slice(4, 12), gut = m.filter(Boolean).length / m.length; if (gut >= .75) { s.note(.12, 'Vorstoß an der Kette gestoppt'); Demo.heiss(s, -9, 'B'); s.sag('Die Kette hat gehalten. Sie weichen zurück.', s.sprecher()); } else { s.note(-.1, 'Vorstoß zur Bühne nicht aufgehalten'); Demo.heiss(s, 17); D.opfer++; Demo.umgekippt(s, 'A', 'Sie sind durch! An der Bühne wird geprügelt, einer liegt am Boden.'); } Runden.halt(s, gut >= .75 ? 'Die Kette hält.' : 'Sie sind durchgebrochen!'); s.nach(4, () => Demo.stoerer(s, 'B', 'Anstifter', { flieht: true })); };
        });
      } },
    { id: 'rucksack', art: 'gross', geld: 2200, w: 'Ein herrenloser Rucksack an der Bühne. Er gehörte dem Tontechniker.', vz: 'Der Techniker suchte schon eine Weile seine Kabel.', a: [['Um die sechzig, dazu Schaulustige.', 'r'], ['Ja, gegenüber.', 'r'], ['Einer sagt, da passiert heute noch was Großes.', 'f'], ['Normal, ein bisschen laut.', 'r'], ['Der Techniker rennt dauernd herum und sucht was.', 'r']],
      start(s) {
        const D = Demo.basis(s, { a: 22, b: 27, ohneKollaps: true, tippA: 'Die Leiterin sagt, ihr Tontechniker vermisst sein Kabelzeug.' }); s.nach(22, () => { if (D.phase !== 'laeuft') return; const z = s.p('rucksack'); s.m.ding('rucksack', Math.floor(z.x) + .2, Math.floor(z.y) + .2, .6, .6, { frei: true });
          s.frage('Neben der Bühne steht ein herrenloser Rucksack. Was tun?', [
            { l: 'Bereich räumen und den Besitzer ermitteln', fn: () => { let n = 0; const fertig = p => { if (++n < 2) return; s.note(.12, 'Verdächtigen Rucksack sauber abgeklärt'); Demo.heiss(s, -8); s.m.deko = s.m.deko.filter(d => d.art !== 'rucksack'); Runden.halt(s, 'Entwarnung am Rucksack.'); s.sag('Entwarnung. Nur Kabel und ein Pausenbrot, er gehört dem Tontechniker.', p.einheit.name); }; s.aufgabe({ l: 'Bereich an der Bühne räumen', kurz: 'Bereich räumen', ziel: s.p('raeumen'), dauer: 5, prio: 9, wenn: () => D.phase === 'laeuft', tun: p => { for (const m of D.menge) if (m.g === 'A' && m.hx < 12) m.hx += 3; s.sag('Der Bereich ist frei.', p.einheit.name); fertig(p); } }); s.aufgabe({ l: 'Tontechniker nach dem Rucksack fragen', kurz: 'Techniker befragen', ziel: s.p('technik'), dauer: 3, prio: 9, wenn: () => D.phase === 'laeuft', tun: p => { s.sag('Er sagt: Schwarzer Rucksack? Das ist meiner!', p.einheit.name); fertig(p); } }); } },
            { l: 'Schnell selbst hineinsehen', fn: () => { s.note(-.12, 'Rucksack ohne Absperrung geöffnet'); s.m.deko = s.m.deko.filter(d => d.art !== 'rucksack'); s.sag('Nur Kabel. Das hätte aber auch schiefgehen können.', s.sprecher()); } },
            { l: 'Nichts tun, wird schon jemandem gehören', fn: () => { s.nach(10, () => { if (D.phase !== 'laeuft') return; Demo.heiss(s, 24); s.note(-.15, 'Rucksack ignoriert, Panik in der Menge'); D.opfer++; Demo.umgekippt(s, 'A', 'Jemand ruft „Bombe“! Die Leute rennen, eine Person ist gestürzt.'); }); } }], { vorsicht: 0 }); });
      } },
  ],
};
