// 5 Torus numbers. A grid of squares wrapped onto a horn torus, ten rows of sixteen, one warm ink a row.
// Every square counts 0 to 9 and round again, starting on a different digit from its neighbours,
// while the rows roll up the tube a square a beat and the torus turns. Each digit's outline is
// warped through the surface, point by point, not pasted on flat.
import { create } from 'fontkit';
import flexUrl from '@fontsource-variable/roboto-flex/files/roboto-flex-latin-full-normal.woff2?url';
import { shell } from '../../src/shell.js';
import { trialFiles } from '../../src/glyphs.js';
import { exportable } from '../../src/export.js';
import { W, H, STAGE, reelCanvas, reelHeight, guidesOn, drawGuides } from '../../src/frame.js';

const { thumb, panel, reduced } = shell('torus-numbers', { viewer: true });

// ── Type ──
// PP Neue Corp Extended Medium when it's in fonts/trial (never bundled: free for personal use only),
// else Roboto Flex at its widest. Digits are read once and flattened to polygons, centred on their
// own ink, in units of the figure height, y up.
async function loadDigits() {
  const corp = trialFiles().find((f) => /PPNeueCorp-ExtendedMedium/i.test(f.name));
  for (const src of [corp && { url: corp.url, name: 'PP Neue Corp Extended Medium' }, { url: flexUrl, name: 'Roboto Flex', axes: { wdth: 151, wght: 560 } }]) {
    if (!src) continue;
    try {
      const res = await fetch(src.url);
      if (!res.ok) continue;
      let font = create(new Uint8Array(await res.arrayBuffer()));
      if (src.axes) font = font.getVariation(src.axes);
      return { ...sample(font), name: src.name };
    } catch {}
  }
  throw new Error('No typeface for the digits');
}
function sample(font) {
  const N = 8, glyphs = [...'0123456789'].map((c) => font.glyphForCodePoint(c.codePointAt(0)));
  const zero = glyphs[0].bbox, H = zero.maxY - zero.minY, cy = (zero.minY + zero.maxY) / 2;
  let maxW = 0;
  const g = glyphs.map((gl) => {
    const b = gl.bbox, cx = (b.minX + b.maxX) / 2;
    maxW = Math.max(maxW, b.maxX - b.minX);
    const contours = [];
    let cur = null, px = 0, py = 0;
    const P = (x, y) => cur.push((x - cx) / H, (y - cy) / H);
    for (const { command, args } of gl.path.commands) {
      if (command === 'moveTo') { cur = []; contours.push(cur); P(args[0], args[1]); px = args[0]; py = args[1]; }
      else if (command === 'lineTo') { P(args[0], args[1]); px = args[0]; py = args[1]; }
      else if (command === 'quadraticCurveTo') {
        const [x1, y1, x, y] = args;
        for (let i = 1; i <= N; i++) { const t = i / N, a = (1 - t) ** 2, m = 2 * (1 - t) * t, z = t * t; P(a * px + m * x1 + z * x, a * py + m * y1 + z * y); }
        px = x; py = y;
      } else if (command === 'bezierCurveTo') {
        const [x1, y1, x2, y2, x, y] = args;
        for (let i = 1; i <= N; i++) { const t = i / N, a = (1 - t) ** 3, m = 3 * (1 - t) ** 2 * t, n = 3 * (1 - t) * t * t, z = t ** 3; P(a * px + m * x1 + n * x2 + z * x, a * py + m * y1 + n * y2 + z * y); }
        px = x; py = y;
      }
    }
    return contours.filter((c) => c.length >= 6);
  });
  return { w: maxW / H, g };
}

