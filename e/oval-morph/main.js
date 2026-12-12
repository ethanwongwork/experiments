// 5 Oval Morph. Geist glyphs set in six centred lines on one grid of white dots, 64 across and
// 114 down to fill the 9:16 reel. Each glyph is sampled onto its own block of the grid, as wide
// as its ink, one empty column from the next and the lines set solid, so the block reads as
// tight-set type. Every oval is a grid dot grown: on each beat every glyph changes in place to
// another of about its width, each oval pulling back into its dot and springing out as the new
// glyph. The change spreads from the centre of each glyph outward, and the glyphs start a little
// after one another, out from the middle of the block. Cells and the layout come from
// scripts/oval-morph-cells.mjs.
import { shell } from '../../src/shell.js';
import { exportable } from '../../src/export.js';
import { drawGuides, guidesOn } from '../../src/frame.js';
import G6 from './cells.json';
import G1 from './cells-single.json';
import P36 from './cells-post-36.json';
import P36F from './cells-post-36-fit.json';
import P45 from './cells-post-45.json';
import P45F from './cells-post-45-fit.json';
import P30F from './cells-post-30-fit.json';
import P24F from './cells-post-24-fit.json';

// The piece (owner, 2026-12-10): one glyph at a time, all forty in turn, on a coarse 18 by 32
// grid (60 px cells), in #0040FF on white (scripts/oval-morph-cells.mjs --single).
// ?layout=lines is the six-line block on blue it was before.
// ?format=post (owner, 2026-12-10) is the same one glyph at a time as a 3:4 post, 1080 x 1440, on a
// finer grid with the glyphs much larger and the ovals nearly touching: 36 by 48 dots (30 px), or
// with ?grid=45, 45 by 60 (24 px). Each glyph fills its block (?size=type: all forty at one size
// on one baseline, as in the reel). ?ovals=open keeps the reel's wider gaps.
const Q0 = new URLSearchParams(location.search);
const POST = Q0.get('format') === 'post';
const SINGLE = POST || Q0.get('layout') !== 'lines';
const POSTS = { 24: { fit: P24F, type: P24F }, 30: { fit: P30F, type: P30F }, 36: { fit: P36F, type: P36 }, 45: { fit: P45F, type: P45 } };
// Owner, 2026-12-11: fewer dots. The post is 30 by 40 (36 px cells); ?grid=24, 36 or 45 for the others.
const GRID = POSTS[Q0.get('grid')] ? Q0.get('grid') : '30', SIZE = Q0.get('size') === 'type' ? 'type' : 'fit';
const G = POST ? POSTS[GRID][SIZE] : SINGLE ? G1 : G6;
const TIGHT = POST && Q0.get('ovals') !== 'open';
const ASPECT = POST ? 4 / 3 : 16 / 9; // height over width
if (POST) document.documentElement.dataset.format = 'post';
const frameCanvas = (w) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = Math.round(w * ASPECT);
  return c;
};

const { gui, thumb, panel, reduced } = shell('oval-morph', { viewer: true });

// The grid fills the reel edge to edge: N columns and ROWS rows of square cells with one equal
// margin on all four sides, N·s + 2o = 1080 and ROWS·s + 2o = 1920: cell 16.8 px, margin 2.4 px.
// The six lines take rows 15 to 86 (y 254 to 1464), inside STAGE, centred on its y 855.
const N = G.cols, ROWS = G.rows, TAU = Math.PI * 2, C = N * ROWS, STATES = G.states, SLOTS = G.slots;
const GUIDES = guidesOn();
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

