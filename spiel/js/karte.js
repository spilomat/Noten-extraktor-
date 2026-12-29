'use strict';
// Stadtkarte: Straßennetz aus OpenStreetMap, Wegsuche und flache 2D Darstellung.

const Netz = (() => {
  const K = window.KARTE;
  const auf = f => { const p = []; let x = 0, y = 0; for (let i = 0; i < f.length; i += 2) { x += f[i]; y += f[i + 1]; p.push([x, y]); } return p; };
  const knoten = auf(K.knoten);
  const KMH = [115, 72, 62, 52, 42, 34];
  const kanten = K.kanten.map(([a, b, kl, ow, n, len, p]) => ({ a, b, kl, ow, name: K.namen[n], len: Math.max(1, len), p: p.length ? auf(p) : [knoten[a], knoten[b]] }));
  const vor = knoten.map(() => []), rueck = knoten.map(() => []);
  kanten.forEach((e, i) => {
    e.t = e.len / (KMH[e.kl] / 3.6);
    vor[e.a].push([e.b, i, 1]); rueck[e.b].push([e.a, i, 1]);
    if (!e.ow) { vor[e.b].push([e.a, i, -1]); rueck[e.a].push([e.b, i, -1]); }
  });
  const teile = K.teile.map(([n, x, y, r]) => ({ n, x, y, r: auf(r) }));
  const drin = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
  const stadtteil = (x, y) => (teile.find(t => drin(x, y, t.r)) || teile.reduce((a, b) => Math.hypot(a.x - x, a.y - y) < Math.hypot(b.x - x, b.y - y) ? a : b)).n;
  const naechster = (x, y) => { let b = 0, d = 1e18; knoten.forEach(([kx, ky], i) => { const q = (kx - x) ** 2 + (ky - y) ** 2; if (q < d) { d = q; b = i; } }); return b; };

  // Fahrzeitfeld: von jedem Knoten der schnellste Weg zum Ziel (Dijkstra rückwärts)
  const speicher = new Map();
  function feld(ziel) {
    if (speicher.has(ziel)) return speicher.get(ziel);
    const n = knoten.length, d = new Float64Array(n).fill(Infinity), folge = new Array(n), hk = [], hv = [];
    const rein = (k, v) => { let i = hk.length; hk.push(k); hv.push(v); while (i) { const p = (i - 1) >> 1; if (hv[p] <= hv[i]) break; [hk[p], hk[i]] = [hk[i], hk[p]]; [hv[p], hv[i]] = [hv[i], hv[p]]; i = p; } };
    const raus = () => { const k = hk[0], v = hv[0], lk = hk.pop(), lv = hv.pop(); if (hk.length) { hk[0] = lk; hv[0] = lv; let i = 0; for (;;) { let m = i, l = 2 * i + 1; if (l < hv.length && hv[l] < hv[m]) m = l; if (l + 1 < hv.length && hv[l + 1] < hv[m]) m = l + 1; if (m === i) break; [hk[m], hk[i]] = [hk[i], hk[m]]; [hv[m], hv[i]] = [hv[i], hv[m]]; i = m; } } return [k, v]; };
    d[ziel] = 0; rein(ziel, 0);
    while (hk.length) {
      const [k, v] = raus(); if (v > d[k]) continue;
      for (const [m, i, r] of rueck[k]) { const w = v + kanten[i].t; if (w < d[m]) { d[m] = w; folge[m] = [k, i, r]; rein(m, w); } }
    }
    const f = { d, folge }; speicher.set(ziel, f);
    if (speicher.size > 40) speicher.delete(speicher.keys().next().value);
    return f;
  }
  // Weg als Punktliste mit Geschwindigkeit in m/s, k ist der Knoten oder -1
  function weg(von, ziel) {
    const f = feld(ziel), p = []; let k = von;
    while (k !== ziel) {
      const s = f.folge[k]; if (!s) return null;
      const e = kanten[s[1]], g = s[2] > 0 ? e.p : [...e.p].reverse(), v = KMH[e.kl] / 3.6;
      for (let i = 1; i < g.length; i++) p.push({ x: g[i][0], y: g[i][1], v, k: i === g.length - 1 ? s[0] : -1 });
      k = s[0];
    }
    return p;
  }
  const wohn = kanten.map((e, i) => i).filter(i => kanten[i].kl >= 3 && kanten[i].name && kanten[i].len > 40);
  const zufallsort = () => { const e = kanten[wahl(wohn)]; const [x, y] = knoten[e.a]; return { k: e.a, x, y, strasse: e.name, teil: stadtteil(x, y) }; };
  const festerOrt = o => { const k = naechster(o.x, o.y), [x, y] = knoten[k]; return { k, x, y, strasse: o.strasse, teil: stadtteil(x, y) }; };
  return { K, knoten, kanten, teile, auf, feld, weg, naechster, stadtteil, zufallsort, festerOrt };
})();