// ── Helpers ──
const quint = (x) => (x < 0.5 ? 16 * x ** 5 : 1 - (-2 * x + 2) ** 5 / 2);
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mod = (a, n) => ((a % n) + n) % n;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Warm loop: salmon → pink → red → orange → back, at a similar lightness, so the last row meets the first.
// ?palette= (owner, 2026-12-11: more vibrant, darker black, higher contrast) swaps the four OKLCH stops,
// the ground (also the hairlines between squares) and the digits; every one keeps the warm loop's idea.
const PALETTES = {
  warm: { stops: [[0.79, 0.15, 25], [0.8, 0.15, 352], [0.67, 0.2, 27], [0.81, 0.16, 62]], ground: '#ffffff', digit: '#000000' },
  vivid: { stops: [[0.72, 0.2, 25], [0.7, 0.22, 355], [0.6, 0.24, 27], [0.77, 0.18, 55]], ground: '#ffffff', digit: '#000000' },
  'vivid-black': { stops: [[0.72, 0.2, 25], [0.7, 0.22, 355], [0.6, 0.24, 27], [0.77, 0.18, 55]], ground: '#000000', digit: '#000000' },
  ember: { stops: [[0.55, 0.22, 25], [0.5, 0.2, 5], [0.46, 0.19, 28], [0.64, 0.2, 45]], ground: '#000000', digit: '#000000' },
  sunset: { stops: [[0.63, 0.25, 29], [0.64, 0.26, 352], [0.74, 0.19, 52], [0.88, 0.17, 95]], ground: '#000000', digit: '#000000' },
  neon: { stops: [[0.68, 0.27, 355], [0.64, 0.25, 25], [0.76, 0.19, 52], [0.7, 0.27, 335]], ground: '#000000', digit: '#000000' },
  candy: { stops: [[0.76, 0.18, 2], [0.73, 0.19, 25], [0.83, 0.13, 58], [0.72, 0.17, 322]], ground: '#ffffff', digit: '#000000' },
  scarlet: { stops: [[0.62, 0.24, 27], [0.72, 0.19, 30], [0.56, 0.22, 22], [0.67, 0.23, 34]], ground: '#000000', digit: '#000000' },
  // Shift (owner, 2026-12-14): at each change of the digits every row's color moves on, and the
  // ground with it. `sweep` is 'full' (a tenth of the hue circle a change, so a whole turn in ten)
  // or a number of degrees the hues swing either way within their family, once round per ten
  // changes, so both loop with the rows. `bg` is the ground in OKLCH; `follow` is how much of the
  // rows' hue movement it takes. The vibrant grounds (owner, same day): the torus's own hue, a step
  // darker and still fully saturated, with black hairlines between the squares (`line`).
  'vivid-shift': { stops: [[0.72, 0.2, 25], [0.7, 0.22, 355], [0.6, 0.24, 27], [0.77, 0.18, 55]], bg: [0.25, 0.06, 205], follow: 1, sweep: 'full', digit: '#000000' },
  // Pastel rows on a brighter, fully saturated ground of their own hue (owner, 2026-12-14).
  'shift-pop': { stops: [[0.9, 0.09, 25], [0.89, 0.1, 355], [0.86, 0.11, 27], [0.92, 0.09, 60]], bg: [0.68, 0.25, 25], follow: 1, sweep: 'full', digit: '#000000', line: '#000000' },
  // The post (owner, 2026-12-14): black ground, the rows brighter and more vivid again, black lines.
  'shift-black': { stops: [[0.82, 0.16, 25], [0.8, 0.17, 355], [0.76, 0.19, 27], [0.86, 0.14, 60]], bg: [0, 0, 0], black: true, follow: 0, sweep: 'full', digit: '#000000', line: '#000000' },
  'shift-pop-white': { stops: [[0.9, 0.09, 25], [0.89, 0.1, 355], [0.86, 0.11, 27], [0.92, 0.09, 60]], bg: [0.68, 0.25, 25], follow: 1, sweep: 'full', digit: '#000000', line: '#ffffff' },
  'shift-yellow': { stops: [[0.96, 0.1, 102], [0.94, 0.11, 90], [0.92, 0.11, 75], [0.97, 0.08, 112]], bg: [0.74, 0.19, 85], follow: 1, sweep: 22, line: '#000000', digit: '#000000' },
  'shift-purple': { stops: [[0.85, 0.09, 300], [0.88, 0.08, 318], [0.82, 0.1, 285], [0.9, 0.07, 330]], bg: [0.6, 0.27, 298], follow: 1, sweep: 22, line: '#000000', digit: '#000000' },
  'shift-pink': { stops: [[0.88, 0.09, 355], [0.91, 0.07, 5], [0.85, 0.1, 345], [0.92, 0.06, 20]], bg: [0.68, 0.26, 352], follow: 1, sweep: 22, line: '#000000', digit: '#000000' },
  'shift-candy': { stops: [[0.88, 0.1, 352], [0.95, 0.1, 100], [0.85, 0.1, 305], [0.9, 0.09, 55]], bg: [0.68, 0.26, 350], follow: 1, sweep: 30, line: '#000000', digit: '#000000' },
  // Neon (owner, 2026-12-16): a vibrant dark neon-green ground, held still, and every row swinging
  // among yellow, lime and green gradients at each change. `lift: 0` keeps the ground as set.
  // shift-neon (owner, 2026-12-16): rotate instead of sweep. Yellow, lime, green and mint go round
  // the rows as one loop of colour, moving on a row at each change, so after ten changes every row
  // has been every colour and there are always several on the torus at once. The ground is the
  // colour of one row (`groundAt`, half way round from row 0), easing on with it at each change.
  'shift-neon': { stops: [[0.96, 0.2, 108], [0.92, 0.23, 124], [0.88, 0.24, 142], [0.9, 0.17, 165]], rotate: 1, groundAt: 0.5, line: '#000000', digit: '#000000' },
  'shift-neon-deep': { stops: [[0.95, 0.19, 102], [0.92, 0.23, 120], [0.86, 0.25, 138], [0.93, 0.22, 112]], bg: [0.4, 0.135, 146], follow: 0, lift: 0, sweep: 14, line: '#000000', digit: '#000000' },
  'shift-neon-green-lines': { stops: [[0.95, 0.19, 102], [0.92, 0.23, 120], [0.86, 0.25, 138], [0.93, 0.22, 112]], bg: [0.5, 0.17, 145], follow: 0, lift: 0, sweep: 14, digit: '#000000' },
  'shift-neon-bright': { stops: [[0.95, 0.19, 102], [0.92, 0.23, 120], [0.86, 0.25, 138], [0.93, 0.22, 112]], bg: [0.56, 0.21, 142], follow: 0, lift: 0, sweep: 14, line: '#000000', digit: '#000000' },
  'warm-white-digits': { stops: [[0.62, 0.22, 25], [0.6, 0.23, 355], [0.52, 0.22, 27], [0.66, 0.19, 50]], ground: '#000000', digit: '#ffffff' },
};
const PAL = PALETTES[new URLSearchParams(location.search).get('palette')] ?? PALETTES.warm;
const SHIFT = !!PAL.sweep || !!PAL.rotate;
const okl = ([l, c, h]) => `oklch(${l} ${c} ${(((h % 360) + 360) % 360).toFixed(1)})`;
if (SHIFT && !PAL.rotate) PAL.ground = PAL.black ? '#000000' : okl(PAL.bg);
if (PAL.ground !== '#ffffff') document.body.style.background = PAL.ground;
/**
 * OKLCH to an sRGB string, with the chroma eased down to the gamut's edge if it lies beyond it, so
 * a colour moving round the ramp never clips a channel in a step (owner, 2026-12-16: smooth ground).
 */
