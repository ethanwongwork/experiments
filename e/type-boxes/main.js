// Type boxes (draft). The closing line of Su Shi's 水調歌頭 (1076), 但願人長久，千里共嬋娟, set
// in Han characters and in an English gloss in capitals, letter by letter, as one block of boxes:
// a collage of words (the default, below under The collage) or stepped rows.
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
// One gradient per word (colors: word): each word takes the next pair, from the chosen palette's
// place in the list, so neighbouring words differ.
const WORDS_INK = [
  ['#3b2bff', '#ff2fa0'],
  ['#ff7a00', '#ffd400'],
  ['#00b3ff', '#c6ff00'],
  ['#ff2d55', '#ffb199'],
  ['#12a84a', '#ffd400'],
  ['#7b4dff', '#19b5ff'],
  ['#ff5f1f', '#ff1fc8'],
  ['#14b3a6', '#b6f000'],
];
const FLAT = { spectrum: ['#ff1fc8', '#22e000'], acid: ['#0033ff', '#c9e000'], sunset: ['#ff7a00', '#ff1fc8'], violet: ['#a64dff', '#d8d8d8'], ocean: ['#1d3cff', '#c9e000'] };

// ── Choices, all readable from the URL ──
const OPTIONS = {
  layout: ['collage', 'rows'],
  colors: ['word', 'block'],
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
const DEFAULTS = { layout: 'collage', colors: 'word', arrange: 'pairs', fill: 'box', palette: 'spectrum', stretch: 'calm', pace: 'flow', latin: 'martian', han: DATA.han.gothic ? 'gothic' : 'mincho', seed: '1', ground: 'white' };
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
      boxes.push({ it: b.it, word: r, x, y: b.top ? y : y + row.h - bh, w: bw, h: bh });
      x += bw;
    }
    y += row.h;
  });
  return { boxes, w: widest, h: y };
}


// ── The collage ──
// The words (each token's Han and English, in reading order) cut one rectangle into pieces with no
// space between them, guillotine fashion: the list is split in two, the rectangle split across
// in proportion, and so on down to one word a piece. Each word fills its piece letter by letter:
// across, stacked down, or turned to read upwards, whichever keeps its letters nearest their own
// shape. The pattern of cuts holds for the loop; every key moves each cut, so words grow and
// shrink, change shape and turn, and the pieces always tile the rectangle.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function wordsOf() {
  // Han and English are separate words even when a row holds both.
  const out = [];
  for (const row of ROWS) for (const it of row) {
    const last = out[out.length - 1];
    if (last && last.lang === it.lang && last.row === row) last.items.push(it);
    else out.push({ items: [it], lang: it.lang, row });
  }
  return out.map((w, i) => ({ ...w, n: w.items.length, i }));
}
let WORDS = wordsOf();
const meanAspect = (w) => w.items.reduce((s, it) => s + aspectOf(it), 0) / w.n;

// One pattern of cuts for the loop (which side each cut runs, which words fall each side), and
// per key a new position for every cut, so the pieces always tile the rectangle while they move.
let TREE = null, CUTS = [];
function tree() {
  const rand = rng(Number(state.seed) * 4099 + 17);
  const build = (a, b, w, h) => {
    if (b - a === 1) return { leaf: a };
    const m = a + 1 + Math.floor(rand() * (b - a - 1));
    const side = w / h > 1.2 ? true : w / h < 0.83 ? false : rand() < 0.5;
    const f = (m - a) / (b - a);
    return side ? { a, m, b, side, L: build(a, m, w * f, h), R: build(m, b, w * (1 - f), h) } : { a, m, b, side, L: build(a, m, w, h * f), R: build(m, b, w, h * (1 - f)) };
  };
  return build(0, WORDS.length, STAGE.w, STAGE.h);
}
function cut(k) {
  const rand = rng(Number(state.seed) * 1009 + k * 7919);
  const wild = state.stretch === 'wild';
  const weight = WORDS.map((w) => Math.pow(w.n, 0.8) * Math.exp((rand() * 2 - 1) * (wild ? 1.3 : 0.9)));
  const sum = (a, b) => weight.slice(a, b).reduce((x, y) => x + y, 0);
  const ratios = [];
  const walk = (node) => {
    if (node.leaf != null) return;
    ratios.push(Math.min(0.88, Math.max(0.12, sum(node.a, node.m) / sum(node.a, node.b))));
    walk(node.L), walk(node.R);
  };
  walk(TREE);
  const flip = WORDS.map(() => rand());
  const share = WORDS.map((w) => w.items.map((it) => aspectOf(it) * Math.exp(Math.log(wild ? 2.4 : 1.8) * (rand() * 2 - 1))));
  return { ratios, flip, share };
}
const recut = () => ((TREE = tree()), (CUTS = Array.from({ length: KEYS }, (_, k) => cut(k))));

