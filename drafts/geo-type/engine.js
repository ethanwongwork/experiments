const W = 1080, HH = 1920, SQ3 = Math.sqrt(3);

// distance from a skeleton point to the glyph's centre lines
const segCache = {};
function glyphSegs(ch) {
  if (segCache[ch]) return segCache[ch];
  const out = [];
  for (const sp of spines(ch)) {
    if (sp.dot) { out.push([sp.P[0], sp.P[0]]); continue; }
    const m = sp.pts.length;
    for (let i = 0; i < m - 1; i += 3) out.push([sp.pts[i], sp.pts[Math.min(m - 1, i + 3)]]);
    if (sp.closed) out.push([sp.pts[m - 1], sp.pts[0]]);
  }
  return (segCache[ch] = out);
}
function skelDist(ch, x, y) {
  let d = Infinity;
  for (const [a, b] of glyphSegs(ch)) {
    const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy;
    let t = L2 ? ((x - a.x) * dx + (y - a.y) * dy) / L2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const e = Math.hypot(x - a.x - dx * t, y - a.y - dy * t); if (e < d) d = e;
  }
  return d;
}

// Densities: nodes per glyph box and skeleton units per node. The stroke is 2
// units, so q = 1 puts two circles across it, 2/3 three, 1/2 four. "thin"
// puts nodes on the centre lines themselves, one circle across.
const DENS = {
  thin:   { q: 1,     nx: 7,  ny: 11, thr: 0.5,  gap: 2 },
  coarse: { q: 1,     nx: 8,  ny: 12, thr: 1.0,  gap: 2 },
  mid:    { q: 2 / 3, nx: 12, ny: 18, thr: 1.0,  gap: 3 },
  fine:   { q: 0.5,   nx: 16, ny: 24, thr: 1.0,  gap: 4 },
  xfine:  { q: 1 / 3, nx: 24, ny: 36, thr: 1.0,  gap: 6 },
};

// Layout on the lattice: every glyph starts on a node, gaps are whole nodes,
// the margin equals the gap. The direction with room left over widens its
// gaps by whole nodes and splits the remainder between its two margins.
function layout(lines, D, size) {
  const cols = Math.max(...lines.map(l => l.length)), rows = lines.length, g = D.gap;
  const needW = cols * D.nx + (cols - 1) * g + 2 * g, needH = rows * D.ny + (rows - 1) * g + 2 * g;
  const d = Math.min(size.w / needW, size.h / needH);
  const aw = size.w / d, ah = size.h / d;
  // bitmap fonts: gaps may be fractional; each glyph's corner is then
  // rounded to the nearest node, so the slack is spread over every gap
  // (across only for a grid of equal lines: copy keeps its tracking)
  const grid = !D.tight && lines.every(l => l.length === cols);
  const flx = D.font && grid ? (x => x) : Math.floor, fly = D.font ? (x => x) : Math.floor;
  const gx = cols > 1 ? Math.max(g, flx((aw - 2 * g - cols * D.nx) / (cols - 1))) : g;
  const gy = rows > 1 ? Math.max(g, fly((ah - 2 * g - rows * D.ny) / (rows - 1))) : g;
  const rnd = D.font ? Math.round : (x => x);
  // a glyph spans nx - 1 node pitches centre to centre, so add one back
  const mL = (aw - cols * D.nx - (cols - 1) * gx + 1) / 2, mT = (ah - rows * D.ny - (rows - 1) * gy + 1) / 2;
  const x0 = 3 - (D.nx - 1) * D.q / 2, y0 = 5 - (D.ny - 1) * D.q / 2;
  const cells = [];
  lines.forEach((l, r) => [...l].forEach((ch, c) => {
    if (ch === ' ' || !(D.font ? D.font.glyphs[ch] : GLYPHS[ch])) return;
    const left = (mL + rnd(c * (D.nx + gx))) * d, top = (mT + rnd(r * (D.ny + gy))) * d;
    cells.push({ ch, r, c, left, top, x0, y0 }); // pixel → skeleton: x0 + (px - left) / d * q
  }));
  const rowTop = r => (mT + rnd(r * (D.ny + gy))) * d;
  return { d, offX: mL * d, offY: mT * d, cells, gx, gy, mL, mT, rows, rowTop, rowH: D.ny * d };
}