function inGamut(l, c, h) {
  const rgb = (C) => {
    const a = C * Math.cos((h * Math.PI) / 180), b = C * Math.sin((h * Math.PI) / 180);
    const L_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3, M_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3, S_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [4.0767416621 * L_ - 3.3077115913 * M_ + 0.2309699292 * S_, -1.2684380046 * L_ + 2.6097574011 * M_ - 0.3413193965 * S_, -0.0041960863 * L_ - 0.7034186147 * M_ + 1.707614701 * S_];
  };
  const ok = (C) => rgb(C).every((x) => x >= -1e-4 && x <= 1 + 1e-4);
  let C = c;
  if (!ok(C)) { let lo = 0, hi = c; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (ok(m)) lo = m; else hi = m; } C = lo; }
  const enc = (x) => Math.round(255 * Math.min(1, Math.max(0, x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)));
  return `rgb(${rgb(C).map(enc).join(',')})`;
}
/** The colour `p` of the way round the loop of stops (cyclic), its hue moved by `hue`. */
function rampAt(p, hue = 0) {
  const stops = PAL.stops.map(([l, c, h]) => [l, c, h + hue]); // OKLCH
  {
    const x = (((p % 1) + 1) % 1) * stops.length, i = Math.floor(x) % stops.length, f = x - Math.floor(x);
    const A = stops[i], B = stops[(i + 1) % stops.length];
    let dh = B[2] - A[2];
    if (dh > 180) dh -= 360;
    if (dh < -180) dh += 360;
    const l = A[0] + (B[0] - A[0]) * f, c = A[1] + (B[1] - A[1]) * f, h = (A[2] + dh * f + 360) % 360;
    return PAL.rotate ? inGamut(l, c, h) : `oklch(${l.toFixed(3)} ${c.toFixed(3)} ${h.toFixed(1)})`;
  }
}
/** n row colours round the loop of stops, starting `off` rows along it. */
const warm = (n, hue = 0, off = 0) => Array.from({ length: n }, (_, j) => rampAt((j + off) / n, hue));

