# Ballina Reality Audit
### PÚKA — Mischief on the Moy · comparison of `index.html` against the real town
**Date:** 2026-12-18 · **Scope:** town layout, river and bridges, street network, everyday building motifs, cathedral
**Companion to:** `docs/pearse-street-register.md` (same [D]/[M]/[O] provenance rules apply)

---

## 0. Sources used in this audit

| # | Source | What it gave |
|---|--------|--------------|
| A1 | **OpenStreetMap** extract (ODbL), bbox 54.107–54.122 N, 9.142–9.164 W, fetched 2026-12-18 from `api.openstreetmap.org` | Street centre-lines and names, one-way tags, bridge lengths, the river water polygon, weir line, building footprints, the cathedral, abbey, museum and monument positions |
| A2 | **NIAH / Buildings of Ireland**, Ballina survey (reg. nos 31204001–31204136): **102 records** parsed | Recurring building motifs (counts in §4), plus the bridge and cathedral entries |
| A3 | NIAH 31204104 (Upper Bridge), 31204105 (Lower Bridge), 31204113 (cathedral), 31204070 (20 Pearse St), 31204108 (Victoria Terrace, Emmet St) | Specific details quoted in §2 and §4 |
| A4 | Hotel listings for the Ice House (The Quay, Ballina) | It faces Belleek woods across the estuary, ≈1.1–1.3 miles from the centre |

**Projection used for comparisons.** Real positions are converted into the game's intended frame: origin at the middle of the Lower Bridge, **+z downstream** along the straight line from the Upper Bridge to the Lower Bridge (≈ bearing 43°, NE), **+x to the left of the flow**, which is the **west bank**. This is the frame the code comments and the register use (Lower Bridge at z 0, Upper Bridge and weir at −z). All real figures below are in metres in that frame.

---

## 1. Headline finding: the cathedral is on the wrong bank

In three.js, if you face downstream (+z), the right bank is **−x**. The Moy flows north, so the right bank going downstream is the **east bank**: Ardnaree, with Cathedral Road, St Muredach's and the abbey ruins. The main town (Pearse St, Tone St, the market, Jackie Clarke, the Humbert Monument and Belleek woods) is on the **west bank, +x**.

The game puts the cathedral and the whole town on **the same bank (+x)**. No relabelling of axes fixes this. If you flip the z axis instead, the cathedral lands on the correct bank but the bridges and weir run in the wrong order, and the town is still on the cathedral's side. So this is a layout error, not a compass-convention choice.

| Feature | Real bank | Game | Status |
|---|---|---|---|
| Pearse St, market, Jackie Clarke, Humbert Monument | West (+x) | +x | ✓ bank |
| Belleek woods and castle | West (+x) | +x | ✓ bank, ✗ end of town (see §1.1) |
| **St Muredach's, the close, Ardnaree Abbey ruins** | **East (−x)** | **+x** | **✗** |
| **Cathedral Road** (east quay road, N59) | **East (−x)** | **x = 39.6** | **✗** |
| **Emmet Street** (west quay, N59) | **West (+x)** | Labelled on the **−x** quay (`emmet` district, ashlar wall) | **✗ swapped** |
| Ice House (The Quay) | East (−x) | −x | ✓ bank, ✗ position |

Knock-on errors in the game's compass:
- The minimap draws "N" at the top, which is −z, and its flow arrows point to −z. Both are upstream. The river flows to **+z**.
- `README.md` says "−z runs upstream (roughly NNE)". Upstream is **SSW**.
- Register §4.3 says the cathedral is "on the east bank" and also places it at +x. In the game's own frame, +x is the west bank.

### 1.1 Where things really are, in game coordinates

