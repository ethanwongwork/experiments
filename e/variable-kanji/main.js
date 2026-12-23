// 6 Variable Kanji. Two kanji (龍 over 驚 by default, ?pair= for others), each drawn as one
// custom single line, with every point, handle and coordinate shown while four axes move on
// their own: weight, width, corners and slant. No readouts (owner, 2026-12-13): the caption
// names the axes. The line's geometry is in ./curves.js; the strokes are in ./noto-complex.json.
import { shell, fontsReady } from '../../src/shell.js';
import { exportable } from '../../src/export.js';
import { W as FW, H as REEL_H, SAFE, GRID, STAGE, POST, formatOf, guidesOn } from '../../src/frame.js';
import COMPLEX from './noto-complex.json';
import BASIC from './noto-basic.json';
import { parse, fillet, mergeCorners, segLen, trimStart, trimEnd, dot, endTan, startTan } from './curves.js';

const { thumb, panel, reduced } = shell('variable-kanji', { viewer: true });

// Every kanji with a single line: the eight complex ones drawn for the piece, and 67 more from
// the same Noto Sans JP centrelines (scripts/noto-skeleton.mjs), among them the simple ones.
const DATA = { ...BASIC, ...COMPLEX };
// Two frames (owner, 2026-12-17): the reel, 9:16, the kanji inside STAGE; or with ?format=post a
// carousel slide, 3:4 (1080 x 1440), which has no no-go bands, so the kanji keep the reel's side
// margin (35 px) on all four sides.
const FORMAT = formatOf();
const FH = FORMAT === 'post' ? POST.h : REEL_H;
const AREA = FORMAT === 'post' ? { x: 35, y: 35, w: FW - 70, h: FH - 70, cx: FW / 2, cy: FH / 2 } : STAGE;
if (FORMAT === 'post') document.documentElement.dataset.format = 'post';
/** A canvas for the frame, `width` px wide. */
const frameCanvas = (width) => Object.assign(document.createElement('canvas'), { width, height: Math.round((width * FH) / FW) });
const ALL = Object.keys(DATA);
const AXES = [
  { key: 'weight', label: 'Weight', min: 26, max: 110, show: (v) => `${Math.round(v)}` },
  { key: 'width', label: 'Width', min: 70, max: 180, show: (v) => `${Math.round(v)}%` },
  { key: 'corners', label: 'Corners', min: 0, max: 130, show: (v) => `${Math.round(v)}` },
  { key: 'slant', label: 'Slant', min: 0, max: 26, show: (v) => `${v.toFixed(1)}°` },
];
// Colors (owner, 2026-12-13): one family of vibrant pastels, each with a deeper line of its own
// hue, set on black, on white or on another pastel. ground; body (inside the line); blue (its
// edge, centreline, points and handles; the name is the piece's first ink).
const HUES = {
  pink: ['#ffb3c4', '#ff2a5f'], // rose: warmer than post 2's magenta pink (#ff8fcb)
  lilac: ['#c6b6ff', '#6a45ff'],
  sky: ['#a3dcff', '#0a84ff'],
  mint: ['#a3f2cb', '#00a466'],
  peach: ['#ffc3a0', '#ff5418'],
  salmon: ['#ffb4a2', '#ff4b3e'], // pink pulled toward orange (owner, 2026-12-17): apart from post 2
  coral: ['#ffad94', '#ff4a26'],
  // Between rose and salmon at coral's saturation (owner, 2026-12-17).
  'rose-salmon': ['#fda5ab', '#ff3653'],
  'pink-salmon': ['#fea5a6', '#ff384c'],
  'salmon-pink': ['#fea6a0', '#ff3945'],
  // One family round the wheel for the carousel (owner, 2026-12-17: more variety, but cohesive):
  // every body at OKLCH lightness 0.81 and chroma 0.105, every line at 0.64 and 0.2 (or the most
  // sRGB holds), only the hue changing.
  red: ['#fea69f', '#ed4a49'],
  tangerine: ['#f8ad83', '#da6600'],
  lime: ['#b1cd81', '#769c00'],
  jade: ['#81d6aa', '#00a66d'],
  teal: ['#62d6d6', '#00a0a1'],
  azure: ['#79ccfb', '#0097d2'],
  blue: ['#9fc1ff', '#4785ff'],
  indigo: ['#b4baff', '#7977ff'],
  violet: ['#cbb2fb', '#a167f1'],
  orchid: ['#e4aae6', '#c657cd'],
  rose: ['#f7a4c4', '#e34992'],
  apricot: ['#ffbd9c', '#ff5a1f'],
};
const PASTEL = Object.fromEntries(Object.entries(HUES).map(([k, [p]]) => [k, p]));
// Vibrant, bright pastels (owner, 2026-12-20, after the neon set of 2026-12-18): the body sits at the
// lightest OKLCH L from 0.88 down to 0.80 where its hue reaches chroma 0.12, and takes at most 0.14, so
// every ink is light and none (jade, teal) turns neon; the line at its hue's most vivid lightness, kept
// 0.09 below the body and no lower than 0.68. Lighter, softer inks also keep cleaner edges in video,
// whose colour is stored at half size. ?vivid=0 shows the earlier pastels.
const VIVID = new URLSearchParams(location.search).get('vivid') !== '0';
// Reds go darker to reach the chroma and read red, so pink-salmon (post 6, slide 1) is set by hand to
// stay salmon pink: its hue turned a touch toward orange, body at L 0.80, line at L 0.73.
const NEON = { 'pink-salmon': ['#ffa29c', '#ff7a76'] };
const pal = (ground, hue) => {
  if (!VIVID) return { ground, body: HUES[hue][0], blue: HUES[hue][1] };
  if (NEON[hue]) return { ground, body: NEON[hue][0], blue: NEON[hue][1] };
  const bodyL = okFind(HUES[hue][0]);
  return { ground, body: okMax(HUES[hue][0], bodyL, 0.14), blue: okMax(HUES[hue][1], 'cusp', 0.4, 0.68, bodyL - 0.09) };
};
const okCache = new Map();
// hex → the same OKLCH hue at lightness L ('cusp': the hue's most vivid lightness, kept to lo–hi),
// at the most chroma sRGB holds there, up to cap. okFind(hex): the lightest L from 0.88 down to 0.80
// where the hue reaches chroma 0.12.
const okFind = (hex) => okMax(hex, 'find');
function okMax(hex, L, cap = 0.4, lo = 0.62, hi = 0.74) {
  const key = `${hex}|${L}|${cap}|${lo}|${hi}`;
  if (okCache.has(key)) return okCache.get(key);
  const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
  const l_ = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m_ = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s_ = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const A = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_, B = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_;
  const h = Math.atan2(B, A);
  const rgb = (Lx, C) => {
    const a = C * Math.cos(h), bb = C * Math.sin(h);
    const L_ = (Lx + 0.3963377774 * a + 0.2158037573 * bb) ** 3, M_ = (Lx - 0.1055613458 * a - 0.0638541728 * bb) ** 3, S_ = (Lx - 0.0894841775 * a - 1.291485548 * bb) ** 3;
    return [4.0767416621 * L_ - 3.3077115913 * M_ + 0.2309699292 * S_, -1.2684380046 * L_ + 2.6097574011 * M_ - 0.3413193965 * S_, -0.0041960863 * L_ - 0.7034186147 * M_ + 1.707614701 * S_];
  };
  const maxC = (Lx) => { let lo = 0, hi = 0.4; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (rgb(Lx, m).every((v) => v >= 0 && v <= 1)) lo = m; else hi = m; } return lo; };
  if (L === 'find') {
    let x = 0.88;
    while (x > 0.8 && maxC(x) < 0.12) x -= 0.005;
    okCache.set(key, x);
    return x;
  }
  if (L === 'cusp') {
    let best = 0, bl = lo;
    for (let x = 0.3; x < 0.95; x += 0.005) { const c = maxC(x); if (c > best) { best = c; bl = x; } }
    L = Math.min(hi, Math.max(lo, bl));
  }
  const enc = (v) => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
  const out = `#${rgb(L, Math.min(cap, maxC(L))).map((v) => enc(Math.min(1, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`;
  okCache.set(key, out);
  return out;
}
// The coordinates' ink: black on the tags' white for every kanji (owner, 2026-12-18, back from the hue).
const deep = () => '#1c1c1c';
const GROUNDS = {
  'black-pink': pal('#000000', 'pink'),
  'black-mint': pal('#000000', 'mint'),
  'black-lilac': pal('#000000', 'lilac'),
  'black-salmon': pal('#000000', 'salmon'),
  'black-coral': pal('#000000', 'coral'),
  'black-rose-salmon': pal('#000000', 'rose-salmon'),
  'black-pink-salmon': pal('#000000', 'pink-salmon'),
  'black-salmon-pink': pal('#000000', 'salmon-pink'),
  'black-apricot': pal('#000000', 'apricot'),
  'black-peach': pal('#000000', 'peach'),
  'white-sky': pal('#ffffff', 'sky'),
  'white-peach': pal('#ffffff', 'peach'),
  'lilac-pink': pal(PASTEL.lilac, 'pink'),
  'mint-sky': pal(PASTEL.mint, 'sky'),
  'peach-lilac': pal(PASTEL.peach, 'lilac'),
};
const DEFAULT_GROUND = 'black-pink-salmon'; // the hero (owner, 2026-12-17): 線 alone, between rose and salmon at coral's saturation, apart from post 2's pink

