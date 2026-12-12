// 10 Mirrored glyph ellipses. Lowercase e's stretched into ellipses that flow along spokes from a
// centre eye. One quadrant is drawn from a rule and its layout is reflected (or turned) into the other
// three, but the glyphs never are: every e is redrawn upright where it lands.
import '@fontsource-variable/atkinson-hyperlegible-next';
import { shell, fontsReady } from '../../src/shell.js';
import { exportable } from '../../src/export.js';
import { W as FW, H as REEL_H, POST, formatOf, guidesOn, drawGuides } from '../../src/frame.js';

const { gui, thumb, panel, reduced } = shell('mirror-ellipses', { viewer: true });

// Two frames: the reel, 9:16 (1080 x 1920), or with ?format=post a carousel slide, 3:4
// (1080 x 1440), the field composed for that shape (its rim follows the frame), not cut from the reel.
const FORMAT = formatOf();
const FH = FORMAT === 'post' ? POST.h : REEL_H;
const frameCanvas = (w) => Object.assign(document.createElement('canvas'), { width: w, height: Math.round((w * FH) / FW) });
const SIDE = FW, MARGIN = 0.01 * SIDE, HP = Math.PI / 2;
// The quadrant is measured in half-widths: x runs to 1, y to TALL.
const TALL = FH / FW;
const GUIDES = guidesOn() && FORMAT === 'reel';

const FAMILY = '"Atkinson Hyperlegible Next Variable", "Atkinson Hyperlegible Next", sans-serif';
const WEIGHT = 700, GLYPHS = 'e', SEED = 4;

const MODES = {
  light: { ground: '#ffd2ea', fill: '#ff8fcb', line: '#000000' },
  dark: { ground: '#000000', fill: '#000000', line: '#ff8fcb' },
};

// ── Motion ──
// Everything moves to one tempo, Hikaru Utada's "Automatic" (95 bpm), in phrases of 16 beats; one
// phrase is one loop. u is how far a token has travelled along its spoke, in steps of the geometric
// spacing; over a phrase every column travels a whole even number of steps (even, so the staggered
// rows land back on their own parity), so the end is the start. Each motion is choreography for one
// version: u per column (c, the column in half spokes from the horizontal axis; j, the spoke), and
// optionally a size (k), a turn of the whole field (spin), a breathing twist, and how much the e's
// stretch along their spoke with speed (squash and stretch, measured from u itself).
const BPM = 95, PHRASE = 16;
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const frac = (x) => x - Math.floor(x);
const ease = {
  backOut: (s) => (x) => { const y = x - 1; return 1 + (s + 1) * y * y * y + s * y * y; },
};
// n moves of `size` steps over the phrase, each over the first `dur` of its slot, `delay` (in phrases)
// late, eased by f. Continuous: each move ends where the next begins.
function steps(T, n, size, f, dur, delay = 0) {
  const sl = (T - delay) * n, k = Math.floor(sl);
  return size * (k + f(clamp01((sl - k) / dur)));
}
const slotX = (T, n, dur, delay = 0) => clamp01(frac((T - delay) * n) / dur);
const FLOW_K = 2, FLOW_A = 0.55;
const kick = ease.backOut(1.25);

