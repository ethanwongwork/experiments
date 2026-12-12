// 4 Variable Kanji. Two kanji (龍 over 驚 by default, ?pair= for others), each drawn as one
// custom single line, with every point, handle and coordinate shown while four axes move on
// their own: weight, width, corners and slant. The axes are readouts on the canvas, not
// controls. The line's geometry is in ./curves.js; the strokes are in ./noto-complex.json.
import '@fontsource-variable/jetbrains-mono';
import { shell, fontsReady } from '../../src/shell.js';
import { exportable } from '../../src/export.js';
import { W as FW, H as FH, SAFE, GRID, STAGE, reelCanvas, guidesOn } from '../../src/frame.js';
import DATA from './noto-complex.json';
import { parse, fillet, mergeCorners, segLen, trimStart, trimEnd, dot, endTan, startTan } from './curves.js';

const { thumb, panel, reduced } = shell('variable-kanji', { viewer: true });

// The kanji the strokes are drawn for, with what each means (for the caption).
const MEANING = { 龍: 'dragon', 鶴: 'crane', 霧: 'fog', 麗: 'lovely', 響: 'echo', 藍: 'indigo', 鑑: 'mirror', 驚: 'surprise' };
// Pairs offered in the panel; ?pair= takes any two of the eight.
const PAIRS = ['龍驚', '霧響', '鶴麗', '藍鑑', '龍鶴'];
const pairOf = (v) => { const a = [...(v ?? '')]; return a.length === 2 && a.every((ch) => ch in DATA) ? a.join('') : null; };
const AXES = [
  { key: 'weight', label: 'Weight', min: 8, max: 110, show: (v) => `${Math.round(v)}` },
  { key: 'width', label: 'Width', min: 70, max: 180, show: (v) => `${Math.round(v)}%` },
  { key: 'corners', label: 'Corners', min: 0, max: 130, show: (v) => `${Math.round(v)}` },
  { key: 'slant', label: 'Slant', min: 0, max: 26, show: (v) => `${v.toFixed(1)}°` },
];
const GROUNDS = {
  chartreuse: { ground: '#dcfa00', ink: '#1c1c1c', body: '#f6f4ea', blue: '#0030ff' },
  black: { ground: '#0c0c0c', ink: '#efece2', body: '#efece2', blue: '#2f5bff' },
};
const state = { weight: 46, width: 100, corners: 40, slant: 0, ground: 'chartreuse', pair: '龍驚' };

// Mergers don't depend on the axes, so each kanji's paths are merged once.
const merged = {};
const mergedOf = (ch) => (merged[ch] ??= mergeCorners(DATA[ch].strokes.map((s) => ({ ...parse(s.d), joined: s.joined.slice() }))));

/** The kanji's paths at the current width and slant (an affine map, exact on cubics), then rounded. */
function strokesAt(ch) {
  const sw = state.width / 100, sh = Math.tan((state.slant * Math.PI) / 180);
  const map = (q) => [500 + (q[0] - 500) * sw + (500 - q[1]) * sh, q[1]];
  return mergedOf(ch).map((st) => fillet({ ...st, segs: st.segs.map((s) => ({ c: s.c, p: s.p.map(map) })) }, state.corners));
}