| Feature | Real (x, z) | Game (x, z) | Note |
|---|---|---|---|
| Lower Bridge middle | (0, 0) | (0, 0) | anchor |
| Upper Bridge middle | (0, **−316**) | (0, −196) | game compresses this reach to 62% |
| Cathedral, centroid | (**−87**, −174) | (+75, −150) | mirrored across the river |
| Cathedral, west front | (−60, −187) | (+48, −150) | real west front is ≈45 m from the water's edge; game ≈20 m |
| Ardnaree Abbey ruins | (−64, −252) | (+50, −180) | upstream of the cathedral, toward the Upper Bridge ✓ order |
| Salmon Weir, crest middle | (−34, **−515**) | (0, −245) | ≈200 m above the Upper Bridge; game ≈50 m |
| Salmon Weir Bridge | (−31, **−565**) | (0, −240) | real footbridge is ≈50 m **upstream** of the weir; game has it downstream |
| Jackie Clarke (Former Provincial Bank) | (+177, −145) | (+44, +61) | real: midway between the bridges on Pearse St; game: downstream of the Lower Bridge |
| Humbert Monument | (+343, −9) | (+35.5, −118) | real: inland, level with the Lower Bridge; game: on the cathedral quay |
| Pearse Street | x ≈ +186, z −336 → −71, then bends to (+147, −7) | x = 57, z −260 → 200 | real street lies entirely **between the bridges** and ≈3× further inland |
| Emmet Street | x ≈ +35…43, z −316 → −13 | −x quay | west quay between the two bridges |
| Cathedral Road | x ≈ −40, z −294 → −19 | x = +39.6 | east quay between the two bridges |
| Belleek entrance arch | (+200, **+529**) | castle (+80, −556), fairy trail (+48, −330) | Belleek is **downstream**; the game puts it beyond the weir, upstream |
| Ice House | far downstream, −x (≈1.5 km) | (−46, −172) | between the bridges in the game |

---

## 2. River and bridges

