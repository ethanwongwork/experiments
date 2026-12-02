// 1 Glyph Flow. The poster sits in the viewer beside its panel. Most choices are locked
// (riso inks, PP Kyoto); what's open is which view of the piece you look at and how it
// moves. The hero is the reel: one long loop that travels through the variations (script,
// language, type size, turbulence), each change easing in shape by shape. The other views
// hold one variation each.
import { createNoise2D } from 'simplex-noise';
import { shell } from '../../src/shell.js';
import { random } from '../../src/glyphs.js';
import { fonts, getFont } from './fonts.js';
import { flow, GROUNDS } from './flow.js';
import registry from '../../experiments.json';
import { exportable } from '../../src/export.js';
import { W as FW, H as FH, reelCanvas, guidesOn, drawGuides } from '../../src/frame.js';

const entry = registry.find((e) => e.slug === 'glyph-flow');
const { gui, thumb, panel, reduced } = shell('glyph-flow', { viewer: true });
const q = new URLSearchParams(location.search);
const fontName = Object.keys(fonts).find((n) => /PP Kyoto/.test(n)) ?? Object.keys(fonts)[0];

// The locked design. Views change only what they name.
const base = { ...flow.params, cells: 12, bands: 12, palette: 'riso', copy: 'moxon', characters: 'kana', boil: 'on', fps: 8, hold: 2 };
// The journey's stops, in order; the loop runs from the last back to the first. `ja` is how
// much of the copy is Japanese (each word decides by its own roll), `turbulence` 0 to 3.
const STOPS = [
  { characters: 'kana', size: 0.019, ja: 0, turbulence: 1 },
  { characters: 'hiragana', size: 0.0125, ja: 0, turbulence: 0.5 },
  { characters: 'latin', size: 0.016, ja: 0, turbulence: 1.5 },
  { characters: 'katakana', size: 0.03, ja: 1, turbulence: 2 },
  { characters: 'all', size: 0.022, ja: 0.5, turbulence: 2.5 },
];
const STEP = base.loop; // frames per stop: 8 s, one turn of the drift, so the loop closes
const ease = (x) => x * x * x * (x * (x * 6 - 15) + 10);
/** The journey's state at frame n: `move` frames of each stop ease to the next, the rest hold. */
function journeyAt(n, { step = STEP, move = 40, cut = false } = {}) {
  const N = STOPS.length;
  const f = (((Math.round(n) % (N * step)) + N * step) % (N * step));
  const k = Math.floor(f / step);
  const A = STOPS[k];
  const B = STOPS[(k + 1) % N];
  const u = cut ? 0 : ease(Math.max(0, Math.min(1, (f - k * step - (step - move)) / move)));
  const mix = (a, b) => a + (b - a) * u;
  return {
    size: mix(A.size, B.size),
    turbulence: mix(A.turbulence, B.turbulence),
    journey: { set: [A.characters, B.characters], mix: u, ja: mix(A.ja, B.ja) },
  };
}
const VIEWS = [
  { id: 'hero', label: 'Reel', seed: 202, journey: {}, note: 'The reel: one 40 second loop through the variations. Each 8 seconds the script, the type size, the share of Japanese copy and the turbulence ease to the next, shape by shape along the sweep.' },
  { id: 'sheet', label: 'Sheet', seed: 202, note: 'The original sheet: hiragana and katakana patterns around Moxon’s copy, the map drifting home in eight seconds.' },
  { id: 'slow', label: 'Reel, slow', seed: 202, journey: { step: STEP * 2, move: 96 }, note: 'The same journey at half the pace: 80 seconds, each change taking 12 seconds.' },
  { id: 'cuts', label: 'Compilation', seed: 202, journey: { cut: true }, note: 'The same five stops cut together, a hard cut every 8 seconds instead of easing.' },
  { id: 'fine', label: 'Fine', seed: 202, p: { size: 0.0125 }, note: 'The hero map set in smaller type: more rows, more texture.' },
  { id: 'large', label: 'Large', seed: 27, p: { size: 0.03 }, note: 'A new map in larger type: fewer, bolder sections.' },
  { id: 'katakana', label: 'Katakana', seed: 113, p: { characters: 'katakana' }, note: 'A new map, patterns in katakana only.' },
  { id: 'hiragana', label: 'Hiragana', seed: 64, p: { characters: 'hiragana' }, note: 'A new map, patterns in hiragana only.' },
  { id: 'latin', label: 'Latin', seed: 19, p: { characters: 'latin' }, note: 'A new map, patterns in Latin letters and their accents.' },
  { id: 'mixed', label: 'Mixed', seed: 311, p: { characters: 'all' }, note: 'A new map, patterns from the whole glyph set: kana, Latin, Greek, Cyrillic, figures and signs.' },
];
const OVERVIEW = { id: 'all', label: 'All views' };
const viewOf = (id) => VIEWS.find((v) => v.id === id) ?? VIEWS[0];

