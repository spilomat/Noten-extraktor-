"""Baut spiel/daten/essen.js aus OpenStreetMap Rohdaten (Overpass JSON).

Aufruf: python3 -I werkzeug/karte_bauen.py <Ordner mit Rohdaten>
Erwartet dort: a.json (Hauptstraßen), b.json (Wohnstraßen), c.json (Grenzen),
q2.json (Wachen, Kliniken) und optional w*.json (Wasser), f*.json (Wald),
jeweils mit "out body geom" abgefragt. Daten: OpenStreetMap, Lizenz ODbL.
"""
import glob, json, math, os, sys
from collections import defaultdict

ROH = sys.argv[1]
ZIEL = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'spiel', 'daten', 'essen.js')
LAT0, LON0 = 51.44, 7.015
KX = 111320 * math.cos(math.radians(LAT0)); KY = 111320

def lade(n):
    p = os.path.join(ROH, n)
    return json.load(open(p))['elements'] if os.path.exists(p) else []
def xy(p): return ((p['lon'] - LON0) * KX, -(p['lat'] - LAT0) * KY)

def ringe(rel):
    """Äußere Wege einer Relation zu geschlossenen Ringen verbinden."""
    teile = [[(round(q['lon'], 7), round(q['lat'], 7)) for q in m['geometry'] if q]
             for m in rel['members'] if m['type'] == 'way' and m.get('role') in ('outer', '') and m.get('geometry')]
    aus = []
    while teile:
        r = teile.pop()
        weiter = True
        while r[0] != r[-1] and weiter:
            weiter = False
            for i, t in enumerate(teile):
                if t[0] == r[-1]: r += t[1:]
                elif t[-1] == r[-1]: r += t[::-1][1:]
                else: continue
                teile.pop(i); weiter = True; break
        if len(r) > 3: aus.append([((lo - LON0) * KX, -(la - LAT0) * KY) for lo, la in r])
    return aus

def glatt(pts, tol):
    if len(pts) < 3: return pts
    halt = {0, len(pts) - 1}; st = [(0, len(pts) - 1)]
    if pts[0] == pts[-1]:
        m = max(range(len(pts)), key=lambda i: math.dist(pts[i], pts[0])); halt.add(m); st = [(0, m), (m, len(pts) - 1)]
    while st:
        a, b = st.pop(); ax, ay = pts[a]; bx, by = pts[b]; dx, dy = bx - ax, by - ay; l2 = dx * dx + dy * dy
        bd, bi = 0, None
        for i in range(a + 1, b):
            px, py = pts[i]; t = max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) if l2 else 0
            d = math.hypot(px - ax - t * dx, py - ay - t * dy)
            if d > bd: bd, bi = d, i
        if bd > tol: halt.add(bi); st += [(a, bi), (bi, b)]
    return [pts[i] for i in sorted(halt)]