// ── The piece ──
const D = 9; // camera distance
// At rest the torus sits at the isometric angle: its axis upright, seen from 35.26° above.
const ROWS = 10, R = 1, r = 1, TILT = Math.atan(1 / Math.SQRT2);
const COLS = Math.round(ROWS * (R + 0.55 * r) / r);
const du = (2 * Math.PI) / COLS, dv = (2 * Math.PI) / ROWS;
let INKS = warm(ROWS), GROUND = PAL.ground;
const DIGIT = PAL.digit;
// Shift: the inks and the ground moved on by `x` changes of the digits (eased between them).
function shiftTo(x, xg = x) {
  // the ground eases over the whole beat (xg), gentler than the rows' throw, as it fills the frame
  if (PAL.rotate) { INKS = warm(ROWS, 0, x * PAL.rotate); GROUND = rampAt((xg * PAL.rotate) / ROWS + PAL.groundAt); return; }
  const hue = PAL.sweep === 'full' ? 36 * x : PAL.sweep * Math.sin((2 * Math.PI * x) / 10);
  INKS = warm(ROWS, hue);
  // Yellows and greens read muddy at the same lightness as reds and blues: lift them, so every
  // ground stays bright.
  const h = PAL.bg[2] + PAL.follow * hue, lift = (PAL.lift ?? 0.12) * Math.max(0, Math.cos(((h - 100) * Math.PI) / 180));
  GROUND = PAL.black ? '#000000' : okl([PAL.bg[0] + lift, PAL.bg[1], h]);
}
if (SHIFT) shiftTo(0);
const PAD = 0.19, GAP = 0.026; // hairline gaps, about a fifth of the digits' horizontal bars
const BEAT = 1.1; // seconds per beat at row speed 1×
const ROLL_MOVE = 0.56, DIGIT_MOVE = 0.45; // share of a beat spent moving
// Seconds per full turn at turn speed 1×. Every period is a whole number of BEAT / 6, so the motion
// loops: ten beats bring every row and digit back (11 s at row speed 1×), a sideways or over turn is
// four of those (44 s), and 360's yaw, pitch and spin (two laps of the squares) all meet in 132 s.
const TURN = 44, BOTH_YAW = 44, BOTH_PITCH = 66;
const SPIN = 32 / 132; // squares a second round the torus's own axis while turning 360
const SETTLE = 1.1; // seconds to ease back to rest
// Tumble (2026-12-12): the torus turns once round the screen's vertical axis per loop while it flips
// end over end twice, each flip easing in and out (speed 1 − cos, so the motion never stops dead or
// jerks), and the whole thing breathes in size with the flips: smallest at rest, largest mid-flip.
const TUMBLE = 22, FLIP = 11, ZOOM_LO = 0.9, ZOOM_HI = 1.06;
// Kick (owner, 2026-12-14): every change of the digits throws the torus round in 3D, a turn about a
// new axis each time, fast at first and slowing into the rest of the beat, while it drifts round its
// own axis once every ten beats. The ten throws (in half turns) add up to whole turns, so the pose
// after ten beats is the pose at the start and the loop closes with the rows'.
const KICK_PITCH = [0.6, -0.4, 0.8, 0.5, -0.3, 0.7, 0.4, -0.5, 0.6, -0.4]; // sums to 2: one turn
const KICK_YAW = [0.5, 0.3, -0.6, 0.4, 0.5, -0.3, 0.6, 0.2, -0.4, 0.8]; // sums to 2
/** cubic-bezier(x1, y1, x2, y2) as a function of x, solved by bisection. */
function bezier(x1, y1, x2, y2) {
  const B = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return (x) => { let lo = 0, hi = 1; for (let i = 0; i < 32; i++) { const m = (lo + hi) / 2; if (B(x1, x2, m) < x) lo = m; else hi = m; } return B(y1, y2, (lo + hi) / 2); };
}
const THROW = bezier(0.25, 0, 0, 1); // a short wind-up, a throw, a long slow settle
const cum = (list, n) => { let a = Math.floor(n / 10) * 2; for (let k = 0; k < mod(n, 10); k++) a += list[k]; return a; };
/** The kick's pose at `beat`. */
function kick(beat) {
  const n = Math.floor(beat), e = THROW(beat - n), k = mod(n, 10);
  return {
    pitch: Math.PI * (cum(KICK_PITCH, n) + KICK_PITCH[k] * e),
    yaw: Math.PI * (cum(KICK_YAW, n) + KICK_YAW[k] * e),
    spin: (COLS * beat) / 10,
    zoom: 1,
  };
}
const flipAt = (x) => x - Math.sin(2 * Math.PI * x) / (2 * Math.PI); // whole flips, eased, in flips
let ZOOM = 1;

// One size for every orientation: fit the bounding sphere, so the torus never pumps as it turns. The
// sphere's outline is a circle of radius FIT round the centre of STAGE, and the torus touches it at
// its widest in every pose, so FIT is as large as STAGE's width allows (505), less a hair for the
// outline strokes. The torus sits in the reel frame; the white ground runs edge to edge.
// Centred in the frame (owner, 2026-12-18: not raised to STAGE's centre, y 855, the reel's sweet
// spot; at y 960 it still clears the app's bars and fills the grid tile's middle).
const FIT = STAGE.w / 2 - 5;
const RHO = R + r, K = (FIT * Math.sqrt(D * D - RHO * RHO)) / RHO, CX = STAGE.cx, CY = H / 2;
const GUIDES = guidesOn();

// The open choices, read from the URL (?digits=wave&turn=over&turnSpeed=2&rowSpeed=3) and written back.
const DEFAULTS = { digits: 'odometer', turn: 'sideways', turnSpeed: '1', rowSpeed: '1' };
const CHOICES = { digits: ['odometer', 'wave', 'cascade', 'flip'], turn: ['sideways', 'over', '360', 'tumble', 'kick', 'off'], turnSpeed: ['0.5', '1', '2', '4'], rowSpeed: ['0.5', '1', '2', '3'] };
const query = new URLSearchParams(location.search);
const state = Object.fromEntries(Object.entries(DEFAULTS).map(([k, v]) => [k, CHOICES[k].includes(query.get(k)) ? query.get(k) : v]));
function remember() {
  const url = new URL(location.href);
  for (const k of Object.keys(DEFAULTS)) state[k] === DEFAULTS[k] ? url.searchParams.delete(k) : url.searchParams.set(k, state[k]);
  // ?palette= stays as the page was opened with it.
  history.replaceState(null, '', url);
}
const st = { beat: 0, yaw: 0, pitch: 0, spin: 0, zoom: 1, tt: 0 };
if (state.turn === 'tumble') queueMicrotask(() => Object.assign(st, tumble(0)));
if (state.turn === 'kick') queueMicrotask(() => Object.assign(st, kick(0)));
let GLYPH = null;

