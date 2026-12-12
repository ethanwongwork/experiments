"""Raster measurement of a font through its normal text renderer (FreeType).
Nothing here reads outline points. Scale: S pixels per font unit (default 2 => 2000 ppem at upm 1000),
so every length has an error bar of about +-0.5 unit."""
import numpy as np, freetype
from scipy import ndimage as ndi

S = 2  # pixels per unit

class Face:
    def __init__(self, path, upm=1000):
        self.f = freetype.Face(path); self.upm = upm
        self.f.set_pixel_sizes(0, upm * S); self.cache = {}
    def has(self, ch): return self.f.get_char_index(ord(ch)) != 0
    def glyph(self, ch):
        """-> (bitmap bool [rows top->bottom], x0 units (left edge of bitmap from origin), ytop units, advance units)"""
        if ch in self.cache: return self.cache[ch]
        self.f.load_char(ch, freetype.FT_LOAD_NO_HINTING | freetype.FT_LOAD_RENDER | freetype.FT_LOAD_TARGET_NORMAL)
        g = self.f.glyph; b = g.bitmap
        a = np.array(b.buffer, dtype=np.uint8).reshape(b.rows, b.pitch)[:, :b.width] > 127 if b.rows else np.zeros((0, 0), bool)
        r = G(a, g.bitmap_left / S, g.bitmap_top / S, g.linearHoriAdvance / 65536 / S * 1.0)
        self.cache[ch] = r; return r

class G:
    def __init__(s, a, x0, ytop, adv):
        s.a, s.x0, s.ytop, s.adv = a, x0, ytop, adv
        s.h, s.w = a.shape
    # coordinates in font units
    @property
    def xmin(s): return s.x0
    @property
    def xmax(s): return s.x0 + s.w / S
    @property
    def ymax(s): return s.ytop
    @property
    def ymin(s): return s.ytop - s.h / S
    @property
    def inkw(s): return s.w / S
    @property
    def lsb(s): return s.xmin
    @property
    def rsb(s): return s.adv - s.xmax
    def row(s, y):  # y in units -> row index
        return int(np.clip(round((s.ytop - y) * S), 0, s.h - 1))
    def col(s, x): return int(np.clip(round((x - s.x0) * S), 0, s.w - 1))
    def hruns(s, y):
        """ink runs along the row at height y: list of (x_start, x_end) in units"""
        return [(s.x0 + a / S, s.x0 + b / S) for a, b in _runs(s.a[s.row(y)])]
    def vruns(s, x):
        """ink runs along the column at x, bottom to top: list of (y_lo, y_hi)"""
        r = [(s.ytop - b / S, s.ytop - a / S) for a, b in _runs(s.a[:, s.col(x)])]
        return r[::-1]
    def area(s): return s.a.sum() / S / S

def _runs(v):
    d = np.diff(np.concatenate([[0], v.astype(np.int8), [0]]))
    return list(zip(np.where(d == 1)[0], np.where(d == -1)[0]))

def med(xs):
    xs = [x for x in xs if x is not None]
    return float(np.median(xs)) if xs else None

def stem_h(g, y0, y1, which=0, n=15):
    """median width of the which-th horizontal run over heights y0..y1 (the stroke's normal is horizontal)"""
    out = []
    for y in np.linspace(y0, y1, n):
        r = g.hruns(y)
        if len(r) > abs(which) - (which < 0) and r:
            try: out.append(r[which][1] - r[which][0])
            except IndexError: pass
    return med(out)

def bar_v(g, x0, x1, which=0, n=15):
    out = []
    for x in np.linspace(x0, x1, n):
        r = g.vruns(x)
        try: out.append(r[which][1] - r[which][0])
        except IndexError: pass
    return med(out)

def radial_profile(g, n=360):
    """For a closed round glyph (o, O, 0): thickness along rays from the counter centroid.
    -> angles (deg, 0 = +x, counter-clockwise), thickness (units), outer radius, inner radius"""
    lab, k = ndi.label(~g.a)
    # counter = background component not touching the border
    border = set(lab[0]) | set(lab[-1]) | set(lab[:, 0]) | set(lab[:, -1])
    cs = [i for i in range(1, k + 1) if i not in border]
    if not cs: return None
    c = max(cs, key=lambda i: (lab == i).sum())
    cy, cx = ndi.center_of_mass(lab == c)
    ang = np.arange(n) * 360.0 / n; th = []; ro = []; ri = []
    R = np.arange(0, max(g.h, g.w) * 1.5, 0.5)
    for a in ang:
        xs = cx + R * np.cos(np.radians(a)); ys = cy - R * np.sin(np.radians(a))
        ok = (xs >= 0) & (xs < g.w - 0.5) & (ys >= 0) & (ys < g.h - 0.5)
        v = np.zeros(len(R), bool); v[ok] = g.a[np.round(ys[ok]).astype(int), np.round(xs[ok]).astype(int)]
        idx = np.where(v)[0]
        if len(idx) == 0: th.append(np.nan); ro.append(np.nan); ri.append(np.nan); continue
        ri.append(R[idx[0]] / S); ro.append((R[idx[-1]] + 0.5) / S); th.append(ro[-1] - ri[-1])
    return ang, np.array(th), np.array(ro), np.array(ri), (g.x0 + cx / S, g.ytop - cy / S)

