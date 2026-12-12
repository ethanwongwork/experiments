# Change log

## r10 — a's counter made geometric; figures 1, 2, 3, 5 reworked

Owner (2026-12-12): more shape refining; a's counter more geometric, less organic; 5 needs work; the number set in
general is not great.

| What | r09 | r10 | Glyphs |
|---|---|---|---|
| a bowl, left extreme | at 130 (low, egg-shaped) | at 148, the middle of the bowl's height | a |
| a bowl and counter tops | one long quarter from the stem (308 wide) | peak above the lowest point (175 outer, 199 inner), level from there to the stem: each left half is half an ellipse | a |
| a lower join solve | read against the bowl's outer only (raster then found 52.3 at the crotch) | read against the outer as cut by the tail, crotch included: 54 | a |
| 1 | l at cap height | leaning flag, 110 drop, HAIR across, upright cut | 1 |
| 2, 3 top end | upright level cut | ball: f's hook mirrored (`_top_hook`), bowl top a quarter circle | 2 3 |
| 5 join | level bar with a bracket | springs from the stem as n's arch does (part `root`, BRANCH at the join), stem cut level at 380; inner peak 184, outer 231, placed where the quarters either side are equally curved | 5 |
| 5 flag | to 420 | to 430 | 5 |

Every open figure end is now the one ball (2 3 5 6 9); `_cut_end` is gone.

**Results.** `checks.py r10`: 973 PASS, 0 FAIL. `audit.py r10`: figures thickest 80-106, thinnest 51-54, contrast 1.87;
worst figure join 1.52x (3), 5 is 1.37x, 2 is 1.02x. 19 flags, same list as r09 (3 at 1.52x, comma and semicolon 1.58x,
the rest weight and balance for the spacing phase).

**Not verified / not done.** 6 and 9 still have 108 units of straight on one side and a sharp crotch where the bowl
meets the stroke. 0 4 7 8 unchanged. 5 thins to 50.6 at its root (BRANCH is 44 by design). 2 keeps a straight
diagonal. No overlay on Kyoto for figures; these forms are choices within Kyoto's measured widths and heights.

## r09 — terminals lightened and unified, R redrawn, thick/thin pass on figures and punctuation

Owner (2026-12-12): thick and thin pass again; tails, terminals, arcs, serifs, spurs, shoulders through a thickness,
smoothness and consistency pass; a and f terminals feel heavy and inconsistent; R looks odd.

| What | r08 | r09 | Glyphs touched |
|---|---|---|---|
| ball terminal (one part, 18 instances) | 120 (M: Kyoto 115-123) | 108 (C: 0.9 x) | a c f g j r y J Q 3 5 6 9 |
| a's hook | its own (reach 290, peak 108/95, drop 128) | f's hook mirrored (262, 106/82, 118) | a, f |
| c ball centre below the top | 0.29 x-height | 0.27 | c |
| y hook inner peak / inner height | 30 back / 160 | 20 / 190 | y |
| g ear inner peak / inner height | 30 back / 70 | 40 / 90 | g |
| R leg | upright leg ending in a tail (Kyoto's widths) | straight leg at lean 0.60 from the bar, CAP_STEM thick, slab foot (K's construction) | R |
| 5, where the bowl leaves the stem | curve pinched to 20 at the stem | level HAIR bar with a bracket; inner hook height 195 | 5 |
| 8 sides, lower / upper | 100 / 90 | 90 / 80 | 8 |
| 2, 3 top arc, thinnest | 51.5 / 49.5 | 52.5 / 50.5 (inner quarter starts 546, cut 520) | 2 3 |
| comma tail | 54 wide at the dot, tip 40, thinning to 27 | 66 at the dot, tip 54, thinnest 39 | , ; |

The smaller ball first failed six checks (handles forced on c's and g's outer curves, y's and g's necks); each was
fixed by moving that neck's own values (rows above), no threshold changed. The raw-construction reading now also
covers R (leaning fillets).

**Read for consistency, unchanged.** Every cut terminal is HAIR wide (t a c e tails, s C G S beaks, E F L T Z 7 beaks,
2 3 ends); every slab is 56; every bracket is r 40; every ball is the one part.