// The lens steps on the beat. Every other motion grows out of the original Flow (the pace of each
// column swinging smoothly between ~0.45× and 1.55× on a sine), but now every column keeps its own
// time: its surge comes at its own phase, some columns run at a different whole number of steps a
// phrase from their neighbours (a polyrhythm that drifts and realigns once a loop), and each e swells
// as its column surges and slims as it slows. Columns run all out, all in, or alternating against
// their neighbours; the whirl can turn as well. Over a phrase every column travels a whole even
// number of steps and every phase is whole, so the loop closes.
const TAU = 2 * Math.PI;
// S steps a phrase (a number, or per column), K surges a phrase, swing A, surge phase per column,
// and B, how much an e swells as its column surges.
function tunnel({ flow, S, K = 2, A = 0.55, phase = () => 0, B = 0, spin, label }) {
  const rate = typeof S === 'function' ? S : () => S;
  return {
    label, flow, spin,
    u: (T, c, j, m) => { const n = rate(c, j, m); return n * T - ((n * A) / (TAU * K)) * Math.sin(TAU * (K * T - phase(c, j, m))); },
    kc: B ? (T, c, j, m) => 1 + B * -Math.cos(TAU * (K * T - phase(c, j, m))) : null,
  };
}
const odd = (j) => ((j % 2) + 2) % 2;
const MOTIONS = {
  // A half step on every beat: launched at full pace, landed a touch past the mark (~5%) and sprung
  // back inside a third of the beat, then held. Every e presses in as it moves and swells as it lands.
  beat: {
    label: 'Beat', stretch: 0.12,
    u: (T) => steps(T, PHRASE, 0.5, kick, 0.34),
    k: (T) => { const x = slotX(T, PHRASE, 0.34); return x >= 1 ? 1 : 1 - 0.06 * Math.sin(Math.PI * Math.min(1, x * 1.4)); },
  },
  // Hero: every column streaming out, each surging a quarter of a surge after the one beside it, so
  // a swell runs round the whirl while the whole whirl turns (the phase repeats every two spokes,
  // which is how far it turns in a loop, so the loop closes). All one way, the spiral arms stay whole.
  turn: tunnel({ label: 'Turn', flow: 'out', S: 6, K: 2, A: 0.45, phase: (c) => (((c % 4) + 4) % 4) / 4, B: 0.05, spin: (T, m) => (T * 2 * HP) / m }),
  // Spokes: neighbours against each other and at different speeds, six steps a phrase and four, each
  // surging half a surge apart.
  counter: tunnel({ label: 'Counter', flow: 'counter', S: (c, j) => (odd(j) ? 4 : 6), K: 2, A: 0.5, phase: (c, j) => odd(j) / 2, B: 0.12 }),
  // Petals: all out, the surge sweeping round each quarter from the horizontal to the vertical, three
  // times a phrase.
  out: tunnel({ label: 'Out', flow: 'out', S: 6, K: 3, A: 0.6, phase: (c, j, m) => c / (2 * m), B: 0.15 }),
  // Inhale: all in, alternate columns gulping in turn.
  in: tunnel({ label: 'In', flow: 'in', S: 6, K: 2, A: 0.65, phase: (c, j) => odd(j) / 2, B: 0.13 }),
  // Counterflow, faster: neighbours against each other at eight steps a phrase, with a light surge
  // that ripples across the spokes.
  fast: tunnel({ label: 'Fast counter', flow: 'counter', S: 8, K: 2, A: 0.3, phase: (c, j, m) => j / m, B: 0.06 }),
  // Loose: everything drawn in, no turn, columns in a three-way polyrhythm (four, six and eight steps
  // a phrase) that drifts apart and realigns, each swelling as it surges.
  drift: tunnel({ label: 'Drift', flow: 'in', S: (c, j) => [4, 6, 8][(((j % 3) + 3) % 3)], K: 2, A: 0.5, phase: (c, j, m) => c / (2 * m), B: 0.18 }),
  flow: { label: 'Flow', u: (T) => { const t = frac(2 * T); return 2 * Math.floor(2 * T) + 2 * (t - (FLOW_A * Math.sin(2 * Math.PI * FLOW_K * t)) / (2 * Math.PI * FLOW_K)); } },
  still: { label: 'Still', u: () => 0 },
};

const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
// size falloff at the rim, so tokens shrink away instead of popping off. The rim follows the tall frame:
// a superellipse through its four edges (distance n, 1 on the rim), so the spokes run on, a few rows
// more, toward the top and bottom, and the field reaches into the corners.
const RIM_K = 4;
const rim = (x, y, K = RIM_K) => (Math.abs(x) ** K + Math.abs(y / TALL) ** K) ** (1 / K);
const edge = (n, from = 0.82, to = 1.12) => 1 - smooth((n - from) / (to - from));

