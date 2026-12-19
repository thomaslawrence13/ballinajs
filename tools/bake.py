#!/usr/bin/env python3
"""Bake OpenStreetMap + EU-DEM data for central Ballina into compact model data.

usage: python3 tools/bake.py map.osm dem.json data/ballina.json [relation_full.osm ...]

map.osm  : OSM API extracts, bbox 54.1070,-9.1640 .. 54.1220,-9.1420 and the strip east of it
           to -9.1305 (Greenhills), merged into one file
extra    : /api/0.6/relation/<id>/full for the Moy water multipolygons (2607965, 2701754),
           whose outer rings reach beyond the bbox
dem.json : EU-DEM 25 m samples on a 40 m grid (opentopodata eudem25m), see tools/fetch_dem.py
Output coordinates are metres: x east, z south (three.js), origin 54.1149 N 9.1530 W.
Polygons are counter-clockwise in the (x, z) plane, so an edge (dx, dz) faces (dz, -dx).
"""
import sys, json, math, hashlib
import xml.etree.ElementTree as ET
from shapely.geometry import Polygon, LineString, Point, MultiPolygon, box
from shapely.ops import unary_union, linemerge, polygonize
from shapely.strtree import STRtree
from shapely import affinity

LAT0, LON0 = 54.1149, -9.1530
KX = 111320 * math.cos(math.radians(LAT0)); KY = 110574
XMIN, XMAX, ZMIN, ZMAX = -740, 1440, -860, 860

osm = ET.parse(sys.argv[1]).getroot()
dem = json.load(open(sys.argv[2]))
OUT = sys.argv[3]
EXTRA = [ET.parse(f).getroot() for f in sys.argv[4:]]

def xz(lat, lon): return ((lon - LON0) * KX, -(lat - LAT0) * KY)
nodes = {}; ntags = {}
for extra in EXTRA:
    for n in extra.iter('node'): nodes[n.get('id')] = xz(float(n.get('lat')), float(n.get('lon')))
for n in osm.iter('node'):
    nodes[n.get('id')] = xz(float(n.get('lat')), float(n.get('lon')))
    t = {x.get('k'): x.get('v') for x in n.findall('tag')}
    if t: ntags[n.get('id')] = t
ways = {}
for w in [w for e in EXTRA for w in e.iter('way')] + list(osm.iter('way')):
    t = {x.get('k'): x.get('v') for x in w.findall('tag')}
    pts = [nodes[r.get('ref')] for r in w.findall('nd') if r.get('ref') in nodes]
    ways[w.get('id')] = (t, pts, [r.get('ref') for r in w.findall('nd')])
rels = []; seen_rel = set()
for r in list(osm.iter('relation')) + [r for e in EXTRA for r in e.iter('relation')]:
    if r.get('id') in seen_rel: rels = [x for x in rels if x[2] != r.get('id')]
    seen_rel.add(r.get('id'))
    t = {x.get('k'): x.get('v') for x in r.findall('tag')}
    rels.append((t, [(m.get('type'), m.get('ref'), m.get('role')) for m in r.findall('member')], r.get('id')))

def h32(s):
    return int(hashlib.md5(str(s).encode()).hexdigest()[:8], 16) / 0xffffffff

def ccw(coords):
    c = list(coords)
    if c[0] == c[-1]: c = c[:-1]
    a = sum(c[i][0] * c[(i + 1) % len(c)][1] - c[(i + 1) % len(c)][0] * c[i][1] for i in range(len(c)))
    return c if a > 0 else c[::-1]

def rnd(c): return [[round(x, 2), round(z, 2)] for x, z in c]

def poly_from_rel(members):
    lines = [LineString(ways[ref][1]) for typ, ref, role in members
             if typ == 'way' and ref in ways and role in ('outer', '') and len(ways[ref][1]) > 1]
    polys = list(polygonize(linemerge(lines) if lines else []))
    holes = [Polygon(ways[ref][1]) for typ, ref, role in members
             if typ == 'way' and ref in ways and role == 'inner' and len(ways[ref][1]) > 3]
    g = unary_union(polys)
    for hpoly in holes: g = g.difference(hpoly)
    return g

AREA = box(XMIN, ZMIN, XMAX, ZMAX)