// Feste Orte im Spiel. Lage nach OpenStreetMap, Namen vereinfacht.
const WACHEN = [
  { id: 'pmitte', org: 'pol', n: 'Polizei Mitte', x: -392, y: -1694 }, { id: 'pnord', org: 'pol', n: 'Polizei Altenessen', x: -1159, y: -6575 },
  { id: 'pborb', org: 'pol', n: 'Polizei Borbeck', x: -4919, y: -2985 }, { id: 'psteele', org: 'pol', n: 'Polizei Steele', x: 4766, y: -664 },
  { id: 'psued', org: 'pol', n: 'Präsidium', x: -1261, y: 456 }, { id: 'pkupf', org: 'pol', n: 'Polizei Kupferdreh', x: 4817, y: 4896 },
  { id: 'pkett', org: 'pol', n: 'Polizei Kettwig', x: -4814, y: 8672 },
  { id: 'f1', org: 'fw', n: 'Feuerwache Mitte', x: 819, y: -2376 }, { id: 'f2', org: 'fw', n: 'Feuerwache Altenessen', x: 595, y: -6485 },
  { id: 'f3', org: 'fw', n: 'Feuerwache Kupferdreh', x: 4827, y: 4843 }, { id: 'f4', org: 'fw', n: 'Feuerwache Rüttenscheid', x: -813, y: 1793 },
  { id: 'f5', org: 'fw', n: 'Feuerwache Borbeck', x: -3762, y: -2764 }, { id: 'f8', org: 'fw', n: 'Feuerwache Kettwig', x: -5176, y: 8384 },
  { id: 'f31', org: 'fw', n: 'Feuerwache Steele', x: 4772, y: -628 },
];
const KLINIKEN = [
  { n: 'Uniklinik', x: -1849, y: 589 }, { n: 'Klinik Rüttenscheid', x: -462, y: 1501 }, { n: 'Klinik Steele', x: 5317, y: -1124 },
  { n: 'Klinik Huttrop', x: 1240, y: -577 }, { n: 'Klinik Borbeck', x: -4537, y: -3951 }, { n: 'Klinik Werden', x: -598, y: 5660 }, { n: 'Klinik Kupferdreh', x: 4895, y: 5382 },
];
for (const o of [...WACHEN, ...KLINIKEN]) o.k = Netz.naechster(o.x, o.y);