// ── The locked design ──
// Shape of a cell in a glyph: on/off, major and minor radius (in cells), angle along the stroke.
// TIGHT (the post): ovals nearly fill their cells, a hairline apart, and turn less oval along the
// stroke, so the glyph reads as one shape pricked out in dots.
const FULL = TIGHT ? 0.49 : 0.48, GHOST = 0.09, DIP = GHOST * 0.55, DIP_T = 0.08;
// Owner, 2026-12-10 and 11: more oval, fewer circles. In the post every oval is at least OVAL thinner
// across than along, and up to OVAL + ELONG where the stroke has a clear direction: 0.4 to 0.62 of
// its length. ?ovals=soft is the milder one before (0.5 to 0.8), ?ovals=round nearly circles.
const OV = { oval: [0.38, 0.22], soft: [0.2, 0.3], round: [0, 0.12] }[TIGHT ? (['soft', 'round'].includes(Q0.get('ovals')) ? Q0.get('ovals') : 'oval') : 'oval'];
const LOW = TIGHT ? 0.78 : 0.5, OVAL = TIGHT ? OV[0] : 0, ELONG = TIGHT ? OV[1] : 0.34; // smallest oval (of FULL), base and stroke-led thinning
// Overshoot past full size is eased off, so neighbours only kiss at the top of a bounce.
const KNEE = TIGHT ? 0.475 : 0.47;
const cap = (r) => (r < KNEE ? r : KNEE + (r - KNEE) * 0.4);

// Which slot each cell belongs to (-1: a ghost dot of the ground), and where it sits in it.
const slotOf = new Int16Array(C).fill(-1), sx = new Float32Array(C), sy = new Float32Array(C);
SLOTS.forEach((s, i) => {
  for (let y = 0; y < G.R; y++) for (let x = 0; x < s.w; x++) {
    const k = (s.y + y) * N + s.x + x;
    slotOf[k] = i;
    sx[k] = (x + 0.5) / s.w; // 0 to 1 across the slot
    sy[k] = (y + 0.5) / G.R;
  }
});
// Where each slot sits in the block, for the stagger between glyphs: its distance from the
// block's centre (0 to 1) and its place in the reading order (0 to 1).
const BX = N / 2, BY = SLOTS[0].y + (new Set(SLOTS.map((s) => s.line)).size * G.R) / 2;
const dist = SLOTS.map((s) => Math.hypot((s.x + s.w / 2 - BX) / N, (s.y + G.R / 2 - BY) / (6 * G.R)));
const far = Math.max(...dist) || 1, rank = SLOTS.map((_, i) => (SLOTS.length > 1 ? i / (SLOTS.length - 1) : 0));
const reach = dist.map((d) => d / far);

// One full-grid shape per weight and state of the loop.
const SHAPES = {};
for (const w of ['bold', 'light']) {
  SHAPES[w] = Array.from({ length: STATES }, (_, j) => {
    const s = { on: new Uint8Array(C), R: new Float32Array(C).fill(GHOST), m: new Float32Array(C).fill(GHOST), a: new Float32Array(C) };
    SLOTS.forEach((slot, i) => {
      const flat = G[w][i][j];
      for (let n = 0; n < flat.length; n += 5) {
        const [x, y, v, a, c] = flat.slice(n, n + 5), k = (slot.y + y) * N + slot.x + x;
        if (v < 3) continue;
        const r = FULL * (LOW + (1 - LOW) * clamp((v - 3) / 5)), e = c / 9;
        s.on[k] = 1; s.R[k] = r; s.m[k] = r * (1 - OVAL - ELONG * e); s.a[k] = a * (Math.PI / 36);
      }
    });
    return s;
  });
}
const LINES = [...new Set(SLOTS.map((s) => s.line))];
const linesOf = (j) => LINES.map((l) => SLOTS.filter((s) => s.line === l).map((s) => s.glyphs[j]).join(''));