def counter_mask(g):
    lab, k = ndi.label(~g.a)
    border = set(lab[0]) | set(lab[-1]) | set(lab[:, 0]) | set(lab[:, -1])
    return [(lab == i) for i in range(1, k + 1) if i not in border]

def normal_thickness_round(g):
    """true (normal) thickness around a closed bowl: for each counter-edge pixel, distance to the outside.
    -> list of (angle of that pixel from counter centroid, thickness units)"""
    cm = counter_mask(g)
    if not cm: return None
    c = max(cm, key=lambda m: m.sum())
    pad = 4
    A = np.pad(g.a, pad); C = np.pad(c, pad)
    outside = ~A & ~ndi.binary_fill_holes(A)
    outside = ~ndi.binary_fill_holes(A)
    d = ndi.distance_transform_edt(~outside)  # distance from any pixel to the outside
    edge = C & ~ndi.binary_erosion(C)
    ys, xs = np.where(edge)
    cy, cx = ndi.center_of_mass(C)
    ang = np.degrees(np.arctan2(-(ys - cy), xs - cx)) % 360
    return ang, d[ys, xs] / S

def stress(g):
    """thin-axis angle of a round letter: direction (0..180, measured from +x, ccw) of the thinnest parts.
    90 = vertical axis (thin at top and bottom). Uses the normal-thickness profile, smoothed in 10 degree bins,
    and averages the two thin minima."""
    r = normal_thickness_round(g)
    if r is None: return None
    ang, th = r
    bins = np.arange(0, 360, 2); prof = np.array([np.median(th[(np.abs((ang - b + 180) % 360 - 180) <= 5)]) if (np.abs((ang - b + 180) % 360 - 180) <= 5).any() else np.nan for b in bins])
    top = bins[(bins > 20) & (bins < 160)]; pt = prof[(bins > 20) & (bins < 160)]
    bot = bins[(bins > 200) & (bins < 340)]; pb = prof[(bins > 200) & (bins < 340)]
    def cent(b, p):
        m = np.nanmin(p); sel = p <= m + 1.0  # centroid of the near-minimum plateau
        return float(np.mean(b[sel])), float(m)
    at, mt = cent(top, pt); ab, mb = cent(bot, pb)
    axis = ((at + (ab - 180)) / 2)
    return dict(axis=axis, thin_top=mt, thin_bot=mb, thick=float(np.nanmax(prof)), top_at=at, bot_at=ab)

def squareness(g, inner=False):
    """Superellipse-style squareness of each quadrant of a round glyph, as the Bezier handle share k that
    gives the same 45-degree point: k = (8t-4)/3 where the contour crosses the quadrant's diagonal at
    (t*a, t*b) from the centre of the extremes. Circle: t=.7071, k=.5523."""
    if inner:
        cm = counter_mask(g)
        if not cm: return None
        m = max(cm, key=lambda m: m.sum())
    else:
        m = ndi.binary_fill_holes(g.a)
    ys, xs = np.where(m)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    # extremes: centre of the extreme row/col plateaus
    cx = np.mean(np.where(m[y0])[0]) + .5; cxb = np.mean(np.where(m[y1 - 1])[0]) + .5
    cy = np.mean(np.where(m[:, x0])[0]) + .5; cyr = np.mean(np.where(m[:, x1 - 1])[0]) + .5
    out = {}
    for name, (ox, oy, ex, ey) in dict(TL=(cx, cy, x0, y0), TR=(cx, cyr, x1, y0), BL=(cxb, cy, x0, y1), BR=(cxb, cyr, x1, y1)).items():
        a = ex - ox; b = ey - oy
        ts = np.linspace(0.5, 1.0, 2001)
        px = np.clip(np.floor(ox + ts * a).astype(int), 0, m.shape[1] - 1); py = np.clip(np.floor(oy + ts * b).astype(int), 0, m.shape[0] - 1)
        inside = m[py, px]
        t = ts[np.where(inside)[0][-1]] if inside.any() else np.nan
        out[name] = (8 * t - 4) / 3
    return out

def max_disc(g, xfrac=(0, 1), yfrac=(0, 1)):
    """diameter (units) of the largest inscribed disc whose centre lies in a sub-box of the ink bbox
    (fractions measured left->right, bottom->top). Used for ball terminals."""
    d = ndi.distance_transform_edt(np.pad(g.a, 2))[2:-2, 2:-2]
    r0, r1 = int(g.h * (1 - yfrac[1])), int(np.ceil(g.h * (1 - yfrac[0])))
    c0, c1 = int(g.w * xfrac[0]), int(np.ceil(g.w * xfrac[1]))
    sub = d[r0:r1, c0:c1]
    if sub.size == 0: return None
    iy, ix = np.unravel_index(np.argmax(sub), sub.shape)
    return dict(d=2 * sub[iy, ix] / S, x=g.x0 + (c0 + ix) / S, y=g.ytop - (r0 + iy) / S)