// ── Layouts: one, two, four or sixteen kanji ──
// Every kanji fills its cell edge to edge, whatever the axes do, and the cells sit a tight GAP
// apart, so the block reads as one solid grid (owner, 2026-12-13). In one, two and four the
// cells take the width axis as their proportion (narrow to wide), the block as large as the
// stage allows; sixteen keeps square cells, each a step behind its neighbour so the grid shows
// the axes' range at once.
const GAP = 14;
const LAYOUTS = {
  1: { cols: 1, rows: 1, U: 2.4 },
  2: { cols: 1, rows: 2, U: 2, gap: 6 }, // tight, like the grid (owner, 2026-12-17)
  // Four (the hero, owner 2026-12-14): larger, filling the reel's middle 3:4 (the profile tile,
  // y 240 to 1680) less a hair, with a still tighter gap. The cells always fill that box; the width
  // axis moves the gutter instead, so the left column widens as the right one narrows.
  4: { cols: 2, rows: 2, U: 1.6, box: { x: 14, y: 254, w: 1052, h: 1412 }, gap: 6, gutter: true },
  16: { cols: 4, rows: 4, U: 1, tags: false, stagger: 1.3, square: true },
};
// Sets offered in the panel, by count; ?chars= takes any of the kanji above.
const SETS = {
  1: ['線', '曲', '角', '丸', '風', '雲', '音', '字', '書', '筆', '龍'],
  2: ['龍驚', '霧響', '鶴麗', '藍鑑', '龍鶴', '太細', '丸角'],
  4: ['形場起筆', '点線曲直', '太細丸角', '文字言音', '空風雲明'],
  16: ['点線曲直丸角太細一二小多文字言音', '一二小太点線丸角空風雲明立言音文'],
};
// The basic set's meanings, and the complex eight's, for the panel and the caption.
const MEANING = { 書: 'write', 筆: 'brush', 龍: 'dragon', 鶴: 'crane', 霧: 'fog', 麗: 'lovely', 響: 'echo', 藍: 'indigo', 鑑: 'mirror', 驚: 'surprise', 点: 'dot', 線: 'line', 曲: 'curve', 直: 'straight', 丸: 'round', 角: 'corner', 太: 'thick', 細: 'thin', 一: 'one', 二: 'two', 小: 'small', 多: 'many', 文: 'writing', 字: 'character', 言: 'say', 音: 'sound', 空: 'sky', 風: 'wind', 雲: 'cloud', 明: 'bright', 立: 'stand' };
const state = { weight: 46, width: 100, corners: 40, slant: 0, ground: DEFAULT_GROUND, count: 1, chars: '龍驚' };
const charsOf = (v, n) => { const a = [...(v ?? '')].filter((ch) => ch in DATA); return a.length === n ? a.join('') : null; };

// Mergers don't depend on the axes, so each kanji's paths are merged once.
const merged = {};
const mergedOf = (ch) => (merged[ch] ??= mergeCorners(DATA[ch].strokes.map((s) => ({ ...parse(s.d), joined: s.joined.slice() }))));

