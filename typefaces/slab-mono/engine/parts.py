"""Parts (r03, geometric). Each is constructed once from named parameters and reused; a letter is an assembly of parts.
Every curve is a quarter ellipse with its ends exactly horizontal or vertical, or an exact piece cut from one.
Fragments are traced counter-clockwise (ink on the left of the direction of travel). Curves are tuples (p0, c1, c2, p3)."""
import numpy as np
from .geom import P, quad, quad_fit, split, split_t, split_dir, cross, gap, curvature, bez, pdist
from . import spec as S

LOG = []   # every instance of a part, for the 'identical local geometry' check

def Q(p0, p3, T): return (p0, *quad(p0, p3, T, S.K)[1:])        # quarter ellipse from p0 to p3, tangents meeting at T
def kap(c, end): return abs(curvature(*c, np.array([float(end)]))[0])

def _local(first, seg, origin):
    pts = [first - origin] + [np.asarray(q) - origin for s in seg for q in s[1:]]
    return tuple(tuple(np.round(p, 6)) for p in pts)

def _bracket(corner, sx, sy, into):
    """Quarter-circle fillet at the inside corner between a stem edge and a slab edge."""
    a = corner + P(0, sy * S.BR_Y); b = corner + P(sx * S.BR_X, 0)
    return (a, quad(a, b, corner, S.BR_K)) if into else (b, quad(b, a, corner, S.BR_K))

def foot(xl, xr, L, R, y=0.0, t=S.SLAB):
    """Slab at the foot of the stem [xl, xr]. Enters travelling down the left edge, leaves travelling up the right."""
    seg = []; top = y + t
    if L > 0:
        a, c = _bracket(P(xl, top), -1, +1, True); first = a; seg += [c, ('L', P(xl - L, top)), ('L', P(xl - L, y))]
    else: first = P(xl, y)
    if R > 0:
        b, c = _bracket(P(xr, top), +1, +1, False); seg += [('L', P(xr + R, y)), ('L', P(xr + R, top)), ('L', b), c]
    else: seg += [('L', P(xr, y))]
    LOG.append(('foot', (L, R, t), _local(first, seg, P(xl, y))))
    return first, seg

def head(xl, xr, L, R, y, t=S.SLAB):
    """Slab at the head of the stem. Enters travelling up the right edge, leaves travelling down the left."""
    seg = []; bot = y - t
    if R > 0:
        a, c = _bracket(P(xr, bot), +1, -1, True); first = a; seg += [c, ('L', P(xr + R, bot)), ('L', P(xr + R, y))]
    else: first = P(xr, y)
    if L > 0:
        b, c = _bracket(P(xl, bot), -1, -1, False); seg += [('L', P(xl - L, y)), ('L', P(xl - L, bot)), ('L', b), c]
    else: seg += [('L', P(xl, y))]
    LOG.append(('head', (L, R, t), _local(first, seg, P(xl, y))))
    return first, seg

def ellipse(cx, cy, rx, ry):
    """The four quarter ellipses, counter-clockwise from the right extreme: E->N, N->W, W->S, S->E."""
    E, N, W, So = P(cx + rx, cy), P(cx, cy + ry), P(cx - rx, cy), P(cx, cy - ry)
    return [Q(E, N, P(cx + rx, cy + ry)), Q(N, W, P(cx - rx, cy + ry)), Q(W, So, P(cx - rx, cy - ry)), Q(So, E, P(cx + rx, cy - ry))]

def closed(qs): return [('M', qs[0][0])] + [('C', *q[1:]) for q in qs]
def reverse(c):
    starts = [c[0][1]] + [s[-1] for s in c[1:]]; out = [('M', c[-1][-1])]
    for i in range(len(c) - 1, 0, -1):
        s = c[i]; out.append(('L', starts[i - 1]) if s[0] == 'L' else ('C', s[2], s[1], starts[i - 1]))
    return out

def ring(x0, x1, y0, y1, side, thin):
    """o: outer ellipse in the box, counter inset by 'side' horizontally and 'thin' vertically (vertical stress)."""
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2; rx, ry = (x1 - x0) / 2, (y1 - y0) / 2
    LOG.append(('ring', (side, thin), (rx, ry)))
    return [closed(ellipse(cx, cy, rx, ry)), reverse(closed(ellipse(cx, cy, rx - side, ry - thin)))]

def dot(cx, cy, d=S.DOT):
    LOG.append(('dot', (d,), ())); return closed(ellipse(cx, cy, d / 2, d / 2))