// ── The frame: 1080 x 1920, the reel's logical pixels ──
// The piece sits in the frame: the pair, its tags and the readouts stay inside STAGE
// (x 35 to 1045, y 240 to 1470); only the ground runs edge to edge. The two kanji stand one
// over the other above the readouts, with a clear band between them (owner, 2026-11-30: the
// controls read as their own row, apart from the characters). Their ink runs from -6 to 1004
// in the em's 1000 units, so with a gap of 2% between them the stack is 2.03 em: an em of
// 530 px, ink from y 241 to 1317, tags kept above y 1336, ~60 px clear of the readouts' type.
// Width 70 to 180% (slant giving way as the letters widen) keeps every one of the eight kanji
// within x 49 to 1022 over the whole loop.
const G = 530; // each kanji's em in px
const PITCH = 1.02 * G; // from the top kanji's em to the bottom one's
const CX = STAGE.cx;
const OX = CX - G / 2;
const OY = STAGE.y + 4;
const S = G / 1000;
const U = G / 270; // marks, tags and hairlines grow with the em (they were drawn for an em of 270)
const TAG_BOX = { x0: STAGE.x + 4, x1: STAGE.x + STAGE.w - 4, y0: STAGE.y + 2, y1: 1336 }; // above the band over the readouts
// Four readouts under the pair, two by two: the name at the left and the value at the right
// of a hairline track, in one small size of mono. The second row runs a little into the
// Reels caption band (the owner's call, 2026-11-21): it is a gauge, not copy to read.
const RO = { rows: [{ base: 1414, track: 1430 }, { base: 1466, track: 1482 }], x0: 49, x1: 1031, gap: 56, size: 22, mark: 12 };
const px = (q, k) => [OX + q[0] * S, OY + k * PITCH + q[1] * S];
const P = (q, k) => { const p = px(q, k); return `${p[0].toFixed(1)} ${p[1].toFixed(1)}`; };
const MONO = 'JetBrains Mono Variable, ui-monospace, SF Mono, Menlo, monospace';

const stage = document.getElementById('stage');
const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
svg.setAttribute('class', 'poster');
svg.setAttribute('viewBox', `0 0 ${FW} ${FH}`);
svg.setAttribute('role', 'img');
const ariaLabel = () => `Two kanji, ${[...state.pair].join(' and ')}, drawn as single lines with their points and coordinates, while weight, width, corners and slant change`;
stage.append(svg);

let shown = new Map(); // tag key → side, kept from frame to frame so tags hold still

/**
 * Everything one frame draws, at the current axes: the paths, the points, the tags (placed
 * against `prior`, the sides from the frame before) and the readouts. Drawn by toSVG (the page)
 * or toCanvas (exports), so both show the same frame.
 */
function scene(prior) {
  const c = GROUNDS[state.ground];
  const W = state.weight * S, e = 1.1 * U;
  const body = [], inner = [], offs = [], ons = [];
  let centre = '', handles = '';
  const tags = []; // { key, x, y, q, pri }
  [...state.pair].forEach((ch, k) => {
    strokesAt(ch).forEach((st, si) => {
      const segs = st.segs;
      const d = (list, closed) => {
        let out = `M${P(list[0].p[0], k)}`;
        for (const sg of list) out += sg.c ? `C${P(sg.p[1], k)} ${P(sg.p[2], k)} ${P(sg.p[3], k)}` : `L${P(sg.p[1], k)}`;
        return closed ? `${out}Z` : out;
      };
      const full = d(segs, st.closed);
      body.push(full);
      centre += full;
      // The inside of the edge: free flat ends drawn back by the edge's width.
      let inSegs = segs;
      if (!st.closed) {
        const t = e / S;
        inSegs = segs.slice();
        if (!st.joined[0] && segLen(inSegs[0]) > t * 2) inSegs[0] = trimStart(inSegs[0], t);
        if (!st.joined[1] && segLen(inSegs.at(-1)) > t * 2) inSegs[inSegs.length - 1] = trimEnd(inSegs.at(-1), t);
      }
      inner.push(d(inSegs, st.closed));
      segs.forEach((sg, j) => {
        if (!sg.c) return;
        handles += `M${P(sg.p[0], k)}L${P(sg.p[1], k)}M${P(sg.p[3], k)}L${P(sg.p[2], k)}`;
        [sg.p[1], sg.p[2]].forEach((hq, h) => {
          const p = px(hq, k);
          offs.push(p);
          tags.push({ key: `${k}.${si}.h${j}.${h}`, x: p[0], y: p[1], q: hq, pri: 1 });
        });
      });
      const nodes = [segs[0].p[0], ...segs.map((sg) => sg.p.at(-1))];
      const count = st.closed ? nodes.length - 1 : nodes.length;
      for (let i = 0; i < count; i++) {
        const before = i > 0 ? segs[i - 1] : st.closed ? segs.at(-1) : null;
        const after = i < segs.length ? segs[i] : st.closed ? segs[0] : null;
        const smooth = before && after && dot(endTan(before), startTan(after)) > Math.cos((3 * Math.PI) / 180);
        const p = px(nodes[i], k);
        ons.push({ p, smooth });
        tags.push({ key: `${k}.${si}.n${i}`, x: p[0], y: p[1], q: nodes[i], pri: 0 });
      }
    });
  });
  const { placed, next } = labels(tags, prior);
  return { c, W, e, body, inner, centre, handles, offs, ons, placed, next, values: AXES.map((a) => state[a.key]) };
}

