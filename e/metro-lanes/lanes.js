// The layout engine: the Paris Métro listings flowed into bundles of lanes that turn on tight
// right-angle arcs, and the drift that moves them. Ported from the draft (drafts/arc-lanes-src,
// round 7: Host Grotesk, motion 6c "roll wipe") to a 9:16 frame, with every motion quantised so
// the piece at LOOP is the piece at 0.
import DATA from './data.json';

export const F = DATA.face;
const STATIONS = DATA.stations;

// ---------- copy stream: boxed line number, then that line's stations ----------
const LINE_ORDER = ['1', '2', '3', '3bis', '4', '5', '6', '7', '7bis', '8', '9', '10', '11', '12', '13', '14'];
const ITEMS = [];
for (const l of LINE_ORDER) {
  ITEMS.push({ label: l });
  for (const s of STATIONS) if (s.lines.includes(l)) ITEMS.push({ name: s.name, town: s.town, date: s.dates[l] || s.date, line: l });
}

// ---------- paths ----------
class Path {
  constructor() { this.segs = []; this.len = 0; }
  line(x0, y0, x1, y1) {
    const L = Math.hypot(x1 - x0, y1 - y0); if (L < 1e-6) return;
    this.segs.push({ t: 0, s0: this.len, L, x0, y0, tx: (x1 - x0) / L, ty: (y1 - y0) / L }); this.len += L;
  }
  arc(cx, cy, r, a0, sweep) {
    const L = Math.abs(sweep) * r; if (L < 1e-6) return;
    this.segs.push({ t: 1, s0: this.len, L, cx, cy, r, a0, sw: sweep }); this.len += L;
  }
  seg(s) {
    const a = this.segs; let lo = 0, hi = a.length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (a[m].s0 <= s) lo = m; else hi = m - 1; }
    return a[lo];
  }
  // position and normal (left of travel, in screen coordinates) at arc length s
  at(s, o) {
    const g = this.seg(s), u = s - g.s0;
    if (g.t === 0) { o.x = g.x0 + g.tx * u; o.y = g.y0 + g.ty * u; o.nx = g.ty; o.ny = -g.tx; }
    else {
      const a = g.a0 + (u / g.L) * g.sw, c = Math.cos(a), sn = Math.sin(a), k = g.sw > 0 ? 1 : -1;
      o.x = g.cx + g.r * c; o.y = g.cy + g.r * sn;
      o.nx = c * k; o.ny = sn * k;
    }
    return o;
  }
}
// One lane: the centreline offset by d (positive = left of travel), corners concentric with the route's.
function lanePath(way, Rc, d) {
  const p = new Path(), n = way.length;
  const dir = (i) => { const dx = way[i + 1][0] - way[i][0], dy = way[i + 1][1] - way[i][1], L = Math.hypot(dx, dy); return [dx / L, dy / L]; };
  let a = dir(0);
  let cx = way[0][0] + d * a[1], cy = way[0][1] - d * a[0];
  for (let i = 1; i < n - 1; i++) {
    const b = dir(i), V = way[i];
    const cross = a[0] * b[1] - a[1] * b[0];
    if (Math.abs(cross) < 1e-9) { a = b; continue; }
    const r = cross > 0 ? Rc + d : Rc - d;
    const C = [V[0] - Rc * a[0] + Rc * b[0], V[1] - Rc * a[1] + Rc * b[1]];
    p.line(cx, cy, C[0] - r * b[0], C[1] - r * b[1]);
    p.arc(C[0], C[1], r, Math.atan2(-b[1], -b[0]), cross > 0 ? Math.PI / 2 : -Math.PI / 2);
    cx = C[0] + r * a[0]; cy = C[1] + r * a[1];
    a = b;
  }
  const E = way[n - 1];
  p.line(cx, cy, E[0] + d * a[1], E[1] - d * a[0]);
  return p;
}
// Staircase running right then down with step s; copy k is moved by k·(−Q, +Q), so neighbours sit one bundle apart.
function stairs(box, s, Q, k, org) {
  const [L, T, R, B] = box;
  let x = (org ? org[0] : (L + R) / 2) - k * Q, y = (org ? org[1] : (T + B) / 2) + k * Q;
  while (x > L - 2 * s && y > T - 2 * s) { x -= s; y -= s; }
  const way = [[x - s, y]];
  while (x < R + 2 * s && y < B + 2 * s) { way.push([x, y]); y += s; way.push([x, y]); x += s; }
  way.push([x + s, y]);
  return way;
}