// The lattice: node (I, J) → pixel. Square: a grid of pitch d. Hexagonal:
// rows d·√3/2 apart, every other row shifted half a pitch.
function nodePos(L, lat, I, J) {
  if (lat === 'hex') return { x: L.offX + (I + (J & 1) / 2) * L.d, y: L.offY + J * L.d * SQ3 / 2 };
  return { x: L.offX + I * L.d, y: L.offY + J * L.d };
}

function buildOn(L, lat, D, size) {
  const vy = lat === 'hex' ? SQ3 / 2 : 1;
  const I0 = Math.floor(-L.offX / L.d) - 3, I1 = Math.ceil((size.w - L.offX) / L.d) + 3;
  const J0 = Math.floor(-L.offY / (L.d * vy)) - 3, J1 = Math.ceil((size.h - L.offY) / (L.d * vy)) + 3;
  const NI = I1 - I0 + 1, NJ = J1 - J0 + 1, on = new Uint8Array(NI * NJ);
  for (let J = J0; J <= J1; J++) for (let I = I0; I <= I1; I++) {
    const p = nodePos(L, lat, I, J);
    for (const c of L.cells) {
      const sx = c.x0 + (p.x - c.left) / L.d * D.q, sy = c.y0 + (p.y - c.top) / L.d * D.q;
      if (sx < -1.3 || sx > 7.3 || sy < -1.3 || sy > 11.3) continue;
      if (skelDist(c.ch, sx, sy) <= D.thr + 1e-6) { on[(J - J0) * NI + (I - I0)] = 1; break; }
    }
  }
  const get = (I, J) => (I < I0 || I > I1 || J < J0 || J > J1) ? 0 : on[(J - J0) * NI + (I - I0)];
  return { get, I0, I1, J0, J1 };
}

function astroidIn(dx, dy, a) { // |x|^(2/3) + |y|^(2/3) <= a^(2/3)
  return Math.cbrt(dx * dx) + Math.cbrt(dy * dy) <= Math.cbrt(a * a);
}

