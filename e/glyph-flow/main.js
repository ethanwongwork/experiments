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
const base = { ...flow.params, cells: 12, bands: 12, palette: 'pastel', copy: 'moxon', characters: 'kana', boil: 'on', fps: 8, hold: 2 };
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
// The large sheet (camera: every script, size stepping, turbulence swinging) is the piece now;
// its views change only inks, ground, speed or motion.
const VIEWS = [
  { id: 'hero', label: 'Large sheet', seed: 202, camera: true, note: 'One large sheet that never sits still: the reel’s motion (the drifting map, the boil, the turbulence), every shape changing its characters at its own time, kana, Latin, capitals, accents and signs, and on every flash the type steps larger or smaller, from fine (11 px a line on a 1080 px frame) to large (70 px) and back four times a loop, while the turbulence opens and closes on its own slower beat. Bright pastel inks. 64 seconds.' },
  { id: 'zoom-out', label: 'Large sheet, from large', seed: 202, camera: true, start: 32, note: 'The large sheet starting on its largest type, so the reel opens close in and pulls out to the fine sheet, then swells and settles four times as before. The same 64 second loop, begun half a swell (32 steps) later.' },
  { id: 'black', label: 'On black', seed: 202, camera: true, background: 'black', note: 'The large sheet in the pastel inks on black.' },
  { id: 'neon', label: 'Neon', seed: 202, camera: true, background: 'black', palette: 'neon', note: 'The large sheet in neon inks on black.' },
  { id: 'fire', label: 'Warm', seed: 202, camera: true, palette: 'fire', note: 'The large sheet in the warm inks only: reds, oranges and yellows.' },
  { id: 'mono', label: 'One ink', seed: 202, camera: true, palette: 'mono', note: 'The large sheet in black alone, so only the type and its motion are left.' },
  { id: 'fast', label: 'Fast', seed: 202, camera: true, fps: 12, swells: 8, note: 'Twice the tempo: the glyphs flash six times a second and the type swells eight times a loop. 43 seconds.' },
  { id: 'slow', label: 'Slow', seed: 202, camera: true, fps: 6, swells: 2, note: 'Slower: three flashes a second, two long swells a loop. 85 seconds.' },
  { id: 'everything', label: 'Everything', seed: 202, camera: true, motion: 'everything', note: 'Every motion at once: the inks step along the sweep, glyphs cycle, rows march and sections thin out and come back, on top of the drift.' },
  { id: 'wave', label: 'Ink wave', seed: 202, camera: true, motion: 'colour wave', note: 'The inks travel along the sweep in a wave, shape by shape; the map holds still while the type swells.' },
  { id: 'march', label: 'March', seed: 202, camera: true, motion: 'march', note: 'Rows of each pattern march left and right in turn while the type swells; the map holds still.' },
];
// Set aside (2026-12-03): the reel and its single-variation views. Still reachable by ?view=.
const ARCHIVED = [
  { id: 'reel', label: 'Reel', seed: 202, palette: 'riso', journey: { step: STEP * 2, move: 96 }, note: 'The reel: one slow 80 second loop through the variations.' },
  { id: 'quick', label: 'Reel, quick', seed: 202, palette: 'riso', journey: {}, note: 'The same journey at twice the pace: 40 seconds, a change every 8.' },
  { id: 'sheet', label: 'Sheet', seed: 202, palette: 'riso', note: 'The original sheet: hiragana and katakana patterns around Moxon’s copy.' },
  { id: 'fine', label: 'Fine', seed: 202, palette: 'riso', p: { size: 0.0125 }, note: 'The map set in smaller type.' },
  { id: 'large', label: 'Large', seed: 27, palette: 'riso', p: { size: 0.03 }, note: 'A new map in larger type.' },
  { id: 'katakana', label: 'Katakana', seed: 113, palette: 'riso', p: { characters: 'katakana' }, note: 'Patterns in katakana only.' },
  { id: 'hiragana', label: 'Hiragana', seed: 64, palette: 'riso', p: { characters: 'hiragana' }, note: 'Patterns in hiragana only.' },
  { id: 'latin', label: 'Latin', seed: 19, palette: 'riso', p: { characters: 'latin' }, note: 'Patterns in Latin letters and their accents.' },
  { id: 'mixed', label: 'Mixed', seed: 311, palette: 'riso', p: { characters: 'all' }, note: 'Patterns from the whole glyph set.' },
];
const OVERVIEW = { id: 'all', label: 'All views' };
const viewOf = (id) => VIEWS.find((v) => v.id === id) ?? ARCHIVED.find((v) => v.id === id) ?? VIEWS[0];

const state = {
  view: [...VIEWS, ...ARCHIVED, OVERVIEW].some((v) => v.id === q.get('view')) ? q.get('view') : 'hero',
  motion: 'drift', // locked
  background: ['white', 'black'].includes(q.get('background')) ? q.get('background') : 'white',
  turbulence: [0, 1, 2, 3].includes(Number(q.get('turbulence') ?? NaN)) ? Number(q.get('turbulence')) : base.turbulence,
  seed: q.has('seed') ? Number(q.get('seed')) : null, // G: try another map in the current view
};
const paramsOf = (v, t = 0) => ({ ...base, ...(v.p ?? {}), ...(v.palette ? { palette: v.palette } : {}), motion: state.motion, turbulence: state.turbulence, background: state.background, ...(v.journey ? journeyAt(t, v.journey) : {}) });
/** Frames in one loop of a view: the journey's whole length, else the drift's 8 s. */
const loopOf = (v) => (v.camera ? MIX.ticks * base.hold : v.journey ? STOPS.length * (v.journey.step ?? STEP) : base.loop);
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

