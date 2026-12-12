"""Cubic Bezier helpers. A contour is a list of ('M', p), ('L', p), ('C', c1, c2, p); closed implicitly."""
import numpy as np
P = lambda x, y: np.array([x, y], float)

def quad(p0, p3, T, k0, k1=None):
    """Handles are computed, not placed: p0 + k0 (T - p0) and p3 + k1 (T - p3), T the tangent intersection."""
    k1 = k0 if k1 is None else k1
    return ('C', p0 + k0 * (T - p0), p3 + k1 * (T - p3), p3)

def isect(p, d, q, e):
    """intersection of the line p + s d with q + u e"""
    A = np.array([d, -np.asarray(e)]).T; s, u = np.linalg.solve(A, np.asarray(q) - p); return p + s * np.asarray(d)

def bez(p0, c1, c2, p3, t):
    t = np.asarray(t)[..., None]; return (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * c1 + 3 * (1 - t) * t * t * c2 + t ** 3 * p3
def dbez(p0, c1, c2, p3, t):
    t = np.asarray(t)[..., None]; return 3 * (1 - t) ** 2 * (c1 - p0) + 6 * (1 - t) * t * (c2 - c1) + 3 * t * t * (p3 - c2)
def ddbez(p0, c1, c2, p3, t):
    t = np.asarray(t)[..., None]; return 6 * (1 - t) * (c2 - 2 * c1 + p0) + 6 * t * (p3 - 2 * c2 + c1)
def curvature(p0, c1, c2, p3, t):
    d = dbez(p0, c1, c2, p3, t); dd = ddbez(p0, c1, c2, p3, t)
    return (d[..., 0] * dd[..., 1] - d[..., 1] * dd[..., 0]) / np.maximum(np.hypot(d[..., 0], d[..., 1]) ** 3, 1e-12)

def segments(contour):
    """-> list of (kind, p0, ..., p_end) including the closing line if the contour does not end at its start"""
    out = []; cur = start = None
    for s in contour:
        if s[0] == 'M': cur = start = np.asarray(s[1], float)
        elif s[0] == 'L': out.append(('L', cur, np.asarray(s[1], float))); cur = out[-1][-1]
        else: out.append(('C', cur, *(np.asarray(q, float) for q in s[1:]))); cur = out[-1][-1]
    if np.hypot(*(cur - start)) > 1e-9: out.append(('L', cur, start))
    return out

def flatten(contour, n=64):
    pts = []
    for s in segments(contour):
        if s[0] == 'L': pts.append(s[1][None])
        else: pts.append(bez(*s[1:], np.linspace(0, 1, n, endpoint=False)))
    return np.concatenate(pts)

def area(contour):
    p = flatten(contour); x, y = p[:, 0], p[:, 1]; return 0.5 * float(np.sum(x * np.roll(y, -1) - np.roll(x, -1) * y))

def dist_to_poly(pt, poly):
    """distance from pt to an open polyline (n x 2)"""
    a = poly[:-1]; b = poly[1:]; ab = b - a; t = np.clip(((pt - a) * ab).sum(1) / np.maximum((ab * ab).sum(1), 1e-12), 0, 1)
    return float(np.min(np.hypot(*(a + t[:, None] * ab - pt).T)))

def thickness(inner, outer, ts=np.linspace(0, 1, 21)):
    """stroke thickness at stations along the inner curve: distance to the outer curve (both ('C',...) with p0 first)"""
    poly = bez(*outer, np.linspace(-0.0, 1.0, 400)); return np.array([dist_to_poly(bez(*inner, t), poly) for t in ts])

def solve_k(make_inner, outer, target, t=0.5, lo=0.30, hi=0.80):
    """Stroke thickness is solved: find the inner handle share whose thickness at station t equals target."""
    f = lambda k: thickness(make_inner(k), outer, [t])[0] - target
    if f(lo) * f(hi) > 0: raise ValueError('no k in [%.2f, %.2f] reaches %.1f (ends give %.1f, %.1f)' % (lo, hi, target, f(lo) + target, f(hi) + target))
    for _ in range(50):
        mid = (lo + hi) / 2
        if f(lo) * f(mid) <= 0: hi = mid
        else: lo = mid
    return (lo + hi) / 2

def rounded(contours):
    return [[(s[0], *[tuple(int(round(float(v))) for v in q) for q in s[1:]]) for s in c] for c in contours]

def quad_k(p0, p3, T, k0=0.58, k1=0.58, kap0=None, kap3=None):
    """Quadrant whose handle shares are solved so the curvature at p0 and/or p3 equals a target (the neighbour's).
    For tangents meeting at T with arms a = |T-p0|, b = |T-p3| at right angles:
      curvature at p3 = (2/3)(1-k0) a / (k1 b)^2,   at p0 = (2/3)(1-k1) b / (k0 a)^2.   A share left as None in kap keeps its k."""
    a = float(np.hypot(*(T - p0))); b = float(np.hypot(*(T - p3)))
    for _ in range(200):
        if kap3 is not None: k1 = np.sqrt((2 / 3) * (1 - k0) * a / kap3) / b
        if kap0 is not None: k0 = np.sqrt((2 / 3) * (1 - k1) * b / kap0) / a
    return ('C', p0 + k0 * (T - p0), p3 + k1 * (T - p3), p3), float(k0), float(k1)

def split_t(c, t):
    """Split the curve (p0,c1,c2,p3) at parameter t (de Casteljau: both parts are exact pieces of the same curve)."""
    p0, p1, p2, p3 = c
    a = p0 + t * (p1 - p0); b = p1 + t * (p2 - p1); d = p2 + t * (p3 - p2); e = a + t * (b - a); g_ = b + t * (d - b); m = e + t * (g_ - e)
    return (p0, a, e, m), (m, g_, d, p3)

def split(c, f):
    """Split the curve where f(point) changes sign. -> (first part, second part)"""
    lo, hi = 0.0, 1.0; g = lambda t: f(bez(*c, t))
    assert g(lo) * g(hi) <= 0, 'split: no crossing'
    for _ in range(60):
        mid = (lo + hi) / 2
        if g(lo) * g(mid) <= 0: hi = mid
        else: lo = mid
    return split_t(c, (lo + hi) / 2)

def cross(c1, c2):
    """Parameters (t1, t2) where two curves intersect (closest approach, refined)."""
    lo1, hi1, lo2, hi2 = 0.0, 1.0, 0.0, 1.0
    for _ in range(8):
        t1 = np.linspace(lo1, hi1, 201); t2 = np.linspace(lo2, hi2, 201); a = bez(*c1, t1); b = bez(*c2, t2)
        d = np.hypot(a[:, None, 0] - b[None, :, 0], a[:, None, 1] - b[None, :, 1]); i, j = np.unravel_index(d.argmin(), d.shape)
        w1 = (hi1 - lo1) / 100; w2 = (hi2 - lo2) / 100
        lo1, hi1 = max(0, t1[i] - w1), min(1, t1[i] + w1); lo2, hi2 = max(0, t2[j] - w2), min(1, t2[j] + w2)
    assert d.min() < 1e-3, 'cross: curves do not meet'
    return float(t1[i]), float(t2[j])

def gap(c1, c2, n=240):
    """Smallest distance between two curves (sampled)."""
    t = np.linspace(0, 1, n); a = bez(*c1, t); b = bez(*c2, t)
    return float(np.hypot(a[:, None, 0] - b[None, :, 0], a[:, None, 1] - b[None, :, 1]).min())

def quad_fit(p0, p3, T, kap0, kap3, kmin=0.30, kmax=0.80):
    """Quadrant between two given neighbours, with perpendicular ends: handle shares chosen inside [kmin, kmax] so the
    curvature at each end is as close as possible (as a ratio) to the neighbour's, kap0 and kap3.
    -> (curve, k0, k1, worst remaining curvature ratio)"""
    a = float(np.hypot(*(T - p0))); b = float(np.hypot(*(T - p3))); lo0 = lo1 = kmin; hi0 = hi1 = kmax
    for _ in range(6):
        k0 = np.linspace(lo0, hi0, 81)[:, None]; k1 = np.linspace(lo1, hi1, 81)[None, :]
        e3 = np.abs(np.log((2 / 3) * (1 - k0) * a / (k1 * b) ** 2 / kap3)); e0 = np.abs(np.log((2 / 3) * (1 - k1) * b / (k0 * a) ** 2 / kap0))
        err = np.maximum(e0, e3); i, j = np.unravel_index(err.argmin(), err.shape); w0 = (hi0 - lo0) / 40; w1 = (hi1 - lo1) / 40
        b0, b1 = float(k0[i, 0]), float(k1[0, j]); lo0, hi0 = max(kmin, b0 - w0), min(kmax, b0 + w0); lo1, hi1 = max(kmin, b1 - w1), min(kmax, b1 + w1)
    return (p0, p0 + b0 * (T - p0), p3 + b1 * (T - p3), p3), b0, b1, float(np.exp(err.min()))

def pdist(pt, c, n=2000):
    """Distance from a point to a curve (sampled)."""
    b = bez(*c, np.linspace(0, 1, n)); return float(np.hypot(b[:, 0] - pt[0], b[:, 1] - pt[1]).min())

def split_dir(c, d):
    """Split the curve where its tangent is parallel to the direction d (first such place). -> (first part, second part)"""
    g = lambda t: (lambda v: float(v[0] * d[1] - v[1] * d[0]))(dbez(*c, np.array(t))); lo, hi = 1e-6, 1 - 1e-6
    assert g(lo) * g(hi) <= 0, 'split_dir: the tangent never takes that direction'
    for _ in range(60):
        mid = (lo + hi) / 2
        if g(lo) * g(mid) <= 0: hi = mid
        else: lo = mid
    return split_t(c, (lo + hi) / 2)
