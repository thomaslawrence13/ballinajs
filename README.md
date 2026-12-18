# Ballina, Co. Mayo — 3D town model

A walkable 3D model of Ballina built from real map data. The street plan, building footprints, the River Moy, its bridges and weir, and the ground levels all come from OpenStreetMap and the EU-DEM terrain model. Facades and roofs follow the town's recorded vernacular (NIAH): rendered and painted terraces under slate, sash and uPVC windows, panelled doors with fanlights, and painted shopfronts with fascias, pilasters and stall risers. Business names on the fascias come from OSM.

The earlier game (*PÚKA — Mischief on the Moy*) has been retired. It is still in the git history.

## View it

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

Everything is inlined except three.js r128, which loads from a CDN. A WebGL-capable browser is required.

| Mode | Controls |
| --- | --- |
| Fly | Drag to turn · right-drag or Shift-drag to pan · wheel or pinch to zoom · WASD to move · Q/E to rotate |
| Walk | Drag to look · WASD or arrow keys to walk · Shift to hurry. Buildings and the river block the way. |

The panel has viewpoints: the town, Lower Bridge, Upper Bridge, the cathedral, the Ridge Pool and weir, Pearse Street, Tone Street, Bridge Street and Ardnaree.

## Coordinates

Units are metres. x points east and z points south, so north is −z. The origin is 54.1149 N, 9.1530 W. The Moy runs north-north-east through the model, with the town centre on the west bank and Ardnaree and the cathedral on the east bank.

## How it is built

| Step | File | What it does |
| --- | --- | --- |
| Bake | `tools/bake.py` | Reads an OSM extract and a DEM grid. Writes `data/ballina.json`: buildings (footprints, levels, front and party walls, roof form and ridge axis, shop names), road centrelines and widths, merged carriageway, footpath, parking and green polygons, river, banks and weir, trees, walls and terrain. Needs `shapely`. |
| Build | `tools/build.py` | Inlines `data/ballina.json`, `src/cathedral.js` and `src/viewer.js` into `src/page.html` to make `index.html`. |
| Viewer | `src/viewer.js` | Builds the scene in three.js: draped ground surfaces, kerbs and markings, water and quay walls, masonry arch bridges, buildings with a procedural facade shader, gable and hip roofs with chimneys, trees, and the camera controls. |
| Cathedral | `src/cathedral.js` | A detailed model of St Muredach's Cathedral, placed and turned to its OSM footprint. |

To rebuild after editing the source:

```bash
python3 tools/build.py
```

To re-bake from fresh data, fetch an OSM extract (bbox 54.1070,−9.1640 to 54.1220,−9.1420) plus the full Moy relations so the river polygon closes, and an elevation grid with `tools/fetch_dem.py dem.json` (EU-DEM 25 m via OpenTopoData, 40 m spacing). Then run:

```bash
python3 tools/bake.py map.osm dem.json data/ballina.json relation_2607965.osm relation_2701754.osm
python3 tools/build.py
```

## Known simplifications

- Ground heights come from a 25 m DEM, so small slopes and steps are smoothed. Water levels are set by hand: 1.0 m below the salmon weir (tidal) and 3.0 m above it.
- Facade details (bay rhythm, window styles, door colours, wall colours) are generated per building from the NIAH patterns, not surveyed building by building.
- Arch counts and profiles for the Lower and Upper Bridges follow the NIAH records. Their spans are fitted to the OSM river width.

## Documentation

- `docs/ballina-reality-audit.md`: the comparison of the old game against the real town that led to this rebuild.
- `docs/pearse-street-register.md`: the Pearse Street building register.

## Credits

Map data © OpenStreetMap contributors, available under the Open Database Licence (ODbL). Terrain: EU-DEM v1.1 (Copernicus Land Monitoring Service), served by OpenTopoData. Building descriptions: National Inventory of Architectural Heritage (NIAH).