# ---------------- terrain ----------------
nx, ny, S, X0, Y0 = dem['nx'], dem['ny'], dem['s'], dem['x0'], dem['y0']
H = dem['h']
# fill gaps from neighbours
for _ in range(4):
    for j in range(ny):
        for i in range(nx):
            if H[j * nx + i] is None:
                nb = [H[jj * nx + ii] for ii, jj in ((i - 1, j), (i + 1, j), (i, j - 1), (i, j + 1))
                      if 0 <= ii < nx and 0 <= jj < ny and H[jj * nx + ii] is not None]
                if nb: H[j * nx + i] = sum(nb) / len(nb)
# dem rows run south->north in metres north (y); convert to z = -y rows
terrain = {'x0': X0, 'z0': -(Y0 + (ny - 1) * S), 's': S, 'nx': nx, 'nz': ny,
           'h': [round(H[(ny - 1 - j) * nx + i], 2) for j in range(ny) for i in range(nx)]}

def th(x, z):
    fx = (x - terrain['x0']) / S; fz = (z - terrain['z0']) / S
    i = max(0, min(nx - 2, int(math.floor(fx)))); j = max(0, min(ny - 2, int(math.floor(fz))))
    u = min(1, max(0, fx - i)); v = min(1, max(0, fz - j)); hh = terrain['h']
    a = hh[j * nx + i]; b = hh[j * nx + i + 1]; c = hh[(j + 1) * nx + i]; d = hh[(j + 1) * nx + i + 1]
    return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v

# ---------------- water ----------------
water = []
for t, mem, _rid in rels:
    if t.get('natural') == 'water' or t.get('waterway') == 'riverbank':
        g = poly_from_rel(mem)
        water.append(g)
for wid, (t, pts, refs) in ways.items():
    if (t.get('natural') == 'water' or t.get('waterway') == 'riverbank') and len(pts) > 3 and refs[0] == refs[-1]:
        water.append(Polygon(pts))
river = unary_union([w.buffer(0) for w in water]).intersection(AREA.buffer(200))
weir = [ways[w][1] for w in ways if ways[w][0].get('waterway') == 'weir']
streams = [rnd(pts) for wid, (t, pts, r) in ways.items() if t.get('waterway') in ('stream', 'ditch', 'drain') and len(pts) > 1]

def polys(g):
    if g.is_empty: return []
    if isinstance(g, Polygon): return [g]
    return [p for p in getattr(g, 'geoms', []) if isinstance(p, Polygon)]

# ---------------- roads ----------------
WIDTH = {'trunk': 7.6, 'primary': 7.2, 'secondary': 6.6, 'tertiary': 6.2, 'unclassified': 5.4,
         'residential': 5.6, 'living_street': 4.6, 'service': 3.6, 'track': 3.0,
         'footway': 2.0, 'path': 1.6, 'cycleway': 2.4, 'steps': 2.0, 'pedestrian': 5.0}