// ── Forms ──
// Tokens sit at geometric radii r0·q^(i ± u) along m spokes a quadrant, alternate rows staggered half a
// spoke. A token grows from nothing as it leaves the eye and shrinks away at the rim. Twist bends the
// spokes into log spirals, squash flattens the burst into a lens. Flow is out, in, or counter
// (neighbouring spokes in opposite directions).
const FORMS = {
  // the whirl turns, so its rim is squarer (rimK) to keep the corners of the frame filled as it goes
  whirl: { name: 'Whirl', sym: 'turn', m: 6, twist: 0.55, q: 1.24, aF: 0.66, bF: 0.24, rimK: 9 },
  spokes: { name: 'Spokes', sym: 'mirror', m: 4 },
  petals: { name: 'Petals', sym: 'mirror', m: 6, q: 1.22, aF: 0.72, bF: 0.22 },
  lens: { name: 'Lens', sym: 'mirror', m: 5, q: 1.3, squash: 0.55 },
  inhale: { name: 'Inhale', sym: 'mirror', m: 4, dir: -1 },
  counter: { name: 'Counterflow', sym: 'mirror', m: 4, counter: true, stagger: false, aF: 0.7, bF: 0.24 },
};

function tokens(p, mo, T, dir) {
  const m = p.m, q = p.q ?? 1.36, r0 = 0.03, rmin = 0.06, sq = p.squash || 1, out = [];
  const tw = p.twist || 0;
  const rLim = (1.15 * TALL) / sq;
  const fl = mo.flow ?? (p.counter || dir === 'counter' ? 'counter' : p.dir === -1 ? 'in' : 'out');
  const jLo = tw ? -4 * m : 0, jHi = tw ? 5 * m : m, e = 1 / 2000;
  for (let j = jLo; j <= jHi; j++) {
    const flow = fl === 'counter' ? (((j % 2) + 2) % 2 ? -1 : 1) : fl === 'in' ? -1 : 1;
    for (const stag of p.stagger === false ? [0] : [0, 1]) {
      const c = 2 * j + stag;
      const uu = mo.u(T, c, j, m), u = uu - 2 * Math.floor(uu / 2); // two steps on is the same picture
      // speed along the spoke, in steps a beat, from u itself: the e's stretch with it
      const v = mo.stretch ? Math.abs(mo.u(T + e, c, j, m) - mo.u(T - e, c, j, m)) / (2 * e * PHRASE) : 0;
      const st = mo.stretch ? 1 + mo.stretch * Math.tanh(v / 3) : 1;
      const kc = mo.kc ? mo.kc(T, c, j, m) : 1;
      for (let i = -4; i < 80; i++) {
        if ((((i % 2) + 2) % 2) !== stag && p.stagger !== false) continue;
        const ri = r0 * q ** (i + flow * u);
        if (ri > rLim) break;
        if (ri < rmin * 0.5) continue;
        const al = ((j + stag * 0.5) * HP) / m + tw * Math.log(ri);
        if (al < -0.4 || al > HP + 0.4) continue;
        const x = ri * Math.cos(al), y = ri * Math.sin(al) * sq;
        // the rim falloff is applied where the token lands (placed), since a turned copy lands elsewhere
        const k = smooth((ri - rmin * 0.5) / (rmin * 1.5)) * kc;
        let a = ri * (q - 1) * (p.aF ?? 0.6) * k * st, b = (ri * (HP / m) * (p.bF ?? 0.2) * k) / Math.sqrt(st), rot = al + Math.atan(tw);
        if (Math.min(a, b) < 1e-6) continue;
        if (b > a) { [a, b] = [b, a]; rot += HP; }
        if (sq !== 1) rot = Math.atan2(Math.sin(rot) * sq, Math.cos(rot));
        out.push({ x, y, a, b, rot, c, ri });
      }
    }
  }
  return out;
}

// Scale so the outermost ink, over the whole phrase, lands on the 1% margin on every side of the frame.
const fits = new Map();
function fit(form, dir, motion) {
  const key = `${form} ${dir} ${motion}`;
  if (!fits.has(key)) {
    let mx = 0;
    for (let f = 0; f < 192; f++) for (const o of placed(FORMS[form], MOTIONS[motion], f / 192, dir)) {
      const c = Math.cos(o.rot), s = Math.sin(o.rot);
      mx = Math.max(mx, Math.abs(o.x) + Math.hypot(o.a * c, o.b * s), (Math.abs(o.y) + Math.hypot(o.a * s, o.b * c)) / TALL);
    }
    fits.set(key, 0.996 / mx);
  }
  return fits.get(key);
}