const f1 = (v) => v.toFixed(1);
const TAG_H = 12.5 * U, TAG_F = 9.3 * U, HAIR = 0.9 * U, R_OFF = 2.4 * U, R_ON = 3 * U, SQ = 2.8 * U;

function toSVG(sc) {
  const { c, W, e } = sc;
  const attrs = 'fill="none" stroke-linecap="butt" stroke-linejoin="miter" stroke-miterlimit="4"';
  const offs = sc.offs.map((p) => `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${f1(R_OFF)}"/>`).join('');
  const ons = sc.ons.map(({ p, smooth }) => (smooth
    ? `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${f1(R_ON)}"/>`
    : `<rect x="${f1(p[0] - SQ)}" y="${f1(p[1] - SQ)}" width="${f1(2 * SQ)}" height="${f1(2 * SQ)}"/>`)).join('');
  const tags = sc.placed.map(({ sx, sy, tw, text }) =>
    `<g transform="translate(${f1(sx)} ${f1(sy)})"><rect width="${f1(tw)}" height="${f1(TAG_H)}" fill="#ffffff"/><text x="${f1(2.5 * U)}" y="${f1(TAG_F)}" fill="#1c1c1c" font-family="${MONO}" font-size="${f1(TAG_F)}">${text}</text></g>`).join('');
  const readout = readouts(sc.values).map((r) =>
    `<text x="${f1(r.x0)}" y="${r.base}" fill="${c.ink}" font-family="${MONO}" font-size="${RO.size}">${r.label}</text>` +
    `<text x="${f1(r.x1)}" y="${r.base}" fill="${c.ink}" font-family="${MONO}" font-size="${RO.size}" text-anchor="end">${r.value}</text>` +
    `<rect x="${f1(r.x0)}" y="${r.track - 1}" width="${f1(r.x1 - r.x0)}" height="2" fill="${c.ink}"/>` +
    `<rect x="${f1(r.mx - RO.mark / 2)}" y="${r.track - RO.mark / 2}" width="${RO.mark}" height="${RO.mark}" fill="${c.ink}"/>`).join('');
  const guides = !guidesOn() ? '' :
    `<g fill="rgba(255,0,80,0.18)"><rect width="${FW}" height="${SAFE.top}"/><rect y="${FH - SAFE.bottom}" width="${FW}" height="${SAFE.bottom}"/>` +
    `<rect y="${SAFE.top}" width="${SAFE.left}" height="${FH - SAFE.top - SAFE.bottom}"/><rect x="${FW - SAFE.right}" y="${SAFE.top}" width="${SAFE.right}" height="${FH - SAFE.top - SAFE.bottom}"/></g>` +
    `<g fill="none" stroke-width="3" stroke-dasharray="12 10"><rect x="${GRID.x + 1.5}" y="${GRID.y}" width="${GRID.w - 3}" height="${GRID.h}" stroke="rgba(0,120,255,0.9)"/>` +
    `<rect x="${STAGE.x}" y="${STAGE.y}" width="${STAGE.w}" height="${STAGE.h}" stroke="rgba(0,170,90,0.9)"/></g>`;
  svg.setAttribute('aria-label', ariaLabel());
  svg.innerHTML =
    `<rect width="${FW}" height="${FH}" fill="${c.ground}"/>` +
    `<g ${attrs} stroke="${c.blue}" stroke-width="${W.toFixed(2)}">${sc.body.map((d) => `<path d="${d}"/>`).join('')}</g>` +
    `<g ${attrs} stroke="${c.body}" stroke-width="${Math.max(0, W - 2 * e).toFixed(2)}">${sc.inner.map((d) => `<path d="${d}"/>`).join('')}</g>` +
    `<path d="${sc.centre}" fill="none" stroke="${c.blue}" stroke-width="${f1(HAIR)}"/>` +
    `<path d="${sc.handles}" fill="none" stroke="${c.blue}" stroke-width="${f1(HAIR)}"/>` +
    `<g fill="${c.blue}">${offs}</g>` +
    `<g fill="#ffffff" stroke="${c.blue}" stroke-width="${f1(HAIR)}">${ons}</g>` +
    tags + readout + guides;
}