// Classify one point (lattice units u, v) as ink or paper.
function makeClassifier(P, ON) {
  const R = P.rho, R2 = R * R, hex = P.lat === 'hex', vy = hex ? SQ3 / 2 : 1, nMax = hex ? 3 : 4;
  const ea = P.ea || 0.8, eb = P.eb || 0.42;
  const inShape = (dx, dy, I, J) => {
    if (P.shape === 'alt') { // circles on even nodes, astroids on odd
      if (((I + J) & 1) === 0) return dx * dx + dy * dy < R2;
      return astroidIn(dx, dy, P.a2);
    }
    if (P.shape === 'ellipse') {
      const horiz = ((I + J) & 1) === 0;
      const x = horiz ? dx : dy, y = horiz ? dy : dx; return (x * x) / (ea * ea) + (y * y) / (eb * eb) < 1;
    }
    return dx * dx + dy * dy < R2;
  };
  const reach = (P.shape === 'ellipse' ? Math.max(ea, eb) : P.shape === 'alt' ? Math.max(R, P.a2) : R) + (P.rule === 'rings' ? P.w : 0);
  // interstice: the corners around a point and their centre
  const inter = (u, v) => {
    if (!hex) {
      const ci = Math.floor(u), cj = Math.floor(v);
      return { n: ON.get(ci, cj) + ON.get(ci + 1, cj) + ON.get(ci, cj + 1) + ON.get(ci + 1, cj + 1), cx: ci + 0.5, cy: cj + 0.5 };
    }
    // the three nearest nodes of the triangular lattice
    const jv = v / vy, best = [];
    for (let J = Math.floor(jv) - 1; J <= Math.floor(jv) + 2; J++) {
      const sh = (J & 1) / 2;
      for (let I = Math.floor(u - sh) - 1; I <= Math.floor(u - sh) + 2; I++) {
        const dx = u - (I + sh), dy = v - J * vy; best.push([dx * dx + dy * dy, I, J]);
      }
    }
    best.sort((a, b) => a[0] - b[0]);
    let n = 0, cx = 0, cy = 0;
    for (let k = 0; k < 3; k++) { const [, I, J] = best[k]; n += ON.get(I, J); cx += I + (J & 1) / 2; cy += J * vy; }
    return { n, cx: cx / 3, cy: cy / 3 };
  };
  // a centre circle of the second lattice is on when kB of its four corners
  // are on; kB 'diag' also turns it on when two opposite corners are, so
  // 45° strokes keep their centres
  const centreOn = (I, J) => {
    const a = ON.get(I, J), b = ON.get(I + 1, J), c = ON.get(I, J + 1), d = ON.get(I + 1, J + 1);
    if (P.kB === 'diag') return (a & d) | (b & c);
    return a + b + c + d >= P.kB;
  };
  return (u, v) => {
    let on = 0, all = 0, ring = Infinity;
    const j0 = Math.floor((v - reach) / vy), j1 = Math.ceil((v + reach) / vy);
    for (let J = j0; J <= j1; J++) {
      const sh = hex ? (J & 1) / 2 : 0, cy = J * vy;
      const i0 = Math.floor(u - sh - reach), i1 = Math.ceil(u - sh + reach);
      for (let I = i0; I <= i1; I++) {
        const dx = u - (I + sh), dy = v - cy;
        const o = ON.get(I, J);
        if (P.rule === 'rings') { if (o) { const e = Math.abs(Math.hypot(dx, dy) - R); if (e < ring) ring = e; } continue; }
        if (inShape(dx, dy, I, J)) { all++; on += o; }
      }
    }
    // second lattice at the cell centres: a centre circle is on when kB of
    // the four circles around it are on
    if (P.dbl) {
      const rb = P.rhoB, rb2 = rb * rb;
      for (let J = Math.floor(v - rb - 0.5); J <= Math.ceil(v + rb); J++) for (let I = Math.floor(u - rb - 0.5); I <= Math.ceil(u + rb); I++) {
        const dx = u - (I + 0.5), dy = v - (J + 0.5);
        if (dx * dx + dy * dy < rb2) { all++; if (centreOn(I, J)) on++; }
      }
    }
    switch (P.rule) {
      case 'rings': return ring < P.w;
      case 'union': if (on) return true; if (all) return false; return inter(u, v).n >= P.k;
      case 'stars': { if (on) return true; if (all) return false; const t = inter(u, v); return t.n >= (P.k || 2) && t.n < nMax; }
      case 'astroid': {
        const t = inter(u, v);
        if (t.n === nMax && astroidIn(u - t.cx, v - t.cy, P.a)) return false;
        if (on) return true; if (all) return false; return t.n >= (P.k || 2);
      }
      case 'xor': if (on) return (on & 1) === 1; if (all) return false; return P.k ? inter(u, v).n >= P.k : false;
      case 'field': return ((all & 1) === 1) !== (on > 0);
    }
    return false;
  };
}