def _reach(outer_piece, inner, target, lo=2.0, hi=120.0):
    """How far the outer ellipse must run on into the stem for the stroke to be 'target' thick where it joins
    (distance from the join point on the stem edge to the inner contour)."""
    for _ in range(50):
        mid = (lo + hi) / 2
        if gap((outer_piece(mid)[3],) * 4, inner) < target: lo = mid
        else: hi = mid
    return (lo + hi) / 2

def under(x, outer, target, y_hi):
    """The point at x that lies exactly 'target' (normal distance) below the curve 'outer'."""
    lo, hi = y_hi - 3 * target, y_hi
    for _ in range(50):
        mid = (lo + hi) / 2
        if gap((P(x, mid),) * 4, outer) > target: lo = mid
        else: hi = mid
    return P(x, (lo + hi) / 2)

def root(xs, cy, Bi, B, target, name):
    """Left half of anything that springs from the right edge xs of a stem (arch, arm): inner quarter ellipse tangent to
    the stem at (xs, cy) rising to the inner top Bi; outer quarter ellipse from the outer top B(d) down to a point d
    inside the stem, cut where it crosses the stem edge. d is solved for the join thickness 'target'.
    -> inner curve Ti->Bi, outer piece B->A (A on the stem edge), the full outer quarter, d"""
    Ti = P(xs, cy); in_l = Q(Ti, Bi, P(xs, Bi[1]))
    full = lambda d: Q(B(d), P(xs - d, cy), P(xs - d, B(d)[1])); piece = lambda d: split(full(d), lambda p: p[0] - xs)[0]
    d = _reach(piece, in_l, target); out_l = piece(d)
    LOG.append((name, (round(float(Bi[0] - xs), 3), round(float(Bi[1] - cy), 3), target), (round(d, 3), round(float(out_l[3][1] - cy), 3))))
    return in_l, out_l, full(d), d

def arch(xs, x2l, x2r, top=S.XH + S.OS):
    """Arch of n m h u. Four quarter ellipses. The two on the left rise from the crotch (inner tangent to the stem, outer
    running on into it) to tops that sit right of centre; the two on the right are the shoulder, falling from those tops
    to the right stem, which stays straight up to SHOULDER_Y.
    The stroke is ARCH thick at the top, the stem's width at the right, BRANCH where it leaves the left stem."""
    cy = top - S.ARCH - S.ARCH_RY; sy = S.SHOULDER_Y * S.XH; w = x2l - xs
    Ni = P(xs + S.ARCH_TOP_IN * w, top - S.ARCH); Ei = P(x2l, sy); Eo = P(x2r, sy)
    in_l, out_l, full, d = root(xs, cy, Ni, lambda d: P(xs + S.ARCH_TOP_OUT * w, top), S.BRANCH, 'arch root')
    No = out_l[0]; in_r = Q(Ni, Ei, P(x2l, Ni[1])); out_r = Q(Eo, No, P(x2r, top))
    return dict(Ti=in_l[0], in_l=in_l, in_r=in_r, Eo=Eo, out_r=out_r, out_l=out_l, out_l_full=full, A=out_l[3], cy=cy, d=d)

def bowl_on_stem(xs, xE, y0=-S.OS, y1=S.XH + S.OS, thick=S.BOWL):
    """Bowl of b d p q, in b-orientation (stem edge xs on the left, extreme xE on the right).
    Counter: a whole ellipse tangent to the stem edge. Outer: an ellipse that runs on into the stem, of which only the
    part right of the stem edge is outline; HAIR thick at both joins and at top and bottom, 'thick' at the extreme.
    -> (outer pieces from the lower join round to the upper join, counter contour, notes)"""
    cy = (y0 + y1) / 2; ry = (y1 - y0) / 2; rxi = (xE - thick - xs) / 2; cxi = xs + rxi
    def outer(d): rxo = (xE - xs + d) / 2; return ellipse(xs - d + rxo, cy, rxo, ry)
    def build(t):
        inner = ellipse(cxi, cy, rxi, ry - t)
        d = _reach(lambda d: split(outer(d)[1], lambda p: p[0] - xs)[0], inner[1], S.HAIR); o = outer(d)
        return inner, d, min(gap(o[1], inner[1]), gap(o[0], inner[0]), gap(o[1], inner[0]))
    # the two tops do not sit over each other, so the counter's height is solved: thinnest point of the bowl = HAIR
    lo, hi = float(S.HAIR), S.HAIR + 20.0
    for _ in range(30):
        mid = (lo + hi) / 2
        if build(mid)[2] < S.HAIR - 0.3: lo = mid
        else: hi = mid
    inner, d, _ = build(hi)
    en, nw, ws, se = outer(d); top_piece, _ = split(nw, lambda p: p[0] - xs); _, bot_piece = split(ws, lambda p: p[0] - xs)
    LOG.append(('bowl_on_stem', (round(xE - xs, 3), thick), (round(d, 3), round(float(top_piece[3][1] - cy), 3)))); TOP = ry - float(inner[0][3][1] - cy)
    return [bot_piece, se, en, top_piece], reverse(closed(inner)), dict(d=d, join=float(top_piece[3][1]), top=hi)

