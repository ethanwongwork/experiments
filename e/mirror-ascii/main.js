// 10 Mirrored figures in rings. A grid of Xanh Mono figures and signs is folded into 4, 6 or 8
// mirrored sections. The contours are rings round the centre and each ring band is one glyph; the
// rings are bent by the angle inside a section and by time (they bloom into petals, shear into stars
// and ripple) while the whole field flows outward in eased surges. Drafted as an artifact in ten
// rounds (drafts/mirror-ascii); this is round 10, the owner's settings of 2026-12-23.
import { shell, fontsReady } from '../../src/shell.js';
import { exportable } from '../../src/export.js';
import { W, H, reelCanvas } from '../../src/frame.js';

const { thumb, panel, reduced } = shell('mirror-ascii', { viewer: true });

const FAMILY = '"Xanh Mono"';
// One loop: 16 s at 30 fps. The field moves outward by exactly one run of glyphs a loop, in PULSES
// surges, and every bend is periodic in the loop, so the end is the start.
const LOOP = 16, FPS = 30, PULSES = 8;
// Narrow bands (3.5 cells a glyph band); the first fifth of each band is left empty.
const BAND = 3.5, GAP = 0.2;

// ── Glyphs ──
// 'box' is the set the piece is made for: glyphs whose ink fills the same box as the figures (baseline
// to cap height, inside the advance), so one leading gives the same gap above, below and beside each.
const SETS = {
  box: '0‹%1«€2≤?3≈¤4≥°5»±6›÷7>≠8<•9⁄…',
  figures: '0123456789',
  chevrons: '0<1‹2«3≤4≈5≥6»7›8>9',
  marks: '0‹§1«¶2≤†3≈‡4≥¤5»µ6›¿7>¡8#ẞ9½&⅜',
};
const SET_LABELS = { box: '0 ‹ % € ≈', figures: '0–9', chevrons: '0 < 1 ‹ 2 «', marks: '0 ‹ § 1 « ¶' };

// Ink boxes, measured from the face itself in units of 1000 to the em: [left, right, bottom, top].
const measurer = document.createElement('canvas').getContext('2d');
const boxes = new Map();
function inkBox(c) {
  if (!boxes.has(c)) {
    measurer.font = `1000px ${FAMILY}`;
    measurer.textAlign = 'left';
    measurer.textBaseline = 'alphabetic';
    const m = measurer.measureText(c);
    boxes.set(c, [-m.actualBoundingBoxLeft, m.actualBoundingBoxRight, -m.actualBoundingBoxDescent, m.actualBoundingBoxAscent]);
  }
  return boxes.get(c);
}
// Leading from the ink (owner: tight, no overlap, gaps even on all sides): a line is the set's ink
// height plus the gap its full-width glyphs leave beside each other (the advance is 500), and the ink
// is centred in its cell.
function inkOf(chars) {
  let top = -1e9, bottom = 1e9;
  const widths = [];
  for (const c of chars) {
    const [l, r, b, t] = inkBox(c);
    top = Math.max(top, t);
    bottom = Math.min(bottom, b);
    if (r - l >= 330) widths.push(r - l);
  }
  widths.sort((a, b) => a - b);
  const gap = Math.min(140, Math.max(40, 500 - (widths[widths.length >> 1] ?? 410)));
  return { lead: (top - bottom + gap) / 1000, base: (top + bottom) / 2000, gap: gap / 1000, height: (top - bottom) / 1000 };
}