const hash = (i, j) => ((Math.imul(i * 73 + j * 151 + 7, 2654435761) >>> 0) % 1000) / 1000;
function delay(i, j) { // in beats
  if (state.digits === 'cascade') return hash(i, j);
  if (state.digits === 'wave' || state.digits === 'flip') return mod(i + j, 10) * 0.064;
  return 0;
}
// [digit, next digit, progress 0–1]
function digitState(i, j, beat) {
  const tl = beat - delay(i, j), n = Math.floor(tl), f = clamp01((tl - n) / DIGIT_MOVE);
  const base = (3 * i + 7 * j) % 10; // neighbours start on different digits
  return [mod(base + n, 10), mod(base + n + 1, 10), f];
}

const M = new Float64Array(9), P = [0, 0], E = 20, STRIPS = 12;
const cells = [];
function setOrientation(yaw, pitch) {
  // M = Rz(yaw) · Rx(TILT + pitch): model → camera (camera on −y, z up the screen)
  const p = TILT + pitch, cp = Math.cos(p), sp = Math.sin(p), cw = Math.cos(yaw), sw = Math.sin(yaw);
  M[0] = cw; M[1] = -sw * cp; M[2] = sw * sp;
  M[3] = sw; M[4] = cw * cp; M[5] = -cw * sp;
  M[6] = 0; M[7] = sp; M[8] = cp;
}
// How squarely the surface at (u, v) faces the camera: 1 square-on, 0 edge-on, below 0 facing away.
function facingAt(u, v) {
  const cu = Math.cos(u), su = Math.sin(u), cv = Math.cos(v), sv = Math.sin(v), q = R + r * cv;
  const mx = q * cu, my = q * su, mz = r * sv, ax = cv * cu, ay = cv * su, az = sv;
  const px = M[0] * mx + M[1] * my + M[2] * mz, py = M[3] * mx + M[4] * my + M[5] * mz + D, pz = M[6] * mx + M[7] * my + M[8] * mz;
  const nx = M[0] * ax + M[1] * ay + M[2] * az, ny = M[3] * ax + M[4] * ay + M[5] * az, nz = M[6] * ax + M[7] * ay + M[8] * az;
  return -(nx * px + ny * py + nz * pz) / Math.hypot(px, py, pz);
}
function proj(u, v, out) {
  const q = R + r * Math.cos(v), x = q * Math.cos(u), y = q * Math.sin(u), z = r * Math.sin(v);
  const X = M[0] * x + M[1] * y + M[2] * z, Y = M[3] * x + M[4] * y + M[5] * z, Z = M[6] * x + M[7] * y + M[8] * z;
  const s = (K * ZOOM) / (Y + D);
  out[0] = CX + X * s;
  out[1] = CY - Z * s;
}
// Sutherland–Hodgman against one horizontal line, in cell units.
const FACE_EPS = 0.015;
/** Keeps the part of a polygon (cell-local a, b) where fc[0] + fc[1]·(a − ½) + fc[2]·(b − ½) ≥ 0. */
function clipLin(pts, fc) {
  const F = (a, b) => fc[0] + fc[1] * (a - 0.5) + fc[2] * (b - 0.5), out = [];
  for (let i = 0; i < pts.length; i += 2) {
    const ax = pts[i], ay = pts[i + 1], j = (i + 2) % pts.length, bx = pts[j], by = pts[j + 1];
    const fa = F(ax, ay), fb = F(bx, by);
    if (fa >= 0) out.push(ax, ay);
    if ((fa >= 0) !== (fb >= 0)) { const t = fa / (fa - fb); out.push(ax + (bx - ax) * t, ay + (by - ay) * t); }
  }
  return out;
}
/** Adds points along any edge longer than `step` (cell units), so straight strokes bend with the surface. */
function dense(pts, step) {
  const out = [];
  for (let i = 0; i < pts.length; i += 2) {
    const ax = pts[i], ay = pts[i + 1], j = (i + 2) % pts.length, bx = pts[j], by = pts[j + 1];
    const k = Math.ceil(Math.hypot(bx - ax, by - ay) / step);
    for (let m = 0; m < k; m++) out.push(ax + ((bx - ax) * m) / k, ay + ((by - ay) * m) / k);
  }
  return out;
}
function half(pts, keep, edge) {
  const out = [];
  for (let i = 0; i < pts.length; i += 2) {
    const ax = pts[i], ay = pts[i + 1], j = (i + 2) % pts.length, bx = pts[j], by = pts[j + 1];
    const ina = keep(ay), inb = keep(by);
    if (ina) out.push(ax, ay);
    if (ina !== inb) { const f = (edge - ay) / (by - ay); out.push(ax + (bx - ax) * f, edge); }
  }
  return out;
}