KAP_BALL = 2.0 / S.BALL

def ball_end(Ni, N, xE, cyb, kap_i, kap_o, d=S.BALL):
    """A stroke that turns down into a ball: neck Ni->W under the stroke, the lower half of the ball W->S->E, and the
    outer curve E->N back to the top. Ni and N are the inner and outer tops of the stroke (both horizontal).
    Neck and outer curve are quadrants whose handles are solved for curvature continuity with the ball and with the
    stroke they continue (kap_i, kap_o). -> neck, q1, q2, outer, notes"""
    r = d / 2; W, So, E = P(xE - d, cyb), P(xE - r, cyb - r), P(xE, cyb)
    neck, a0, a1, ra = quad_fit(Ni, W, P(W[0], Ni[1]), kap_i, 2.0 / d); out, b0, b1, rb = quad_fit(E, N, P(E[0], N[1]), 2.0 / d, kap_o)
    LOG.append(('ball_end', (d,), ()))
    return neck, Q(W, So, P(W[0], So[1])), Q(So, E, P(E[0], So[1])), out, dict(k_neck=(a0, a1), k_out=(b0, b1), ratio_neck=ra, ratio_out=rb)

def open_bowl(x0, x1, y0=-S.OS, y1=S.XH + S.OS, wy=None, left=S.C_BOWL, back=0.0, inset=0.0):
    """The shared bowl of c and e: o's outer ellipse; left side C_BOWL thick; the lower arc LOW_ARC thick, running on round
    to the right and cut level at TIP_Y, HAIR thick at the cut. All curves are in direction of travel.
    -> dict: nw, ws (outer, N->W->S), tip_o (S->cut), tip_i (cut->Si), sw (Si->Wi), wn (Wi->Ni), points N, Ni, cx, cy"""
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2; rx, ry = (x1 - x0) / 2, (y1 - y0) / 2; ty = S.TIP_Y * S.XH; lvl = lambda p: p[1] - ty
    en, nw, ws, se = ellipse(cx, cy, rx, ry); tip_o, _ = split(se, lvl)
    # the top sits right of centre (CE_TOP): the upper left quarter is wider, the upper right fuller
    xt = x0 + S.CE_TOP * (x1 - x0); N = P(xt, y1); W = P(x0, cy); nw = Q(N, W, P(x0, y1))
    ex = x1 - inset; ey = y1 - (ex - xt); en = Q(P(ex, ey), N, P(ex, y1))      # upper right (e): a quarter circle
    rxl = (2 * rx - left - S.HAIR) / 2; cxl = x0 + left + rxl        # lower inner: half an ellipse
    ySi = cy - ry * np.sqrt(1 - ((cxl - cx) / rx) ** 2) + S.LOW_ARC      # LOW_ARC above the outer ellipse at that x
    Wi, Si, Ei, Ni = P(x0 + left, cy if wy is None else wy), P(cxl, ySi), P(x1 - S.HAIR, cy), (P(xt, y1 - S.HAIR) if not back else under(xt - back, nw, S.HAIR, y1))
    # the inner right extreme is placed so the tail is exactly HAIR wide (measured level) where it is cut
    lo, hi = 0.0, 2.0 * S.HAIR
    for _ in range(50):
        mid = (lo + hi) / 2; Ei = P(x1 - mid, cy); low_r, _ = split(Q(Si, Ei, P(Ei[0], Si[1])), lvl)
        if tip_o[3][0] - low_r[3][0] < S.HAIR: lo = mid
        else: hi = mid
    tip_i = (low_r[3], low_r[2], low_r[1], low_r[0])
    LOG.append(('open_bowl', (rx, ry), ()))
    return dict(en=en, nw=nw, ws=ws, tip_o=tip_o, tip_i=tip_i, sw=Q(Si, Wi, P(Wi[0], Si[1])), wn=Q(P(Wi[0], cy), Ni, P(Wi[0], Ni[1])),
                N=N, Ni=Ni, ey=ey, ex=ex, cx=cx, cy=cy, x0=x0, x1=x1)


