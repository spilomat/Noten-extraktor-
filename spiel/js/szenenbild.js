'use strict';
// Zeichnet die Einsatzstelle flach von oben. Keine Schatten, keine Effekte, aber Nebel über allem, was niemand sieht.

const Szenenbild = {
  z: 20, x: 23, y: 14, minZ: 10, nebel: null, basis: null, basisZ: 0, basisSzene: null, basisTueren: '',
  start(s) { this.s = s; this.basisSzene = null; this.zoom = s.demo ? 1 : 1.28; this.nahZ = UI.handy(); this.x = s.b / 2; this.y = s.h / 2 + 1; if (this.nahZ) { const w = s.wagen[0]; this.x = w ? w.zx : s.b / 2; this.y = 18; } },
  mass(b, h) { const oben = 0, m = this.minZ = Math.min(b / this.s.b, (h - oben) / this.s.h); if (this.nahZ) { this.nahZ = false; this.zoom = klemme(23 / m, 1, 6); } this.z = m * this.zoom; const hw = b / 2 / this.z, hh = h / 2 / this.z; this.x = hw * 2 >= this.s.b ? this.s.b / 2 : klemme(this.x, hw, this.s.b - hw); const o = 56 / this.z, u = 0; this.y = hh * 2 >= this.s.h + o + u ? this.s.h / 2 + (u - o) / 2 : klemme(this.y, hh - o, this.s.h - hh + u); },
  px(x, y, b, h) { return [(x - this.x) * this.z + b / 2, (y - this.y) * this.z + h / 2]; },
  welt(px, py, b, h) { return { x: (px - b / 2) / this.z + this.x, y: (py - h / 2) / this.z + this.y }; },
  farben: { '.': '#5c7a45', ',': '#a3a199', '=': '#4a4e55', '_': '#c9a877', 'T': '#5c7a45', 'h': null, 'X': '#c9a877', 'D': '#c9a877', '#': '#1d2127', 'o': '#1d2127' },

  schneeF: { '.': '#dfe6ea', ',': '#c6ced3', '=': '#8f979d', 'T': '#dfe6ea' },
  basisZeichnen(dpr) {
    const s = this.s, m = s.m, c = this.basis = this.basis || document.createElement('canvas'), q = Math.min(48, Math.ceil(this.z * dpr)); c.width = s.b * q; c.height = s.h * q;
    const g = c.getContext('2d'); g.setTransform(q, 0, 0, q, 0, 0);
    const raum = (x, y) => m.raeume.find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h), bodenF = { Bad: '#a9c1c6', Küche: '#cdbfa4', Flur: '#bfa079', Lager: '#a7a59d', Büro: '#b9b3a2', Verkaufsraum: '#d3d0c6', Kinderzimmer: '#d2b98c' };
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.b; x++) { let z = m.z[y][x]; const r = raum(x, y); let f = m.schnee && !r && this.schneeF[z] || this.farben[z] || (r ? '#c9a877' : '#4a4e55'); if (r && r.n !== 'Parkplatz' && z !== '#' && z !== 'o') f = bodenF[r.n] || '#c9a877'; if ((z === 'h' || z === 'T') && !r) f = m.schnee ? this.schneeF[m.grund || '.'] : this.farben[m.grund || '.']; if (r && r.n === 'Parkplatz' && z === 'h') f = '#4a4e55'; g.fillStyle = f; g.fillRect(x, y, 1.03, 1.03); }
    // Dielen und Fliesen
    g.lineWidth = .03; for (const r of m.raeume) { if (r.n === 'Parkplatz') continue; g.strokeStyle = 'rgba(0,0,0,.09)'; g.beginPath(); for (let y = r.y + 1; y < r.y + r.h; y++) { g.moveTo(r.x, y); g.lineTo(r.x + r.w, y); } if (/Bad|Küche|Verkauf/.test(r.n)) for (let x = r.x + 1; x < r.x + r.w; x++) { g.moveTo(x, r.y); g.lineTo(x, r.y + r.h); } g.stroke(); }
    for (const d of m.deko) this.ding(g, d);
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.b; x++) if (m.z[y][x] === 'o') { const quer = m.z[y][x - 1] === '#' || m.z[y][x - 1] === 'o' || m.z[y][x + 1] === '#' ; g.fillStyle = '#9fd3e6'; quer && m.z[y - 1]?.[x] !== '#' ? g.fillRect(x, y + .34, 1, .32) : g.fillRect(x + .34, y, .32, 1); }
    this.basisZ = q; this.basisSzene = s; this.basisN = m.deko.length; this.basisS = !!m.schnee;
  },
  ding(g, d) {
    const { x, y, w, h } = d, R = (f, a, b, c, e, r = .08) => { g.fillStyle = f; g.beginPath(); g.roundRect(a, b, c, e, r); g.fill(); };
    switch (d.art) {
      case 'baum': g.fillStyle = '#2f5a34'; g.beginPath(); for (let i = 0; i < 7; i++) { const a = i * .9; g.moveTo(x, y); g.arc(x + Math.cos(a) * .75, y + Math.sin(a) * .75, .72, 0, 7); } g.fill(); g.fillStyle = '#3f7443'; g.beginPath(); g.arc(x - .2, y - .2, .75, 0, 7); g.fill(); break;
      case 'mittelstreifen': g.fillStyle = '#d9d6c8'; for (let i = 0; i < w; i += 4) g.fillRect(i, y, 2, .16); break;
      case 'linie': g.fillStyle = '#c8c8c0'; g.fillRect(x, y, w, h); break;
      case 'auto': this.auto(g, x + w / 2, y + h / 2, w > h ? Math.PI / 2 : 0, Math.min(w, h), Math.max(w, h), d.farbe); break;
      case 'bett': R('#7d5b3c', x, y, w, h); R('#e9e4d8', x + .1, y + .1, w - .2, h - .2); R('#5f7ea6', x + .1, y + .9, w - .2, h - 1, .1); R('#fff', x + .3, y + .2, Math.min(1, w / 2 - .4), .5, .1); if (w > 2.95) R('#fff', x + w - 1.3, y + .2, 1, .5, .1); break;
      case 'sofa': R('#7a4a45', x, y, w, h, .2); R('#96605a', x + .5, y + .3, w - .6, h - .6, .12); break;
      case 'tisch': R('#7d5b3c', x, y, w, h, .1); R('#92704c', x + .1, y + .1, w - .2, h - .2, .1); break;
      case 'schrank': R('#6a4c31', x, y, w, h); g.strokeStyle = '#4d3621'; g.lineWidth = .05; g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); g.stroke(); break;
      case 'wanne': R('#e8ecec', x, y, w, h, .3); R('#9cc6d4', x + .2, y + .2, w - .4, h - .4, .3); break;
      case 'teppich': R('#a5574a', x, y, w, h, .05); R('#b96b5c', x + .25, y + .25, w - .5, h - .5, .05); break;
      case 'zeile': R('#8d9196', x, y, w, h, .05); R('#3b3f45', x + .6, y + .12, .9, .56, .05); R('#c6cbd0', x + 2.4, y + .15, .9, .5, .15); break;
      case 'theke': R('#6a4c31', x, y, w, h); R('#8a6845', x + .15, y + .15, w - .3, h - .3); R('#2e3338', x + .5, y + .6, .9, .7); break;
      case 'regal': R('#4c4f54', x, y, w, h, .03); { const f = ['#b5483f', '#c99b3b', '#3f74a8', '#5c8a55', '#d8d3c4']; const l = w > h; for (let i = .1, n = 0; i < (l ? w : h) - .3; i += .5, n++) { R(f[n % 5], l ? x + i : x + .12, l ? y + .12 : y + i, l ? .38 : .33, l ? .33 : .38, .03); R(f[(n + 2) % 5], l ? x + i : x + .55, l ? y + .55 : y + i, l ? .38 : .33, l ? .33 : .38, .03); } } break;
      case 'busch': g.fillStyle = '#35603a'; g.beginPath(); for (let i = 0; i < 6; i++) { const q = x + w * (.15 + .14 * i), v = y + h * (.35 + (i % 2) * .3); g.moveTo(q, v); g.arc(q, v, h * .32, 0, 7); } g.fill(); break;
      case 'teich': g.fillStyle = '#7f9a5f'; g.beginPath(); g.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, 7); g.fill(); g.fillStyle = '#4f93b3'; g.beginPath(); g.ellipse(x + w / 2, y + h / 2, w / 2 - .4, h / 2 - .4, 0, 0, 7); g.fill(); break;
      case 'rutsche': R('#c94f3d', x, y, w, h, .1); R('#e8b04a', x + .3, y + .3, w - .6, .4, .1); break;
      case 'sand': R('#cdb98a', x, y, w, h, .5); break;
      case 'zelt': g.fillStyle = '#c77b3a'; g.fillRect(x, y, w, h); g.fillStyle = '#a8622b'; g.fillRect(x, y + h / 2, w, h / 2); break;
      case 'feuerstelle': g.fillStyle = '#6d6f72'; g.beginPath(); g.arc(x + .5, y + .5, .5, 0, 7); g.fill(); g.fillStyle = '#2b2522'; g.beginPath(); g.arc(x + .5, y + .5, .3, 0, 7); g.fill(); break;
      case 'holz': for (let i = 0; i < 3; i++) R(i % 2 ? '#7d5b3c' : '#94704b', x, y + i * h / 3, w, h / 3 - .04, .1); break;
      case 'kiste': R('#8f7348', x, y, w, h, .04); g.strokeStyle = '#6b5433'; g.lineWidth = .08; g.strokeRect(x + .15, y + .15, w - .3, h - .3); break;
      case 'riesenrad': { const c = x + w / 2, q = y + h / 2, l = h / 2; g.strokeStyle = '#d7dde2'; g.lineWidth = .18; g.beginPath(); g.arc(c, q, l - .3, 0, 7); for (let i = 0; i < 8; i++) { const v = i * Math.PI / 4; g.moveTo(c, q); g.lineTo(c + Math.cos(v) * (l - .3), q + Math.sin(v) * (l - .3)); } g.stroke(); for (let i = 0; i < 8; i++) { const v = i * Math.PI / 4; g.fillStyle = ['#c94f3d', '#e8b04a', '#4f93b3', '#5c8a4a'][i % 4]; g.beginPath(); g.arc(c + Math.cos(v) * (l - .3), q + Math.sin(v) * (l - .3), .5, 0, 7); g.fill(); } break; }
      case 'zelt2': for (let i = 0; i < w; i++) R(i % 2 ? '#e9e4d8' : '#3f74a8', x + i, y, 1.02, h, 0); break;
      case 'karussell': { const c = x + w / 2, q = y + h / 2; for (let i = 0; i < 10; i++) { g.fillStyle = i % 2 ? '#e9e4d8' : '#b5483f'; g.beginPath(); g.moveTo(c, q); g.arc(c, q, Math.min(w, h) / 2, i * Math.PI / 5, (i + 1) * Math.PI / 5); g.fill(); } break; }
      case 'bude': for (let i = 0; i < w - .1; i += .6) R(Math.round(i / .6) % 2 ? '#e9e4d8' : d.farbe, x + i, y, .61, h, 0); break;
      case 'tor': R('#5d6b79', x, y + .2, w, .6, .05); for (let i = .5; i < w; i += 1) R('#c9ced3', x + i - .06, y, .12, 1, 0); break;
      case 'rasenbild': R('#3f7443', x, y, w, h - .2, .1); g.strokeStyle = '#ffffffaa'; g.lineWidth = .08; g.strokeRect(x + .3, y + .2, w - .6, h - .7); break;
      case 'bombe': R('#5b5f45', x, y + .15, w, h - .3, .3); R('#3c402d', x + w - .4, y, .4, h, .05); break;
      case 'grube': R('#7a5c3d', x, y, w, h, .5); R('#5e452d', x + .4, y + .4, w - .8, h - .8, .4); break;
      case 'bus': R('#d9a52b', x, y, w, h, .2); for (let i = .6; i < w - 1; i += 1.5) R('#1b2430', x + i, y + .2, 1.1, h - .4, .1); break;
      case 'stamm': R('#6b4c30', x, y + h * .3, w, h * .4, .15); g.fillStyle = '#3f7443'; g.beginPath(); for (let i = 0; i < 5; i++) { const q = x + w * .62 + i * w * .08, v = y + h * (.25 + (i % 2) * .5); g.moveTo(q, v); g.arc(q, v, .8, 0, 7); } g.fill(); break;
      case 'pfuetze': g.fillStyle = d.farbe || '#2b2d33'; g.beginPath(); g.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, 7); g.fill(); break;
      case 'platten': g.strokeStyle = 'rgba(0,0,0,.1)'; g.lineWidth = .04; g.beginPath(); for (let i = 0; i <= w; i += 2) { g.moveTo(x + i, y); g.lineTo(x + i, y + h); } for (let j = 0; j <= h; j += 2) { g.moveTo(x, y + j); g.lineTo(x + w, y + j); } g.stroke(); break;
      case 'buehne': R('#3a2f28', x, y, w, h, .1); R('#6b5545', x + .2, y + .2, w - .4, h - .4, .05); g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = .05; g.beginPath(); for (let j = 1; j < h; j++) { g.moveTo(x + .2, y + j); g.lineTo(x + w - .2, y + j); } g.stroke(); R('#17191d', x + .4, y + .4, 1, 1); R('#17191d', x + .4, y + h - 1.4, 1, 1); R('#c9ced3', x + w / 2 + .2, y + h / 2 - .12, .9, .24, .1); break;
      case 'kiosk': R('#8c3b2e', x, y, w, h, .1); for (let i = 0; i < w - .3; i += .8) R('#e9e4d8', x + .2 + i, y + .15, .4, h - .3, .02); break;
      case 'brunnen': g.fillStyle = '#7d8288'; g.beginPath(); g.arc(x + w / 2, y + h / 2, w / 2, 0, 7); g.fill(); g.fillStyle = '#6fb0cc'; g.beginPath(); g.arc(x + w / 2, y + h / 2, w / 2 - .35, 0, 7); g.fill(); g.fillStyle = '#a4aab0'; g.beginPath(); g.arc(x + w / 2, y + h / 2, .5, 0, 7); g.fill(); break;
      case 'bank': R('#7d5b3c', x, y + .2, w, .55, .06); g.fillStyle = '#5d432b'; g.fillRect(x, y + .44, w, .06); break;
      case 'rucksack': R('#23262b', x, y, w, h, .18); R('#b5483f', x + .15, y + .3, w - .3, .1, .03); break;
      case 'tonne': R('#2d3a33', x, y, w, h, .1); R('#3f5247', x + .1, y + .1, w - .2, h - .3, .08); break;
    }
  },
  auto(g, x, y, w, b, l, f, extra) {
    g.save(); g.translate(x, y); g.rotate(w); const R = (c, a, e, q, r, k = .1) => { g.fillStyle = c; g.beginPath(); g.roundRect(a, e, q, r, k); g.fill(); };
    R('#17191c', -b / 2 - .06, -l / 2 + .6, b + .12, .8); R('#17191c', -b / 2 - .06, l / 2 - 1.4, b + .12, .8); R(f, -b / 2, -l / 2, b, l, .32); R('#1f2a33', -b / 2 + .18, -l / 2 + 1.05, b - .36, .75, .12); R('#1f2a33', -b / 2 + .2, l / 2 - 1.05, b - .4, .5, .1); R('#f3ecc4', -b / 2 + .12, -l / 2 + .04, .4, .18, .05); R('#f3ecc4', b / 2 - .52, -l / 2 + .04, .4, .18, .05); if (extra) extra(R); g.restore();
  },
  wagen(g, w, t) {
    const a = w.einheit.art, blink = Math.floor(t * 3) % 2, gross = a === 'hlf', l = WAGEN_L[a], b = { fustw: 1.9, nef: 1.9, rtw: 2.2, hlf: 2.4, sek: 2.1, grukw: 2.1, hund: 1.9, ent: 2.2 }[a];
    const farbe = { fustw: '#dfe5ea', nef: '#e8443a', rtw: '#f1ede2', hlf: '#c5281f', sek: '#2a2f36', grukw: '#c9d2da', hund: '#c9d2da', ent: '#5f6b52' }[a];
    this.auto(g, w.x, w.y, Math.PI / 2, b, l, farbe, R => {
      if (a === 'fustw') { R('#1f5fb0', -b / 2, -l / 2 + .95, b, .1, 0); R('#1f5fb0', -b / 2, .1, .28, 1.6, 0); R('#1f5fb0', b / 2 - .28, .1, .28, 1.6, 0); }
      if (a === 'grukw') { R('#1f5fb0', -b / 2, -l / 2 + 2.5, b, .28, 0); R('#1f5fb0', -b / 2, -l / 2 + 2.5, .3, 2.8, 0); R('#1f5fb0', b / 2 - .3, -l / 2 + 2.5, .3, 2.8, 0); for (let i = 0; i < 3; i++) R('#9aa5ae', -.5, -.1 + i * .8, 1, .4, .06); }
      if (a === 'rtw') { R('#e8443a', -b / 2, .2, b, .5, 0); R('#e8443a', -.12, 1, .24, 1.2, 0); R('#e8443a', -.6, 1.48, 1.2, .24, 0); }
      if (a === 'nef') { R('#f3e03b', -b / 2, .3, b, .35, 0); }
      if (gross) { R('#8a8f95', -.75, -1, .3, 4.2, 0); R('#8a8f95', .45, -1, .3, 4.2, 0); for (let i = 0; i < 6; i++) R('#8a8f95', -.75, -.8 + i * .7, 1.5, .12, 0); R('#f3e03b', -b / 2, 3.2, b, .2, 0); }
      const y = a === 'hlf' ? -l / 2 + 2 : -l / 2 + 2; R(blink ? '#2f7bff' : '#0f2c5c', -b / 2 + .25, y, .55, .3, .05); R(blink ? '#0f2c5c' : '#2f7bff', b / 2 - .8, y, .55, .3, .05);
    });
  },
  // Figur von oben: Füße, Schultern, Kopf
  figur(g, a, t) {
    const k = a.klein ? .72 : 1, r = a.rolle, liegt = a.zustand === 'liegt';
    const F = { pol: ['#1d3f77', '#132a50', '#e8c79f'], bepo: ['#22406b', '#0f2038', '#e9eef2'], hf: ['#1d3f77', '#132a50', '#e8c79f'], ent: ['#59623f', '#3d452b', '#8f9a6c'], sek: ['#2b3038', '#14171b', '#3a4049'], psch: ['#4d5340', '#2c3024', '#5b624c'], rd: ['#d8392e', '#f1ede2', '#e8c79f'], na: ['#f08a1f', '#fff3d9', '#e8c79f'], fw: ['#23262d', '#d9c43a', '#d8d3b8'] }[r] || [a.farbe, a.farbe, '#e8c79f'];
    g.save(); g.translate(a.x, a.y); g.rotate(a.blick + Math.PI / 2); g.scale(1.28 * k, 1.28 * k);
    if (liegt) { g.fillStyle = F[1]; g.beginPath(); g.roundRect(-.2, .1, .4, .85, .1); g.fill(); }
    else if (a.weg.length) { const s = Math.sin(t * 11 + a.id) * .18; g.fillStyle = '#17191c'; g.beginPath(); g.ellipse(-.15, s, .09, .16, 0, 0, 7); g.ellipse(.15, -s, .09, .16, 0, 0, 7); g.fill(); }
    // Arme
    g.strokeStyle = F[0]; g.lineWidth = .15; g.lineCap = 'round'; g.beginPath();
    if (a.aufgegeben && !a.gesichert) { g.moveTo(-.32, 0); g.lineTo(-.42, -.4); g.moveTo(.32, 0); g.lineTo(.42, -.4); }
    else if (a.zustand === 'gefesselt') { g.moveTo(-.32, 0); g.lineTo(-.06, .28); g.moveTo(.32, 0); g.lineTo(.06, .28); }
    else if (r === 'sek' || r === 'psch' || a.waffe && !a.gesichert || a.tut > 0) { g.moveTo(-.32, 0); g.lineTo(-.04, -.38); g.moveTo(.32, 0); g.lineTo(.08, -.36); }
    else { g.moveTo(-.34, 0); g.lineTo(-.36, .14); g.moveTo(.34, 0); g.lineTo(.36, .14); } g.stroke();
    if (r === 'sek' || r === 'psch' || a.waffe === 'pistole' && !a.gesichert) { g.strokeStyle = '#0c0d0f'; g.lineWidth = .09; g.beginPath(); g.moveTo(.02, -.25); g.lineTo(.02, r === 'psch' ? -1.05 : r === 'sek' ? -.72 : -.55); g.stroke(); }
    if (a.waffe === 'messer' && !a.gesichert) { g.strokeStyle = '#e7edf2'; g.lineWidth = .07; g.beginPath(); g.moveTo(.06, -.35); g.lineTo(.06, -.68); g.stroke(); }
    g.fillStyle = F[0]; g.beginPath(); g.ellipse(0, 0, .4, .23, 0, 0, 7); g.fill();
    g.fillStyle = F[1]; if (r === 'pol' || r === 'hf') g.fillRect(-.3, .05, .6, .07); if (r === 'rd' || r === 'na') g.fillRect(-.36, .0, .72, .08); if (r === 'fw') { g.fillRect(-.34, .06, .68, .06); g.fillStyle = '#c9a12a'; g.fillRect(-.12, .08, .24, .2); }
    g.fillStyle = r === 'ziv' ? a.haar : r === 'rd' || r === 'na' ? '#4a3524' : F[1] === '#d9c43a' ? '#e6dfb0' : F[1]; g.beginPath(); g.arc(0, -.02, .19, 0, 7); g.fill();
    if (r === 'ziv' || r === 'rd' || r === 'na') { g.fillStyle = F[2]; g.beginPath(); g.arc(0, -.12, .11, 0, 7); g.fill(); }
    if (r === 'bepo') { g.fillStyle = '#e9eef2'; g.beginPath(); g.arc(0, -.02, .2, 0, 7); g.fill(); g.fillStyle = '#2f7bff'; g.fillRect(-.2, .0, .4, .07); if (!liegt) { g.strokeStyle = '#a9d4f5'; g.lineWidth = .1; g.beginPath(); g.arc(0, .06, .52, -2.35, -.8); g.stroke(); } }
    if (r === 'hf' && !liegt) { g.fillStyle = '#5a3d25'; g.beginPath(); g.ellipse(.62, .1, .13, .34, 0, 0, 7); g.fill(); g.beginPath(); g.arc(.62, -.28, .13, 0, 7); g.fill(); g.fillStyle = '#2b211b'; g.beginPath(); g.arc(.62, -.36, .06, 0, 7); g.fill(); }
    if (r === 'pol' || r === 'hf') { g.fillStyle = '#eef2f5'; g.beginPath(); g.arc(0, -.02, .1, 0, 7); g.fill(); }
    g.restore();
  },
  nebelZeichnen(g, x0, y0) {
    const s = this.s, B = s.b * 2, H = s.h * 2; if (!this.nebel) { this.nebel = document.createElement('canvas'); this.nebel.width = B; this.nebel.height = H; this.nb = this.nebel.getContext('2d'); this.nd = this.nb.createImageData(B, H); this.alpha = new Float32Array(B * H).fill(1); }
    if (this.nebelS !== s) { this.nebelS = s; this.alpha.fill(1); for (let i = 0; i < B * H; i++) this.alpha[i] = s.gesehen[i] ? .55 : 1; }
    const d = this.nd.data, a = this.alpha; for (let i = 0; i < B * H; i++) { const z = s.sichtbar[i] ? 0 : s.gesehen[i] ? .56 : 1; a[i] += (z - a[i]) * .3; const k = i * 4; d[k] = 7; d[k + 1] = 12; d[k + 2] = 18; d[k + 3] = a[i] * 252; }
    this.nb.putImageData(this.nd, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(this.nebel, x0, y0, s.b * this.z, s.h * this.z);
  },
  // Felder auf allem, was begehbar ist
  raster(g, s) {
    const schl = s.wagen.length + '|' + s.wagen.map(w => w.zx).join(); if (this.rasterS !== s || this.rasterK !== schl) { this.rasterS = s; this.rasterK = schl; const p = this.rasterP = new Path2D(); for (let y = 0; y < s.h; y++) for (let x = 0; x < s.b; x++) if (s.frei(x, y) || s.zelle(x, y) === 'D') p.rect(x + .04, y + .04, .92, .92); }
    g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = .035; g.stroke(this.rasterP);
  },
  // Reichweite der gewählten Kraft und das Feld unter der Maus
  reichweite(g, s) {
    const w = [...UI.wahl].filter(a => !a.verletzt); if (UI.alsKette(s, w)) { this.kettenBild(g, s, w); return; } const p = w.length === 1 ? w[0] : null; if (!p || !Runden.eigene(s).includes(p)) return; const l = p.plan[p.plan.length - 1]; if (l && l.art === 'stellung' || p.stellung && !p.plan.length) return;
    const weit = Runden.reichweite(s, p), F = Runden.feld(s, p, Runden.endOrt(p));
    if (isFinite(weit)) {
      const voll = Runden.belegt(s, p), innen = (x, y) => x >= 0 && y >= 0 && x < s.b && y < s.h && F.T[y * s.b + x] <= weit + .01; g.fillStyle = 'rgba(86,170,255,.27)';
      for (let y = 0; y < s.h; y++) for (let x = 0; x < s.b; x++) if (innen(x, y) && !voll.has(y * s.b + x)) g.fillRect(x + .05, y + .05, .9, .9);
      g.strokeStyle = '#7fc0ff'; g.lineWidth = .09; g.beginPath(); for (let y = 0; y < s.h; y++) for (let x = 0; x < s.b; x++) if (innen(x, y)) { if (!innen(x - 1, y)) { g.moveTo(x, y); g.lineTo(x, y + 1); } if (!innen(x + 1, y)) { g.moveTo(x + 1, y); g.lineTo(x + 1, y + 1); } if (!innen(x, y - 1)) { g.moveTo(x, y); g.lineTo(x + 1, y); } if (!innen(x, y + 1)) { g.moveTo(x, y + 1); g.lineTo(x + 1, y + 1); } } g.stroke();
    }
    const z = UI.zelle; if (!z || !$('menue').hidden) return; const x = Math.floor(z.x), y = Math.floor(z.y); if (x < 0 || y < 0 || x >= s.b || y >= s.h || !s.frei(x, y)) return; const nein = Runden.pruefeFeld(s, p, x, y);
    if (!nein) { g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = .08; g.beginPath(); const o = Runden.endOrt(p); g.moveTo(o.x, o.y); for (const q of Runden.pfad(F, y * s.b + x)) g.lineTo(q.x, q.y); g.stroke(); }
    g.strokeStyle = nein ? '#ff5a48' : '#ffffff'; g.lineWidth = .1; g.strokeRect(x + .05, y + .05, .9, .9);
  },
  // Vorschau der Kette unter der Maus
  kettenBild(g, s, w) {
    const z = UI.zelle; if (!z || !$('menue').hidden || z.x < 0 || z.y < 0 || z.x >= s.b || z.y >= s.h) return; const schl = [Math.floor(z.x), Math.floor(z.y), UI.quer, UI.weite, s.t, w.map(p => p.id + ':' + p.plan.length).join()].join('|');
    if (this.kS !== schl) { this.kS = schl; this.kL = Runden.kettenPlaetze(s, w, z.x, z.y, UI.quer, UI.weite); } g.strokeStyle = '#ffffff'; g.fillStyle = 'rgba(86,170,255,.4)'; g.lineWidth = .1;
    for (const q of this.kL) { g.fillRect(q.x - .45, q.y - .45, .9, .9); g.strokeRect(q.x - .45, q.y - .45, .9, .9); } if (this.kL.length > 1) { g.setLineDash([.2, .2]); g.beginPath(); this.kL.forEach((q, i) => i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)); g.stroke(); g.setLineDash([]); }
  },
  // Menschenmenge einer Kundgebung: schlichte Figuren, Schilder, Fackeln und die Linie zwischen den Lagern
  menge(g, s, t) {
    const D = s.demo; if (D.phase === 'laeuft' && !D.lose) { const x = Demo.X(s, Demo.MITTE); g.lineWidth = .16; for (let i = 0; i < D.reihen.length; i++) { const y = Demo.OBEN + i; g.strokeStyle = D.reihen[i] ? 'rgba(88,199,121,.85)' : 'rgba(255,90,72,.6)'; g.beginPath(); g.moveTo(x, y + (D.reihen[i] ? 0 : .22)); g.lineTo(x, y + (D.reihen[i] ? 1 : .78)); g.stroke(); } }
    for (const m of D.menge) {
      const w = m.blick, c = Math.cos(w), q = Math.sin(w), h = D[m.g].h; if (m.geht) { const f = Math.sin(t * 10 + m.ph) * .2; g.fillStyle = '#17191c'; g.beginPath(); g.arc(m.x - q * .16 + c * f, m.y + c * .16 + q * f, .12, 0, 7); g.arc(m.x + q * .16 - c * f, m.y - c * .16 - q * f, .12, 0, 7); g.fill(); }
      g.fillStyle = m.farbe; g.beginPath(); g.ellipse(m.x, m.y, .27, .47, w, 0, 7); g.fill(); if (h > 60 && m.ph > 2) { g.strokeStyle = m.farbe; g.lineWidth = .17; g.beginPath(); g.moveTo(m.x - q * .4, m.y + c * .4); g.lineTo(m.x - q * .34 + c * (.45 + .12 * Math.sin(t * 8 + m.ph)), m.y + c * .34 + q * (.45 + .12 * Math.sin(t * 8 + m.ph))); g.stroke(); }
      g.fillStyle = m.haar; g.beginPath(); g.arc(m.x, m.y, .23, 0, 7); g.fill(); g.fillStyle = '#e8c79f'; g.beginPath(); g.arc(m.x + c * .1, m.y + q * .1, .12, 0, 7); g.fill();
      if (m.schild) { const o = Math.sin(t * 1.6 + m.ph) * .08; g.fillStyle = '#6b5545'; g.fillRect(m.x + .3, m.y - .75 + o, .08, .7); g.fillStyle = m.g === 'A' ? '#dff0d8' : '#ffe3bd'; g.fillRect(m.x - .22, m.y - 1.28 + o, 1.1, .62); g.fillStyle = m.g === 'A' ? '#2f6b45' : '#9a4f1c'; g.fillRect(m.x - .1, m.y - 1.14 + o, .85, .1); g.fillRect(m.x - .1, m.y - .94 + o, .6, .1); }
    }
    for (const p of D.pyro) { const a = D.t - p.t, st = Math.min(1, (26 - a) / 6), f = .8 + Math.sin(t * 23 + p.x) * .2; for (let i = 0; i < 7; i++) { const u = (a * .22 + i / 7) % 1; g.fillStyle = `rgba(214,170,170,${.34 * (1 - u) * st})`; g.beginPath(); g.arc(p.x + Math.sin(i * 2.1) * .5 + u * 3.2, p.y - u * 2.4 + Math.cos(i * 1.7) * .5, .5 + u * 1.7, 0, 7); g.fill(); } g.fillStyle = `rgba(255,70,50,${.55 * st})`; g.beginPath(); g.arc(p.x, p.y, .9 * f, 0, 7); g.fill(); g.fillStyle = '#ffe3d0'; g.beginPath(); g.arc(p.x, p.y, .24 * f, 0, 7); g.fill(); }
  },
  // Geplante Wege: voll bis zum Rundenende, danach gestrichelt. Der Ring zeigt, wo jemand am Rundenende steht.
  plaene(g, s, zeig) {
    const steht = !s.runde.laeuft; g.lineJoin = g.lineCap = 'round'; this.schilder = [];
    for (const p of [...Runden.eigene(s)].sort((a, b) => zeig.has(a) - zeig.has(b))) {
      if (!p.plan.length) continue; const an = zeig.has(p), f = an ? '#ffffff' : FARBE[p.einheit.org], v = Runden.vorschau(s, p); g.globalAlpha = an ? 1 : .6; g.strokeStyle = g.fillStyle = f; g.lineWidth = an ? .14 : .1;
      const n = v.geist ? v.geist.i : v.pu.length; g.beginPath(); g.moveTo(v.pu[0].x, v.pu[0].y); for (let i = 1; i < n; i++) g.lineTo(v.pu[i].x, v.pu[i].y); if (v.geist) g.lineTo(v.geist.x, v.geist.y); g.stroke();
      if (v.geist && n < v.pu.length) { g.setLineDash([.16, .36]); g.beginPath(); g.moveTo(v.geist.x, v.geist.y); for (let i = n; i < v.pu.length; i++) g.lineTo(v.pu[i].x, v.pu[i].y); g.stroke(); g.setLineDash([]); }
      if (an) { g.strokeStyle = '#ffd84d'; g.lineWidth = .1; for (const q of v.striche) { const c = Math.cos(q.w + Math.PI / 2) * .24, d = Math.sin(q.w + Math.PI / 2) * .24; g.beginPath(); g.moveTo(q.x - c, q.y - d); g.lineTo(q.x + c, q.y + d); g.stroke(); } g.strokeStyle = f; g.lineWidth = .14; }
      for (const m of v.marken) { if (m.c.art === 'geh') { g.beginPath(); g.arc(m.x, m.y, .17, 0, 7); g.fill(); } else this.schilder.push([m, f, an]); if (m.c.art === 'stellung' && m.c.blick !== undefined) { g.lineWidth = .06; g.beginPath(); g.moveTo(m.x, m.y); g.lineTo(m.x + Math.cos(m.c.blick) * 6, m.y + Math.sin(m.c.blick) * 6); g.stroke(); g.lineWidth = an ? .14 : .1; } }
      if (steht && v.geist && Math.hypot(v.geist.x - p.x, v.geist.y - p.y) > .5) { g.lineWidth = .09; g.beginPath(); g.arc(v.geist.x, v.geist.y, .5, 0, 7); g.stroke(); }
    }
    g.globalAlpha = 1;
  },
  zeichnen(g, b, h, dpr, jetzt) {
    const s = this.s; this.mass(b, h); const z = this.z, t = jetzt / 1000;
    if (this.basisSzene !== s || Math.abs(this.basisZ - Math.min(48, Math.ceil(z * dpr))) > 6 || this.basisN !== s.m.deko.length || this.basisS !== !!s.m.schnee) this.basisZeichnen(dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#070c12'; g.fillRect(0, 0, b, h);
    const [x0, y0] = this.px(0, 0, b, h); g.drawImage(this.basis, x0, y0, s.b * z, s.h * z);
    const W = () => g.setTransform(z * dpr, 0, 0, z * dpr, x0 * dpr, y0 * dpr), P = () => g.setTransform(dpr, 0, 0, dpr, 0, 0);
    W();
    if (Runden.an(s.e)) this.raster(g, s);
    // Türen
    for (const d of s.m.tueren) { const quer = s.zelle(d.x - .5, d.y + .5) === '#' || s.zelle(d.x + 1.5, d.y + .5) === '#'; g.fillStyle = d.ab ? '#8c3b2e' : '#8a5a2c'; if (d.zu) quer ? g.fillRect(d.x, d.y + .36, 1, .28) : g.fillRect(d.x + .36, d.y, .28, 1); else { quer ? g.fillRect(d.x, d.y + .4, .18, .95) : g.fillRect(d.x + .4, d.y, .95, .18); } }
    // Feuer und Rauch
    if (s.brennt || s.rauch.some(r => r > .06)) for (let y = 0, k = 0; y < s.h; y++) for (let x = 0; x < s.b; x++, k++) {
      const f = s.feuer[k]; if (f > 0) { const w = Math.sin(t * 9 + k * 1.7) * .12; g.fillStyle = '#d8401f'; g.beginPath(); g.arc(x + .5, y + .5, .3 + f * .4 + w, 0, 7); g.fill(); g.fillStyle = '#f7a325'; g.beginPath(); g.arc(x + .5 + w, y + .55, .15 + f * .28, 0, 7); g.fill(); g.fillStyle = '#ffe48a'; g.beginPath(); g.arc(x + .5 - w, y + .6, .05 + f * .13, 0, 7); g.fill(); }
      const r = s.rauch[k]; if (r > .06) { g.fillStyle = `rgba(48,50,54,${Math.min(.8, r * .55)})`; g.fillRect(x, y, 1.02, 1.02); }
    }
    for (const w of s.wagen) if (!(w.einheit.status === 7)) this.wagen(g, w, t);
    for (const q of s.zeichen) if (q.art === 'huetchen') for (const o of [0, 1.1, 2.2]) { g.fillStyle = '#ef6a1f'; g.beginPath(); g.arc(q.x - .6, q.y - 1.6 + o, .22, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(q.x - .6, q.y - 1.6 + o, .1, 0, 7); g.fill(); }
    for (const q of s.zeichen) if (q.art === 'kolonne') { const x = q.x + (s.t - q.t) * 9.5; this.auto(g, x, q.y, Math.PI / 2, 2, 4.8, q.i === 1 ? '#15181d' : '#23282f'); }
    // Wasserstrahlen
    s.spritzer = s.spritzer.filter(q => s.t - q.t < .15); g.strokeStyle = '#a9dcf2'; g.lineWidth = .16; for (const q of s.spritzer) { g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(q.zx + Math.sin(t * 20) * .2, q.zy); g.stroke(); }
    if (s.demo) this.menge(g, s, t);
    const zeig = UI.wahl; // Wege der gewählten Kräfte
    g.setLineDash([.3, .25]); g.lineWidth = .08; g.strokeStyle = '#ffffffaa'; const plan = Runden.an(s.e); for (const a of zeig) if (!plan && a.weg && a.weg.length) { g.beginPath(); g.moveTo(a.x, a.y); for (const q of a.weg) g.lineTo(q.x, q.y); g.stroke(); } g.setLineDash([]);
    for (const a of s.leute) if (!a.einheit && a.zuSehen && !a.weg_) this.figur(g, a, t);
    P(); this.nebelZeichnen(g, x0, y0); W();
    if (Runden.steht(s.e)) this.reichweite(g, s);
    // Eigene Kräfte liegen über dem Nebel
    for (const a of s.leute) if (a.einheit && a.zustand !== 'im Wagen' && !a.weg_) {
      if (a.rolle === 'psch' && a.stellung) { g.fillStyle = a.freigabe ? 'rgba(255,90,72,.16)' : 'rgba(255,255,255,.09)'; g.beginPath(); g.moveTo(a.x, a.y); g.arc(a.x, a.y, 42, a.blick - .42, a.blick + .42); g.fill(); g.strokeStyle = a.freigabe ? '#ff5a48' : '#ffffff66'; g.lineWidth = .05; g.beginPath(); g.moveTo(a.x, a.y); const l = s.strahl(a, a.blick); g.lineTo(a.x + Math.cos(a.blick) * l, a.y + Math.sin(a.blick) * l); g.stroke(); if (l < 42) { g.fillStyle = a.hatZiel ? '#58c779' : '#ffffff'; g.beginPath(); g.arc(a.x + Math.cos(a.blick) * l, a.y + Math.sin(a.blick) * l, .16, 0, 7); g.fill(); } }
      if (zeig.has(a)) { g.strokeStyle = '#ffffff'; g.lineWidth = .1; g.beginPath(); g.arc(a.x, a.y, .62, 0, 7); g.stroke(); }
      this.figur(g, a, t);
    }
    if (plan) this.plaene(g, s, zeig);
    // Letzte bekannte Positionen
    P(); g.textAlign = 'center'; g.textBaseline = 'middle'; const fs = klemme(z * .62, 11, 15);
    const belegt = []; const wort = (x, y, tx, f = '#fff', gr = fs) => { g.font = `600 ${gr}px ${SCHRIFT}`; let [px, py] = this.px(x, y, b, h); const w = g.measureText(tx).width + 10; for (let i = 0; i < 6 && belegt.some(q => Math.abs(q[0] - px) < (q[2] + w) / 2 && Math.abs(q[1] - py) < gr * 1.5); i++) py -= gr * 1.55; px = klemme(px, w / 2 + 4, Math.max(w / 2 + 4, b - w / 2 - 4)); belegt.push([px, py, w]); g.fillStyle = 'rgba(7,12,18,.82)'; g.beginPath(); g.roundRect(px - w / 2, py - gr * .72, w, gr * 1.44, 4); g.fill(); g.fillStyle = f; g.fillText(tx, px, py + 1); };
    if (plan) for (const [m, f, an] of this.schilder) { const [px, py] = this.px(m.x, m.y, b, h); g.globalAlpha = an ? 1 : .8; g.fillStyle = '#070c12'; g.beginPath(); g.arc(px, py, 8, 0, 7); g.fill(); g.fillStyle = m.c.art === 'warte' ? '#ffd84d' : f; g.beginPath(); g.arc(px, py, 6, 0, 7); g.fill(); g.globalAlpha = 1; if (an && m.c.art !== 'kette') wort(m.x, m.y + 1.15, Runden.name(m.c), m.c.art === 'warte' ? '#ffd84d' : '#fff', fs - 1); }
    if (s.demo && !s.demo.lose) for (const g of ['A', 'B']) { const D = s.demo; if (D.menge.some(m => m.g === g)) wort(Demo.X(s, g === 'A' ? 13.5 : 32), 3.7, D[g].n, D.krawall ? '#ff9d90' : ['#a8e6bb', '#ffe39a', '#ffb48a', '#ff9d90'][Demo.stufe(D[g].h)]); }
    for (const r of s.m.raeume) if (r.n !== 'Parkplatz') { const [px, py] = this.px(r.x + r.w / 2, r.y + r.h / 2, b, h); g.font = `600 ${fs}px ${SCHRIFT}`; g.fillStyle = r.klar ? 'rgba(20,24,30,.42)' : 'rgba(255,255,255,.34)'; g.fillText(r.klar ? r.n : r.n + ' ?', px, py); }
    for (const a of s.leute) {
      if (a.weg_ || a.zustand === 'im Wagen') continue;
      if (!a.einheit) {
        if (!a.bekannt) continue; const da = a.zuSehen || (a.markT !== undefined && s.t - a.markT < 4), x = da ? a.x : a.lx ?? a.x, y = da ? a.y : a.ly ?? a.y; if (!da) { const [px, py] = this.px(x, y, b, h); g.strokeStyle = a.taeter && a.waffe && !a.gesichert ? '#ff5a48' : '#c9d6e2'; g.setLineDash([4, 4]); g.lineWidth = 2; g.beginPath(); g.arc(px, py, z * .6, 0, 7); g.stroke(); g.setLineDash([]); }
        else if (a.taeter && a.waffe && !a.gesichert) { const [px, py] = this.px(x, y, b, h); g.strokeStyle = '#ff5a48'; g.lineWidth = 2; g.beginPath(); g.arc(px, py, z * .8, 0, 7); g.stroke(); }
        if (a.sagt && s.t - a.sagt.t < 7 || a.zufaellig && UI.menueZiel !== a && !a.folgt && a.zustand === 'steht' && !a.taeter) continue; wort(x, y - 1.5, a.name + (a.gesichert ? ' (gesichert)' : a.waffe === 'messer' ? ' (Messer)' : a.waffe === 'pistole' ? ' (Pistole)' : ''), a.taeter && a.waffe && !a.gesichert ? '#ff9d90' : '#fff', fs - 1);
      } else if (zeig.has(a) || a === UI.ueber) { if (!(a.rolle === 'bepo' && zeig.size > 1 && a !== UI.ueber)) wort(a.x, a.y - 1.5, a.name, FARBE[a.einheit.org], fs - 1); }
      if (a.koerper && a.koerper.hp > 0 && (a.koerper.untersucht || a.koerper.stillstand || a.zustand === 'liegt') && (a.zuSehen || a.einheit)) { const [px, py] = this.px(a.x, a.y + 1.05, b, h), w = z * 1.7; g.fillStyle = '#070c12'; g.fillRect(px - w / 2 - 1, py - 1, w + 2, 6); g.fillStyle = a.koerper.stillstand ? (Math.floor(t * 4) % 2 ? '#ff5a48' : '#7a2018') : a.koerper.hp < 35 ? '#ff5a48' : a.koerper.hp < 65 ? '#f2b33d' : '#58c779'; g.fillRect(px - w / 2, py, w * klemme(a.koerper.hp / 100, .03, 1), 4); }
      if (a.tut > 0 && a.auftrag) { const [px, py] = this.px(a.x, a.y, b, h); g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(px, py, z * .72, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * klemme(a.tut, 0, 1)); g.stroke(); }
      if (a.verletzt) wort(a.x, a.y - 1.5, a.name + ' verletzt', '#ff9d90', fs - 1);
    }
    // Lärm, Blendgranate, Schüsse, Musik
    for (const q of s.zeichen) {
      const al = s.t - q.t, [px, py] = this.px(q.x, q.y, b, h);
      if (q.art === 'laut' && al < 1) { g.strokeStyle = `rgba(255,255,255,${.7 * (1 - al)})`; g.lineWidth = 2; g.beginPath(); g.arc(px, py, z * (1 + al * 8), 0, 7); g.stroke(); }
      if (q.art === 'blend' && al < .7) { g.fillStyle = `rgba(255,255,255,${.9 * (1 - al / .7)})`; g.beginPath(); g.arc(px, py, z * 5, 0, 7); g.fill(); }
      if (q.art === 'wurf' && al < .55) { const u = al / .55, [ex, ey] = this.px(q.zx, q.zy, b, h); g.save(); g.translate(px + (ex - px) * u, py + (ey - py) * u - Math.sin(u * Math.PI) * z * 1.4); g.rotate(t * 14); g.fillStyle = '#7fd08a'; g.fillRect(-z * .22, -z * .08, z * .44, z * .16); g.restore(); }
      if (q.art === 'schuss' && al < .18) { const [ex, ey] = this.px(q.zx, q.zy, b, h); g.strokeStyle = '#ffe48a'; g.lineWidth = 2; g.beginPath(); g.moveTo(px, py); g.lineTo(ex, ey); g.stroke(); }
      if (q.art === 'musik') { const w = (t * 1.2) % 1; g.strokeStyle = `rgba(201,214,226,${.5 * (1 - w)})`; g.lineWidth = 2; g.beginPath(); g.arc(px, py, z * (1 + w * 4), 0, 7); g.stroke(); }
    }
    s.zeichen = s.zeichen.filter(q => q.t > 1e8 || s.t - q.t < (q.art === 'kolonne' ? 9 : 2));
    // Was Leute sagen, steht als Sprechblase über ihnen
    for (const a of s.leute) if (a.sagt && s.t - a.sagt.t < 7 && !a.weg_ && (a.zuSehen || a.einheit)) {
      const gr = klemme(z * .6, 13, 16); g.font = `500 ${gr}px ${SCHRIFT}`; const max = Math.min(230, b - 24), zl = []; let l = ''; for (const w of a.sagt.text.split(' ')) { if (l && g.measureText(l + ' ' + w).width > max) { zl.push(l); l = w; } else l = l ? l + ' ' + w : w; } zl.push(l);
      const w = Math.max(...zl.map(q => g.measureText(q).width)) + 18, hh = zl.length * gr * 1.28 + 11, [px, py] = this.px(a.x, a.y - .75, b, h), x = klemme(px - w / 2, 6, Math.max(6, b - w - 6)), unten = py - hh - 8 < 6, y = unten ? py + z * 1.6 : py - hh - 8;
      g.fillStyle = a.einheit ? '#dfe9f1' : '#fffdf5'; g.beginPath(); g.roundRect(x, y, w, hh, 8); g.fill(); g.beginPath(); const q = klemme(px, x + 12, x + w - 12); if (unten) { g.moveTo(q - 6, y + 1); g.lineTo(q + 6, y + 1); g.lineTo(px, y - 8); } else { g.moveTo(q - 6, y + hh - 1); g.lineTo(q + 6, y + hh - 1); g.lineTo(px, y + hh + 8); } g.fill(); g.fillStyle = '#10161d'; g.textAlign = 'left'; zl.forEach((t2, i) => g.fillText(t2, x + 9, y + 6 + gr * .64 + i * gr * 1.28)); g.textAlign = 'center';
    }
    if (UI.menueZiel && !UI.menueZiel.weg_) { const [px, py] = this.px(UI.menueZiel.x, UI.menueZiel.y, b, h); g.strokeStyle = '#ffd84d'; g.lineWidth = 3; g.beginPath(); g.arc(px, py, z * .7, 0, 7); g.stroke(); }
    // Aufgabenpunkte
    const orte = new Map(); for (const a of s.offen()) { if (a.prio <= 0) continue; const o = s.ortVon(a), k = Math.round(o.x) + ',' + Math.round(o.y); if (!orte.has(k)) orte.set(k, { o, a }); }
    for (const { o, a } of orte.values()) { const [px, py] = this.px(o.x, o.y, b, h), w = 3 * Math.sin(t * 4), da = !a.ziel.rolle; if (da) { g.fillStyle = '#ffd84d'; g.beginPath(); g.arc(px, py, 5 + w * .4, 0, 7); g.fill(); } g.strokeStyle = '#ffd84d'; g.lineWidth = 2; g.beginPath(); g.arc(px, py, (da ? 11 : z * .95) + w * .5, 0, 7); g.stroke(); }
  },
};
