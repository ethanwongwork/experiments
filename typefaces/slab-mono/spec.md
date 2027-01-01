# Specification

Status: accepted by the owner on 2026-12-10 with one change (semi-mono first, strict mono later; not for code).

## Decisions recorded after the owner's answer

| decision | value | reason |
|---|---|---|
| Width model | semi-mono first; strict mono (600) later from the same parts | owner |
| Width classes | 450 / 600 / 750 / 900, a 150-unit grid | C: 600 base as measured from Even Mono and Kyoto's n. D: Kyoto H / n advance = 1.26, so capitals take 750 (1.25). m, w, M, W take 900; i, j, l, f, t, r take 450. |
| Use | text and display on screens, not code | owner |
| Cap bowl | 96, added to the ladder between bowl and cap stem | D: bowl 92 x 1.05, the cap-stem ratio. M: Kyoto O thickest / o thickest = 1.06. |
| Cap hairline | 44, same as lowercase | C: one fewer ladder step; Even Mono does the same (50 / 51). Kyoto uses 42 against 38. |
| Bracket k | 0.32 | M: Kyoto 0.28-0.32. Taken at the top of the range so rounded handles stay above the 0.30 limit. |
| H bar centre | 0.51 of cap height (357) | M: Kyoto 0.509, Even Mono 0.521, Stringer 0.499. This is the "bar above centre" correction. Check: bar centre / cap within 0.505-0.525. |

## Changes in r04 (2026-12-11) — overrides everything below

The owner asked for Kyoto's dimensions followed much more closely, kept geometric, with thicker thin parts. Values and sources are in `engine/spec.py`; the table of what changed is in `CHANGELOG.md`.

- Metrics: x-height 520, cap 700, ascender 760, descender -200, overshoot 10.
- Ladder: cap bowl 104, bowl 100, c/e left 90, cap stem 84, stem 80, lower arc 76, arch top 66, slab 56, hairline 54, branch 44. Ball 120, dot 150.
- Widths on a 56-unit grid: i l 336; c e r 560; o 616; n h u b d p q 672; m 896; capitals 784 (provisional); space 280.
- Serifs: 100 outside, 80 inside, 120 long (r, q, u), 72 inside m; bracket a quarter circle of radius 40.
- Arch: inner contour half an ellipse 248 wide and 158 high, tangent to both stems; outer half ellipse; 66 at the top, 44 where it leaves the stem.
- Bowls of b d p q: counter a whole ellipse tangent to the stem, outer ellipse reaching 417 from the stem and cut by the stem edge.
- Curve rule unchanged from r03.

**r05 additions.** Arcs peak right of centre as Kyoto's do: n h m u outer peak at 0.68 of the counter, inner at 0.60, right stem straight to 0.735 x-height (the arch is four quarter ellipses); c and e peak at 0.56 of the width; e's upper right is a quarter circle of radius 194; in c and r the inner peak sits 50 / 52 left of the outer peak so the neck can turn smoothly into the ball. Bowl box of c and e 454.

**r06 additions.** Letters f t j a s v w x z k. New parts: hook (f j a), tail (t a), straight-sided outlines with circle-arc corners (v w x z k). Thick diagonals 78, thin 54 (normal thickness). Width cells added: 392 (j), 448 (t), 504 (s f z), 840 (w). c's inner peak sits 30 left of its outer peak. Full table in `CHANGELOG.md`.

## Changes in r03 (owner's notes of 2026-12-10: smoother, more perpendicular, more geometric)

This section overrides anything below that disagrees with it.

- **Curve rule:** every curve is a quarter ellipse or circle with horizontal and vertical ends, handle share 0.5523, or an exact piece cut from one. Exception: the two curves tying a ball to its stroke, solved for curvature continuity.
- **Bracket:** a quarter circle of radius 40.
- **Ladder:** branch 36 (was 28). Lower arc of c and e uses the `arch` value, 64 (M: Kyoto 0.91-0.97, Even 0.71-0.84 x stem).
- **Springing strokes (arch, bowl, arm):** inner contour tangent to the stem edge; outer ellipse runs on into the stem and is cut by the stem edge; how far it runs is solved for the join thickness.
- **c and e (M, `measure/m6_ce.py`):** lower terminal cut level at 0.38 x-height; c ball centre 0.30 x-height below the top; e bar at 0.60.
- **r (M):** ball centre 0.25 x-height below the top; arm 52 thick.

## Changes in r02 (owner's notes of 2026-12-10: rounder, thicker arch; very smooth serif curves; no tracing of references)

