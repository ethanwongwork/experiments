// 4 Paris Métro stations set in bundles of right-angle lanes. Every station of the sixteen lines,
// with its town and opening date, flowed in three-lane bundles that turn on tight right-angle arcs,
// the copy drifting along its lanes and the leaders between the columns changing symbol one at a
// time, rolling like a departure board.
import { shell } from '../../src/shell.js';
import { exportable } from '../../src/export.js';
import { W, H, guidesOn, drawGuides } from '../../src/frame.js';
import { sheet, F } from './lanes.js';

const { gui, thumb, panel, reduced } = shell('metro-lanes', { viewer: true });

// ── State ──
// The open choices, read from the URL and written back when they change.
const SIZES = ['11', '12', '13', '14', '16', '18'];
const MARGINS = {
  bleed: { label: 'Bleed', margin: -1.5, fade: 0 }, // the lanes run off every edge, cut by the frame
  tight: { label: 'Tight', margin: 0.15, fade: 0.5 }, // a hair of black, the copy fading in over half an em
  space: { label: 'Word space', margin: 0.25, fade: 1 }, // the draft's: a word space, fading over an em
};
const LEADERS = { roll: 'Roll', creep: 'Creep', still: 'Still' };
// Blue (owner, 2026-12-14): white ground, each lane of a bundle in its own vibrant blue (deep cobalt,
// electric, azure, in turn). Blue-leaders keeps the copy black and sets only the rolling symbols in
// blue; blue-both sets the lanes in blues and the symbols in the brightest.
const BLUES = ['#0a1cff', '#3d5cff', '#0094ff'];
const GROUNDS = {
  black: ['#000000', '#ffffff'],
  white: ['#ffffff', '#000000'],
  blue: ['#ffffff', { rows: BLUES }],
  'blue-leaders': ['#ffffff', { rows: ['#000000'], lead: '#1238ff' }],
  'blue-both': ['#ffffff', { rows: ['#0a1cff', '#2a3fd6', '#1c2fa8'], lead: '#00a2ff' }],
};
const LOOPS = ['30', '40', '60', '90', '120'];
const PACES = { slow: 'Slow', quick: 'Quick' };
// Line height, as a multiple of the size: the space from one lane of a bundle to the next.
const LEADS = ['1.05', '1.1', '1.2'];
// Owner, 2026-12-10, Drift approved: 18 px names, a tighter line height and a 40 s loop (it was 16 px,
// 1.2 and 60 s; ?size=16&lead=1.2&loop=60 is that one).
// Owner, 2026-12-13: the rows moved too fast but the symbols could be quicker, for a contrast: a 90 s
// loop halves the drift (median 25 px/s against 58), and the leaders change every 1.2 to 2.4 s with a
// wipe three and a half times as fast. ?loop=40&symbols=slow is the approved Drift as it was.
const DEFAULTS = { size: '18', lead: '1.1', margin: 'tight', leader: 'roll', ground: 'blue', loop: '90', symbols: 'quick' };
const CHOICES = { size: SIZES, lead: LEADS, margin: Object.keys(MARGINS), leader: Object.keys(LEADERS), ground: Object.keys(GROUNDS), loop: LOOPS, symbols: Object.keys(PACES) };
const query = new URLSearchParams(location.search);
const state = { ...DEFAULTS };
for (const [k, list] of Object.entries(CHOICES)) if (list.includes(query.get(k))) state[k] = query.get(k);
function remember() {
  const url = new URL(location.href);
  for (const k of Object.keys(DEFAULTS)) state[k] === DEFAULTS[k] ? url.searchParams.delete(k) : url.searchParams.set(k, state[k]);
  history.replaceState(null, '', url);
}

// One loop: every strip of copy moves a whole number of its own cycles in it, and every leader
// makes a whole number of changes, so the piece at LOOP is the piece at 0. The longest strips
// carry about 3000 px of copy, so a shorter loop makes them drift faster: at 90 s the strips run
// 9 to 34 px/s (median 25), against the draft's 6 to 24. A strip moves at least one whole cycle
// (its own length of copy, up to about 2400 px) per loop, so at 40 s they run 26 to 82 px/s (median 58).
// 60 fps: at these paces a step of 1 to 3 px a frame at 30 fps read as a judder; at 60 it glides.
const FPS = 60;
let LOOP = +state.loop;
const BASE = { lead: 1.2, corner: 1.5, measure: 28, step: 7, lanes: 3, track: 0.06, speed: 1 };
let S = null;
const make = () => {
  const m = MARGINS[state.margin];
  LOOP = +state.loop;
  S = sheet({ ...BASE, lead: +state.lead, loop: LOOP, size: +state.size, margin: m.margin, fade: m.fade, leader: state.leader, ...(state.symbols === 'quick' ? { symPer: [1.2, 2.4], wipeV: 170 } : {}) }, W, H);
};
make();
const GUIDES = guidesOn();