// Grounds at the edge of the display's gamut: blue at full chroma, from slightly green to pure.
// `white` turns it over: a white ground and the dots in vivid blue, #0040FF.
const GROUNDS = { blue: [0, 0.36, 1], deep: [0, 0.2, 1], pure: [0, 0, 1], white: [1, 1, 1] };
const INKS = { white: '#0040ff' };
const p3 = CSS.supports('color', 'color(display-p3 0 0 1)');
const groundCss = (k) => {
  const [r, g, b] = GROUNDS[k];
  return k === 'white' ? '#ffffff' : p3 ? `color(display-p3 ${r} ${g} ${b})` : `rgb(${r * 255},${g * 255},${b * 255})`;
};
const inkCss = (k) => INKS[k] ?? '#fff';
const context = (canvas) => canvas.getContext('2d', p3 ? { colorSpace: 'display-p3' } : undefined);
const SPRINGS = { springy: { z: 0.44, w: 25 }, firm: { z: 0.8, w: 30 } };
// How long a spring takes to come within 4% of rest.
const settle = ({ z, w }) => Math.log(25 / Math.sqrt(1 - z * z)) / (z * w);
// How a change travels. Inside a glyph (seconds from its first oval to its last) and between
// glyphs (from the first glyph to start to the last).
// Each pace sets the beat (one change per beat, so the loop is four beats), how far the change
// travels across a glyph (inner) and the block (stagger), the pull-in before the spring (dipT),
// the spring, a small swell before the pull-in (swell) and a flattening on the press (press).
// Owner, 2026-11-30: snappier and more tactile; Snap is the piece, the others are to compare.
const PACES = {
  snap: { beat: 1, inner: 0.06, stagger: 0.22, dipT: 0.06, spring: { z: 0.36, w: 40 }, swell: 0.08, press: 0 },
  pop: { beat: 1, inner: 0.02, stagger: 0.06, dipT: 0.05, spring: { z: 0.3, w: 48 }, swell: 0, press: 0 },
  press: { beat: 1.25, inner: 0.08, stagger: 0.3, dipT: 0.1, spring: { z: 0.42, w: 34 }, swell: 0, press: 1 },
  // The post (owner, 2026-12-10): a slower change and a shorter hold on each glyph. The pull-in,
  // the spread across the glyph and the spring all take longer, so the change runs about 0.75 s
  // of the 1 s beat and each glyph holds for about a quarter of a second.
  glide: { beat: 1, inner: 0.2, stagger: 0, dipT: 0.12, spring: { z: 0.5, w: 21 }, swell: 0.06, press: 0 },
  calm: { beat: 2, inner: 0.14, stagger: 0.55, dipT: DIP_T, spring: null, swell: 0, press: 0 }, // the 2026-11-24 timing
};

// The view comes from the URL (?motion=sweep&change=flip&weight=light&ground=pure);
// the panel writes its choices back.
const q = new URLSearchParams(location.search);
const CHOICES = { pace: Object.keys(PACES), motion: ['ripple', 'sweep', 'together'], change: ['grow', 'flip', 'turn'], weight: ['bold', 'light'], ground: Object.keys(GROUNDS) };
const DEFAULTS = { pace: POST ? 'glide' : 'snap', motion: 'ripple', change: 'grow', weight: 'bold', ground: SINGLE ? 'white' : 'blue' };
const KEEP = Object.fromEntries(['layout', 'format', 'grid', 'size', 'ovals'].filter((k) => Q0.has(k)).map((k) => [k, Q0.get(k)]));
const state = { ...DEFAULTS, bounce: 'springy' };
for (const k in CHOICES) if (CHOICES[k].includes(q.get(k))) state[k] = q.get(k);
function remember() {
  const url = new URL(location.href);
  url.search = '';
  for (const k in KEEP) url.searchParams.set(k, KEEP[k]);
  for (const k in DEFAULTS) if (state[k] !== DEFAULTS[k]) url.searchParams.set(k, state[k]);
  history.replaceState(null, '', url);
}

/**
 * One morph: every cell's from and to shapes and its delay. Time is passed in, so the live
 * piece and the video export each run their own copy on their own clock.
 */
