# PÚKA — Mischief on the Moy

A single-file, open-world 3D romp through a stylised Ballina, Co. Mayo, built with three.js. You are the púca — Ireland's shapeshifting trickster — loose on the quays at dusk. Scatter the ducks, raid the picnics, ride anything that moves, pocket every golden spud and photograph a leaping salmon at the Ridge Pool weir, all before the Angelus rings out over St Muredach's.

Everything lives in `index.html`: geometry, lighting, physics, sound (all synthesised live), UI and save data. No build step, no dependencies to install — the only external fetch is three.js from a CDN, with fallbacks.

## Play

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

A WebGL-capable browser is required. Quality auto-scales (High / Medium / Low can be forced from the title screen), and touch devices get a virtual stick.

### Modes

| Mode | Clock | Notes |
| --- | --- | --- |
| Chill dusk | ∞ | No bell; learn the town |
| Evening | 6:00 | The classic run |
| Market day | 4:00 | Busy streets, extra traffic |

Three light presets (Blue Dusk, Golden Hour, Atlantic Morning) re-grade the whole town, including the lamp glow.

### Controls

| Key | Action |
| --- | --- |
| `WASD` | Scamper (relative to camera) |
| `SPACE` | Hop — again mid-air for a double-hop flip |
| `SHIFT` | Dash (short cooldown) |
| Drag / wheel | Orbit / zoom camera |
| `P` | Photo mode — time stands still |
| `V` | Album — saved postcards |
| `M` | Map of Béal an Átha |
| `E` | Read the lore of the nearest landmark |
| `R` | Restart the evening |
| `ESC` | Pause |

Touch: left stick moves, right drag looks.

## The town

The map follows a stylised OpenStreetMap layout of Ballina at a **nominal 1 unit = 1 metre** scale — the Moy ≈ 55 m wide, the Lower Bridge ≈ 80 m, the cathedral tower and spire ≈ 56 m. Streets, plots, the river, quays, both bridges and the Salmon Weir are modelled separately (carriageways, kerbs, footpaths, crossing points). Landmarks hand-modelled: St Muredach's Cathedral, the Jackie Clarke Collection, the Humbert Monument, the Ice House, and the Belleek woods with their fairy trail.

Compass convention: +z runs downstream (roughly NNE) and −z upstream (roughly SSW). Facing downstream, the right bank is −x: the east bank (Ardnaree), with Cathedral Road, St Muredach's, the abbey ruins and the Ice House. The town bank is +x: the Emmet Street quay, Pearse Street, Jackie Clarke and the Humbert memorial. The Lower Bridge lies downstream of the cathedral, the 1836 Upper Bridge upstream, and the Salmon Weir and its footbridge beyond it. Unsurveyed dimensions remain approximations.

## Things to do

- **Golden spuds** — twelve hide on porch roofs, bridge rails, crate stacks, the weir crest, the jetty, the fairy ring at Belleek and one market canopy. The minimap marks every one still out there.
- **Rides** — stand on a moving car, the post van, the cruiser or the fish raft for 3 seconds to ride it; the cruiser carries a spud on its bow.
- **Mischief & combos** — chain antics within 4 seconds for ×2/×3 multipliers; falling in the Moy costs 50 mischief and drowns your combo.
- **Salmon** — they leap at the Ridge Pool weir; when the PHOTO button glows gold, freeze the moment.
- **Ranks** — Wee Sprite → Bold Trickster (500) → Quay Terror (1000) → Legend of the Moy (1600), plus a +500 Town Legend bonus for finishing all six tasks before the bell.

## Repository layout

```
index.html                     The game — world, rendering, audio, UI, and the inlined street-prop pack (single file)
docs/pearse-street-register.md Dimensioned reference register for the Pearse Street corridor
docs/ballina-reality-audit.md  Layout, bridges, roads and building motifs checked against OSM and the NIAH survey
```

### The inlined prop pack

A library of ~130 curated props and creatures across nine districts (Emmet Street quay, cathedral promenade, Pearse Street, Cathedral Road, market square, east park, west green, Belleek, Ridge Pool), embedded in `index.html` so the game stays a single self-contained file. It is wired in:

- a `STEPS` build stage (`Furnishing the streets…`) calls `PukaAssets.applyLayout('all')` before the town batches are built;
- `stepGame(dt)` calls `PukaAssets.update(dt)` for creature animation and interactions.

Geometry is pushed into the game's own vertex-colour batches, colliders into `COLL` (with tags, so tag-aware collision applies), and each prop registers a pin via `mapRect()` so everything shows on the minimap and the M-map screen. Spud anchors are only created when explicitly requested, keeping the twelve-spud task intact. The pack still supports standalone use (its own fallback batches) if extracted — see its header comment inside `index.html` for the full API (`build`, `scatter`, `applyLayout`, `update`, `configure`).

## Documentation conventions

`docs/pearse-street-register.md` maintains a strict provenance regime for dimensions: **[D] Documented** (traceable to a named source), **[M] Model** (a decision, not evidence) and **[O] Open** (no adequate source yet — never silently promoted to a number). Changes to documented rows require a new source, not a better-looking guess.

## Credits

- Map layout after OpenStreetMap © contributors, ODbL.
- Street profiles and Moy-side public realm informed by Mayo County Council planning and conservation material; unsurveyed details remain approximations.
- Rendering by [three.js](https://threejs.org/) (r128 via CDN with fallbacks). Every sound is synthesised live — no audio files.