/** The kanji's paths at axes `ax`'s width and slant (an affine map, exact on cubics), then rounded. */
function strokesAt(ch, ax) {
  const sw = ax.width / 100, sh = Math.tan((ax.slant * Math.PI) / 180);
  const map = (q) => [500 + (q[0] - 500) * sw + (500 - q[1]) * sh, q[1]];
  return mergedOf(ch).map((st) => fillet({ ...st, segs: st.segs.map((s) => ({ c: s.c, p: s.p.map(map) })) }, ax.corners));
}

// ── The frame: 1080 x 1920, the reel's logical pixels ──
// The kanji and their tags stay inside STAGE (x 35 to 1045, y 240 to 1470); only the ground
// runs edge to edge.
const TAG_BOX = { x0: AREA.x + 4, x1: AREA.x + AREA.w - 4, y0: AREA.y + 2, y1: AREA.y + AREA.h - 2 };
// Geist Mono (OFL, fonts/ofl, loaded in style.css) for the coordinates (owner, 2026-12-14: not JetBrains).
const MONO = "'Geist Mono', ui-monospace, SF Mono, Menlo, monospace";
// Each tag's box sits an even TAG_P from the ink of its text on every side: measured, not estimated.
let TAG_P = 0;
const measurer = document.createElement('canvas').getContext('2d');
let metricCache = new Map();
function tagBox(text) {
  const key = `${TAG_F}|${text}`;
  let m = metricCache.get(key);
  if (!m) {
    measurer.font = `${f1(TAG_F)}px ${MONO}`;
    const t = measurer.measureText(text), d = measurer.measureText('0123456789');
    const left = t.actualBoundingBoxLeft, right = t.actualBoundingBoxRight, asc = d.actualBoundingBoxAscent, desc = Math.max(0, d.actualBoundingBoxDescent);
    m = { tw: left + right + 2 * TAG_P, th: asc + desc + 2 * TAG_P, tx: TAG_P + left, ty: TAG_P + asc };
    metricCache.set(key, m);
  }
  return m;
}

let L = null, U = 1;
let TAG_H, TAG_F, HAIR, R_OFF, R_ON, SQ;
function layout() {
  L = LAYOUTS[state.count];
  // ?row (owner, 2026-12-17): two kanji side by side instead of one over the other.
  if (state.count === 2 && ROW) L = { ...L, cols: 2, rows: 1, U: 1.6 };
  // In a 3:4 slide the four fill the slide inside the same margin as the rest.
  if (FORMAT === 'post' && L.box) L = { ...L, box: { x: AREA.x, y: AREA.y, w: AREA.w, h: AREA.h } };
  U = L.U; // marks, tags and hairlines by layout (they were drawn for an em of 270)
  TAG_H = 12.5 * U; TAG_F = 9.3 * U; TAG_P = 2.2 * U; HAIR = 0.9 * U; R_OFF = 2.4 * U; R_ON = 3 * U; SQ = 2.8 * U;
}
/** The cells at axes `ax`: each kanji's box (x, y its top left, w, h), centred in the stage. */
function cellsAt(ax) {
  const { cols, rows } = L;
  if (L.box) {
    const B = L.box, g = L.gap, a = ax.width / 100 + Math.tan((ax.slant * Math.PI) / 180);
    const left = L.gutter ? a / (a + 1 / a) : 0.5; // 0.33 to 0.77 of the width across the axis
    // In a 3:4 slide (owner, 2026-12-17) the gutter moves half as far, 0.42 to 0.64, so no column thins to a sliver.
    const left2 = FORMAT === 'post' ? 0.5 + (left - 0.5) / 2 : left;
    const ws = [left2 * (B.w - g), (1 - left2) * (B.w - g)], h = (B.h - g) / 2;
    return [0, 1, 2, 3].map((k) => {
      const c = k % 2, r = k >> 1;
      return { x: B.x + (c ? ws[0] + g : 0), y: B.y + r * (h + g), w: ws[c], h, c, r };
    });
  }
  const G = L.gap ?? GAP;
  const aw = (AREA.w - (cols - 1) * G) / cols, ah = (AREA.h - (rows - 1) * G) / rows;
  // The cell's proportion: the width axis, plus the slant's lean.
  const a = L.square ? 1 : ax.width / 100 + Math.tan((ax.slant * Math.PI) / 180);
  // A soft minimum: where the cell stops being limited by the height and starts being limited by
  // the width, a hard min would turn its growth off in one frame, a visible jolt.
  const softMin = (p, q, k = 60) => (p + q - Math.sqrt((p - q) ** 2 + k * k)) / 2;
  const h = softMin(ah, aw / a), w = h * a;
  const bw = cols * w + (cols - 1) * G, bh = rows * h + (rows - 1) * G;
  const x0 = AREA.cx - bw / 2, y0 = AREA.cy - bh / 2;
  return Array.from({ length: cols * rows }, (_, k) => {
    const c = k % cols, r = Math.floor(k / cols);
    return { x: x0 + c * (w + G), y: y0 + r * (h + G), w, h, c, r };
  });
}
/** Where a cell is in the grid, for the stagger (no axes needed). */
const placeOf = (k) => ({ c: k % L.cols, r: Math.floor(k / L.cols) });