/** The same frame on a canvas `size` px wide and 9:16: the SVG's drawing, element by element. */
function toCanvas(sc, size) {
  const { c, W, e } = sc;
  const cv = reelCanvas(size);
  const g = cv.getContext('2d');
  g.scale(size / FW, size / FW);
  g.fillStyle = c.ground;
  g.fillRect(0, 0, FW, FH);
  g.lineCap = 'butt';
  g.lineJoin = 'miter';
  g.miterLimit = 4;
  const strokeAll = (list, color, w) => {
    if (!(w > 0)) return;
    g.strokeStyle = color;
    g.lineWidth = w;
    for (const d of list) g.stroke(new Path2D(d));
  };
  strokeAll(sc.body, c.blue, +W.toFixed(2));
  strokeAll(sc.inner, c.body, +Math.max(0, W - 2 * e).toFixed(2));
  strokeAll([sc.centre, sc.handles].filter(Boolean), c.blue, +f1(HAIR));
  const r1 = (v) => +f1(v);
  g.fillStyle = c.blue;
  for (const p of sc.offs) { g.beginPath(); g.arc(r1(p[0]), r1(p[1]), r1(R_OFF), 0, Math.PI * 2); g.fill(); }
  g.strokeStyle = c.blue;
  g.lineWidth = +f1(HAIR);
  for (const { p, smooth } of sc.ons) {
    g.beginPath();
    if (smooth) g.arc(r1(p[0]), r1(p[1]), r1(R_ON), 0, Math.PI * 2);
    else g.rect(r1(p[0] - SQ), r1(p[1] - SQ), r1(2 * SQ), r1(2 * SQ));
    g.fillStyle = '#ffffff';
    g.fill();
    g.stroke();
  }
  g.textBaseline = 'alphabetic';
  g.font = `${f1(TAG_F)}px ${MONO}`;
  for (const { sx, sy, tw, text, alpha = 1 } of sc.placed) {
    const x = r1(sx), y = r1(sy);
    g.globalAlpha = alpha;
    g.fillStyle = '#ffffff';
    g.fillRect(x, y, r1(tw), r1(TAG_H));
    g.fillStyle = '#1c1c1c';
    g.fillText(text, x + r1(2.5 * U), y + r1(TAG_F));
  }
  g.globalAlpha = 1;
  g.fillStyle = c.ink;
  g.font = `${RO.size}px ${MONO}`;
  for (const r of readouts(sc.values)) {
    g.textAlign = 'left';
    g.fillText(r.label, r1(r.x0), r.base);
    g.textAlign = 'right';
    g.fillText(r.value, r1(r.x1), r.base);
    g.fillRect(r1(r.x0), r.track - 1, r1(r.x1 - r.x0), 2);
    g.fillRect(r1(r.mx - RO.mark / 2), r.track - RO.mark / 2, RO.mark, RO.mark);
  }
  g.textAlign = 'left';
  return cv;
}

function render() {
  const sc = scene(shown);
  shown = sc.next;
  toSVG(sc);
}

