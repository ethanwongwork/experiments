// 3 Word Web. A long word spelled as a web of letters: every letter it uses is set once, and
// every time one letter follows another an arrow runs between them. Packets of color run the
// word's path all at once and never stop: each leaves its letter in that letter's color, turns
// into the next one's as it travels and fades back into the white web at both ends; the letter
// flares as it arrives and sends it on. Locked: Relay, Bloom, Regular, black ground, merging off,
// the arrows. Open: the word and its layout. Every layout is baked by scripts/place-web.mjs and
// kept only if its drawn lines pass e/word-web/clear.js: lines may cross but never overlap,
// cross shallowly or nearly touch, and no arrowhead sits against another line.
//
// The letters are drawn from a sheet made here, in the browser, from JetBrains Mono (SIL OFL).
import '@fontsource-variable/jetbrains-mono';
import { shell } from '../../src/shell.js';
import { exportable } from '../../src/export.js';
import { W, H as REEL_H, STAGE, POST, SAFE, formatOf, guidesOn, drawGuides } from '../../src/frame.js';
import { clearance } from './clear.js';
import { stillWeb, W as SQ, GROUNDS, FLOW_RATE, PALETTE_VARIANTS } from './letters.js';
import placements from './placements.json';
import { sheetFor } from './sheet.js';

const { thumb, panel, reduced } = shell('word-web', { viewer: true });
const q = new URLSearchParams(location.search);

// A palette exploration may put the web on its own ground (letters.js PALETTE_VARIANTS).
{
  const g = PALETTE_VARIANTS[q.get('palette')]?.ground?.ground;
  if (g) (document.body.style.background = g), panel.ground?.(g);
}
const WORDS = placements.filter((p) => p.word && p.layouts?.length);
const WORD_LABELS = { pneumonoultramicroscopicsilicovolcanoconiosis: 'Pneumono…coniosis', hippopotomonstrosesquippedaliophobia: 'Hippopoto…phobia' };
const WEIGHTS = { buch: ['Regular', 400] };
const LAYOUTS = Math.max(...WORDS.map((p) => p.layouts.length));
const pickOf = (key, list, fallback) => (list.includes(q.get(key)) ? q.get(key) : fallback);
const state = {
  word: pickOf('word', WORDS.map((p) => p.id), 'pneumonoultramicroscopicsilicovolcanoconiosis'),
  layout: Math.max(1, Math.min(LAYOUTS, Number(q.get('layout') ?? 1) || 1)),
  motion: reduced ? 'still' : 'relay',
  color: 'bloom',
  ramp: q.get('palette') ?? 'bloom', // a Bloom variation, for review only (letters.js PALETTE_VARIANTS)
  weight: 'buch',
};

// Two frames: the reel, 9:16 (1080 x 1920), the web inside STAGE; or with ?format=post a
// carousel slide, 3:4 (1080 x 1440), which has no no-go bands, so the web keeps the reel's side
// margin (35 px) on all four sides and is drawn taller to fill the slide (see post() below).
const FORMAT = formatOf();
const H = FORMAT === 'post' ? POST.h : REEL_H;
const AREA = FORMAT === 'post' ? { w: W - 2 * SAFE.left, h: H - 2 * SAFE.left, cx: W / 2, cy: H / 2 } : STAGE;
if (FORMAT === 'post') document.documentElement.dataset.format = 'post';
/** A canvas for the frame `width` px wide. */
const frameCanvas = (width) => {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = Math.round((width * H) / W);
  return c;
};

const stage = document.getElementById('stage');
const canvas = document.createElement('canvas');
canvas.className = 'poster';
canvas.style.setProperty('--ratio', W / H);
canvas.setAttribute('role', 'img');
stage.append(canvas);