// ── Glyph ──
// The e's ink box (measured, not the em box) is stretched to fill the ellipse less an even gap, the same
// on every side: a share of the short semi-axis plus half the stroke.
const metricCtx = document.createElement('canvas').getContext('2d');
let box = null;
function glyphBox() {
  if (!box) {
    metricCtx.font = `${WEIGHT} 200px ${FAMILY}`;
    const mm = metricCtx.measureText(GLYPHS);
    const l = mm.actualBoundingBoxLeft, r = mm.actualBoundingBoxRight, as = mm.actualBoundingBoxAscent, de = mm.actualBoundingBoxDescent;
    box = { w: Math.max(1, l + r), h: Math.max(1, as + de), cx: (r - l) / 2, cy: (de - as) / 2 };
  }
  return box;
}

function drawToken(c, o, ink, px) {
  c.save();
  c.translate(o.x, o.y);
  c.rotate(o.rot);
  const lw = state.stroke * Math.min(o.b * 0.3, Math.max(0.8 / px, Math.min(o.b * 0.11, (4.6 / 1080) * 2)));
  c.beginPath();
  c.ellipse(0, 0, o.a, o.b, 0, 0, Math.PI * 2);
  c.fillStyle = ink.fill;
  c.fill();
  if (lw > 0) { c.lineWidth = lw; c.strokeStyle = ink.line; c.stroke(); }
  if (o.b * px >= 0.4) {
    const p = state.pad * o.b + lw / 2, m = glyphBox(), W = 2 * (o.a - p), H = 2 * (o.b - p);
    if (W > 0 && H > 0) {
      c.scale(W / m.w, H / m.h);
      c.font = `${WEIGHT} 200px ${FAMILY}`;
      c.fillStyle = ink.line;
      c.textBaseline = 'alphabetic';
      c.textAlign = 'left';
      c.fillText(GLYPHS, -m.cx, -m.cy);
    }
  }
  c.restore();
}

