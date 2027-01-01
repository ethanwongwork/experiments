// The letters: Departure Mono's pixels as circles, every size and place fixed by rule.
//   pixel  each font pixel is a circle of R = half the grid pitch, so neighbours touch
//   gap    the space between four pixels (three on, or a diagonal pair) takes the circle that
//          touches them all, r = (√2 − 1)R
//   edge   where two pixels touch along the outside of a stroke, the circle that touches both and
//          the stroke's own edge line, r = R/4 (from R² + (R − r)² = (R + r)²)
import { DEP } from './departure.js';

const GAP_R = (Math.SQRT2 - 1) / 2, EDGE_R = 1 / 8, EDGE_AT = 3 / 8; // in grid pitches

export function wrap(text, cols) {
  const lines = [];
  let cur = '';
  for (const w of text.split(/\s+/)) {
    const t = cur ? `${cur} ${w}` : w;
    if (t.length <= cols || !cur) cur = t;
    else { lines.push(cur); cur = w; }
  }
  return [...lines, cur];
}

// The glyph box, trimmed to the ink of the characters in use, so margins and gaps are measured
// from ink and not from the font's empty rows.
function inkBox(lines) {
  let c0 = DEP.cols, c1 = -1, r0 = DEP.rows, r1 = -1;
  for (const ch of lines.join('')) DEP.glyphs[ch]?.forEach((row, r) => [...row].forEach((v, c) => {
    if (v !== '#') return;
    c0 = Math.min(c0, c); c1 = Math.max(c1, c); r0 = Math.min(r0, r); r1 = Math.max(r1, r);
  }));
  return { c0, r0, cols: c1 - c0 + 1, rows: r1 - r0 + 1 };
}

// Lines on the grid, as large as they fit in w × h: margins and gaps are at least one font pixel;
// room left over goes into the gaps, each letter landing on a whole grid step. `tight` (and copy,
// whose lines differ in length) only widens its letter spacing by whole steps.
function layout(lines, px, w, h, tight) {
  const box = inkBox(lines), nx = box.cols * px, ny = box.rows * px, g = px;
  const cols = Math.max(...lines.map((l) => l.length)), rows = lines.length;
  const d = Math.min(w / (cols * (nx + g) + g), h / (rows * (ny + g) + g)), aw = w / d, ah = h / d;
  const even = !tight && lines.every((l) => l.length === cols);
  const slackX = cols > 1 ? (aw - 2 * g - cols * nx) / (cols - 1) : g;
  const gx = Math.max(g, even ? slackX : Math.floor(slackX));
  const gy = rows > 1 ? Math.max(g, (ah - 2 * g - rows * ny) / (rows - 1)) : g;
  return { box, nx, ny, d, gx, gy, mL: (aw - cols * nx - (cols - 1) * gx + 1) / 2, mT: (ah - rows * ny - (rows - 1) * gy + 1) / 2 };
}

/** The grid pitch `lines` would be set at in w × h: how large they come out. */
export const pitch = (lines, px, w, h) => layout(lines, px, w, h).d;

/**
 * `lines` as circles in a box w × h whose top is at y0. `px` is grid steps per font pixel (2 makes
 * each pixel 2 × 2 circles). Returns the pitch d, the grid's origin and the circles, in frame px:
 * { x, y, r, kind: 'pixel' | 'gap' | 'edge' }.
 */
export function setLines(lines, { px = 1, w, h, y0 = 0, tight = false }) {
  const L = layout(lines, px, w, h, tight), { box, d } = L, on = new Set();
  const key = (i, j) => i * 10007 + j;
  lines.forEach((line, r) => [...line].forEach((ch, c) => {
    const rows = DEP.glyphs[ch];
    if (!rows) return;
    const I = Math.round(c * (L.nx + L.gx)), J = Math.round(r * (L.ny + L.gy));
    for (let j = 0; j < L.ny; j++) for (let i = 0; i < L.nx; i++) {
      if (rows[box.r0 + Math.floor(j / px)][box.c0 + Math.floor(i / px)] === '#') on.add(key(I + i, J + j));
    }
  }));
  const x0 = L.mL * d, top = y0 + L.mT * d, circles = [];
  const get = (i, j) => on.has(key(i, j));
  const add = (i, j, r, kind) => circles.push({ x: x0 + i * d, y: top + j * d, r: r * d, kind });
  const I1 = Math.ceil(w / d) + 2, J1 = Math.ceil(h / d) + 2;
  for (let j = -1; j <= J1; j++) for (let i = -1; i <= I1; i++) {
    const a = get(i, j), b = get(i + 1, j), c = get(i, j + 1), e = get(i + 1, j + 1), n = a + b + c + e;
    if (a) add(i, j, 0.5, 'pixel');
    if (n >= 3 || (n === 2 && a === e)) add(i + 0.5, j + 0.5, GAP_R, 'gap');
    if (a && b) for (const s of [-1, 1]) if (!get(i, j + s) && !get(i + 1, j + s)) add(i + 0.5, j + s * EDGE_AT, EDGE_R, 'edge');
    if (a && c) for (const s of [-1, 1]) if (!get(i + s, j) && !get(i + s, j + 1)) add(i + s * EDGE_AT, j + 0.5, EDGE_R, 'edge');
  }
  return { d, x0, y0: top, circles };
}