function render(ctx, s) {
  setOrientation(s.yaw, s.pitch);
  ZOOM = s.zoom ?? 1;
  if (SHIFT) { const n = Math.floor(s.beat), f = s.beat - n; shiftTo(n + THROW(f), n + (1 - Math.cos(Math.PI * f)) / 2); }
  const spin = s.spin;
  const n = Math.floor(s.beat), roll = n + quint(clamp01((s.beat - n) / ROLL_MOVE));
  ctx.fillStyle = GROUND;
  ctx.fillRect(0, 0, W, H);

  cells.length = 0;
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
    const uc = (i + spin + 0.5) * du, vc = (j + roll + 0.5) * dv;
    const q = R + r * Math.cos(vc);
    const x = q * Math.cos(uc), y = q * Math.sin(uc), z = r * Math.sin(vc);
    const X = M[0] * x + M[1] * y + M[2] * z, Y = M[3] * x + M[4] * y + M[5] * z + D, Z = M[6] * x + M[7] * y + M[8] * z;
    cells.push({ i, j, depth: Math.hypot(X, Y, Z), q: Math.max(q, 0.02), facing: facingAt(uc, vc) });
  }
  // Back faces first: on a closed surface each lies behind a front face, so they only show at the
  // outline, filling it out where a front cell turns away. Then the front faces, far to near.
  cells.sort((a, b) => (a.facing >= 0) - (b.facing >= 0) || b.depth - a.depth);

  const quad = (ua, us, va, vs) => {
    ctx.beginPath();
    for (let e = 0; e < 4 * E; e++) {
      const side = Math.floor(e / E), f = (e % E) / E;
      const a = side === 0 ? f : side === 1 ? 1 : side === 2 ? 1 - f : 0;
      const b = side === 0 ? 0 : side === 1 ? f : side === 2 ? 1 : 1 - f;
      proj(ua + a * us, va + b * vs, P);
      e ? ctx.lineTo(P[0], P[1]) : ctx.moveTo(P[0], P[1]);
    }
    ctx.closePath();
  };
  // A digit in this cell, shifted up by `sh` cells and squashed vertically by `sq`. A shifted digit is
  // clipped to its square on the surface itself, not on screen, so the part rolling out can never
  // fold back into view where the surface curves away.
  // Owner, 2026-12-16: every digit clear of the hairlines, and no fading. A rolling digit is cut at a
  // window inset by half the padding, so it never meets the lines; and where the surface turns away
  // near the outline the digit is cut, fully opaque, along the line where its box stops facing us
  // (`fc`: facing fitted as a plane over the box), as print on a real surface would be.
  const WIN = 0.5 * PAD;
  const glyph = (d, u0, v0, ku, kv, sh, sq, fc) => {
    for (const ct of GLYPH.g[d]) {
      let pts = new Array(ct.length);
      for (let p = 0; p < ct.length; p += 2) { pts[p] = 0.5 + ct[p] * ku; pts[p + 1] = 0.5 + sh + ct[p + 1] * kv * sq; }
      if (sh !== 0) { pts = half(pts, (t) => t >= WIN, WIN); if (pts.length) pts = half(pts, (t) => t <= 1 - WIN, 1 - WIN); }
      if (fc && pts.length) pts = clipLin(pts, fc);
      if (pts.length < 6) continue;
      pts = dense(pts, 0.02);
      for (let p = 0; p < pts.length; p += 2) {
        proj(u0 + pts[p] * du, v0 + pts[p + 1] * dv, P);
        p ? ctx.lineTo(P[0], P[1]) : ctx.moveTo(P[0], P[1]);
      }
      ctx.closePath();
    }
  };

  ctx.lineJoin = 'round';
  for (const c of cells) {
    const u0 = (c.i + spin) * du, v0 = (c.j + roll) * dv, ink = INKS[c.j];
    // Near the outline a cell folds over itself, and one fill of a folded shape cancels where its two
    // layers overlap. So cells near the outline are filled as thin strips, each its own fill.
    const strips = () => {
      ctx.fillStyle = ctx.strokeStyle = ink;
      ctx.lineWidth = 0.8;
      for (let e = 0; e < STRIPS; e++) { quad(u0, du, v0 + (e * dv) / STRIPS, dv / STRIPS); ctx.fill(); ctx.stroke(); }
      // and across, so a fold running either way round the tube is filled to the outline
      for (let e = 0; e < STRIPS; e++) { quad(u0 + (e * du) / STRIPS, du / STRIPS, v0, dv); ctx.fill(); ctx.stroke(); }
    };
    const back = c.facing < 0;
    if (back) strips(); // and its digit, cut to the part that faces us, so a digit comes into view by degrees

    const lenU = c.q * du, lenV = r * dv;
    let kv = 1 - 2 * PAD, ku = (kv * lenV) / lenU;
    if (GLYPH.w * ku > 1 - 2 * PAD) { const f = (1 - 2 * PAD) / (GLYPH.w * ku); ku *= f; kv *= f; }

    // The whole cell in its ink, then its outline as a hairline in the ground colour. A later
    // neighbour's fill covers half of an earlier stroke, and its own stroke redraws the full width.
    if (!back) {
      if (c.facing < 0.4) strips();
      else { quad(u0, du, v0, dv); ctx.fillStyle = ink; ctx.fill(); }
      quad(u0, du, v0, dv);
      ctx.strokeStyle = PAL.line ?? GROUND;
      ctx.lineWidth = Math.max(0.7, (GAP * kv * lenV * K * ZOOM) / c.depth);
      ctx.stroke();
    }

    // Fade the digit by the worst-facing point of the box it fills, so no part of an outline is drawn
    // where the surface turns away and the digit would fold over on itself.
    const hu = 0.5 * GLYPH.w * ku, hv = 0.5 * kv;
    const ua = u0 + (0.5 - hu) * du, ub = u0 + (0.5 + hu) * du, um = u0 + 0.5 * du;
    const va = v0 + (0.5 - hv) * dv, vb = v0 + (0.5 + hv) * dv;
    const f00 = facingAt(ua, va), f10 = facingAt(ub, va), f01 = facingAt(ua, vb), f11 = facingAt(ub, vb);
    const worst = Math.min(f00, f10, f01, f11, facingAt(um, va), facingAt(um, vb));
    if (Math.max(f00, f10, f01, f11) <= FACE_EPS) continue;
    // facing as a plane over the cell's local square (a across, b up), from the box's corners
    const ka = (f10 + f11 - f00 - f01) / 2 / (ub - ua) * du, kb = (f01 + f11 - f00 - f10) / 2 / (vb - va) * dv;
    const fc = worst > FACE_EPS ? null : [(f00 + f10 + f01 + f11) / 4 - FACE_EPS, ka, kb];

    const [d0, d1, f] = digitState(c.i, c.j, s.beat);
    ctx.fillStyle = DIGIT;
    ctx.beginPath();
    if (f <= 0 || f >= 1) glyph(f >= 1 ? d1 : d0, u0, v0, ku, kv, 0, 1, fc);
    else if (state.digits === 'flip') {
      const e = quint(f);
      glyph(e < 0.5 ? d0 : d1, u0, v0, ku, kv, 0, Math.max(0.02, Math.abs(Math.cos(Math.PI * e))), fc);
    } else { // roll: the old digit leaves upward and the new one arrives from below
      const e = quint(f);
      glyph(d0, u0, v0, ku, kv, e, 1, fc);
      glyph(d1, u0, v0, ku, kv, e - 1, 1, fc);
    }
    ctx.fill('evenodd');
    ctx.globalAlpha = 1;
  }
}

