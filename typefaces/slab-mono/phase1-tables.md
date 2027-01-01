
### 1. Vertical metrics

| measure | Ky Light | Ky Regular | Ky Medium | Ky Heavy | Stringer Rg | Even Mono |
|---|---:|---:|---:|---:|---:|---:|
| x-height | 500 | 500 | 500 | 500 | 500 | 510 |
| cap height | 700 | 700 | 700 | 700 | 710 | 700 |
| x-height / cap | 0.714 | 0.714 | 0.714 | 0.714 | 0.704 | 0.729 |
| ascender (l) | 730 | 730 | 730 | 730 | 710 | 720 |
| descender (p) | -196 | -197 | -199 | -205 | -200 | -200 |
| figure height (1) | 700 | 700 | 700 | 700 | 710 | 700 |
| overshoot o, top = bottom | 8 | 10 | 11 | 18 | 10 | 10 |
| overshoot o / x-height | 0.016 | 0.020 | 0.022 | 0.036 | 0.020 | 0.020 |
| overshoot O top | 8 | 10 | 11 | 18 | 13 | 10 |
| overshoot O bottom | 8 | 10 | 11 | 18 | 23 | 10 |
| overshoot v bottom (pointed) | 10 | 13 | 17 | 31 | 0 | 0 |
| overshoot A top (pointed) | 10 | 13 | 16 | 29 | 0 | 0 |

### 2. Stroke ladder

Method: run lengths along the stroke normal on a 2000 px/em raster, median of 5-15 stations. Second method for the round letters: distance from each counter-edge pixel to the outside (true normal thickness) against a straight scan at the extreme; the two agree within 0.5 unit in every column.

| measure | Ky Light | Ky Regular | Ky Medium | Ky Heavy | Stringer Rg | Even Mono |
|---|---:|---:|---:|---:|---:|---:|
| lowercase stem (n, l, i agree) | 64 | 76 | 88 | 135 | 102 | 85 |
| cap stem H | 67 | 80 | 94 | 147 | 106 | 90 |
| cap stem x stem | 1.05 | 1.05 | 1.07 | 1.09 | 1.04 | 1.06 |
| figure stem 1 | 67 | 81 | 94 | 148 | 105 | 90 |
| o thickest | 85 | 98 | 110 | 159 | 112 | 95 |
| o thickest x stem | 1.33 | 1.29 | 1.25 | 1.18 | 1.10 | 1.12 |
| O thickest x stem | 1.41 | 1.37 | 1.35 | 1.30 | 1.09 | 1.12 |
| e thickest x stem | 1.11 | 1.03 | 0.96 | 0.79 | 0.97 | 0.93 |
| o thinnest (hairline) | 36 | 38 | 40 | 49 | 54 | 50 |
| hairline x stem | 0.57 | 0.51 | 0.46 | 0.36 | 0.52 | 0.59 |
| O thinnest | 39 | 42 | 45 | 59 | 66 | 51 |
| b/d/p/q bowl thinnest | 36 | 38 | 40 | 44 | 37 | 49 |
| H crossbar | 36 | 39 | 43 | 57 | 61 | 50 |
| e bar | 34 | 36 | 38 | 46 | 55 | 45 |
| e bar centre / x-height | 0.61 | 0.61 | 0.61 | 0.60 | 0.54 | 0.60 |
| slab thickness (l, n, i, H agree) | 49 | 53 | 57 | 73 | 58 | 45 |
| slab x stem | 0.77 | 0.70 | 0.65 | 0.54 | 0.57 | 0.53 |
| v thick diagonal | 63 | 74 | 84 | 127 | 99 | 83 |
| v thin diagonal | 37 | 39 | 41 | 48 | 62 | 51 |
| V thick diagonal | 69 | 80 | 92 | 139 | 101 | 86 |
| V thin diagonal | 39 | 41 | 44 | 53 | 66 | 54 |
| n branch at thinnest | 20 | 20 | 20 | 19 | 23 | 29 |
| branch x stem | 0.31 | 0.26 | 0.23 | 0.14 | 0.23 | 0.34 |
| contrast: stem / hairline | 1.75 | 1.97 | 2.17 | 2.78 | 1.91 | 1.68 |
| contrast: o thick / o thin | 2.33 | 2.55 | 2.72 | 3.27 | 2.10 | 1.89 |

### 3. Stress (thin-axis angle, 90 = vertical)

From the normal-thickness profile; centroid of the thin plateau top and bottom. Resolution about 1 degree; b d p q read up to 13 degrees off in Stringer because the bowl thins into the stem, not because the axis tilts.