# --- r06 ---
def build(items):
    """A contour from an ordered list of curves (p0, c1, c2, p3) and points (line to). Gaps between items are lines."""
    out = []; cur = None
    for it in items:
        if len(it) == 4 and hasattr(it[0], '__len__'):
            if cur is None: out.append(('M', it[0]))
            elif np.hypot(*(it[0] - cur)) > 1e-6: out.append(('L', it[0]))
            out.append(('C', it[1], it[2], it[3])); cur = it[3]
        else:
            q = P(*it)
            if cur is None: out.append(('M', q))
            elif np.hypot(*(q - cur)) > 1e-6: out.append(('L', q))
            cur = q
    return out

def _is_curve(it): return len(it) == 4 and hasattr(it[0], '__len__')
def flipx(items, ax):
    """Mirror a run of items about the upright line x = ax; the order is reversed so the travel stays counter-clockwise."""
    m = lambda q: P(2 * ax - q[0], q[1])
    return [tuple(m(q) for q in it[::-1]) if _is_curve(it) else m(it) for it in items[::-1]]
def rot180(items, cx2, cy2=0.0):
    """Turn half a circle: (x, y) -> (cx2 - x, cy2 - y). Order and direction of travel are kept."""
    m = lambda q: P(cx2 - q[0], cy2 - q[1])
    return [tuple(m(q) for q in it) if _is_curve(it) else m(it) for it in items]

def hook(xa, xb, top, peak, peak_in, reach, drop, ry_in, thick=S.SLAB, lean=0.0, width=None):
    """A stem [xa, xb] that turns over to the right and ends in a ball hanging down (f; turned or mirrored for j, a, g, y).
    Outer: a quarter circle from the stem's far edge to the peak, then the curve into the ball. Inner: a quarter ellipse
    from the near edge to an inner peak that sits left of the outer one ('thick' below the outer contour), then the neck.
    lean: the stroke arrives leaning (dx per unit of height, towards the ball) instead of upright. Both quarters are then cut
    where their tangent has that lean, and xa is solved so the straight stroke between the two cuts is 'width' thick.
    -> items in travel order (up the near edge ... down the far edge), notes"""
    def make(xa_):
        N = P(xb + peak, top); cy_o = top - (N[0] - xa_); outer = Q(N, P(xa_, cy_o), P(xa_, top))
        Ni = under(xb + peak_in, outer, thick, top); inner = Q(P(xb, Ni[1] - ry_in), Ni, P(xb, Ni[1])); return N, Ni, outer, inner
    if lean:
        u = P(lean, 1.0) / np.hypot(lean, 1.0); lo, hi = xb - 3 * width, xb - 0.2 * width
        for _ in range(50):
            xa = (lo + hi) / 2; N, Ni, outer, inner = make(xa); po = split_dir(outer, u)[0][3]; pi = split_dir(inner, u)[1][0]
            if abs(float((pi - po)[0] * u[1] - (pi - po)[1] * u[0])) > width: lo = xa
            else: hi = xa
    N, Ni, outer, inner = make(xa)
    neck, q1, q2, out, info = ball_end(Ni, N, xb + reach, top - drop, kap(inner, 1), kap(outer, 0))
    LOG.append(('hook', (peak, peak_in, reach, drop, ry_in, thick, lean), ()))
    if lean: outer = split_dir(outer, u)[0]; inner = split_dir(inner, u)[1]
    info['taper'] = [round(float(v), 2) for v in thickness_along(inner, [outer, out], 11)]      # stroke thickness from the stem to the inner peak
    return [inner, neck, q1, q2, out, outer], info

def tail(xl, xr, xE, cy_l, cy_r=None, tip=S.TIP_Y * S.XH, low=S.TAIL_ARC):
    """A stem [xl, xr] that turns right along the baseline and rises to a level cut (t, a). Outer: two quarter ellipses
    meeting at the lowest point, the left one starting at height cy_l on the stem's left edge, the right one reaching its
    extreme at cy_r; inner: half a circle from the right edge; both run straight up to the cut, HAIR apart.
    -> items in travel order (down the left edge ... up the right edge)"""
    cy_r = cy_l if cy_r is None else cy_r
    So = P((xl + xE) / 2, -S.OS); xi = xE - S.HAIR; r = (xi - xr) / 2; Si = P(xr + r, -S.OS + low); cyi = Si[1] + r
    assert cy_r <= tip and cyi <= tip
    LOG.append(('tail', (round(xE - xr, 3), round(cy_l, 3), round(cy_r, 3), low), ()))
    return [Q(P(xl, cy_l), So, P(xl, So[1])), Q(So, P(xE, cy_r), P(xE, So[1])), P(xE, tip), P(xi, tip),
            Q(P(xi, cyi), Si, P(xi, Si[1])), Q(Si, P(xr, cyi), P(xr, Si[1]))]