function morph(st) {
  const F = () => new Float32Array(C);
  const fOn = F(), fR = F().fill(GHOST), fm = F().fill(GHOST), fa = F(), tOn = F(), tR = F().fill(GHOST), tm = F().fill(GHOST), ta = F(), dl = F(), ph0 = F(), axis = F();
  const moving = new Uint8Array(C);
  // The small jitter in each cell's start is seeded by the state it changes to, so a change is
  // the same every time it plays (and the loop repeats exactly).
  let rnd;
  const P = PACES[st.pace], INNER = P.inner, STAGGER = P.stagger, DT = P.dipT;
  let spring = SPRINGS.springy, mode = 'grow';
  const m = { tStart: -10, tEnd: -10, current: -1 };

  // Closed-form damped spring from 0 to 1.
  function sp(t) {
    if (t <= 0) return 0;
    if (reduced) return 1;
    const { z, w } = spring, wd = w * Math.sqrt(1 - z * z);
    return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + ((z * w) / wd) * Math.sin(wd * t));
  }
  const easeIn = (v) => v * v * v;

  // What cell k shows at time t: on, radii, angle, and how far it is turned edge-on (1 = face on).
  const out = { on: 0, R: 0, m: 0, a: 0, face: 1, phi: 0 };
  function at(k, t) {
    const u = moving[k] ? sp(t - m.tStart - dl[k]) : 1;
    out.phi = 0; out.face = 1;
    if (mode === 'grow') {
      // Every change goes through the grid dot: the oval pulls in, a touch smaller than the dot,
      // then springs out to its new shape, overshooting and settling.
      const tau = t - m.tStart - dl[k];
      // Snap swells a touch first, like a finger landing; Press flattens the oval as it goes in.
      const SW = P.swell ? DT * 0.9 : 0;
      if (!moving[k] || tau > SW + DT + 2) { out.on = tOn[k]; out.R = tR[k]; out.m = tm[k]; out.a = ta[k]; }
      else if (tau <= 0) { out.on = fOn[k]; out.R = fR[k]; out.m = fm[k]; out.a = fa[k]; }
      else if (tau < SW) {
        const e = Math.sin((Math.PI / 2) * (tau / SW)), g = 1 + P.swell * e;
        out.on = fOn[k]; out.R = fR[k] * g; out.m = fm[k] * g; out.a = fa[k];
      } else if (tau < SW + DT) {
        const e = easeIn((tau - SW) / DT), g = 1 + P.swell;
        const dm = P.press ? DIP * 0.35 : DIP, dR = P.press ? DIP * 1.5 : DIP;
        out.on = fOn[k]; out.R = lerp(fR[k] * g, dR, e); out.m = lerp(fm[k] * g, dm, e); out.a = fa[k];
      } else {
        const v = sp(tau - SW - DT);
        const dm = P.press ? DIP * 0.35 : DIP, dR = P.press ? DIP * 1.5 : DIP;
        out.on = tOn[k]; out.R = Math.max(0, lerp(dR, tR[k], v)); out.m = Math.max(0, lerp(dm, tm[k], v)); out.a = ta[k];
      }
    } else if (mode === 'flip') {
      // Flips over like a coin, edge-on at the halfway point, and lands as its new shape.
      const phi = ph0[k] + (Math.PI - ph0[k]) * u, back = moving[k] && phi > Math.PI / 2;
      out.phi = phi; out.face = moving[k] ? Math.abs(Math.cos(phi)) : 1;
      const to = back || !moving[k];
      out.on = to ? tOn[k] : fOn[k]; out.R = to ? tR[k] : fR[k]; out.m = to ? tm[k] : fm[k]; out.a = to ? ta[k] : fa[k];
    } else {
      // Turns and resizes in place.
      out.on = clamp(lerp(fOn[k], tOn[k], clamp(u * 2)));
      out.R = Math.max(0, lerp(fR[k], tR[k], u)); out.m = Math.max(0, lerp(fm[k], tm[k], u));
      out.a = fa[k] + (ta[k] - fa[k]) * u;
    }
    return out;
  }

  m.go = (g, t) => {
    g = ((g % STATES) + STATES) % STATES;
    const S = SHAPES[st.weight][g], was = mode;
    rnd = (() => { let s = 11 + g * 7919; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
    spring = P.spring ?? SPRINGS[st.bounce];
    let maxD = 0;
    for (let k = 0; k < C; k++) {
      const o = at(k, t), i = slotOf[k];
      // Pick up from whatever the cell shows now, so an interrupted change carries on smoothly.
      let phi = was === 'flip' && moving[k] ? o.phi : 0;
      if (phi > Math.PI / 2) phi -= Math.PI; // already showing its new side: that side is now the front
      fOn[k] = o.on; fR[k] = o.R; fm[k] = o.m; fa[k] = o.a;
      tOn[k] = S.on[k]; tR[k] = S.R[k]; tm[k] = S.m[k];
      // A ghost has no angle worth turning to: it keeps its own. Turns take the shortest way round.
      const target = S.on[k] ? S.a[k] : o.a;
      ta[k] = o.a + ((((target - o.a) % Math.PI) + Math.PI * 1.5) % Math.PI - Math.PI / 2);
      const same = fOn[k] === tOn[k] && Math.abs(fR[k] - tR[k]) < 0.01 && Math.abs(fm[k] - tm[k]) < 0.01 && Math.abs(ta[k] - fa[k]) < 0.05;
      moving[k] = same && Math.abs(phi) < 0.01 ? 0 : 1;
      ph0[k] = phi;
      if (i < 0) { dl[k] = 0; axis[k] = 0; continue; } // ground dots never change
      // Inside the glyph: out from its centre (ripple), left to right (sweep) or all at once.
      // Between glyphs: out from the middle of the block (ripple), in reading order (sweep), or
      // every glyph together.
      const dx = sx[k] - 0.5, dy = (sy[k] - 0.5) * (G.R / SLOTS[i].w);
      axis[k] = st.motion === 'ripple' ? Math.atan2(dy, dx) : 0;
      const inner = st.motion === 'ripple' ? INNER * Math.min(1, Math.hypot(dx, dy) / 0.7) : st.motion === 'sweep' ? INNER * sx[k] : 0;
      const outer = st.motion === 'ripple' ? STAGGER * reach[i] : st.motion === 'sweep' ? STAGGER * rank[i] : 0;
      dl[k] = reduced ? 0 : outer + inner + rnd() * 0.015;
      if (moving[k]) maxD = Math.max(maxD, dl[k]);
    }
    mode = st.change;
    m.tStart = t;
    m.tEnd = t + maxD + (mode === 'grow' ? DT * (P.swell ? 1.9 : 1) : 0) + settle(spring);
    m.current = g;
    return g;
  };

  /** Draws the frame W logical px wide (W x W·16/9, or W·4/3 for a post) at time t. */
  m.draw = (c, W, t, scale = 1) => {
    const H = W * ASPECT;
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.fillStyle = groundCss(st.ground);
    c.fillRect(0, 0, W, H);
    // Square cells, one margin all round: N·s + 2o = W and ROWS·s + 2o = H.
    const s = (H - W) / (ROWS - N), o = (W - N * s) / 2;
    c.fillStyle = inkCss(st.ground); // grid dots and ovals are one ink: every oval is a grid dot grown
    for (let k = 0; k < C; k++) {
      const p = at(k, t);
      if (p.R < 0.01 || p.face < 0.02) continue;
      const X = o + ((k % N) + 0.5) * s, Y = o + (Math.floor(k / N) + 0.5) * s;
      // Flipping squashes the oval across the flip axis: scale by `face` along direction `axis`.
      const q = p.face - 1, cu = Math.cos(axis[k]), su = Math.sin(axis[k]);
      c.setTransform(scale * (1 + q * cu * cu), scale * q * cu * su, scale * q * cu * su, scale * (1 + q * su * su), scale * X, scale * Y);
      c.beginPath();
      c.ellipse(0, 0, cap(p.R) * s, cap(p.m) * s, p.a, 0, TAU);
      c.fill();
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
  };
  return m;
}

// ── The loop ──
// Four sets of the six lines on an even beat of 2 s: the change to the next set starts on each
// beat and is over in about a second, so every set holds for the rest of it; the fourth change
// lands back on the first set, so the piece at 8 s is the piece at 0. Each frame replays the
// changes from one whole loop before it, so the springs still ringing from the last change carry
// across the seam as they do everywhere else.
// The beat comes from the pace: 1 s for Snap and Pop (a 4 s loop), 1.25 s for Press (5 s),
// 2 s for Calm (8 s).
const COUNT = STATES;
const beatOf = (st = state) => PACES[st.pace].beat, loopOf = (st = state) => beatOf(st) * COUNT;
function loopAt(m, t, st = state) {
  const BEAT = beatOf(st), LOOP = loopOf(st);
  const tau = ((t % LOOP) + LOOP) % LOOP, last = Math.floor(tau / BEAT + 1e-9);
  m.go(0, -LOOP - 10); // the first set, settled
  for (let j = -COUNT; j <= Math.min(last, COUNT - 1); j++) m.go(j + 1, j * BEAT);
  return tau;
}
// The set showing (or being changed from) at time t.
const setAt = (t) => Math.floor((((t % loopOf()) + loopOf()) % loopOf()) / beatOf() + 1e-9) % STATES;

// ── The live piece ──
// Runs on the same loop as the export, so what plays is what is posted.
const stage = document.getElementById('stage');
const canvas = document.createElement('canvas');
canvas.className = 'poster';
canvas.setAttribute('role', 'img');
stage.append(canvas);
let ctx = null;

let playing = !reduced && !thumb, base = 0, mark = performance.now();
const clock = () => (playing ? base + (performance.now() - mark) / 1000 : base);
const setPlaying = (p) => { base = clock(); mark = performance.now(); playing = p; };
const setClock = (t) => { base = t; mark = performance.now(); };

let shown = -1;
function label(j) {
  if (j === shown) return;
  shown = j;
  const lines = linesOf(j);
  canvas.setAttribute('aria-label', SINGLE ? `The glyph ${lines[0]}, drawn in ovals on a grid of dots` : `Six centred lines of glyphs, ${lines.join(', ')}, drawn in white ovals on a blue grid of dots`);
  if (!thumb) panel.details([['Set', `${j + 1} of ${STATES}`], ['Lines', lines.join(' ')]]);
}

function draw() {
  const W = canvas.clientWidth;
  if (!W) return;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(W * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(W * dpr * ASPECT); }
  ctx ??= context(canvas);
  const t = clock(), m = morph(state);
  loopAt(m, t);
  m.draw(ctx, W, t, dpr);
  label(setAt(t));
  if (GUIDES && !POST) { ctx.setTransform((W * dpr) / 1080, 0, 0, (W * dpr) / 1080, 0, 0); drawGuides(ctx); ctx.setTransform(1, 0, 0, 1, 0, 0); }
}

function loop() {
  requestAnimationFrame(loop);
  if (playing) draw();
}

// The hero at t = 0: the first set, settled, the moment before its change begins.
draw();
if (thumb) {
  document.documentElement.dataset.rendered = String(Date.now());
} else {
  requestAnimationFrame(loop);
}

// → starts the next change now, ← goes back to the start of the one before.
const step = (d) => { const t = clock(), B = beatOf(); setClock((Math.floor(t / B + 1e-9) + d) * B); draw(); };
addEventListener('keydown', (e) => {
  if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
  if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
  if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
  if (e.key === ' ') { e.preventDefault(); togglePlay(); }
});
const togglePlay = () => setPlaying(!playing);
new ResizeObserver(() => !playing && draw()).observe(stage);

// ── Export ──
const EXPORT = 2160;
const download = (blob, name) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
};
const fileName = (j, ext) => `oval-morph-set-${j + 1}.${ext}`;

/** One set at rest, 2160 x 3840. */
function still(j) {
  const m = morph({ ...state });
  m.go(j, 0);
  const c = frameCanvas(EXPORT);
  m.draw(context(c), 1080, 10, EXPORT / 1080);
  return new Promise((r) => c.toBlob(r, 'image/png'));
}

/** The 8 second loop at 1080 x 1920 (see The loop). */
async function exportVideo() {
  const c = frameCanvas(1080);
  const x = context(c);
  const types = ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
  const mimeType = types.find((t) => MediaRecorder.isTypeSupported(t));
  const stream = c.captureStream(0);
  const track = stream.getVideoTracks()[0];
  const rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 12_000_000 });
  const chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise((r) => (rec.onstop = r));
  const fps = 30, seconds = loopOf();
  rec.start();
  const t0 = performance.now();
  for (let n = 0; n < fps * seconds; n++) {
    const m = morph({ ...state });
    m.draw(x, 1080, loopAt(m, n / fps));
    track.requestFrame();
    const due = t0 + ((n + 1) * 1000) / fps;
    await new Promise((r) => setTimeout(r, Math.max(0, due - performance.now())));
  }
  rec.stop();
  await done;
  download(new Blob(chunks, { type: mimeType }), `oval-morph-loop.${mimeType.includes('mp4') ? 'mp4' : 'webm'}`);
}

