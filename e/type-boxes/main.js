// Type boxes (draft). The closing line of Su Shi's 水調歌頭 (1076), 但願人長久，千里共嬋娟, set
// in Han characters and in an English gloss in capitals, letter by letter, as one block of boxes.
//
// Every box is exactly the ink box of its letter (no pad, no border) and the letter is stretched
// to fill it. Boxes touch: the letters of a row sit edge to edge, and the rows stack with no
// space between them, so the block reads as one shape with stepped edges. A row is justified some
// of the way to the widest row, so short words are extended and long ones condensed; now and then
// a letter shrinks inside its row, sitting on the row's top or bottom. One gradient runs across
// the whole block, through the letters (or the boxes), and turns once a loop.
//
// Motion: a 16 s loop. Every row's height, every letter's stretch and shrink, and every row's
// justification and offset move, either as slow waves (flow) or in quick steps every 2 s (snap).
import DATA from './glyphs.json';
import { TOKENS, SOURCE } from './copy.js';
import { shell } from '../../src/shell.js';
import { exportable } from '../../src/export.js';
import { W, H, STAGE, reelCanvas, fitReel, guidesOn, drawGuides } from '../../src/frame.js';

const { thumb, panel, reduced } = shell('type-boxes', { viewer: true });
const q = new URLSearchParams(location.search);

// ── Inks ──
// Gradients run across the block; each is a list of stops. Flat sets a box color and an ink.
const PALETTES = {
  spectrum: ['#3b2bff', '#ff2fa0', '#ff7a00', '#ffd400'],
  acid: ['#00b3ff', '#00e08a', '#c6ff00'],
  sunset: ['#ff2d55', '#ff8a00', '#ffd400'],
  violet: ['#7b4dff', '#ff5fa2', '#ffb199'],
  ocean: ['#1d3cff', '#14b3a6', '#b6f000'],
};
const FLAT = { spectrum: ['#ff1fc8', '#22e000'], acid: ['#0033ff', '#c9e000'], sunset: ['#ff7a00', '#ff1fc8'], violet: ['#a64dff', '#d8d8d8'], ocean: ['#1d3cff', '#c9e000'] };

// ── Choices, all readable from the URL ──
const OPTIONS = {
  arrange: ['pairs', 'stack', 'en', 'zh'],
  fill: ['ink', 'box', 'flat'],
  palette: Object.keys(PALETTES),
  stretch: ['calm', 'wild'],
  pace: ['flow', 'snap'],
  latin: Object.keys(DATA.latin),
  han: Object.keys(DATA.han),
  seed: ['1', '2', '3', '4'],
  ground: ['white', 'black'],
};
const DEFAULTS = { arrange: 'pairs', fill: 'ink', palette: 'spectrum', stretch: 'calm', pace: 'flow', latin: 'martian', han: DATA.han.gothic ? 'gothic' : 'mincho', seed: '1', ground: 'white' };
const state = Object.fromEntries(Object.entries(DEFAULTS).map(([k, d]) => [k, OPTIONS[k].includes(q.get(k)) ? q.get(k) : d]));
function remember() {
  const url = new URL(location.href);
  for (const k of Object.keys(DEFAULTS)) url.searchParams.delete(k);
  for (const [k, d] of Object.entries(DEFAULTS)) if (state[k] !== d) url.searchParams.set(k, state[k]);
  history.replaceState(null, '', url);
}

// ── Outlines ──
// Every outline is normalised to its own ink box (0..1, y down), with that box's size in em.
const paths = new Map();
const pathOf = (g) => {
  let p = paths.get(g.d);
  if (!p) paths.set(g.d, (p = new Path2D(g.d.replace(/([MLQCZ])/g, ' $1 '))));
  return p;
};
/** The outline of a letter for a box of this aspect: the face's width closest to it. */
function glyphFor(item, aspect) {
  if (item.lang === 'zh') return DATA.han[state.han].chars[item.ch];
  const L = DATA.latin[state.latin].letters[item.ch];
  let best = L[0];
  for (const g of L) if (Math.abs(Math.log(g.w / g.h / aspect)) < Math.abs(Math.log(best.w / best.h / aspect))) best = g;
  return best;
}
/** The letter's own aspect (width over height), at the face's middle width. */
function aspectOf(item) {
  if (item.lang === 'zh') { const g = DATA.han[state.han].chars[item.ch]; return g.w / g.h; }
  const L = DATA.latin[state.latin].letters[item.ch];
  const g = L[Math.floor((L.length - 1) / 2)];
  return g.w / g.h;
}

// ── The rows ──
// pairs: one row a token, Han and English side by side (the side alternates); stack: a Han row
// then an English row for each token; en or zh: one language only.
function rowsOf() {
  const zh = (t) => [...t.zh].map((ch) => ({ lang: 'zh', ch }));
  const en = (t) => [...t.en.replace(/ /g, '')].map((ch) => ({ lang: 'en', ch }));
  const rows = [];
  TOKENS.forEach((t, r) => {
    if (state.arrange === 'pairs') rows.push(r % 2 ? [...en(t), ...zh(t)] : [...zh(t), ...en(t)]);
    else if (state.arrange === 'stack') rows.push(zh(t), en(t));
    else rows.push(state.arrange === 'en' ? en(t) : zh(t));
  });
  let id = 0;
  for (const row of rows) for (const it of row) it.id = id++;
  return rows;
}
let ROWS = rowsOf();

