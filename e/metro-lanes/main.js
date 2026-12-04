// 7 Paris Métro stations set in bundles of right-angle lanes. Every station of the sixteen lines,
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
const SIZES = ['11', '12', '13', '14', '16'];
const MARGINS = {
  bleed: { label: 'Bleed', margin: -1.5, fade: 0 }, // the lanes run off every edge, cut by the frame
  tight: { label: 'Tight', margin: 0.15, fade: 0.5 }, // a hair of black, the copy fading in over half an em
  space: { label: 'Word space', margin: 0.25, fade: 1 }, // the draft's: a word space, fading over an em
};
const LEADERS = { roll: 'Roll', creep: 'Creep', still: 'Still' };
const GROUNDS = { black: ['#000000', '#ffffff'], white: ['#ffffff', '#000000'] };
const LOOPS = ['60', '90', '120'];
const DEFAULTS = { size: '16', margin: 'tight', leader: 'roll', ground: 'black', loop: '60' };
const CHOICES = { size: SIZES, margin: Object.keys(MARGINS), leader: Object.keys(LEADERS), ground: Object.keys(GROUNDS), loop: LOOPS };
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
// 9 to 34 px/s (median 25), against the draft's 6 to 24.
const FPS = 30;
let LOOP = +state.loop;
const BASE = { lead: 1.2, corner: 1.5, measure: 28, step: 7, lanes: 3, track: 0.06, speed: 1 };
let S = null;
const make = () => {
  const m = MARGINS[state.margin];
  LOOP = +state.loop;
  S = sheet({ ...BASE, loop: LOOP, size: +state.size, margin: m.margin, fade: m.fade, leader: state.leader }, W, H);
};
make();
const GUIDES = guidesOn();

// ── Page ──
const stage = document.getElementById('stage');
const canvas = document.createElement('canvas');
canvas.className = 'poster';
canvas.setAttribute('role', 'img');
canvas.setAttribute('aria-label', 'The stations of the Paris Métro, with their towns and opening dates, set in white on black in bundles of three lanes that turn on right-angle arcs and drift slowly along');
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
  if (dt < 1 / 31) return; // drawn at 30 fps, the pace the motion was made for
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
    'Paris Métro stations, set in bundles of right-angle lanes',
    '',
    'Every station on the sixteen lines of the Paris Métro, with its town and the date it opened, set in bundles of three lanes that turn on tight right-angle arcs. Each line starts with its number in a box. The copy drifts slowly along its lanes, and the leaders between the columns change symbol one at a time, rolling like a departure board.',
    '',
    `Type: ${F.name} by @elementtype`,
    'Copy: List of Paris Métro stations, Wikipedia',
    'Made with: Canvas 2D',
  ].join('\n'),
});

const controls = panel.controls(
  [
    { key: 'size', label: 'Size', value: state.size, options: SIZES.map((s) => ({ value: s, label: `${s} px` })) },
    { key: 'margin', label: 'Margin', value: state.margin, options: Object.entries(MARGINS).map(([value, m]) => ({ value, label: m.label })) },
    { key: 'leader', label: 'Leaders', value: state.leader, options: Object.entries(LEADERS).map(([value, label]) => ({ value, label })) },
    { key: 'loop', label: 'Loop', value: state.loop, options: LOOPS.map((s) => ({ value: s, label: `${s} s` })) },
    { key: 'ground', label: 'Ground', value: state.ground, options: [{ value: 'black', swatch: ['#000000', '#ffffff'] }, { value: 'white', swatch: ['#ffffff', '#000000'] }] },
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
