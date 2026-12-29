'use strict';
// Oberfläche: Leitstellenpult, Karte mit Symbolen, Steuerung am Einsatzort.

const $ = id => document.getElementById(id);
const UI = {
  wahl: new Set(), ueber: null, druckt: false, letzte: new Map(), menueAktion: null, zieh: null, ton: true, nachalarm: null, quer: false, weite: 3, reiter: '', regler: false, menueZiel: null,
  handy: () => matchMedia('(max-width:820px),(max-height:500px)').matches,
  // Führt die Auswahl eine Kette? Dann stellt ein Klick auf den Boden alle nebeneinander auf.
  alsKette: (s, w) => w.length > 1 && w.every(p => p.rolle === 'bepo' || s.demo && p.rolle === 'pol'),
  zwei: (w, z) => [...w].sort((a, b) => abst(Runden.endOrt(a), z) - abst(Runden.endOrt(b), z)).slice(0, 2),
  setze(el, html) { if (this.letzte.get(el) === html) return; if (this.druckt && el.id !== 'oben') return; const f = document.activeElement, k = f && el.contains(f) ? f.dataset.a : null, sc = el.scrollTop, kind = el.firstElementChild, ks = kind ? kind.scrollTop : 0, kn = kind && kind.dataset.blatt, offen = [...el.querySelectorAll('details[open]')].map(d => d.dataset.d); el.innerHTML = html; this.letzte.set(el, html); for (const d of el.querySelectorAll('details')) if (offen.includes(d.dataset.d)) d.open = true; el.scrollTop = sc; if (kn && el.firstElementChild && el.firstElementChild.dataset.blatt === kn) el.firstElementChild.scrollTop = ks; if (k) el.querySelector(`[data-a="${CSS.escape(k)}"]`)?.focus({ preventScroll: true }); },
  symbol: u => `<svg class="${u.org || ARTEN[u.art].org}" viewBox="0 0 24 10" aria-hidden="true"><path d="${SYM_D[u.art]}" fill="#0a1119" fill-rule="evenodd"/></svg>`,
  neu() { this.letzte.clear(); this.alles(); },

  // ---------- Kopfzeile ----------
  oben() {
    const d = S.drin, t = S.tempo, ruhe = S.phase === 'dienst' && Spiel.ruhe() && t;
    return `<div class="uhr ${d ? '' : 'an'}"><small>Stadt</small><b>${uhrzeit(S.uhr)}</b><small>${d ? (S.stadtAus || Runden.steht(d) ? 'steht' : '10 %') : ruhe ? 'läuft vor' : ''}</small></div>
    ${d ? `<div class="uhr an"><small>Einsatz</small><b>${mmss(d.szene.t)}</b>${Runden.steht(d) ? '<small>steht</small>' : ''}</div>` : ''}
    <div class="tempo" role="group" aria-label="Tempo">${(Runden.an(d) ? [['½x', .5], ['1x', 1], ['2x', 2]] : d ? [['Pause', 0], ['½x', .5], ['1x', 1], ['2x', 2]] : [['Pause', 0], ['1x', 1], ['2x', 2]]).map(([n, v]) => `<button data-a="tempo:${v}" class="${t === v ? 'an' : ''}">${n}</button>`).join('')}</div>
    ${S.wetter && !d ? `<span class="wetter">${WETTER[S.wetter].n}</span>` : ''}${d ? `<button data-a="echtzeit">${S.echtzeit ? 'In Runden spielen' : 'In Echtzeit spielen'}</button><button data-a="stadtaus">Stadt ${S.stadtAus ? 'kriechen lassen' : 'ganz anhalten'}</button>` : ''}
    <span class="platz"></span><span class="kasse neben">Schicht <b>${S.schicht}</b></span><span class="kasse neben">Ruf <b>${Math.round(S.ruf)}</b></span><b class="kasse">${euro(S.geld)}</b><button data-a="regler">Einstellungen</button><button data-a="ton">Ton ${Ton.an ? 'an' : 'aus'}</button>`;
  },

  // ---------- Links ----------
  links() {
    if (S.drin) return this.teams(S.drin);
    return '<h2>Einheiten</h2><div class="liste">' + [...S.einheiten].sort((a, b) => 'pol fw rd'.indexOf(a.org) - 'pol fw rd'.indexOf(b.org) || a.id - b.id).map(u => `<button data-a="einheit:${u.id}" class="${S.auswahl.has(u) ? 'an' : ''}">${this.symbol(u)}<span>${u.name}<small>${u.status === 3 && u.einsatz ? 'zu ' + esc(u.einsatz.strasse) : u.status === 1 ? 'Rückfahrt, frei' : STATUS[u.status]}</small></span><i class="st s${u.status}">${u.status}</i></button>`).join('') + '</div>';
  },
  teams(e) {
    const s = e.szene; let h = '<h2>Kräfte vor Ort</h2>';
    for (const w of s.wagen) {
      const u = w.einheit, l = s.leute.filter(a => a.einheit === u && !a.weg_);
      h += `<div class="teamkopf">${this.symbol(u)}<span>${u.name}</span>${l.some(a => a.rolle === 'bepo' && !a.verletzt && a.zustand !== 'im Wagen') ? `<button data-a="gruppe:${u.id}" title="Ganze Gruppe wählen">Gruppe</button>` : ''}</div><div class="team">${l.map(a => `<button data-a="kraft:${a.id}" class="${this.wahl.has(a) ? 'an' : ''}"><span>${a.name}</span><small>${a.verletzt ? 'verletzt' : a.zustand === 'im Wagen' ? 'steigt aus' : a.plan.length ? esc((a.hakt ? 'Weg versperrt: ' : '') + Runden.text(a)) : a.auftrag ? esc(a.auftrag.a.kurz) : a.loescht ? 'löscht' : a.kette ? 'hält Kette' : a.stellung ? (a.freigabe ? 'Schuss frei' : 'in Stellung') : a.weg.length ? 'unterwegs' : ROLLE[a.rolle].n}</small></button>`).join('')}</div>
      <div class="teil"><label class="haken"><input type="checkbox" data-a="hakenu:${u.id}" ${u.haken || e.haken ? 'checked' : ''} ${e.haken ? 'disabled' : ''}>Entscheidet selbst</label></div>`;
    }
    const an = e.einheiten.filter(u => u.status === 3); if (an.length) h += '<h2>Im Anmarsch</h2><div class="liste">' + an.map(u => `<button data-a="nix" disabled>${this.symbol(u)}<span>${u.name}<small>noch ${mmss(Spiel.eta(u, e) / 10)}</small></span><i class="st s3">3</i></button>`).join('') + '</div>';
    return h;
  },

  // ---------- Rechts ----------
  rechts() {
    if (S.drin) return this.einsatzstelle(S.drin);
    const l = Spiel.offene(), e = S.gewaehlt && S.gewaehlt.phase !== 'fertig' ? S.gewaehlt : null;
    let h = `<h2>Einsätze</h2>`;
    const gross = S.plan.find(p => p.art === 'gross' && p.x && TYPEN[p.x.id].vorschau), kap = Kampagne.jetzt(); if (!S.uebung && !e && (gross || kap)) h += `<div class="innen vor">${gross ? `<p><b>${uhrzeit(gross.t)}</b> ${TYPEN[gross.x.id].n}</p>` : ''}${kap ? `<p><small>Ziel: ${kap.ziel}</small></p>` : ''}</div>`;
    if (!l.length) h += `<div class="innen"><small>${S.uhr < 300 ? 'Gleich klingelt das Telefon.' : 'Alles ruhig in Essen. Die Zeit läuft vor, bis es klingelt.'}</small></div>`;
    h += '<div class="liste">' + l.map(x => { const r = x.phase === 'klingelt'; return `<button data-a="einsatz:${x.id}" class="${x === e ? 'an' : ''}"><i class="fall ${r ? 'ruft' : x.szene && x.szene.fragen.length || x.anfragen.length ? 'dringend' : ''}">${r ? '☎' : x.T.zeichen}</i><span>${r ? 'Notruf klingelt' : x.stich !== null ? x.T.stich[x.stich].l : x.phase === 'gespraech' ? 'Im Gespräch' : x.T.n}<small>${esc(x.strasse)}, ${x.teil}</small></span><small>${this.stand(x)}</small></button>`; }).join('') + '</div>';
    if (e) h += this.einzel(e);
    return h;
  },
  stand(e) { if (e.phase === 'klingelt') return mmss(e.wart); if (e.phase === 'gespraech') return 'am Telefon'; if (e.phase === 'offen') { const u = e.einheiten.filter(u => u.status === 3); return u.length ? 'in ' + mmss(Math.min(...u.map(u => Spiel.eta(u, e))) / 10) : 'keiner da'; } return e.haken ? 'läuft' : 'wartet'; },
  einzel(e) {
    if (e.phase === 'klingelt') return `<div class="innen"><h3>${esc(e.strasse)}</h3><button class="haupt" data-a="annehmen:${e.id}">Notruf annehmen</button></div>`;
    let h = `<div class="innen"><h3>${esc(e.strasse)}, ${e.teil}</h3>`; const max = Spiel.fragenMax(), rest = max - e.fragen.length;
    if (e.phase === 'gespraech' || e.phase === 'offen') {
      h += `<div class="rede"><p>${esc(e.text)}</p>${e.fragen.map(i => `<p class="ich">${esc(e.T.fragen[i])}</p><p class="${S.skills.wider && !rest && e.v.a[i][1] === 'f' ? 'falsch' : ''}">${esc(e.v.a[i][0])}</p>`).join('')}</div>`;
      if (e.phase === 'gespraech') h += rest ? `<small>Noch ${rest} ${rest === 1 ? 'Frage' : 'Fragen'}. Nicht alles, was Anrufer sagen, stimmt.</small><div class="knoepfe">${e.T.fragen.map((f, i) => e.fragen.includes(i) ? '' : `<button data-a="frage:${e.id}:${i}">${esc(f)}</button>`).join('')}</div>` : '<p><small>Der Anrufer hat aufgelegt.</small></p>';
    }
    if (e.phase === 'vorort') {
      if (!e.haken) h += `<button class="haupt" data-a="rein:${e.id}">Reinzoomen und selbst führen</button>`; else h += `<button data-a="zusehen:${e.id}">Reinzoomen und zusehen</button>`;
      h += `<label class="haken"><input type="checkbox" data-a="haken:${e.id}" ${e.haken ? 'checked' : ''}>Einheiten entscheiden selbst</label>`;
      if (!e.haken && e.betreten) h += '<p><small>Dieser Einsatz läuft gerade nur mit 10 %.</small></p>';
      h += this.nachfragen(e) + `<h3>Funk</h3><div class="funk">${e.funk.slice(-6).reverse().map(f => `<p><b>${esc(f.wer)}</b> ${esc(f.text)}</p>`).join('')}</div>`;
    }
    const zeig = e.phase !== 'vorort' || this.nachalarm === e;
    if (e.einheiten.length) h += `<h3>Alarmiert</h3><div class="reihe">${e.einheiten.map(u => `<button data-a="rueck:${u.id}" ${u.status === 3 ? 'title="Zurückrufen"' : 'disabled'}>${u.name}${u.status === 3 ? ' · ' + mmss(Spiel.eta(u, e) / 10) : ''}</button>`).join('')}</div>`;
    if (!zeig) return h + `<button data-a="nachalarm:${e.id}">Weitere Einheiten schicken</button></div>`;
    h += `<h3>Was ist es?</h3><div class="reihe">${e.T.stich.map((s, i) => `<button data-a="stich:${e.id}:${i}" class="${e.stich === i ? 'an' : ''}">${s.l}</button>`).join('')}</div>`;
    const frei = S.einheiten.filter(u => u.status === 1 || u.status === 2).map(u => [u, Spiel.eta(u, e)]).sort((a, b) => (S.auswahl.has(b[0]) - S.auswahl.has(a[0])) || a[1] - b[1]);
    h += `<h3>Einheiten wählen</h3><div class="wahlauto">${frei.map(([u, t]) => `<button data-a="waehle:${u.id}" class="${S.auswahl.has(u) ? 'an' : ''}" aria-pressed="${S.auswahl.has(u)}"><i></i>${this.symbol(u)}<span>${u.name}</span><small>${Math.max(1, Math.round(t / 60))} min</small></button>`).join('')}</div>`;
    if (e.stich !== null) { const fehlt = Object.keys(e.T.stich[e.stich].k).filter(a => !Spiel.freie(a).length && !e.einheiten.some(u => u.art === a)); if (fehlt.length) h += `<h3>Gerade nicht frei</h3><div class="knoepfe">${fehlt.map(a => `<button data-a="gast:${e.id}:${a}">${ARTEN[a].n} aus der Nachbarstadt<br><small>kostet ${euro(Spiel.gastPreis(a))}</small></button>`).join('')}</div>`; }
    return h + `<div class="unten"><button class="haupt" data-a="alarm:${e.id}" ${S.auswahl.size ? '' : 'disabled'}>${S.auswahl.size ? `Alarmieren (${S.auswahl.size})` : 'Erst Stichwort oder Einheiten wählen'}</button></div></div>`;
  },
  nachfragen: e => e.anfragen.map(a => { const f = Spiel.freie(a.art).sort((x, y) => Spiel.eta(x, e) - Spiel.eta(y, e))[0]; return `<h3>${esc(a.text)}</h3><div class="reihe">${f ? `<button class="haupt" data-a="schick:${e.id}:${a.art}">${f.name} schicken (${Math.max(1, Math.round(Spiel.eta(f, e) / 60))} min)</button>` : `<button class="haupt" data-a="gast:${e.id}:${a.art}">Nachbarstadt um Hilfe bitten (${euro(Spiel.gastPreis(a.art))})</button>`}${S.drin ? '<button data-a="raus">Raus und selbst wählen</button>' : `<button data-a="nachalarm:${e.id}">Selbst wählen</button>`}</div>`; }).join(''),
  einsatzstelle(e) {
    const s = e.szene; let h = `<h2>${e.T.n}</h2><div class="innen"><small>${esc(e.strasse)}, ${e.teil}</small>`;
    h += `<label class="haken"><input type="checkbox" data-a="haken:${e.id}" ${e.haken ? 'checked' : ''}>Einheiten entscheiden selbst</label>` + this.nachfragen(e) + this.ziele(s) + (s.demo ? Demo.tafel(s) : '');
    const auf = s.offen().filter(a => a.prio > 0), tun = new Map(s.leute.filter(a => a.auftrag).map(a => [a.auftrag.a, a]));
    h += `<h3>Aufgaben</h3>`; h += auf.length ? `<div class="knoepfe">${auf.map(a => { const w = tun.get(a) || s.leute.find(p => p.plan && p.plan.some(c => c.a === a || c.art === 'versorg' && c.ziel === a.ziel && a.rolle.includes(p.rolle))), kann = a.rolle.some(r => s.hat(r)); return `<button data-a="aufgabe:${a.id}" ${kann ? '' : 'disabled'} class="${w ? 'an' : ''}">${esc(a.l)}<br><small>${w ? w.name + (w.auftrag && w.auftrag.a === a ? ' ist dran' : ' eingeplant') : kann ? a.rolle.filter(r => s.hat(r)).map(r => ROLLE[r].n).join(', ') : 'braucht ' + ROLLE[a.rolle[0]].n}</small></button>`; }).join('')}</div>` : `<p><small>${s.suche ? 'Räume durchsuchen: Kraft anklicken, dann den Raum anklicken.' : 'Gerade nichts zu tun. Umsehen oder auf Kräfte warten.'}</small></p>`;
    if (s.brennt && s.flags.schlauch) h += '<button data-a="loeschen">Alle Feuerwehrkräfte: löschen</button>';
    h += `<h3>Funk</h3><div class="funk">${s.funk.slice(-9).reverse().map(f => `<p><b>${esc(f.wer)}</b> ${esc(f.text)}</p>`).join('')}</div>${e.haken || s.fertig || s.fragen.length ? '' : '<button class="leise" data-a="abbruch">Einsatz beenden</button>'}</div>`; return h;
  },

  ziele(s) { const u = s.flags.uhr && s.flags.uhr(); return (u != null ? `<div class="frist ${u < 30 ? 'eng' : ''}">${s.flags.uhrText || 'Noch'} <b>${mmss(u)}</b></div>` : '') + (s.ziele.length ? `<h3>Ziele</h3><ul class="ziele">${s.ziele.map(z => `<li class="${z.da ? 'da' : ''}">${esc(z.l)}</li>`).join('')}</ul>` : ''); },

  // ---------- Meldungen unten ----------
  melder() {
    const k = []; const d = S.drin;
    const fr = (e, f) => `<div class="frage"><p><b>${esc(f.wer)}</b>${d ? '' : ' · ' + esc(e.strasse)}<br>${esc(f.text)}</p><div class="knoepfe">${f.wahlen.map((w, i) => `<button data-a="antwort:${e.id}:${i}">${esc(w.l)}</button>`).join('')}${d ? '' : `<button data-a="rein:${e.id}">Ich übernehme selbst (reinzoomen)</button>`}</div><div class="zeit"><i style="width:${Math.round(f.rest / f.zeit * 50) * 2}%"></i></div></div>`;
    if (d) { if (d.phase === 'fertig') return this.ergebnis(d); if (d.szene.fragen[0]) k.push(fr(d, d.szene.fragen[0])); }
    else {
      const ruf = this.handy() && Spiel.offene().find(e => e.phase === 'klingelt'); if (ruf) k.push(`<div class="frage"><div class="reihe ruf"><span><b>Notruf klingelt</b><br><small>${esc(ruf.strasse)}, noch ${mmss(ruf.wart)}</small></span><button class="haupt" data-a="annehmen:${ruf.id}">Annehmen</button></div></div>`);
      for (const e of Spiel.offene()) {
        if (!e.szene) continue;
        if (!e.haken && !e.betreten) { k.push(`<div class="frage"><p><b>${esc(e.einheiten[0]?.name || 'Einheiten')} vor Ort</b> · ${esc(e.strasse)}<br>${e.T.n}. Willst du selbst führen?</p><div class="reihe"><button class="haupt" data-a="rein:${e.id}">Reinzoomen</button><button data-a="hakenan:${e.id}">Einheiten entscheiden selbst</button></div><div class="zeit"><i style="width:${Math.round((1 - e.warteEcht / 25) * 50) * 2}%"></i></div></div>`); continue; }
        if (e.szene.fragen[0]) k.push(fr(e, e.szene.fragen[0])); else if (e.anfragen.length && S.gewaehlt !== e) k.push(`<div class="frage"><p><b>${esc(e.strasse)}</b></p>${this.nachfragen(e)}</div>`);
      }
      k.splice(2);
    }
    for (const m of S.melder) k.push(m.art === 'angebot' ? `<div class="frage"><p>${esc(m.text)}</p><div class="reihe"><button class="haupt" data-a="typja:${m.typ}">Ja, Haken setzen</button><button data-a="typnein:${m.typ}">Nein, ich will weiter selbst</button></div></div>` : `<div class="kurz ${m.art}">${esc(m.text)}</div>`);
    return k.join('');
  },
  ergebnis(e) {
    const r = e.erg; return `<div class="${r.q >= .7 ? 'gut' : 'warn'}"><h3 style="margin-top:0">${r.q >= 1 ? 'Stark gelöst' : r.q >= .7 ? 'Einsatz beendet' : 'Das lief nicht gut'}</h3><p>${esc(e.v.w)}${e.v.vz ? `<br><small>Vorzeichen: ${esc(e.v.vz)}</small>` : ''}</p>${r.noten.map(([d, t]) => `<div class="${d >= 0 ? 'plus' : 'minus'}">${esc(t)}</div>`).join('')}<div class="zahlen"><span><b>${euro(r.geld)}</b><small>Verdienst</small></span><span><b>${Math.round(r.q * 100)} %</b><small>Qualität</small></span><span><b>${r.an.toFixed(0)} min</b><small>Anfahrt</small></span></div><button class="haupt" data-a="raus">${S.uebung ? 'Zurück zum Start' : 'Zurück zur Stadt'}</button></div>`;
  },
  leiste() {
    const w = [...this.wahl]; if (!S.drin || S.drin.phase === 'fertig' || !w.length) return ''; if (Runden.an(S.drin)) return S.drin.szene.runde.laeuft ? '' : this.planLeiste(w); const p = w.length === 1 && w[0].rolle === 'psch' ? w[0] : null;
    let h = `<span>${w.length === 1 ? `${w[0].name}, ${ROLLE[w[0].rolle].n}` : w.length + ' Kräfte gewählt'}</span>`;
    if (p) h += p.stellung ? `<span>${p.hatZiel ? 'Täter im Visier' : this.verdeckt(p) ? 'Wand im Weg. Such einen Platz mit Blick durchs Fenster.' : 'Kein Ziel. Klick dreht den Blick.'}</span><button data-a="verlegen">Stellung verlassen</button><button data-a="freigabe" class="${p.freigabe ? 'an' : ''}">${p.freigabe ? 'Freigabe zurücknehmen' : 'Schuss freigeben'}</button>` : '<button data-a="stellung">Hier in Stellung gehen</button>';
    return h + '<button data-a="stopp">Halt</button>';
  },
  // Planen: die gewählte Kraft mit ihren Schritten
  planLeiste(w) {
    const s = S.drin.szene, p = w.length === 1 ? w[0] : null, schuetze = p && p.rolle === 'psch', letzte = p && p.plan[p.plan.length - 1], g = s.gegner;
    if (this.alsKette(s, w)) { const plan = w.find(q => q.plan.length), steht = w.every(q => q.kette); return `<span><b>${w[0].rolle === 'bepo' && w.every(q => q.einheit === w[0].einheit) ? w[0].einheit.name : 'Auswahl'}, ${w.length} Kräfte</b><br><small>${plan ? 'Geplant: ' + esc(Runden.text(plan)) : steht ? 'Hält die Kette' : 'Klick auf den Boden stellt die Kette auf'}</small></span><button data-a="kdreh">Kette ${this.quer ? 'waagerecht' : 'senkrecht'}</button><button data-a="kweite">Abstand ${['', 'eng', 'mittel', 'weit'][this.weite]}</button>${plan ? '<button data-a="pzurueck">Schritt zurück</button>' : ''}`; }
    let h = `<span><b>${p ? p.name : w.length + ' Kräfte'}</b>${p ? ', ' + ROLLE[p.rolle].n : ''}${p ? `<br><small>${p.plan.length ? p.plan.map((c, i) => `${i + 1}. ${esc(Runden.name(c))}`).join(', ') : p.stellung ? (p.hatZiel ? 'Täter im Visier' : this.verdeckt(p) ? 'Wand im Weg, such ein Fenster' : 'In Stellung, Klick dreht den Blick') : (Runden.gefahr(s) ? 'Klick auf ein blaues Feld oder ein Ziel' : 'Keine Gefahr: jedes Feld ist erlaubt')}</small>` : ''}</span>`;
    if (schuetze && p.stellung && !p.plan.length) h += `<button data-a="freigabe" class="${p.freigabe ? 'an' : ''}">${p.freigabe ? 'Freigabe zurücknehmen' : 'Schuss freigeben'}</button><button data-a="verlegen">Stellung verlassen</button>`;
    else if (schuetze && (!letzte || letzte.art !== 'stellung')) h += `<button data-a="pstellung">Dort in Stellung gehen</button>${g && g.bekannt && !g.gesichert ? '<button data-a="pplatz">Guten Platz suchen</button>' : ''}`;
    if (w.some(q => q.rolle === 'fw') && s.brennt && s.flags.schlauch) h += '<button data-a="ploesch">Löschen</button>';
    if (Runden.eigene(s).length > 1 && !(letzte && letzte.art === 'warte') && !(schuetze && p.stellung)) h += '<button data-a="pwarte">Auf Zeichen warten</button>';
    if (w.some(q => Runden.tutWas(q))) h += '<button data-a="pzurueck">Schritt zurück</button>';
    return h;
  },
  runde() {
    const e = S.drin; if (!e || !Runden.an(e)) return ''; const s = e.szene, r = s.runde;
    if (r.laeuft) return `<span>${r.modus === 'warten' ? 'Zeit läuft, bis etwas passiert' : 'Runde ' + r.nr + ' läuft'}</span><button data-a="rstopp">Anhalten</button>`;
    const l = Runden.eigene(s), frei = l.filter(p => Runden.bereit(p)), plan = l.some(p => Runden.tutWas(p)), frage = s.fragen.length;
    return `<span>${r.grund ? `<b>${esc(r.grund)}</b><br>` : ''}<small>Die Zeit steht. ${frage ? 'Erst die Frage oben beantworten.' : frei.length ? `${frei.length} von ${l.length} ohne Auftrag.` : 'Alle haben einen Auftrag.'}</small></span>${frei.length && l.length > 1 ? '<button data-a="naechstekraft">Nächste Kraft</button>' : ''}<button class="haupt" data-a="ausfuehren" ${frage ? 'disabled' : ''}>${plan ? 'Runde ausführen' : 'Abwarten'}</button>`;
  },
  naechsteKraft() { const s = S.drin.szene, l = Runden.eigene(s), jetzt = l.findIndex(p => this.wahl.has(p)), r = [...l.slice(jetzt + 1), ...l.slice(0, jetzt + 1)], p = r.find(q => Runden.bereit(q)) || r[0]; if (p) this.waehl(s, p); },
  // Bereitschaftspolizei wird als ganze Gruppe gewählt, solange alle noch frei sind
  waehl(s, p) { if (this.handy()) { Szenenbild.x = p.x; Szenenbild.y = p.y; } const l = Runden.gruppe(s, p); this.wahl.clear(); for (const q of l.length > 1 && l.every(q => Runden.bereit(q) || q.kette) ? l : [p]) this.wahl.add(q); },
  ausfuehren() { const s = S.drin.szene; this.menueZu(); Runden.start(s); },
  verdeckt(p) { const s = S.drin.szene, g = s.gegner; return g && g.bekannt && !g.gesichert && s.imKegel(p, { x: g.lx ?? g.x, y: g.ly ?? g.y }) && !s.linie(p, { x: g.lx ?? g.x, y: g.ly ?? g.y }, 42); },
  ort() { const e = S.drin; return e ? `<button class="haupt" data-a="raus">Raus zur Stadt</button><span>${esc(e.strasse)}, ${e.teil}</span>` : ''; },

  // ---------- Große Blätter ----------
  blatt() {
    if (this.regler) return this.reglerBlatt(); if (S.phase === 'dienst') return '';
    if (S.phase === 'start') {
      const alt = this.stand0, G = {}; for (const id in TYPEN) (G[TYPEN[id].gr] = G[TYPEN[id].gr] || []).push(id);
      return `<div class="karte start" data-blatt="start"><div><h1>Einsatzlage Essen</h1><p>Du leitest die Notrufe von Polizei, Feuerwehr und Rettungsdienst. Du fängst klein an. Mit jedem Fahrzeug, das du kaufst, kommen neue Einsätze dazu.</p>
      ${this.kapitelKarte()}<div class="reihe"><button class="haupt gross" data-a="start">${alt ? `Weiter mit Schicht ${S.schicht}` : 'Erste Schicht beginnen'}</button><button data-a="regler">Einstellungen</button>${alt ? '<button data-a="neustart">Neu anfangen</button>' : ''}</div>
      <ul class="regeln"><li>${this.symbol({ art: 'fustw' })}<span>Notruf annehmen, Fragen stellen, Einheiten schicken. Manche Antworten sind falsch.</span></li><li>${this.symbol({ art: 'sek' })}<span>Vor Ort steht die Zeit. Wähl eine Kraft, dann tipp auf ein Feld, eine Tür oder einen Menschen. Mit jedem Menschen kannst du reden, ihn überprüfen, durchsuchen, mitnehmen.</span></li><li>${this.symbol({ art: 'rtw' })}<span>Brauchst du Verstärkung, geh raus zur Stadt. Dein Einsatz läuft dann nur mit 10 %.</span></li></ul></div>
      <div><h3 style="margin-top:0">Einen Einsatz ausprobieren</h3><p><small>Volle Kräfte, ohne Folgen für deine Kampagne. Verrät natürlich, was passiert.</small></p>${Object.entries(G).map(([g, l]) => `<details data-d="${g}"><summary>${g}</summary><div class="sprung">${l.flatMap(id => TYPEN[id].verl.map(q => `<button data-a="sprung:${id}:${q.id}">${TYPEN[id].n}<small>${esc(q.w)}</small></button>`)).join('')}</div></details>`).join('')}</div></div>`;
    }
    const q = S.log.reduce((a, e) => a + (e.erg ? e.erg.q : 0), 0) / Math.max(1, S.log.length), g = S.log.reduce((a, e) => a + e.erg.geld, 0);
    return `<div class="karte" data-blatt="ende"><h1>Schicht ${S.schicht} ist geschafft</h1>${(S.geschafft || []).map(i => `<div class="kapitel fertig"><small>Kapitel geschafft: ${KAPITEL[i].n}</small><p>„${KAPITEL[i].danach}“</p><p class="plus">+${euro(KAPITEL[i].lohn)}</p></div>`).join('')}<div class="zahlen"><span><b>${S.log.length}</b><small>Einsätze</small></span><span><b>${Math.round(q * 100)} %</b><small>Qualität im Schnitt</small></span><span><b>${euro(g)}</b><small>Einsatzgeld</small></span><span><b>${euro(Spiel.zuschuss())}</b><small>Zuschuss der Stadt</small></span><span><b>${euro(-Spiel.fix())}</b><small>Gehälter und Wartung</small></span><span><b>${euro(S.geld)}</b><small>Kasse</small></span><span><b>${Math.round(S.ruf)}</b><small>Ruf</small></span></div>
    ${S.verloren ? `<p class="minus">${S.verloren} Anrufe hat niemand angenommen.</p>` : ''}
    ${this.kapitelKarte()}
    <h3>Fahrzeuge kaufen</h3><div class="laden">${Object.entries(ARTEN).map(([k, a]) => { const neu = Kampagne.neuMit(k); return `<button data-a="kauf:${k}" ${S.geld < Spiel.preis(k) ? 'disabled' : ''}><span class="kzeile">${this.symbol({ art: k })}<b>${a.n}</b></span><span>${euro(Spiel.preis(k))}</span><small>${S.flotte.filter(f => f[0] === k).length} vorhanden</small>${neu.length ? `<small class="neu">Neu: ${neu.slice(0, 4).map(q => q[0]).join(', ')}${neu.length > 4 ? ' und mehr' : ''}</small>` : ''}</button>`; }).join('')}</div>
    <h3>Fähigkeiten</h3><p><small>Punkte: ${Object.entries(S.punkte).map(([o, p]) => `${ORG[o]} ${Math.floor(p)}`).join(', ')}</small></p><div class="laden">${SKILLS.map(k => `<button data-a="skill:${k.id}" class="${S.skills[k.id] ? 'an' : ''}" ${S.skills[k.id] || S.punkte[k.org] < k.p ? 'disabled' : ''}><b>${k.n}</b><span>${S.skills[k.id] ? 'gelernt' : `${k.p} Punkte ${ORG[k.org]}`}</span><small>${k.t}</small></button>`).join('')}</div>
    <details data-d="haken"><summary>Einheiten entscheiden selbst bei</summary><div class="hakenliste">${Object.entries(TYPEN).filter(([k]) => Kampagne.stand(k).n).map(([k, t]) => `<label class="haken"><input type="checkbox" data-a="typhaken:${k}" ${S.typHaken[k] ? 'checked' : ''}>${t.n}</label>`).join('')}</div></details>
    <h3>Was wirklich los war</h3><div class="scroll"><table><tr><th>Einsatz</th><th>Wahrheit</th><th>Falsche Hinweise</th><th class="z">Anfahrt</th><th class="z">Qualität</th><th class="z">Geld</th></tr>${S.log.map(e => `<tr><td>${e.T.n}<br><small>${uhrzeit(e.t0)}, ${esc(e.strasse)}</small></td><td>${esc(e.v.w)}${e.v.vz ? `<br><small>Vorzeichen: ${esc(e.v.vz)}</small>` : ''}</td><td>${e.fragen.filter(i => e.v.a[i][1] === 'f').map(i => esc(e.v.a[i][0])).join('<br>') || '<small>keine gehört</small>'}</td><td class="z">${e.erg.an.toFixed(0)} min</td><td class="z">${Math.round(e.erg.q * 100)} %</td><td class="z ${e.erg.geld < 0 ? 'minus' : ''}">${euro(e.erg.geld)}</td></tr>`).join('')}</table></div>
    <div class="unten reihe"><button class="haupt" data-a="weiter">Schicht ${S.schicht + 1} beginnen</button><button data-a="regler">Einstellungen</button></div></div>`;
  },

  alles() {
    { const c = $('app').classList; c.toggle('szene', !!S.drin); c.toggle('zeig-links', this.reiter === 'links'); c.toggle('zeig-rechts', this.reiter === 'rechts'); } this.setze($('reiter'), this.reiterLeiste()); this.setze($('oben'), this.oben()); this.setze($('links'), this.links()); this.setze($('rechts'), this.rechts()); this.setze($('melder'), S.phase === 'dienst' ? this.melder() : ''); this.setze($('leiste'), this.leiste()); this.setze($('runde'), S.drin && S.drin.phase !== 'fertig' ? this.runde() : ''); this.setze($('ort'), this.ort());
    const b = this.blatt(); $('blatt').hidden = !b; this.setze($('blatt'), b);
  },

  // ---------- Knöpfe ----------
  tu(a) {
    const [w, x, y] = a.split(':'), e = S.einsaetze.find(q => q.id === x), u = S.einheiten.find(q => q.id === +x);
    const A = {
      tempo: () => { S.tempo = +x; }, regler: () => { this.regler = !this.regler; if (!this.regler) Regler.sichern(); }, vorlage: () => Regler.vorlage(x), gewicht: () => { P.art[x] = +y; Regler.sichern(); }, passend: () => { P.passend = !P.passend; Regler.sichern(); },
      reiter: () => { this.reiter = this.reiter === x ? '' : x; }, gast: () => { Spiel.gast(e, y); this.nachalarm = null; }, stadtaus: () => { S.stadtAus = !S.stadtAus; }, ton: () => { Ton.an = !Ton.an; Spiel.sichern(); },
      start: () => { Ton.start(); Spiel.schichtStart(); }, neustart: () => { Ton.start(); Spiel.neu(); Spiel.schichtStart(); }, weiter: () => { Spiel.weiter(); }, sprung: () => { Ton.start(); this.sprung(x, y); },
      einsatz: () => { this.nachalarm = null; if (e.phase === 'klingelt') Spiel.annehmen(e); else Spiel.waehle(e); this.zeige(e); this.reiter = 'rechts'; }, annehmen: () => { Spiel.annehmen(e); this.zeige(e); this.reiter = 'rechts'; },
      frage: () => Spiel.fragen(e, +y), stich: () => Spiel.stichwort(e, +y), waehle: () => { S.auswahl.has(u) ? S.auswahl.delete(u) : S.auswahl.add(u); },
      alarm: () => { Spiel.alarm(e, [...S.auswahl]); this.nachalarm = null; this.reiter = ''; }, rueck: () => Spiel.zurueckrufen(u), nachalarm: () => { this.reiter = 'rechts'; this.nachalarm = e; Spiel.waehle(e); const f = e.anfragen[0]; if (f) { const z = Spiel.freie(f.art).sort((p, q) => Spiel.eta(p, e) - Spiel.eta(q, e))[0]; if (z) S.auswahl.add(z); } },
      einheit: () => { if (S.gewaehlt && S.gewaehlt.phase !== 'fertig' && S.gewaehlt.phase !== 'klingelt' && u.status <= 2) { S.auswahl.has(u) ? S.auswahl.delete(u) : S.auswahl.add(u); if (S.gewaehlt.phase === 'vorort') this.nachalarm = S.gewaehlt; } Stadtbild.sicht.x = u.x; Stadtbild.sicht.y = u.y; Stadtbild.alt = true; },
      rein: () => { this.reiter = ''; Spiel.rein(e, true); }, zusehen: () => { this.reiter = ''; Spiel.rein(e, false); }, raus: () => { this.reiter = ''; Spiel.raus(); }, haken: () => Spiel.haken(e, !e.haken), hakenan: () => Spiel.haken(e, true), hakenu: () => Spiel.hakenEinheit(u, !u.haken),
      schick: () => Spiel.naechste(e, y), antwort: () => e.szene.antwort(+y),
      echtzeit: () => { S.echtzeit = !S.echtzeit; S.tempo = S.echtzeit ? P.echt : 1; for (const p of S.drin.szene.team()) p.plan = []; Runden.einrasten(S.drin.szene); Spiel.sichern(); },
      abbruch: () => { this.reiter = ''; S.drin.szene.abbruch(); }, ausfuehren: () => this.ausfuehren(), rstopp: () => Runden.halt(S.drin.szene, 'Angehalten.'), naechstekraft: () => this.naechsteKraft(),
      pzurueck: () => { for (const p of this.wahl) Runden.zurueck(p); }, pwarte: () => { for (const p of this.wahl) p.plan.push({ art: 'warte' }); }, ploesch: () => { for (const p of this.wahl) if (p.rolle === 'fw') p.plan.push({ art: 'loesch' }); },
      pstellung: () => { const p = [...this.wahl][0], o = Runden.endOrt(p), z = S.drin.szene.gegner; p.plan.push({ art: 'stellung', blick: z && z.bekannt ? Math.atan2((z.ly ?? z.y) - o.y, (z.lx ?? z.x) - o.x) : -Math.PI / 2 }); },
      pplatz: () => { const s = S.drin.szene, p = [...this.wahl][0], z = s.schussplatz(p); if (z && Runden.gehen(s, p, z.x, z.y, true)) this.tu('pstellung'); else this.hinweis('Von draußen gibt es gerade keine freie Linie zum Täter.'); },
      kdreh: () => { this.quer = !this.quer; }, kweite: () => { this.weite = this.weite === 1 ? 3 : this.weite - 1; }, gruppe: () => { this.reiter = ''; this.wahl.clear(); for (const p of S.drin.szene.team('bepo')) if (p.einheit === u && p.zustand !== 'im Wagen') this.wahl.add(p); },
      kraft: () => { const p = S.drin.szene.leute.find(q => q.id === +x); this.reiter = ''; if (this.handy()) { Szenenbild.x = p.x; Szenenbild.y = p.y; } if (!this.umsch) this.wahl.clear(); this.wahl.has(p) ? this.wahl.delete(p) : this.wahl.add(p); },
      aufgabe: () => { const s = S.drin.szene, g = s.aufgaben.find(q => q.id === +x); if (!g) return; this.reiter = ''; this.vergib(g); if (this.handy()) { const z = s.ortVon(g), p = [...this.wahl][0]; Szenenbild.x = p ? (p.x + z.x) / 2 : z.x; Szenenbild.y = p ? (p.y + z.y) / 2 : z.y; } },
      loeschen: () => { for (const p of S.drin.szene.team('fw')) if (!p.auftrag && !p.traegt) p.loescht = true; },
      stopp: () => { for (const p of this.wahl) { p.weg = []; p.auftrag = null; p.loescht = false; } }, stellung: () => S.drin.szene.inStellung([...this.wahl][0]), verlegen: () => { const p = [...this.wahl][0]; p.stellung = p.freigabe = false; }, freigabe: () => { const p = [...this.wahl][0]; p.freigabe = !p.freigabe; },
      kauf: () => Spiel.kaufen(x), skill: () => Spiel.lernen(x), typhaken: () => { S.typHaken[x] = !S.typHaken[x]; Spiel.sichern(); },
      typja: () => { S.typHaken[x] = true; S.melder = S.melder.filter(m => m.typ !== x); Spiel.sichern(); }, typnein: () => { S.melder = S.melder.filter(m => m.typ !== x); },
      m: () => { const f = this.menueAktion && this.menueAktion[+x]; this.menueZu();  if (f) f.fn(); },
    };
    if (A[w]) A[w]();
  },
  hinweis(t) { S.melder = S.melder.filter(m => m.text !== t); Spiel.melde(null, t, 'warn'); },
  // Aufgabe in den Plan der gewählten oder der nächsten freien Kraft schreiben
  planen(g) {
    const s = S.drin.szene, z = s.ortVon(g), nah = l => l.map(p => [p, abst(Runden.endOrt(p), z)]).sort((a, b) => a[1] - b[1]).map(q => q[0])[0], kann = p => g.rolle.includes(p.rolle) && !p.verletzt, l = Runden.eigene(s).filter(kann); if (g.kette) { let w = [...this.wahl].filter(kann); if (w.length < 2) { const f = l.find(q => Runden.bereit(q)) || l[0]; w = f ? Runden.gruppe(s, f) : []; } if (!w.length) return; Runden.kette(s, w, z.x, z.y, false, Math.max(1, Math.min(3, Math.floor(18 / w.length)))); this.wahl = new Set(w); return; }
    const p = nah([...this.wahl].filter(kann)) || nah(l.filter(q => Runden.bereit(q))) || nah(l.filter(q => q.kette)) || nah(l); if (!p) return;
    if (!Runden.tun(s, p, g)) this.hinweis(`${p.name} kommt da nicht hin. Erst muss jemand die Tür öffnen.`); this.wahl.clear(); this.wahl.add(p);
  },
  vergib(g) { if (Runden.an(S.drin)) { if (!S.drin.szene.runde.laeuft) this.planen(g); return; } const s = S.drin.szene; if (g.kette) { const w = s.team('bepo').filter(p => p.zustand !== 'im Wagen' && !p.auftrag), z = s.ortVon(g); for (const q of Runden.kettenPlaetze(s, w, z.x, z.y, false, Math.max(1, Math.min(3, Math.floor(18 / Math.max(1, w.length)))))) s.befehlGehen(q.p, q.x, q.y); return; } const k = [...this.wahl].filter(p => g.rolle.includes(p.rolle) && !p.verletzt), z = s.ortVon(g); const p = k.sort((a, b) => abst(a, z) - abst(b, z))[0] || s.team().filter(p => g.rolle.includes(p.rolle) && p.zustand !== 'im Wagen').sort((a, b) => (!!a.auftrag - !!b.auftrag) * 100 + abst(a, z) - abst(b, z))[0]; if (p) s.zuteilen(p, g); },
  zeige(e) { const v = Stadtbild.sicht; v.x = e.x; v.y = e.y; v.z = Math.max(v.z, .07); Stadtbild.alt = true; },
  reiterLeiste() {
    if (S.phase !== 'dienst') return ''; const d = S.drin, n = d ? (d.phase === 'fertig' ? 0 : d.szene.offen().filter(a => a.prio > 0).length) : Spiel.offene().length, f = d ? d.anfragen.length : Spiel.offene().filter(e => e.phase === 'klingelt' || e.anfragen.length || e.szene && e.szene.fragen.length).length, k = (id, t, z, w) => `<button data-a="reiter:${id}" class="${this.reiter === id ? 'an' : ''}">${t}${z ? `<i class="${w ? 'warn' : ''}">${z}</i>` : ''}</button>`;
    return k('', 'Karte') .replace('class="an"', `class="${this.reiter ? '' : 'an'}"`) + k('links', d ? 'Kräfte' : 'Einheiten', d ? 0 : S.einheiten.filter(u => u.status <= 2).length) + k('rechts', d ? 'Aufgaben' : 'Einsätze', n, f);
  },
  // ---------- Einstellungen ----------
  reglerBlatt() {
    const G = {}; for (const id in TYPEN) (G[TYPEN[id].gr] = G[TYPEN[id].gr] || []).push(id); const st = [['nie', 0], ['selten', .4], ['normal', 1], ['oft', 2.5], ['sehr oft', 5]];
    return `<div class="karte" data-blatt="regler"><div class="kopfzeile"><h1>Einstellungen</h1><button class="haupt" data-a="regler">Fertig</button></div><p>Hier stellst du ein, wie oft was passiert. Häufigkeiten gelten ab der nächsten Schicht, alles andere sofort.</p>
    <div class="reihe"><button data-a="vorlage:ruhig">Ruhige Stadt</button><button data-a="vorlage:normal">Standard</button><button data-a="vorlage:heftig">Ausnahmezustand</button></div>
    ${REGLER.map(g => `<h3>${g.g}</h3><div class="regler">${g.l.map(r => `<label><span>${r.n}<b id="rw-${r.id}">${r.f(P[r.id])}</b></span><input type="range" data-a="r:${r.id}" data-r="${r.id}" min="${r.min}" max="${r.max}" step="${r.s}" value="${P[r.id]}"></label>`).join('')}</div>`).join('')}
    <h3>Welche Einsätze</h3><label class="haken"><input type="checkbox" data-a="passend" ${P.passend ? 'checked' : ''}>Nur Einsätze, für die ich die Fahrzeuge habe</label>
    <div class="scroll"><table class="gewicht">${Object.entries(G).map(([g, l]) => `<tr><th colspan="2">${g}</th></tr>${l.map(id => { const q = Kampagne.stand(id), jetzt = P.art[id] ?? 1; return `<tr><td>${TYPEN[id].n}<br><small>${q.n ? `${q.n} von ${q.von} Varianten möglich` : 'noch gesperrt'}</small></td><td><div class="stufen" role="group" aria-label="Häufigkeit ${TYPEN[id].n}">${st.map(([n, w]) => `<button data-a="gewicht:${id}:${w}" class="${jetzt === w ? 'an' : ''}">${n}</button>`).join('')}</div></td></tr>`; }).join('')}`).join('')}</table></div></div>`;
  },
  kapitelKarte() { const k = Kampagne.jetzt(); return k ? `<div class="kapitel"><small>Kapitel ${S.kapitel + 1} von ${KAPITEL.length}</small><h2>${k.n}</h2><p>„${k.text}“</p><p><b>Ziel:</b> ${k.ziel}<br><b>Belohnung:</b> ${euro(k.lohn)}</p></div>` : '<div class="kapitel"><h2>Alles geschafft</h2><p>Die Leitstelle gehört dir. Ab jetzt spielst du frei weiter.</p></div>'; },
  // Übungseinsatz: volle Kräfte, kurze Anfahrt
  sprung(t, v) {
    this.merk = JSON.stringify(Spiel.stand()); Spiel.neu(true); Spiel.schichtStart(); Object.assign(S, { wetter: null, vorschau: [], plan: [], melder: [] }); const V = TYPEN[t].verl.find(q => q.id === v) || wahl(TYPEN[t].verl), e = Spiel.anruf(V.art, { id: t, v: V }); e.haken = false; e.phase = 'offen'; Spiel.waehle(e); e.fragen = [0, 1, 2]; const deckt = TYPEN[t].stich.findIndex(q => Object.entries(V.b || {}).every(([a, n]) => (q.k[a] || 0) >= n)); Spiel.stichwort(e, deckt < 0 ? TYPEN[t].stich.length - 1 : deckt); const l = [...S.auswahl]; Spiel.alarm(e, l);
    l.forEach((u, i) => { const rest = Math.min(u.weg.length - 1, 3 + i * 2); if (u.weg.length > rest) { const p = u.weg[u.weg.length - 1 - rest]; u.weg = u.weg.slice(-rest); u.x = p.x; u.y = p.y; if (!u.weg.length) u.weg = [{ x: e.x, y: e.y, v: 10, k: e.k }]; } }); this.zeige(e); this.sprungE = e;
  },

  // ---------- Menü am Einsatzort ----------
  menueZu() { $('menue').hidden = true; this.menueAktion = null; this.menueZiel = null; },
  // Alles, was man mit Personen, Autos, Türen und Fenstern an dieser Stelle tun kann
  greifen(s, p, da, w, rollen) {
    const eng = $('mitte').clientWidth && this.touch ? 19 / Szenenbild.z : 0, trupp = this.alsKette(s, w); let a = null, d = Math.max(.75, eng); for (const q of s.leute) { if (q.weg_ || q.versteckt || q.einheit && !q.verletzt || !q.bekannt && !q.zuSehen) continue; const z = q.zuSehen || q.lx === undefined ? q : { x: q.lx, y: q.ly }, e = Math.hypot(z.x - p.x, z.y - p.y); if (e < d) { d = e; a = q; } }
    if (!a && s.demo && !trupp && !da.length) { const m = Demo.finde(s, p.x, p.y, Math.max(.55, eng)); if (m) a = Demo.heraus(s, m); }
    let l = [], kopf = null; if (a) { l = Handeln.liste(s, a, rollen); this.menueZiel = a; kopf = { n: a.name, t: a.einheit ? 'verletzt' : a.taeter && a.waffe && !a.gesichert ? 'bewaffnet!' : a.zustand === 'gefesselt' ? 'gefesselt' : a.zustand === 'liegt' ? 'liegt am Boden' : Handeln.LAUNE(a) + (a.folgt ? `, geht mit ${a.folgt.name}` : '') }; }
    else { const o = s.m.deko.find(o => o.art === 'auto' && p.x > o.x - .1 && p.x < o.x + o.w + .1 && p.y > o.y - .1 && p.y < o.y + o.h + .1), t = s.m.tueren.find(t => Math.hypot(t.x + .5 - p.x, t.y + .5 - p.y) < .75); if (o) l = Handeln.auto(s, o, rollen); else if (t) l = Handeln.tuer(s, t, rollen); else if (s.zelle(p.x, p.y) === 'o') l = Handeln.fenster(s, Math.floor(p.x), Math.floor(p.y), rollen); }
    const da2 = new Set(da.map(q => q.kurz)); return { a, kopf, l: l.filter(q => !da2.has(q.kurz)).map(g => ({ l: g.kurz, basis: true, fn: () => this.vergib(g) })) };
  },
  menue(px, py, l, kopf) { this.menueAktion = l; const m = $('menue'), kn = (q, i) => q.basis ? '' : `<button data-a="m:${i}">${esc(q.l)}</button>`, B = l.map((q, i) => q.basis ? `<button data-a="m:${i}">${esc(q.l)}</button>` : '').join(''), A = l.map(kn).join(''); m.innerHTML = (kopf ? `<div class="kopf"><b>${esc(kopf.n)}</b><small>${esc(kopf.t)}</small></div>` : '') + A + (B ? `<div class="hand ${l.length > 6 ? 'zwei' : ''}">${B}</div>` : '') + '<button class="zu" data-a="m:x">Schließen</button>'; m.hidden = false; const r = $('mitte').getBoundingClientRect(); m.style.left = klemme(px + 8, 4, r.width - m.offsetWidth - 4) + 'px'; m.style.top = klemme(py + 8, 4, r.height - m.offsetHeight - 4) + 'px'; },
  // Klick beim Planen: Kraft wählen, sonst nächsten Schritt anhängen
  klickPlan(px, py, umsch) {
    const s = S.drin.szene, r = $('mitte').getBoundingClientRect(), p = Szenenbild.welt(px, py, r.width, r.height); if (!$('menue').hidden) { this.menueZu(); return; } if (s.runde.laeuft) return;
    const nah = (l, d) => l.map(a => [a, Math.hypot(a.x - p.x, a.y - p.y)]).filter(q => q[1] < d).sort((a, b) => a[1] - b[1])[0]?.[0], w = [...this.wahl].filter(a => !a.verletzt), eigen = nah(Runden.eigene(s), Math.max(.62, this.touch ? 17 / Szenenbild.z : 0));
    if (eigen && eigen.rolle === 'bepo' && !umsch) { const l = Runden.gruppe(s, eigen), alle = l.length > 1 && l.every(q => this.wahl.has(q)); if (alle || l.length < 2) { this.wahl.clear(); this.wahl.add(eigen); return; } if (!(this.wahl.size === 1 && this.wahl.has(eigen))) { this.wahl = new Set(l); return; } }
    if (eigen) { const war = this.wahl.has(eigen); if (!umsch) this.wahl.clear(); war ? this.wahl.delete(eigen) : this.wahl.add(eigen); return; }
    const einer = w.length === 1 ? w[0] : null, letzte = einer && einer.plan[einer.plan.length - 1];
    if (letzte && letzte.art === 'stellung') { const o = Runden.endOrt(einer); letzte.blick = Math.atan2(p.y - o.y, p.x - o.x); return; }
    if (einer && einer.stellung && !einer.plan.length) { einer.blick = Math.atan2(p.y - einer.y, p.x - einer.x); einer.ruhe = 0; einer.gemeldet = false; einer.hatZiel = false; return; }
    const rollen = new Set((w.length ? w : Runden.eigene(s)).map(a => a.rolle)), da = s.offen().filter(a => { const z = a.ziel.rolle && !a.ziel.zuSehen && a.ziel.lx !== undefined ? { x: a.ziel.lx, y: a.ziel.ly } : s.ortVon(a); return Math.hypot(z.x - p.x, z.y - p.y) < (a.ziel.rolle ? .85 : .71) && a.rolle.some(q => rollen.has(q)); });
    const trupp = w.length > 2 && this.alsKette(s, w), gehen = () => { if (this.alsKette(s, w)) { if (!Runden.kette(s, w, p.x, p.y, this.quer, this.weite)) this.hinweis('Hier ist kein Platz für die Kette.'); return; } let nein = null; w.forEach(a => { let q = p; if (w.length > 1 && Runden.pruefeFeld(s, a, p.x, p.y)) q = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]].map(([k, j]) => ({ x: p.x + k, y: p.y + j })).find(z => !Runden.pruefeFeld(s, a, z.x, z.y)) || p; nein = Runden.pruefeFeld(s, a, q.x, q.y) || nein; Runden.gehen(s, a, q.x, q.y); }); if (nein) this.hinweis({ weit: 'Zu weit für diese Runde. Die blauen Felder sind erreichbar.', voll: 'Auf dem Feld steht schon jemand.', weg: 'Da kommt man nicht hin. Verschlossene Türen muss erst jemand öffnen.' }[nein]); };
    const l = [], kranker = da.map(a => a.ziel).find(z => z.koerper && !z.weg_), arzt = kranker && (w.length ? w : Runden.eigene(s).filter(q => Runden.bereit(q))).filter(q => q.rolle === 'rd' || q.rolle === 'na');
    if (arzt && arzt.length && da.some(a => a.ziel === kranker && a.prio > 0)) l.push({ l: `${kranker.name} versorgen, alles Nötige`, fn: () => { for (const q of w.length ? arzt : arzt.slice(0, 2)) { Runden.versorgen(s, q, kranker); if (!w.length) { this.wahl.clear(); this.wahl.add(q); } } } });
    for (const a of da.sort((a, b) => b.prio - a.prio)) { const wer = trupp && !a.kette ? this.zwei(w, s.ortVon(a)) : w; l.push({ l: (a.kurz || a.l) + (trupp && a.mehrere ? ' zu zweit' : '') + this.aussicht(s, a, wer) + this.dauert(s, a, wer), fn: () => { if (wer.length > 1 && a.mehrere) for (const q of wer) { if (a.rolle.includes(q.rolle)) Runden.tun(s, q, a); } else this.planen(a); } }); }
    const ff = w.filter(a => a.rolle === 'fw'), k = (Math.floor(p.y)) * s.b + Math.floor(p.x); let feuer = false; for (const d of [0, 1, -1, s.b, -s.b]) if (s.feuer[k + d] > 0) feuer = true;
    if (ff.length && feuer) l.push(s.flags.schlauch ? { l: 'Löschen', fn: () => ff.forEach(a => a.plan.push({ art: 'loesch' })) } : { l: 'Erst Schlauch aufbauen', fn: () => { const g = s.offen('fw').find(a => a.kurz === 'Schlauch aufbauen'); if (g) this.planen(g); } });
    const G = this.greifen(s, p, da, w, rollen); if (!trupp || l.length) l.push(...G.l); if (trupp && !l.length) this.menueZiel = null;
    if (!l.length) { if (w.length) gehen(); else this.hinweis('Erst eine Kraft anklicken, dann das Ziel.'); return; }
    if (w.length) l.push({ l: this.alsKette(s, w) ? 'Kette hier aufstellen' : 'Nur hingehen', fn: gehen }); this.menue(px, py, l, G.kopf);
  },
  dauert(s, a, w) { const p = w.find(q => a.rolle.includes(q.rolle)); if (!p) return ''; const n = Runden.runden(s, p, a); return n > 1 ? `, ${n} Runden` : ''; },
  // Erfolgsaussicht neben riskanten Aktionen, gerechnet mit allen, die dafür schon eingeplant sind
  aussicht(s, a, w) {
    const z = a.ziel; if (!z.taeter || a.basis || a.verb || !(a.kurz === 'Überwältigen' || a.kurz.startsWith('Ansprechen, zum'))) return ''; const von = w[0] || Runden.eigene(s).find(q => a.rolle.includes(q.rolle)); if (!von) return ''; const pz = v => ` (${Math.round(Math.min(1, v) * 100)} %)`;
    if (a.kurz === 'Überwältigen') { const m = new Set(w.filter(q => a.rolle.includes(q.rolle))); for (const q of Runden.eigene(s)) if (q.plan.some(c => c.a === a)) m.add(q); return pz(s.wGriff(z, von, Math.max(1, m.size))); }
    const n = new Set([von, ...Runden.eigene(s).filter(q => ['pol', 'bepo', 'sek'].includes(q.rolle) && abst(Runden.endOrt(q), z) < 12 && s.linie(Runden.endOrt(q), z))]).size; return pz(s.wReden(z, n));
  },
  klickSzene(px, py, umsch, doppelt) {
    if (Runden.an(S.drin)) { this.klickPlan(px, py, umsch); return; }
    const s = S.drin.szene, r = $('mitte').getBoundingClientRect(), p = Szenenbild.welt(px, py, r.width, r.height); if (!$('menue').hidden) { this.menueZu(); return; } if (S.drin.phase === 'fertig') return;
    const nah = (l, d) => l.map(a => [a, Math.hypot(a.x - p.x, a.y - p.y)]).filter(q => q[1] < d).sort((a, b) => a[1] - b[1])[0]?.[0];
    const eigen = nah(s.team().filter(a => a.zustand !== 'im Wagen'), Math.max(.8, this.touch ? 18 / Szenenbild.z : 0)), w = [...this.wahl].filter(a => !a.verletzt), hilf = w.length && nah(s.leute.filter(a => a.verletzt && a.koerper), 1);
    if (eigen && !hilf) { if (doppelt) { for (const a of s.team()) if (a.einheit === eigen.einheit) this.wahl.add(a); return; } if (!umsch) this.wahl.clear(); this.wahl.has(eigen) ? this.wahl.delete(eigen) : this.wahl.add(eigen); return; }
    const ps = w.length === 1 && w[0].rolle === 'psch' && w[0].stellung ? w[0] : null; if (ps) { ps.blick = Math.atan2(p.y - ps.y, p.x - ps.x); ps.ruhe = 0; ps.gemeldet = false; return; }
    const rollen = new Set((w.length ? w : s.team()).map(a => a.rolle)), da = s.offen().filter(a => { const z = s.ortVon(a); const sicht = a.ziel.rolle && !a.ziel.zuSehen && a.ziel.lx !== undefined ? { x: a.ziel.lx, y: a.ziel.ly } : z; return Math.hypot(sicht.x - p.x, sicht.y - p.y) < 1.15 && a.rolle.some(r => rollen.has(r)); });
    const gehen = () => { if (this.alsKette(s, w)) { for (const q of Runden.kettenPlaetze(s, w, p.x, p.y, this.quer, this.weite)) s.befehlGehen(q.p, q.x, q.y); return; } const n = w.length; w.forEach((a, i) => { const q = n > 1 ? { x: p.x + ((i % 3) - 1) * .9, y: p.y + Math.floor(i / 3) * .9 } : p; s.befehlGehen(a, s.frei(q.x, q.y) ? q.x : p.x, s.frei(q.x, q.y) ? q.y : p.y); }); };
    const G = this.greifen(s, p, da, w, rollen); if (da.length || G.l.length) { const l = da.sort((a, b) => b.prio - a.prio).map(a => ({ l: a.kurz || a.l, fn: () => this.vergib(a) })); l.push(...G.l); if (w.length) l.push({ l: 'Hierhin gehen', fn: gehen }); const ff = w.filter(a => a.rolle === 'fw'); if (s.brennt && ff.length) l.push({ l: 'Löschen', fn: () => ff.forEach(a => { a.loescht = true; }) }); this.menue(px, py, l, G.kopf); return; }
    if (w.length && s.brennt && w.some(a => a.rolle === 'fw')) { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (s.feuer[(Math.floor(p.y) + j) * s.b + Math.floor(p.x) + i] > 0) { if (!s.flags.schlauch) { this.menue(px, py, [{ l: 'Erst Schlauch aufbauen', fn: () => { const g = s.aufgaben.find(a => a.kurz === 'Schlauch aufbauen' && !a.fertig); if (g) this.vergib(g); } }]); return; } w.filter(a => a.rolle === 'fw').forEach(a => { a.auftrag = null; a.loescht = true; }); return; } }
    if (w.length) gehen();
  },
  klickStadt(px, py) {
    const r = $('mitte').getBoundingClientRect(), pw = o => Stadtbild.px(o.x, o.y, r.width, r.height); let b = null, d = 24;
    for (const e of Spiel.offene()) { const [x, y] = pw(e), q = Math.hypot(x - px, y - 14 - py); if (q < d) { d = q; b = e; } } if (b) { this.tu('einsatz:' + b.id); return; }
    d = 20; let u = null; for (const v of S.einheiten) { const [x, y] = this.uPos(v, r.width, r.height), q = Math.hypot(x - px, y - py); if (q < d) { d = q; u = v; } } if (u && S.gewaehlt && u.status <= 2) { S.auswahl.has(u) ? S.auswahl.delete(u) : S.auswahl.add(u); if (S.gewaehlt.phase === 'vorort') this.nachalarm = S.gewaehlt; } else this.fokusU = u;
  },
  uPos(u, b, h) { const [x, y] = Stadtbild.px(u.x, u.y, b, h); if (u.status === 2 || u.status === 6) return [x + (u.platz % 3) * 28 - 14, y + 12 + Math.floor(u.platz / 3) * 18]; const n = u.status === 4 && u.einsatz ? u.einsatz.einheiten.indexOf(u) : 0; return u.status === 4 ? [x + (n % 4) * 28 - 28, y + 20 + Math.floor(n / 4) * 18] : [x, y - 12]; },
  stadtZeichen(g, b, h, dpr, jetzt) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0); const z = Stadtbild.sicht.z, blink = Math.floor(jetzt / 220) % 2; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const k of KLINIKEN) { const [x, y] = Stadtbild.px(k.x, k.y, b, h); g.fillStyle = '#f2efe6'; g.beginPath(); g.roundRect(x - 7, y - 7, 14, 14, 3); g.fill(); g.fillStyle = '#d8392e'; g.fillRect(x - 1.8, y - 5, 3.6, 10); g.fillRect(x - 5, y - 1.8, 10, 3.6); if (z > .08) { g.font = `600 13px ${SCHRIFT}`; g.fillStyle = '#d9e4ec'; g.fillText(k.n, x, y - 15); } }
    for (const w of WACHEN) { const [x, y] = Stadtbild.px(w.x, w.y, b, h); g.fillStyle = FARBE[w.org]; g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x + 6, y - 1); g.lineTo(x + 6, y + 5); g.lineTo(x - 6, y + 5); g.lineTo(x - 6, y - 1); g.fill(); if (z > .08) { g.font = `600 13px ${SCHRIFT}`; g.fillStyle = '#d9e4ec'; g.fillText(w.n, x, y - 14); } }
    // Fahrtwege
    for (const u of S.einheiten) if (u.weg.length && (u.status === 3 || u.status === 7)) { g.strokeStyle = FARBE[u.org]; g.globalAlpha = .75; g.lineWidth = 2; g.beginPath(); const [x, y] = Stadtbild.px(u.x, u.y, b, h); g.moveTo(x, y); for (const q of u.weg) g.lineTo(...Stadtbild.px(q.x, q.y, b, h)); g.stroke(); g.globalAlpha = 1; }
    for (const e of Spiel.offene()) {
      const [x, y] = Stadtbild.px(e.x, e.y, b, h), ruft = e.phase === 'klingelt', drin = e.szene && (e.szene.fragen.length || e.anfragen.length || (!e.haken && !e.betreten)); const f = ruft ? '#ffd84d' : drin ? '#ff5a48' : '#e9f0f5';
      if (ruft || drin || S.gewaehlt === e) { const w = (jetzt / 900) % 1; g.strokeStyle = f; g.globalAlpha = 1 - w; g.lineWidth = 2; g.beginPath(); g.arc(x, y - 16, 14 + w * 18, 0, 7); g.stroke(); g.globalAlpha = 1; }
      g.fillStyle = f; g.beginPath(); g.arc(x, y - 16, 13, 0, 7); g.fill(); g.beginPath(); g.moveTo(x - 6, y - 6); g.lineTo(x + 6, y - 6); g.lineTo(x, y + 1); g.fill(); g.fillStyle = '#0a1119'; g.font = `700 16px ${SCHRIFT}`; g.fillText(ruft ? '!' : e.T.zeichen, x, y - 15);
    }
    for (const u of [...S.einheiten].sort((a, b) => a.y - b.y)) {
      const [x, y] = this.uPos(u, b, h), an = S.auswahl.has(u); if (x < -20 || y < -20 || x > b + 20 || y > h + 20) continue; const fahrt = u.status === 3 || u.status === 7;
      g.globalAlpha = u.status === 6 ? .35 : u.status === 2 && !an ? .85 : 1; g.fillStyle = an ? '#ffd84d' : '#070c12'; g.beginPath(); g.roundRect(x - 14.5, y - 8.5, 29, 17, 4); g.fill(); g.fillStyle = FARBE[u.org]; g.beginPath(); g.roundRect(x - 13, y - 7, 26, 14, 3); g.fill();
      g.save(); g.translate(x - 11.5, y - 4.8); g.scale(.96, .96); g.fillStyle = '#0a1119'; g.fill(SYMBOL[u.art], 'evenodd'); g.restore(); g.globalAlpha = 1;
      if (fahrt) { g.fillStyle = blink ? '#2f7bff' : '#bcd6ff'; g.beginPath(); g.arc(x - 5, y - 10, 3, 0, 7); g.fill(); g.fillStyle = blink ? '#bcd6ff' : '#2f7bff'; g.beginPath(); g.arc(x + 5, y - 10, 3, 0, 7); g.fill(); }
      if (u === this.fokusU || (z > .12 && u.status !== 2)) { g.font = `600 13px ${SCHRIFT}`; const t = u.name, w = g.measureText(t).width + 10; g.fillStyle = 'rgba(7,12,18,.85)'; g.beginPath(); g.roundRect(x - w / 2, y + 10, w, 18, 4); g.fill(); g.fillStyle = '#e9f0f5'; g.fillText(t, x, y + 19.5); }
    }
  },
};
const SYM_D = {
  fustw: 'M1 9V6.2L5.500 5.400 8.400 2.400H15l3.200 3 4.300.8V9h-2.200a2 2 0 0 0-4 0H7.800a2 2 0 0 0-4 0Z M9.300 3.600 7.500 5.400H11V3.600Z M12.200 3.600V5.400H16.400L14.500 3.600Z',
  nef: 'M1 9V5.500L3 2.200H16.500L19 5.200 22.500 5.900V9h-2.200a2 2 0 0 0-4 0H7.800a2 2 0 0 0-4 0Z M12.500 3.300V5.200H17.300L15.800 3.300Z M6.200 3.200v1.200H5v1.200h1.200v1.200h1.200V5.600h1.200V4.400H7.400V3.200Z',
  rtw: 'M1 9V1.200H15.500V3H19l3.500 3.300V9h-2.200a2 2 0 0 0-4 0H7.800a2 2 0 0 0-4 0Z M16.600 4.100V6.200H20.300L18.200 4.100Z M7 2.600v1.500H5.500v1.500H7v1.500h1.500V5.600H10V4.100H8.500V2.600Z',
  hlf: 'M1 9V1.500H16.500V1H20.500L22.500 5V9h-1.800a2 2 0 0 0-4 0H7.800a2 2 0 0 0-4 0Z M17.700 2.200V5H21.200L19.900 2.200Z M3 3.200V6.500H5.500V3.200Z M6.500 3.200V6.500H9V3.200Z M10 3.200V6.500H12.500V3.200Z',
  grukw: 'M1 9V1.800L2.300 1H17.500L20.300 4.500 22.500 5.300V9h-2.200a2 2 0 0 0-4 0H7.800a2 2 0 0 0-4 0Z M15.800 2.300V4.500H18.900L17.100 2.300Z M3.200 2.500V4.300H6V2.500Z M7.200 2.500V4.300H10V2.500Z M11.200 2.500V4.300H14V2.500Z',
  hund: 'M1 9V6.2L5.5 5.4 8.4 2.4H15l3.2 3 4.3.8V9h-2.2a2 2 0 0 0-4 0H7.800a2 2 0 0 0-4 0Z M10 3.600h1.500l.5.8h2v.8h-.6V6h-.8V5.300h-1.600V6h-.8Z',
  ent: 'M1 9V1.200H15.500V3H19l3.500 3.300V9h-2.200a2 2 0 0 0-4 0H7.800a2 2 0 0 0-4 0Z M8 2.800a1.900 1.900 0 1 0 .01 0Z',
  sek: 'M1 9V2.800L2.800 1.200H17L19.500 4.300 22.500 5.200V9h-2.200a2 2 0 0 0-4 0H7.800a2 2 0 0 0-4 0Z M15 2.500V4.600H18.200L16.500 2.500Z M4 3H12V4.200H4Z',
};