def drin(p, ring):
    x, y = p; c = False; j = len(ring) - 1
    for i in range(len(ring)):
        xi, yi = ring[i]; xj, yj = ring[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi: c = not c
        j = i
    return c
def flaeche(r): return abs(sum(r[i][0] * r[i - 1][1] - r[i - 1][0] * r[i][1] for i in range(len(r)))) / 2
def flach(pts):
    aus = []; px = py = 0
    for x, y in pts:
        x, y = round(x), round(y); aus += [x - px, y - py]; px, py = x, y
    return aus

grenzen = lade('c.json')
essen = next(e for e in grenzen if e['tags']['admin_level'] == '6' and e['tags']['name'] == 'Essen')
stadt = max(ringe(essen), key=flaeche)

# Straßen
KL = {'motorway': 0, 'trunk': 0, 'primary': 1, 'secondary': 2, 'tertiary': 3, 'unclassified': 4, 'residential': 5, 'living_street': 5}
wege = []
for e in lade('a.json') + lade('b.json'):
    t = e['tags']; hw = t['highway'].replace('_link', '')
    pts = [xy(p) for p in e['geometry']]
    if t.get('access') in ('private', 'no') or not any(drin(p, stadt) for p in pts[::3] + [pts[-1]]): continue
    ow = t.get('oneway') in ('yes', '1', 'true') or hw == 'motorway' or t.get('junction') == 'roundabout'
    wege.append((e['nodes'], pts, KL[hw], ow and (KL[hw] <= 1 or t.get('junction') == 'roundabout'), t.get('name') or t.get('ref', '')))
zahl = defaultdict(int)
for n, *_ in wege:
    for i, k in enumerate(n): zahl[k] += 2 if i in (0, len(n) - 1) else 1
kanten = []; pos = {}
for n, pts, kl, ow, name in wege:
    a = 0
    for i in range(1, len(n)):
        if zahl[n[i]] > 1:
            kanten.append((n[a], n[i], pts[a:i + 1], kl, ow, name)); pos[n[a]] = pts[a]; pos[n[i]] = pts[i]; a = i
# größte zusammenhängende Komponente (beide Richtungen erreichbar)
vor, rueck = defaultdict(list), defaultdict(list)
for a, b, _, _, ow, _ in kanten:
    vor[a].append(b); rueck[b].append(a)
    if not ow: vor[b].append(a); rueck[a].append(b)
start = max(pos, key=lambda k: -math.hypot(*pos[k]) if len(vor[k]) > 2 else -1e9)
def reich(g):
    s = {start}; st = [start]
    while st:
        for m in g[st.pop()]:
            if m not in s: s.add(m); st.append(m)
    return s
ok = reich(vor) & reich(rueck)
kanten = [k for k in kanten if k[0] in ok and k[1] in ok and k[0] != k[1]]
idx = {}; knoten = []
def nr(k):
    if k not in idx: idx[k] = len(knoten); knoten.append(pos[k])
    return idx[k]
namen = {}; K = []
for a, b, pts, kl, ow, name in kanten:
    laenge = sum(math.dist(pts[i], pts[i - 1]) for i in range(1, len(pts)))
    K.append([nr(a), nr(b), kl, int(ow), namen.setdefault(name, len(namen)), round(laenge), flach(glatt(pts, 6))[2:-2] and flach(glatt(pts, 6))])

# Stadtteile
teile = []
for e in grenzen:
    if e['tags']['admin_level'] != '10': continue
    r = max(ringe(e), key=flaeche, default=None)
    if not r: continue
    m = (sum(p[0] for p in r) / len(r), sum(p[1] for p in r) / len(r))
    if drin(m, stadt): teile.append([e['tags']['name'], round(m[0]), round(m[1]), flach(glatt(r, 12))])

# Wachen und Kliniken
orte = []
for e in lade('q2.json'):
    p = xy(e.get('center') or e); n = e['tags'].get('name', '')
    if drin(p, stadt): orte.append([e['tags']['amenity'], n, round(p[0]), round(p[1])])

def flaechen(muster, mindest):
    aus = []; gesehen = set()
    for f in sorted(glob.glob(os.path.join(ROH, muster))):
        try: elemente = json.load(open(f))['elements']
        except ValueError: print('übersprungen, kein JSON:', f); continue
        for e in elemente:
            if (e['type'], e['id']) in gesehen: continue
            gesehen.add((e['type'], e['id']))
            rs = ringe(e) if e['type'] == 'relation' else [[xy(p) for p in e['geometry']]]
            for r in rs:
                if len(r) > 3 and flaeche(r) > mindest and any(drin(p, stadt) for p in r[::5]): aus.append(flach(glatt(r, 9)))
    return aus
daten = dict(stadt=flach(glatt(stadt, 8)), knoten=flach(knoten), kanten=K, namen=list(namen), teile=teile, orte=orte,
             wasser=flaechen('w*.json', 4000), wald=flaechen('f*.json', 25000))
with open(ZIEL, 'w') as f:
    f.write('// Kartendaten: © OpenStreetMap-Mitwirkende, Lizenz ODbL 1.0. Erzeugt mit werkzeug/karte_bauen.py\nwindow.KARTE=')
    json.dump(daten, f, ensure_ascii=False, separators=(',', ':')); f.write(';\n')
print('Knoten', len(knoten), 'Kanten', len(K), 'Stadtteile', len(teile), 'Orte', len(orte), 'Wasser', len(daten['wasser']), 'Wald', len(daten['wald']), 'KB', os.path.getsize(ZIEL) // 1024)