// ---------- layout ----------
// v: { size (px at 1080 wide), margin (em; negative runs the lanes off the frame), lead, corner,
// measure (em), step (bundles per stair), lanes (per bundle), track (em) }. W x H is the frame.
export function build(v, W, H) {
  const size = v.size, sc = size / F.upm;
  const asc = F.yMax * sc, desc = -F.yMin * sc, h = (asc + desc) / 2, mid = (asc - desc) / 2;
  let pitch = size * v.lead; const space = F.layouts[' '][0] * sc, m = v.margin * size;
  const N = v.lanes; let Hb = ((N - 1) / 2) * pitch + h;
  let box = [m, m, W - m, H - m];
  let gap = space; // between bundles: one word space of clear paper beyond the leading
  let Q = 2 * Hb + gap + (pitch - 2 * h), org = null;
  // v.fit (owner, 2026-12-15/16): no lane cut along its length by the frame, and the same margin on
  // all four sides. The leading (within ±3%) and the space between bundles (0.6 to 1.6 word spaces)
  // are eased until a whole number of bundles fills the width and the height with equal margins as
  // near v.margin as can be; the bundle grid is then set flush to that box, so every lane along an
  // edge is whole, and lanes end (fading over the same short distance) only where they leave it.
  if (v.fit) {
    const p0 = pitch;
    let best = null;
    for (let pf = 0.97; pf <= 1.0301; pf += 0.0025) {
      const pt = p0 * pf, hb = ((N - 1) / 2) * pt + h, lo = 2 * hb + pt - 2 * h;
      for (let g = 0.6 * space; g <= 1.6 * space; g += 0.01 * space) {
        const q = lo + g, span = (n) => (n - 1) * q + 2 * hb;
        const nW = Math.floor((W - 2 * m - 2 * hb) / q) + 1, nH = Math.floor((H - 2 * m - 2 * hb) / q) + 1;
        const mx = (W - span(nW)) / 2, my = (H - span(nH)) / 2;
        const cost = 8 * Math.abs(mx - my) + Math.abs(mx - m) + Math.abs(my - m) + 0.3 * Math.abs(g - space) + 20 * Math.abs(pf - 1);
        if (!best || cost < best.cost) best = { cost, g, q, mx, my, pt, hb };
      }
    }
    pitch = best.pt; Hb = best.hb; gap = best.g; Q = best.q;
    box = [best.mx - 0.5, best.my - 0.5, W - best.mx + 0.5, H - best.my + 0.5];
    org = [best.mx + Hb, best.my + Hb]; // a vertical run's and a horizontal run's centre, flush to the box
    if (typeof window !== 'undefined') window.__fit = { mx: best.mx, my: best.my, lead: best.pt / size, gap: best.g / space };
  }
  const Rc = ((N - 1) / 2) * pitch + h + v.corner * size; // inner lane turns on (ink half height + corner) em
  const routes = [];
  const s = v.step * Q, K = Math.ceil(Math.max(W, H) / Q) + v.step * 2 + 4;
  for (let k = -K; k <= K; k++) routes.push(stairs(box, s, Q, k, org));
  const lanes = [];
  for (const w of routes) {
    let sgn = 1; // outside of the first turn reads first
    for (let i = 1; i < w.length - 1; i++) {
      const c = (w[i][0] - w[i - 1][0]) * (w[i + 1][1] - w[i][1]) - (w[i][1] - w[i - 1][1]) * (w[i + 1][0] - w[i][0]);
      if (c) { sgn = Math.sign(c); break; }
    }
    for (let i = 0; i < N; i++) lanes.push(lanePath(w, Rc, ((N - 1) / 2 - i) * pitch * sgn));
  }
  return { W, H, size, sc, h, mid, pitch, space, m, box, lanes, Q, Rc };
}