const Stadtbild = {
  sicht: { x: 0, y: -400, z: .035 }, min: .02, max: .9, basis: null, basisSicht: null, alt: true, zuletzt: 0, pfade: null,
  bauen() {
    const linie = (p, g, zu) => { p.moveTo(g[0][0], g[0][1]); for (let i = 1; i < g.length; i++) p.lineTo(g[i][0], g[i][1]); if (zu) p.closePath(); };
    const P = { kl: [0, 1, 2, 3, 4, 5].map(() => new Path2D()), stadt: new Path2D(), teile: new Path2D(), wasser: new Path2D(), wald: new Path2D() };
    for (const e of Netz.kanten) linie(P.kl[e.kl], e.p);
    linie(P.stadt, Netz.auf(Netz.K.stadt), true);
    for (const t of Netz.teile) linie(P.teile, t.r, true);
    for (const w of Netz.K.wasser) linie(P.wasser, Netz.auf(w), true);
    for (const w of Netz.K.wald) linie(P.wald, Netz.auf(w), true);
    this.pfade = P;
  },
  einpassen(b, h) { const s = this.sicht; s.x = -150; s.y = -550; s.z = Math.min(b / 16500, h / 20500); this.min = s.z * .8; this.alt = true; },
  px(x, y, b, h) { const s = this.sicht; return [(x - s.x) * s.z + b / 2, (y - s.y) * s.z + h / 2]; },
  welt(px, py, b, h) { const s = this.sicht; return { x: (px - b / 2) / s.z + s.x, y: (py - h / 2) / s.z + s.y }; },
  zoomen(f, px, py, b, h) { const v = this.welt(px, py, b, h), s = this.sicht; s.z = klemme(s.z * f, this.min, this.max); const n = this.welt(px, py, b, h); s.x = klemme(s.x + v.x - n.x, -9500, 9500); s.y = klemme(s.y + v.y - n.y, -11500, 10500); this.alt = true; },
  // Die feste Karte wird nur neu gezeichnet, wenn sich der Ausschnitt ändert
  basisZeichnen(b, h, dpr) {
    const c = this.basis = this.basis || document.createElement('canvas'), R = 1.25, s = this.sicht;
    const W = Math.round(b * dpr * R), H = Math.round(h * dpr * R);
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const g = c.getContext('2d'), P = this.pfade, z = s.z;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#070c12'; g.fillRect(0, 0, W, H);
    g.setTransform(z * dpr, 0, 0, z * dpr, W / 2 - s.x * z * dpr, H / 2 - s.y * z * dpr);
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.fillStyle = '#0e1824'; g.fill(P.stadt);
    g.save(); g.clip(P.stadt); g.fillStyle = '#10261f'; g.fill(P.wald); g.restore();
    g.fillStyle = '#17405e'; g.fill(P.wasser);
    const breit = [9, 6, 4.5, 3.5, 2.5, 2.2], mind = [1.7, 1.25, 1, .7, .45, .35], farbe = ['#6f8fae', '#5a7b9b', '#48657f', '#37506a', '#26394d', '#203144'];
    for (const k of [5, 4, 3, 2, 1, 0]) { if (k >= 4 && z < .03) continue; g.strokeStyle = farbe[k]; g.lineWidth = Math.max(mind[k] / z, breit[k] * 1.6); g.stroke(P.kl[k]); }
    g.strokeStyle = '#2c8f83'; g.globalAlpha = .55; g.lineWidth = .9 / z; g.stroke(P.teile); g.globalAlpha = 1;
    g.strokeStyle = '#3fbfae'; g.lineWidth = 1.8 / z; g.stroke(P.stadt);
    // Beschriftung
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.textAlign = 'center'; g.textBaseline = 'middle';
    const pw = (x, y) => [(x - s.x) * z + W / dpr / 2, (y - s.y) * z + H / dpr / 2];
    if (z < .16) {
      const gr = klemme(9.5 + z * 60, 11, 15); g.font = `600 ${gr}px ${SCHRIFT}`; const belegt = [];
      for (const t of Netz.teile) { const [x, y] = pw(t.x, t.y), w = g.measureText(t.n).width / 2 + 6; if (belegt.some(q => Math.abs(q[0] - x) < q[2] + w && Math.abs(q[1] - y) < gr + 5)) continue; belegt.push([x, y, w]); g.fillStyle = 'rgba(133,190,190,.62)'; g.fillText(t.n, x, y); }
    } else {
      g.font = `500 12px ${SCHRIFT}`; const da = new Map();
      for (const e of Netz.kanten) {
        if (!e.name || (e.kl >= 4 && z < .4) || e.len * z < 46) continue;
        const i = Math.max(1, e.p.length >> 1), [ax, ay] = pw(...e.p[i - 1]), [bx, by] = pw(...e.p[i]), x = (ax + bx) / 2, y = (ay + by) / 2;
        if (x < 0 || y < 0 || x > W / dpr || y > H / dpr) continue;
        const l = da.get(e.name) || []; if (l.some(q => Math.hypot(q[0] - x, q[1] - y) < 300)) continue; l.push([x, y]); da.set(e.name, l);
        let w = Math.atan2(by - ay, bx - ax); if (w > Math.PI / 2) w -= Math.PI; if (w < -Math.PI / 2) w += Math.PI;
        g.save(); g.translate(x, y); g.rotate(w); g.lineWidth = 3; g.strokeStyle = '#0e1824'; g.strokeText(e.name, 0, 0); g.fillStyle = '#9db4c9'; g.fillText(e.name, 0, 0); g.restore();
      }
    }
    this.basisSicht = { ...s, b, h, dpr, R }; this.alt = false;
  },
  zeichnen(g, b, h, dpr, jetzt) {
    if (!this.pfade) this.bauen();
    const s = this.sicht, a = this.basisSicht;
    if (!a || a.b !== b || a.h !== h || (this.alt && jetzt - this.zuletzt > 110)) { this.basisZeichnen(b, h, dpr); this.zuletzt = jetzt; }
    const q = this.basisSicht, f = s.z / q.z;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#070c12'; g.fillRect(0, 0, b, h);
    const w = b * q.R * f, hh = h * q.R * f;
    g.drawImage(this.basis, b / 2 + (q.x - s.x) * s.z - w / 2, h / 2 + (q.y - s.y) * s.z - hh / 2, w, hh);
  },
};
const SCHRIFT = 'system-ui,-apple-system,"Segoe UI",sans-serif';