const caption = () =>
  SINGLE
    ? [
        'Forty glyphs, one at a time, each drawn in ovals on a grid of dots.',
        '',
        `Forty Geist glyphs, Latin, Cyrillic, Greek, figures and signs, take turns on one grid of ${N} by ${ROWS} dots, a second each. Every cell is one oval, sized by how much ink it covers and turned along the stroke. On each beat every oval pulls back into its dot and springs out as the next glyph, the change spreading out from the centre.`,
        '',
        'Type: Geist by @vercel',
        'Made with: fontkit, Canvas 2D',
      ].join('\n')
    : [
    'Glyphs set in six centred lines on a grid of dots, each one an oval.',
    '',
    `Forty Geist glyphs, Latin, Cyrillic, Greek, figures and signs, are set tight on one grid of ${N} by ${ROWS} dots, each glyph in its own block of ${G.R} rows. Every cell is one white oval, sized by how much ink it covers and turned along the stroke. On each beat every glyph changes in place to another, spreading out from its centre, the glyphs a moment apart. The set varies how the change travels and how each oval changes, the weight and the blue.`,
    '',
    'Type: Geist by @vercel',
    'Made with: fontkit, Canvas 2D',
  ].join('\n');

panel.share({
  caption,
  note: `${EXPORT} x ${EXPORT * ASPECT} px png`,
  exportImage: async () => {
    const j = setAt(clock());
    return { blob: await still(j), name: fileName(j, 'png') };
  },
  extra: [{ label: `Export video, one loop at 1080 x ${1080 * ASPECT}`, run: exportVideo }],
});