// ── Movement ──
const LOOP = 16, KEYS = 8, STEP = LOOP / KEYS, SNAP = 0.42;
const hash = (n) => { const s = Math.sin(n * 127.1 + Number(state.seed) * 311.7) * 43758.5453; return s - Math.floor(s); };
const easeOut = (x) => 1 - Math.pow(1 - x, 4);
/** A value in 0..1 for channel `id` at time t that loops over LOOP: a wave, or steps. */
function v(id, t) {
  if (state.pace === 'snap') {
    const k = Math.floor(t / STEP), local = t - k * STEP;
    const a = hash(id * 17.3 + ((k + KEYS - 1) % KEYS) * 5.1), b = hash(id * 17.3 + (k % KEYS) * 5.1);
    return a + (b - a) * easeOut(Math.min(1, local / SNAP));
  }
  const n = 1 + Math.floor(hash(id * 3.7) * 2);
  return 0.5 + 0.5 * Math.sin(2 * Math.PI * ((n * t) / LOOP + hash(id * 9.1)));
}

/** The block at time t, in its own units (row heights near 1): rects with their letters. */
function compose(t) {
  const wild = state.stretch === 'wild';
  const rows = ROWS.map((row, r) => {
    const h = 0.7 + (wild ? 1.1 : 0.7) * v(1000 + r, t);
    const items = row.map((it) => {
      // Stretch: a factor on the letter's own width, condensed to extended.
      const s = Math.exp(Math.log(wild ? 2.6 : 1.5) * (2 * v(it.id, t) - 1));
      // Shrink: most letters stay the row's height; some dip, on the row's top or bottom.
      const dips = hash(it.id * 5.3) < (wild ? 0.5 : 0.25);
      const f = dips ? 1 - (wild ? 0.6 : 0.4) * Math.pow(v(500 + it.id, t), 2) : 1;
      return { it, a: aspectOf(it), s, f, top: hash(it.id * 7.7) < 0.5 };
    });
    const w = items.reduce((sum, x) => sum + h * x.f * x.a * x.s, 0);
    return { h, items, w };
  });
  const widest = Math.max(...rows.map((r) => r.w));
  let y = 0;
  const boxes = [];
  rows.forEach((row, r) => {
    // Justify some of the way to the widest row (never under 0.55 of it, so neighbouring rows
    // always overlap), and slide the row along the space it leaves.
    const target = Math.max(0.55 * widest, row.w + (widest - row.w) * (0.45 + 0.55 * v(2000 + r, t)));
    const k = target / row.w;
    let x = (widest - target) * v(3000 + r, t);
    for (const b of row.items) {
      const bh = row.h * b.f, bw = bh * b.a * b.s * k;
      boxes.push({ it: b.it, x, y: b.top ? y : y + row.h - bh, w: bw, h: bh });
      x += bw;
    }
    y += row.h;
  });
  return { boxes, w: widest, h: y };
}

// ── Drawing ──
function gradient(ctx, r, stops, angle) {
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2, c = Math.cos(angle), s = Math.sin(angle);
  const half = (Math.abs(r.w * c) + Math.abs(r.h * s)) / 2;
  const g = ctx.createLinearGradient(cx - c * half, cy - s * half, cx + c * half, cy + s * half);
  stops.forEach((col, i) => g.addColorStop(i / (stops.length - 1), col));
  return g;
}

function render(ctx, size, t) {
  const px = size / W, hgt = Math.round((size * H) / W);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = state.ground === 'black' ? '#000000' : '#ffffff';
  ctx.fillRect(0, 0, size, hgt);

  // The block, fitted inside STAGE and centred on it, in device pixels; every edge on a whole
  // pixel so touching boxes share their edge exactly.
  const B = compose(t);
  const k = Math.min(STAGE.w / B.w, STAGE.h / B.h) * px;
  const ox = (STAGE.x + STAGE.w / 2) * px - (B.w * k) / 2, oy = (STAGE.y + STAGE.h / 2) * px - (B.h * k) / 2;
  const boxPath = new Path2D(), inkPath = new Path2D();
  for (const b of B.boxes) {
    const x0 = Math.round(ox + b.x * k), x1 = Math.round(ox + (b.x + b.w) * k);
    const y0 = Math.round(oy + b.y * k), y1 = Math.round(oy + (b.y + b.h) * k);
    if (x1 - x0 < 1 || y1 - y0 < 1) continue;
    boxPath.rect(x0, y0, x1 - x0, y1 - y0);
    inkPath.addPath(pathOf(glyphFor(b.it, (x1 - x0) / (y1 - y0))), new DOMMatrix([x1 - x0, 0, 0, y1 - y0, x0, y0]));
  }
  const area = { x: ox, y: oy, w: B.w * k, h: B.h * k };
  const grad = gradient(ctx, area, PALETTES[state.palette], (2 * Math.PI * t) / LOOP + 0.6);
  const [boxInk, letterInk] = state.fill === 'box' ? [grad, '#000000'] : state.fill === 'flat' ? FLAT[state.palette] : ['#000000', grad];
  ctx.fillStyle = boxInk;
  ctx.fill(boxPath);
  ctx.fillStyle = letterInk;
  ctx.fill(inkPath);
}

