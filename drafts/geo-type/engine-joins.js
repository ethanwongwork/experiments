// ─────────────── Joined circles (round 4) ───────────────
// No circle overlaps another. A letter is the set of on nodes of a fine
// lattice; it is packed with circles that at most touch, then each circle is
// drawn filled, as a ring or left empty, and touching circles may be joined
// at their point of contact. Everything is a signed distance field in node
// units (negative = ink), so edges anti-alias from the distance itself.
//
// V.sizes   radii to pack, largest first, e.g. [3, 2, 1]: a circle goes
//           wherever it fits inside the letter without overlapping one
//           already placed (raster order, so rows come out tangent). Every
//           node left over gets a bead of radius V.r (0.5 = tangent).
// V.style   how each size is drawn: { big: 'fill' | 'ring' | 'void' | 'hole',
//           bead: 'fill' | 'ring' }, or keyed by radius ({ 2: 'hole' });
//           'void' leaves the circle out, 'hole' fills it and cuts a round
//           hole hm smaller, so the stroke stays solid (use with cells)
// V.b       neck: a bar of half-width b joining every touching pair
// V.k       smooth-union radius: concave fillets where circles meet
// V.cells   also fill each grid cell whose four corners are on (square)
// V.render  'fill' | 'outline' (width lw) | 'contour' (bands of width sp)
// V.neg     the frame is all on nodes and the letters are the nodes left out