// ── Page ──
const stage = document.getElementById('stage');
const canvas = document.createElement('canvas');
canvas.className = 'poster';
canvas.setAttribute('role', 'img');
canvas.setAttribute('aria-label', 'The stations of the Paris Métro, with their towns and opening dates, set in bundles of three lanes that turn on right-angle arcs and drift slowly along');
stage.append(canvas);
const ctx = canvas.getContext('2d');
function size() {
  const w = canvas.clientWidth;
  if (!w) return false;
  const dpr = Math.min(devicePixelRatio || 1, 2), px = Math.round(w * dpr);
  if (canvas.width !== px) { canvas.width = px; canvas.height = Math.round((px * H) / W); }
  return true;
}
const paint = (c, t) => {
  const [ground, ink] = GROUNDS[state.ground];
  const k = c.canvas.width / W;
  S.draw(c, t, k, ground, ink);
  if (GUIDES) { c.setTransform(k, 0, 0, k, 0, 0); drawGuides(c); c.setTransform(1, 0, 0, 1, 0, 0); }
};

let playing = !reduced && !thumb, clock = 0, last = performance.now(), drawn = -1;
const draw = () => size() && paint(ctx, clock);
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, (now - last) / 1000);
  if (dt < 1 / 61) return; // at most 60 fps, as exported
  last = now;
  if (playing) clock = (clock + dt) % LOOP;
  if (!playing && drawn === clock) return;
  drawn = clock;
  draw();
}
panel.ground(GROUNDS[state.ground][0]);
draw();

exportable({
  get loop() { return LOOP; },
  fps: FPS,
  render(t, size) {
    const c = Object.assign(document.createElement('canvas'), { width: size, height: Math.round((size * H) / W) });
    paint(c.getContext('2d'), t);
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

panel.share({
  caption: () => [
    'A study of a city’s stations as moving text. Every station of the Paris Métro, with its town and opening date, runs along bundles of lanes that turn on tight right angles, the copy drifting slowly while the symbols between them roll quickly, like a departure board.',
    '',
    `Type: ${F.name.replace(/ Regular$/, '')} by @elementtype`,
    'Copy: List of Paris Métro stations, Wikipedia',
  ].join('\n'),
});

const controls = panel.controls(
  [
    { key: 'size', label: 'Size', value: state.size, options: SIZES.map((s) => ({ value: s, label: `${s} px` })) },
    { key: 'lead', label: 'Line height', value: state.lead, options: LEADS },
    { key: 'margin', label: 'Margin', value: state.margin, options: Object.entries(MARGINS).map(([value, m]) => ({ value, label: m.label })) },
    { key: 'leader', label: 'Leaders', value: state.leader, options: Object.entries(LEADERS).map(([value, label]) => ({ value, label })) },
    { key: 'loop', label: 'Loop', value: state.loop, options: LOOPS.map((s) => ({ value: s, label: `${s} s` })) },
    { key: 'symbols', label: 'Symbols', value: state.symbols, options: Object.entries(PACES).map(([value, label]) => ({ value, label })) },
    { key: 'ground', label: 'Ground', value: state.ground, options: Object.entries(GROUNDS).map(([value, [g, ink]]) => ({ value, swatch: [g, typeof ink === 'string' ? ink : ink.lead ?? ink.rows[0]] })) },
    { key: 'play', label: 'Play', value: playing ? 'play' : 'pause', options: ['play', 'pause'] },
  ],
  (key, value) => {
    if (key === 'play') { playing = value === 'play'; return; }
    state[key] = value;
    if (key === 'ground') panel.ground(GROUNDS[value][0]);
    if (key !== 'ground') { make(); clock %= LOOP; }
    remember();
    drawn = -1;
    draw();
  },
);
gui.add({ t: 0 }, 't', 0, 120, 0.01).name('Time').onChange((t) => ((clock = t), draw()));
window.__lanes = () => S; // for checks