// ── Relay ──
// The word's path as a loop of arrow steps, each timed by its length so packets move at one
// speed; at the end the packet waits a moment, then carries on from the first letter, so it
// loops with no restart. Packets ride it evenly spaced, about one every three steps.
const SPEED = 720, TAIL = 340, WAIT = 0.18, FLARE = 0.28;
function relayPath(p, web) {
  const steps = [];
  let t = 0;
  for (const sentence of p.text.match(/[^.?!]+[.?!]?/g) ?? []) {
    const ls = [...sentence.toUpperCase()].filter((ch) => /[A-Z]/.test(ch));
    ls.forEach((l, i) => {
      if (!i) return;
      const e = web.edges.find((x) => x.a.key === ls[i - 1] && x.b.key === l);
      const len = e.a === e.b ? 160 : Math.hypot(e.b.x - e.a.x, e.b.y - e.a.y);
      const d = Math.max(0.24, len / SPEED);
      steps.push({ e, t, d, tail: Math.min(0.9, TAIL / len) });
      t += d;
    });
    t += WAIT;
  }
  return { steps, period: t, every: t / Math.max(3, Math.round(steps.length / 3)) };
}
function relay(R, t) {
  const T = R.period, wrap = (v) => ((v % T) + T) % T;
  const comets = [], litNodes = new Map();
  const flare = (n, since) => {
    if (since > FLARE * 6) return;
    const a = Math.exp(-since / FLARE);
    if (a > (litNodes.get(n)?.a ?? 0)) litNodes.set(n, { a });
  };
  for (let k = 0; k * R.every < T - 1e-6; k++) {
    const tau = wrap(t - k * R.every); // where this packet's clock is on the path
    for (const s of R.steps) {
      const u = wrap(tau - s.t) / s.d;
      if (u <= 1 + s.tail) comets.push({ e: s.e, p: u, tail: s.tail });
      flare(s.e.b, wrap(tau - s.t - s.d));
      flare(s.e.a, wrap(tau - s.t));
    }
  }
  // In color the web is plain white and each packet tints it; in White the web is faint and
  // the packets are the white.
  const plain = state.color !== 'ink';
  return { dim: plain ? 1 : 0.22, letterDim: plain ? 1 : 0.42, baseInk: true, comets, litNodes };
}
const look = (t) => {
  // The palette turns a whole number of times in one Relay loop, so the loop closes on color too.
  const P = piece.relay?.period ?? 0, turns = Math.max(1, Math.round(FLOW_RATE * P));
  const time = state.motion === 'still' ? 0 : P ? (t * turns) / (FLOW_RATE * P) : t;
  const L = { palette: state.color, ramp: state.ramp, time };
  if (state.motion === 'flow') return { ...L, pulse: state.color === 'ink' };
  if (state.motion === 'relay') return { ...L, ...relay(piece.relay, t) };
  return L;
};

// ── Drawing ──
const piece = { web: null, relay: null, word: null, face: '' };
window.__piece = piece; // for inspection and checks
let clock = 0; // seconds of motion shown
let playing = !thumb && !q.has('paused');

async function build() {
  const p = WORDS.find((w) => w.id === state.word);
  const { sheet, name } = await sheetFor(state.weight);
  const layout = p.layouts[Math.min(state.layout, p.layouts.length) - 1];
  // Each arrow takes its own bend from the layout when it has one (routed by route.html).
  const make = (stretch = 1) =>
    stillWeb({
      letters: p.letters,
      edges: p.edges.map(([x, y], i) => [x, y, layout.bends?.[i]]),
      pos: stretch === 1 ? layout.pos : Object.fromEntries(Object.entries(layout.pos).map(([k, [x, y]]) => [k, [x, y * stretch]])),
      sheet,
      ground: 'black',
      merge: 'off',
      frame: stretch === 1 ? null : [SQ, SQ * stretch],
    });
  piece.web = make();
  piece.stretch = 1;
  if (FORMAT === 'post') post(make);
  piece.relay = relayPath(p, piece.web);
  piece.word = p;
  piece.face = name;
  piece.place = placeIn(piece.web);
  canvas.setAttribute('aria-label', `${p.name}, spelled as a web of letters joined by arrows, ${p.letters.length} letters and ${p.edges.length} arrows.`);
  details();
  remember();
  share?.refresh?.();
  paint();
}

