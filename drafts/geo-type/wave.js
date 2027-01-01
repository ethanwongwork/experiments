// ─────────────── Rule wave: the piece's one motion ───────────────
// The pixel circles hold. The gap and edge circles close to nothing and open
// again as a wave crosses the frame from top left to bottom right.
// 64 frames at 8 a second; every frame depends only on its number.
const N = 64, FPS = 8, CROSS = 1.5, RAMP = 0.26;
// strength: the share of the wave in which the small circles are closed
const WAVE = { none: 0, low: 0.25, medium: 0.5, high: 0.75 };
const TAU = Math.PI * 2;
const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x;
const quint = x => x < 0.5 ? 16 * x ** 5 : 1 - (-2 * x + 2) ** 5 / 2;

// size of a small circle (0 to 1) at frame f, for its diagonal position q (0 to 1)
function waveScale(f, q, share) {
  if (!share) return 1;
  const p = (((f / N - CROSS * q) % 1) + 1) % 1;        // 0 and 1: fully open, 0.5: closed
  const open = Math.abs(p - 0.5) * 2;
  return quint(clamp01((open - share + RAMP / 2) / RAMP));
}

const PREP = new Map();
const prepView = V => PREP.get(V) || PREP.set(V, prepJoins(V, { w: W, h: HH })).get(V);

// Draws view V at frame f. Returns how many circles were drawn.
function drawWave(V, cv, f, strength) {
  const { L, ON, P } = prepView(V), sc = cv.width / W, ctx = cv.getContext('2d');
  const ink = V.black ? '#fff' : '#000', paper = V.black ? '#000' : '#fff', share = WAVE[strength];
  ctx.setTransform(sc, 0, 0, sc, 0, 0);
  ctx.fillStyle = paper; ctx.fillRect(0, 0, W, HH);
  const lw = Math.max(V.rw * L.d, 1 / sc);
  const rings = new Path2D(), discs = new Path2D();
  let n = 0;
  for (const c of P.circles) {
    const x = L.offX + c.x * L.d, y = L.offY + c.y * L.d, r0 = c.R * L.d;
    const s = c.kind === 'bead' ? 1 : waveScale(f, clamp01((x + y) / (W + HH)), share), r = r0 * s;
    // a closing circle leaves before it is a speck smaller than its own line
    if (s < 1 && r < Math.min(1.5 * lw, r0 * 0.6)) continue;
    const path = V.style[c.kind] === 'fill' ? discs : rings;
    path.moveTo(x + r, y); path.arc(x, y, r, 0, TAU); n++;
  }
  if (V.ghost) {
    ctx.strokeStyle = V.black ? 'rgba(255,255,255,.26)' : 'rgba(0,0,0,.18)'; ctx.lineWidth = Math.max(0.8, 0.5 / sc); ctx.beginPath();
    for (let I = ON.I0; I <= ON.I1; I++) { const x = L.offX + I * L.d; ctx.moveTo(x, 0); ctx.lineTo(x, HH); }
    for (let J = ON.J0; J <= ON.J1; J++) { const y = L.offY + J * L.d; ctx.moveTo(0, y); ctx.lineTo(W, y); }
    for (let J = ON.J0; J <= ON.J1; J++) for (let I = ON.I0; I <= ON.I1; I++) {
      const x = L.offX + I * L.d, y = L.offY + J * L.d, r = 0.22 * L.d; ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU);
    }
    ctx.stroke();
  }
  ctx.strokeStyle = ctx.fillStyle = ink; ctx.lineWidth = lw;
  ctx.stroke(rings); ctx.fill(discs);
  return n;
}
