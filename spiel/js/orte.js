'use strict';
// Grundrisse der Einsatzorte. Raster 1 m. Zeichen:
// . Wiese  , Gehweg  = Straße  _ Boden  # Wand  o Fenster  D Tür  T Baum  h halbhohes Hindernis  X hohes Regal
const Orte = (() => {
  const B = 46, H = 28;
  function leer(z) { return Array.from({ length: H }, () => Array(B).fill(z)); }
  function neu(z = '.') {
    const m = { b: B, h: H, z: leer(z), tueren: [], raeume: [], deko: [], punkte: {}, stellplatz: [] };
    m.fuell = (x, y, w, h, c) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (m.z[j] && i >= 0 && i < B) m.z[j][i] = c; };
    m.haus = (x, y, w, h) => { m.fuell(x, y, w, h, '#'); m.fuell(x + 1, y + 1, w - 2, h - 2, '_'); };
    m.wand = (x, y, w, h) => m.fuell(x, y, w, h, '#');
    m.tuer = (x, y, id, n, o = {}) => { m.z[y][x] = 'D'; m.tueren.push({ x, y, id, n, zu: true, ab: false, ...o }); };
    m.fenster = (x, y, w = 1, h = 1) => m.fuell(x, y, w, h, 'o');
    m.raum = (n, x, y, w, h) => m.raeume.push({ n, x, y, w, h });
    m.ding = (art, x, y, w, h, o = {}) => { m.deko.push({ art, x, y, w, h, ...o }); if (!o.frei) m.fuell(Math.floor(x), Math.floor(y), Math.ceil(x + w) - Math.floor(x), Math.ceil(y + h) - Math.floor(y), art === 'regal' ? 'X' : 'h'); };
    m.baum = (x, y) => { m.z[y][x] = 'T'; m.deko.push({ art: 'baum', x: x + .5, y: y + .5, w: 1, h: 1 }); };
    return m;
  }
  function strasseUnten(m) {
    m.fuell(0, 21, B, 2, ','); m.fuell(0, 23, B, 5, '=');
    m.deko.push({ art: 'mittelstreifen', x: 0, y: 25.4, w: B, h: .2 });
    m.stellplatz = [[7, 24.1], [15, 24.1], [23, 24.1], [31, 24.1], [39, 24.1], [3, 26.3], [11, 26.3], [19, 26.3], [27, 26.3], [35, 26.3]];
  }
  const bau = {
    haus() {
      const m = neu('.'); strasseUnten(m);
      m.haus(9, 4, 27, 15);
      m.wand(9, 11, 27, 1); m.wand(18, 4, 1, 8); m.wand(27, 4, 1, 8); m.wand(18, 11, 1, 8); m.wand(26, 11, 1, 8);
      // Unten: Wohnzimmer, Flur, Küche. Oben: Schlafzimmer, Bad, Kinderzimmer
      m.raum('Schlafzimmer', 10, 5, 8, 6); m.raum('Bad', 19, 5, 8, 6); m.raum('Kinderzimmer', 28, 5, 7, 6);
      m.raum('Wohnzimmer', 10, 12, 8, 6); m.raum('Flur', 19, 12, 7, 6); m.raum('Küche', 27, 12, 8, 6);
      m.fuell(22, 19, 1, 2, ',');
      m.tuer(22, 18, 'haustuer', 'Haustür', { ab: true }); m.tuer(18, 15, 'wohn', 'Tür Wohnzimmer'); m.tuer(26, 14, 'kueche', 'Tür Küche');
      m.tuer(22, 11, 'bad', 'Tür Bad'); m.tuer(18, 8, 'schlaf', 'Tür Schlafzimmer'); m.tuer(27, 8, 'kind', 'Tür Kinderzimmer');
      m.tuer(35, 15, 'hinten', 'Hintertür', { ab: true });
      m.fenster(12, 18, 3); m.fenster(29, 18, 3); m.fenster(12, 4, 3); m.fenster(22, 4, 2); m.fenster(30, 4, 3); m.fenster(9, 14, 1, 2);
      m.ding('bett', 10.1, 5.1, 3, 2.8); m.ding('schrank', 15, 10.1, 2.9, .8); m.ding('wanne', 24, 5.1, 2.9, 1.6); m.ding('bett', 32, 5.1, 2.9, 1.7);
      m.ding('teppich', 29, 8, 3, 2, { frei: true }); m.ding('sofa', 10.1, 15.1, 1.8, 2.8); m.ding('tisch', 13, 13, 2, 1); m.ding('teppich', 12.4, 14.6, 4, 2.6, { frei: true });
      m.ding('zeile', 30, 12.1, 4.9, .8); m.ding('tisch', 30, 15, 2, 2); m.ding('schrank', 24.2, 12.1, 1.7, .8);
      for (const [x, y] of [[3, 3], [5, 12], [41, 5], [42, 14], [2, 17], [39, 1], [15, 1]]) m.baum(x, y);
      m.punkte = { tuer: [22, 20], hinten: [37, 15], garten: [38, 9], tonnen: [32, 20], schlaf: [15, 8], bad: [22, 7], kind: [31, 8], wohn: [15, 16], flur: [22, 14], kueche: [32, 14], sammel: [20, 22], drueben: [22, 26] };
      return m;
    },
    parkplatz() {
      const m = neu('.'); strasseUnten(m);
      m.fuell(0, 5, B, 16, '='); m.fuell(0, 3, B, 2, ','); m.fuell(0, 0, B, 3, '#'); m.fuell(0, 19, B, 2, ','); m.fuell(18, 19, 8, 2, '=');
      for (let i = 0; i < 15; i++) m.deko.push({ art: 'linie', x: 1 + i * 3, y: 5, w: .12, h: 5 }), m.deko.push({ art: 'linie', x: 1 + i * 3, y: 14, w: .12, h: 5 });
      const autos = [[1.6, 5.3], [7.6, 5.4], [10.6, 5.3], [28.6, 5.2], [34.6, 5.3], [40.6, 5.4], [1.6, 14.3], [4.6, 14.4], [13.6, 14.3], [31.6, 14.3], [37.6, 14.4]], f = ['#8b98a5', '#5d6b79', '#a9a08f', '#40536b', '#7a4a45', '#c9ced3'];
      autos.forEach(([x, y], i) => m.ding('auto', x, y, 1.9, 4.3, { farbe: f[i % f.length] }));
      m.ding('auto', 19.6, 8.4, 1.9, 4.3, { farbe: '#b5483f', id: 'a' }); m.ding('auto', 21.7, 6.6, 4.3, 1.9, { farbe: '#3f74a8', id: 'b' });
      for (const [x, y] of [[9, 19], [30, 19], [41, 19]]) m.baum(x, y);
      m.raum('Parkplatz', 0, 5, B, 14);
      m.punkte = { mitte: [20, 13], sicher: [16, 12], sammel: [20, 20], fluchtA: [44, 12], fahrerA: [18, 10], fahrerB: [24, 10], schaden: [23, 9], drueben: [22, 26] };
      return m;
    },
    laden() {
      const m = neu('.'); strasseUnten(m);
      m.haus(7, 3, 31, 16); m.wand(29, 3, 1, 16); m.wand(29, 10, 9, 1);
      m.raum('Verkaufsraum', 8, 4, 21, 14); m.raum('Büro', 30, 4, 7, 6); m.raum('Lager', 30, 11, 7, 7);
      m.tuer(18, 18, 'laden', 'Eingang', { zu: false }); m.tuer(29, 7, 'buero', 'Tür Büro'); m.tuer(29, 14, 'lager', 'Tür Lager'); m.tuer(37, 14, 'liefer', 'Lieferantentür', { ab: true });
      m.fenster(10, 18, 5); m.fenster(21, 18, 5);
      for (const x of [10, 14, 22, 26]) m.ding('regal', x, 6, 1, 8);
      m.ding('theke', 18, 6, 2, 5); m.ding('tisch', 33, 6, 2.6, 1.3); m.ding('schrank', 30.1, 4.1, 3, .8); m.ding('regal', 31, 17, 5, 1); m.ding('regal', 33, 11, 1, 3); m.fuell(18, 19, 1, 2, ',');
      for (const [x, y] of [[3, 6], [42, 9], [3, 15]]) m.baum(x, y);
      m.punkte = { tuer: [18, 20], kasse: [17, 9], buero: [32, 8], lager: [35, 14], liefer: [39, 14], sammel: [20, 22], drueben: [22, 26] };
      return m;
    },
  };
  // Innenstadtplatz für Kundgebungen: links die Bühne, rechts der Gegenprotest, dazwischen die Gasse
  bau.platz = () => {
    const m = neu(','); strasseUnten(m); m.grund = ','; m.fuell(0, 0, B, 3, '#'); for (let x = 2; x < B - 2; x += 4) m.fenster(x, 2, 2);
    m.deko.push({ art: 'platten', x: 0, y: 3, w: B, h: 18 }); m.ding('buehne', 2, 8, 4, 7); m.ding('kiosk', 39, 4, 4, 2); m.ding('brunnen', 39, 11, 4, 4); m.ding('bank', 11, 19, 3, 1); m.ding('bank', 31, 19, 3, 1);
    for (const [x, y] of [[4, 5], [4, 18], [37, 18], [43, 18]]) m.baum(x, y);
    m.punkte = { leitung: [7, 7], sprecher: [32, 4], sperre: [23, 24], durchsage: [23, 21], kiosk: [40, 6], brunnen: [38, 13], haltestelle: [9, 20], raeumen: [7, 15], technik: [3, 16], rucksack: [6, 15], flucht: [1, 20], sammel: [22, 20], drueben: [22, 26] };
    return m;
  };
  // Spiegeln bringt Abwechslung bei gleichem Grundriss
  function spiegeln(m) {
    m.gespiegelt = true; m.z = m.z.map(r => [...r].reverse());
    m.tueren.forEach(t => { t.x = B - 1 - t.x; }); m.raeume.forEach(r => { r.x = B - r.x - r.w; }); m.deko.forEach(d => { d.x = d.art === 'baum' ? B - d.x : B - d.x - d.w; });
    for (const k in m.punkte) m.punkte[k] = [B - 1 - m.punkte[k][0], m.punkte[k][1]];
    return m;
  }
  return { bauen: (n, spiegel) => spiegel ? spiegeln(bau[n]()) : bau[n](), namen: Object.keys(bau) };
})();