// ── Render ──
// Only the token layout is reflected or turned, never the glyphs. Mirror forms fold every e's rotation
// into −90…90°, so each reads left to right; turned forms keep one representative per quarter turn.
// Tokens on an axis are drawn once, whole.
// c is already scaled to the logical 1080 × 1920 reel.
// Every token where it is drawn, in quadrant units about the centre, with the rim falloff applied.
// Layering is fixed by column, so an overlap never swaps however the field moves: columns nearer the
// vertical axis lie over those nearer the horizontal (a hand of cards fanned from the top and
// bottom), and within a column each e lies over the one inside it. Mirror twins either side of the
// vertical axis: the right one on top.
function placed(p, mo, T, dir) {
  const turn = p.sym === 'turn', E = 1e-7, seen = new Set(), out = [], m = p.m;
  // a mirrored field is not the same picture turned (its e's would end upside down): it only turns as a whirl
  const spin = mo.spin && turn ? mo.spin(T, m) : 0, cs0 = Math.cos(spin), sn0 = Math.sin(spin);
  const base = tokens(p, mo, T, dir).filter((o) => {
    if (turn) { const al = Math.atan2(o.y, o.x); return al >= -E && al < HP - E; }
    return o.x >= -E && o.y >= -E;
  });
  for (let qd = 0; qd < 4; qd++) for (const o of base) {
    let x, y, rot;
    if (turn) {
      const cs = Math.cos(qd * HP), sn = Math.sin(qd * HP);
      x = o.x * cs - o.y * sn; y = o.x * sn + o.y * cs; rot = o.rot + qd * HP;
    } else {
      const sx = qd & 1 ? -1 : 1, sy = qd & 2 ? -1 : 1;
      x = o.x * sx; y = o.y * sy; rot = Math.atan2(Math.sin(o.rot) * sy, Math.cos(o.rot) * sx);
      if (rot > HP + E) rot -= Math.PI; else if (rot <= -HP + E) rot += Math.PI;
    }
    const key = `${Math.round(x * 1e5)},${Math.round(y * 1e5)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (spin) { [x, y] = [x * cs0 - y * sn0, x * sn0 + y * cs0]; rot += spin; }
    const k = edge(rim(x, y, p.rimK)), a = o.a * k, b = o.b * k;
    if (Math.min(a, b) < 1e-4) continue;
    const col = turn ? ((o.c % (2 * m)) + 2 * m) % (2 * m) : o.c;
    out.push({ x, y, a, b, rot, z: col * 2 + (x > E ? 1 : 0), ri: o.ri });
  }
  return out;
}

function render(c, t) {
  const p = FORMS[state.form], ink = MODES[state.mode], mo = MOTIONS[state.motion];
  const half = SIDE / 2, halfH = FH / 2, scale = (half - MARGIN) * fit(state.form, state.dir, state.motion);
  const px = scale * c.getTransform().a; // device pixels per quadrant unit
  c.save();
  c.fillStyle = ink.ground;
  c.fillRect(0, 0, FW, FH);
  c.translate(half, halfH);
  c.scale(scale, scale);
  const list = placed(p, mo, t, state.dir).sort((m, n) => m.z - n.z || m.ri - n.ri);
  const k = mo.k ? mo.k(t) : 1;
  for (const o of list) drawToken(c, k === 1 ? o : { ...o, a: o.a * k, b: o.b * k }, ink, px);
  c.restore();
  if (GUIDES) drawGuides(c);
}

// ── State ──
// The open choices, read from the URL (?form=lens&mode=dark&stroke=1) and written back when they change.
const DEFAULTS = { form: 'whirl', dir: 'counter', motion: 'beat', speed: '2', mode: 'light', stroke: 0.3, pad: 0.26 };
const CHOICES = { form: Object.keys(FORMS), dir: ['normal', 'counter'], motion: Object.keys(MOTIONS), speed: ['1', '2', '4'], mode: ['light', 'dark'] };
const query = new URLSearchParams(location.search);
const state = { ...DEFAULTS };
for (const [k, list] of Object.entries(CHOICES)) if (list.includes(query.get(k))) state[k] = query.get(k);
for (const [k, hi] of [['stroke', 2], ['pad', 0.6]]) {
  const v = query.get(k) === null ? NaN : +query.get(k);
  if (v >= 0 && v <= hi) state[k] = v;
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
if (FORMAT === 'post') document.documentElement.dataset.format = 'post';
canvas.setAttribute('role', 'img');
canvas.setAttribute('aria-label', 'Lowercase e’s stretched into ellipses, flowing out from a centre eye, the pattern mirrored in four quadrants');
stage.append(canvas);
const ctx = canvas.getContext('2d');
function size() {
  const W = canvas.clientWidth;
  if (!W) return false;
  const dpr = Math.min(devicePixelRatio || 1, 2), px = Math.round(W * dpr);
  if (canvas.width !== px) { canvas.width = px; canvas.height = Math.round((px * FH) / FW); }
  ctx.setTransform(px / SIDE, 0, 0, px / SIDE, 0, 0);
  return true;
}

let playing = !reduced && !thumb, clock = 0, last = performance.now();
// One loop is one phrase of 16 beats at 109 bpm (8.8 s) at Normal; Slow is half time, Fast double.
const loopSec = () => ((PHRASE * 60) / BPM) * (2 / +state.speed);
const phase = () => (state.motion === 'still' ? 0 : (clock / loopSec()) % 1);
const draw = () => size() && render(ctx, phase());
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (playing) clock = (clock + dt) % loopSec();
  draw();
}

await fontsReady(`${WEIGHT} 100px "Atkinson Hyperlegible Next Variable"`);
box = null;
panel.ground(MODES[state.mode].ground);
draw();
// Exports: one loop is one phrase, so the piece at the end is the piece at 0.
exportable({
  get loop() { return state.motion === 'still' ? 0 : loopSec(); },
  fps: 60,
  render(t, size) {
    const c = frameCanvas(size);
    const x = c.getContext('2d');
    x.setTransform(size / SIDE, 0, 0, size / SIDE, 0, 0);
    render(x, state.motion === 'still' ? 0 : (t / loopSec()) % 1);
    return c;
  },
});
if (thumb) document.documentElement.dataset.rendered = String(Date.now());
else requestAnimationFrame(loop);
new ResizeObserver(draw).observe(stage);

addEventListener('keydown', (e) => {
  if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
  if (e.key === ' ') { e.preventDefault(); playing = !playing; controls.set?.('play', playing ? 'play' : 'pause'); }
});

// ── Share ──
const EXPORT = 2160;
function still() {
  const c = frameCanvas(EXPORT);
  const x = c.getContext('2d');
  x.setTransform(EXPORT / SIDE, 0, 0, EXPORT / SIDE, 0, 0);
  render(x, phase());
  return new Promise((res) => c.toBlob(res, 'image/png'));
}
panel.share({
  caption: () => [
    'Lowercase e’s stretched into ellipses, flowing from a center and mirrored four ways',
    '',
    'Each e is stretched to fill an ellipse that flows along a spoke out of the center, growing from nothing as it leaves the eye and shrinking away at the rim. One quadrant is drawn from a rule and its layout reflected or turned into the other three, but no glyph is ever mirrored. Everything moves to the tempo of Automatic by Hikaru Utada: the lens steps on every beat, and in the rest every column keeps its own time, running in, out or against its neighbours, swelling as it surges. The set varies the spokes: a lens, straight spokes, petals, an inhale, counterflow and a whirl.',
    '',
    'Type: Atkinson Hyperlegible Next by @brailleinstitute',
    'Made with: Canvas 2D',
  ].join('\n'),
  note: `${EXPORT} × ${(EXPORT * FH) / FW} px png, the frame on screen`,
  exportImage: async () => ({ blob: await still(), name: `mirror-ellipses-${state.form}-${state.mode}${FORMAT === 'post' ? '-4x5' : ''}.png` }),
});

const x1 = (v) => ({ value: v, label: { 1: 'Slow', 2: 'Normal', 4: 'Fast' }[v] });
const controls = panel.controls(
  [
    { key: 'form', label: 'Form', value: state.form, options: Object.entries(FORMS).map(([value, f]) => ({ value, label: f.name })) },
    { key: 'dir', label: 'Direction', value: state.dir, options: [{ value: 'normal', label: 'Normal' }, { value: 'counter', label: 'Counterflow' }] },
    { key: 'motion', label: 'Motion', value: state.motion, options: Object.entries(MOTIONS).map(([value, mo]) => ({ value, label: mo.label })) },
    { key: 'speed', label: 'Speed', value: state.speed, options: ['1', '2', '4'].map(x1) },
    { key: 'mode', label: 'Mode', value: state.mode, options: [{ value: 'light', swatch: [MODES.light.ground, MODES.light.fill, MODES.light.line] }, { value: 'dark', swatch: [MODES.dark.ground, MODES.dark.line] }] },
    { key: 'stroke', label: 'Stroke', value: String(state.stroke), options: [{ value: '0', label: 'None' }, { value: '0.3', label: 'Thin' }, { value: '1', label: 'Regular' }] },
    { key: 'pad', label: 'Padding', value: String(state.pad), options: [{ value: '0.12', label: 'Tight' }, { value: '0.26', label: 'Even' }, { value: '0.42', label: 'Loose' }] },
    { key: 'format', label: 'Format', value: FORMAT, options: [{ value: 'reel', label: 'Reel 9:16' }, { value: 'post', label: 'Post 3:4' }] },
    { key: 'play', label: 'Play', value: playing ? 'play' : 'pause', options: ['play', 'pause'] },
  ],
  (key, value) => {
    if (key === 'format') {
      // The frame's shape is fixed when the page loads: reload in the other one.
      const url = new URL(location.href);
      value === 'post' ? url.searchParams.set('format', 'post') : url.searchParams.delete('format');
      location.replace(url);
      return;
    }
    if (key === 'play') { playing = value === 'play'; return; }
    state[key] = key === 'stroke' || key === 'pad' ? +value : value;
    if (key === 'mode') panel.ground(MODES[value].ground);
    remember();
    draw();
  },
);

// G: the stroke and padding as continuous sliders.
gui.add(state, 'stroke', 0, 2, 0.05).name('Stroke').onChange(() => (remember(), draw()));
gui.add(state, 'pad', 0, 0.6, 0.01).name('Padding').onChange(() => (remember(), draw()));