/** The box the strokes' ink covers, drawn at scale sx, sy and a weight of hw either side. */
function inkBox(strokes, sx, sy, hw) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x, y) => { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; };
  for (const st of strokes) for (const sg of st.segs) {
    const P = sg.p;
    for (let i = 0; i <= 8; i++) {
      const t = i / 8, u = 1 - t;
      let x, y, dx, dy;
      if (sg.c) {
        x = u * u * u * P[0][0] + 3 * u * u * t * P[1][0] + 3 * u * t * t * P[2][0] + t * t * t * P[3][0];
        y = u * u * u * P[0][1] + 3 * u * u * t * P[1][1] + 3 * u * t * t * P[2][1] + t * t * t * P[3][1];
        dx = 3 * u * u * (P[1][0] - P[0][0]) + 6 * u * t * (P[2][0] - P[1][0]) + 3 * t * t * (P[3][0] - P[2][0]);
        dy = 3 * u * u * (P[1][1] - P[0][1]) + 6 * u * t * (P[2][1] - P[1][1]) + 3 * t * t * (P[3][1] - P[2][1]);
      } else {
        x = u * P[0][0] + t * P[1][0]; y = u * P[0][1] + t * P[1][1];
        dx = P[1][0] - P[0][0]; dy = P[1][1] - P[0][1];
      }
      x *= sx; y *= sy; dx *= sx; dy *= sy;
      const n = Math.hypot(dx, dy);
      if (n < 1e-9) { add(x, y); continue; }
      const nx = (-dy / n) * hw, ny = (dx / n) * hw;
      add(x + nx, y + ny); add(x - nx, y - ny);
    }
  }
  return { x0, y0, x1, y1 };
}
/** The scale and offset that set the strokes' ink exactly in `cell`, at a weight of W px. */
function fitTo(strokes, cell, W) {
  const hw = W / 2;
  const c = inkBox(strokes, 1, 1, 0);
  const ex = c.x1 - c.x0, ey = c.y1 - c.y0;
  // A flat kanji (一) has next to no height: that side takes the other's scale and the kanji
  // sits in the middle of its cell.
  const flatX = ex < 250, flatY = ey < 250;
  let sx = cell.w / Math.max(ex, 1), sy = cell.h / Math.max(ey, 1);
  for (let i = 0; i < 3; i++) { // the weight adds to the ink a little unevenly: correct a few times
    if (flatY) sy = sx; if (flatX) sx = sy;
    const b = inkBox(strokes, sx, sy, hw);
    if (!flatX) sx = Math.max(0.01, cell.w - (b.x1 - b.x0 - sx * ex)) / ex;
    if (!flatY) sy = Math.max(0.01, cell.h - (b.y1 - b.y0 - sy * ey)) / ey;
  }
  if (flatY) sy = sx; if (flatX) sx = sy;
  const b = inkBox(strokes, sx, sy, hw);
  return { sx, sy, ox: cell.x + (cell.w - (b.x1 - b.x0)) / 2 - b.x0, oy: cell.y + (cell.h - (b.y1 - b.y0)) / 2 - b.y0 };
}

const stage = document.getElementById('stage');
const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
svg.setAttribute('class', 'poster');
svg.setAttribute('viewBox', `0 0 ${FW} ${FH}`);
svg.setAttribute('role', 'img');
const ariaLabel = () => `Kanji, ${[...state.chars].join(' ')}, drawn as single lines with their points and coordinates, while weight, width, corners and slant change`;
stage.append(svg);

let shown = new Map(); // tag key → side, kept from frame to frame so tags hold still

/**
 * Everything one frame draws, at the current axes: the paths, the points, the tags (placed
 * against `prior`, the sides from the frame before). Drawn by toSVG (the page)
 * or toCanvas (exports), so both show the same frame.
 */
function scene(prior) {
  const c = GROUNDS[state.ground];
  const e = 1.1 * U;
  const body = [], inner = [], offs = [], ons = [], hits = [], lines = [];
  const tags = []; // { key, x, y, q, pri }
  const cells = cellsAt(state);
  [...state.chars].forEach((ch, k) => {
    const cell = cells[k], ax = axesFor(k), col = inkOf(k, c);
    let centre = '', handles = '';
    // The weight in px follows the cell's size; the drawing is then scaled to fill the cell.
    const W = ax.weight * (Math.min(cell.w, cell.h) / 1000);
    const strokes = strokesAt(ch, ax);
    const { sx, sy, ox, oy } = fitTo(strokes, cell, W);
    const k1 = Math.sqrt(sx * sy);
    const px = (q) => [ox + q[0] * sx, oy + q[1] * sy];
    const P = (q) => { const p = px(q); return `${p[0].toFixed(1)} ${p[1].toFixed(1)}`; };
    hits.push({ x: cell.x, y: cell.y, w: cell.w, h: cell.h });
    strokes.forEach((st, si) => {
      const segs = st.segs;
      const d = (list, closed) => {
        let out = `M${P(list[0].p[0])}`;
        for (const sg of list) out += sg.c ? `C${P(sg.p[1])} ${P(sg.p[2])} ${P(sg.p[3])}` : `L${P(sg.p[1])}`;
        return closed ? `${out}Z` : out;
      };
      const full = d(segs, st.closed);
      body.push({ d: full, w: W, col: col.blue });
      centre += full;
      // The inside of the edge: free flat ends drawn back by the edge's width.
      let inSegs = segs;
      if (!st.closed) {
        const t = e / k1;
        inSegs = segs.slice();
        if (!st.joined[0] && segLen(inSegs[0]) > t * 2) inSegs[0] = trimStart(inSegs[0], t);
        if (!st.joined[1] && segLen(inSegs.at(-1)) > t * 2) inSegs[inSegs.length - 1] = trimEnd(inSegs.at(-1), t);
      }
      inner.push({ d: d(inSegs, st.closed), w: Math.max(0, W - 2 * e), col: col.body });
      const tagged = L.tags !== false;
      segs.forEach((sg, j) => {
        if (!sg.c) return;
        handles += `M${P(sg.p[0])}L${P(sg.p[1])}M${P(sg.p[3])}L${P(sg.p[2])}`;
        [sg.p[1], sg.p[2]].forEach((hq, h) => {
          const p = px(hq);
          offs.push({ p, col: col.blue });
          if (tagged) tags.push({ key: `${k}.${si}.h${j}.${h}`, x: p[0], y: p[1], q: hq, pri: 1, ink: deep(col.blue) });
        });
      });
      const nodes = [segs[0].p[0], ...segs.map((sg) => sg.p.at(-1))];
      const count = st.closed ? nodes.length - 1 : nodes.length;
      for (let i = 0; i < count; i++) {
        const before = i > 0 ? segs[i - 1] : st.closed ? segs.at(-1) : null;
        const after = i < segs.length ? segs[i] : st.closed ? segs[0] : null;
        const smooth = before && after && dot(endTan(before), startTan(after)) > Math.cos((3 * Math.PI) / 180);
        const p = px(nodes[i]);
        ons.push({ p, smooth, col: col.blue });
        if (tagged) tags.push({ key: `${k}.${si}.n${i}`, x: p[0], y: p[1], q: nodes[i], pri: 0, ink: deep(col.blue) });
      }
    });
    lines.push({ d: centre + handles, col: col.blue });
  });
  const { placed, next } = labels(tags, prior);
  return { c, e, body, inner, lines, offs, ons, placed, next, hits };
}