// Fahrzeugsymbole als flache Zeichen, 24 x 12 Einheiten
const SYMBOL = {
  fustw: new Path2D('M1 9V6.2L5.5 5.4 8.4 2.4H15l3.2 3 4.3.8V9h-2.2a2 2 0 0 0-4 0H7.800a2 2 0 0 0-4 0Z M9.300 3.600 7.500 5.400H11V3.600Z M12.200 3.600V5.400H16.400L14.500 3.600Z'),
  nef: new Path2D('M1 9V5.500L3 2.200H16.500L19 5.200 22.500 5.900V9h-2.200a2 2 0 0 0-4 0H7.800a2 2 0 0 0-4 0Z M12.500 3.300V5.200H17.300L15.800 3.300Z M6.200 3.200v1.200H5v1.200h1.200v1.200h1.200V5.600h1.200V4.400H7.400V3.200Z'),
  rtw: new Path2D('M1 9V1.200H15.500V3H19l3.500 3.300V9h-2.200a2 2 0 0 0-4 0H7.800a2 2 0 0 0-4 0Z M16.600 4.100V6.200H20.300L18.200 4.100Z M7 2.600v1.500H5.500v1.500H7v1.500h1.500V5.600H10V4.100H8.500V2.600Z'),
  hlf: new Path2D('M1 9V1.500H16.500V1H20.500L22.500 5V9h-1.800a2 2 0 0 0-4 0H7.800a2 2 0 0 0-4 0Z M17.700 2.200V5H21.200L19.900 2.200Z M3 3.200V6.500H5.500V3.200Z M6.500 3.200V6.500H9V3.200Z M10 3.200V6.500H12.500V3.200Z'),
  grukw: new Path2D('M1 9V1.800L2.300 1H17.500L20.300 4.500 22.500 5.300V9h-2.200a2 2 0 0 0-4 0H7.800a2 2 0 0 0-4 0Z M15.800 2.300V4.500H18.900L17.100 2.300Z M3.200 2.500V4.300H6V2.500Z M7.200 2.500V4.300H10V2.500Z M11.200 2.500V4.300H14V2.500Z'),
  hund: new Path2D('M1 9V6.2L5.5 5.4 8.4 2.4H15l3.2 3 4.3.8V9h-2.2a2 2 0 0 0-4 0H7.800a2 2 0 0 0-4 0Z M10 3.600h1.500l.5.8h2v.8h-.6V6h-.8V5.300h-1.600V6h-.8Z'),
  ent: new Path2D('M1 9V1.200H15.500V3H19l3.500 3.300V9h-2.200a2 2 0 0 0-4 0H7.800a2 2 0 0 0-4 0Z M8 2.800a1.900 1.900 0 1 0 .01 0Z'),
  sek: new Path2D('M1 9V2.800L2.800 1.200H17L19.500 4.300 22.500 5.200V9h-2.200a2 2 0 0 0-4 0H7.800a2 2 0 0 0-4 0Z M15 2.500V4.600H18.200L16.500 2.500Z M4 3H12V4.200H4Z'),
};