panel.controls(
  [
    { key: 'pace', label: 'Pace', value: state.pace, options: Object.keys(PACES) },
    { key: 'motion', label: 'Motion', value: state.motion, options: ['ripple', 'sweep', { value: 'together', label: 'All at once' }] },
    { key: 'change', label: 'Change', value: state.change, options: ['grow', 'flip', 'turn'] },
    { key: 'weight', label: 'Weight', value: state.weight, options: [{ value: 'bold', label: 'Extrabold' }, { value: 'light', label: 'Regular' }] },
    {
      key: 'ground', label: 'Ground', value: state.ground,
      options: Object.keys(GROUNDS).map((k) => ({ value: k, swatch: [groundCss(k)] })),
    },
    { label: 'Next set', action: () => step(1) },
    { label: 'Play or pause (space)', action: togglePlay },
  ],
  (key, value) => {
    state[key] = value;
    remember();
    if (!playing) draw();
  },
);

gui.add(state, 'bounce', Object.keys(SPRINGS)).name('Bounce').onChange(() => !playing && draw());

// For exports: one loop of four sets at the URL's pace, drawn fresh for every frame.
exportable({
  loop: loopOf(),
  fps: 30,
  render(t, size) {
    const c = frameCanvas(size);
    const m = morph({ ...state });
    m.draw(context(c), 1080, loopAt(m, t), size / 1080);
    return c;
  },
});
