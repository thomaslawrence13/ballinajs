#!/usr/bin/env python3
"""Assemble index.html from src/page.html, data/ballina.json and the src scripts.

Usage: python3 tools/build.py
The page inlines everything (except three.js from a CDN) so it opens from file://.
"""
import json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rd = lambda p: open(os.path.join(ROOT, p), encoding='utf-8').read()

page = rd('src/page.html')
D = json.loads(rd('data/ballina.json'))
if os.path.exists(os.path.join(ROOT, 'data/extras.json')): D['x'] = json.loads(rd('data/extras.json'))   # tools/bake_extras.py
data = json.dumps(D, separators=(',', ':')).replace('</', '<\\/')
for key, text in (('/*DATA*/', data), ('/*CATHEDRAL*/', rd('src/cathedral.js')), ('/*VIEWER*/', rd('src/viewer.js'))):
    assert key in page, key
    page = page.replace(key, text, 1)
open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8').write(page)
print('index.html', len(page), 'bytes')