// ── Turning ──
// Sideways turns the torus about its own upright axis, like a turntable; Over turns it about the
// screen's horizontal axis, end over end. Both keep the view straight, so choosing one first eases the
// torus back to the isometric rest angle. 360 adds a turn about the screen's vertical axis and carries
// on from wherever the torus is. Off eases back to rest and holds.
let settle = null; // { yaw, pitch, t }
let ramp = 1; // 0 → 1: turning speeds back up after settling, so it never jerks
function toRest() { settle = { yaw: wrap(st.yaw), pitch: wrap(st.pitch), zoom: st.zoom, t: 0 }; ramp = 0; st.tt = 0; }
function step(dt) {
  st.beat += (dt * +state.rowSpeed) / BEAT;
  if (settle) {
    settle.t += dt;
    const e = quint(clamp01(settle.t / SETTLE));
    st.yaw = settle.yaw * (1 - e);
    st.pitch = settle.pitch * (1 - e);
    st.zoom = settle.zoom + ((state.turn === 'tumble' ? ZOOM_LO : 1) - settle.zoom) * e;
    if (settle.t >= SETTLE) settle = null;
    return;
  }
  if (state.turn === 'off') return;
  if (state.turn === 'kick') { Object.assign(st, kick(st.beat)); return; }
  ramp = Math.min(1, ramp + dt / 1.2);
  const k = +state.turnSpeed * 2 * Math.PI * smooth(0, 1, ramp) * dt;
  if (state.turn === 'sideways') st.spin += ((k / TURN) * COLS) / (2 * Math.PI);
  if (state.turn === 'over') st.pitch += k / TURN;
  if (state.turn === '360') { st.yaw += k / BOTH_YAW; st.pitch += k / BOTH_PITCH; st.spin += (k / (2 * Math.PI)) * SPIN; }
  if (state.turn === 'tumble') { st.tt += k / (2 * Math.PI); Object.assign(st, tumble(st.tt)); }
}
// The tumble's pose `tt` seconds in (at 1×).
function tumble(tt) {
  const u = tt / FLIP;
  return { yaw: (2 * Math.PI * tt) / TUMBLE, pitch: 2 * Math.PI * flipAt(u), zoom: ZOOM_LO + ((ZOOM_HI - ZOOM_LO) * (1 - Math.cos(2 * Math.PI * u))) / 2 };
}
// The same motion in closed form, turning from rest at full speed: the piece at `t` seconds.
function pose(t) {
  const a = 2 * Math.PI * +state.turnSpeed * t, s = { beat: (t * +state.rowSpeed) / BEAT, yaw: 0, pitch: 0, spin: 0 };
  if (state.turn === 'sideways') s.spin = (a / TURN) * COLS / (2 * Math.PI);
  if (state.turn === 'over') s.pitch = a / TURN;
  if (state.turn === '360') { s.yaw = a / BOTH_YAW; s.pitch = a / BOTH_PITCH; s.spin = (a / (2 * Math.PI)) * SPIN; }
  if (state.turn === 'tumble') Object.assign(s, tumble(+state.turnSpeed * t));
  if (state.turn === 'kick') Object.assign(s, kick(s.beat));
  return s;
}
// One loop: the least common multiple of the rows' ten beats and the turn's period, in units of BEAT / 6.
function loopSeconds() {
  const unit = BEAT / 6, gcd = (a, b) => (b ? gcd(b, a % b) : a), lcm = (a, b) => (a / gcd(a, b)) * b;
  let n = Math.round((10 * BEAT) / +state.rowSpeed / unit);
  if (state.turn === 'sideways' || state.turn === 'over') n = lcm(n, Math.round(TURN / +state.turnSpeed / unit));
  if (state.turn === '360') n = lcm(n, Math.round(lcm(BOTH_YAW, BOTH_PITCH) / +state.turnSpeed / unit));
  if (state.turn === 'tumble') n = lcm(n, Math.round(TUMBLE / +state.turnSpeed / unit));
  return n * unit;
}

