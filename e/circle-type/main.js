// 11 Circle type. Departure Mono's pixels as circles on one grid, in three sizes that each follow
// from the one before (letters.js). The motion is one wave: the two small sizes close to nothing
// and open again along a diagonal, while the pixel circles, and so the letters, hold.
// Drafted as an artifact in seven rounds (drafts/geo-type); the owner approved the layout on
// 2026-12-22 and picked the wave on 2026-12-30.
import { shell } from '../../src/shell.js';
import { exportable } from '../../src/export.js';
import { W, H as REEL_H, POST, formatOf } from '../../src/frame.js';
import { setLines, pitch, wrap } from './letters.js';

const { thumb, panel, reduced } = shell('circle-type', { viewer: true });

// ── Frames ──
// The reel fills 9:16. A post is laid out again at 3:4 with its ink inside the middle 1080 × 1350,
// because Instagram may show a moving 3:4 slide at 4:5.
const FRAMES = { reel: { h: REEL_H, y0: 0, box: REEL_H }, post: { h: POST.h, y0: (POST.h - 1350) / 2, box: 1350 } };
const FORMAT = formatOf();
if (FORMAT === 'post') document.documentElement.dataset.format = 'post';

// ── Copy ──
// Euclid, Elements I, Definitions 15 and 16, translated by T. L. Heath (1908).
const EUCLID = 'A circle is a plane figure contained by one line such that all the straight lines falling upon it from one point among those lying within the figure are equal to one another; and the point is called the centre of the circle.';
const SETS = {
  capitals: { label: 'Capitals', lines: ['ABCDEF', 'GHIJKL', 'MNOPQR', 'STUVWX', 'YZ0123', '456789'] },
  lowercase: { label: 'Lowercase', lines: ['abcdef', 'ghijkl', 'mnopqr', 'stuvwx', 'yz.,;:'] },
  figures: { label: 'Figures', lines: ['012', '345', '678', '9+='], post: ['0123', '4567', '89+='] },
  signs: { label: 'Signs', lines: ['!?&@#%', '*+-=/\\', '()[]{}', '<>"\'$_'] },
  euclid: { label: 'Euclid', text: EUCLID },
  circle: { label: 'Circle', lines: ['Ci', 'rc', 'le'], post: ['Cir', 'cle'], tight: true },
  // One letter with its grid drawn: each crossing is the centre of a pixel circle.
  r: { label: 'R on its grid', lines: ['R'], grid: true },
};
function linesOf(set, format) {
  const s = SETS[set], F = FRAMES[format];
  if (!s.text) return (format === 'post' && s.post) || s.lines;
  // Copy takes the line length that sets it largest.
  let best = null;
  for (let c = 6; c <= 28; c++) {
    const lines = wrap(s.text, c), d = pitch(lines, 1, W, F.box);
    if (!best || d > best.d) best = { d, lines };
  }
  return best.lines;
}
const cache = new Map();
function setting(p, format) {
  const k = `${p.set} ${p.px} ${format}`, F = FRAMES[format];
  if (!cache.has(k)) cache.set(k, setLines(linesOf(p.set, format), { px: p.px, w: W, h: F.box, y0: F.y0, tight: SETS[p.set].tight }));
  return cache.get(k);
}

// ── Wave ──
// 64 frames at 8 a second. It crosses once a loop, 1.5 wavelengths long, from the top left to the
// bottom right; the strength is the share of it in which the small circles are closed.
const N = 64, FPS = 8, LOOP = N / FPS, CROSS = 1.5, RAMP = 0.26, TAU = Math.PI * 2;
const WAVE = { none: 0, low: 0.25, medium: 0.5, high: 0.75 };
const mod = (a, n) => ((a % n) + n) % n;
const quint = (x) => (x < 0.5 ? 16 * x ** 5 : 1 - (-2 * x + 2) ** 5 / 2);
/** A small circle's size, 0 to 1, at frame f and diagonal position q (0 to 1). */
function open(f, q, share) {
  const o = Math.abs(mod(f / N - CROSS * q, 1) - 0.5) * 2; // 1 fully open, 0 closed
  return quint(Math.min(1, Math.max(0, (o - share + RAMP / 2) / RAMP)));
}