/**
 * Coordinates in Noto's units (x across, y up from the baseline) as tags beside their
 * points, on both kanji at once. A tag keeps its side from the last frame (`prior`) while it
 * stays clear; then points before handles; a tag that would cover another is left out.
 */
// For exports: the frames' sides around the one being drawn, with weights (see frameAt).
let HIST = null;
function labels(tags, prior) {
  const CH = 5.6 * U, TH = TAG_H, pad = 1.5 * U, placed = [], boxes = [], next = new Map();
  const B = TAG_BOX;
  const clear = (sx, sy, tw) => sx > B.x0 && sy > B.y0 && sx + tw < B.x1 && sy + TH < B.y1 &&
    !boxes.some(([x, y, w]) => sx < x + w + pad && sx + tw + pad > x && sy < y + TH + pad && sy + TH + pad > y);
  tags.sort((a, b) => (prior.has(b.key) - prior.has(a.key)) || a.pri - b.pri);
  for (const t of tags) {
    const text = `${Math.round(t.q[0])}.${Math.round(880 - t.q[1])}`;
    const tw = text.length * CH + 5;
    const a = 5 * U, b = 3 * U;
    const sides = [[a, -TH - b], [a, b], [-tw - a, -TH - b], [-tw - a, b]];
    const prev = prior.get(t.key);
    const order = prev != null ? [prev, 0, 1, 2, 3].filter((v, i, a) => a.indexOf(v) === i) : [0, 1, 2, 3];
    const side = order.find((i) => clear(t.x + sides[i][0], t.y + sides[i][1], tw));
    if (side != null) {
      const sx = t.x + sides[side][0], sy = t.y + sides[side][1];
      boxes.push([sx, sy, tw]);
      next.set(t.key, side);
      if (!HIST) placed.push({ sx, sy, tw, text, alpha: 1 });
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
      if (on / w > 0.02) placed.push({ sx: t.x + ox / on, sy: t.y + oy / on, tw, text, alpha: Math.min(1, on / w) });
    }
  }
  return { placed, next };
}

/**
 * The axes as readouts, two by two under the pair: the name at the left end and the value at
 * the right end of a hairline track with a square marker, in one size of mono. No plate.
 */
function readouts(values) {
  const w = (RO.x1 - RO.x0 - RO.gap) / 2;
  return AXES.map((a, i) => {
    const x0 = RO.x0 + (i % 2) * (w + RO.gap), x1 = x0 + w, v = values[i], row = RO.rows[i >> 1];
    return { x0, x1, ...row, label: a.label, value: a.show(v), mx: x0 + ((v - a.min) / (a.max - a.min)) * (x1 - x0) };
  });
}

// ── Motion: each axis swings on its own period ──
// The periods divide one loop of 39 s (6, 4, 5 and 3 swings), so the piece at 39 s is the
// piece at 0 and a recording loops without a seam (they were 6.4, 10.2, 8.2 and 12.6 s).
const LOOP = 39;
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
function at(t) {
  const u = wave(t, LOOP / 4, 2.4);
  state.weight = 8 + 102 * wave(t, LOOP / 6, 0.9);
  state.width = 70 + 110 * u;
  state.corners = 130 * wave(t, LOOP / 5, 1.3);
  // Slant gives way as the letters widen, so the widest stays inside the frame's stage.
  state.slant = 26 * wave(t, LOOP / 3, 0) * Math.min(1, (1 - u) * 1.6);
}

// ?ground=black, ?pair=霧響 (any two of the eight kanji) and ?at=<seconds> (opens paused at
// that moment) come from the URL.
const q = new URLSearchParams(location.search);
if (q.get('ground') in GROUNDS) state.ground = q.get('ground');
state.pair = pairOf(q.get('pair')) ?? state.pair;
const atParam = q.has('at') && Number.isFinite(+q.get('at')) ? +q.get('at') : null;
function remember() {
  if (thumb) return;
  const url = new URL(location.href);
  url.searchParams.delete('ground');
  url.searchParams.delete('pair');
  if (state.ground !== 'chartreuse') url.searchParams.set('ground', state.ground);
  if (state.pair !== '龍驚') url.searchParams.set('pair', state.pair);
  history.replaceState(null, '', url);
}