// ── Page ──
const stage = document.getElementById('stage');
const canvas = document.createElement('canvas');
canvas.className = 'poster';
canvas.setAttribute('role', 'img');
canvas.setAttribute('aria-label', 'Squares on a turning torus, one warm colour a row, each counting 0 to 9');
stage.append(canvas);
const ctx = canvas.getContext('2d');
function fit() {
  const cw = canvas.clientWidth;
  if (!cw) return false;
  const dpr = Math.min(devicePixelRatio || 1, 2), px = Math.round(cw * dpr);
  if (canvas.width !== px) { canvas.width = px; canvas.height = reelHeight(px); }
  ctx.setTransform(px / W, 0, 0, px / W, 0, 0);
  return true;
}
const draw = () => { if (GLYPH && fit()) { render(ctx, st); if (GUIDES) drawGuides(ctx); } };

let playing = !reduced && !thumb, last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (playing) step(dt);
  draw();
}

GLYPH = await loadDigits();
const details = () => panel.details([['Typeface', GLYPH.name], ['Grid', `${ROWS} rows of ${COLS} squares`], ['One loop', `${+loopSeconds().toFixed(2)} s`]]);
details();
// Exports draw the closed-form motion, so every loop closes exactly.
exportable({
  get loop() { return loopSeconds(); },
  fps: 60,
  render(t, size) {
    const c = reelCanvas(size);
    const x = c.getContext('2d');
    x.setTransform(size / W, 0, 0, size / W, 0, 0);
    render(x, pose(t));
    return c;
  },
});
draw();
if (thumb) document.documentElement.dataset.rendered = String(Date.now());
else requestAnimationFrame(loop);
new ResizeObserver(draw).observe(stage);

addEventListener('keydown', (e) => {
  if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
  if (e.key === ' ') { e.preventDefault(); playing = !playing; controls.set?.('motion', playing ? 'play' : 'pause'); }
});

// ── Share ──
const EXPORT = 2160; // 2160 x 3840
function still() {
  const c = reelCanvas(EXPORT);
  const x = c.getContext('2d');
  x.setTransform(EXPORT / W, 0, 0, EXPORT / W, 0, 0);
  render(x, st);
  return new Promise((res) => c.toBlob(res, 'image/png'));
}
panel.share({
  caption: () => [
    'An exploration of numbers as a surface. Rows of digits count up across a torus, every change sends it tumbling, and the background drifts to match one of the rows.',
    '',
    GLYPH.name.startsWith('PP') ? 'Type: PP Neue Corp by @pangrampangram' : 'Type: Roboto Flex by @googlefonts',
  ].join('\n'),
  note: `${EXPORT} x ${reelHeight(EXPORT)} px png, the frame on screen`,
  exportImage: async () => ({ blob: await still(), name: `torus-numbers-${state.digits}.png` }),
});

const controls = panel.controls(
  [
    { key: 'digits', label: 'Digits', value: state.digits, options: ['odometer', 'wave', 'cascade', 'flip'] },
    { key: 'turn', label: 'Turn', value: state.turn, options: ['sideways', 'over', { value: '360', label: '360' }, 'tumble', 'kick', 'off'] },
    { key: 'turnSpeed', label: 'Turn speed', value: state.turnSpeed, options: [{ value: '0.5', label: '½×' }, { value: '1', label: '1×' }, { value: '2', label: '2×' }, { value: '4', label: '4×' }] },
    { key: 'rowSpeed', label: 'Row speed', value: state.rowSpeed, options: [{ value: '0.5', label: '½×' }, { value: '1', label: '1×' }, { value: '2', label: '2×' }, { value: '3', label: '3×' }] },
    { key: 'motion', label: 'Motion', value: playing ? 'play' : 'pause', options: ['play', 'pause'] },
  ],
  (key, value) => {
    if (key === 'motion') { playing = value === 'play'; return; }
    state[key] = value;
    if (key === 'turn') { if (value === '360') ramp = 0; else if (value !== 'kick') toRest(); }
    remember();
    details();
    draw();
  },
);