| item | r01 | r02 | source |
|---|---|---|---|
| Arch thickness at its top | 44 (hairline; an unmeasured choice) | 64, new ladder value `arch` | M: Kyoto 0.80, Even 0.82, Stringer 0.76 x stem |
| Branch | 24 | 28 | M, by true normal distance: Kyoto 0.33, Even 0.45, Stringer 0.29 x stem. The r01 figure came from a method that under-read by 4 units. |
| Arch tops | inner under outer | inner at 0.58, outer at 0.69 of the counter | M: Kyoto .58 / .68, Even .61 / .71 |
| Inner join on the stem | 0.63 x-height | 0.597 (reads 0.606 one unit out, as the references do) | M |
| Bracket | 28 x 34, k 0.32 (Kyoto's) | 44 x 40, k 0.55, a near-circular fillet | C: owner asked for very smooth serif curves |
| b d p q bowl | not built | meets the stem at hairline thickness (44), inner join 0.557 x-height, top at 0.40 of the span | M: Kyoto, Even |
| r arm | not built | slab value (52) thick, ends in the 112 ball | M: Kyoto 0.59-0.66 x stem |

Each value is marked M, D or C as before. Each value is marked M (measured, with the source), D (derived, with the formula) or C (a choice, with the reason).
Sources are in [phase1.md](phase1.md) and [phase1-tables.md](phase1-tables.md).

## The brief, as I have assumed it

| item | assumed | status |
|---|---|---|
| Name | none yet; folder is `slab-mono` | owner to choose |
| Use | UI and code text at 12–16 px on screens; also works large | owner to confirm |
| Character | sturdy, bookish, round, ball-terminalled, even | from the references |
| Scope | Basic Latin, figures, punctuation; Regular only, built so a weight axis can follow | owner to confirm |
| Width model | semi-mono, classes 450 / 600 / 750 / 900 | decided |

## Width model: the one real decision

- **A. Strict mono, 600 cell (recommended).** Every glyph advances 600. Kyoto's n, o, h, u, b, d, p, q, a, g and figures already fit within 5%. m and w are redrawn 25% narrower with a shortened middle stem; capitals are 20–25% narrower. One advance means one spacing rule and one check, and it works in editors and tables.
- **B. Semi-mono, two widths.** 600 for most glyphs, 900 for m, w, M, W, @ and a few symbols. m and w keep Kyoto-like proportions. It does not align in code editors or terminals.
- **C. Semi-mono, three widths (300 / 600 / 900).** Adds a narrow class for i, l, j and punctuation. Closest to Kyoto's rhythm, furthest from a mono; needs kerning-like care at class boundaries.

All three use the same parts, so B or C can be derived from A later by re-running m, w and the capitals with a wider cell.

## Metrics

| line | value | source |
|---|---:|---|
| units per em | 1000 | M: all three font references |
| x-height | 520 | C: Kyoto 500, Even 510; images 1 and 2 show 0.74–0.75 of the cap. 520 / 700 = 0.743. Larger x-height suits 12–16 px. |
| cap height | 700 | M: Kyoto, Even |
| ascender | 740 | C: Kyoto 730, kept 40 above the cap so l and I differ |
| descender | −200 | M: all three (−197 to −200) |
| figure height | 700 | M: equals cap in all three |
| round overshoot | 10 | M: 2% of x-height in all three. D: 0.02 × 520 = 10.4, rounded |
| pointed overshoot | 0 | C: v, w, A, V end in flat serifed or cut vertices as in Even and Stringer; a 600 cell has no room for Kyoto's sharp apexes |
| line metrics | ascent 960, descent −240, gap 0 | C: 1.2 line height, clears the ascender and descender |
| advance | 600 | M: Even Mono; D: Kyoto's n ink 583 and frequency-weighted mean advance 545 both sit under it |

## The ladder (Regular)

No other thickness may appear in an outline. Ratios are to the stem.

| name | value | ratio | source |
|---|---:|---:|---|
| cap bowl | 96 | 1.20 | D: bowl x 1.05 |
| bowl (thickest part of a round) | 92 | 1.15 | C: Kyoto 1.29, Even 1.12, Stringer 1.10. A narrower mono bowl cannot carry 1.29 without clogging; 1.15 keeps Kyoto's heavier-bowl habit visibly. |
| cap stem, figure stem | 84 | 1.05 | M: 1.04–1.07 in all three |
| stem | 80 | 1.00 | C: Kyoto 76, Even 85 at similar x-heights. A mono sets looser than Kyoto, so slightly darker. 80 / 520 = 15.4% of x-height (Kyoto 15.2%). |
| thick diagonal | 78 | 0.97 | M: Kyoto v 74 / 76 = 0.97 |
| arch (top of the n arch) | 64 | 0.80 | M: Kyoto 0.80, Even 0.82 (r02) |
| slab | 52 | 0.65 | C: Kyoto 0.70, Even 0.53, Stringer 0.57. Toward Kyoto. |
| thin diagonal | 46 | 0.58 | D: hairline + 2, as in Kyoto (39–41 against 38) and Even (51–54 against 50) |
| hairline (round thin, crossbar, e bar) | 44 | 0.55 | C: Kyoto 0.51, Even 0.59. Images 1 and 3 ask for lower contrast than Kyoto. Contrast stem / hairline = 1.82. |
| branch (arch at the stem) | 28 | 0.35 | M: Kyoto 0.33, Even 0.45, Stringer 0.29 (r02) |

Ball terminal diameter: 112 = 1.40 × stem (M: Kyoto 1.38–1.56, Even 1.32–1.37, images 1 and 3 1.4–1.5). Period and i-dot: 112 (C: same part as the ball).

## Parts

| part | parameters | used by | targets |
|---|---|---|---|
| stem | thickness, bottom, top | all straight letters | 80 lowercase, 84 capital and figure |
| slab serif | length left, length right, thickness, bracket | every stem end | thickness 52, square tip, no cup (M: all references) |
| bracket | reach along 28, reach up 34, k 0.32 | every slab-to-stem corner | M: Kyoto 26 × 34, k 0.28–0.32; Even 34 × 38, k 0.28 |
| head serif (flag) | length, thickness 52 | n m r u i j l b d h k p | one-sided, left |
| arch | springs at 0.63 × x-height; branch 24; top hairline 44 | n m h r u (u is the arch turned) | M: 0.62–0.64 in all three |
| bowl | width, height, bowl 92, hairline 44, vertical stress | o c e b d p q g O C G Q D and figures | stress 90° (M: all) |
| ball | diameter 112, neck 44 | a c f j r y, 2 3 5 6 9 | neck = hairline (M: Kyoto c neck 37 against hairline 38) |
| bar | hairline 44 | e (centre at 0.60 × x-height), H A (centre 0.51 cap), f t | M: Kyoto, Even |
| diagonal | thick 78, thin 46 | v w x y k z, A K M N V W X Y Z | flat cut ends |

Serif lengths are the monospace mechanism and are set per letter class, not per letter: C, to be solved in phase 4 so that the white between letters is even. Starting values (M: Even Mono, x stem): n-class outer 0.95, inner 0.75–1.1; i, l, I 2.2 each side.

## Groups

n m h u r share stem, arch and spring height. b d p q share one bowl. o c e share the outer bowl. v w y share diagonals. H E F L share the cap stem and slabs. O C G Q share the cap bowl. Figures share the cap stem, the bowl and the ball.

## Curve rule

| contour | k | allowed spread | source |
|---|---:|---:|---|
| outer | 0.58 | ±0.02 | C: Kyoto 0.54, Even 0.58, Stringer 0.60. Kyoto's very round curve belongs to wide bowls; in a 600 cell a squarer curve keeps the counter open. |
| inner | 0.63 | ±0.02 | C: Kyoto 0.61, Even 0.62, Stringer 0.69. Inner squarer than outer is convention (M: all three). |

With weight: outer k constant, inner k rises about 0.015 from Light to Heavy (M: Kyoto 0.606 to 0.621).

## Checks that will be written with the rules

Advance is 600 for every glyph. Every measured thickness matches a ladder value within one unit. Stress 90° ± 1°. Overshoot 10 ± 1 on every round. Spring height 0.63 ± 0.01 across n m h r u. Slab thickness and bracket identical at every instance. k inside the allowed spread. Kerning table empty.

## r07 and r08 (summary; every value with its M/D/C source is in `engine/spec.py`)

- Heights: x 520, cap and figures 728 (M), ascender 760, descender -200, overshoot 10.
- Ladder: cap bowl 108, bowl 100, c bowl 90, cap stem 84, stem 80, diagonal 78, low arc 76, arch 66, slab 56, hair 54.
  Capitals use 108 / 100 / 84 / 56 / 54 only; figures use 100 / 90 / 84 / 80 / 66 / 56 / 54.
- Width classes (56-unit grid): 280 (space, punctuation), 336 (i l j, hyphen), 392 (I 1), 448, 504, 560 (2 3 5 7),
  616 (0 4 6 8 9 J), 672 (S Z), 728 (F L P T), 784 (A B C D E G O U V Y), 840 (H K N Q R X), 896 (M), 1008 (W).
- New parts: hook with a leaning stem (y, Q); tail with separate left and right heights (a, R); cap bowl (B D P R);
  beak end (C G, as s); cut end (2 3); `_s` (s S).
- Curve rule as before. Recorded exceptions: fitted curves on ball necks, ball outers and the comma's tail.
- Checks added: hook taper and neck handles; s, a, g, y part readings; lowest points of j y g. `audit.py` reads
  smoothness, arcs, thickness and weight for every glyph; its limits are tighter than the hard ones and are flags only.

## r09

Ball 108 (C; Kyoto 115-123). a's hook is f's. R has a straight leg with a slab. 5's bowl leaves its stem as a bracketed HAIR bar.
8's sides 90 / 80. Comma tail ARCH wide at the dot, tip HAIR. Values in `engine/spec.py`.

## r10

a's bowl: left extreme at mid-height, peaks above the lowest points. Figures: every open end is the ball (2 3 5 6 9);
5 springs from its stem with the `root` part; 1 has a leaning flag. Values in `engine/spec.py`.

## Kept apart from the references

The face takes numbers and conventions from the references. It takes no outline from any of them, and its name will not refer to Kyoto. Departures from Kyoto that are already in this proposal: lower contrast, lighter bowls, squarer curves, larger x-height, flat vertices, a fixed cell.