// ── Drawing ──
const LINE = 0.03; // stroke, in grid pitches; it sits on the circle's edge, so touching circles share it
const INKS = { black: ['#000000', '#ffffff', 'rgba(255,255,255,0.26)'], white: ['#ffffff', '#000000', 'rgba(0,0,0,0.18)'] };
const FILLED = { rings: () => false, filled: () => true, dots: (kind) => kind !== 'pixel' };

/** Frame f (null: at rest, every circle open) on a canvas in `format`. */
function render(c, p, f, format) {
  const S = setting(p, format), h = FRAMES[format].h, g = c.getContext('2d'), k = c.width / W, share = f === null ? 0 : WAVE[p.wave];
  const [paper, ink, faint] = INKS[p.ground], lw = Math.max(LINE * S.d, 1 / k);
  g.setTransform(k, 0, 0, k, 0, 0);
  g.fillStyle = paper;
  g.fillRect(0, 0, W, h);
  if (SETS[p.set].grid) {
    g.strokeStyle = faint;
    g.lineWidth = Math.max(0.8, 0.5 / k);
    g.beginPath();
    for (let x = mod(S.x0, S.d); x <= W; x += S.d) { g.moveTo(x, 0); g.lineTo(x, h); }
    for (let y = mod(S.y0, S.d); y <= h; y += S.d) { g.moveTo(0, y); g.lineTo(W, y); }
    for (let y = mod(S.y0, S.d) - S.d; y <= h + S.d; y += S.d) for (let x = mod(S.x0, S.d) - S.d; x <= W + S.d; x += S.d) {
      g.moveTo(x + 0.22 * S.d, y);
      g.arc(x, y, 0.22 * S.d, 0, TAU);
    }
    g.stroke();
  }
  const rings = new Path2D(), discs = new Path2D();
  for (const { x, y, r: r0, kind } of S.circles) {
    const s = share && kind !== 'pixel' ? open(f, Math.min(1, Math.max(0, (x + y) / (W + h))), share) : 1, r = r0 * s;
    // A closing circle goes before it is a speck smaller than its own line.
    if (s < 1 && r < Math.min(1.5 * lw, r0 * 0.6)) continue;
    const path = FILLED[p.style](kind) ? discs : rings;
    path.moveTo(x + r, y);
    path.arc(x, y, r, 0, TAU);
  }
  g.strokeStyle = g.fillStyle = ink;
  g.lineWidth = lw;
  g.stroke(rings);
  g.fill(discs);
}

// ── State ──
// The open choices, read from the URL (?set=figures&style=filled) and written back when they change.
const CHOICES = { set: Object.keys(SETS), style: Object.keys(FILLED), px: [1, 2], wave: Object.keys(WAVE), ground: Object.keys(INKS) };
const DEFAULTS = { set: 'capitals', style: 'rings', px: 1, wave: 'medium', ground: 'black' };
const query = new URLSearchParams(location.search);
const state = { ...DEFAULTS };
for (const [k, list] of Object.entries(CHOICES)) state[k] = list.find((v) => String(v) === query.get(k)) ?? DEFAULTS[k];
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
stage.append(canvas);
let playing = !reduced && !thumb, clock = 0, last = performance.now(), shown = -1;
const frameAt = (t) => (t === null ? null : mod(Math.floor(t * FPS + 1e-6), N));
function draw(force) {
  // At rest in a thumbnail, and before it first plays where motion is reduced.
  const f = thumb || (!playing && clock === 0) ? null : frameAt(clock);
  if (!force && f === shown) return;
  const w = Math.round(canvas.clientWidth * Math.min(devicePixelRatio || 1, 2));
  if (!w) return;
  if (canvas.width !== w || force) {
    canvas.width = w;
    canvas.height = Math.round((w * FRAMES[FORMAT].h) / W);
  }
  shown = f;
  render(canvas, state, f, FORMAT);
}
function loop(now) {
  requestAnimationFrame(loop);
  if (playing) clock = (clock + Math.min(0.1, (now - last) / 1000)) % LOOP;
  last = now;
  draw(false);
}
function apply() {
  const S = setting(state, FORMAT), n = { pixel: 0, gap: 0, edge: 0 };
  for (const c of S.circles) n[c.kind]++;
  panel.ground(INKS[state.ground][0]);
  document.body.style.background = INKS[state.ground][0];
  canvas.setAttribute('aria-label', `${SETS[state.set].text ?? linesOf(state.set, FORMAT).join(' ')}, drawn in touching circles`);
  panel.details([
    ['Circles', `${n.pixel} pixel, ${n.gap} gap and ${n.edge} edge`],
    ['Radii', `${(S.d / 2).toFixed(1)}, ${((S.d * (Math.SQRT2 - 1)) / 2).toFixed(1)} and ${(S.d / 8).toFixed(1)} px, on a ${S.d.toFixed(1)} px grid`],
  ]);
  draw(true);
}
apply();