const state = {
  view: [...VIEWS, OVERVIEW].some((v) => v.id === q.get('view')) ? q.get('view') : 'hero',
  motion: 'drift', // locked
  background: ['white', 'black'].includes(q.get('background')) ? q.get('background') : 'white',
  turbulence: [0, 1, 2, 3].includes(Number(q.get('turbulence') ?? NaN)) ? Number(q.get('turbulence')) : base.turbulence,
  seed: q.has('seed') ? Number(q.get('seed')) : null, // G: try another map in the current view
};
const paramsOf = (v, t = 0) => ({ ...base, ...(v.p ?? {}), motion: state.motion, turbulence: state.turbulence, background: state.background, ...(v.journey ? journeyAt(t, v.journey) : {}) });
/** Frames in one loop of a view: the journey's whole length, else the drift's 8 s. */
const loopOf = (v) => (v.journey ? STOPS.length * (v.journey.step ?? STEP) : base.loop);
const seedOf = (v) => (state.seed && state.view === v.id ? state.seed : v.seed);

// Stage: one poster, or the overview grid.
const stage = document.getElementById('stage');
const canvas = document.createElement('canvas');
canvas.className = 'poster';
const grid = document.createElement('div');
grid.className = 'views';
stage.append(canvas, grid);

const noises = new Map();
const noiseFor = (seed) => {
  if (!noises.has(seed)) noises.set(seed, createNoise2D(random(seed * 7 + 1)));
  return noises.get(seed);
};

/**
 * Draws a view at frame t into a 2D context already scaled to the reel's logical frame,
 * 1080 x 1920, so every size sets the same lines. `focus` is the crop centre as fractions
 * of the frame's width and height.
 */
function drawView(x, v, gf, t, guides = false) {
  const p = paramsOf(v, t);
  const seed = seedOf(v);
  x.fillStyle = GROUNDS[p.background] ?? GROUNDS.white;
  x.fillRect(0, 0, FW, FH);
  x.save();
  const z = v.zoom ?? 1;
  if (z !== 1) {
    const [fx, fy] = v.focus ?? [0.5, 0.5];
    // Keep the crop inside the sheet.
    const half = 0.5 / z;
    const cx = Math.min(1 - half, Math.max(half, fx));
    const cy = Math.min(1 - half, Math.max(half, fy));
    x.translate(FW / 2, FH / 2);
    x.scale(z, z);
    x.translate(-cx * FW, -cy * FH);
  }
  const out = flow.draw({ ctx: x, W: FW, H: FH, gf, rng: random(seed), noise: noiseFor(seed), p, t }) ?? {};
  x.restore();
  if (guides) drawGuides(x);
  return out;
}

/** Sizes a canvas to its box (9:16, from the CSS) and scales its context to 1080 x 1920. */
const fit = (c) => {
  const { width } = c.getBoundingClientRect();
  const dpr = Math.min(devicePixelRatio, 2);
  const w = Math.round(width * dpr);
  const h = Math.round((w * FH) / FW);
  if (c.width !== w || c.height !== h) [c.width, c.height] = [w, h];
  const x = c.getContext('2d');
  x.setTransform(w / FW, 0, 0, w / FW, 0, 0);
  return [x, width];
};
const guides = guidesOn();