// ── The page ──
const stage = document.getElementById('stage');
const canvas = document.createElement('canvas');
canvas.className = 'poster';
stage.append(canvas);
const ctx = canvas.getContext('2d');
function fit() {
  const box = fitReel(stage.clientWidth, stage.clientHeight);
  if (!box.w) return false;
  canvas.style.width = `${box.w}px`;
  canvas.style.height = `${box.h}px`;
  const dev = Math.round(box.w * Math.min(devicePixelRatio || 1, 2));
  if (canvas.width !== dev) { canvas.width = dev; canvas.height = Math.round((dev * H) / W); }
  return true;
}
const guides = guidesOn();
let playing = !reduced && !thumb, clock = Number(q.get('t')) || 0, last = performance.now();
function draw() {
  if (!fit()) return;
  render(ctx, canvas.width, clock % LOOP);
  if (guides) { ctx.setTransform(canvas.width / W, 0, 0, canvas.width / W, 0, 0); drawGuides(ctx); }
}
function loop(now) {
  requestAnimationFrame(loop);
  if (playing) clock += Math.min(0.1, (now - last) / 1000);
  last = now;
  draw();
}

exportable({
  loop: LOOP,
  fps: 30,
  render(t, size) {
    const c = reelCanvas(size);
    render(c.getContext('2d'), size, t);
    return c;
  },
});
if (thumb) { draw(); document.documentElement.dataset.rendered = String(Date.now()); }
else requestAnimationFrame(loop);
new ResizeObserver(draw).observe(stage);
addEventListener('keydown', (e) => {
  if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
  if (e.key === ' ') { e.preventDefault(); playing = !playing; controls.set?.('motion', playing ? 'play' : 'pause'); }
});

const faceName = () => `${DATA.latin[state.latin].name}; ${DATA.han[state.han].name}`;
panel.details([['Typefaces', faceName()]]);
if (state.ground === 'black') panel.ground('#000000');
panel.share({
  caption: () => [
    '但願人長久，千里共嬋娟 — may we last long, and a thousand miles apart share the moon.',
    '',
    'Su Shi’s line from 1076, in Han characters and in English, letter by letter. Every box is the exact ink of its letter, the boxes touch, and each letter is stretched to fill the space its row gives it, so short words widen and long ones narrow as the block keeps re-setting itself.',
    '',
    `Type: ${DATA.latin[state.latin].name.replace(/ (ExtraBold|Black)$/, '')} and ${DATA.han[state.han].name.replace(/ (ExtraBold|Black)$/, '')}`,
    'Made with: fontkit, Canvas 2D',
  ].join('\n'),
});
const controls = panel.controls(
  [
    { key: 'arrange', label: 'Rows', value: state.arrange, options: [{ value: 'pairs', label: 'Both languages in a row' }, { value: 'stack', label: 'Han row, then English' }, { value: 'en', label: 'English only' }, { value: 'zh', label: 'Han only' }] },
    { key: 'fill', label: 'Fill', value: state.fill, options: [{ value: 'ink', label: 'Gradient letters' }, { value: 'box', label: 'Gradient boxes' }, { value: 'flat', label: 'Two flat colors' }] },
    { key: 'palette', label: 'Colors', value: state.palette, options: OPTIONS.palette },
    { key: 'stretch', label: 'Stretch', value: state.stretch, options: [{ value: 'calm', label: 'Calm' }, { value: 'wild', label: 'Wild' }] },
    { key: 'pace', label: 'Pace', value: state.pace, options: [{ value: 'flow', label: 'Flow' }, { value: 'snap', label: 'Snap every 2 s' }] },
    { key: 'latin', label: 'Latin', value: state.latin, options: Object.entries(DATA.latin).map(([value, F]) => ({ value, label: F.name })) },
    { key: 'han', label: 'Han', value: state.han, options: Object.entries(DATA.han).map(([value, F]) => ({ value, label: F.name })) },
    { key: 'seed', label: 'Seed', value: state.seed, options: OPTIONS.seed },
    { key: 'ground', label: 'Ground', value: state.ground, options: ['white', 'black'] },
    { key: 'motion', label: 'Motion', value: playing ? 'play' : 'pause', options: ['play', 'pause'] },
  ],
  (key, value) => {
    if (key === 'motion') { playing = value === 'play'; return; }
    state[key] = value;
    if (key === 'ground') panel.ground(value === 'black' ? '#000000' : '#ffffff');
    if (key === 'arrange') ROWS = rowsOf();
    panel.details([['Typefaces', faceName()]]);
    remember();
    draw();
  },
);
export { SOURCE };
