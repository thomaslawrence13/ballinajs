#!/usr/bin/env python3
"""Bake the small OpenStreetMap features the main bake leaves out: street furniture,
crossings, signs, car parks, sports pitches, the railway, graveyards, tanks and playgrounds.

usage: python3 tools/bake_extras.py all.osm (the merged extract, see tools/bake.py) data/extras.json

all.osm (the merged extract, see tools/bake.py) is the same OSM API extract as tools/bake.py (bbox 54.1070,-9.1640 .. 54.1220,-9.1420).
Coordinates use the same frame: metres, x east, z south, origin 54.1149 N 9.1530 W.
Positions are recorded as mapped; the viewer works out which way each item faces.
"""
import sys, json, math
import xml.etree.ElementTree as ET
from shapely.geometry import Polygon, LineString
from shapely.ops import unary_union, polygonize

LAT0, LON0 = 54.1149, -9.1530
KX = 111320 * math.cos(math.radians(LAT0)); KY = 110574

def xz(lat, lon): return ((lon - LON0) * KX, -(lat - LAT0) * KY)
def r2(p): return [round(p[0], 2), round(p[1], 2)]

osm = ET.parse(sys.argv[1]).getroot()
nodes, ntags = {}, {}
for n in osm.iter('node'):
    nodes[n.get('id')] = xz(float(n.get('lat')), float(n.get('lon')))
    t = {x.get('k'): x.get('v') for x in n.findall('tag')}
    if t: ntags[n.get('id')] = t
ways = {}
for w in osm.iter('way'):
    t = {x.get('k'): x.get('v') for x in w.findall('tag')}
    refs = [r.get('ref') for r in w.findall('nd')]
    ways[w.get('id')] = (t, [nodes[r] for r in refs if r in nodes])
rels = []
for r in osm.iter('relation'):
    t = {x.get('k'): x.get('v') for x in r.findall('tag')}
    rels.append((t, [(m.get('type'), m.get('ref'), m.get('role')) for m in r.findall('member')]))

def closed_polys(pred):
    """Areas matching pred: closed ways plus multipolygon relations (outer rings only)."""
    out = []
    for wid, (t, pts) in ways.items():
        if pred(t) and len(pts) >= 4 and pts[0] == pts[-1]:
            out.append((t, Polygon(pts).buffer(0)))
    for t, mem in rels:
        if t.get('type') == 'multipolygon' and pred(t):
            lines = [LineString(ways[ref][1]) for ty, ref, role in mem if ty == 'way' and role != 'inner' and ref in ways and len(ways[ref][1]) > 1]
            if lines: out.append((t, unary_union(list(polygonize(unary_union(lines))))))
    res = []
    for t, g in out:
        for pg in (g.geoms if hasattr(g, 'geoms') else [g]):
            if pg.is_empty or pg.area < 4: continue
            c = list(pg.exterior.coords)[:-1]
            res.append((t, [r2(p) for p in c]))
    return res

pts = {}
def add(kind, p, extra=None):
    pts.setdefault(kind, []).append(r2(p) + ([extra] if extra is not None else []))

for nid, t in ntags.items():
    p = nodes[nid]
    a, hw = t.get('amenity'), t.get('highway')
    if a in ('bench', 'waste_basket', 'bicycle_parking', 'post_box', 'telephone', 'recycling', 'charging_station', 'fountain', 'drinking_water'): add(a, p)
    if t.get('leisure') == 'picnic_table': add('picnic_table', p)
    if t.get('emergency') in ('life_ring', 'defibrillator'): add(t['emergency'], p)
    if t.get('tourism') == 'information' and t.get('information') in ('board', 'map', None): add('info_board', p)
    if t.get('historic') in ('memorial', 'wayside_shrine'): add(t['historic'], p)
    if t.get('barrier') == 'bollard': add('bollard', p)
    if hw in ('stop', 'give_way', 'traffic_signals', 'bus_stop', 'mini_roundabout'): add(hw, p)
    if hw == 'crossing':
        m = t.get('crossing:markings') or ('zebra' if t.get('crossing') in ('zebra', 'marked') else 'lines' if t.get('crossing') == 'traffic_signals' else 'no')
        sig = 1 if t.get('crossing') == 'traffic_signals' or t.get('crossing_ref') == 'pelican' else 0
        add('crossing', p, [m, sig])
    if t.get('railway') == 'buffer_stop': add('buffer_stop', p)
    if t.get('man_made') in ('mast',): add('mast', p)

# crossing ways: the footway line across the road gives the walking direction
xways = []
for wid, (t, wp) in ways.items():
    if t.get('footway') == 'crossing' and len(wp) >= 2:
        m = t.get('crossing:markings') or ('zebra' if t.get('crossing') == 'zebra' else 'no')
        xways.append([r2(wp[0]), r2(wp[-1]), m, 1 if t.get('crossing') == 'traffic_signals' else 0])

rails = [[r2(p) for p in wp] for wid, (t, wp) in ways.items() if t.get('railway') == 'rail' and len(wp) > 1]
fences = [[r2(p) for p in wp] for wid, (t, wp) in ways.items() if t.get('barrier') == 'fence' and len(wp) > 1]

data = {
    'pts': pts,
    'xways': xways,
    'rails': rails,
    'fences': fences,
    'carparks': [p for t, p in closed_polys(lambda t: t.get('amenity') == 'parking' and t.get('parking', 'surface') == 'surface')],
    'pitches': [[t.get('sport', ''), p] for t, p in closed_polys(lambda t: t.get('leisure') == 'pitch')],
    'graves': [p for t, p in closed_polys(lambda t: t.get('amenity') == 'grave_yard' or t.get('landuse') == 'cemetery')],
    'tanks': [p for t, p in closed_polys(lambda t: t.get('man_made') in ('storage_tank', 'silo'))],
    'playgrounds': [p for t, p in closed_polys(lambda t: t.get('leisure') == 'playground')],
    'platforms': [p for t, p in closed_polys(lambda t: t.get('railway') == 'platform' or t.get('public_transport') == 'platform' and t.get('railway'))],
}
json.dump(data, open(sys.argv[2], 'w'), separators=(',', ':'))
print({k: (len(v) if not isinstance(v, dict) else {kk: len(vv) for kk, vv in v.items()}) for k, v in data.items()})