// ── The reel ──
// The web is laid out and routed in a 1080 square (placements.json, baked with its bends and
// checked by clear.js), so it keeps that layout: the square's ink, measured once, is scaled up
// as far as STAGE allows (in a post, the slide inside its margins) and centred on it; the black
// ground runs edge to edge.
const GUIDES = guidesOn() && FORMAT === 'reel';
const PAD = 6; // logical px kept clear inside the area
/** The ink's bounding box of a web drawn at 1 in its own frame (web.fw x web.fh). */
function inkBox(web) {
  const c = document.createElement('canvas');
  const cw = (c.width = Math.ceil(web.fw)), ch = (c.height = Math.ceil(web.fh));
  const g = c.getContext('2d');
  web.drawLook(g, 1, { palette: 'ink', time: 0 });
  const d = g.getImageData(0, 0, cw, ch).data;
  let x0 = cw, y0 = ch, x1 = 0, y1 = 0;
  for (let y = 0; y < ch; y++)
    for (let x = 0; x < cw; x++)
      if (d[(y * cw + x) * 4] > 8) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  return x1 < x0 ? null : { x0, y0, bw: x1 + 1 - x0, bh: y1 + 1 - y0 };
}
function placeIn(web) {
  const b = inkBox(web);
  if (!b) return { k: AREA.w / SQ, ox: AREA.cx - AREA.w / 2, oy: AREA.cy - AREA.w / 2 };
  const k = Math.min((AREA.w - 2 * PAD) / b.bw, (AREA.h - 2 * PAD) / b.bh);
  return { k, ox: AREA.cx - (b.x0 + b.bw / 2) * k, oy: AREA.cy - (b.y0 + b.bh / 2) * k };
}

// ── The post ──
// The baked layouts are squares; a 3:4 slide is taller. Rather than leave a band above and
// below, the web is drawn taller: every letter keeps its size and its place across, and the
// rows move apart, by as much as makes the web's ink the shape of the slide (at most 1.6 times).
// Letters only move apart, so nothing gets closer than in the square; the stretched web is
// still checked by clear.js and, should it have any problem the square didn't, the stretch
// steps back (by 0.02) until it has none. Pure geometry, so the same every time.
function post(make) {
  const b = inkBox(piece.web);
  if (!b) return;
  // The shape the ink should take; the stretch is found in a few steps, as the arrows' bends
  // and the fit to the frame make the ink grow a little less than the letters' rows.
  const aim = (AREA.h - 2 * PAD) / (AREA.w - 2 * PAD);
  const clamp = (f) => Math.round(Math.max(1, Math.min(1.6, f)) * 100) / 100;
  let want = clamp(aim / (b.bh / b.bw));
  for (let i = 0; i < 3 && want > 1; i++) {
    const s = inkBox(make(want));
    const next = clamp(want * (aim / (s.bh / s.bw)));
    if (next === want) break;
    want = next;
  }
  piece.want = want;
  const base = clearance(piece.web).problems.length;
  for (let f = want; f > 1.001; f = Math.round((f - 0.02) * 100) / 100) {
    const web = make(f);
    if (clearance(web).problems.length <= base) {
      piece.web = web;
      piece.stretch = f;
      return;
    }
  }
}

function fit() {
  const { width } = canvas.getBoundingClientRect();
  const w = Math.round(width * Math.min(devicePixelRatio, 2));
  if (w && (canvas.width !== w || canvas.height !== Math.round((w * H) / W))) (canvas.width = w), (canvas.height = Math.round((w * H) / W));
  return canvas.width / W;
}
/** The piece at `t` on a canvas `scale` times the logical frame (1080 x 1920, or 1080 x 1440 for a post). */
function draw(x, scale, t, guides = GUIDES) {
  x.setTransform(scale, 0, 0, scale, 0, 0);
  x.fillStyle = (PALETTE_VARIANTS[state.ramp]?.ground ?? GROUNDS.black).ground;
  x.fillRect(0, 0, W, H);
  const { k, ox, oy } = piece.place;
  x.translate(ox, oy);
  piece.web.drawLook(x, k, look(t));
  x.setTransform(scale, 0, 0, scale, 0, 0);
  if (guides) drawGuides(x);
  x.setTransform(1, 0, 0, 1, 0, 0);
}
function paint() {
  if (!piece.web) return;
  const scale = fit();
  if (scale) draw(canvas.getContext('2d', { colorSpace: 'display-p3' }), scale, clock);
}

let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!playing || state.motion === 'still') return;
  clock += dt;
  paint();
}
const togglePlay = () => {
  playing = !playing;
  last = performance.now();
};
addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !e.target.closest?.('input, textarea, select, button')) {
    e.preventDefault();
    togglePlay();
  }
});

function details() {
  const p = piece.word;
  panel.details([
    ['Spelling', p.name],
    ['On the web', `${p.letters.length} letters, ${p.edges.length} arrows`],
    ['Layout', `${Math.min(state.layout, p.layouts.length)} of ${p.layouts.length}`],
    ['One loop', `${piece.relay.period.toFixed(1)} s`],
    ['Letters', piece.face],
  ]);
}

