// ───────────────────────────── Skeletons ─────────────────────────────
// Each glyph is a set of centre lines on a 6 × 10 grid (x right, y down).
// The stroke is 2 units wide, so every glyph occupies an 8 × 12 box.
// A point [x, y, r] rounds that corner with a circular fillet of radius r
// (default 1, half the stroke, so the inside of every bend closes to a point).
// 'z' closes a path. A single point is a dot.
const H = 1;          // half stroke
const DEF_R = 1;
const O_RING = [[0,0,3],[6,0,3],[6,10,3],[0,10,3],'z'];
const GLYPHS = {
  A: [[[0,10],[0,0,3],[6,0,3],[6,10]], [[0,6],[6,6]]],
  B: [[[0,0],[5,0,2.5],[5,5,2.5],[0,5],'z'], [[0,5],[0,10],[6,10,2.5],[6,5,2.5],[3,5]]],
  C: [[[6,0],[0,0,3],[0,10,3],[6,10]]],
  D: [[[0,0],[6,0,3],[6,10,3],[0,10],'z']],
  E: [[[6,0],[0,0],[0,10],[6,10]], [[0,5],[5,5]]],
  F: [[[6,0],[0,0],[0,10]], [[0,5],[5,5]]],
  G: [[[6,0],[0,0,3],[0,10,3],[6,10,2],[6,5],[3,5]]],
  H: [[[0,0],[0,10]], [[6,0],[6,10]], [[0,5],[6,5]]],
  I: [[[3,0],[3,10]], [[1,0],[5,0]], [[1,10],[5,10]]],
  J: [[[2,0],[6,0],[6,10,3],[0,10,3],[0,7]]],
  K: [[[0,0],[0,10]], [[6,0],[0,5],[6,10]]],
  L: [[[0,0],[0,10],[6,10]]],
  M: [[[0,10],[0,0],[3,6],[6,0],[6,10]]],
  N: [[[0,10],[0,0],[6,10],[6,0]]],
  O: [O_RING],
  P: [[[0,10],[0,0],[6,0,2.5],[6,5,2.5],[0,5]]],
  Q: [O_RING, [[3.5,7],[6,10]]],
  R: [[[0,10],[0,0],[6,0,2.5],[6,5,2.5],[0,5]], [[3,5],[6,10]]],
  S: [[[6,0],[0,0,2.5],[0,5,2.5],[6,5,2.5],[6,10,2.5],[0,10]]],
  T: [[[0,0],[6,0]], [[3,0],[3,10]]],
  U: [[[0,0],[0,10,3],[6,10,3],[6,0]]],
  V: [[[0,0],[3,10],[6,0]]],
  W: [[[0,0],[1.5,10],[3,3],[4.5,10],[6,0]]],
  X: [[[0,0],[6,10]], [[6,0],[0,10]]],
  Y: [[[0,0],[3,5],[6,0]], [[3,5],[3,10]]],
  Z: [[[0,0],[6,0],[0,10],[6,10]]],
  0: [O_RING, [[4.5,2.5],[1.5,7.5]]],
  1: [[[0.5,2.5],[3,0],[3,10]], [[0.5,10],[5.5,10]]],
  2: [[[0,0],[6,0,2.5],[6,5,2.5],[0,5],[0,10],[6,10]]],
  3: [[[0,0],[6,0,2.5],[6,10,2.5],[0,10]], [[2,5],[6,5]]],
  4: [[[0,0],[0,7],[6,7]], [[4,3],[4,10]]],
  5: [[[6,0],[0,0],[0,5],[6,5,2.5],[6,10,2.5],[0,10]]],
  6: [[[6,0],[0,0,3],[0,10,3],[6,10,2.5],[6,5,2.5],[0,5]]],
  7: [[[0,0],[6,0],[2,10]]],
  8: [[[0,0,2.5],[6,0,2.5],[6,5,2.5],[0,5,2.5],'z'], [[0,5,2.5],[6,5,2.5],[6,10,2.5],[0,10,2.5],'z']],
  9: [[[6,5],[0,5,2.5],[0,0,2.5],[6,0,3],[6,10,3],[0,10]]],
  '.': [[[3,10]]],
  ',': [[[3.5,8.5],[2.5,10]]],
  ':': [[[3,3]], [[3,10]]],
  '-': [[[1,5],[5,5]]],
  '!': [[[3,0],[3,6.5]], [[3,10]]],
  '?': [[[0,0],[6,0,2.5],[6,5,2.5],[3,5],[3,6.5]], [[3,10]]],
  '+': [[[3,2],[3,8]], [[0,5],[6,5]]],
  '=': [[[0,3],[6,3]], [[0,7],[6,7]]],
  '/': [[[5.5,0],[0.5,10]]],
  '(': [[[5,0],[2,0,3],[2,10,3],[5,10]]],
  ')': [[[1,0],[4,0,3],[4,10,3],[1,10]]],
  '*': [[[3,1],[3,9]], [[0,3],[6,7]], [[6,3],[0,7]]],
  ' ': [],
};