const f1 = (v) => v.toFixed(1);

function toSVG(sc) {
  const { c } = sc;
  const attrs = 'fill="none" stroke-linecap="butt" stroke-linejoin="miter" stroke-miterlimit="4"';
  const offs = sc.offs.map(({ p, col }) => `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${f1(R_OFF)}" fill="${col}"/>`).join('');
  const ons = sc.ons.map(({ p, smooth, col }) => (smooth
    ? `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${f1(R_ON)}" stroke="${col}"/>`
    : `<rect x="${f1(p[0] - SQ)}" y="${f1(p[1] - SQ)}" width="${f1(2 * SQ)}" height="${f1(2 * SQ)}" stroke="${col}"/>`)).join('');
  const tags = sc.placed.map(({ sx, sy, tw, th, tx, ty, text, ink }) =>
    `<g transform="translate(${f1(sx)} ${f1(sy)})"><rect width="${f1(tw)}" height="${f1(th)}" fill="#ffffff"/><text x="${f1(tx)}" y="${f1(ty)}" fill="${ink}" font-family="${MONO.replace(/"/g, '')}" font-size="${f1(TAG_F)}">${text}</text></g>`).join('');
  const guides = !guidesOn() || FORMAT === 'post' ? '' :
    `<g fill="rgba(255,0,80,0.18)"><rect width="${FW}" height="${SAFE.top}"/><rect y="${FH - SAFE.bottom}" width="${FW}" height="${SAFE.bottom}"/>` +
    `<rect y="${SAFE.top}" width="${SAFE.left}" height="${FH - SAFE.top - SAFE.bottom}"/><rect x="${FW - SAFE.right}" y="${SAFE.top}" width="${SAFE.right}" height="${FH - SAFE.top - SAFE.bottom}"/></g>` +
    `<g fill="none" stroke-width="3" stroke-dasharray="12 10"><rect x="${GRID.x + 1.5}" y="${GRID.y}" width="${GRID.w - 3}" height="${GRID.h}" stroke="rgba(0,120,255,0.9)"/>` +
    `<rect x="${STAGE.x}" y="${STAGE.y}" width="${STAGE.w}" height="${STAGE.h}" stroke="rgba(0,170,90,0.9)"/></g>`;
  svg.setAttribute('aria-label', ariaLabel());
  svg.innerHTML =
    `<rect width="${FW}" height="${FH}" fill="${c.ground}"/>` +
    `<g ${attrs}>${sc.body.map((b) => `<path d="${b.d}" stroke="${b.col}" stroke-width="${b.w.toFixed(2)}"/>`).join('')}</g>` +
    `<g ${attrs}>${sc.inner.map((b) => (b.w > 0 ? `<path d="${b.d}" stroke="${b.col}" stroke-width="${b.w.toFixed(2)}"/>` : '')).join('')}</g>` +
    sc.lines.map((l) => `<path d="${l.d}" fill="none" stroke="${l.col}" stroke-width="${f1(HAIR)}"/>`).join('') +
    `<g>${offs}</g>` +
    `<g fill="#ffffff" stroke-width="${f1(HAIR)}">${ons}</g>` +
    tags + guides;
}

/** The same frame on a canvas `size` px wide and 9:16: the SVG's drawing, element by element. */
function toCanvas(sc, size) {
  const { c } = sc;
  const cv = frameCanvas(size);
  const g = cv.getContext('2d');
  g.scale(size / FW, size / FW);
  g.fillStyle = c.ground;
  g.fillRect(0, 0, FW, FH);
  g.lineCap = 'butt';
  g.lineJoin = 'miter';
  g.miterLimit = 4;
  const strokeAll = (list) => {
    for (const { d, w, col } of list) if (w > 0) (g.strokeStyle = col), (g.lineWidth = +w.toFixed(2)), g.stroke(new Path2D(d));
  };
  strokeAll(sc.body);
  strokeAll(sc.inner);
  strokeAll(sc.lines.filter((l) => l.d).map((l) => ({ ...l, w: +f1(HAIR) })));
  const r1 = (v) => +f1(v);
  for (const { p, col } of sc.offs) { g.fillStyle = col; g.beginPath(); g.arc(r1(p[0]), r1(p[1]), r1(R_OFF), 0, Math.PI * 2); g.fill(); }
  g.lineWidth = +f1(HAIR);
  for (const { p, smooth, col } of sc.ons) {
    g.strokeStyle = col;
    g.beginPath();
    if (smooth) g.arc(r1(p[0]), r1(p[1]), r1(R_ON), 0, Math.PI * 2);
    else g.rect(r1(p[0] - SQ), r1(p[1] - SQ), r1(2 * SQ), r1(2 * SQ));
    g.fillStyle = '#ffffff';
    g.fill();
    g.stroke();
  }
  g.textBaseline = 'alphabetic';
  g.font = `${f1(TAG_F)}px ${MONO}`;
  for (const { sx, sy, tw, th, tx, ty, text, ink, alpha = 1 } of sc.placed) {
    const x = r1(sx), y = r1(sy);
    g.globalAlpha = alpha;
    g.fillStyle = '#ffffff';
    g.fillRect(x, y, r1(tw), r1(th));
    g.fillStyle = ink;
    g.fillText(text, x + r1(tx), y + r1(ty));
  }
  g.globalAlpha = 1;
  g.textAlign = 'left';
  return cv;
}

function render() {
  let sc;
  if (sides && L.tags !== false) {
    // Settled: the page draws the export's frame, its tags gliding between sides.
    const i = ((Math.floor(clock() * FPS + 1e-6) % N) + N) % N;
    HIST = [];
    for (let d = -EASE_K; d <= EASE_K; d++) HIST.push([sides[(((i + d) % N) + N) % N], EASE_K + 1 - Math.abs(d)]);
    sc = scene(sides[(i - 1 + N) % N]);
    HIST = null;
  } else {
    sc = scene(shown);
    shown = sc.next;
  }
  lastScene = sc;
  toSVG(sc);
}
/** New points: the tags start afresh, then settle over the loop in the background. */
let settling = 0;
function restart() {
  shown = new Map(); sides = null; MEMBERS = null;
  clearTimeout(settling);
  if (thumb || L.tags === false) return;
  settling = setTimeout(() => { const t0 = performance.now(); settle(); window.__settleMs = performance.now() - t0; render(); }, 250);
}