// ── Colour ──
// A range is two colours; the inks are eight shades stepped evenly between them in OKLab, and the
// shade steps every half band, so each row of glyphs takes the next one.
const RANGES = {
  'pink-purple': ['Pink to purple', '#ff8fc7', '#7a4bff'],
  'yellow-red': ['Yellow to red', '#ffe45c', '#ff3d2e'],
  'mint-blue': ['Mint to blue', '#8dffd0', '#2f6bff'],
  'peach-magenta': ['Peach to magenta', '#ffc39a', '#e02fd0'],
  'lime-teal': ['Lime to teal', '#d8ff5c', '#00b3a6'],
  'sky-violet': ['Sky to violet', '#8fdcff', '#9a4bff'],
};
const SHADES = 8;
const toLab = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), q = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * q, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * q, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * q];
};
const toHex = ([L, a, b]) => {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, q = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return '#' + [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * q, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * q, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * q]
    .map((v) => Math.round(255 * Math.min(1, Math.max(0, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055))).toString(16).padStart(2, '0')).join('');
};
const ramp = (from, to, n) => { const A = toLab(from), B = toLab(to); return Array.from({ length: n }, (_, i) => toHex(A.map((v, k) => v + ((B[k] - v) * i) / (n - 1)))); };
const inksOf = (id) => ramp(RANGES[id][1], RANGES[id][2], SHADES);
const GROUNDS = { black: '#000000', white: '#ffffff' };

// ── Geometry ──
const TAU = Math.PI * 2;
const mod = (a, n) => ((a % n) + n) % n;
const rng = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// A point (x right, y up, from the centre) folded into one section: [along the mirror line, across it].
function fold(x, y, S) {
  if (S === 4) return [Math.abs(x), Math.abs(y)];
  if (S === 8) { const a = Math.abs(x), b = Math.abs(y); return a >= b ? [a, b] : [b, a]; }
  const r = Math.hypot(x, y), sec = Math.PI / 3;
  let f = Math.atan2(Math.abs(x), y) % (2 * sec);
  if (f > sec) f = 2 * sec - f;
  return [r * Math.cos(f), r * Math.sin(f)];
}

// The grid for a set of choices: type to the edge (no margin; the ink stops half a glyph gap from the
// frame), an odd number of columns so one sits on the centre line, and the line nearest the ink's own
// leading. R is each cell's radius in bands; A is how far across its section it sits, 0 to 1.
function layout(p) {
  const chars = [...SETS[p.set]], ink = inkOf(chars);
  const cols0 = Math.round(W / (0.5 * p.size)), cols = cols0 % 2 ? cols0 : cols0 - 1;
  const fs = W / (0.5 * cols), cw = fs / 2, rows = Math.round(H / (fs * ink.lead)), lh = H / rows, lam = cw * BAND;
  const n = cols * rows, R = new Float32Array(n), A = new Float32Array(n);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = (c - (cols - 1) / 2) * cw, y = ((rows - 1) / 2 - r) * lh, [u, w] = fold(x, y, p.S);
    R[r * cols + c] = Math.hypot(x, y) / lam;
    A[r * cols + c] = (Math.atan2(w, u) * p.S) / TAU;
  }
  return { chars, fs, cw, lh, cols, rows, R, A, base: ink.base, gapX: ink.gap * fs, gapY: lh - ink.height * fs };
}

// The rings, bent. Every term is periodic in t (0 to 1 over the loop). The seed picks phases, how many
// petals a section holds, the ripple's wavelength and which hand the spiral starts on.
const bends = new Map();
function bent(p, L, i, t) {
  let k = bends.get(p.seed);
  if (!k) { const r = rng(p.seed * 7919 + 13); k = { ph: r() * TAU, ph2: r() * TAU, m: r() < 0.5 ? 1 : 2, w: 0.22 + r() * 0.2, dir: r() < 0.5 ? 1 : -1 }; bends.set(p.seed, k); }
  const R = L.R[i], a = L.A[i], s1 = Math.sin(TAU * t + k.ph), lobe = Math.cos(TAU * k.m * a);
  // bloom: petals on the mirror lines that open and close
  if (p.field === 'bloom') return R / (1 + (0.24 + 0.2 * s1) * lobe);
  // spiral: rings sheared along the angle, swinging from one hand to the other; mirrored, they fold
  // into stars and back into circles
  if (p.field === 'spiral') return R + 3.2 * s1 * a * k.dir;
  // ripple: a wave travelling outward that pushes the rings in and out, opposite on alternate petals
  if (p.field === 'ripple') return R + 0.9 * Math.sin(TAU * (R * k.w - 2 * t) + k.ph2) * lobe;
  // all: the three at once
  return R / (1 + (0.18 + 0.16 * s1) * lobe) + 2 * Math.sin(TAU * t + k.ph2) * a * k.dir + 0.6 * Math.sin(TAU * (R * k.w - 2 * t) + k.ph) * lobe;
}