// stretches of a lane whose whole ink band sits inside the box
function intervals(P, box, h) {
  const out = [], o = {}; let start = -1;
  const inside = (s) => { P.at(s, o);
    for (const k of [-h, h]) { const x = o.x + o.nx * k, y = o.y + o.ny * k; if (x < box[0] - 0.01 || x > box[2] + 0.01 || y < box[1] - 0.01 || y > box[3] + 0.01) return false; }
    return true; };
  for (let s = 0; s <= P.len; s += 1) {
    const ok = inside(s);
    if (ok && start < 0) start = s;
    if (!ok && start >= 0) { out.push([start + 1, s - 1]); start = -1; }
  }
  if (start >= 0) out.push([start, P.len]);
  return out.filter(([a, b]) => b - a > 2);
}

// ---------- utilities ----------
export const mod = (a, b) => ((a % b) + b) % b;
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const quint = (x) => (x < 0.5 ? 16 * x ** 5 : 1 - (-2 * x + 2) ** 5 / 2);
const hash = (a, b = 0) => { let x = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35); x ^= x >>> 16; x = Math.imul(x, 0x7feb352d); x ^= x >>> 15; return (x >>> 0) / 4294967296; };
// the twenty type symbols the leaders are set from
export const ALL = ['.', ',', ':', ';', '!', '?', '_', '-', '–', '—', '·', '/', '|', '*', '+', '=', '~', '°', "'", '"'];

// Outlines are sampled densely; at these sizes most points are invisible. Drop points that stray
// under 0.04 px from a straighter line, then re-add one every 1.5 px so long strokes still bend
// through the arcs.
function simplify(c, tol, maxSeg) {
  const n = c.length / 2, keep = new Uint8Array(n); keep[0] = 1; keep[n - 1] = 1; const st = [[0, n - 1]];
  while (st.length) { const [a, b] = st.pop(); const ax = c[2 * a], ay = c[2 * a + 1], dx = c[2 * b] - ax, dy = c[2 * b + 1] - ay, Ln = Math.hypot(dx, dy); let md = 0, mi = -1;
    for (let i = a + 1; i < b; i++) { const X = c[2 * i], Y = c[2 * i + 1], d = Ln > 1e-9 ? Math.abs(dx * (ay - Y) - dy * (ax - X)) / Ln : Math.hypot(X - ax, Y - ay); if (d > md) { md = d; mi = i; } }
    if (md > tol) { keep[mi] = 1; st.push([a, mi], [mi, b]); } }
  const out = []; let px = null, py = null;
  for (let i = 0; i < n; i++) if (keep[i]) { const X = c[2 * i], Y = c[2 * i + 1];
    if (px !== null) { const k = Math.ceil(Math.hypot(X - px, Y - py) / maxSeg); for (let j = 1; j < k; j++) out.push(px + ((X - px) * j) / k, py + ((Y - py) * j) / k); }
    out.push(X, Y); px = X; py = Y; }
  return out;
}