// ───────────────────────────── Spines ─────────────────────────────
const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
function buildSpine(raw) {
  const closed = raw[raw.length - 1] === 'z';
  const P = raw.filter(p => p !== 'z').map(p => ({ x: p[0], y: p[1], r: p.length > 2 ? p[2] : DEF_R }));
  const n = P.length;
  if (n === 1) return { dot: true, P, closed: false, pts: [P[0]], tan: [{ x: 1, y: 0 }], s: [0], L: 0 };
  const isCorner = i => closed || (i > 0 && i < n - 1);
  const corners = P.map((B, i) => {
    if (!isCorner(i)) return null;
    const A = P[(i - 1 + n) % n], C = P[(i + 1) % n];
    const l1 = dist(A, B), l2 = dist(B, C);
    const u1 = { x: (B.x - A.x) / l1, y: (B.y - A.y) / l1 }, u2 = { x: (C.x - B.x) / l2, y: (C.y - B.y) / l2 };
    const cr = u1.x * u2.y - u1.y * u2.x, dt = u1.x * u2.x + u1.y * u2.y;
    const phi = Math.atan2(Math.abs(cr), dt);
    if (phi < 1e-4 || B.r <= 0) return { p1: B, p2: B, arc: null };
    const lim1 = isCorner((i - 1 + n) % n) ? l1 / 2 : l1, lim2 = isCorner((i + 1) % n) ? l2 / 2 : l2;
    const d = Math.min(B.r * Math.tan(phi / 2), lim1, lim2);
    const r = d / Math.tan(phi / 2);
    const p1 = { x: B.x - u1.x * d, y: B.y - u1.y * d }, p2 = { x: B.x + u2.x * d, y: B.y + u2.y * d };
    let nx = -u1.y, ny = u1.x;
    if (nx * u2.x + ny * u2.y < 0) { nx = -nx; ny = -ny; }
    const c = { x: p1.x + nx * r, y: p1.y + ny * r };
    return { p1, p2, arc: { c, r, a1: Math.atan2(p1.y - c.y, p1.x - c.x), sw: Math.sign(cr) * phi } };
  });
  const pts = [], STEP = 0.04;
  const push = p => { const l = pts[pts.length - 1]; if (!l || dist(l, p) > 1e-6) pts.push(p); };
  const line = (a, b) => { const k = Math.max(1, Math.ceil(dist(a, b) / STEP)); for (let j = 1; j <= k; j++) push({ x: a.x + (b.x - a.x) * j / k, y: a.y + (b.y - a.y) * j / k }); };
  const arc = A => { const k = Math.max(2, Math.ceil(Math.abs(A.sw) * A.r / STEP)); for (let j = 1; j <= k; j++) { const a = A.a1 + A.sw * j / k; push({ x: A.c.x + A.r * Math.cos(a), y: A.c.y + A.r * Math.sin(a) }); } };
  if (!closed) {
    let cur = P[0]; push(cur);
    for (let i = 1; i < n - 1; i++) { const c = corners[i]; line(cur, c.p1); if (c.arc) arc(c.arc); cur = c.p2; }
    line(cur, P[n - 1]);
  } else {
    let cur = corners[0].p2; push(cur);
    for (let i = 1; i < n; i++) { const c = corners[i]; line(cur, c.p1); if (c.arc) arc(c.arc); cur = c.p2; }
    line(cur, corners[0].p1); if (corners[0].arc) arc(corners[0].arc);
    if (dist(pts[0], pts[pts.length - 1]) < 1e-4) pts.pop();
  }
  const m = pts.length, s = [0];
  for (let i = 1; i < m; i++) s[i] = s[i - 1] + dist(pts[i - 1], pts[i]);
  const L = s[m - 1] + (closed ? dist(pts[m - 1], pts[0]) : 0);
  const tan = pts.map((p, i) => {
    const a = closed ? pts[(i - 1 + m) % m] : pts[Math.max(0, i - 1)];
    const b = closed ? pts[(i + 1) % m] : pts[Math.min(m - 1, i + 1)];
    const l = dist(a, b) || 1; return { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
  });
  return { dot: false, P, closed, pts, tan, s, L, corners };
}
// position and unit normal at arc length q
function at(sp, q) {
  const { pts, tan, s, L, closed } = sp, m = pts.length;
  if (closed) q = ((q % L) + L) % L; else q = Math.max(0, Math.min(L, q));
  let lo = 0, hi = m - 1;
  if (closed && q >= s[m - 1]) { lo = m - 1; hi = m; }
  else { while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (s[mid] <= q) lo = mid; else hi = mid; } }
  const a = pts[lo], b = pts[hi % m], sa = s[lo], sb = hi === m ? L : s[hi];
  const f = sb > sa ? (q - sa) / (sb - sa) : 0;
  const ta = tan[lo], tb = tan[hi % m];
  let tx = ta.x + (tb.x - ta.x) * f, ty = ta.y + (tb.y - ta.y) * f; const tl = Math.hypot(tx, ty) || 1;
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, nx: -ty / tl, ny: tx / tl };
}
const spineCache = {};
const spines = ch => spineCache[ch] || (spineCache[ch] = (GLYPHS[ch] || []).map(buildSpine));