/** The pieces for a list of cut positions. */
function pieces(ratios) {
  const rects = [];
  let n = 0;
  const lay = (node, r) => {
    if (node.leaf != null) return void (rects[node.leaf] = r);
    const f = ratios[n++];
    if (node.side) lay(node.L, { x: r.x, y: r.y, w: r.w * f, h: r.h }), lay(node.R, { x: r.x + r.w * f, y: r.y, w: r.w * (1 - f), h: r.h });
    else lay(node.L, { x: r.x, y: r.y, w: r.w, h: r.h * f }), lay(node.R, { x: r.x, y: r.y + r.h * f, w: r.w, h: r.h * (1 - f) });
  };
  lay(TREE, { x: 0, y: 0, w: STAGE.w, h: STAGE.h });
  return rects;
}
/** Across, stacked down, or turned to read upwards: whichever keeps the letters nearest their shape. */
function orient(w, r, flip) {
  const a = meanAspect(w), d = (x) => Math.abs(Math.log(x / a));
  if (d(r.w / w.n / r.h) <= d((r.w * w.n) / r.h)) return 'across';
  return w.lang === 'zh' || flip < 0.35 ? 'down' : 'up';
}

/** Letter boxes at time t: [{ it, x, y, w, h, up, word }] in STAGE units. */
function collage(t) {
  const k = Math.floor(t / STEP) % KEYS, local = t - Math.floor(t / STEP) * STEP;
  const u = state.pace === 'snap' ? easeOut(Math.min(1, local / SNAP)) : smooth(local / STEP);
  const A = CUTS[(k + KEYS - 1) % KEYS], B = CUTS[k], L = (p, q) => p + (q - p) * u;
  const rects = pieces(A.ratios.map((x, j) => L(x, B.ratios[j])));
  const out = [];
  WORDS.forEach((w, i) => {
    const r = rects[i];
    const o = orient(w, r, u < 0.5 ? A.flip[i] : B.flip[i]);
    const share = w.items.map((_, j) => L(A.share[i][j], B.share[i][j]));
    const sum = share.reduce((x, y) => x + y, 0);
    let at = 0;
    w.items.forEach((it, j) => {
      const f = share[j] / sum;
      if (o === 'across') out.push({ it, word: i, x: r.x + at * r.w, y: r.y, w: f * r.w, h: r.h });
      else if (o === 'down') out.push({ it, word: i, x: r.x, y: r.y + at * r.h, w: r.w, h: f * r.h });
      else out.push({ it, word: i, up: true, x: r.x, y: r.y + r.h - (at + f) * r.h, w: r.w, h: f * r.h });
      at += f;
    });
  });
  return out;
}
const smooth = (x) => x * x * x * (x * (x * 6 - 15) + 10);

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

  // The block in device pixels, every edge on a whole pixel so touching boxes share their edge.
  // Rows: fitted inside STAGE and centred on it. Collage: STAGE itself, cut into words.
  let boxes, area;
  if (state.layout === 'collage') {
    boxes = collage(t).map((b) => ({ ...b, x: STAGE.x + b.x, y: STAGE.y + b.y }));
    area = { x: STAGE.x * px, y: STAGE.y * px, w: STAGE.w * px, h: STAGE.h * px };
    boxes = boxes.map((b) => ({ ...b, x: b.x * px, y: b.y * px, w: b.w * px, h: b.h * px }));
  } else {
    const B = compose(t);
    const k = Math.min(STAGE.w / B.w, STAGE.h / B.h) * px;
    const ox = (STAGE.x + STAGE.w / 2) * px - (B.w * k) / 2, oy = (STAGE.y + STAGE.h / 2) * px - (B.h * k) / 2;
    boxes = B.boxes.map((b) => ({ ...b, word: b.word ?? 0, x: ox + b.x * k, y: oy + b.y * k, w: b.w * k, h: b.h * k }));
    area = { x: ox, y: oy, w: B.w * k, h: B.h * k };
  }
  // Paths per word, so each word can take its own gradient.
  const words = new Map();
  const wordBox = (n) => {
    let w = words.get(n);
    if (!w) words.set(n, (w = { box: new Path2D(), ink: new Path2D(), x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 }));
    return w;
  };
  for (const b of boxes) {
    const x0 = Math.round(b.x), x1 = Math.round(b.x + b.w), y0 = Math.round(b.y), y1 = Math.round(b.y + b.h);
    if (x1 - x0 < 1 || y1 - y0 < 1) continue;
    const w = wordBox(state.colors === 'word' ? b.word : 0);
    w.box.rect(x0, y0, x1 - x0, y1 - y0);
    w.x0 = Math.min(w.x0, x0), w.y0 = Math.min(w.y0, y0), w.x1 = Math.max(w.x1, x1), w.y1 = Math.max(w.y1, y1);
    const bw = x1 - x0, bh = y1 - y0;
    // Upright: the outline's unit box onto the letter box. Turned: read upwards, so the
    // outline's x runs up the box and its y runs across it.
    const m = b.up ? new DOMMatrix([0, -bh, bw, 0, x0, y1]) : new DOMMatrix([bw, 0, 0, bh, x0, y0]);
    w.ink.addPath(pathOf(glyphFor(b.it, b.up ? bh / bw : bw / bh)), m);
  }
  const base = OPTIONS.palette.indexOf(state.palette) * 3;
  for (const [n, w] of words) {
    const r = state.colors === 'word' ? { x: w.x0, y: w.y0, w: w.x1 - w.x0, h: w.y1 - w.y0 } : area;
    const stops = state.colors === 'word' ? WORDS_INK[(base + n) % WORDS_INK.length] : PALETTES[state.palette];
    const grad = gradient(ctx, r, stops, (2 * Math.PI * t) / LOOP + 0.6 + n * 0.8);
    const flat = state.colors === 'word' ? stops : FLAT[state.palette];
    const [boxInk, letterInk] = state.fill === 'box' ? [grad, '#000000'] : state.fill === 'flat' ? flat : ['#000000', grad];
    ctx.fillStyle = boxInk;
    ctx.fill(w.box);
    ctx.fillStyle = letterInk;
    ctx.fill(w.ink);
  }
}