| measure | Ky Light | Ky Regular | Ky Medium | Ky Heavy | Stringer Rg | Even Mono |
|---|---:|---:|---:|---:|---:|---:|
| o | 90.0 | 90.0 | 90.0 | 90.0 | 90.5 | 90.0 |
| O | 90.0 | 90.0 | 90.0 | 89.5 | 90.5 | 90.0 |
| e | 86.0 | 86.5 | 86.5 | 87.0 | 90.0 | 92.0 |
| b | 89.5 | 89.0 | 89.5 | 90.0 | 103.0 | 99.5 |
| d | 91.0 | 92.0 | 89.5 | 90.5 | 91.5 | 90.0 |
| p | 89.0 | 87.0 | 91.0 | 90.0 | 91.0 | 90.0 |
| q | 90.0 | 92.0 | 89.5 | 89.0 | 101.0 | 95.5 |

### 4. Proportions and counters

| measure | Ky Light | Ky Regular | Ky Medium | Ky Heavy | Stringer Rg | Even Mono |
|---|---:|---:|---:|---:|---:|---:|
| advance n | 641 | 645 | 648 | 662 | 663 | 600 |
| advance o / n | 0.89 | 0.90 | 0.90 | 0.92 | 0.86 | 1.00 |
| advance H | 807 | 814 | 820 | 846 | 900 | 600 |
| advance O / H | 0.94 | 0.94 | 0.94 | 0.94 | 0.85 | 1.00 |
| advance H / n | 1.26 | 1.26 | 1.27 | 1.28 | 1.36 | 1.00 |
| word space | 237 | 237 | 237 | 237 | 278 | 600 |
| advance 0 | 605 | 617 | 628 | 674 | 700 | 600 |
| n body (stem to stem, outer) / x-height | 0.76 | 0.78 | 0.80 | 0.87 | 0.85 | 0.81 |
| n counter x stem | 3.97 | 3.14 | 2.55 | 1.22 | 2.15 | 2.88 |
| o counter x stem | 4.95 | 3.96 | 3.24 | 1.64 | 2.62 | 3.53 |
| o ink width / x-height | 0.97 | 0.99 | 1.01 | 1.08 | 0.98 | 0.96 |
| H counter x stem | 5.86 | 4.72 | 3.90 | 2.07 | 3.25 | 2.82 |
| O ink width / cap | 0.94 | 0.96 | 0.97 | 1.02 | 0.93 | 0.76 |
| m ink width | 774 | 786 | 799 | 847 | 894 | 580 |
| w ink width | 760 | 772 | 785 | 833 | 859 | 590 |
| i ink width | 258 | 269 | 280 | 322 | 296 | 475 |
| M ink width | 810 | 817 | 825 | 855 | 960 | 580 |
| W ink width | 1013 | 1028 | 1045 | 1107 | 1079 | 580 |
| aperture c (degrees seen from counter) | 49 | 46 | 44 | 32 | 37 | 37 |
| aperture e (degrees) | 25 | 24 | 22 | 16 | 9 | 20 |

### 5. Serifs and terminals

Ball = largest inscribed disc in the terminal region. Bracket k: 0.55 would be a quarter circle; lower is a tighter, flatter fillet.

| measure | Ky Light | Ky Regular | Ky Medium | Ky Heavy | Stringer Rg | Even Mono |
|---|---:|---:|---:|---:|---:|---:|
| l foot: length each side x stem | 1.52 | 1.28 | 1.09 | 0.70 | 0.95 | 2.29 |
| n foot: outer side x stem | 1.52 | 1.28 | 1.09 | 0.70 | 0.90 | 0.94 |
| n foot: inner side x stem | 1.23 | 1.00 | 0.83 | 0.46 | 0.75 | 1.12 |
| H foot: outer side x stem | 1.64 | 1.37 | 1.18 | 0.76 | 1.34 | 0.82 |
| I foot: each side x stem | 1.64 | 1.37 | 1.18 | 0.76 | 1.38 | 2.12 |
| n head serif (flag) x stem | 1.52 | 1.28 | 1.09 | 0.70 | 0.90 | 0.94 |
| thickness at tip | 49 | 53 | 57 | 73 | 58 | 45 |
| thickness 1 unit from tip (square cut if equal) | 49 | 53 | 57 | 73 | 58 | 45 |
| thickness at mid length | 49 | 53 | 57 | 73 | 60 | 45 |
| bracket reach along serif | 26 | 26 | 26 | 27 | 51 | 34 |
| bracket reach up stem | 34 | 34 | 34 | 33 | 26 | 38 |
| bracket squareness k | 0.31 | 0.28 | 0.32 | 0.30 | 0.58 | 0.28 |
| cup depth | 0 | 0 | 0 | 0 | 0 | 0 |
| ball diameter a x stem | 1.68 | 1.47 | 1.32 | 1.00 | 1.13 | 1.32 |
| ball diameter c x stem | 1.75 | 1.56 | 1.41 | 1.10 | 1.16 | 1.32 |
| ball diameter r x stem | 1.65 | 1.45 | 1.31 | 1.01 | 1.16 | 1.32 |
| ball diameter f x stem | 1.62 | 1.42 | 1.28 | 0.97 | 1.09 | 1.36 |
| ball diameter j x stem | 1.58 | 1.38 | 1.23 | 0.92 | 1.12 | 1.36 |
| ball diameter y x stem | 1.59 | 1.39 | 1.25 | 0.94 | 1.19 | 1.37 |
| ball diameter 6 x stem | 1.68 | 1.50 | 1.37 | 1.08 | 1.27 | 1.43 |
| ball diameter 9 x stem | 1.68 | 1.50 | 1.37 | 1.08 | 1.27 | 1.43 |
| c neck before the ball | 35 | 37 | 39 | 47 | 53 | 50 |