// One frame at t (0 to 1 over the loop), on a context scaled to the 1080 x 1920 frame.
function render(g, p, L, t) {
  const inks = inksOf(p.range), N = L.chars.length, n = inks.length;
  // The run of glyphs is stretched or trimmed to a whole number of shade cycles, so glyph and shade
  // come round together and the loop closes.
  const M = Math.max(n, Math.round(N / n) * n);
  // Eased flow: PULSES surges a loop, each eased in and out (cubic), a fifth of the travel kept linear
  // so the field never quite stops.
  const eu = t * PULSES, ef = eu - Math.floor(eu), ee = ef < 0.5 ? 4 * ef * ef * ef : 1 - (-2 * ef + 2) ** 3 / 2;
  const te = (Math.floor(eu) + 0.8 * ee + 0.2 * ef) / PULSES;
  // Open rings: every `per` bands, the first `open` of them is left empty.
  const per = M / Math.max(1, Math.round(M / 6.5));
  g.fillStyle = GROUNDS[p.ground];
  g.fillRect(0, 0, W, H);
  g.font = `${L.fs}px ${FAMILY}`;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  const byInk = inks.map(() => []);
  for (let r = 0; r < L.rows; r++) for (let c = 0; c < L.cols; c++) {
    const i = r * L.cols + c, F = bent(p, L, i, t) - te * M, b = Math.floor(F);
    if (F - b < GAP || (p.open && mod(F, per) < p.open * per)) continue;
    byInk[mod(Math.floor(F * 2), n)].push(L.chars[mod(mod(b, M), N)], (c + 0.5) * L.cw, (r + 0.5) * L.lh + L.base * L.fs);
  }
  byInk.forEach((list, k) => {
    g.fillStyle = inks[k];
    for (let j = 0; j < list.length; j += 3) g.fillText(list[j], list[j + 1], list[j + 2]);
  });
}

// ── State ──
// The open choices, read from the URL (?S=6&field=spiral) and written back when they change.
const DEFAULTS = { S: 8, field: 'all', open: 0.3, size: 64, set: 'box', range: 'pink-purple', seed: 58, ground: 'black' };
const CHOICES = { S: [4, 6, 8], field: ['all', 'bloom', 'spiral', 'ripple'], open: [0, 0.3, 0.5], size: [28, 40, 48, 64], set: Object.keys(SETS), range: Object.keys(RANGES), seed: [7, 23, 41, 58], ground: Object.keys(GROUNDS) };
const query = new URLSearchParams(location.search);
const state = { ...DEFAULTS };
for (const [k, list] of Object.entries(CHOICES)) {
  const found = list.find((v) => String(v) === query.get(k));
  if (found !== undefined) state[k] = found;
}
function remember() {
  const url = new URL(location.href);
  for (const k of Object.keys(DEFAULTS)) state[k] === DEFAULTS[k] ? url.searchParams.delete(k) : url.searchParams.set(k, state[k]);
  history.replaceState(null, '', url);
}

// ── Page ──
const stage = document.getElementById('stage');
const canvas = document.createElement('canvas');
canvas.className = 'poster';
canvas.setAttribute('role', 'img');
canvas.setAttribute('aria-label', 'Rings of figures and signs in Xanh Mono, mirrored in sections round the centre and flowing outward');
stage.append(canvas);
const ctx = canvas.getContext('2d');
function size() {
  const w = canvas.clientWidth;
  if (!w) return false;
  const px = Math.round(w * Math.min(devicePixelRatio || 1, 2));
  if (canvas.width !== px) { canvas.width = px; canvas.height = Math.round((px * H) / W); }
  ctx.setTransform(px / W, 0, 0, px / W, 0, 0);
  return true;
}

