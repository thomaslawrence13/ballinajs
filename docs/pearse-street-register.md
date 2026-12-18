# Pearse Street Reference Register
### PÚKA — Mischief on the Moy · Ballina, Co. Mayo
**Status:** working register v1 · **Scope:** Pearse Street corridor + St Muredach's Cathedral siting and dimensions
**Applies to:** `index.html` (Roads & Riverside v4 — see §5 changelog for supersessions)

---

## 0. Authority rules

1. Every dimension in this register is one of three things, and must be labelled as one:
   - **[D] Documented** — traceable to a named source below. Quoted figures only.
   - **[M] Model** — a value currently in the HTML. It is a decision, not evidence. It may repeat a [D] value, or adapt one, or fill a gap provisionally.
   - **[O] Open** — no adequate source yet. **The coding model must not silently promote an [O] gap to a number.**
2. Confidence labels: `documented`, `derived` (computed from documented figures), `approximate` (adapted to the stylised game map), `unverified` (secondary claim, not yet traced to origin).
3. Proposed infrastructure (flood-relief glass walls, Cathedral Plaza, Pearse Street pedestrianisation) is recorded in a separate *proposed* column and never rendered as existing.
4. Any change to a [D] row requires a new source, not a better-looking guess.

---

## 1. Source register

| # | Source | Used for | Status |
|---|--------|----------|--------|
| S1 | Mayo County Council, **Ballina Local Transport Plan 2025** — town-centre existing-conditions cross-section (groups Pearse St with Burry St, Tone St, Emmet St, Cathedral Rd) | Carriageway ≈5.5 m; on-street parking ≈2.5 m *where present*; footpaths 2.5–5 m; discontinuous footpaths / abrupt terminations / parking hard-standing findings | [D] planning-level grouped figures, **not** per-street surveys |
| S2 | **Ballina Flood Relief Scheme — Architectural Conservation Report** (Mayo CC / consult.mayo.ie) | Quayside typologies (ashlar, coping, railings, steps); street materials (Cathedral Road cast in-situ concrete + integral kerbing; Clare St / Bachelors Walk cast concrete); historic centre predominantly 3–4 storey Georgian/Victorian | [D] |
| S3 | **Road Traffic (Marking of Roads) / Irish road traffic regulations** | Double yellow lines: two permitted arrangements, ≈50 mm or ≈100 mm line widths with matching gaps; zebra stripes ≈500–715 mm wide | [D] |
| S4 | **NTA Cycle Design Manual** kerb interface distinctions | Kerb type vocabulary (raised / dropped / flush / historic stone); not to be misapplied as universal upstand values | [D] |
| S5 | **NIAH / Buildings of Ireland, Reg. No. 31204113** — Saint Muredach's Catholic Cathedral, Cathedral Road, Abbeyhalfquarter (surveyed 12/12/2008; rating National) | Cathedral plan, date sequence, materials, attribution — see §4. The building entry itself records **no metric dimensions**; the height figure comes via S9 | [D] |
| S6 | Secondary popular/parish sources (mayo-ireland.ie; northmayo.ie; Wikipedia; Geograph) | Spire completed mid-1850s (1855 commonly given; **1859** per S10) to designs of J.J. McCarthy | [D] for events; dates vary between sources |
| S7 | Model-internal claims: standalone viewer table 53.4 m length / 24.0 m spire / 8.4 m tower; v2 geometry (spire base 24.0 m + spire 30.5 m, total ≈56.2 m) | — | **[M] model values**, not evidence. The standalone's 24.0 m spire is **rejected** — contradicted by S9 |
| S9 | **NIAH, *An Introduction to the Architectural Heritage of County Mayo*** (buildingsofireland.ie/app/uploads/2019/10/Mayo.pdf), quoting *Dublin Builder* 1860 | "[the *Dublin Builder*] (1860) later mentioned that 'a beautiful tower and spire **about 185 feet high** was built a few years since by Mr. Canning, a local builder, after designs by [James Joseph McCarthy (1817–82)]'" | **[D]** — the 1860 primary text, as republished by NIAH, states the height |
| S10 | **Dictionary of Irish Architects** (Irish Architectural Archive, dia.ie), entry "CANNING, –" | "CO. MAYO, BALLINA, CATHEDRAL OF ST MUIREDACH (RC) — Date: 1859 — Nature: **New spire built by Canning**" (refs *DB* 1, 1 Feb 1859, 22; 2, 1 Apr 1860, 232; *B* 18, 11 Aug 1860, 512) | **[D]** — corroborates S9's builder and the spire campaign |
| S11 | **MOVEIT Ballina, Group submission to the Draft Ballina Local Transport Plan** (consult.mayo.ie, submission myo-c91-ltp1-38) | "**Narrow footpaths in places (e.g. Lower Pearse St)** or paths with excess signage and street furniture also compromise accessibility"; "footpaths of **inadequate width** and ... a lack of drop kerbs"; "Cobbled surfaces on Pearse St while aesthetically appealing are unsuitable for wheelchair users" | **[D]** qualitative — no metric widths |
| S8 | Photographic references (Heritage Week "Built in Stone" walk; Geograph Pearse St / Bachelors Walk; user's brief images) | Surface character (cobbles, wide paving, bollards, trees), 3–4 storey frontages | [D] for character; [O] for positions |
| S12 | **NIAH / Buildings of Ireland, Reg. No. 31204105** — Moy (Lower) Bridge, Cathedral Road, Ballina (dated 1835) | Four **elliptical-arch** spans in coursed limestone with **red-brick voussoirs**, triangular cutwaters, stringcourses and parapet copings; downstream crossing, town side of the cathedral | [D] form/materials; [O] span metrics |
| S13 | **NIAH / Buildings of Ireland, Reg. No. 31204104** — Upper Bridge, Ballina (dated 1836, Ham) | Five-arch crossing **upstream** of the cathedral in **sparrow-pecked limestone** without brick dressings; links the quays to the west bank | [D] form/materials; [O] span metrics |
| S14 | **User-supplied aerial photograph** of the cathedral and Moy quay (provenance and date not recorded; camera heading unknown) | Qualitative character only: tree-lined riverside road, larger marked car park beside the cathedral, quay wall. **No dimensions or positions taken** | [D] for character; [O] for all positions and extents |
| S15 | **User-supplied Street View frame of Cathedral Road (Oct 2024) and sunset aerial of St Muredach's** | Qualitative character only: dark-grey stone close wall with black iron railings, piers and gate; row of flagpoles inside the close; double yellow lines on the cathedral side; nose-to-nose parking bays with planted beds; grey stone, dark slate roof. All positions [M]. | Character only; no measurements taken |
| S16 | **OpenStreetMap extract (ODbL), fetched 2026-12-09** — named buildings and highways around Ballina centre | Used for facts only: the Former Provincial Bank (architect Thomas Manly Deane, 1881, three storeys) is the building now housing the Jackie Clarke Collection on Pearse Street; Cathedral Road is tagged one-way; Upper Bridge, Pearse/Humbert Street and the cross streets are real way names. Real coordinates are NOT used — the game keeps its registered axis-aligned convention. | Facts [D] from OSM tags; ornament and colour [M] |

---

## 2. Pearse Street — corridor register

Corridor in game coordinates: centreline `x=57`, `z −260 … 200` (north-west end toward Belleek/Ridge Pool, south-east toward Market Square). Total registered length ≈460 m of stylised map.

### 2.1 Cross-section (town-centre type section)

| ID | Element | Documented basis | Model value (`index.html`) | Confidence | Open action |
|----|---------|------------------|---------------------------|------------|-------------|
| PS-01 | Overall corridor | Original game map footprint 14 m retained | `half:7` (14 m) | approximate | Keep until LTP drawings per-segment obtained |
| PS-02 | Carriageway | **S1: ≈5.5 m** | `laneHalf:2.75` → 5.5 m, cambered (dy 0.025 edge → 0.095 crown) | **documented (width) / approximate (camber)** | Camber is a convention, not measured |
| PS-03 | Footpaths | **S1: 2.5–5 m** grouped; **S11: footpaths "narrow ... in places (e.g. Lower Pearse St)" and "of inadequate width"** | 4.07 m each side (kerb line ±2.93 → edge ±7), symmetric | documented (range + qualitative narrowing) / approximate (model value) | **[O]** per-segment metric widths; S11 confirms Lower Pearse St (segments D–F) is the narrow end — a candidate to reduce below 4.07 m once a metric or scaled measurement exists. LTP PDF could not be machine-read (mayo.ie blocks automated access); user-supplied cross-section pages required |
| PS-04 | Footpath surface | S8: stone setts / wide pedestrian paving documented on Pearse St | `footpathMaterial:'stone setts'`, `#aaa69c`, full length | approximate | **[O]** cobble vs sett vs concrete segment mapping (see PS-11) |
| PS-05 | Kerb | S4: kerb types vary; S2 granite kerbs recommended (not existing everywhere) | Uniform granite kerb, 160 mm reveal (`kerbTop=lane+0.18`, dy 0.16) | approximate | **[O]** register of kerb types per segment; S2 distinguishes historic stone kerb |
| PS-06 | Parking | **S1: ≈2.5 m where present**; S1 + brief: arrangements vary; pedestrianisation **proposed**, not existing | `parkingBands:[]` — deliberately empty | correct (no invention) | **[O]** verified parking segment schedule required before any bay is modelled |
| PS-07 | Markings | **S3** | Double yellow: 100 mm lines, 100 mm gap, both kerbs, segments `[-252,-41] [-25,-1.6] [30,119.5] [134.5,192]` — south/north town-centre runs pulled back to clear the zigzags; zebra: 600 mm stripes at z=14; **zebra approach zigzags now modelled**: 100 mm slanted marks, 1.2 m pitch, both kerbs, bands z 17.6–29.6 and −1.4–10.6 | documented (dims) / approximate (locations, zigzag pitch) | Zebra real location **[O]**; zigzag band length is a model convention |
| PS-08 | Crossing | — | z=14, dropped kerbs (≈30–45 mm upstand, 1.2 m ramps), `crossings:[14]` | approximate | **[O]** confirm real crossing location; second crossing candidate near Market Square |
| PS-09 | Drainage | Brief: gullies follow actual gradients — no fixed spacing | Gullies at (54.02,−112), (59.98,148); covers at (55.1,−185), (58.2,82); patches at 4 spots | approximate | **[O]** map from photography / gradients |
| PS-10 | Furniture | S8 | Lamps x=63.5 every 56 m; planters at (52.4,−60/90/160); benches on quays; **bollards now modelled** (0.78 m cast-iron type) flanking the zebra approaches and Market Square mouth; **street trees now modelled** on both footpaths (x 62.9 and 51.4, clear of lamps/planters/junctions), trunks grounded to the evaluated street surface | documented (types) / approximate (positions) | **[O]** actual lamp/bollard/tree positions from photography |
| PS-11 | Surface variation | S8: cobbled areas documented | Uniform asphalt + 4 patch repairs + trench detail | approximate | **[O]** cobble segment locations from S8 photos — currently **not** modelled |
| PS-12 | Frontages | S2: predominantly 3–4 storey Georgian/Victorian | Commercial rows x 38–50 / 64–78, 3–4 floors in core (z −112…136), recessed shopfronts, blank fascia policy | documented (character) / approximate (individual buildings) | **[O]** real building-by-building heights, shopfront compositions |

### 2.2 Segment schedule (z-ranges)

| Segment | z-range | Interacts with | Notes |
|---------|---------|----------------|-------|
| A | −260 … −200 | Belleek-side approach junction zone | Open country edge north of built frontage |
| B | −200 … −112 | **Cathedral close** | Rows gapped z −205…−67; Pearse Street itself is **split** around the block — south approach (z −260…−190) and main street (z −80…200) — with Cathedral Road, the Quarter link and the rear/forecourt links closing the ring; cathedral rotated, west front to the river — see §4.3 (v5 supersession) |
| C | −112 … −40 | Commercial core north | Rows both sides; covers/patches present |
| D | −40 … 8.5 | Junction z=−33; zebra z=14 | Junction core (57,−33); crossing dropped-kerb zone 11.8…16.2 |
| E | 8.5 … 119.5 | Junctions z=33, z=127; Market Square apron east (x 78–120, z 44–118) | Yellow lines resume 19.5…119.5 |
| F | 119.5 … 200 | Commercial core south end | Yellow lines 134.5…192 |

### 2.3 Pearse Street — open decisions (blockers to "final")

1. **[O]** Footpath widths per segment — S1 gives 2.5–5 m grouped and S11 confirms qualitative narrowing toward Lower Pearse St, but **no metric per-segment figure is documented**. Need LTP cross-section drawings (PDF exists but blocks automated fetch — supply manually) or scaled Street View/Geograph measurement.
2. **[O]** Parking/loading band schedule → fills `parkingBands` (2.5 m reference where present).
3. **[O]** Cobble/sett/concrete segment map from S8 photographs.
4. **[O]** Kerb-type register (conventional / dropped / crossover / historic stone) per segment.
5. **[O]** Zebra + zigzag real location(s); second crossing decision.
6. **[O]** Bollard, tree-pit, bench, sign positions.
7. Remember: **pedestrianisation of Pearse Street / Market Square is a proposed LTP direction** — model as existing street; pedestrianised variant only as a separate future option.

---

## 3. Relationship to neighbouring registered surfaces

| Interface | Model treatment | Authority status |
|-----------|-----------------|------------------|
| Quay walks (x 29.2–38.4 and −40.4…−29.2) | S2 material types documented; extents adapted; `confidence:'local material type documented; extents adapted to game map'` | documented character / approximate extents |
| Cathedral Road | S2: cast in-situ concrete with **integral kerbing** — distinct from Pearse St stone setts | [D] type; [O] widths |
| Belleek approach | Rural section: grass verge, gravel edge, no kerbs/markings; footpath termination **[O]** — must come from evidence, not woodland proximity | approximate |
| Junctions | Eight intersections recorded from registered centre-lines (incl. (57,−33), (57,33), (57,127)). **Full crossings** (both streets pass through with ≥1.5 m margin) get a footprint plan: carriageways run through, footpath mouths drop to road level, each corner block is rounded by a kerb radius **R = min(6 m, footpath width)** (approximate, [M]). **T-junctions** (a side street ending on a through road's centre-line: Cathedral Road into the Upper Bridge, Pearse Street into the forecourt link, the car-park access) get a plan on the side where the street exists, so its footpaths no longer run across the through carriageway. The two L-shaped meetings (Cathedral Road / forecourt start at x 39.6; Quarter link / forecourt end at x 83.5) keep the simple core patch and remain **[O]**. **Give-way** (new, [M] priority): the narrower street gives way; on a tie the x-axis street gives way at a crossing and the side street at a T. Each approach has a dashed white line 0.4 m clear of the through footpath and two arrows, one per lane | [M] layout; footpath widths from PS-03 |
| Cathedral Road markings | White dashed centre line, 3 m dashes at 7.5 m pitch, stopped clear of the z=−118 zebra. Source: user-supplied street-level photograph (Oct 2024) showing a dashed white centre line and granite-kerbed frontage | [D] photo evidence of centre line; dash lengths [M]; **[O]** survey of lining |

---

## 4. St Muredach's Cathedral — dimensions and placement

### 4.1 What the documents establish [D]

From **S5 (NIAH Reg. 31204113)**, quoted/restructured:

- Detached **six-bay double-height** Catholic cathedral, **built 1827–37; dated 1829; completed 1853–4**; renovated 1891–3; dedicated 1893; "restored" 1912; renovated 1931; sanctuary reordered 1970.
- Cruciform plan: **four-bay double-height nave** → **single-bay (single-bay deep) double-height transepts** centred on **single-bay double-height chancel** to crossing (east), with **single-bay double-height flanking chapels**.
- **Single-bay three-stage tower to the entrance (west) front, square plan, supporting octagonal spire.**
- **"Sparrow pecked" surface finish** with sheer limestone dressings; pointed ("Later English" Gothic) openings; **obelisk-topped pinnacles** embellishing the roofline; elaborate East Window.
- Design attributed to **Dominick Madden (d. 1837)** of Galway; **tower and spire together "about 185 feet high", built by Mr. Canning, a local builder, after designs by J.J. McCarthy** — *Dublin Builder* 1860, as quoted in NIAH's Mayo county introduction (S9); spire campaign dated **1859** by the Dictionary of Irish Architects (S10).
- Set in **relandscaped grounds**; adjacent Augustinian Abbey ruins (S6).

> **Key register finding: NIAH's building entry provides the plan and architectural character but no metric dimensions; the height evidence comes from the 1860 *Dublin Builder* text as republished in NIAH's Mayo introduction (S9), corroborated by the DIA Canning entry (S10).** Overall length remains photo-derived [M].

### 4.2 Dimension conflicts to resolve

| Dimension | Standalone viewer (Qwen) | v2 reconstruction (current model) | ICN 2025 article | 185 ft claim (S9/S10) | Status |
|-----------|--------------------------|-----------------------------------|------------------|----------------------|--------|
| Overall length | 53.4 m | 53.9 m (measured from own boxes; was declared 54.5, corrected `4ebf343`) | — | — | **[O]** no documented metric exists anywhere; both figures are photo-derived estimates |
| Nave width / transept span | — | ≈17.1 m / ≈33.2–34 m | — | — | **[O]** |
| Tower | 8.4 m square, 23 m + spire | three-stage, square, clasping buttresses | — | — | Plan matches NIAH [D]; stage heights **[O]** |
| Spire | 24.0 m — **rejected** (contradicted by S9) | 30.5 m on a 24.0 m base [M] | "rising approximately 46 m (150 ft)" — **demoted to inaccurate secondary reading** (implies a tower+spire total far above the documented 185 ft) | Tower **and spire together about 185 ft (≈56.4 m)** — **[D]** per *Dublin Builder* 1860 (S9) | **Resolved at total-height level:** documented 185 ft covers the combined tower + spire; the split between base and spire stages remains [M] |
| Total height | ≈48.4 m — **rejected** | ≈56.2 m | — | ≈56.4 m (185 ft) **[D]** | **Consistent.** Model ≈56.2 m is within ≈0.2 m of the documented 185 ft (56.39 m); retain the "approximate" qualifier — 185 ft is a rounded period figure |

**Resolution (closed 2026-12-08):** the 185 ft figure is no longer unverified — it is the *Dublin Builder*'s own 1860 wording, republished by NIAH (S9) and corroborated on the builder and date by the DIA Canning entry (S10). The ICN "spire alone ≈46 m / 150 ft" reading is incompatible with a 185 ft combined total unless the tower were under 11 m, and is demoted; the standalone's 24 m spire and ≈48.4 m total are rejected.

**Remaining refinement path (optional, non-blocking):**
1. McCarthy & Mulligan 2007 (cited by NIAH and DIA) — may yield exact metric or imperial stage heights.
2. *Dublin Builder* 1 Feb 1859, 22 and 1 Apr 1860, 232 (the DIA-cited spire notices) — original articles.
3. Photogrammetric comparison against the S8/Biden-visit photographs for the tower/spire split.

**Model rule (upgraded from interim):** the v2 geometry (total ≈56.2 m) is **consistent with the documented ≈56.4 m** and may be presented as such; keep the word "approximate" in any caption because 185 ft is a rounded period figure. The 24.0 m base + 30.5 m spire split stays [M] until source 1–3 above resolves it.

### 4.3 Placement

| Item | Decision / value | Status |
|------|------------------|--------|
| Real-world relation | Cathedral on the **east bank** of the Moy (townland Abbeyhalfquarter), west front (tower/spire entrance front) addressed from the town side; Cathedral Road on its western/southern approach; Augustinian Abbey ruins adjacent | [D] location; **[O]** exact frontage relationship |
| Model placement (current) | Root `(56.65, GY, −150)` with `rotation.y = −π/2` — **v5 supersession (of the v4 supersession, which itself restored the diverted-street topology)**: the whole cruciform model is yawed −90° so the **west front (tower, spire, entrance) faces the river and Cathedral Road** and the nave axis runs perpendicular to the Moy, matching the real siting (Irish grid: church axis ≈ WNW–ESE, river ≈ SSW–NNE bearing ≈44° between the bridges). Derived world extents: tower x 48.0–56.75 (west face 3.7 m off Cathedral Rd's east footpath), nave x 56.1–92.95, transepts x 85.55–93.75 (z −166.6…−133.4), chancel/chapels to x 101.85; south porch now faces the parking court (z −117…−101). Close lawn widened to x 44.5–113, z −188…−112. Quarter link truncated to z −128…200 (the rotated church fills its old east-side corridor; moving it to x≈108 was rejected — it would clip the Market Square stalls and row(88,104) gables). Rear link becomes the **Upper Bridge approach** (x 32.6…90.5, z −196), meeting the east quay walk and the bridge head | [M] — orientation traced to NIAH siting description + grid bearings; clearance of rotated footprint against roads, abbey, paths and trees checked by static coordinate audit; runtime collision probes not yet re-run |
| Siting rule | The game map is stylised (cf. the Belleek reach note in `LANDMARKS`). Authority = **topological relations** (cathedral east of Pearse Street; west front + forecourt facing the street; spire visible from bridge/quays/weir), not georeference | register decision |
| Forecourt/Plaza | Existing: relandscaped grounds [D] + modelled forecourt [M]. **Cathedral Plaza raised ≈600 mm is a proposed S2 option** — future-version only | [D]/[M] split enforced |
| Augustinian Abbey ruins | **Modelled** (`buildAbbey`, same step as the cathedral): roofless south range with a broken three-light lancet window, east wall ruined to a descending profile, north return and rubble scatter, in weathered ashlar at x 45.0–55.7, z −185.2…−176.5 — the close's south-west corner, clear of the chancel, Cathedral Road, the car park and the rear link; collision-tagged `abbey-wall` (blocks); minimap rect + LANDMARKS entry | Existence/adjacency [D] (S6, S5 "relandscaped grounds"); **extent, fragment heights and placement [M]** — real ruin geometry needs survey or photography |

### 4.4 QA views for the cathedral (per brief §8)

- **Street level (1.6 m camera):** from the Cathedral Road east footpath at z≈−150 — check west front depth, plinth, west door and the riverside path ribbon; that no kerb/street geometry clips the tower.
- **Elevated:** from above the parking court (≈62, 45 m, −110) — check cruciform massing and the porch-to-court relationship.
- **Riverside:** from west quay opposite — spire silhouette against skyline (the canonical photograph; also the Biden-visit image set).
- **Spire close:** for pinnacle detail — must read as **obelisk-topped** [D], not crocketed.

### 4.5 Bridges and the weir — documented river order

Real sequence along the Moy (SSW→NNE flow; −z is upstream in game coordinates): **Lower Bridge → cathedral → Upper Bridge → Salmon Weir**.

| Item | Model | Authority |
|------|-------|-----------|
| Lower Bridge (z = 0) | Kept deck/parapet skeleton; documented detail added: alternating **red-brick voussoir** arch rings (S12), triangular cutwaters on the three piers, per-span stringcourses and copings, 'LOWER BRIDGE · 1835' nameplate | Arch count/materials [D] (S12); pier spacing, deck profile [M] |
| Upper Bridge (z = −196) | **New** `buildUpperBridge()`: 76 m five-arch crossing in plain limestone (no brick, per S13), four slender piers with small cutwaters, walkable deck via `deckYU` band in `groundYAt`, east approach = renamed Upper Bridge approach street meeting the east quay walk; west end lands 1.8 m off West town street at GY | Five arches / limestone [D] (S13); everything dimensional [M]; position compressed (real spacing ≈165 m cathedral→Upper Bridge vs 46 m here — stylised like the Belleek reach) |
| Weir (z = −245) | Moved from z = −85 (which sat *downstream* of the new Upper Bridge — wrong order) to z = −245, upstream of it and beyond the quay-wall ends (z −230…240); salmon leap, ground bands, minimap and LANDMARKS entry moved with it | Weir existence/beat [D] (S8 brief); z-position [M] |

River-order note: the Moy's real bearing between the bridges is ≈44° (SSW→NNE); the model river runs axis-aligned along z with −z = upstream — a registered compass convention, recorded in the in-game About panel.

---

> **Superseded in part (2026-12-18):** the cathedral close described in §2.2 B and §4.3 now stands on the −x (east, Ardnaree) bank, mirrored from the coordinates given there; Pearse Street is no longer split. See `docs/ballina-reality-audit.md` §1 and §6.1.

## 5. Change log

| Date | Change | Authority |
|------|--------|-----------|
| 2026-12-08 | Register created; cathedral relocated wx 62→82; length metadata 54.5→53.9; markings + dropped-kerb crossing added; bank/verge and planter defects fixed | This register §2, §4.3; merge report |
| 2026-12-08 | 185 ft and 46 m spire claims recorded as conflicting/unverified; NIAH identified as plan-only authority | §4.1–4.2 |
| 2026-12-08 | **Spire height closed [D]:** 185 ft (≈56.4 m) for tower + spire traced to *Dublin Builder* 1860 as republished in NIAH's *Introduction to the Architectural Heritage of County Mayo* (new source S9); corroborated by Dictionary of Irish Architects Canning entry — "New spire built by Canning", 1859 (new source S10). ICN 46 m demoted; standalone 24.0 m spire and ≈48.4 m total rejected. Model total ≈56.2 m confirmed consistent | §4.2; S9, S10 |
| 2026-12-08 | **Footpath widths partially closed:** LTP grouped range 2.5–5 m retained as [D]; MOVEIT Ballina consultation submission added as S11 — qualitative [D] evidence that footpaths are "narrow ... in places (e.g. Lower Pearse St)" and "of inadequate width". Per-segment metric widths remain [O]; LTP PDF blocks automated fetch — manual supply needed | §2.1 PS-03; §2.3 item 1; S11 |
| 2026-12-08 | **High-impact accuracy/detail pass applied to `index.html`:** obelisk-topped pinnacles replace bare cone caps on all buttresses and the four tower clasping buttresses (S5: "obelisk-topped pinnacles"); Augustinian Abbey ruins built in the cathedral close; zebra approach zigzags added (100 mm marks, yellows pulled back clear); bollards + Pearse Street footpath trees modelled (positions [M]); collision tags now behaviourally used — boundary tags (parapet/wall/house/cathedral-/abbey/bollard…) block movement regardless of height, kerb/step/threshold tags mount with a momentum penalty above 0.12 m; all trees grounded to the evaluated surface instead of raw GY | §4.1, §4.3, §2.1 PS-07/PS-10; headless harness all-pass (COLL 245) |
| 2026-12-08 | **v5 rotation + bridges pass:** cathedral model yawed −90° and re-rooted (56.65, GY, −150) so the documented west front faces the river/Cathedral Road (S5 siting + Irish-grid bearings); all world-space collisions, minimap rects, sign, spuds, lamps, close trees, path ribbons and pedestrian routes re-derived for the rotated footprint; close lawn widened; Quarter link truncated at the close boundary; rear link renamed Upper Bridge approach (x 32.6…90.5). Lower Bridge given its documented dress (brick voussoirs, cutwaters, stringcourses, copings, nameplate — S12). New five-arch limestone Upper Bridge built at z −196 with walkable deck band and approach street (S13). Weir + salmon leap relocated z −85→−245 so the documented river order holds (Lower Bridge → cathedral → Upper Bridge → weir); ground bands, minimap and landmark moved with it; About-panel compass convention added | §4.3 (v5), §4.5, §2.2 B; S12, S13; static coordinate audit + `node --check` |
| 2026-12-08 | **v4 merge (Roads & Riverside v4):** adopted the v3 integrated model as base — Pearse Street split around the cathedral block with Cathedral Road, Quarter link, rear/forecourt links and car-park access; cathedral re-sited wx 82→62 (topology §4.3); full quay stairs from promenade to low-water landing; tactile paving at crossings; walkable path ribbons; ground-following house bases and trees. Ported back every v4-baseline accuracy feature the v3 file lacked: obelisk pinnacles, abbey ruins (re-sited into the close), Pearse Street zebra + dropped-kerb crossing (`crossings:[14]`) + approach zigzags + double yellows (now also on the south approach), bollards, street trees, planters, tag-aware collision. Riverside tree lines added on both quays (photographed character, positions [M]). Cathedral metadata length 54.5→53.9 m and the 185 ft height reference restored to the sourced wording | §4.3, §2.1 PS-02/PS-07/PS-08/PS-10; static coordinate audit + `node --check` on extracted script |
| 2026-12-09 | **Junction geometry:** the cross-street footpaths no longer run over the Pearse Street carriageway (and Pearse footpaths no longer cut the cross-street road). Full crossings are classified once from a plan: carriageways continue through the mouths, dropped kerbs at the mouths, and rounded corner blocks with granite kerb tops (R ≤ 6 m, limited by footpath width). Pearse double yellows and approach zigzags stop at the junction footprint. Cathedral Road gets its white dashed centre line (PS-07 style, user photo). | §2.1 PS-03, PS-05, PS-07, PS-08; §2.2 segment D/E junction notes; T-junctions unchanged and still [O] |
| 2026-12-09 | **T-junctions and give-way:** side streets ending on a through road now get a one-sided junction plan, so the through footpath is dropped into the side-street mouth and no footpath crosses a carriageway. Give-way dashes and arrows added at each approach. Priority (narrower street gives way; tie → x-axis at crossings, side street at T-junctions) is an assumption to confirm, not a surveyed regulation. Two L-shaped meetings remain as core patches | §2.1 PS-07, PS-08; §2.2 junction notes; priority [M] |
| 2026-12-09 | **Road surface realism:** carriageways, junction cores and footpaths now use seamless textures with world-space UVs (asphalt wear and aggregate; setts in eight 125 mm courses with running bond; 600 mm paving slabs). The 0.9 m joint lines on setts footpaths are removed, since the texture draws the joints. Materials, widths, heights, markings and collision are unchanged. Textures show surface character only (S8 setts/paving); they are not a survey of which segment is cobbled or setted (PS-11 stays [O]) | §2.1 PS-04, PS-11; no dimension rows changed |
| 2026-12-09 | **Photo-informed model pass (S14):** quay tree line infilled every ~14 m at x=30 between z −196 and 24, clear of lamps, benches, cross streets, steps and spawn; cathedral car park extended 13.5 m east (court x 48–89.65, second planter island at x 89, 15 marked bays) with deterministic parked cars. All positions and extents are **[M] model estimates** — the photo supplies character only. Existing tree and house random draws are unchanged | S14; this register §0 |
| 2026-12-09 | **Cathedral Road pass (S15):** close wall x=44.8 (z −176…−126) with railings, piers, tower-axis gate at z −150; six flagpoles at x=46.4; double yellows on the east kerb; car-park bank B (z −101…−93.7) split by the access spur. Collision added for the wall; RNG order untouched. | Model [M] |
| 2026-12-09 | **Jackie Clarke / Former Provincial Bank facade (S16):** plain box replaced by a three-storey frontage with plinth, quoins, two string courses, framed bays, cornice and balustraded parapet. | Model [M] |
| 2026-12-09 | **Salmon Weir Bridge (S16):** OSM records a ~69 m foot/cycle bridge (layer 1, bicycle/foot designated) at the Ridge Pool weir, and Upper Bridge as the N59 two-lane one-way carriageway (~60 m deck). Added `buildFootbridge()` at z=−240: 56 m steel through-truss with 8 m ramps each end, walkable via `deckF` in `groundYAt`, rail collision, sign and map rect. Form/colour/position [M]; the existing 76 m Upper Bridge is kept. | OSM facts [D]; model [M] |
| 2026-12-18 | **Bank swap (reality audit):** cathedral, close, car park and abbey mirrored to −x; Cathedral Road on the east quay (z −196…196) with Abbey Street at the Upper Bridge; Pearse Street continuous z −260…200; Bridge Street and Dillon Terrace at the bridge heads; Emmet Street quay (ashlar, block paving) on +x; Jackie Clarke to z −106…−76; Humbert inland at (97, −33); Ice House downstream at z ≈ 223 on −x; footbridge upstream of the weir | `docs/ballina-reality-audit.md` (OSM, NIAH) |

*Next register sections queued: Cathedral Road, Emmet Street & quays, Clare Street/Bachelors Walk, Belleek Road (priorities per consolidated brief §3).*