function remember() {
  const url = new URL(location.href);
  url.search = '';
  if (state.word !== 'pneumonoultramicroscopicsilicovolcanoconiosis') url.searchParams.set('word', state.word);
  if (state.layout !== 1) url.searchParams.set('layout', state.layout);
  if (FORMAT === 'post') url.searchParams.set('format', 'post');
  history.replaceState(null, '', url);
}

// ── Export ──
const download = (blob, name) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
};
const fileName = (ext) => `word-web-${state.word.slice(0, 24)}-${state.layout}${FORMAT === 'post' ? '-4x5' : ''}.${ext}`;

/** Records one whole loop (two for short ones) at 1080 px, 30 frames a second. */
async function exportVideo() {
  const c = frameCanvas(W);
  const x = c.getContext('2d', { colorSpace: 'display-p3' });
  const types = ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
  const mimeType = types.find((t) => MediaRecorder.isTypeSupported(t));
  const stream = c.captureStream(0);
  const track = stream.getVideoTracks()[0];
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 12_000_000 });
  const chunks = [];
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise((r) => (recorder.onstop = r));
  const fps = 30;
  const seconds = state.motion === 'relay' ? piece.relay.period * Math.ceil(6 / piece.relay.period) : 12;
  recorder.start();
  const t0 = performance.now();
  for (let n = 0; n < fps * seconds; n++) {
    draw(x, 1, n / fps, false);
    track.requestFrame();
    const due = t0 + ((n + 1) * 1000) / fps;
    await new Promise((r) => setTimeout(r, Math.max(0, due - performance.now())));
  }
  recorder.stop();
  await done;
  download(new Blob(chunks, { type: mimeType }), fileName(mimeType.includes('mp4') ? 'mp4' : 'webm'));
}

const caption = () => {
  const p = piece.word ?? WORDS.find((w) => w.id === state.word);
  return [
    `${p.name}, spelled as a web of letters.`,
    '',
    'Every letter the word uses is set once, and every time one letter follows another an arrow runs between them, so the letters it keeps returning to gather arrows. Packets of color run the whole path at once and loop without a restart; lines may cross but never touch. The set shows four layouts of the word and six more long words.',
    '',
    'Type: JetBrains Mono by @jetbrains',
    `Copy: ${p.about}`,
    'Made with: Canvas 2D',
  ].join('\n');
};

const share = panel.share({
  caption,
  note: FORMAT === 'post' ? '2160 x 2700 png' : '2160 x 3840 png',
  exportImage: async () => {
    const c = frameCanvas(2160);
    draw(c.getContext('2d', { colorSpace: 'display-p3' }), 2, clock, false);
    return { blob: await new Promise((r) => c.toBlob(r, 'image/png')), name: fileName('png') };
  },
  extra: [{ label: 'Export video, one loop', run: exportVideo }],
});

panel.controls(
  [
    { key: 'word', label: 'Word', value: state.word, options: WORDS.map((p) => ({ value: p.id, label: WORD_LABELS[p.id] ?? p.name })) },
    { key: 'layout', label: 'Layout', value: String(state.layout), options: Array.from({ length: LAYOUTS }, (_, i) => ({ value: String(i + 1), label: String(i + 1) })) },
    { key: 'format', label: 'Format', value: FORMAT, options: [{ value: 'reel', label: 'Reel 9:16' }, { value: 'post', label: 'Post 3:4' }] },
  ],
  (key, value) => {
    if (key === 'format') {
      // The frame's shape is fixed when the page loads: reload in the other one.
      const url = new URL(location.href);
      value === 'post' ? url.searchParams.set('format', 'post') : url.searchParams.delete('format');
      location.replace(url);
      return;
    }
    state[key] = key === 'layout' ? Number(value) : value;
    build();
  },
);

let timer;
new ResizeObserver(() => {
  clearTimeout(timer);
  timer = setTimeout(paint, 60);
}).observe(stage);

await build();
// Exports: one Relay loop is the word's whole path, so the piece at `period` is the piece at 0.
exportable({
  get loop() {
    return state.motion === 'still' ? 0 : piece.relay.period;
  },
  fps: 60,
  render(t, size) {
    const c = frameCanvas(size);
    draw(c.getContext('2d', { colorSpace: 'display-p3' }), size / W, t, false);
    return c;
  },
});
requestAnimationFrame(loop);
document.documentElement.dataset.rendered = String(Date.now());