/**
 * Coordinates in Noto's units (x across, y up from the baseline) as tags beside their
 * points, on both kanji at once. A tag keeps its side from the last frame (`prior`) while it
 * stays clear; then points before handles; a tag that would cover another is left out.
 */
// For exports: the frames' sides around the one being drawn, with weights (see frameAt).
let HIST = null;
// The tags shown for the whole loop (set by settle): each one always drawn, so a tag moves to a new
// side but never fades out and back in somewhere else (owner, 2026-12-18). null: every tag that fits.
let MEMBERS = null;
const CROWDED = new Set(); // members that found no clear side in some frame
function labels(tags, prior) {
  const TH = tagBox('0').th, pad = 1.5 * U, placed = [], boxes = [], next = new Map();
  const B = L.box ? { x0: L.box.x + 2, x1: L.box.x + L.box.w - 2, y0: L.box.y + 2, y1: L.box.y + L.box.h - 2 } : TAG_BOX;
  const clear = (sx, sy, tw) => sx > B.x0 && sy > B.y0 && sx + tw < B.x1 && sy + TH < B.y1 &&
    !boxes.some(([x, y, w]) => sx < x + w + pad && sx + tw + pad > x && sy < y + TH + pad && sy + TH + pad > y);
  if (MEMBERS) tags = tags.filter((t) => MEMBERS.has(t.key));
  tags.sort((a, b) => (prior.has(b.key) - prior.has(a.key)) || a.pri - b.pri);
  // When no side is clear, a member still takes one: the side that overlaps least, inside the box.
  const cost = (sx, sy, tw) => (sx < B.x0 || sy < B.y0 || sx + tw > B.x1 || sy + TH > B.y1 ? 1e9 : 0) +
    boxes.reduce((s, [x, y, w]) => s + Math.max(0, Math.min(sx + tw, x + w) - Math.max(sx, x)) * Math.max(0, Math.min(sy + TH, y + TH) - Math.max(sy, y)), 0);
  for (const t of tags) {
    const text = `${Math.round(t.q[0])}.${Math.round(880 - t.q[1])}`;
    const { tw, th, tx, ty } = tagBox(text);
    const a = 5 * U, b = 3 * U;
    const sides = [[a, -TH - b], [a, b], [-tw - a, -TH - b], [-tw - a, b]];
    const prev = prior.get(t.key);
    const order = prev != null ? [prev, 0, 1, 2, 3].filter((v, i, a) => a.indexOf(v) === i) : [0, 1, 2, 3];
    let side = order.find((i) => clear(t.x + sides[i][0], t.y + sides[i][1], tw));
    if (side == null && MEMBERS) side = order.reduce((m, i) => (cost(t.x + sides[i][0], t.y + sides[i][1], tw) < cost(t.x + sides[m][0], t.y + sides[m][1], tw) ? i : m), order[0]);
    if (side != null && MEMBERS && cost(t.x + sides[side][0], t.y + sides[side][1], tw) > 0) CROWDED.add(t.key);
    if (side != null) {
      const sx = t.x + sides[side][0], sy = t.y + sides[side][1];
      boxes.push([sx, sy, tw]);
      next.set(t.key, side);
      if (!HIST) placed.push({ sx, sy, tw, th, tx, ty, text, ink: t.ink, alpha: 1 });
    }
    if (HIST) {
      // Eased: the tag sits at the weighted mean of its sides over the frames around this one,
      // and shows in proportion to how many of them placed it, so a change of side is a glide
      // and a tag fades in and out instead of popping.
      let w = 0, on = 0, ox = 0, oy = 0;
      for (const [m, k] of HIST) {
        w += k;
        const v = m.get(t.key);
        if (v == null) continue;
        on += k; ox += k * sides[v][0]; oy += k * sides[v][1];
      }
      if (on / w > 0.02) placed.push({ sx: t.x + ox / on, sy: t.y + oy / on, tw, th, tx, ty, text, ink: t.ink, alpha: Math.min(1, on / w) });
    }
  }
  return { placed, next };
}