const drawn = (format) => (t, width) => {
  const c = Object.assign(document.createElement('canvas'), { width, height: Math.round((width * FRAMES[format].h) / W) });
  render(c, state, frameAt(t), format);
  return c;
};
exportable({ get loop() { return state.wave === 'none' ? 0 : LOOP; }, fps: FPS, stillAt: null, render: drawn(FORMAT), post: drawn('post') });
if (thumb) document.documentElement.dataset.rendered = String(Date.now());
else requestAnimationFrame(loop);
new ResizeObserver(() => draw(true)).observe(stage);

const setPlaying = (on) => { playing = on; };
addEventListener('keydown', (e) => {
  if (e.key !== ' ' || e.target.closest?.('input, textarea, select, button, a, [contenteditable]')) return;
  e.preventDefault();
  setPlaying(!playing);
  controls.set?.('play', playing ? 'play' : 'pause');
});

panel.share({
  caption: () => [
    'An experiment in building an alphabet out of nothing but circles that touch. I started from the pixels of a monospace typeface, turned each one into a circle, then let the leftover space decide the rest: a smaller circle in every gap, a smaller one again along every edge. I played with rings against solid dots, how fine the pattern can go, and a slow wave that closes the small circles and opens them again while the letters hold still.',
    '',
    'Type: drawn from Departure Mono by Helena Zhang',
    'Copy: Euclid, Elements, Book I, translated by T. L. Heath (1908)',
  ].join('\n'),
});

const opt = (value, label) => ({ value: String(value), label });
const controls = panel.controls(
  [
    { key: 'set', label: 'Copy', value: state.set, options: Object.entries(SETS).map(([v, s]) => opt(v, s.label)) },
    { key: 'style', label: 'Circles', value: state.style, options: [opt('rings', 'Rings'), opt('dots', 'Small ones filled'), opt('filled', 'All filled')] },
    { key: 'px', label: 'Per pixel', value: String(state.px), options: [opt(1, 'One circle'), opt(2, 'Four circles')] },
    { key: 'wave', label: 'Wave', value: state.wave, options: CHOICES.wave },
    { key: 'ground', label: 'Ground', value: state.ground, options: CHOICES.ground },
    { key: 'format', label: 'Format', value: FORMAT, options: [opt('reel', 'Reel 9:16'), opt('post', 'Post 3:4')] },
    { key: 'play', label: 'Play', value: playing ? 'play' : 'pause', options: ['play', 'pause'] },
  ],
  (key, value) => {
    if (key === 'play') return setPlaying(value === 'play');
    if (key === 'format') {
      // The frame's shape is fixed when the page loads: reload in the other one.
      const url = new URL(location.href);
      value === 'post' ? url.searchParams.set('format', 'post') : url.searchParams.delete('format');
      return location.replace(url);
    }
    state[key] = CHOICES[key].find((v) => String(v) === value);
    remember();
    apply();
  },
);