let gf = null;
let frame = Number(q.get('t') ?? 0);
let playing = !thumb && !reduced && !q.has('paused');
let lastOut = {};

function paint() {
  if (!gf || state.view === 'all') return;
  const [x, W] = fit(canvas);
  if (W) lastOut = drawView(x, viewOf(state.view), gf, frame, guides);
  document.documentElement.dataset.frame = String(frame);
}

function paintGrid() {
  grid.innerHTML = '';
  for (const v of VIEWS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = `<canvas></canvas><span>${v.label}</span>`;
    b.addEventListener('click', () => setView(v.id));
    grid.append(b);
  }
  requestAnimationFrame(() => {
    for (const [i, b] of [...grid.children].entries()) {
      const [x, W] = fit(b.querySelector('canvas'));
      if (W) drawView(x, VIEWS[i], gf, 0);
    }
  });
}

let last = 0;
function loop(now) {
  requestAnimationFrame(loop);
  if (!playing || !gf || state.motion === 'still' || state.view === 'all') return;
  if (now - last < 1000 / base.fps - 2) return;
  last = now;
  frame++;
  paint();
}
requestAnimationFrame(loop);
const togglePlay = () => (playing = !playing);
addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !e.target.closest?.('input, textarea, select, button')) {
    e.preventDefault();
    togglePlay();
  }
});
// For recording: draw a given frame.
window.__frame = (n) => {
  playing = false;
  frame = n;
  paint();
};

async function render() {
  gf = await getFont(fontName);
  const overview = state.view === 'all';
  canvas.hidden = overview;
  grid.hidden = !overview;
  if (overview) paintGrid();
  else paint();
  shared.refresh();
  const v = viewOf(state.view);
  panel.details(
    overview
      ? [['Views', `${VIEWS.length}, made to post together as a set`]]
      : [
          ['View', v.note],
          ['Glyphs', `${lastOut.glyphs?.toLocaleString() ?? '—'} set, from the ${gf.glyphs.length} in PP Kyoto`],
          ['Shapes', `${lastOut.shapes ?? '—'} in the map, seed ${seedOf(v)}`],
        ],
  );
  const url = new URL(location.href);
  url.search = '';
  if (state.view !== 'hero') url.searchParams.set('view', state.view);
  if (state.background !== 'white') url.searchParams.set('background', state.background);
  if (state.turbulence !== base.turbulence) url.searchParams.set('turbulence', state.turbulence);
  if (state.seed) url.searchParams.set('seed', state.seed);
  history.replaceState(null, '', url);
  document.documentElement.dataset.rendered = String(Date.now());
}

function setView(id) {
  state.view = id;
  state.seed = null;
  panel.set('view', id);
  render();
}

// ── Export ──
const EXPORT = 2160; // Instagram shows 1080 x 1920; twice that (2160 x 3840) stays sharp
const download = (blob, name) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
};
const still = async (v, t) => {
  const c = reelCanvas(EXPORT);
  const x = c.getContext('2d');
  x.setTransform(EXPORT / FW, 0, 0, EXPORT / FW, 0, 0);
  drawView(x, v, gf, t);
  return new Promise((r) => c.toBlob(r, 'image/png'));
};
const fileName = (v, i, ext) => `glyph-flow-${String(i + 1).padStart(2, '0')}-${v.id}.${ext}`;

async function exportSet() {
  for (const [i, v] of VIEWS.entries()) {
    download(await still(v, 0), fileName(v, i, 'png'));
    await new Promise((r) => setTimeout(r, 350));
  }
}