// Render a view into a canvas; the logical frame is 1080 × 1920 at any size.
function renderView(V, canvas) {
  const cw = canvas.width, ch = canvas.height, k = cw / W;
  const size = { w: cw, h: ch };
  const D = DENS[V.dens];
  const L = layout(V.lines, D, size);
  const ON = buildOn(L, V.lat, D, size);
  const cls = makeClassifier(V, ON);
  const SS = 2, w = cw * SS, h = ch * SS;
  const mask = new Uint8Array(w * h);
  // skip buckets far from any on node (except Field, which fills the frame)
  const bs = L.d, BW = Math.ceil(cw / bs) + 1, BH = Math.ceil(ch / bs) + 1, act = new Uint8Array(BW * BH);
  if (V.rule === 'field') act.fill(1); else {
    const rad = Math.ceil((V.shape === 'ellipse' ? 1 : V.rho) + 1.2);
    for (let J = ON.J0; J <= ON.J1; J++) for (let I = ON.I0; I <= ON.I1; I++) {
      if (!ON.get(I, J)) continue;
      const p = nodePos(L, V.lat, I, J), bx = Math.floor(p.x / bs), by = Math.floor(p.y / bs);
      for (let y = by - rad; y <= by + rad; y++) for (let x = bx - rad; x <= bx + rad; x++) if (x >= 0 && y >= 0 && x < BW && y < BH) act[y * BW + x] = 1;
    }
  }
  for (let py = 0; py < h; py++) {
    const y = (py + 0.5) / SS, v = (y - L.offY) / L.d, brow = Math.floor(y / bs) * BW;
    for (let px = 0; px < w; px++) {
      const x = (px + 0.5) / SS;
      if (!act[brow + Math.floor(x / bs)]) continue;
      if (cls((x - L.offX) / L.d, v)) mask[py * w + px] = 1;
    }
  }
  // outline: keep only ink within lw of paper
  if (V.outline) {
    const outlineRow = typeof V.outline === 'function' ? V.outline : () => true;
    const lw = Math.max(1.5, (V.lw || 0.11) * L.d) * SS, offs = [];
    for (let a = 0; a < 16; a++) offs.push([Math.round(Math.cos(a / 16 * Math.PI * 2) * lw), Math.round(Math.sin(a / 16 * Math.PI * 2) * lw)]);
    const rowOf = y => { for (let r = 0; r < L.rows; r++) { const t = L.rowTop(r); if (y >= t - L.d * 2 && y < t + L.rowH + L.d * 2) return r; } return -1; };
    const out = mask.slice();
    for (let py = 0; py < h; py++) {
      const r = rowOf(py / SS); if (r < 0 || !outlineRow(r)) continue;
      for (let px = 0; px < w; px++) {
        if (!mask[py * w + px]) continue;
        let edge = false;
        for (const [ox, oy] of offs) { const X = px + ox, Y = py + oy; if (X < 0 || Y < 0 || X >= w || Y >= h || !mask[Y * w + X]) { edge = true; break; } }
        out[py * w + px] = edge ? 1 : 0;
      }
    }
    mask.set(out);
  }
  const ink = V.black ? 255 : 0, paper = V.black ? 0 : 255;
  const ctx = canvas.getContext('2d'), img = ctx.createImageData(cw, ch), dd = img.data;
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    let s = 0; for (let a = 0; a < SS; a++) for (let b = 0; b < SS; b++) s += mask[(y * SS + a) * w + x * SS + b];
    const c = paper + (ink - paper) * s / (SS * SS), i = (y * cw + x) * 4;
    dd[i] = dd[i + 1] = dd[i + 2] = c; dd[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  if (V.ghost) {
    ctx.save(); ctx.strokeStyle = V.black ? 'rgba(255,255,255,.3)' : 'rgba(0,0,0,.22)'; ctx.lineWidth = Math.max(0.6, k * 0.9); ctx.beginPath();
    for (let J = ON.J0; J <= ON.J1; J++) for (let I = ON.I0; I <= ON.I1; I++) {
      const p = nodePos(L, V.lat, I, J);
      if (p.x < -L.d * 2 || p.y < -L.d * 2 || p.x > cw + L.d * 2 || p.y > ch + L.d * 2) continue;
      if (V.shape === 'alt' && ((I + J) & 1)) { const a = V.a2 * L.d; for (let t = 0; t <= 64; t++) { const th = t / 64 * Math.PI * 2, c = Math.cos(th), s = Math.sin(th); const x = p.x + a * c * c * c, y = p.y + a * s * s * s; t ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } }
      else if (V.shape === 'ellipse') { const hz = ((I + J) & 1) === 0, ea = (V.ea || 0.8) * L.d, eb = (V.eb || 0.42) * L.d; ctx.moveTo(p.x + (hz ? ea : eb), p.y); ctx.ellipse(p.x, p.y, hz ? ea : eb, hz ? eb : ea, 0, 0, Math.PI * 2); }
      else { ctx.moveTo(p.x + V.rho * L.d, p.y); ctx.arc(p.x, p.y, V.rho * L.d, 0, Math.PI * 2); }
    }
    if (V.dbl) for (let J = ON.J0; J <= ON.J1; J++) for (let I = ON.I0; I <= ON.I1; I++) {
      const p = nodePos(L, V.lat, I + 0.5, J + 0.5);
      if (p.x < -L.d * 2 || p.y < -L.d * 2 || p.x > cw + L.d * 2 || p.y > ch + L.d * 2) continue;
      ctx.moveTo(p.x + V.rhoB * L.d, p.y); ctx.arc(p.x, p.y, V.rhoB * L.d, 0, Math.PI * 2);
    }
    ctx.stroke(); ctx.restore();
  }
  return L;
}

function measure(canvas, black) {
  const cw = canvas.width, ch = canvas.height, d = canvas.getContext('2d').getImageData(0, 0, cw, ch).data, bg = black ? 0 : 255;
  let x0 = cw, y0 = ch, x1 = -1, y1 = -1;
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const i = (y * cw + x) * 4; if (Math.abs(d[i] - bg) > 100) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  return { l: x0, t: y0, r: cw - 1 - x1, b: ch - 1 - y1 };
}