// ── Motion: each axis swings on its own period ──
// The periods divide one loop of 39 s (6, 4, 5 and 3 swings), so the piece at 39 s is the
// piece at 0 and a recording loops without a seam (they were 6.4, 10.2, 8.2 and 12.6 s).
// ?pace= runs the whole loop faster (owner, 2026-12-14: quicker between the axes' states, eased in
// and out): 1.5 or 2 or 3 times, so one loop is 26, 19.5 or 13 s, still a whole number of frames.
const PACE = { '1.5': 1.5, 2: 2, 3: 3 }[new URLSearchParams(location.search).get('pace')] ?? 1;
const LOOP = 39 / PACE;
const FPS = 60, N = LOOP * FPS;
// Tags ease over the 25 frames around each (0.4 s), weighted 1 2 … 13 … 2 1, so a change of side is a
// visible glide.
const EASE_K = 12;
let sides = null;
// ?ease= shapes each swing between its extremes; without it the swing is a plain cosine.
//   inout  lingers at each extreme and crosses quickly between (cubic, both ends)
//   out    leaves an extreme quickly and settles softly into the next (cubic out, each way)
//   in     eases away from an extreme and arrives crisply (cubic in, each way)
//   out-more  ease out, stronger, with a short wind-up: the post
//   quint  in and out, steeper: holds longer at each extreme and crosses faster (quintic)
//   expo   in and out, steepest: nearly still, then a quick dash (exponential)
//   back   in and out with a little anticipation and overshoot at each end (back, 1.70158)
//   back-quick  the same packed into the middle half of each swing: a hold, then a quick snap
// Every curve maps 0 to 0 and 1 to 1 on each half swing, so the periods, and the loop, are unchanged.
const C2 = 1.70158 * 1.525;
/** A CSS cubic-bezier(x1, y1, x2, y2) as a function of x, solved by bisection. */
function bezier(x1, y1, x2, y2) {
  const B = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return (x) => {
    let lo = 0, hi = 1;
    for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (B(x1, x2, m) < x) lo = m; else hi = m; }
    return B(y1, y2, (lo + hi) / 2);
  };
}
const quick = (f, k) => (x) => f(Math.min(1, Math.max(0, (x - (1 - k) / 2) / k)));
const back = (x) => (x < 0.5 ? ((2 * x) ** 2 * ((C2 + 1) * 2 * x - C2)) / 2 : ((2 * x - 2) ** 2 * ((C2 + 1) * (2 * x - 2) + C2) + 2) / 2);
const EASES = {
  inout: (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2),
  out: (x) => 1 - (1 - x) ** 3,
  // Soft (owner, 2026-12-14): quadratic in and out, the gentlest ease that still holds a moment.
  soft: (x) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2),
  // The post (owner, 2026-12-10): ease out, a step stronger, cubic-bezier(0.2, 0, 0, 1). A plain
  // quintic out leaves each extreme at full speed in one frame, a jolt; this winds up over the
  // first tenth of the swing, darts, and settles longer than the cubic out.
  'out-more': bezier(0.2, 0, 0, 1),
  in: (x) => x ** 3,
  quint: (x) => (x < 0.5 ? 16 * x ** 5 : 1 - (-2 * x + 2) ** 5 / 2),
  expo: (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 2 ** (20 * x - 10) / 2 : (2 - 2 ** (-20 * x + 10)) / 2),
  back,
  'back-quick': quick(back, 0.5),
};
const EASE = EASES[new URLSearchParams(location.search).get('ease')];
// A back ease runs past its ends (about a tenth): the swing is drawn in a little from each
// extreme so the overshoot lands on the axis's own limit instead of past it.
const OVER = EASE ? Math.max(0, ...Array.from({ length: 401 }, (_, i) => -EASE(i / 400))) : 0;
const wave = (t, period, phase) => {
  if (!EASE) return 0.5 - 0.5 * Math.cos((2 * Math.PI * t) / period + phase);
  // The same swing as the cosine's (it starts where that one does), run as two half swings.
  const p = ((t / period + phase / (2 * Math.PI)) % 1 + 1) % 1;
  return ((p < 0.5 ? EASE(p * 2) : 1 - EASE(p * 2 - 1)) + OVER) / (1 + 2 * OVER);
};
// ?vary=<n> (owner, 2026-12-17): each kanji takes the axes in a slightly different order: its
// weight, corners and slant swing on the same periods from other phases (so the loop still closes),
// kanji k in a slide taking order (k + n) mod 4. The width is the frame's, shared, so the cells
// still fill the block.
const ORDERS = [
  { w: 0.9, c: 1.3, s: 0 }, // the hero's
  { w: 0.9 + 2.1, c: 1.3 + 1.6, s: 3.1 },
  { w: 0.9 + 4.2, c: 1.3 + 3.1, s: 1.6 },
  { w: 0.9 + 1.0, c: 1.3 + 4.7, s: 4.7 },
];
function axesAt(t, o = ORDERS[0]) {
  const u = wave(t, LOOP / 4, 2.4);
  const ax = {
    // Never thinner than 26 (owner, 2026-12-14: not so thin).
    weight: 26 + 84 * wave(t, LOOP / 6, o.w),
    width: 70 + 110 * u,
    // Corners swing slower than the rest (twice a loop) on a plain cosine, never eased harder:
    // rounding reshapes every turn of the line, so it reads best as one slow, even change.
    corners: 130 * (0.5 - 0.5 * Math.cos((4 * Math.PI * t) / LOOP + o.c)),
    // Slant gives way as the letters widen, so the widest stays inside the frame's stage.
    // (a smooth curve, not a hard cap, so the slant never jolts as it gives way)
    slant: 26 * wave(t, LOOP / 3, o.s) * (1 - u ** 3),
  };
  return ax;
}
let T = 0;
function at(t) {
  T = t;
  Object.assign(state, axesAt(t));
}
/** Kanji k's axes: the frame's, or in a staggered grid a moment behind, by its place. */
function axesFor(k) {
  if (VARY != null && !L.stagger) return axesAt(T, ORDERS[(k + VARY) % ORDERS.length]);
  if (!L.stagger) return state;
  const { c, r } = placeOf(k);
  return axesAt(T - (c + r) * L.stagger);
}

// ?ground=, ?count=1|2|4|16, ?chars= (that many kanji) and ?at=<seconds> (opens paused at that
// moment) come from the URL; ?pair= is the old name for two.
const q = new URLSearchParams(location.search);
const ROW = q.has('row');
const VARY = q.has('vary') ? Math.max(0, Math.round(+q.get('vary')) || 0) : null;
// ?inks=<hue>,<hue>,… (owner, 2026-12-17): a colour of its own for each kanji, in turn, on the ground's ground.
const INKS = (q.get('inks') ?? '').split(',').filter((h) => h in HUES);
const inkOf = (k, c) => (INKS.length ? pal(c.ground, INKS[k % INKS.length]) : c);
if (q.get('ground') in GROUNDS) state.ground = q.get('ground');
if (q.get('count') in LAYOUTS) state.count = +q.get('count');
state.chars = charsOf(q.get('chars') ?? q.get('pair'), state.count) ?? SETS[state.count][0];
const atParam = q.has('at') && Number.isFinite(+q.get('at')) ? +q.get('at') : null;
function remember() {
  if (thumb) return;
  const url = new URL(location.href);
  for (const k of ['ground', 'pair', 'count', 'chars']) url.searchParams.delete(k);
  if (state.ground !== DEFAULT_GROUND) url.searchParams.set('ground', state.ground);
  if (state.count !== 1) url.searchParams.set('count', state.count);
  if (state.chars !== SETS[state.count][0]) url.searchParams.set('chars', state.chars);
  history.replaceState(null, '', url);
}
layout();

const HERO = 23.4; // the gallery still: weight 61, width 115%, corners 48, slant 9°
let playing = !reduced && !thumb && atParam == null, base = atParam ?? 3.2, mark = performance.now();
const clock = () => (playing ? base + (performance.now() - mark) / 1000 : base);
const setPlaying = (p) => { base = clock(); mark = performance.now(); playing = p; };
let lastScene = null;
const draw = () => { at(clock()); render(); };