{ // ---------- Eingaben und Schleife ----------
  const bild = $('bild'), g = bild.getContext('2d'); let b = 0, h = 0, dpr = 1, letzt = performance.now(), uiT = 0, rahmen = null, zuletztKlick = 0, klickX = 0, klickY = 0, zeiger = new Map(), spreiz = 0, bildT = 0;
  const messen = () => { const r = $('mitte').getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); if (r.width !== b || r.height !== h) { const erst = !b; b = r.width; h = r.height; bild.width = Math.round(b * dpr); bild.height = Math.round(h * dpr); if (erst) Stadtbild.einpassen(b, h); else Stadtbild.min = Math.min(b / 16500, h / 20500) * .8; Stadtbild.alt = true; } };
  const ro = new ResizeObserver(messen); ro.observe($('mitte'));
  document.addEventListener('pointerdown', e => { UI.druckt = !!e.target.closest('button,input,label'); }, true);
  for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, () => setTimeout(() => { UI.druckt = false; }, 0), true);
  document.addEventListener('click', e => { const k = e.target.closest('[data-a]'); if (!k || k.disabled) return; UI.umsch = e.shiftKey; UI.druckt = false; UI.tu(k.dataset.a); if (S.drin && e.detail) bild.focus({ preventScroll: true }); UI.alles(); if (k.type === 'checkbox') UI.letzte.clear(); });
  const ort = e => { const r = bild.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  bild.addEventListener('pointerleave', () => { UI.zelle = null; });
  bild.addEventListener('contextmenu', e => e.preventDefault());
  bild.addEventListener('pointerdown', e => { UI.touch = e.pointerType === 'touch'; if (UI.reiter && UI.handy()) UI.reiter = ''; bild.setPointerCapture(e.pointerId); const [x, y] = ort(e); zeiger.set(e.pointerId, [x, y]); UI.zieh = { x, y, sx: x, sy: y, weit: false, mitte: e.button > 0 || e.altKey || e.pointerType === 'touch', rechts: e.button === 2 }; if (zeiger.size === 2) { const [p, q] = [...zeiger.values()]; spreiz = Math.hypot(p[0] - q[0], p[1] - q[1]); UI.zieh.weit = true; } });
  bild.addEventListener('pointermove', e => {
    const [x, y] = ort(e), z = UI.zieh; if (zeiger.has(e.pointerId)) zeiger.set(e.pointerId, [x, y]);
    if (S.drin) { const p = Szenenbild.welt(x, y, b, h); UI.zelle = e.pointerType === 'touch' ? null : p; UI.ueber = S.drin.szene.team().find(a => Math.hypot(a.x - p.x, a.y - p.y) < .8) || null; }
    if (!z) return;
    if (zeiger.size === 2) { const [p, q] = [...zeiger.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); zoom(d / (spreiz || d), (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); spreiz = d; z.x = x; z.y = y; return; }
    if (Math.hypot(x - z.sx, y - z.sy) > (UI.touch ? 9 : 5)) z.weit = true; if (!z.weit) return;
    if (!S.drin) { const s = Stadtbild.sicht; s.x -= (x - z.x) / s.z; s.y -= (y - z.y) / s.z; Stadtbild.alt = true; } else if (z.mitte) { Szenenbild.x -= (x - z.x) / Szenenbild.z; Szenenbild.y -= (y - z.y) / Szenenbild.z; } else rahmen = [z.sx, z.sy, x, y];
    z.x = x; z.y = y;
  });
  const los = e => {
    const z = UI.zieh; zeiger.delete(e.pointerId); if (!z) return; if (zeiger.size) return; UI.zieh = null; const [x, y] = ort(e);
    if (rahmen && S.drin && e.pointerType !== 'touch') { const p = Szenenbild.welt(Math.min(rahmen[0], rahmen[2]), Math.min(rahmen[1], rahmen[3]), b, h), q = Szenenbild.welt(Math.max(rahmen[0], rahmen[2]), Math.max(rahmen[1], rahmen[3]), b, h); if (!e.shiftKey) UI.wahl.clear(); for (const a of S.drin.szene.team()) if (a.zustand !== 'im Wagen' && a.x > p.x && a.x < q.x && a.y > p.y && a.y < q.y) UI.wahl.add(a); rahmen = null; UI.menueZu(); UI.alles(); return; }
    rahmen = null; if (z.weit || S.phase !== 'dienst') return; if (z.rechts) { if (Runden.steht(S.drin)) { UI.menueZu(); UI.tu('pzurueck'); UI.alles(); } return; } const jetzt = performance.now(), dop = jetzt - zuletztKlick < 320 && Math.hypot(x - klickX, y - klickY) < 8; zuletztKlick = jetzt; klickX = x; klickY = y; if (S.drin) UI.klickSzene(x, y, e.shiftKey, dop); else UI.klickStadt(x, y); UI.alles();
  };
  bild.addEventListener('pointerup', los); bild.addEventListener('pointercancel', e => { zeiger.delete(e.pointerId); UI.zieh = null; rahmen = null; });
  function zoom(f, x, y) {
    if (S.drin) { UI.menueZu(); if (f < 1 && Szenenbild.zoom <= 1.001) { UI.rausZoom = (UI.rausZoom || 0) + (1 - f); if (UI.rausZoom > (UI.touch ? .7 : .35)) { UI.rausZoom = 0; Spiel.raus(); UI.alles(); } return; } UI.rausZoom = 0; const v = Szenenbild.welt(x, y, b, h); Szenenbild.zoom = klemme(Szenenbild.zoom * f, 1, UI.handy() ? 6 : 3); Szenenbild.mass(b, h); const n = Szenenbild.welt(x, y, b, h); Szenenbild.x += v.x - n.x; Szenenbild.y += v.y - n.y; return; }
    if (f > 1 && Stadtbild.sicht.z > .5) { const e = Spiel.offene().find(e => { const [ex, ey] = Stadtbild.px(e.x, e.y, b, h); return e.szene && Math.hypot(ex - x, ey - y) < 160; }); if (e) { Spiel.rein(e, !e.haken); UI.alles(); return; } }
    Stadtbild.zoomen(f, x, y, b, h);
  }
  bild.addEventListener('wheel', e => { e.preventDefault(); const [x, y] = ort(e); zoom(Math.exp(-klemme(e.deltaY, -60, 60) * (e.ctrlKey ? .012 : .0035)), x, y); }, { passive: false });
  document.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.r; if (!k) return; P[k] = +e.target.value; for (const q of REGLER) for (const r of q.l) if (r.id === k) $('rw-' + k).textContent = r.f(P[k]); Regler.sichern(); });
  document.addEventListener('keydown', e => {
    if (UI.regler) { if (e.key === 'Escape') { UI.tu('regler'); UI.alles(); } return; } if (S.phase !== 'dienst') return;
    if (Runden.an(S.drin)) {
      if ((e.code === 'Space' || e.key === 'Enter') && !e.target.closest('button,input')) { e.preventDefault(); if (Runden.steht(S.drin)) UI.ausfuehren(); else Runden.halt(S.drin.szene, 'Angehalten.'); UI.alles(); return; }
      if (e.key === 'Tab') { e.preventDefault(); UI.naechsteKraft(); UI.alles(); return; }
      if (e.key === 'Backspace') { e.preventDefault(); UI.tu('pzurueck'); UI.alles(); return; }
    }
    if (e.code === 'Space' && !e.target.closest('button,input')) { e.preventDefault(); S.vorher = S.tempo || S.vorher || 1; S.tempo = S.tempo ? 0 : S.vorher; }
    else if (e.key === 'Escape') { if (!$('menue').hidden) UI.menueZu(); else if (UI.wahl.size) UI.wahl.clear(); else Spiel.raus(); }
    else if (S.drin && e.key.startsWith('Arrow')) { const d = 2; Szenenbild.x += e.key === 'ArrowLeft' ? -d : e.key === 'ArrowRight' ? d : 0; Szenenbild.y += e.key === 'ArrowUp' ? -d : e.key === 'ArrowDown' ? d : 0; e.preventDefault(); return; }
    else if (e.key === 'r' && S.drin && !e.metaKey && !e.ctrlKey) UI.quer = !UI.quer;
    else if (e.key === '1' || e.key === '2') S.tempo = +e.key; else if (e.key === 'a' && S.drin && !e.metaKey && !e.ctrlKey) S.drin.szene.team().forEach(p => p.zustand !== 'im Wagen' && UI.wahl.add(p)); else return; UI.alles();
  });
  function runde(jetzt) {
    requestAnimationFrame(runde); if (document.hidden) { letzt = jetzt; return; }
    // Stadt mit 30, Einsatz mit 60 Bildern je Sekunde; Pause zeichnet nur noch selten
    const min = S.phase !== 'dienst' ? 90 : S.drin ? 14 : UI.zieh ? 14 : 31; if (jetzt - bildT < min) return; bildT = jetzt; const dt = Math.min(.1, (jetzt - letzt) / 1000); letzt = jetzt; if (!b) messen(); if (!b) return;
    if (!UI.regler) Spiel.takt(dt); if (UI.sprungE && UI.sprungE.szene) { const e = UI.sprungE; UI.sprungE = null; if (S.phase === 'dienst' && !S.drin) Spiel.rein(e, true); }
    for (const a of UI.wahl) if (!S.drin || a.verletzt || !S.drin.szene.leute.includes(a)) UI.wahl.delete(a);
    if (S.drin) { Szenenbild.zeichnen(g, b, h, dpr, jetzt); if (rahmen) { g.setTransform(dpr, 0, 0, dpr, 0, 0); g.strokeStyle = '#fff'; g.lineWidth = 1; g.strokeRect(rahmen[0], rahmen[1], rahmen[2] - rahmen[0], rahmen[3] - rahmen[1]); } } else { Stadtbild.zeichnen(g, b, h, dpr, jetzt); UI.stadtZeichen(g, b, h, dpr, jetzt); }
    uiT -= dt; if (uiT <= 0) { uiT = .2; UI.alles(); }
  }
  Regler.laden(); UI.stand0 = Spiel.laden(); if (!UI.stand0) Spiel.neu();
  S.einheiten = []; messen(); UI.alles(); document.fonts?.ready.then(() => { Stadtbild.alt = true; }); requestAnimationFrame(runde);
}