/** Records the current view at 1080 x 1920, one loop of the motion, at the frame rate. */
async function exportVideo() {
  const v = viewOf(state.view === 'all' ? 'hero' : state.view);
  const c = reelCanvas(FW);
  const x = c.getContext('2d');
  const types = ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
  const mimeType = types.find((t) => MediaRecorder.isTypeSupported(t));
  const stream = c.captureStream(0);
  const track = stream.getVideoTracks()[0];
  const rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 12_000_000 });
  const chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise((r) => (rec.onstop = r));
  const frames = loopOf(v); // one whole loop
  rec.start();
  const start = performance.now();
  for (let n = 0; n < frames; n++) {
    drawView(x, v, gf, n);
    track.requestFrame();
    const due = start + ((n + 1) * 1000) / base.fps;
    await new Promise((r) => setTimeout(r, Math.max(0, due - performance.now())));
  }
  rec.stop();
  await done;
  download(new Blob(chunks, { type: mimeType }), fileName(v, VIEWS.indexOf(v), mimeType.includes('mp4') ? 'mp4' : 'webm'));
}

// The caption covers the project, not one view.
const caption = () =>
  [
    'Hiragana, katakana and Latin glyphs, set as one block of type.',
    '',
    'A noise field is cut into organic shapes, and as each line is set the shape under it picks a repeated glyph, a letter’s accents or the copy, so sections meet at a single word space. In stop motion the map drifts while the glyphs boil, and over forty seconds the sheet travels through its variations: hiragana, Latin, katakana and every script at once, the type smaller and larger, the copy turning from English to Japanese word by word, the turbulence rising and settling, each change easing in shape by shape.',
    '',
    'Type: PP Kyoto by @pangrampangram',
    'Copy: Joseph Moxon, Mechanick Exercises on the Whole Art of Printing (1683), and original copy in hiragana and katakana',
    'Made with: fontkit, Canvas 2D',
  ].join('\n');

const shared = panel.share({
  caption,
  note: `${EXPORT} × ${(EXPORT * FH) / FW} png`,
  exportImage: async () => {
    const v = viewOf(state.view === 'all' ? 'hero' : state.view);
    return { blob: await still(v, frame), name: fileName(v, VIEWS.indexOf(v), 'png') };
  },
  extra: [
    { label: `Export the set, ${VIEWS.length} png`, run: exportSet },
    { label: 'Export video, 1080 × 1920', run: exportVideo },
  ],
});

// ── Controls: the view, and how it moves ──
panel.controls(
  [
    { key: 'view', label: 'View', value: state.view, options: [...VIEWS, OVERVIEW].map((v) => ({ value: v.id, label: v.label })) },
    { key: 'turbulence', label: 'Turbulence', value: state.turbulence, options: ['None', 'Low', 'Medium', 'High'].map((label, value) => ({ value, label })) },
    { label: 'Play or pause (space)', action: togglePlay },
  ],
  (key, value) => {
    if (key === 'view') setView(value);
    else {
      state[key] = value;
      frame = 0;
      render();
    }
  },
);

// For scripts/export-set.mjs: the view in the URL at t seconds, drawn in the 1080 x 1920
// logical frame and scaled, so every size sets the same lines. One loop is `loop` frames at 8 a second.
getFont(fontName).then((font) => {
  gf = font;
  exportable({
    get loop() {
      return state.motion === 'still' ? 0 : loopOf(viewOf(state.view === 'all' ? 'hero' : state.view)) / base.fps;
    },
    fps: base.fps,
    render(t, size) {
      const c = reelCanvas(size);
      const x = c.getContext('2d');
      x.setTransform(size / FW, 0, 0, size / FW, 0, 0);
      drawView(x, viewOf(state.view === 'all' ? 'hero' : state.view), gf, Math.round(t * base.fps));
      return c;
    },
  });
});

// G: try another map in the current view.
gui.add({ shuffle: () => ((state.seed = Math.floor(Math.random() * 999) + 1), render()) }, 'shuffle').name('Another map (this view)');

let timer;
new ResizeObserver(() => {
  clearTimeout(timer);
  timer = setTimeout(render, 120);
}).observe(stage);