const smin = (a, b, k) => {
  if (k <= 0) return a < b ? a : b;
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
const mod = (a, n) => ((a % n) + n) % n;

// a circle's style: by its radius if V.style names it, else by its kind
const styleOf = (V, c) => { const st = V.style || {}; return st[c.R] || st[c.kind] || 'fill'; };

function shapeOn(ON, V) {
  if (!V.neg) return ON;
  return { ...ON, get: (I, J) => 1 - ON.get(I, J) };
}

// Pack circles into the on set. Coordinates are lattice units (u, v).
function packCircles(V, ON) {
  const hex = V.lat === 'hex', vy = hex ? SQ3 / 2 : 1;
  const pos = (I, J) => [I + (hex ? (J & 1) / 2 : 0), J * vy];
  const circles = [];
  const grid = new Map(), key = (a, b) => a * 100003 + b;
  const add = c => {
    circles.push(c);
    const R = c.R + 0.15 + (V.k || 0);
    for (let j = Math.floor(c.y - R); j <= Math.floor(c.y + R); j++) for (let i = Math.floor(c.x - R); i <= Math.floor(c.x + R); i++) {
      const kk = key(i, j); (grid.get(kk) || grid.set(kk, []).get(kk)).push(c);
    }
  };
  const near = (x, y, R) => {
    const out = new Set();
    for (let j = Math.floor(y - R - 3); j <= Math.floor(y + R + 3); j++) for (let i = Math.floor(x - R - 3); i <= Math.floor(x + R + 3); i++) {
      const g = grid.get(key(i, j)); if (g) for (const c of g) out.add(c);
    }
    return out;
  };
  const free = (x, y, R) => { for (const c of near(x, y, R)) if (Math.hypot(c.x - x, c.y - y) < c.R + R - 1e-6) return false; return true; };
  // a disc fits when every node within R - 0.5 of its centre is on
  const fits = (x, y, R) => {
    const e = R - 0.5 + 1e-6;
    for (let J = Math.floor((y - e) / vy) - 1; J <= Math.ceil((y + e) / vy) + 1; J++) for (let I = Math.floor(x - e) - 1; I <= Math.ceil(x + e) + 1; I++) {
      const [px, py] = pos(I, J);
      if (Math.hypot(px - x, py - y) <= e && !ON.get(I, J)) return false;
    }
    return true;
  };
  // depth: distance from a point to the nearest off node, so the biggest
  // circles go down the middle of each stroke first and come out centred
  const depth = (x, y, cap) => {
    let m = cap;
    for (let J = Math.floor((y - cap) / vy) - 1; J <= Math.ceil((y + cap) / vy) + 1; J++) for (let I = Math.floor(x - cap) - 1; I <= Math.ceil(x + cap) + 1; I++) {
      if (ON.get(I, J)) continue;
      const [px, py] = pos(I, J), d = Math.hypot(px - x, py - y); if (d < m) m = d;
    }
    return m;
  };
  if (V.pack === 'rule') { ruleCircles(V, ON, pos, hex, add); return { circles, necks: [], grid, key }; }
  for (const R of V.sizes || []) {
    const cand = [];
    for (let J2 = 2 * ON.J0; J2 <= 2 * ON.J1; J2++) for (let I2 = 2 * ON.I0; I2 <= 2 * ON.I1; I2++) {
      // candidate centres: nodes, and (square) the half steps between them
      let x, y;
      if (hex) { if (J2 & 1 || I2 & 1) continue; [x, y] = pos(I2 / 2, J2 / 2); }
      else { x = I2 / 2; y = J2 / 2; }
      if (hex ? !ON.get(I2 / 2, J2 / 2) : !ON.get(Math.round(x), Math.round(y))) continue;
      if (fits(x, y, R)) cand.push({ x, y, d: depth(x, y, R + 1.5) });
    }
    cand.sort((a, b) => b.d - a.d || a.y - b.y || a.x - b.x);
    for (const c of cand) if (free(c.x, c.y, R)) add({ x: c.x, y: c.y, R, kind: 'big' });
  }
  const r = V.r != null ? V.r : 0.5;
  for (let J = ON.J0; J <= ON.J1; J++) for (let I = ON.I0; I <= ON.I1; I++) {
    if (!ON.get(I, J)) continue;
    const [x, y] = pos(I, J);
    if (free(x, y, r)) add({ x, y, R: r, kind: 'bead' });
  }
  // touching pairs, for necks
  const necks = [];
  if (V.b) for (const c of circles) for (const d of near(c.x, c.y, c.R)) {
    if (d === c || d.x < c.x || (d.x === c.x && d.y <= c.y)) continue;
    const g = Math.hypot(d.x - c.x, d.y - c.y) - c.R - d.R;
    if (g < 0.02 && styleOf(V, c) !== 'void' && styleOf(V, d) !== 'void') necks.push([c, d]);
  }
  return { circles, necks, grid, key };
}

// ─────────────── Rule-based packing (round 6) ───────────────
// No search and no greedy choices: every circle's size and place follows
// from the lattice and which of its neighbours are on, so the same situation
// always gets the same circles. Node pitch is 1, so equal circles have R ½.
//   equal       every on node: a circle of R ½, tangent to its neighbours
//   V.inter     square: the gap between four tangent circles (three on, or
//               a diagonal pair) gets the circle tangent to all four,
//               r = (√2 − 1)·R; hex: the gap between three, r = (2/√3 − 1)·R
//   V.edge      square: where two neighbours touch along the outside of a
//               stroke, the circle tangent to both and to the stroke's edge
//               line, r = R/4 (from R² + (R − r)² = (R + r)²)
//   V.checker   square: two sizes on alternate nodes, R = √2/2 and
//               1 − √2/2, so big circles touch diagonally and every small one
//               touches its four big neighbours
const RT2 = Math.SQRT2;
function ruleCircles(V, ON, pos, hex, add) {
  const R = 0.5;
  for (let J = ON.J0; J <= ON.J1; J++) for (let I = ON.I0; I <= ON.I1; I++) {
    if (!ON.get(I, J)) continue;
    const [x, y] = pos(I, J);
    if (V.checker && !hex) { const big = ((I + J) & 1) === 0; add({ x, y, R: big ? RT2 / 2 : 1 - RT2 / 2, kind: big ? 'big' : 'bead' }); }
    else add({ x, y, R, kind: 'bead' });
  }
  if (V.checker) return;
  if (V.inter) {
    if (!hex) {
      for (let J = ON.J0; J < ON.J1; J++) for (let I = ON.I0; I < ON.I1; I++) {
        const a = ON.get(I, J), b = ON.get(I + 1, J), c = ON.get(I, J + 1), d = ON.get(I + 1, J + 1), n = a + b + c + d;
        if (n >= 3 || (n === 2 && a === d)) add({ x: I + 0.5, y: J + 0.5, R: (RT2 - 1) * R, kind: 'inter' });
      }
    } else {
      for (let J = ON.J0; J <= ON.J1; J++) for (let I = ON.I0; I < ON.I1; I++) {
        if (!ON.get(I, J) || !ON.get(I + 1, J)) continue;
        const K = I + (J & 1);
        for (const J2 of [J - 1, J + 1]) {
          if (!ON.get(K, J2)) continue;
          const p = [pos(I, J), pos(I + 1, J), pos(K, J2)];
          add({ x: (p[0][0] + p[1][0] + p[2][0]) / 3, y: (p[0][1] + p[1][1] + p[2][1]) / 3, R: (2 / SQ3 - 1) * R, kind: 'inter' });
        }
      }
    }
  }
  if (V.edge && !hex) {
    const off = 0.75 * R, r = R / 4;
    for (let J = ON.J0; J <= ON.J1; J++) for (let I = ON.I0; I <= ON.I1; I++) {
      if (!ON.get(I, J)) continue;
      if (ON.get(I + 1, J)) for (const s of [-1, 1]) if (!ON.get(I, J + s) && !ON.get(I + 1, J + s)) add({ x: I + 0.5, y: J + s * off, R: r, kind: 'edge' });
      if (ON.get(I, J + 1)) for (const s of [-1, 1]) if (!ON.get(I + s, J) && !ON.get(I + s, J + 1)) add({ x: I + s * off, y: J + 0.5, R: r, kind: 'edge' });
    }
  }
}

function makeField(V, ON, P) {
  const k = V.k || 0, b = V.b || 0, w = V.rw || 0.1;
  // necks go in the same buckets as circles
  const ng = new Map();
  for (const n of P.necks) {
    const [c, d] = n, x0 = Math.min(c.x, d.x) - 1, x1 = Math.max(c.x, d.x) + 1, y0 = Math.min(c.y, d.y) - 1, y1 = Math.max(c.y, d.y) + 1;
    for (let j = Math.floor(y0); j <= Math.floor(y1); j++) for (let i = Math.floor(x0); i <= Math.floor(x1); i++) { const kk = P.key(i, j); (ng.get(kk) || ng.set(kk, []).get(kk)).push(n); }
  }
  const hm = V.hm != null ? V.hm : 0.35;
  return (u, v) => {
    let f = 1e9, cut = -1e9;
    const kk = P.key(Math.floor(u), Math.floor(v));
    const cs = P.grid.get(kk);
    if (cs) for (const c of cs) {
      const dist = Math.hypot(u - c.x, v - c.y), s = styleOf(V, c);
      if (s === 'void') continue;
      if (s === 'hole') { const e = c.R - hm - dist; if (e > cut) cut = e; f = smin(f, dist - c.R, k); continue; }
      if (s === 'ring') { const e = Math.abs(dist - c.R) - w / 2; if (e < f) f = e; }
      else f = smin(f, dist - c.R, k);
    }
    const ns = b && ng.get(kk);
    if (ns) for (const [c, d] of ns) {
      const ex = d.x - c.x, ey = d.y - c.y, dx = u - c.x, dy = v - c.y;
      let t = (dx * ex + dy * ey) / (ex * ex + ey * ey); t = t < 0 ? 0 : t > 1 ? 1 : t;
      f = smin(f, Math.hypot(dx - ex * t, dy - ey * t) - b, k);
    }
    if (V.cells && V.lat !== 'hex') {
      const I = Math.floor(u), J = Math.floor(v);
      if (ON.get(I, J) && ON.get(I + 1, J) && ON.get(I, J + 1) && ON.get(I + 1, J + 1)) f = Math.min(f, -1); // interior only: the circles on its corners draw the edge
    }
    return cut > f ? cut : f;
  };
}

// A bitmap font (Departure Mono, departure.js): every font pixel becomes a
// block of px × px lattice nodes, so a one-pixel stroke is px nodes wide.
// The glyph box is trimmed to the ink of the characters in use, so margins
// and gaps (one font pixel each) are measured from ink, not from the font's
// empty ascender and descender rows.
function fontDens(F, px, lines) {
  let c0 = F.cols, c1 = -1, r0 = F.rows, r1 = -1;
  for (const ch of (lines || []).join('')) {
    const bm = F.glyphs[ch]; if (!bm) continue;
    bm.forEach((row, r) => { for (let c = 0; c < row.length; c++) if (row[c] === '#') { if (c < c0) c0 = c; if (c > c1) c1 = c; if (r < r0) r0 = r; if (r > r1) r1 = r; } });
  }
  if (c1 < 0) { c0 = 0; c1 = F.cols - 1; r0 = 0; r1 = F.rows - 1; }
  return { nx: (c1 - c0 + 1) * px, ny: (r1 - r0 + 1) * px, gap: px, px, c0, r0, font: F };
}
function buildOnFont(L, lat, D, size) {
  const vy = lat === 'hex' ? SQ3 / 2 : 1;
  const I0 = Math.floor(-L.offX / L.d) - 3, I1 = Math.ceil((size.w - L.offX) / L.d) + 3;
  const J0 = Math.floor(-L.offY / (L.d * vy)) - 3, J1 = Math.ceil((size.h - L.offY) / (L.d * vy)) + 3;
  const NI = I1 - I0 + 1, NJ = J1 - J0 + 1, on = new Uint8Array(NI * NJ);
  for (const c of L.cells) {
    const bm = D.font.glyphs[c.ch];
    for (let J = J0; J <= J1; J++) for (let I = I0; I <= I1; I++) {
      const p = nodePos(L, lat, I, J);
      const i = Math.floor((p.x - c.left) / L.d + 0.5), j = Math.floor((p.y - c.top) / L.d + 0.5);
      if (i < 0 || j < 0 || i >= D.nx || j >= D.ny) continue;
      if (bm[D.r0 + Math.floor(j / D.px)][D.c0 + Math.floor(i / D.px)] === '#') on[(J - J0) * NI + (I - I0)] = 1;
    }
  }
  const get = (I, J) => (I < I0 || I > I1 || J < J0 || J > J1) ? 0 : on[(J - J0) * NI + (I - I0)];
  return { get, I0, I1, J0, J1 };
}

function renderJoins(V, canvas) {
  const cw = canvas.width, ch = canvas.height, k = cw / W, size = { w: cw, h: ch };
  const FNT = V.font === "dep" ? DEP : V.font;
  const D = FNT ? { ...fontDens(FNT, V.px, V.lines), tight: V.tight } : DENS[V.dens], L = layout(V.lines, D, size);
  const ON = shapeOn((FNT ? buildOnFont : buildOn)(L, V.lat, D, size), V);
  const P = packCircles(V, ON);
  // ring lines never thinner than 1 screen pixel
  const F = makeField({ ...V, rw: Math.max(V.rw || 0.1, 1.0 * k / L.d) }, ON, P);
  const px = L.d, lw = V.lw || 0.08, sp = V.sp || 0.25;
  const cover = f => {
    let e = f;
    if (V.render === 'outline') e = Math.max(f, -lw - f);
    else if (V.render === 'contour') {
      const t = mod(-f, sp), hb = sp / 2;
      e = Math.max(f, t < hb ? -Math.min(t, hb - t) : Math.min(t - hb, sp - t));
    }
    const c = 0.5 - e * px; return c <= 0 ? 0 : c >= 1 ? 1 : c;
  };
  const ink = V.black ? 255 : 0, paper = V.black ? 0 : 255;
  const ctx = canvas.getContext('2d'), img = ctx.createImageData(cw, ch), dd = img.data;
  for (let y = 0; y < ch; y++) {
    const v = (y + 0.5 - L.offY) / L.d;
    for (let x = 0; x < cw; x++) {
      const c = cover(F((x + 0.5 - L.offX) / L.d, v));
      const val = paper + (ink - paper) * c, i = (y * cw + x) * 4;
      dd[i] = dd[i + 1] = dd[i + 2] = val; dd[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  if (V.ghost) {
    ctx.save(); ctx.strokeStyle = V.black ? 'rgba(255,255,255,.26)' : 'rgba(0,0,0,.18)'; ctx.lineWidth = Math.max(0.5, k * 0.8); ctx.beginPath();
    for (let J = ON.J0; J <= ON.J1; J++) for (let I = ON.I0; I <= ON.I1; I++) {
      const p = nodePos(L, V.lat, I, J);
      if (p.x < -L.d || p.y < -L.d || p.x > cw + L.d || p.y > ch + L.d) continue;
      const rr = 0.22 * L.d; ctx.moveTo(p.x + rr, p.y); ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
    }
    if (V.lat !== 'hex') {
      for (let I = ON.I0; I <= ON.I1; I++) { const x = nodePos(L, 'sq', I, 0).x; if (x >= 0 && x <= cw) { ctx.moveTo(x, 0); ctx.lineTo(x, ch); } }
      for (let J = ON.J0; J <= ON.J1; J++) { const y = nodePos(L, 'sq', 0, J).y; if (y >= 0 && y <= ch) { ctx.moveTo(0, y); ctx.lineTo(cw, y); } }
    }
    ctx.stroke(); ctx.restore();
  }
  return { L, P };
}

// Layout and packing without drawing, for the vector (motion) renderer.
// V.boxLines: characters the glyph box is trimmed to (default V.lines), so
// a frame that changes letters keeps the same grid.
function prepJoins(V, size) {
  const FNT = V.font === 'dep' ? DEP : V.font;
  const D = { ...fontDens(FNT, V.px, V.boxLines || V.lines), tight: V.tight };
  const L = layout(V.lines, D, size);
  const ON = shapeOn(buildOnFont(L, V.lat, D, size), V);
  return { L, ON, P: packCircles(V, ON) };
}