const HERO = 23.4; // the gallery still: weight 61, width 115%, corners 48, slant 9°
let playing = !reduced && !thumb && atParam == null, base = atParam ?? 3.2, mark = performance.now();
const clock = () => (playing ? base + (performance.now() - mark) / 1000 : base);
const setPlaying = (p) => { base = clock(); mark = performance.now(); playing = p; };
const draw = () => { at(clock()); render(); };

if (thumb) {
  base = atParam ?? HERO;
  draw();
  document.documentElement.dataset.rendered = String(Date.now());
} else {
  const loop = () => { if (playing) draw(); requestAnimationFrame(loop); };
  draw();
  requestAnimationFrame(loop);
}

addEventListener('keydown', (e) => {
  if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
  if (e.key === ' ') { e.preventDefault(); setPlaying(!playing); }
});

panel.controls(
  [
    { key: 'pair', label: 'Kanji', value: state.pair, options: [...new Set([...PAIRS, state.pair])].map((p) => ({ value: p, label: [...p].join(' ') })) },
    { key: 'ground', label: 'Ground', value: state.ground, options: Object.entries(GROUNDS).map(([k, v]) => ({ value: k, swatch: [v.ground] })) },
    { label: 'Play or pause (space)', action: () => setPlaying(!playing) },
  ],
  (key, value) => {
    state[key] = value;
    if (key === 'pair') { shown = new Map(); sides = null; } // new points: tags start afresh, exports settle again
    remember();
    render(); // at once, without waiting for the next frame
  },
);

// ── Share and export ──
// The tags keep their sides from frame to frame, so a frame depends on the frames before it.
// For exports the loop is played once at FPS to settle, then again to record every frame's
// sides; frame i is placed against frame i − 1's, so any `t` draws the same frame every time
// and the last frame leads into the first.
const FPS = 60, N = LOOP * FPS;
// Tags ease over the 13 frames around each (0.2 s), weighted 1 2 … 7 … 2 1.
const EASE_K = 6;
let sides = null;
function settle() {
  const keep = { weight: state.weight, width: state.width, corners: state.corners, slant: state.slant };
  let prior = new Map();
  const pass = () => Array.from({ length: N }, (_, i) => { at(i / FPS); prior = scene(prior).next; return prior; });
  pass();
  sides = pass();
  for (let k = 0; k < 4; k++) { // until the loop repeats itself
    at(0);
    const again = scene(sides[N - 1]).next;
    if ([...again].every(([key, v]) => sides[0].get(key) === v) && again.size === sides[0].size) break;
    sides = pass();
  }
  Object.assign(state, keep);
}
function frameAt(t, size) {
  if (!sides) settle();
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
    const [a, b] = [...state.pair];
    return [
      'Two kanji drawn as one line, with every point and coordinate as four axes move.',
      '',
      `${a} (${MEANING[a]}) over ${b} (${MEANING[b]}), each a custom single line with the fewest points that keep every curve smooth. Weight, width, corners and slant each swing on their own period while every point, handle and coordinate stays on show; the set holds still at the axes’ extremes, on a black ground, close up and with other pairs.`,
      '',
      'Kanji: custom single-line strokes',
      'Type: JetBrains Mono by @jetbrains',
      'Made with: SVG',
    ].join('\n');
  },
  note: '2160 x 3840 png',
  exportImage: async () => {
    const cv = frameAt(clock(), 2160);
    return { blob: await new Promise((r) => cv.toBlob(r, 'image/png')), name: `variable-kanji-${state.pair}-${state.ground}.png` };
  },
});

await fontsReady(`${RO.size}px ${MONO}`, `${f1(TAG_F)}px ${MONO}`).catch(() => {});
exportable({ loop: LOOP, fps: FPS, render: frameAt });