### 2.1 River
- **Width.** Measured from the OSM water polygon: 47 m at the Lower Bridge, 41–52 m between the bridges, 58 m at the Upper Bridge, 53–74 m around the weir. The game's 55 m is fine.
- **Course.** It is straight between the bridges (the game's axis-aligned river is a fair stylisation there). Above the Upper Bridge it bends toward the east bank (centre-line shifts ≈40 m by the weir).

### 2.2 Lower Bridge (NIAH 31204105, built 1833–5 by Armstrong & West)
- Real: **4 elliptical arches**, snecked limestone with **red-brick voussoirs**, ashlar **triangular** cutwaters, stringcourses, coped parapets. OSM: **≈52 m** long, N59, **one-way west → east**, 2 lanes.
- Game: matches the form (4 arches, brick voussoirs, triangular cutwaters). **Length 80 m vs ≈52 m.** No spandrel walls between the voussoir rings, so the arches read as floating hoops.

### 2.3 Upper Bridge (NIAH 31204104, built 1835–6 by Thomas Ham; originally "Arran Bridge")
- Real: **5 segmental arches** with **rusticated limestone ashlar voussoirs**, **rounded cutwaters with domed caps**, stringcourses, coped parapets, and a **cast-iron "1836" date stone** in a cut-limestone frame. OSM: **≈60 m** deck (66 m with abutments), N59, **one-way east → west**, 2 lanes.
- Game: 5 arches ✓, but the **cutwaters are triangular** (3-sided cylinders), the voussoir rings are **near-semicircular** rather than segmental, there is **no date stone**, and it is **76 m** long.

### 2.4 Salmon Weir and footbridge
- The OSM weir line is ≈110 m long and **kinked** (oblique across a ≈55 m channel), not a straight perpendicular step. The game's 55 m straight three-step weir is [M]. The weir's real plan form is **[O]**: it needs photographs before modelling.
- The footbridge should sit ≈50 m **upstream** of the crest (see §1.1).

---

## 3. Roads and street network

1. **The N59 one-way loop.** This is the defining traffic pattern of the river reach. Northbound on **Emmet Street** (west quay) → east over the **Lower Bridge** → southbound on **Cathedral Road** (east quay) → west over the **Upper Bridge** → back onto Emmet Street. All four links are tagged one-way. The game has no loop: the van and car run straight out-and-back paths.
2. **Bridge heads.** The Upper Bridge lands on **Bridge Street** (west) and **Abbey Street** (east). The Lower Bridge lands on **Dillon Terrace** (west), which runs ≈100 m inland to the end of Pearse Street. The game's cross streets are anonymous ("South/Central/North town cross street").
3. **Pearse Street sits one block inland from Emmet St and parallel to it**, with a deep backland block between (≈140 m in reality, crossed by Walsh Street). The game's house row at x 38–50 is effectively this block. In reality the **Emmet Street terraces face the river**, with front doors on the quay (e.g. Victoria Terrace, NIAH 31204108: front = east elevation, "overlooking the River Moy"). The game's row faces Pearse Street and only gets back windows to the river.
4. **The town core is a knot of short, oblique streets, not a grid.** Pearse St, Tone St, Tolan St, O'Rahilly St, Bridge St, Garden St, Market St and Bury St meet at angles. Pearse St bends at its north end into Dillon Terrace and Humbert St. The game's long parallel streets and 90° cross streets read as a new town.
5. **Footpath surfaces** (NIAH, settles part of register PS-11): **cobbled footpaths** are recorded on **Pearse St (14 records)**, Abbey St (5), O'Rahilly St (4), Tolan St (2) and Humbert St (1). **Concrete footpaths** are recorded on Kevin Barry St, Dillon Terrace, Tone St and parts of Pearse St. These are frontage-level notes with no extents: [D] for presence, [O] for limits.
6. **Street names to borrow** for the anonymous game streets, by real adjacency: Bridge St, Dillon Terrace, Walsh St, Tone St, Humbert St, Abbey St, Bachelors Walk (west quay **downstream** of the Lower Bridge).

---

## 4. Everyday building motifs (102 NIAH records)

Ballina's ordinary buildings really are one family. The counts are the number of records that mention each feature.

| Motif | Evidence (of 102) | Game today | Gap |
|---|---|---|---|
| **Terraced, street-fronted** | terraced/end-of-terrace 43; street fronted 67 | Terraced rows ✓ | — |
| **2–3 storeys** | two 43, three 31, single 9 | 2 or 3 (45% three) ✓ | — |
| **2–3 bays** | two-bay 39, three-bay 28, four+ 15 | 2–4 windows across 7.5–13.5 m plots | **Plots too wide.** Two-bay townhouses are ≈5–6 m, three-bay ≈7–8 m. Use 5–9 m typical, with an occasional 10–14 m bank, hotel or merchant's house |
| **Diminishing openings** ("graduated visual impression", called out repeatedly) | 20 Pearse St, Fashion Shop, O'Rahilly St … | Same window size on every floor | **Make each floor shorter**: e.g. first floor 1.6 m, top floor 1.15–1.25 m, with storey heights stepping down |
| **Square-headed timber sashes** | square-headed 75; 6/6: 24, 1/1: 23, 2/2: 19, 6/3 or 3/6 top floor: 8 | One sash type reading as 1/1, 0.92 × 1.24 m | Add **2/2 and 6/6** variants, use ≈1:1.7 proportions on the main floor, and put 6/3 on top floors |
| **Concealed dressings + cut-limestone sills** | 60 / 53 | Light surround box + sill | Drop the visible surround on most windows. Keep the sill. Reserve **block-and-start surrounds with keystones** (15) and **hood mouldings** (17) for better houses |
| **Render, often ruled-and-lined; roughcast on humbler houses** | rendered 78, ruled & lined 30, roughcast 33 | Flat colour | Add faint ruled lines (texture) on townhouses and a rougher tone on cottages |
| **Plinth; quoins or rusticated end piers** | plinth 39; quoins 22; rusticated 22 | Plinth ✓, no quoins | Add rendered quoins or "bas-relief" end strips on ≈20–25% of houses |
| **Pitched slate roof, ridge parallel to the street** | slate 80, pitched 75; hipped 18 (corners, detached); parapet 9; dormer 15; M-profile 8 | Prism roofs ✓, but brown, green and purple roof colours | **Slate blue-grey only** (e.g. `#3a434c`–`#4f5862`) with clay-red ridge tiles. Hip the corner buildings |
| **Chimney stacks on the party walls at the ridge, with pots** | chimney 66; rendered stacks 48; stepped/corbelled capping 24; **yellow terracotta pots 30**; red-brick stacks 13 | 50% chance of one plain box, set off-ridge | **Biggest skyline gain.** A stack on each party wall, straddling the ridge, with a capping band and 2–6 pots (yellow or terracotta) |
| **Cast-iron rainwater goods on timber or limestone eaves** | 47; hoppers 22 | Downpipes ✓, no gutter | Add an eaves gutter line and hopper heads |
| **Panelled doors with fanlight or overlight; segmental-headed doors** | panelled 50, overlight 33, fanlight 17, segmental 22 | Recessed rectangular door ✓ | Add an overlight, a fanlight on segmental-headed doors, and doorcases with pilasters on better houses |
| **Timber shopfronts: pilasters, console brackets, fascia, cornice** | shopfront 28, pilasters 12, consoles 10 | 6 archetypes; "traditional" has pilasters, fascia and cornice | Add **console brackets** at the fascia ends. Weight the mix toward traditional and pub fronts. Aluminium, café-awning and bay-window boutique fronts are rare here |
| **Carriage arches through terraces** | Dillon Terrace (four segmental carriageways), Barracks | None | Occasional segmental arch to a back yard; it also makes a good chase route |
| **Footpath to front** | cobbled 27, concrete 36 | Setts on Pearse ✓ | See §3.5 |

Colour: the game's wall palette is broadly right (painted render in strong but chalky colours). Drop `#c86858` brick-red as a wall colour except on the few red-brick buildings, and keep window joinery mostly white or cream.

---

## 5. St Muredach's Cathedral

The model already follows the NIAH plan closely (register §4). The checks against OSM:
- **Footprint:** OSM 51.8 m × 33.8 m vs model 53.9 m × 33.2–34 m. ✓
- **Axis:** the real nave runs WNW–ESE at ≈70° to the river (the model has 90°). Minor; keep unless the close is rebuilt.
- **Setting:** the real west front is ≈45 m from the water's edge across Cathedral Road (model ≈20 m). The east bank between the bridges is open: the cathedral grounds, the 1933 technical school on Cathedral Road (NIAH 31204116, single-storey, hipped roof, roughcast) and a few houses. It is **not** a commercial strip.
- **Bank:** see §1. The whole complex (cathedral, close wall, flagpoles, abbey, car park, Cathedral Road) belongs on **−x**.

---

## 6. Recommended changes, in priority order

| # | Change | Effort | Why |
|---|---|---|---|
| **1** | **Swap the banks of the cathedral complex.** Move the cathedral, close, abbey, car park and Cathedral Road to −x. Turn the +x quay into **Emmet Street** (ashlar wall, block paving, terraces facing the river) and the −x quay into Cathedral Road (cast concrete). The town commercial rows stay on +x | Large (most coordinates in the cathedral step and the prop layout are mirrored) | Fixes the one error any local would spot instantly |
| 2 | **Building motif pass in `house()`:** narrower plots, diminishing windows, 2/2 and 6/6 sashes, ridge chimneys with pots, slate-only roofs, gutters, quoins on some houses, fanlights, shopfront consoles | Medium; self-contained | The "same designs everywhere" look the town really has |
| 3 | **Bridges:** Upper Bridge with rounded, domed cutwaters, segmental arches and an "1836" date stone; spandrel walls on both bridges; shorten toward 52 m and 60 m | Small–medium | NIAH-documented details |
| 4 | **Landmark ends of town:** Belleek and the fairy trail move downstream (+z, past the Lower Bridge); the Ice House goes downstream on −x; the weir and footbridge swap order; Jackie Clarke moves between the bridges; the Humbert Monument moves inland at about Lower Bridge level | Medium | Real geography |
| 5 | **N59 one-way loop** for traffic; real names for the cross streets (Bridge St, Dillon Terrace, Walsh St, Abbey St) | Small–medium | The roads people actually drive |
| 6 | **Compass fixes:** the map's N and flow arrows point to +z; correct the README to "−z = upstream, roughly SSW"; register §4.3 bank wording | Small | Internal consistency |

Items 2, 3 and 6 can be done without touching the layout. Items 1, 4 and 5 change the map and should be done together.

### 6.1 Status (18 Dec 2026)

| # | Status |
|---|---|
| 1 | **Done.** The close and abbey are mirrored to −x at build time; Cathedral Road runs the east quay; the +x quay is Emmet Street (ashlar, block paving) and Pearse Street runs through |
| 2 | **Done.** NIAH motif pass in `house()`, `row()` and the shopfronts |
| 3 | **Done**, except shortening the bridges to 52 m and 60 m (the river stays 55 m wide) |
| 4 | **Mostly done.** Ice House downstream on −x (z ≈ 223), Jackie Clarke between the bridges on Pearse Street, Humbert inland at the end of the South cross street, footbridge upstream of the weir. **Not done:** Belleek and the fairy trail are still upstream; moving them downstream means extending the world and the map past z = 300 |
| 5 | **Partly done.** Bridge Street, Abbey Street and Dillon Terrace are named and built; the van follows the loop west to east over the Lower Bridge. Walsh Street and full one-way traffic are not done |
| 6 | **Done.** Map north and flow arrows point to +z; README corrected |