**Results.** `checks.py r09`: 970 PASS, 0 FAIL. `audit.py r09`: lowercase 77-100 / 49-56, contrast 1.52; capitals
84-108 / 53-56, 1.57; figures 80-106 / 50-56, 1.85 (6 and 9 no longer read 116). 19 flags, none over a hard limit:
3 (1.57x), comma and semicolon (1.58x); the rest are weight and balance for the spacing phase (r f j y g F J L V Y 3 7;
8 is no longer flagged; J's colour is at 0.75, on the hard limit).

**Not verified / not done.** The ball size is a choice by eye from two large renders, not a measurement. r's arm still
thins to 49 at its root and 3's top arc to 50.5. No overlay on Kyoto for capitals or figures. No spacing pass.

## r08 — capitals A-Z, figures 0-9, basic punctuation

Continues the same request as r07 (owner, 2026-12-12: "keep drawing the rest of the set carefully").

**Measured first** (`measure/m7_dims.py`, `measure/m11_caps.py`; Kyoto Regular, rasterised, scaled to x-height 520;
numbers in `engine/spec.py` under CAPS, FIGS, COMMA):

| | Kyoto | r01-r07 | r08 |
|---|---|---|---|
| cap height | 728 | 700 (kept from before the x-height was matched) | 728 |
| round capital side (O D P Q C G) | 108-110 | 104 (derived) | 108 |
| B, R, S side | 94-103 | - | 100 |
| cap stem / thin stem / arms and bars | 83-85 / 44-46 / 41-42 | 84 / - / 54 | 84 / 54 / 54 |
| H bar centre / cap | .509 | .515 | .51 |
| capital advances | 389-1115 | 784 | 392, 672, 728, 784, 840, 896, 1008 |

**Drawn.** `engine/caps.py`: 26 capitals. Straight and diagonal letters are closed point lists with bracket-radius
corners (parts.poly); B D P R share one bowl part; C G S end in upright beaks built like s's; J and Q's tail use the
hook; R's leg uses the tail. `engine/figs.py`: 0-9 and . , : ; - !. `s` was refactored into `_s()` so S is the same
construction at cap height. H and O replace the provisional r04 versions.

**Departures from Kyoto (C).** Thin parts 54 where Kyoto has 41-46 (owner: thicker thin parts). Beaks upright
(Kyoto's lean about 5 degrees). W's middle strokes meet at 0.62 of the height instead of crossing, in an 18-unit cell
(Kyoto 1115 wide). 2 and 7 have straight diagonals (Kyoto's curve). Open arcs of 2 and 3 end in an upright level cut
like t's and a's tails (Kyoto: tapered bulb). 9 is 6 turned half a circle. 6 has 108 units of straight on its left
side between the top circle and the lower quarter, so neither join steps in curvature. Comma tail has a blunt tip.

**Fixed at source during the pass** (first dev build: 14 FAIL): Q tail neck 2.3x (inner peak 45 back, inner quarter
170 tall); 2 and 3 counter tops 4.4x and 4.0x (the counter's top is now placed where its two quarters are equally
curved); 3 inner right 2.4x (upper bowl's middle lowered to 545); 6/9 left side 2.5x (straight inserted); comma tail
6.6x (fitted curve, as on ball ends); 5's top 1.7x (outer peak 22 left of the inner).

**Changed check reading** (thresholds unchanged): the raw-construction reading for glyphs with leaning fillets now also
covers A K V W X Y M N Z Q 2 4 7; the point-count note is skipped for glyphs with no reference count; W_SPACE (5 units)
added to the width classes, which it always was; 0 is logged as its own part, not as o's ring.

**Results.** `checks.py r08`: 969 PASS, 0 FAIL. `audit.py r08`: capitals thickest 84-108, thinnest 53-56, contrast 1.57;
figures thickest 80-116, thinnest 50-56, contrast 1.88; lowercase unchanged. 20 audit flags, none over a hard limit:
- smoothness: 3 (1.57x), comma and semicolon (1.58x);
- weight and balance, left for the spacing phase: r, f, j, y, g (as r07); F centre -7.6%; L colour 0.78, centre -9.7%;
  J colour 0.77, centre +6.3%; V 0.79; Y 0.80; 3 centre +6.6%; 7 colour 0.78, centre +7.0%; 8 colour 1.21.
- 6 and 9 read 116 thick where the bowl joins the stem (a join, not a stroke); 3's top arc thins to 50.

**Not verified / not done.** No overlay of capitals or figures on Kyoto was made or looked at (dimensions only);
`scratch/overlay-r07.png` was never viewed. 1 and l differ only in height. No question mark, quotes, brackets or
accents. No spacing or kerning pass (bearings are the ink centred in its cell). No second renderer, nothing printed.
`spec.md` has a short r07/r08 section; the full table of values is in `engine/spec.py`.

## r07 — a, f, s rebuilt for even strokes; g and y drawn; an audit of smoothness, arcs, thickness and weight

Owner (2026-12-12): keep to Kyoto's general shapes; be very geometric about curves and points; a, f, s need evening,
thickness balancing and a cleanup of tails, terminals and curves; keep drawing; measure smoothness, arcs, thick/thin
ratio and optical weight of every glyph.

**New tool: `audit.py <tag>` → `build/<tag>/audit.txt`.** Four readings per glyph, each by its own method:
1. smoothness (outline before rounding): curvature ratio across every smooth curve-to-curve join; curvature sign change
   or an inner peak inside any curve;
2. arcs: how many curves are whole quarters (turn exactly 90, ends level and upright), cut pieces, or fitted necks;
3. thick/thin (raster): thickness all along the stroke's centre line (ridge of the distance map): thickest, thinnest,
   ratio, share of the centre line off every ladder value;
4. weight (raster): band ink per cell against the median, centre of gravity against the cell centre, halves.
Limits are written in the file where they are applied. `audit.py <tag> -v` lists every curve.

**What the audit and a ten-by-ten run comparison against Kyoto (measure/m10_afs.py) found in r06, and the fix at the part:**

| finding (r06) | cause | fix | glyphs touched |
|---|---|---|---|
| a: bowl 69-74 thick at top and bottom where it joins the stem (Kyoto 36-45; intent 54) | the b/d/p/q bowl part forced a level ellipse | a's bowl is its own part: six quarter ellipses, top rising to the stem and arriving level, counter closed by the stem | a |
| a: tail's left corner squat (outer curve 40 high; Kyoto 140), bottom 198 wide (Kyoto 138) | `tail` used one height for both sides | `tail(cy_l, cy_r)`: 130 left, 96 right for a; t unchanged | a (t rebuilt identically) |
| hooks dipped to 52 before the peak and stepped 80 → 71 at the stem | inner curve too low (80) and too far back | inner curve height and peak solved for a taper 80 → 56 with no dip and equal neck handles | f, j, a |
| s: hairline ends cut level, no terminals (Kyoto: upright beaks 170 and 190 long) | r06 choice | beaks HAIR wide like z's, plain corner where beak meets arc | s |
| s: sides 76, spine 80 | r06 used LOW_ARC for the sides | sides are STEM (Kyoto 81/78/80); stroke 77-85 from side to side | s |
| j: colour 0.74-0.76 of the median in the 392 cell | cell too wide | j in the narrow cell (336), hook 196 (was 236), head serif 170 (was 200) | j |
| f: centre of gravity 13.9% left of its cell | stem at n's position in a wide cell | f moved 16 right, bar 20 longer on the right: now 10.1% | f |

**Found by the new checks while drawing, fixed before this build:** curvature steps of 2.3x and 2.4x at the lowest
points of a's bowl and counter (lowest points moved to 170 and 195: 1.25x, 1.16x); 2.0x at s's counter sides and 1.75x
at its top (counter extremes 387/142, peaks 195/210: all under 1.45x); 2.7x on g's link (inner edge made a true half
ellipse); s arc thinning to 47-49 between peak and beak (last counter quarter centred 30 beyond the cut: 53-56).

**New letters.** y: v's strokes (thick 78 leaning 0.443, thin 54 leaning 0.353, Kyoto's values); the thin stroke runs on
below the baseline into j's hook, whose two quarters are cut exactly where they have the stroke's lean (new: `hook(lean=)`,
`geom.split_dir`). g: two storeys as in Kyoto: bowl ring, loop ring with the thick bar on top, link = left half of a small
ring, ear = a hairline hook with the ball. Both in the 616 cell.

**Departures from Kyoto, on purpose:** s's spine is level at the centre (Kyoto's falls about 7 degrees); a sloped spine
was tried and costs evenness (stroke 59-84 at Kyoto's slope). s's beak corners are plain (a rounding was tried at radius
20 and 40 and reads as a dimple). y's lowest point is 140 from the left (Kyoto 88-147) so the neck reaches the ball
smoothly. g's link and loop are pure ellipses (Kyoto's link leans).

**A check whose reading changed (threshold unchanged):** s's side thickness is read between the outer extreme and the
counter's extreme, which sit 17-18 apart in height; one level scan read 82.5-83. Bracket squareness now applies only to
curves that are bracket-sized in both directions (g's ear neck is 26 wide and was being read as a bracket).

**Results.** checks: 533 PASS, 0 FAIL (`build/r07/checks.txt`). audit (`build/r07/audit.txt`): worst curvature ratio at
any smooth join 1.45x (s); fitted necks peak at most 1.20x (y), 1.15x (r); lowercase thickest 77-100, thinnest 49-56,
contrast 1.52. Six flags, all weight and balance: f colour 0.77 and centre -10.1%; j centre +16.2%; r centre -7.8%;
g centre -6.9%; y colour 0.80. These are spacing-phase items and are not fixed here.

**Not verified:** nothing printed; no second renderer; g's ear and y's hook have only been looked at on screen at 12-150 px.

## r06 (2026-12-11): c's top right thinned; f t j a s v w x z k added

Owner's notes: continue; the top right of c looks too thick.

Checks: 473 pass, 0 fail (`build/r06/checks.txt`), 27 glyphs. Overlay: `scratch/overlay-r06.png` (scratch, not committed).

**c.** Cause: in r05 the inner peak sat 50 left of the outer peak, and the neck's first handle solved to 0.33 of its length, so the inside turned down at once and the stroke swelled all the way to the ball. With the inner peak 30 back the neck's handles are 0.585 / 0.423 and curvature is still continuous at both ends. 20 or less fails (handle share at the 0.30 limit, or a 1.4-2.0x curvature jump). Only c is touched.

**New parts.**
- `hook`: a stem that turns over and ends in a ball (f; turned half a circle for j; mirrored for a). Outer a quarter circle, inner a quarter ellipse, then the same neck-ball-outer construction as c and r.
- `tail`: a stem that turns along the baseline and rises to a level cut, hairline wide (t, a). Outer half an ellipse, inner half a circle.
- `poly` with `arc`: straight-sided outlines; where a slab meets a diagonal the corner is a circle arc, radius 40, reduced so it takes at most 48 of the slab.

**New letters and their sources** (`measure/m7_dims.py`, `m9_hooks.py`; values in `engine/spec.py`).

| letter | cell | Kyoto advance | built from | departures from Kyoto |
|---|---:|---:|---|---|
| f | 504 | 421, hook 62 outside | foot, bar, hook | cell holds the whole hook; top 780 (788) |
| t | 448 | 475 | bar, tail, quarter-ellipse spur | none of note |
| j | 392 | 331, hook 63 outside | head, hook turned, dot | head serif 200 (130) so j is not light in its cell; reach 236 (216) |
| a | 616 | 604 | tail, hook mirrored, bowl mirrored | bowl is a level ellipse (Kyoto's top slopes up to the stem) |
| s | 504 | 504 | two stacked rings joined level at the centre, spine 80 upright | level cuts for Kyoto's upright beaks; level spine for its diagonal one |
| v | 616 | 619 | poly | thin stroke 54 (41) |
| w | 840 | 817 | poly | plain flat middle vertex for Kyoto's serifed, overlapping one; leans narrowed |
| x | 616 | 604 | poly | both strokes through one centre (Kyoto offsets by 12) |
| z | 504 | 513 | poly | bars 56 (37), beaks 54 (41) |
| k | 672 | 694 | foot, head, poly | leg serif drawn in 12 to hold the cell |

**Check rule recorded.** The corner arcs on diagonals are 13-40 units long with leaning handles of 4-15 units. The integer grid cannot carry their direction (half a unit on a 5-unit handle is 6 degrees), so for v w x z k the tangent, handle-share and curvature rules are read from the construction before rounding, with a check that the file's points are within 0.5 unit of it. Thresholds unchanged.

**Not done.** g and y: both need a ball hook that leaves a leaning stroke (y) or a double-storey build (g); neither part exists yet. No punctuation or figures. Capitals still only H and O, not remeasured. Spacing untouched: f and j carry a lot of white in their cells, r c e are loose on the right.

## r05 (2026-12-11): arcs peak where Kyoto's do; fuller shoulders

Owner's note (overlay crops of n, c, e, u, m): the red excess shows where the new arcs are not as full; push the paths out to match Kyoto's overall curves more.

Checks: 300 pass, 0 fail (`build/r05/checks.txt`). Overlay: `scratch/overlay-r05.png` (scratch, not committed).

**Cause (`measure/m8_peaks.py`).** r03-r04 centred every arc. Kyoto's arcs peak right of centre, and the right side of its arch stays straight much higher, so its shoulder is a near quarter circle.

| reading (x-height 520) | r04 | r05 | Kyoto |
|---|---:|---:|---:|
| n outer peak, share of the counter | 0.585 | 0.68 | 0.68 |
| n inner peak | 0.50 | 0.60 | 0.58-0.62 |
| n right side straight up to (x-height) | 0.59 | 0.735 | 0.727-0.74 |
| n right edge at y 468 / 499 | 452 / 418 | 478 / 447 | 479 / 449 |
| c, e peak, share of width | 0.50 | 0.56 | 0.566, 0.549 |
| e right edge at y 416 / 468 / 499 | 409 / 368 / 330 | 431 / 396 / 360 | 427 / 396 / 361 |
| c right edge at y 468 / 499 | 384 / 339 | 400 / 364 | 409 / 374 |
| r arm outer peak from the stem | 140 | 162 | 162 |
| r right edge at y 468 / 499 | 452 / 418 | 458 / 432 | 467 / 441 |

**Rules changed, glyphs touched.**
- Arch (n h m u): four quarter ellipses instead of two halves. The left pair rises from the crotch; the right pair is the shoulder, falling to a stem that is straight up to 0.735 x-height. Curvature at the peak differs by 1.07x outside and 1.23x inside between the two quarters.
- Open bowl (c e): the peak sits at 0.56 of the width. e's upper right is a quarter circle of radius 194 rising from a short straight above the bar. Bowl box 454 so c's ink measures 448.
- Ball letters (c r): the outer peak moved to Kyoto's position; the inner peak stays 50 (c) / 52 (r) to its left, with its height solved so the stroke is exactly the hairline (c) or the slab value (r) there. With the inner peak under the outer one the neck into the ball was too short: handle shares 0.80/0.33 and a 2.6x curvature jump, both over their limits.
- Not touched: o, i, l, b, d, p, q, H, O.

**Still short.** The shoulders of c and r are 9-10 units inside Kyoto's. The curve from the ball to the peak is solved for curvature continuity at both ends, which fixes its fullness; making it fuller needs a curvature jump of 1.4-1.8x at the peak (tried, rejected).

**Check corrected.** The c top-arc check read upright thickness; at c's inner peak the stroke is inclined, so it now reads normal distance.

## r04 (2026-12-11): Kyoto's dimensions, geometric curves, thicker thin parts

Owner's notes (with an overlay of n and r): likes how wide Kyoto's serifs are, the tail of c, the shape of p and d, how round the terminals and arcs are; follow Kyoto's dimensions much more closely but more geometric, less organic; thicker thin parts and smoother curves.

Checks: 300 pass, 0 fail (`build/r04/checks.txt`). Overlay: `scratch/overlay-r04.png` (scratch, not committed).

**Cause.** r01-r03 fitted every letter to a 450/600/750/900 grid. That shortened the serifs, narrowed the bowls and pulled in the r arm. The new readings are in `measure/m7_dims.py` (level-line ink runs of each letter, Kyoto scaled to x-height 520).

**Rules changed, and every glyph touched (all 16).**

| rule | r03 | r04 | Kyoto | glyphs |
|---|---:|---:|---:|---|
| width grid | 150: 450/600/900 | 56: 336/560/616/672/896 | 346/531-540/602/640-681/882 | all |
| serif outside / inside | 76 / 60 | 100 / 80 | 101 / 79 | n h m u r i l b d p q |
| long serif (r right foot, q left foot, u inner flag) | 100 / 76 / 60 | 120 | 126 / 126 / 123 | r q u |
| m inner serifs, counter | 60, 244 | 72, 196 | 72, 191 | m |
| inner arch height (half-width 124) | 123 (semicircle) | 158 (ellipse) | 158 | n h m u r |
| bowl reach from the stem | 363 | 417 | 417 | b d p q |
| bowl thickness | 92 | 100 | 101 | o b d p q |
| c, e left side | 92 | 90 | 89, 88 | c e |
| lower arc of c, e | 64 | 76 | 77, 74 | c e |
| o ink | 500 | 516 | 516 | o |
| r reach from the stem | 256 | 298 | 298 | r |
| ball | 112 | 120 | 123 (c), 115 (r) | c r |
| i dot | 112 | 150 | 150 | i |
| ascender | 740 | 760 | 759 | h l b d i |
| hairline (tops of o c e, bars, bowl joins, tail) | 44 | 54 | 40-42 | o c e b d p q H O |
| arch at its top | 64 | 66 | 60 | n h m u |
| branch (arch leaving the stem) | 36 | 44 | 26 | n h m u r |
| slab | 52 | 56 | 53-55 | all with serifs |
| word space | 600 | 280 | not measured | space |

**Kept from r03.** The curve rule (quarter ellipses with horizontal and vertical ends, or exact pieces of them), the quarter-circle bracket of radius 40 (Kyoto's is a tight 26 x 34), symmetric arches (Kyoto's arch top sits right of centre: 0.68 of the counter outside, 0.58 inside), square stem ends on b and q where Kyoto has a slanted spur.

**Fixed along the way.** The c/e tail read 56.5 wide at its cut against 54: the inner right extreme is now solved so the cut is exactly the hairline. My dot check used the inscribed-disc reading, which runs about 1 unit low at 150; it now scans the dot's width and height directly. H's serifs (108 / 84) no longer share parameters with n's on a different stem.

**Not done / unverified.** H and O only moved to the 784 cell with the new ladder; capitals are not yet remeasured against Kyoto. Spacing is untouched beyond the bearings that fall out of the cells (r has 50 on the right, c and e 50 / 60). The face is now close to Kyoto in proportion; what separates it is the construction (pure ellipses, round brackets, lower contrast, the unit grid).

## r03 (2026-12-10): geometric construction; c, e and r rebuilt from measurement

Owner's notes: overlay the letters on Kyoto; the c looks very different; curves should be smoother and more perpendicular, less organic or uneven; more geometric is fine.

Checks: 299 pass, 1 fail (`build/r03/checks.txt`). The overlay is a scratch figure (`scratch/overlay-r03.png`, not committed, because it draws reference glyphs).

**New curve rule.** Every curve is a quarter of an ellipse or circle with exactly horizontal and vertical ends (handle share 0.5523), or an exact piece cut from one. r02 used squarer curves (0.58 outside, 0.63 inside) and curves that left stems at solved oblique angles. The only exceptions are the two curves that tie a ball to its stroke (c, r): quadrants with perpendicular ends whose handles are solved for curvature continuity at both ends.

**What the overlay and `measure/m6_ce.py` showed about c and e.** r02's c was far too open and its lower arc too thin.

| c | r02 | r03 | Kyoto Regular | Even Mono |
|---|---:|---:|---:|---:|
| lower terminal ends at, x x-height | 0.26 | 0.38 | 0.38 | 0.39 |
| aperture, x x-height | 0.42 | 0.23 | 0.23 | 0.20 |
| ball centre below the top, x x-height | 0.23 | 0.30 | 0.29 | 0.32 |
| lower arc thickness x stem | 0.55-0.69 | 0.74-0.84 | 0.91-0.97 | 0.71-0.84 |

**Changed parts and every glyph they touch**

| part | change | glyphs touched |
|---|---|---|
| curve rule | one handle share, 0.5523 | every glyph with a curve, including o and O (now true ellipses) |
| bracket | 44 x 40 became a quarter circle of radius 40 | every glyph with a slab |
| arch | inner contour is a semicircle tangent to both stems; outer is half an ellipse running on into the left stem | n h m u |
| branch (ladder) | 28 became 36 (Even Mono's 0.45 x stem) | n h m u r |
| bowl on a stem | counter is a whole ellipse tangent to the stem; outer is an ellipse cut by the stem edge; thinnest point solved to the hairline | b d p q |
| open bowl | o's outer ellipse; lower arc 64 thick, running round to a level cut at 0.38 x-height | c e |
| ball end | ball lower; neck and outer curve solved for curvature continuity | c r |
| middle of m | second arch runs on until it meets the first arch (a plain intersection) | m |

i, l and H changed only through the bracket.

**Departures from the references, chosen for the geometric construction**

- The inner arch leaves the stem at 0.66 x-height (references 0.60-0.61), because it is a semicircle.
- The branch is 0.45 x stem (Kyoto 0.33).
- The bowl of b d p q is 54.6 thick at its top, not the hairline: its two ellipses do not share a centre, so the top was solved to keep the thinnest point at 44.

**Tried and rejected in r03**

- Outer ellipse of the bowl solved against the whole upper arc instead of the join: it ran 91 units into an 80-unit stem.
- Bowl counter 44 below the top: the bowl thinned to 39 between top and join.
- r with a 90-unit curve under the arm: neck handle share 0.295, under the 0.30 limit. Now 76.
- e with its lower counter ending 30 units below the bar: left a 30-unit curve whose handles rounded badly. The counter's left side now ends at the bar.

**Open failure:** text colour of i (0.73) and l (0.67) against the median; limit 0.75. c now passes (0.79). Still a spacing-phase question.

**Not done:** spacing; remaining letters, capitals, figures, punctuation. `spec.md` still describes the r02 arch and bowl in its body text; the r03 rule is summarised at its top.

## r02 (2026-12-10): arch rebuilt from measurement, smooth brackets, twelve more letters

Owner's notes: the n arch looked too sharp and thin; serif curves must be very smooth; show more letters. The owner also asked for the reference outlines to be traced and adjusted. That was declined: the licences of all three reference fonts forbid making a font from their outlines. The references were measured more deeply instead (`measure/m5_arch.py`).

Checks: 304 pass, 1 fail (`build/r02/checks.txt`).

**What the measurement showed.** r01 made the top of the arch a hairline. No reference does: the arch is 0.76-0.84 x stem thick at its top and swells steadily from the branch.

| n arch | r01 | r02 | Kyoto Regular | Even Mono |
|---|---:|---:|---:|---:|
| thickness at the top x stem | 0.55 | 0.80 | 0.80 | 0.82 |
| thickness halfway across x stem | 0.56 | 0.70 | 0.73 | 0.73 |
| branch thinnest x stem | 0.30 | 0.36 | 0.33 | 0.45 |
| outer contour meets the stem, x x-height | 0.73 | 0.77 | 0.79 | 0.80 |
| inner top / outer top, share of counter | 0.68 / 0.68 | 0.58 / 0.69 | 0.58 / 0.68 | 0.61 / 0.71 |

**Changed parts and every glyph they touch**

| part | change | glyphs touched |
|---|---|---|
| arch | rebuilt (table above); top handles still solved for curvature continuity | n; new h m u |
| bracket | 28 x 34 at k 0.32 became 44 x 40 at k 0.55 | n H; every new letter with a slab |
| ladder | `arch` 64 added; `branch` 24 became 28 | n h m u |
| ring | unchanged | o O are identical to r01 |

**New glyphs:** h m u r i l b d p q c e. New parts: spring (the shared root of arch, bowl and arm), half bowl, ball, terminal, dot.

**Tried and rejected in r02**

- Bowls of b d p q springing like the arch (thin 28 branch, 69 degrees): the bowl left the stem as a straight diagonal. Measured the references: their bowls meet the stem at hairline thickness and 55 degrees. Rebuilt to that.
- Bowl top at 0.52 of its span: inner squareness 0.69, outside the curve rule. Measured 0.37-0.39 in the references; 0.40 gives 0.648.
- Ball of c 96 below the top: the neck was too short to turn into the ball (curvature jump 2.9x). Now 120, and the curves either side of the ball are solved at both ends.
- r arm at hairline thickness: waist of 22. Measured 0.59-0.66 x stem in Kyoto; now the slab value, 52.

**Checks of mine that were wrong and were corrected (the outlines did not change for these):** stem scan of u taken through its branch; eye of e read inside the bar; arch-top reading on h taken from the ascender; text colour counted ascenders and descenders as extra ink.

**Open failure:** text colour. Ink between baseline and x-height per unit of advance, against the median: i 0.74, l 0.68, c 0.70 (limit 0.75-1.25). i and l are light for a 450 cell and c for a 600 cell. This is a width and spacing question for phase 4; nothing was loosened.

**Not done:** spacing; a s g, diagonals, f t j k; capitals beyond H O; figures; punctuation. Word space is still 600.

## r01 (2026-12-10): n, o, H, O in the semi-mono widths

First build. Regular only. Checks: 83 pass, 0 fail (`build/r01/checks.txt`).

**What exists**

| glyph | advance | on-curve points (Kyoto) | bearings |
|---|---:|---:|---:|
| n | 600 | 27 (26) | 21 / 21 at the serif tips; 97 to each stem |
| o | 600 | 8 (8) | 50 / 50 |
| H | 750 | 36 (35) | 35 / 35 at the serif tips |
| O | 750 | 8 (8) | 45 / 45 |

**Parts written:** foot slab, head slab, bracket, ring (o-like bowl), arch.

**The arch, and what was tried and rejected**

1. Both contours leaving the stem at 55°, inner top 12 left of the outer top: the left half stayed at 25 units for most of its length and could not swell to the hairline. Rejected.
2. 60° / 50°, inner top 6 right of the outer top: thickness was right, but curvature jumped 7× (outer) and 12× (inner) at the top and the top measured 45.5 instead of 44. Rejected.
3. Inner shoulder ending 24 below the outer: the solved inner handle share was 0.70, outside the curve rule (0.63 ± 0.02). Rejected; they now end level.
4. Kept: 70° / 64°, top at 0.68 of the counter, shoulder 170 high. The handles at the top are solved so curvature is continuous across it. Exact continuity made the left half bulge to 45.6, so the left side is allowed a curvature ratio, solved as the smallest that removes the bulge: 1.10 (limit 2.0).

Solved values in the n: top handles 0.74 (outer) and 0.72 (inner); inner shoulder share 0.643; the outer contour meets the stem at y = 378; branch 24.0 by geometry and 23.9 by raster.

**A check that was wrong and was replaced:** the first raster check of the branch (vertical run × cosine of the slope) read 20.2 where the geometry said 24.0. The method is poor on a steep tapering stroke. Replaced by the distance from each counter-edge pixel to the outside, which reads 23.9.

**Recorded, not pass/fail:** where a straight meets a curve the curvature steps from zero (bracket ends, radius 5–10; shoulder into stem, radius 256 outer and about 400 inner). All three references do the same; no ramp is built.

**Spacing, reported only (phase 4 not started):** white between nn 93,268; no 100,626; on 91,200; oo 98,558 (square units, baseline to x-height). Inside n 113,496; inside o 116,908. n counter / white between two n stems = 1.27 (Kyoto 0.94, Even Mono 1.32).