def notch(xb, curve, r, side=-1):
    """Rounds the inside corner where an upright edge at x = xb, travelled downwards, meets a curve that leaves it
    (the beak of s, C, G, S): a circle of radius r touching both. The circle sits on 'side' of the edge (-1 = left).
    'curve' is in travel direction, starting at or beyond the edge. -> (fillet arcs, the rest of the curve, height of the touch)"""
    cx_ = xb + side * r; lo = float(split(curve, lambda p: p[0] - cx_)[0][3][1]); hi = lo + 4 * r     # from on the curve to well above it
    for _ in range(60):
        mid = (lo + hi) / 2
        if pdist(P(cx_, mid), curve) < r: lo = mid
        else: hi = mid
    C = P(cx_, (lo + hi) / 2); t = np.linspace(0, 1, 4001); pts = bez(*curve, t); i = int(np.hypot(*(pts - C).T).argmin()); tp = pts[i]
    _, rest = split_t(curve, float(t[i])); a1 = float(np.arctan2(tp[1] - C[1], tp[0] - C[0])); a0 = 0.0 if side < 0 else np.pi
    sweep = (a1 - a0) if side < 0 else (a1 - a0)
    if side < 0:
        while sweep > 0: sweep -= 2 * np.pi          # clockwise from the touch on the edge
    else:
        while sweep < 0: sweep += 2 * np.pi
    arcs = arc(C, r, a0, sweep); rest = (arcs[-1][3], *rest[1:])
    LOG.append(('notch', (r,), (round(float(np.degrees(abs(sweep))), 2),)))
    return arcs, rest, float(C[1])

def thickness_along(inner, outers, n=41):
    """Normal thickness at n stations along the curve 'inner': distance to the nearest point of the curves 'outers'."""
    return np.array([min(pdist(bez(*inner, t), o, 800) for o in outers) for t in np.linspace(0, 1, n)])

def arc(C, r, a0, sweep):
    """Circle arc as cubics, split wherever its tangent is level or upright so every extreme carries a point."""
    out = []; sg = 1.0 if sweep > 0 else -1.0; a = a0; end = a0 + sweep; q = np.pi / 2
    while abs(end - a) > 1e-9:
        nxt = (np.floor(a / q + 1e-9) + 1) * q if sg > 0 else (np.ceil(a / q - 1e-9) - 1) * q
        b = min(nxt, end) if sg > 0 else max(nxt, end); h = 4 / 3 * np.tan(abs(b - a) / 4) * r
        p0 = C + r * P(np.cos(a), np.sin(a)); p3 = C + r * P(np.cos(b), np.sin(b))
        out.append((p0, p0 + sg * h * P(-np.sin(a), np.cos(a)), p3 - sg * h * P(-np.sin(b), np.cos(b)), p3)); a = b
    return out

def poly(pts):
    """Closed straight-sided outline. A point given as (x, y, 'b') is a slab-to-stroke corner and is rounded:
    radius BR_X, reduced so the arc takes no more than FILLET_REACH of either side. -> items for build()"""
    n = len(pts); items = []
    for i, pt in enumerate(pts):
        c = P(pt[0], pt[1])
        if len(pt) == 2: items.append(c); continue
        a = P(*pts[i - 1][:2]); b = P(*pts[(i + 1) % n][:2]); u = (c - a) / np.hypot(*(c - a)); v = (b - c) / np.hypot(*(b - c))
        cr = float(u[0] * v[1] - u[1] * v[0]); phi = float(np.arccos(np.clip(u @ v, -1, 1))); r = min(S.BR_X, S.FILLET_REACH / np.tan(phi / 2))
        t = r * np.tan(phi / 2); sg = 1.0 if cr > 0 else -1.0; start = c - u * t; C = start + sg * r * P(-u[1], u[0])
        a0 = float(np.arctan2(*(start - C)[::-1])); items += arc(C, r, a0, sg * phi)
        LOG.append(('fillet', (round(np.degrees(phi), 2),), (round(r, 3),)))
    return items