if (thumb) {
  base = atParam ?? HERO;
  draw(); // marked rendered once the tags' face has loaded (below)
} else {
  const loop = () => { if (playing) draw(); requestAnimationFrame(loop); };
  draw();
  requestAnimationFrame(loop);
}

addEventListener('keydown', (e) => {
  if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
  if (e.key === ' ') { e.preventDefault(); setPlaying(!playing); }
});

// ── The tool, on the page itself ──
// Click a kanji to step it to the next one (shift: the one before).
const toFrame = (ev) => {
  const r = svg.getBoundingClientRect();
  return [((ev.clientX - r.left) / r.width) * FW, ((ev.clientY - r.top) / r.height) * FH];
};
const hitAt = ([x, y]) => (lastScene?.hits ?? []).findIndex((h) => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h);
if (!thumb) {
  svg.addEventListener('pointerdown', (ev) => {
    const k = hitAt(toFrame(ev));
    if (k < 0) return;
    const list = [...state.chars], at0 = ALL.indexOf(list[k]);
    list[k] = ALL[(at0 + (ev.shiftKey ? -1 : 1) + ALL.length) % ALL.length];
    state.chars = list.join('');
    restart();
    remember(); render();
  });
  svg.addEventListener('pointermove', (ev) => { svg.style.cursor = hitAt(toFrame(ev)) >= 0 ? 'pointer' : ''; });
}

const setsFor = (n) => [...new Set([...SETS[n], state.count === n ? state.chars : SETS[n][0]])];
const controls = () =>
  panel.controls(
    [
      { key: 'count', label: 'Kanji', value: String(state.count), options: Object.keys(LAYOUTS).map((n) => ({ value: n, label: n })) },
      { key: 'chars', label: 'Set', value: state.chars, options: setsFor(state.count).map((p) => ({ value: p, label: state.count > 4 ? `${[...p].slice(0, 4).join('')}…` : [...p].join(' ') })) },
      { key: 'ground', label: 'Color', value: state.ground, options: Object.entries(GROUNDS).map(([k, v]) => ({ value: k, swatch: [v.ground, v.body] })) },
      { label: 'Play or pause (space)', action: () => setPlaying(!playing) },
    ],
    (key, value) => {
      if (key === 'count') { state.count = +value; state.chars = SETS[state.count][0]; layout(); controls(); }
      else state[key] = value;
      if (key !== 'ground') restart(); // new points: tags start afresh and settle again
      remember();
      render(); // at once, without waiting for the next frame
    },
  );
controls();

// ── Share and export ──
// The tags keep their sides from frame to frame, so a frame depends on the frames before it.
// For exports the loop is played once at FPS to settle, then again to record every frame's
// sides; frame i is placed against frame i − 1's, so any `t` draws the same frame every time
// and the last frame leads into the first.
function settle() {
  const keep = { weight: state.weight, width: state.width, corners: state.corners, slant: state.slant };
  let prior = new Map();
  const pass = () => Array.from({ length: N }, (_, i) => { at(i / FPS); prior = scene(prior).next; return prior; });
  const repeat = () => {
    for (let k = 0; k < 4; k++) { // until the loop repeats itself
      at(0);
      const again = scene(sides[N - 1]).next;
      if ([...again].every(([key, v]) => sides[0].get(key) === v) && again.size === sides[0].size) break;
      sides = pass();
    }
  };
  MEMBERS = null;
  pass();
  sides = pass();
  repeat();
  // The members: every tag that fits for at least half the loop. Then the loop again with only
  // them, each one always placed, so none comes and goes.
  const count = new Map();
  for (const m of sides) for (const key of m.keys()) count.set(key, (count.get(key) ?? 0) + 1);
  MEMBERS = new Set([...count].filter(([, n]) => n >= N / 2).map(([key]) => key));
  // A member that ever has to sit on another tag leaves the set, until none does.
  for (let k = 0; k < 6; k++) {
    CROWDED.clear();
    prior = new Map();
    pass();
    sides = pass();
    repeat();
    if (!CROWDED.size) break;
    for (const key of CROWDED) MEMBERS.delete(key);
  }
  Object.assign(state, keep);
}
function frameAt(t, size) {
  // Without tags there are no sides to settle.
  if (!sides) { if (L.tags === false) sides = Array.from({ length: N }, () => new Map()); else settle(); }
  const keep = { weight: state.weight, width: state.width, corners: state.corners, slant: state.slant };
  const f = t * FPS, i = Math.round(f);
  const prior = Math.abs(f - i) < 1e-6 ? sides[(((i - 1) % N) + N) % N] : sides[((Math.floor(f) % N) + N) % N];
  at(t);
  const c = ((Math.floor(f + 1e-6) % N) + N) % N;
  HIST = [];
  for (let d = -EASE_K; d <= EASE_K; d++) HIST.push([sides[(((c + d) % N) + N) % N], EASE_K + 1 - Math.abs(d)]);
  const cv = toCanvas(scene(prior), size);
  HIST = null;
  Object.assign(state, keep);
  return cv;
}

panel.share({
  caption: () => {
    // Post 6 is the carousel (owner, 2026-12-17): its caption on every page, since the gallery
    // reads it from the piece's default one.
    return [
      'An exploration of one line. 線 means line, and here it and thirteen other kanji, from 太 (thick) and 細 (thin) to 龍 (dragon) and 鶴 (crane), are each drawn as a single continuous stroke. Their weight, width, corners and slant change on separate rhythms, each in its own order and colour.',
      '',
      'Type: an experimental variable single-line kanji, drawn on the centrelines of Noto Sans JP by @googlefonts',
      'Coordinates: Geist Mono by @vercel',
    ].join('\n');
  },
  note: FORMAT === 'post' ? '2160 x 2880 png' : '2160 x 3840 png',
  exportImage: async () => {
    const cv = frameAt(clock(), 2160);
    return { blob: await new Promise((r) => cv.toBlob(r, 'image/png')), name: `variable-kanji-${state.chars}-${state.ground}.png` };
  },
});

await fontsReady(`${f1(TAG_F)}px ${MONO}`).catch(() => {});
// Measured again in the real face, now it has loaded.
metricCache = new Map();
restart();
render();
if (thumb) document.documentElement.dataset.rendered = String(Date.now());
exportable({ loop: LOOP, fps: FPS, render: frameAt });