### 6. Joins

| measure | Ky Light | Ky Regular | Ky Medium | Ky Heavy | Stringer Rg | Even Mono |
|---|---:|---:|---:|---:|---:|---:|
| n arch leaves stem at (share of x-height) | 0.631 | 0.639 | 0.644 | 0.669 | 0.633 | 0.623 |
| branch thinnest | 20 | 20 | 20 | 19 | 23 | 29 |
| its position (share of counter from stem) | 0.02 | 0.01 | 0.02 | 0.02 | 0.07 | 0.02 |

### 7. Curve character (handle share k; circle = 0.552)

Raster method: where each quadrant crosses its diagonal, converted to the equivalent Bezier handle share. Second method (Kyoto only, read from the outline): o outer 0.540-0.544, inner 0.605-0.613; O outer 0.521/0.547, inner 0.604-0.615. They agree within 0.005.

| measure | Ky Light | Ky Regular | Ky Medium | Ky Heavy | Stringer Rg | Even Mono |
|---|---:|---:|---:|---:|---:|---:|
| o out mean of 4 quadrants | 0.542 | 0.543 | 0.543 | 0.540 | 0.595 | 0.583 |
| o in mean of 4 quadrants | 0.609 | 0.609 | 0.614 | 0.621 | 0.689 | 0.624 |
| O out mean of 4 quadrants | 0.536 | 0.534 | 0.534 | 0.528 | 0.611 | 0.604 |
| O in mean of 4 quadrants | 0.606 | 0.610 | 0.611 | 0.623 | 0.653 | 0.619 |
| zero out mean of 4 quadrants | 0.540 | 0.539 | 0.538 | 0.535 | 0.624 | 0.604 |
| zero in mean of 4 quadrants | 0.650 | 0.645 | 0.648 | 0.634 | 0.679 | 0.619 |
| o outer spread across quadrants | 0.002 | 0.000 | 0.001 | 0.004 | 0.017 | 0.000 |
| o inner spread | 0.002 | 0.001 | 0.003 | 0.001 | 0.006 | 0.004 |

### 8. Spacing

Row 3 packs left and right as LLRR (e.g. 3230 = 32 and 30).

| measure | Ky Light | Ky Regular | Ky Medium | Ky Heavy | Stringer Rg | Even Mono |
|---|---:|---:|---:|---:|---:|---:|
| n: left edge to stem x stem | 2.05 | 1.70 | 1.43 | 0.87 | 1.25 | 1.12 |
| n: right stem to edge x stem | 2.00 | 1.64 | 1.39 | 0.81 | 1.10 | 1.06 |
| n: bearing at serif tips (l / r) | 3431 | 3230 | 3028 | 2322 | 3620 | 1515 |
| o bearing | 43 | 42 | 40 | 35 | 40 | 55 |
| o bearing / n stem bearing | 0.33 | 0.33 | 0.32 | 0.30 | 0.31 | 0.58 |
| H: edge to stem x stem | 2.33 | 1.93 | 1.65 | 1.01 | 1.75 | 1.06 |
| O bearing | 49 | 48 | 46 | 40 | 56 | 35 |
| n counter / white between two n stems | 0.98 | 0.94 | 0.90 | 0.73 | 0.91 | 1.32 |
