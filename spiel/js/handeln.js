'use strict';
// Grundhandlungen: was jede Kraft mit jedem Menschen, jedem Auto, jeder Tür und jedem Fenster tun kann,
// unabhängig vom Einsatz. Drehbücher hängen sich mit a.bei = { ausweis: p => ... } an einzelne Handlungen.
// Felder einer Person: alter, dabei [Text | {n, schlimm}], weiss [Text | fn], fahndung, promille, ausweis, grund, stress

const POLI = ['pol', 'bepo', 'hf', 'sek'];
const Handeln = {
  LAUNE: a => a.stress >= 80 ? 'außer sich' : a.stress >= 60 ? 'aufgebracht' : a.stress >= 40 ? 'nervös' : 'ruhig',
  // Alte Aufgabennamen und die passende Grundhandlung
  GLEICH: { 'Befragen': 'frag', 'Ausweise prüfen': 'ausweis', 'Ausweis prüfen': 'ausweis', 'Personalien aufnehmen': 'ausweis', 'Ansprechen': 'reden', 'Um Ruhe bitten': 'reden', 'Gespräch führen': 'reden', 'Alkoholtest': 'alkohol' },
  frei: a => !a.weg_ && a.zustand !== 'liegt' && a.zustand !== 'gefesselt',
  fest: a => a.zustand === 'gefesselt',

  // Unbekannte Personen bekommen beim ersten Kontakt ein Leben
  fuelle(s, a) {
    if (a.akt) return; a.akt = true; a.getan = a.getan || {}; const h = a.zufaellig && chance(P.geheim);
    if (a.alter === undefined) a.alter = a.klein ? ganz(7, 14) : ganz(19, 76);
    if (!a.dabei) a.dabei = [wahl(['Handy', 'Schlüsselbund', 'Geldbeutel', 'Einkaufszettel', 'Kaugummi', 'Busticket'])];
    if (h) { const w = ganz(0, 3); if (w === 0) a.fahndung = a.fahndung || wahl(['ein offener Haftbefehl wegen Betrugs', 'eine Fahndung wegen Diebstahls', 'ein offener Haftbefehl wegen Körperverletzung']); else if (w === 1) a.dabei.push({ n: wahl(['ein gestohlenes Handy', 'drei fremde Geldbeutel', 'Einbruchwerkzeug']), schlimm: true }); else if (w === 2) a.dabei.push({ n: 'ein verbotenes Messer', schlimm: true }); else a.promille = zahl(1.2, 2.3); a.stress = Math.max(a.stress, 52); }
    if (a.promille === undefined) a.promille = chance(.12) ? zahl(.2, .9) : 0;
    if (!a.weiss) a.weiss = [wahl(['Ich habe nichts gesehen, ich bin gerade erst gekommen.', 'Ich habe nur den Lärm gehört.', 'Da müssen Sie jemand anderen fragen.', 'Hier ist sonst nie etwas los.', 'Ich wollte nur mal schauen.'])];
  },
  spruch(s, a, text, p) { a.sagt = { t: s.t, text }; s.sag(`${a.name}: „${text}“`, p ? p.einheit.name : 'Einsatzstelle'); },
  meld(s, p, text) { p.sagt = { t: s.t, text }; s.sag(text, p.einheit.name); },
  grund: a => !!(a.taeter || a.grund),
  fund(s, text) { s.funde = (s.funde || 0) + 1; if (s.funde <= 3) s.note(.05, text); Ton.gut(); },
  druck(a, n) { a.stress = klemme(a.stress + n, 5, 100); },
  sperrig(s, a, p, grenze) { if (a.stress < grenze || Handeln.fest(a)) return false; Handeln.druck(a, -5); Handeln.spruch(s, a, wahl(['Lassen Sie mich in Ruhe!', 'Mit Ihnen rede ich nicht!', 'Was soll das denn jetzt?', 'Ich habe nichts gemacht!']), p); return true; },

  V: {
    reden: { kurz: 'Ansprechen', rolle: ['pol', 'sek', 'rd', 'na', 'fw'], r: 2.6, dauer: 2, geht: (s, a) => !a.weg_ && !a.getan.reden && a.zustand !== 'liegt', tun(s, a, p) { Handeln.druck(a, -8); Handeln.spruch(s, a, a.gruss || (a.stress >= 60 ? wahl(['Endlich! Tun Sie doch was!', 'Was wollen Sie von mir?', 'Das ist doch alles Wahnsinn hier!']) : a.stress >= 40 ? wahl(['Äh, ja, guten Tag.', 'Ist etwas passiert?', 'Bin ich in Schwierigkeiten?']) : wahl(['Guten Tag. Wie kann ich helfen?', 'Gut, dass Sie da sind.', 'Hallo. Alles in Ordnung bei mir.'])), p); } },
    ruhig: { kurz: 'Beruhigen', rolle: ['pol', 'rd', 'na', 'fw'], r: 2.6, dauer: 3.5, geht: (s, a) => !a.weg_ && a.stress > 30 && a.zustand !== 'liegt', tun(s, a, p) { Handeln.druck(a, -(Spiel.kann('deesk') ? 38 : 26) - (p.rolle === 'rd' || p.rolle === 'na' ? 6 : 0)); Handeln.spruch(s, a, a.stress < 45 ? wahl(['Ja. Danke. Es geht schon wieder.', 'Sie haben recht. Ich bin ruhig.', 'Gut. Tut mir leid.']) : wahl(['Na gut. Aber hören Sie mir zu!', 'Ich versuche es ja.']), p); } },
    frag: { kurz: 'Befragen', rolle: ['pol', 'sek', 'rd', 'na', 'fw'], r: 2.6, dauer: 3, geht: (s, a) => !a.weg_ && a.zustand !== 'liegt' && !(a.leer > 0), tun(s, a, p) {
      if (Handeln.sperrig(s, a, p, 70)) return false; const n = a.wissenNr || 0, w = a.weiss[n]; if (w === undefined) { a.leer = 1; Handeln.spruch(s, a, 'Mehr weiß ich wirklich nicht.', p); return; } a.wissenNr = n + 1; Handeln.spruch(s, a, typeof w === 'function' ? w(p) : w, p); } },
    ausweis: { kurz: 'Ausweis prüfen', rolle: ['pol', 'sek'], r: 1.5, dauer: 3, geht: (s, a) => !a.weg_ && !a.getan.ausweis && a.zustand !== 'liegt' && !(a.klein && a.alter < 12), tun(s, a, p) {
      if (Handeln.sperrig(s, a, p, 82)) return false; Handeln.druck(a, 4); if (a.namenlos) { a.name = a.namenlos; a.namenlos = null; }
      if (a.fahndung) { a.grund = a.fahndung; Handeln.meld(s, p, `${a.name}, ${a.alter} Jahre. Achtung: Es gibt ${a.fahndung}!`); Handeln.fund(s, `Gesuchte Person erkannt: ${a.name}`); Runden.halt(s, `Treffer bei ${a.name}!`); }
      else Handeln.meld(s, p, a.ausweis || `${a.name}, ${a.alter} Jahre. Es liegt nichts vor.`); } },
    such: { kurz: 'Durchsuchen', rolle: ['pol', 'sek'], r: 1.5, dauer: 4, geht: (s, a) => !a.weg_ && !a.getan.such && a.zustand !== 'liegt', tun(s, a, p) {
      if (!Handeln.fest(a) && Handeln.sperrig(s, a, p, 66)) return false; Handeln.druck(a, Handeln.grund(a) ? 4 : 16); const b = a.dabei.filter(d => d.schlimm), n = a.dabei.map(d => d.n || d); a.dabei = a.dabei.filter(d => !d.schlimm);
      if (b.length) { a.grund = a.grund || b[0].n; a.gefunden = true; Handeln.meld(s, p, `Gefunden bei ${a.name}: ${b.map(d => d.n).join(', ')}!`); Handeln.fund(s, `Sichergestellt: ${b[0].n}`); Runden.halt(s, `Fund bei ${a.name}!`); } else Handeln.meld(s, p, `${a.name}: ${n.length ? 'nur ' + n.join(', ') : 'nichts dabei'}.`); } },
    alkohol: { kurz: 'Alkoholtest', rolle: ['pol'], r: 1.5, dauer: 3, geht: (s, a) => !a.weg_ && !a.getan.alkohol && !a.klein && a.zustand !== 'liegt', tun(s, a, p) { if (Handeln.sperrig(s, a, p, 75)) return false; const v = a.promille; Handeln.druck(a, 3); if (v >= 1.1 && a.faehrt) a.grund = 'Trunkenheit am Steuer'; Handeln.meld(s, p, `${a.name}: ${v.toFixed(1).replace('.', ',')} Promille.${v >= 1.1 ? ' Deutlich zu viel.' : ''}`); } },
    fesseln: { kurz: 'Fesseln', rolle: ['pol', 'sek'], r: 1.5, dauer: 2, geht: (s, a) => Handeln.frei(a) && !a.klein && !a.koerper, tun(s, a, p) {
      const n = s.team().filter(q => POLI.includes(q.rolle) && abst(q, a) < 3).length;
      if (a.taeter) { if (chance(klemme(.5 + .2 * (n - 1) + P.glueck, .1, 1))) { a.aufgegeben = true; s.gefasst(a, p); } else { Handeln.druck(a, 15); s.sag(`${a.name} reißt sich los!`, p.einheit.name); if (a.beiFehl) a.beiFehl(p); return false; } return; }
      if (a.stress > 72 && chance(.45 - .2 * (n - 1))) { Handeln.druck(a, 6); s.sag(`${a.name} wehrt sich, zu zweit geht es leichter.`, p.einheit.name); return false; }
      a.zustand = 'gefesselt'; a.weg = []; Handeln.druck(a, a.grund ? 5 : 30); if (a.grund) s.sag(`${a.name} ist festgenommen.`, p.einheit.name); else Handeln.spruch(s, a, 'Was soll das? Ich habe doch nichts getan!', p); } },
    loesen: { kurz: 'Fesseln lösen', rolle: ['pol', 'sek'], r: 1.5, dauer: 1.5, geht: (s, a) => Handeln.fest(a) && !a.taeter && !a.weg_, tun(s, a, p) { a.zustand = 'steht'; a.folgt = null; Handeln.druck(a, -10); Handeln.spruch(s, a, 'Na endlich.', p); } },
    mit: { kurz: 'Mitnehmen', rolle: ['pol', 'sek', 'rd', 'na', 'fw'], r: 1.6, dauer: 1, geht: (s, a) => !a.weg_ && a.zustand !== 'liegt' && !a.folgt && !a.koerper, tun(s, a, p) { if (!Handeln.fest(a) && Handeln.sperrig(s, a, p, 85)) return false; if (p.fuehrt) p.fuehrt.folgt = null; a.folgt = p; p.fuehrt = a; a.weg = []; s.sag(`${a.name} geht mit ${p.name} mit.`, p.einheit.name); } },
    hier: { kurz: 'Hier warten lassen', rolle: ['pol', 'sek', 'rd', 'na', 'fw'], r: 3, dauer: .5, geht: (s, a) => !!a.folgt && !a.weg_, tun(s, a) { if (a.folgt) a.folgt.fuehrt = null; a.folgt = null; a.weg = []; } },
    wagen: { kurz: 'In den Wagen setzen', rolle: ['pol', 'sek'], r: 1.6, dauer: 1, geht: (s, a) => !a.weg_ && (Handeln.fest(a) || !!a.folgt) && !a.koerper && !!Handeln.wagen(s), tun(s, a, p) {
      if (p.fuehrt && p.fuehrt !== a) p.fuehrt.folgt = null; if (a.folgt && a.folgt !== p) a.folgt.fuehrt = null; a.folgt = p; p.fuehrt = a; const w = Handeln.wagen(s, p), z = { x: w.zx, y: w.y < 25 ? 22.4 : w.y - 1.7 };
      const t = s.bau({ l: 'Einsteigen lassen', kurz: 'Zum Wagen bringen', ziel: z, r: 2, dauer: 1, basis: true, einmal: false, wenn: () => a.folgt === p && !a.weg_, tun: () => { if (abst(a, p) > 3.5) { s.zuteilen(p, t); return; } p.fuehrt = null; a.folgt = null; a.weg_ = true; a.zustand = 'weg'; a.imWagen = true; s.sag(`${a.name} sitzt im Wagen.`, p.einheit.name); if (a.bei && a.bei.imWagen) a.bei.imWagen(p); } }); s.zuteilen(p, t); } },
    weg: { kurz: 'Wegschicken', rolle: ['pol', 'sek', 'fw', 'rd', 'na'], r: 3, dauer: 1.5, geht: (s, a) => Handeln.frei(a) && !a.koerper && !a.geht, tun(s, a, p) {
      if (a.wichtig || s.aufgaben.some(t => t.ziel === a && t.prio > 0 && (t.verb ? t.verb !== 'weg' && t.wenn(s) : t.einmal && !t.fertig))) { Handeln.meld(s, p, `${a.name} brauchen wir hier noch.`); return false; } if (Handeln.sperrig(s, a, p, 78)) return false;
      if (a.folgt) { a.folgt.fuehrt = null; a.folgt = null; } const x = a.x < s.b / 2 ? .5 : s.b - .5, ok = s.gehe(a, x, 21.5); if (!ok) { a.weg = []; Handeln.meld(s, p, `${a.name} kommt hier gerade nicht raus.`); return false; } a.geht = true; Handeln.spruch(s, a, wahl(['Bin schon weg.', 'Ist ja gut, ich gehe.', 'Schönen Tag noch.']), p); a.beiZiel = () => { a.weg_ = true; a.zustand = 'weg'; }; } },
    helfen: { kurz: 'Nach Verletzungen sehen', rolle: ['rd', 'na'], r: 1.5, dauer: 3, geht: (s, a) => !a.weg_ && !a.koerper && !a.getan.helfen, tun(s, a, p) { Handeln.druck(a, -15); Handeln.meld(s, p, `${a.name}: ${a.befund || wahl(['nur der Schreck, sonst alles gut', 'eine Schramme, Pflaster drauf', 'Kreislauf in Ordnung', 'unverletzt'])}.`); } },
    erste: { kurz: 'Erste Hilfe leisten', rolle: ['pol', 'sek', 'fw'], r: 1.5, dauer: 4, geht: (s, a) => !!a.koerper && !a.weg_ && !a.gesperrt && a.koerper.hp > 0 && !a.koerper.stillstand && !a.getan.erste && !a.koerper.behandelt && !Handeln.fest(a) && (s.sicher || !s.taktisch || a.freiRd), tun(s, a, p) { a.koerper.rate *= .5; a.koerper.hp = Math.min(100, a.koerper.hp + 4); Handeln.meld(s, p, `${a.name} ist verbunden und stabil gelagert.`); } },
    schnueff: { kurz: 'Hund schnüffeln lassen', rolle: ['hf'], nur: true, r: 1.6, dauer: 2, geht: (s, a) => !a.weg_ && !a.getan.schnueff && a.zustand !== 'liegt', tun(s, a, p) { const t = a.dabei.some(d => d.schlimm); if (t) { a.grund = a.grund || 'Der Hund schlägt an'; Runden.halt(s, 'Der Hund schlägt an!'); } Handeln.meld(s, p, t ? `Der Hund schlägt bei ${a.name} an!` : `Bei ${a.name} riecht der Hund nichts.`); } },
    halt: { kurz: '„Stehen bleiben!“ rufen', rolle: ['pol', 'sek'], r: 14, dauer: .5, geht: (s, a) => a.taeter && a.weg.length > 0 && !a.aufgegeben && !a.weg_ && (a.rufe || 0) < 3, tun(s, a, p) { a.rufe = (a.rufe || 0) + 1; if (chance(klemme(.24 + P.glueck + (Spiel.kann('deesk') ? .1 : 0) - (a.waffe ? .1 : 0), .05, .9))) { a.weg = []; a.beiZiel = null; a.aufgegeben = true; Runden.halt(s, `${a.name} bleibt stehen.`); s.sag(`${a.name} bleibt stehen und hebt die Hände.`, p.einheit.name); } else s.sag(`${a.name} läuft weiter!`, p.einheit.name); } },
    spray: { kurz: 'Pfefferspray', rolle: ['pol'], r: 3.2, dauer: .7, geht: (s, a) => a.taeter && a.waffe !== 'pistole' && !a.aufgegeben && !a.gesichert && !a.weg_ && !(a.blind > s.t) && (s.spruehN || 0) < 3, tun(s, a, p) { s.spruehN = (s.spruehN || 0) + 1; if (chance(klemme(.72 + P.glueck, .2, 1))) { a.blind = s.t + 6; a.weg = []; Runden.halt(s, `${a.name} sieht nichts mehr.`); s.sag(`Treffer, ${a.name} sieht nichts mehr. Jetzt zugreifen!`, p.einheit.name); } else { Handeln.druck(a, 12); s.sag('Das Spray hat nicht getroffen.', p.einheit.name); } } },
  },
  wagen(s, p) { return s.wagen.filter(w => ['fustw', 'grukw', 'sek', 'hund'].includes(w.einheit.art) && w.einheit.status === 4).sort((a, b) => p ? Math.abs(a.zx - p.x) - Math.abs(b.zx - p.x) : 0)[0]; },

  mach(s, a, id, p) {
    this.fuelle(s, a); a.zuletzt = s.t; if (a.zustand === 'steht' && !a.weg.length) a.blick = Math.atan2(p.y - a.y, p.x - a.x); const gut = this.V[id].tun(s, a, p) !== false;
    if (gut) { a.getan[id] = (a.getan[id] || 0) + 1; const f = a.bei && a.bei[id]; if (f) f(p); } if (s.demo && !s.fertig) Demo.reaktion(s, a, id, gut); return gut;
  },
  // Eine Grundhandlung als Aufgabe
  aufgabe(s, a, id) { this.fuelle(s, a); a.hand = a.hand || {}; const V = this.V[id]; return a.hand[id] || (a.hand[id] = s.bau({ l: `${a.name}: ${V.kurz}`, kurz: V.kurz, rolle: V.rolle, ziel: a, r: V.r, dauer: V.dauer, prio: 0, einmal: false, basis: true, wenn: () => V.geht(s, a), tun: p => this.mach(s, a, id, p) })); },
  // Alles, was gerade mit dieser Person geht. Was das Drehbuch schon anbietet, fehlt hier.
  liste(s, a, rollen) {
    if (a.weg_ || a.versteckt || a.einheit && !a.koerper) return []; this.fuelle(s, a); const T = s.aufgaben.filter(t => t.ziel === a && !t.fertig), offen = T.filter(t => t.wenn(s)), erg = [];
    let ids = Object.keys(this.V); if (a.einheit) ids = ['erste']; else if (a.taeter && !a.gesichert) { const kampf = a.aufgegeben || offen.some(t => t.kurz === 'Überwältigen'); if (kampf || a.waffe) ids = a.aufgegeben ? [] : ['halt', 'spray']; }
    const gibt = new Set(offen.map(t => t.verb || this.GLEICH[t.kurz]).filter(Boolean));
    for (const id of ids) {
      if (gibt.has(id)) continue; const V = this.V[id]; if (!(V.nur ? rollen.has('hf') : V.rolle.some(r => rollen.has(r) || r === 'pol' && (rollen.has('bepo') || rollen.has('hf'))))) continue;
      const alt = !this.fest(a) && T.find(t => !t.basis && t.einmal && this.GLEICH[t.kurz] === id && ['frag', 'ausweis'].includes(id)); if (alt && a.zustand !== 'liegt') { erg.push(s.bau({ ...alt, basis: true, prio: 0, wenn: () => !alt.fertig, tun: p => { alt.fertig = true; alt.tun(p, s); } })); continue; }
      if (V.geht(s, a)) erg.push(this.aufgabe(s, a, id));
    } return erg;
  },

  // ---------- Dinge ----------
  auto(s, d, rollen) {
    if (!POLI.some(r => rollen.has(r))) return []; d.getan = d.getan || {}; d.hand = d.hand || {}; const z = { x: d.x + d.w / 2, y: d.y + d.h / 2 }, f = (id, kurz, dauer, text) => d.getan[id] ? null : d.hand[id] || (d.hand[id] = s.bau({ l: kurz, kurz, ziel: z, r: 2.9, dauer, prio: 0, basis: true, wenn: () => !d.getan[id], tun: p => { d.getan[id] = 1; this.meld(s, p, d.info && d.info[id] || text); if (d.bei && d.bei[id]) d.bei[id](p); } }));
    return [f('kennz', 'Kennzeichen abfragen', 2, 'Kennzeichen passt zum Auto, nichts gemeldet.'), f('blick', 'Ins Auto schauen', 1.5, wahl(['Leer. Nur eine Parkscheibe.', 'Ein Kindersitz und viele Krümel.', 'Nichts Auffälliges.'])), d.koffer ? f('koffer', 'Kofferraum öffnen', 3, 'Der Kofferraum ist leer.') : null].filter(Boolean);
  },
  tuer(s, t, rollen) {
    if (!t.zu) return []; t.hand = t.hand || {}; const z = { x: t.x + .5, y: t.y + .5 }, f = (id, kurz, dauer, rolle, tun) => rolle.some(r => rollen.has(r) || r === 'pol' && (rollen.has('bepo') || rollen.has('hf'))) ? t.hand[id] || (t.hand[id] = s.bau({ l: `${kurz}: ${t.n}`, kurz, rolle, ziel: z, r: 1.5, dauer, prio: 0, einmal: false, basis: true, wenn: () => t.zu, tun })) : null;
    const nah = (p, r) => s.leute.filter(a => !a.einheit && !a.weg_ && abst(a, z) < r && s.drinnen(a.x, a.y) !== s.drinnen(p.x, p.y));
    return [f('horch', 'An der Tür lauschen', 2, ['pol', 'sek'], p => { const n = nah(p, 9).length; this.meld(s, p, n > 2 ? 'Mehrere Stimmen dahinter.' : n ? wahl(['Da bewegt sich jemand.', 'Ich höre eine Person.']) : 'Dahinter ist es still.'); }),
      f('klopf', 'Klopfen und rufen', 1.5, ['pol', 'sek', 'fw', 'rd'], p => { s.laerm(z); const a = nah(p, 12).find(q => !q.taeter && q.zustand !== 'liegt' && (!q.koerper || q.koerper.hp > 30)), t2 = nah(p, 12).some(q => q.taeter && !q.gesichert); this.meld(s, p, t2 ? 'Schritte dahinter, aber keine Antwort.' : a ? 'Jemand ruft: Moment!' : 'Keine Antwort.'); })].filter(Boolean);
  },
  fenster(s, x, y, rollen) {
    if (![...rollen].some(r => r !== 'psch')) return []; s.fensterH = s.fensterH || {}; const k = x + ',' + y, z = { x: x + .5, y: y + .5 };
    return [s.fensterH[k] || (s.fensterH[k] = s.bau({ l: 'Durchs Fenster schauen', kurz: 'Durchs Fenster schauen', rolle: ['pol', 'sek', 'fw', 'rd', 'na'], ziel: z, r: 1.5, dauer: 1.5, prio: 0, einmal: false, basis: true, tun: p => { const quer = s.zelle(x, y - 1) !== '#' && s.zelle(x, y - 1) !== 'o' || s.zelle(x, y + 1) !== '#' && s.zelle(x, y + 1) !== 'o', auge = { x: z.x + (quer ? 0 : Math.sign(z.x - p.x)), y: z.y + (quer ? Math.sign(z.y - p.y) : 0) }; let n = 0; for (const a of s.leute) if (!a.einheit && !a.weg_ && s.linie(auge, a, 13)) { n++; a.bekannt = true; a.lx = a.x; a.ly = a.y; a.markT = s.t; if (a.beiSicht) { const f = a.beiSicht; a.beiSicht = null; f(a); } } this.meld(s, p, n ? `Ich sehe ${n} Person${n > 1 ? 'en' : ''}.` : 'Niemand zu sehen.'); } }))];
  },

  // Am Ende: Wer sitzt zu Unrecht?
  abrechnen(s) { let n = 0; for (const a of s.leute) if (!a.einheit && !a.taeter && (this.fest(a) || a.imWagen)) { if (a.grund) s.note(.04, `${a.name} zu Recht mitgenommen`); else if (n++ < 2) s.note(-.12, `${a.name} ohne Grund festgenommen`); } },
};