// ── Every-script views ──
// The reel's own motion (the map drifting, the boil, the turbulence, on the same 8 fps beat),
// but every shape holds its own character set and changes it at its own time: kana, Latin,
// capitals, accents and signs appear and give way all over the sheet. And on the same beat as
// the glyphs flash, every step, the type grows or shrinks a little: fine to large and back
// four times a loop, the whole sheet resetting at each new size.
const MIX = { ticks: 256, swells: 4, fine: 0.01, large: 0.065, turbulence: 3, spans: [8, 16, 32] };
const SETS = ['kana', 'latin', 'signs', 'hiragana', 'caps', 'katakana', 'accented', 'all'];
const faces = {};
const faceOf = (v) => (v.font && faces[v.font]) || gf;
async function loadFace(v) {
  if (!v.font || v.font in faces) return;
  faces[v.font] = await getFont(v.font).catch(() => null); // missing (a build): PP Kyoto
}
const fpsOf = (v) => v.fps ?? base.fps;
const hash2 = (a, b) => {
  let h = Math.imul(a ^ 0x9e3779b1, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 13), 0x27d4eb2d);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
function mixAt(v, t) {
  const hold = base.hold;
  const T = MIX.ticks;
  const tick = ((Math.floor(t / hold) % T) + T) % T;
  const sets = v.sets ?? SETS;
  // Size: one level per step, fine at t = 0.
  const u = 0.5 - 0.5 * Math.cos((2 * Math.PI * tick * (v.swells ?? MIX.swells)) / T);
  const size = MIX.fine * (MIX.large / MIX.fine) ** u;
  // Turbulence: calm to full (white space opening everywhere) and back, three times a loop.
  const turbulence = MIX.turbulence * (0.5 - 0.5 * Math.cos((2 * Math.PI * tick * 3) / T + 0.9));
  // Characters: each shape keeps a set for 2, 4 or 8 seconds, starting at its own step.
  const parts = (_x, _y, id) => {
    const span = MIX.spans[Math.floor(hash2(id, 1) * MIX.spans.length)];
    const off = Math.floor(hash2(id, 2) * span);
    const epoch = Math.floor((tick + off) / span) % (T / span);
    return sets[Math.floor(hash2(id, 3 + epoch) * sets.length)];
  };
  return { size, parts, turbulence, motion: v.motion ?? state.motion, background: v.background ?? state.background, journey: { set: [sets[0], sets[0]], mix: 0, ja: v.ja ?? 0.3 } };
}

/**
 * Draws a view at frame t into a 2D context already scaled to the reel's logical frame,
 * 1080 x 1920, so every size sets the same lines. `focus` is the crop centre as fractions
 * of the frame's width and height.
 */
function drawView(x, v, gf, t, guides = false) {
  // A view can start part-way through the loop (`start`, in steps); the loop itself is unchanged.
  if (v.start) t += v.start * base.hold;
  const p = { ...paramsOf(v, t), ...(v.camera ? mixAt(v, t) : {}) };
  if (v.camera) gf = faceOf(v);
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
  if (now - last < 1000 / fpsOf(viewOf(state.view)) - 2) return;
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
  await Promise.all((overview ? VIEWS : [viewOf(state.view)]).map(loadFace));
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
          ['Glyphs', `${lastOut.glyphs?.toLocaleString() ?? '—'} set, from the ${faceOf(v).glyphs.length.toLocaleString()} in ${faceOf(v) === gf ? 'PP Kyoto' : v.font}`],
          ...(lastOut.shapes ? [['Shapes', `${lastOut.shapes} in the map, seed ${seedOf(v)}`]] : []),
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
    const due = start + ((n + 1) * 1000) / fpsOf(v);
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
    'A noise field is cut into organic shapes, and as each line is set the shape under it picks a repeated glyph, a letter’s accents or the copy, so sections meet at a single word space. In stop motion the map drifts while the glyphs boil, and every shape changes its script at its own time: hiragana, katakana, Latin, capitals, accents and signs. On every flash the type steps a size larger or smaller, from fine to very large and back four times in 64 seconds, while the turbulence opens white space across the sheet and closes it again.',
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
Promise.all([getFont(fontName), loadFace(viewOf(state.view))]).then(([font]) => {
  gf = font;
  exportable({
    get loop() {
      const v = viewOf(state.view === 'all' ? 'hero' : state.view);
      return state.motion === 'still' ? 0 : loopOf(v) / fpsOf(v);
    },
    get fps() {
      return fpsOf(viewOf(state.view === 'all' ? 'hero' : state.view));
    },
    render(t, size) {
      const c = reelCanvas(size);
      const x = c.getContext('2d');
      x.setTransform(size / FW, 0, 0, size / FW, 0, 0);
      const v = viewOf(state.view === 'all' ? 'hero' : state.view);
      drawView(x, v, gf, Math.round(t * fpsOf(v)));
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