recut();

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
    'Su Shi’s line from 1076, in Han characters and in English. Every word takes a piece of one rectangle, with no space between them, and each letter is stretched to fill its share: across, stacked or turned. The cuts keep moving, so the words swap sizes, shapes and directions.',
    '',
    `Type: ${DATA.latin[state.latin].name.replace(/ (ExtraBold|Black)$/, '')} and ${DATA.han[state.han].name.replace(/ (ExtraBold|Black)$/, '')}`,
    'Made with: fontkit, Canvas 2D',
  ].join('\n'),
});
const controls = panel.controls(
  [
    { key: 'layout', label: 'Layout', value: state.layout, options: [{ value: 'collage', label: 'Collage of words' }, { value: 'rows', label: 'Rows' }] },
    { key: 'colors', label: 'Gradient', value: state.colors, options: [{ value: 'word', label: 'One a word' }, { value: 'block', label: 'One across all' }] },
    { key: 'arrange', label: 'Words', value: state.arrange, options: [{ value: 'pairs', label: 'Both languages in a row' }, { value: 'stack', label: 'Han row, then English' }, { value: 'en', label: 'English only' }, { value: 'zh', label: 'Han only' }] },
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
    if (key === 'arrange') (ROWS = rowsOf()), (WORDS = wordsOf());
    if (['arrange', 'stretch', 'seed'].includes(key)) recut();
    panel.details([['Typefaces', faceName()]]);
    remember();
    draw();
  },
);
export { SOURCE };
