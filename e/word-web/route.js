// How cleanly a web's arrows are routed, for choosing each arrow's own curve.
//
//   routeScore(web) → { cut, shallow, sliver, near, bend, score, byEdge }
//
// cut      length of arrow running through another letter's clearing (it would be cut off
//          there and leave a stub beside other lines); the goal is none
// shallow  crossings under 55°: each scores how far short of 55° it is; the goal is crossings
//          close to a right angle
// sliver   crossings closer together than a few line widths, which leave tiny shapes of
//          ground between the lines; the goal is even, open space round every crossing
// near     clear.js's problems: lines running close, crossing under 20°, heads against lines
// bend     how far each arrow's bend strays from the house bend (22°), so curves stay calm
//          unless a cleaner crossing needs them to change
// byEdge   per arrow, how much of the score it takes part in, so a search can work on those

import { clearance } from './clear.js';

const HOUSE = 22, WIDE = 55;

export function routeScore(web) {
  const lw = web.lw;
  const rings = web.rings();
  const nodes = [...web.nodes.values()];
  const edges = web.edges;
  const polys = edges.map((e) => web.curve(e).pts);
  const byEdge = new Array(edges.length).fill(0);
  const add = (i, v) => (byEdge[i] += v);

  // Cut-offs: any stretch of an arrow inside another letter's clearing, plus a little room.
  let cut = 0;
  polys.forEach((P, i) => {
    const e = edges[i];
    for (let k = 1; k < P.length; k++) {
      const [x0, y0] = P[k - 1], [x1, y1] = P[k];
      const L = Math.hypot(x1 - x0, y1 - y0), m = Math.max(1, Math.round(L / 4));
      for (let j = 0; j < m; j++) {
        const x = x0 + ((x1 - x0) * j) / m, y = y0 + ((y1 - y0) * j) / m;
        for (const n of nodes) {
          if (n === e.a || n === e.b) continue;
          const r = rings.get(n) + lw * 2;
          const d = Math.hypot(n.x - x, n.y - y);
          if (d < r) {
            const v = (L / m) * (1 + (r - d) / r);
            cut += v;
            add(i, v);
          }
        }
      }
    }
  });

  // Crossings: their angles, and how close they sit to one another.
  const xs = [];
  for (let i = 0; i < polys.length; i++)
    for (let j = i + 1; j < polys.length; j++) {
      const shared = [edges[i].a, edges[i].b].find((n) => n === edges[j].a || n === edges[j].b);
      const P = polys[i], Q = polys[j];
      for (let a = 1; a < P.length; a++)
        for (let b = 1; b < Q.length; b++) {
          const p0 = P[a - 1], p1 = P[a], q0 = Q[b - 1], q1 = Q[b];
          const rx = p1[0] - p0[0], ry = p1[1] - p0[1], sx = q1[0] - q0[0], sy = q1[1] - q0[1];
          const den = rx * sy - ry * sx;
          if (Math.abs(den) < 1e-9) continue;
          const t = ((q0[0] - p0[0]) * sy - (q0[1] - p0[1]) * sx) / den, u = ((q0[0] - p0[0]) * ry - (q0[1] - p0[1]) * rx) / den;
          if (t < 0 || t > 1 || u < 0 || u > 1) continue;
          const x = p0[0] + rx * t, y = p0[1] + ry * t;
          if (shared && Math.hypot(x - shared.x, y - shared.y) < rings.get(shared) * 1.6) continue;
          const ang = (Math.acos(Math.min(1, Math.abs(rx * sx + ry * sy) / (Math.hypot(rx, ry) * Math.hypot(sx, sy)))) * 180) / Math.PI;
          xs.push({ x, y, ang, i, j });
        }
    }
  let shallow = 0;
  for (const c of xs)
    if (c.ang < WIDE) {
      const v = ((WIDE - c.ang) / WIDE) ** 2 * 4;
      shallow += v;
      add(c.i, v), add(c.j, v);
    }
  let sliver = 0;
  const S = lw * 6 + 24;
  for (let a = 0; a < xs.length; a++)
    for (let b = a + 1; b < xs.length; b++) {
      const d = Math.hypot(xs[a].x - xs[b].x, xs[a].y - xs[b].y);
      if (d >= S) continue;
      const v = (S - d) / S;
      sliver += v;
      for (const i of new Set([xs[a].i, xs[a].j, xs[b].i, xs[b].j])) add(i, v);
    }

  const { problems } = clearance(web);
  const near = problems.length;
  for (const p of problems) add(p.a, 3), add(p.b, 3);

  let bend = 0;
  edges.forEach((e, i) => {
    const deg = ((e.bend ?? (HOUSE * Math.PI) / 180) * 180) / Math.PI;
    bend += ((Math.abs(deg) - HOUSE) / 20) ** 2 + (deg < 0 ? 0.6 : 0);
  });

  const score = cut * 0.08 + shallow * 1 + sliver * 2 + near * 6 + bend * 0.15;
  return { cut, shallow, sliver, near, bend, score, crossings: xs.length, byEdge };
}