await fontsReady(`100px ${FAMILY}`);
let L = layout(state);
// The frame on screen is one of the loop's 480, so what plays is what exports.
const phaseAt = (sec) => (Math.floor(mod(sec, LOOP) * FPS + 1e-6) / FPS) / LOOP;
let playing = !reduced && !thumb, clock = 0, last = performance.now(), shown = -1;
function draw(force) {
  const t = phaseAt(clock);
  if (!force && t === shown) return;
  if (!size()) return;
  shown = t;
  render(ctx, state, L, t);
}
function details() {
  panel.details([
    ['Grid', `${L.cols} × ${L.rows} cells, ${L.fs.toFixed(1)} px type on a ${L.lh.toFixed(1)} px line`],
    ['Gaps', `${L.gapX.toFixed(1)} px beside a full-size glyph, ${L.gapY.toFixed(1)} px above and below; no margin`],
  ]);
}
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (playing) clock = (clock + dt) % LOOP;
  draw(false);
}

panel.ground(GROUNDS[state.ground]);
document.body.style.background = GROUNDS[state.ground];
details();
draw(true);
exportable({
  loop: LOOP,
  fps: FPS,
  render(t, width) {
    const c = reelCanvas(width), g = c.getContext('2d');
    g.setTransform(width / W, 0, 0, width / W, 0, 0);
    render(g, state, L, phaseAt(t));
    return c;
  },
});
if (thumb) document.documentElement.dataset.rendered = String(Date.now());
else requestAnimationFrame(loop);
new ResizeObserver(() => draw(true)).observe(stage);

addEventListener('keydown', (e) => {
  if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
  if (e.key === ' ') { e.preventDefault(); playing = !playing; controls.set?.('play', playing ? 'play' : 'pause'); }
});

panel.share({
  caption: () => [
    'An experiment in making a kaleidoscope out of a typewriter grid. Rings of figures and signs are mirrored round the centre, then bent so they open into petals, twist into stars and ripple while the whole field pushes outward in slow surges. I played with how many ways the grid folds, how the rings bend, and running the colour as a gradient that steps with every row.',
    '',
    'Type: Xanh Mono by @yellowtypefoundry',
  ].join('\n'),
});

const opt = (value, label) => ({ value: String(value), label });
const controls = panel.controls(
  [
    { key: 'S', label: 'Sections', value: String(state.S), options: [4, 6, 8].map((v) => opt(v, String(v))) },
    { key: 'field', label: 'Pattern', value: state.field, options: [opt('all', 'All three'), opt('bloom', 'Bloom'), opt('spiral', 'Spiral'), opt('ripple', 'Ripple')] },
    { key: 'open', label: 'Open', value: String(state.open), options: [opt(0, 'None'), opt(0.3, 'Some'), opt(0.5, 'Lots')] },
    { key: 'size', label: 'Size', value: String(state.size), options: CHOICES.size.map((v) => opt(v, String(v))) },
    { key: 'set', label: 'Glyphs', value: state.set, options: Object.keys(SETS).map((v) => opt(v, SET_LABELS[v])) },
    { key: 'range', label: 'Colours', value: state.range, options: Object.entries(RANGES).map(([value, [label]]) => ({ value, label, swatch: inksOf(value) })) },
    { key: 'seed', label: 'Seed', value: String(state.seed), options: CHOICES.seed.map((v) => opt(v, String(v))) },
    { key: 'ground', label: 'Ground', value: state.ground, options: [opt('black', 'Black'), opt('white', 'White')] },
    { key: 'play', label: 'Play', value: playing ? 'play' : 'pause', options: ['play', 'pause'] },
  ],
  (key, value) => {
    if (key === 'play') { playing = value === 'play'; return; }
    state[key] = CHOICES[key].find((v) => String(v) === value);
    if (key === 'ground') { panel.ground(GROUNDS[state.ground]); document.body.style.background = GROUNDS[state.ground]; }
    if (key === 'S' || key === 'size' || key === 'set') { L = layout(state); details(); }
    remember();
    draw(true);
  },
);