CAR = {'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'service', 'track'}
roads = []; carlines = []; named = []
for wid, (t, pts, refs) in ways.items():
    hw = t.get('highway')
    if hw not in WIDTH or len(pts) < 2: continue
    if t.get('area') == 'yes': continue
    w = WIDTH[hw]
    if hw == 'service' and t.get('service') in ('parking_aisle', 'driveway'): w = 3.0
    ln = LineString(pts)
    if not ln.intersects(AREA): continue
    r = {'k': hw, 'w': w, 'p': rnd(pts), 'id': wid}
    if t.get('name'): r['n'] = t['name']
    if t.get('bridge') == 'yes': r['b'] = 1
    if t.get('oneway') == 'yes': r['o'] = 1
    roads.append(r)
    if hw in CAR: carlines.append((ln, w, hw, t.get('bridge') == 'yes', t.get('name'), refs))
    if t.get('name') and hw in CAR and hw != 'service': named.append((ln, t['name'], hw))

# junction nodes (degree >= 3 among car roads)
deg = {}
for ln, w, hw, br, nm, refs in carlines:
    for k, r in enumerate(refs):
        deg[r] = deg.get(r, 0) + (2 if 0 < k < len(refs) - 1 else 1)
junctions = [[round(nodes[r][0], 2), round(nodes[r][1], 2)] for r, d in deg.items() if d >= 3 and r in nodes]

URBAN = {'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street'}
carriage = unary_union([ln.buffer(w / 2, cap_style=2, join_style=1) for ln, w, hw, br, nm, refs in carlines if not br])
carriage_round = unary_union([ln.buffer(w / 2, cap_style=1, join_style=1) for ln, w, hw, br, nm, refs in carlines if not br])
carriage = unary_union([carriage, carriage_round])
foot_lines = [LineString(r['p']) for r in roads if r['k'] in ('footway', 'path', 'cycleway', 'steps', 'pedestrian') and 'b' not in r]

# ---------------- buildings ----------------
CENTRE = {'Pearse Street', 'Tone Street', 'Garden Street', 'Bridge Street', 'Bury Street', 'Lord Edward Street',
          'Teeling Street', "O'Rahilly Street", 'Market Street', 'Humbert Street', 'Dillon Terrace', 'Tolan Street',
          'Casement Street', 'Abbey Street', 'Kevin Barry Street', 'Emmet Street', 'Hill Street', 'Walsh Street',
          'James Connolly Street', 'Barrett Street', 'McDermott Street', 'Cathedral Road', 'Arbuckle Row',
          'Market Lane', 'Lower Bridge', 'Upper Bridge', 'Circular Road', 'Pound Street', 'Morrison Terrace'}
SHOPST = {'Pearse Street', 'Tone Street', 'Garden Street', 'Bridge Street', 'Bury Street', 'Lord Edward Street',
          'Teeling Street', "O'Rahilly Street", 'Market Street', 'Humbert Street', 'Dillon Terrace', 'Tolan Street',
          'Casement Street', 'Abbey Street', 'Kevin Barry Street'}

blds = []
for wid, (t, pts, refs) in ways.items():
    if 'building' in t and len(pts) > 3 and refs[0] == refs[-1]:
        blds.append((wid, t, Polygon(pts).buffer(0)))
for t, mem, _rid in rels:
    if 'building' in t:
        g = poly_from_rel(mem)
        for p in polys(g): blds.append(('r' + str(len(blds)), t, p))
blds = [(i, t, p) for i, t, p in blds if p.area > 6 and p.intersects(AREA)]
tree_b = STRtree([p for i, t, p in blds])
bound_b = [p.exterior for i, t, p in blds]
tree_named = STRtree([n[0] for n in named])

poi_pts = [(Point(nodes[k]), v) for k, v in ntags.items() if ('shop' in v or v.get('amenity') in (
    'pub', 'bar', 'cafe', 'restaurant', 'fast_food', 'bank', 'pharmacy', 'post_office', 'bookmaker', 'doctors')
    or 'office' in v) and 'name' in v]
tree_poi = STRtree([p for p, v in poi_pts])

SPECIAL = {'cathedral', 'church'}

def obb(p):
    r = p.minimum_rotated_rectangle
    c = list(r.exterior.coords)[:4]
    e1 = (c[1][0] - c[0][0], c[1][1] - c[0][1]); e2 = (c[2][0] - c[1][0], c[2][1] - c[1][1])
    return r, c, math.hypot(*e1), math.hypot(*e2), e1, e2

def nearest_street(pt, maxd=16):
    best = None
    for k in tree_named.query(pt.buffer(maxd)):
        ln, nm, hw = named[k]
        d = ln.distance(pt)
        if d < maxd and (best is None or d < best[0]): best = (d, nm, hw, ln)
    return best

out_b = []; stats = {}
for idx, (wid, t, p) in enumerate(blds):
    kind = t.get('building')
    p = p.simplify(0.25, preserve_topology=True)
    if p.is_empty or not isinstance(p, Polygon): continue
    if p.interiors: p = Polygon(p.exterior)
    coords = ccw(p.exterior.coords)
    if len(coords) < 3: continue
    p = Polygon(coords)
    n = len(coords)
    # neighbours for party walls
    near = [k for k in tree_b.query(p.buffer(1.0)) if k != idx]
    # edge classification
    edges = []
    best_front = None
    for k in range(n):
        a = coords[k]; b = coords[(k + 1) % n]
        dx, dz = b[0] - a[0], b[1] - a[1]; L = math.hypot(dx, dz)
        if L < 1e-6: edges.append(('p', L, None)); continue
        nxv, nzv = dz / L, -dx / L
        samples = [(a[0] + dx * f, a[1] + dz * f) for f in (0.2, 0.5, 0.8)]
        party = near and all(min(bound_b[j].distance(Point(s)) for j in near) < 0.8 for s in samples)
        mid = (a[0] + dx / 2 + nxv * 3, a[1] + dz / 2 + nzv * 3)
        st = nearest_street(Point(mid))
        edges.append(('p' if party else 'w', L, st))
        if not party and st and L > 2.5:
            score = st[0] - min(L, 12) * 0.25 + (0 if st[2] != 'service' else 5)
            if best_front is None or score < best_front[0]: best_front = (score, k, st)
    front = best_front[1] if best_front else -1
    street = best_front[2][1] if best_front else None
    area = p.area
    h = h32(wid)
    # levels
    lv = None
    if t.get('building:levels'):
        try: lv = max(1, int(float(t['building:levels'])))
        except ValueError: lv = None
    centre = street in CENTRE
    if lv is None:
        if kind in ('shed', 'garage', 'garages', 'greenhouse', 'roof', 'carport', 'hut'): lv = 1
        elif kind in ('retail', 'commercial', 'industrial', 'warehouse', 'supermarket') : lv = 1 if area > 700 else 2
        elif kind in ('school', 'public', 'office', 'hotel', 'bank'): lv = 3 if centre else 2
        elif area < 22: lv = 1
        elif centre: lv = 3 if h < 0.58 else 2
        elif kind == 'house' and area > 115 and not any(e[0] == 'p' for e in edges): lv = 1 if h < 0.35 else 2
        else: lv = 2
    # shop
    shop = None
    for k in tree_poi.query(p.buffer(2.5)):
        pt, v = poi_pts[k]
        if p.buffer(2.5).contains(pt):
            shop = v['name']; break
    commercial = bool(shop) or (street in SHOPST and kind not in ('house',) and lv >= 2 and h32(wid + 's') < 0.75) \
        or (street in SHOPST and kind == 'house' and h32(wid + 's') < 0.35)
    if kind in ('retail', 'commercial', 'bank', 'hotel'): commercial = True
    # parts: main block (pitched) + rear return
    parts = []
    big = kind in ('retail', 'commercial', 'industrial', 'warehouse', 'school', 'train_station', 'fire_station', 'public') and area > 250
    roof_ok = not big and kind not in ('roof', 'construction', 'ruins') and area < 900
    r, oc, l1, l2, e1, e2 = obb(p)
    rect_ratio = area / max(r.area, 1e-6)
    eaves = (3.3 + (lv - 1) * 3.0) if kind not in ('shed', 'garage', 'greenhouse') else 2.6
    if commercial and lv >= 2: eaves += 0.4
    if big and lv == 1: eaves = 6.5
    if kind == 'roof': eaves = 3.0
    flags = ''.join(e[0] for e in edges)
    if front >= 0: flags = flags[:front] + 'f' + flags[front + 1:]
    def part(poly, eh, roof, axis=None, fl=None):
        c = ccw(poly.exterior.coords)
        d = {'g': rnd(c), 'h': round(eh, 2), 'r': roof}
        if axis is not None: d['a'] = [round(axis[0], 4), round(axis[1], 4)]
        if fl is not None: d['e'] = fl
        return d
    def edge_flags(poly):
        c = ccw(poly.exterior.coords); m = len(c); fl = ''
        for k in range(m):
            a = c[k]; b = c[(k + 1) % m]
            mx, mz = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
            # match to an original edge
            best = None
            for j in range(n):
                A = coords[j]; B = coords[(j + 1) % n]
                d = LineString([A, B]).distance(Point(mx, mz))
                if best is None or d < best[0]: best = (d, j)
            fl += (flags[best[1]] if best and best[0] < 0.3 else 'i')
        return fl
    if roof_ok and kind not in SPECIAL:
        if front >= 0:
            a = coords[front]; b = coords[(front + 1) % n]
            ux, uz = b[0] - a[0], b[1] - a[1]; L = math.hypot(ux, uz); ux /= L; uz /= L
        else:
            ux, uz = (e1 if l1 >= l2 else e2); L = math.hypot(ux, uz); ux /= L; uz /= L
        # local frame: s along u, t along inward normal
        nxv, nzv = -uz, ux  # inward for CCW
        loc = affinity.affine_transform(p, [ux, uz, nxv, nzv, 0, 0])  # (s, t)
        s0, t0, s1, t1 = loc.bounds
        depth = t1 - t0
        main_d = min(depth, 9.5 if kind != 'house' or lv > 1 else 8.5)
        if front < 0: main_d = depth
        inv = lambda g: affinity.affine_transform(g, [ux, nxv, uz, nzv, 0, 0])
        band = box(s0 - 1, t0, s1 + 1, t0 + main_d)
        main_loc = loc.intersection(band)
        ok = isinstance(main_loc, Polygon) and main_loc.area > 0.88 * main_loc.minimum_rotated_rectangle.area
        main = None
        if ok:
            mrr = main_loc.minimum_rotated_rectangle
            main = inv(mrr if mrr.area < main_loc.area * 1.04 else main_loc).intersection(p)
            if not (isinstance(main, Polygon) and len(ccw(main.exterior.coords)) == 4): main = None
        if main is None and front >= 0:
            # irregular blocks: a pitched front range along the street edge only, the rest as rear returns
            fa = affinity.affine_transform(Point(coords[front]), [ux, uz, nxv, nzv, 0, 0])
            fb = affinity.affine_transform(Point(coords[(front + 1) % n]), [ux, uz, nxv, nzv, 0, 0])
            sa, sb = min(fa.x, fb.x), max(fa.x, fb.x); tf = (fa.y + fb.y) / 2
            if sb - sa > 3.5:
                for dd in (main_d, 8.0, 6.5, 5.2):
                    if dd > depth + 0.5: continue
                    rb = box(sa + 0.02, tf + 0.02, sb - 0.02, tf + dd)
                    if loc.intersection(rb).area >= 0.975 * rb.area:
                        main = inv(rb); break
        if main is not None:
            if True:
                roof = 1
                if 'p' not in flags and h32(wid + 'r') < (0.6 if kind == 'house' and not centre else 0.4): roof = 2
                if kind in ('shed', 'garage', 'greenhouse'): roof = 1
                parts.append(part(main, eaves, roof, (ux, uz), edge_flags(main)))
                rest = p.difference(main.buffer(0.02))
                for rp in polys(rest):
                    if rp.area < 4: continue
                    rp = rp.simplify(0.2)
                    if not isinstance(rp, Polygon) or rp.is_empty: continue
                    rl = max(1, lv - 1) if lv > 1 else 1
                    reh = 3.0 + (rl - 1) * 2.9
                    rr_ok = rp.area > 0.88 * rp.minimum_rotated_rectangle.area and len(ccw(rp.exterior.coords)) == 4
                    if rr_ok:
                        ro, oc2, m1, m2, f1, f2 = obb(rp)
                        ax = f1 if m1 <= m2 else f2  # ridge across the short span -> along longer? keep gable along long side
                        ax = f2 if m1 <= m2 else f1
                        LL = math.hypot(*ax)
                        parts.append(part(rp, reh, 1, (ax[0] / LL, ax[1] / LL), edge_flags(rp)))
                    else:
                        parts.append(part(rp, reh, 0, None, edge_flags(rp)))
    if not parts:
        roof = 0
        if roof_ok and rect_ratio > 0.88 and len(coords) == 4 and kind not in SPECIAL:
            ax = e1 if l1 >= l2 else e2; LL = math.hypot(*ax)
            parts.append(part(p, eaves, 2 if kind == 'house' else 1, (ax[0] / LL, ax[1] / LL), flags))
        else:
            parts.append(part(p, eaves, 0, None, flags))
    b = {'k': kind, 'l': lv, 'p': parts, 'y': round(min(th(x, z) for x, z in coords), 2),
         'y2': round(max(th(x, z) for x, z in coords), 2)}
    if street: b['s'] = street
    if commercial: b['c'] = 1
    if shop: b['sn'] = shop[:28]
    if t.get('name'): b['n'] = t['name']
    if kind in SPECIAL or t.get('amenity') == 'place_of_worship': b['x'] = 1
    out_b.append(b)
    stats[kind] = stats.get(kind, 0) + 1

# ---------------- surfaces ----------------
def landpolys(pred):
    gs = []
    for wid, (t, pts, refs) in ways.items():
        if pred(t) and len(pts) > 3 and refs[0] == refs[-1]: gs.append(Polygon(pts).buffer(0))
    for t, mem, _rid in rels:
        if pred(t): gs.append(poly_from_rel(mem))
    return unary_union(gs).intersection(AREA) if gs else Polygon()

bldg_union = unary_union([p for i, t, p in blds])
green = landpolys(lambda t: t.get('landuse') in ('grass', 'meadow', 'recreation_ground', 'village_green', 'cemetery')
                  or t.get('leisure') in ('park', 'garden', 'playground') or t.get('amenity') == 'grave_yard')
pitch = landpolys(lambda t: t.get('leisure') in ('pitch', 'sports_centre', 'track'))
parking = landpolys(lambda t: t.get('amenity') in ('parking',))
# retail and industrial land is hard-standing only around its buildings (yards, service roads, loading bays);
# the rest of a mapped business-park polygon is usually still grass or rough ground
works = landpolys(lambda t: t.get('landuse') in ('retail', 'commercial', 'industrial', 'railway'))
parking = unary_union([parking, works.intersection(unary_union([p for i, t, p in blds if p.area > 150 and t.get('building') not in ('house', 'residential', 'detached', 'semidetached_house', 'terrace')]).buffer(22, join_style=2))])
wood = landpolys(lambda t: t.get('natural') in ('wood', 'scrub') or t.get('landuse') == 'forest')

# footpaths: along urban car roads in built-up areas, 2.2 m each side
fp_src = []
for ln, w, hw, br, nm, refs in carlines:
    if br or hw not in URBAN: continue
    fp_src.append(ln.buffer(w / 2 + 2.1, cap_style=2, join_style=2))
footpath = unary_union(fp_src)
# keep footpaths only where buildings are near (built-up frontage) or in the centre
builtup = bldg_union.buffer(14)
footpath = footpath.intersection(builtup).difference(carriage).difference(bldg_union).difference(river)
footways = unary_union([l.buffer(1.0, cap_style=2) for l in foot_lines]).difference(carriage).difference(bldg_union).difference(river)
carriage = carriage.difference(river).intersection(AREA)
parking = parking.difference(carriage).difference(bldg_union)
green = green.difference(carriage).difference(bldg_union).difference(footpath)

def pack(g, tol=0.15):
    out = []
    for pg in polys(g.simplify(tol, preserve_topology=True)):
        if pg.area < 1: continue
        out.append([rnd(ccw(pg.exterior.coords))] + [rnd(list(r.coords)[:-1]) for r in pg.interiors])
    return out

# quay: river edges within the town reach (between the weir and the downstream end of the built-up area)
river_edge = [rnd(list(pg.exterior.coords)) for pg in polys(river)]

trees = []
for k, v in ntags.items():
    if v.get('natural') == 'tree':
        x, z = nodes[k]
        if XMIN < x < XMAX and ZMIN < z < ZMAX: trees.append([round(x, 1), round(z, 1)])
treerows = [rnd(pts) for wid, (t, pts, refs) in ways.items() if t.get('natural') in ('tree_row', 'hedge') or t.get('barrier') == 'hedge']
walls = [rnd(pts) for wid, (t, pts, refs) in ways.items() if t.get('barrier') in ('wall', 'retaining_wall') and len(pts) > 1]
lamps = [[round(nodes[k][0], 1), round(nodes[k][1], 1)] for k, v in ntags.items() if v.get('highway') == 'street_lamp']

# The river is simplified once so the water, banks and quay walls share one edge.
river_s = unary_union([pg for pg in polys(river.simplify(0.3, preserve_topology=True)) if pg.area >= 1])
DOMAIN = box(-900, -1100, 1500, 1100)
bank = river_s.buffer(8, join_style=2, mitre_limit=3).difference(river_s).intersection(DOMAIN)

data = {
    'origin': [LAT0, LON0], 'bounds': [XMIN, ZMIN, XMAX, ZMAX], 'terrain': terrain,
    'buildings': out_b, 'roads': roads, 'junctions': junctions,
    'carriage': pack(carriage, 0.2), 'footpath': pack(footpath, 0.2), 'footways': pack(footways, 0.2),
    'green': pack(green, 0.5), 'pitch': pack(pitch, 0.5), 'parking': pack(parking, 0.3), 'wood': pack(wood, 0.8),
    'river': pack(river_s, 0), 'bank': pack(bank, 0), 'weir': [rnd(w) for w in weir], 'streams': streams,
    'trees': trees, 'treerows': treerows, 'walls': walls, 'lamps': lamps,
}
s = json.dumps(data, separators=(',', ':'))
open(OUT, 'w').write(s)
print('buildings', len(out_b), stats, 'roads', len(roads), 'bytes', len(s))