// ---------- the sheet: lanes filled with drifting copy ----------
// v as in build(), plus: loop (seconds), speed (multiplier on the draft's 6–24 px/s), fade (em at
// each end of a strip), leader ('roll' | 'creep' | 'still').
export function sheet(v, W, H) {
  const L = build(v, W, H), { sc, size, space } = L, LAY = F.layouts;
  const G = {};
  for (const k of Object.keys(F.glyphs)) G[k] = F.glyphs[k].map((c) => simplify(c, 0.04 / sc, 1.5 / sc));
  const LOOP = v.loop, TRK = (v.track ?? 0.06) * size, FADE = v.fade * size, E = v.measure * size;
  const wOf = (str) => LAY[str][0] * sc;
  const hyW = wOf('-'), minL = 3 * hyW + 2 * space;
  const leadGid = (sym) => LAY[sym][1][0];
  const leadW = (sym) => wOf(sym) + TRK;
  let maxW = 0.6 * E;
  for (const it of ITEMS) for (const k of ['name', 'town', 'date', 'label']) if (it[k]) maxW = Math.max(maxW, wOf(it[k]));
  const delta = maxW + FADE + 2;

  // Each stretch of lane that sits in the frame is a strip; its copy is a cycle C px long that
  // slides along it. The draft gave every strip its own pace, 6 to 24 px/s; here each pace is
  // rounded to a whole number of cycles per LOOP, so every strip is back where it began at LOOP.
  let cursor = 0, leadId = 0, laneNo = 0;
  const strips = [];
  for (const P of L.lanes) {
    laneNo++;
    for (const [a, b] of intervals(P, L.box, L.h)) {
      const Lb = b - a, els = [];
      const addRun = (x, str) => { const r = LAY[str]; els.push({ k: 'run', x, w: r[0] * sc, r }); };
      const addLead = (x0, x1, sym) => els.push({ k: 'lead', x: x0, w: x1 - x0, sym, id: leadId++ });
      let x = 0;
      while (x < Lb + 2 * delta) {
        const item = ITEMS[cursor]; cursor = (cursor + 1) % ITEMS.length;
        if (item.label) { const tw = wOf(item.label), pad = 0.3 * size, w = tw + 2 * pad; els.push({ k: 'box', x, w }); addRun(x + pad, item.label); x += w + space; continue; }
        const wn = wOf(item.name), wt = wOf(item.town), wd = wOf(item.date);
        const tT = Math.max(x + wn + minL, x + 0.5 * E), tD = Math.max(tT + wt + minL, x + E - wd);
        addRun(x, item.name); addLead(x + wn + space, tT - space, ALL[Math.floor(hash(cursor, 31) * ALL.length)]);
        addRun(tT, item.town); addLead(tT + wt + space, tD - space, ALL[Math.floor(hash(cursor, 37) * ALL.length)]);
        addRun(tD, item.date); x = tD + wd + size;
      }
      const C = x, want = (1.5 + 4.5 * hash(laneNo, 5)) * 4 * v.speed;
      const turns = v.speed > 0 ? Math.max(1, Math.round((want * LOOP) / C)) : 0;
      strips.push({ P, a, Lb, C, els, turns, want, speed: (turns * C) / LOOP, lane: laneNo - 1 });
    }
  }

  // ---------- leaders: the roll wipe (6c), on a clock that repeats every LOOP ----------
  // Each leader changes symbol every 3 to 7 s (the draft's 8 to 18 s read as still at phone size) (rounded so a whole number of changes fit the loop),
  // and after the last change of the loop it is back to the symbol it began with.
  const SYMS = (el) => {
    if (el.syms) return el.syms;
    const [p0, p1] = v.symPer ?? [3, 7], per = Math.max(p0 + (p1 - p0) * hash(el.id, 1), (el.w + WIPE.W) / WIPE.v + 0.4), n = Math.max(1, Math.round(LOOP / per));
    const list = [el.sym];
    for (let k = 1; k < n; k++) { let s, q = 0; do s = ALL[Math.floor(hash(el.id, 40 + k * 7 + q++) * ALL.length)]; while (s === list[k - 1]); list.push(s); }
    return (el.syms = { list, per: LOOP / n, ph: hash(el.id, 2) * (LOOP / n) * 0.9 });
  };
  const WIPE = { v: v.wipeV ?? 48, W: 0.8 * size };
  const ADV = (sym) => wOf(sym);
  const leadGlyphs = (sym, w) => { const gid = leadGid(sym), ws = leadW(sym), out = []; for (let x = 0; x + ws - TRK <= w + 1e-6; x += ws) out.push([gid, x]); return out; };
  function wipeState(el, t) {
    const S = SYMS(el), n = S.list.length;
    if (n < 2) return { sym: el.sym };
    const tm = mod(t, LOOP), k = Math.floor((tm + S.ph) / S.per), within = tm + S.ph - k * S.per;
    const to = S.list[mod(k, n)], from = S.list[mod(k - 1, n)];
    const dur = (el.w + WIPE.W) / WIPE.v;
    if (within >= dur) return { sym: to };
    return { from, to, front: within * WIPE.v, W: WIPE.W };
  }
  // glyph list for a leader at time t: [gid, x (px from leader start), scale, offset across the lane (px), alpha, advance]
  function leadList(el, t) {
    if (v.leader === 'still') return null;
    const out = [];
    if (v.leader === 'creep') {
      const gl = leadGlyphs(el.sym, el.w), n = gl.length; if (n < 2) return null;
      const w = leadW(el.sym), span = n * w;
      const turns = Math.max(1, Math.round(((3 + 7 * hash(el.id, 9)) * LOOP) / span)), u = (turns * span * mod(t, LOOP)) / LOOP;
      for (let j = 0; j < n; j++) { const x = mod(j * w + u, span); const sig = x < w ? x / w : x > span - w ? (span - x) / w : 1;
        if (sig > 0.02) out.push([gl[0][0], x, sig, 0, 1, w]); }
      return out;
    }
    const st = wipeState(el, t);
    if (!st.from) return st.sym === el.sym && !STEP ? null : leadGlyphs(st.sym, el.w).map(([gid, x], j, all) => [gid, x, 1, 0, 1, ADV(st.sym), j, 1, all.length]);
    const R = 0.55 * L.h;
    for (const [which, sym] of [[0, st.from], [1, st.to]]) {
      const a0 = ADV(sym);
      const all = leadGlyphs(sym, el.w);
      for (const [j, [gid, x]] of all.entries()) {
        const m = quint(clamp01((st.front - (x + a0 / 2)) / st.W)), q = which ? m : 1 - m; // how present this glyph is
        if (q <= 0.002) continue;
        out.push([gid, x, 1, which ? (1 - m) * R : -m * R, q, a0, j, which, all.length]);
      }
    }
    return out;
  }

  // ---------- drawing ----------
  const O = {};
  const BB = {};
  const bb = (gid) => {
    if (BB[gid]) return BB[gid];
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const c of G[gid] || []) for (let j = 0; j < c.length; j += 2) { x0 = Math.min(x0, c[j]); x1 = Math.max(x1, c[j]); y0 = Math.min(y0, c[j + 1]); y1 = Math.max(y1, c[j + 1]); }
    return (BB[gid] = x0 > x1 ? { cx: 0, cy: 0, x0: 0, x1: 0 } : { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, x0, x1 });
  };
  // one glyph, bent along lane P, into a Path2D; sig scales it about its centre, dy shifts it across the lane
  function addGlyph(p2, P, s0, gid, gx, sig = 1, dy = 0) {
    const cs = G[gid]; if (!cs) return;
    const B = sig !== 1 ? bb(gid) : null;
    for (const c of cs) {
      for (let j = 0; j < c.length; j += 2) {
        let fx = c[j], fy = c[j + 1];
        if (B) { fx = B.cx + (fx - B.cx) * sig; fy = B.cy + (fy - B.cy) * sig; }
        const s = s0 + (gx + fx) * sc, y = fy * sc - L.mid + dy;
        P.at(s < 0 ? 0 : s > P.len ? P.len : s, O);
        const X = O.x + O.nx * y, Y = O.y + O.ny * y;
        j ? p2.lineTo(X, Y) : p2.moveTo(X, Y);
      }
      p2.closePath();
    }
  }
  const boxLW = Math.max(0.7, size * 0.065);
  function addSpan(p2, P, s0, s1, y, step, join) {
    const lo = Math.max(0, Math.min(s0, s1)), hi = Math.min(P.len, Math.max(s0, s1)); if (hi <= lo) return;
    const fwd = s1 >= s0, n = Math.max(1, Math.ceil((hi - lo) / Math.abs(step)));
    for (let i = 0; i <= n; i++) { const s = fwd ? lo + ((hi - lo) * i) / n : hi - ((hi - lo) * i) / n; P.at(s, O);
      const X = O.x + O.nx * y, Y = O.y + O.ny * y; i || join ? p2.lineTo(X, Y) : p2.moveTo(X, Y); }
  }
  function boxOutline(P, s0, s1, hs = 1) { const p2 = new Path2D(), k = (L.h - boxLW / 2) * hs; addSpan(p2, P, s0, s1, k, 0.5, false); addSpan(p2, P, s1, s0, -k, 0.5, true); p2.closePath(); return p2; }
  const localCache = new Map();
  function localPath(key, glyphs) {
    let p2 = localCache.get(key); if (p2) return p2;
    p2 = new Path2D();
    for (const [gid, gx] of glyphs) for (const c of G[gid] || []) { for (let j = 0; j < c.length; j += 2) { const X = gx + c[j] * sc, Y = c[j + 1] * sc - L.mid; j ? p2.lineTo(X, Y) : p2.moveTo(X, Y); } p2.closePath(); }
    localCache.set(key, p2); return p2;
  }
  const boxLocal = new Map();
  function boxPath(w, hs = 1) { const k = Math.round(w * 100) + '|' + Math.round(hs * 100); let p2 = boxLocal.get(k); if (p2) return p2; const y = (L.h - boxLW / 2) * hs; p2 = new Path2D(); p2.rect(0, -y, w, 2 * y); boxLocal.set(k, p2); return p2; }
  const glyphsOf = (r) => { const out = []; for (let g = 0; g < r[1].length; g += 2) out.push([r[1][g], r[1][g + 1] * sc]); return out; };
  // v.grow (owner, 2026-12-14): at a strip's ends a glyph grows in place from nothing as it comes
  // in, and shrinks away as it leaves, instead of fading: no transparency at the edges.
  const GROW = !!v.grow;
  const smooth01 = (x) => x * x * (3 - 2 * x);
  // `colourAt(x)` (x px from the leader's start) colours each glyph, for the cascade; else the fill as set.
  function drawLeadList(ctx, P, s, xp, Lb, list, colourAt) {
    const full = new Map();
    for (const item of list) {
      const [gid, x, sig, dy, a] = item;
      const e = fadeInk(xp + x, gid, Lb);
      const al = GROW ? a : a * e, sg = GROW ? sig * smooth01(e) : sig;
      if (al <= 0.002 || sg <= 0.01) continue;
      const col = colourAt ? colourAt(item) : '';
      if (al >= 0.998) { let p2 = full.get(col); if (!p2) full.set(col, (p2 = new Path2D())); addGlyph(p2, P, s, gid, x / sc, sg, dy); }
      else { const p2 = new Path2D(); addGlyph(p2, P, s, gid, x / sc, sg, dy); ctx.globalAlpha = al; if (col) ctx.fillStyle = col; ctx.fill(p2); }
    }
    ctx.globalAlpha = 1;
    for (const [col, p2] of full) { if (col) ctx.fillStyle = col; ctx.fill(p2); }
  }

  // ---------- the cascade (owner, 2026-12-14) ----------
  // Every lane has its own shade on a ramp from the top right (t 0) to the bottom left (t 1). Each
  // time a leader changes symbol it takes a new shade near its lane's, and that shade runs on from
  // it at the wipe's own speed, through the leader and on along the copy after it, until the next
  // leader's: each stretch of copy is coloured by the leader before it, a moment late by its
  // distance. The shades are set by each change in the loop, so the cascade loops with it.
  let laneLo = Infinity, laneHi = -Infinity;
  for (const st of strips) { laneLo = Math.min(laneLo, st.lane); laneHi = Math.max(laneHi, st.lane); }
  for (const st of strips) {
    st.laneT = laneHi > laneLo ? (st.lane - laneLo) / (laneHi - laneLo) : 0;
    const leads = st.els.filter((e) => e.k === 'lead');
    for (const el of st.els) {
      let best = null, bd = Infinity;
      for (const ld of leads) { const d = mod(el.x - ld.x, st.C); if (d < bd) { bd = d; best = ld; } }
      el.lead = best; el.dl = best ? bd : 0;
    }
  }
  /** The shade (0–1 on the ramp) at `D` px past leader `ld`'s start, in strip st, at time t. */
  // c.cycle (owner, 2026-12-16): instead of a shade near its lane's, each change steps a leader on
  // along the ramp and back (purple to indigo to blue and back), c.cycle times a loop, offset by
  // the lane's place on the diagonal so the steps run across the frame as a wave.
  function shadeAt(st, ld, D, t, c) {
    if (!ld) return st.laneT;
    const S = SYMS(ld), n = S.list.length;
    if (n < 2) return st.laneT;
    const tt = mod(t - D / WIPE.v, LOOP), kk = mod(Math.floor((tt + S.ph) / S.per), n);
    // c.span (owner, 2026-12-16): every character of a run of symbols its own colour, the ramp running
    // along the run there and back over c.span px, and moving on with each change.
    if (c.cycle) { const x = mod(st.laneT * (c.wave ?? 1) + (c.cycle * kk) / n + (c.span ? D / c.span : 0), 1); return 1 - Math.abs(2 * x - 1); }
    return clamp01(st.laneT + (hash(ld.id, 300 + kk) - 0.5) * c.spread);
  }

  // c.step (owner, 2026-12-17): no gradient laid over the symbols. Each glyph of a run holds one
  // solid shade and keeps it while it rolls; it changes only when the next symbol's glyph replaces
  // it. From one end of a run to the other the shades make one continuous transition, purple to
  // blue (never back again within a run); each change of symbol turns the run's direction round,
  // offset by lane so neighbouring lanes alternate.
  let STEP = false; // set by draw from its ink
  function glyphShade(st, ld, j, which, N, t) {
    const S = SYMS(ld);
    const k = Math.floor((mod(t, LOOP) + S.ph) / S.per) - (which ? 0 : 1);
    const x = N > 1 ? j / (N - 1) : 0.5;
    return mod(k + st.lane, 2) ? 1 - x : x;
  }

  const fadeAt = (xc, Lb) => (FADE ? clamp01(xc / FADE) * clamp01((Lb - xc) / FADE) : 1);
  // a glyph fades by its own ink edges, so with a margin no glyph is ever cut by it
  const fadeInk = (x, gid, Lb) => { if (!FADE) return 1; const B = bb(gid); const a = x + B.x0 * sc, b = x + B.x1 * sc; return clamp01(a / FADE) * clamp01((Lb - b) / FADE); };

  /**
   * Draws the sheet at time t into ctx, whose canvas is `k` px per frame px. ground is a colour; ink
   * a colour, or { rows: [colours, one a lane, in turn], lead: colour for the leaders (optional) }.
   */
  function draw(ctx, t, k, ground = '#000', ink = '#fff') {
    // ink: a colour; { rows, lead }; or { shades: [colours along the ramp], spread } for the cascade.
    const casc = typeof ink === 'object' && ink.shades ? ink : null;
    // casc.leadOnly (owner, 2026-12-16): only the symbols take the ramp; the copy stays in casc.copy.
    const cc = casc && !casc.leadOnly ? casc : null;
    STEP = !!casc?.step;
    const rows = typeof ink === 'string' ? [ink] : casc ? [casc.copy ?? casc.shades[0]] : ink.rows, leadInk = typeof ink === 'string' || casc ? null : ink.lead;
    const NS = casc ? casc.shades.length - 1 : 0;
    const shadeOf = (st, ld, D) => casc.shades[Math.round(shadeAt(st, ld, D, t, casc) * NS)];
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    const tm = mod(t, LOOP);
    for (const st of strips) {
      const u = st.speed * tm, P = st.P, rowInk = rows[st.lane % rows.length];
      ctx.fillStyle = rowInk; ctx.strokeStyle = rowInk;
      for (const el of st.els) {
        const xp = mod(el.x + u + delta, st.C) - delta;
        if (xp > st.Lb || xp + el.w < 0) continue;
        if (leadInk) ctx.fillStyle = el.k === 'lead' ? leadInk : rowInk;
        const s = st.a + xp, edge = FADE ? xp < FADE || xp + el.w > st.Lb - FADE : xp < 0 || xp + el.w > st.Lb;
        if (el.k === 'box') {
          const e = fadeAt(xp + el.w / 2, st.Lb); if (e <= 0) continue;
          const sg = GROW ? smooth01(e) : 1, w = el.w * sg, s0 = s + (el.w - w) / 2;
          if (sg <= 0.01) continue;
          ctx.globalAlpha = GROW ? 1 : e; ctx.lineWidth = boxLW;
          if (cc) ctx.strokeStyle = shadeOf(st, el.lead, el.dl + el.w / 2);
          const g0 = P.seg(s0), g1 = P.seg(s0 + w);
          if (g0 === g1 && g0.t === 0) { P.at(s0, O); ctx.setTransform(k * g0.tx, k * g0.ty, k * O.nx, k * O.ny, k * O.x, k * O.y); ctx.stroke(boxPath(w, sg)); }
          else { ctx.setTransform(k, 0, 0, k, 0, 0); ctx.stroke(boxOutline(P, s0, s0 + w, sg)); }
          ctx.globalAlpha = 1;
          continue;
        }
        if (el.k === 'lead') {
          const list = leadList(el, t);
          if (list) { ctx.setTransform(k, 0, 0, k, 0, 0); drawLeadList(ctx, P, s, xp, st.Lb, list, casc?.step ? (it) => casc.shades[Math.round(glyphShade(st, el, it[6], it[7], it[8], t) * NS)] : casc ? (it) => shadeOf(st, el, it[1]) : null); continue; }
        }
        let glyphs, key;
        if (el.k === 'run') { glyphs = el.g || (el.g = glyphsOf(el.r)); key = el.r; }
        else { key = el.sym + '|' + Math.round(el.w * 10); glyphs = el.gs?.[key] || ((el.gs ||= {})[key] = leadGlyphs(el.sym, el.w)); }
        // The cascade: one shade for the whole element, unless its front is passing through it.
        let one = null;
        const cs = el.k === 'lead' ? casc : cc;
        if (casc && !cs) ctx.fillStyle = rowInk; // a symbol before it may have left its own shade set
        if (cs) { const a0 = shadeOf(st, el.lead, el.dl), a1 = shadeOf(st, el.lead, el.dl + el.w); if (a0 === a1) one = a0; }
        if (!edge && (!cs || one)) {
          ctx.globalAlpha = 1;
          if (one) ctx.fillStyle = one;
          const g0 = P.seg(s), g1 = P.seg(s + el.w);
          if (g0 === g1 && g0.t === 0) { P.at(s, O); ctx.setTransform(k * g0.tx, k * g0.ty, k * O.nx, k * O.ny, k * O.x, k * O.y); ctx.fill(localPath(key, glyphs)); }
          else { const p2 = new Path2D(); for (const [gid, gx] of glyphs) addGlyph(p2, P, s, gid, gx / sc); ctx.setTransform(k, 0, 0, k, 0, 0); ctx.fill(p2); }
          continue;
        }
        ctx.setTransform(k, 0, 0, k, 0, 0);
        for (const [gid, gx] of glyphs) {
          const e = edge ? fadeInk(xp + gx, gid, st.Lb) : 1; if (e <= 0) continue;
          const sg = GROW ? smooth01(e) : 1; if (sg <= 0.01) continue;
          ctx.globalAlpha = GROW ? 1 : e;
          if (cs) ctx.fillStyle = one ?? shadeOf(st, el.lead, el.dl + gx);
          const p2 = new Path2D(); addGlyph(p2, P, s, gid, gx / sc, sg); ctx.fill(p2);
        }
        ctx.globalAlpha = 1;
      }
    }
    ctx.globalAlpha = 1; ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  return { L, strips, draw, LOOP };
}
