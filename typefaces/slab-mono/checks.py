"""Phase 6 checks, run on the built font (rounded outlines read back from the file) and on its raster.
Usage: checks.py <tag>. Writes build/<tag>/checks.txt. Thresholds are stated here and are not to be loosened."""
import sys, json, os, numpy as np
sys.path.insert(0, 'measure')
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import RecordingPen
from engine import spec as S
from engine.geom import segments, area, bez, dbez, curvature, flatten
import raster as R
from scipy import ndimage as ndi
tag = sys.argv[1]; path = f'build/{tag}/SlabSemiMono-Regular.otf'
f = TTFont(path); gs = f.getGlyphSet(); cm = f.getBestCmap(); J = json.load(open(f'build/{tag}/outlines.json'))
KY = json.load(open('measure/out_points_Regular.json'))
res = []; fails = 0
def ck(name, ok, detail=''):
    global fails; fails += (not ok); res.append(('PASS' if ok else 'FAIL') + '  ' + name + ('  ' + detail if detail else ''))
def note(s): res.append('      ' + s)
def contours(g):
    pen = RecordingPen(); gs[g].draw(pen); out = []; cur = None
    for op, a in pen.value:
        if op == 'moveTo': cur = [('M', a[0])]; out.append(cur)
        elif op == 'lineTo': cur.append(('L', a[0]))
        elif op == 'curveTo': cur.append(('C', *a))
    return out
names = [g for g in J['glyphs']]
F = R.Face(path)
for g in names:
    cs = contours(g); segs_all = [segments(c) for c in cs]; res.append(f'\n== {g} ==')
    if any(k_ == 'fillet' for k_, _, _ in J['parts']) and g in 'vwxzkyAKVWXYMNZQR247':
        # Slab-to-diagonal corner arcs are 13-40 units long with handles of 4-15 units, leaning. The integer grid cannot carry
        # their direction (half a unit on a 5-unit handle is 6 degrees), so tangent, handle-share and curvature rules are
        # checked on the construction before rounding; the file's points are within 0.5 unit of it (checked next).
        raw = [[(s_[0], *[np.array(q, float) for q in s_[1:]]) for s_ in c] for c in J['glyphs'][g]['raw']]
        dev = max(float(np.abs(np.array(q, float) - np.array(q2, float)).max()) for c1, c2 in zip(raw, cs) for s1, s2 in zip(c1, c2) for q, q2 in zip(s1[1:], s2[1:]))
        ck('file outline within 0.5 unit of the construction (curve rules below are read from the construction)', dev <= 0.5 + 1e-6, '%.2f' % dev)
        segs_all = [segments(c) for c in raw]
    # --- outline lint ---
    pts = [q for c in cs for s in c for q in s[1:]]
    ck('integer coordinates', all(float(v).is_integer() for q in pts for v in q))
    ars = [area(c) for c in cs]; big = int(np.argmax(np.abs(ars))); polys = [flatten(c, 24) for c in cs]
    def inside(pt, poly):
        x, y = pt; x1, y1 = poly[:, 0], poly[:, 1]; x2, y2 = np.roll(x1, -1), np.roll(y1, -1)
        cond = ((y1 > y) != (y2 > y)); xi = x1 + (y - y1) * (x2 - x1) / np.where(y2 == y1, 1e-9, (y2 - y1)); return int(np.sum(cond & (x < xi))) % 2 == 1
    hole = [any(inside(polys[i][0], polys[j]) for j in range(len(cs)) if j != i) for i in range(len(cs))]
    ck('direction: outer contours counter-clockwise, counters clockwise', all((a < 0) == h_ for a, h_ in zip(ars, hole)), str([round(a) for a in ars]))
    zl = [s for sg in segs_all for s in sg if np.hypot(*(s[-1] - s[1])) < 0.5]
    zh = [s for sg in segs_all for s in sg if s[0] == 'C' and (np.hypot(*(s[2] - s[1])) < 0.5 or np.hypot(*(s[3] - s[4])) < 0.5)]
    ck('no zero-length segments or handles, no duplicate points', not zl and not zh)
    # --- extremes, handles ---
    ext = []; ks = []; bad_k = []; kinds = []
    for ci, sg in enumerate(segs_all):
        for s in sg:
            if s[0] != 'C': continue
            p0, c1, c2, p3 = s[1:]; t = np.linspace(0.02, 0.98, 97); d = dbez(p0, c1, c2, p3, t)
            if (np.sign(d[:-1, 0]) * np.sign(d[1:, 0]) < 0).any() or (np.sign(d[:-1, 1]) * np.sign(d[1:, 1]) < 0).any(): ext.append(s)
            d0 = c1 - p0; d1 = c2 - p3; ax0 = min(abs(d0)) < 1e-9; ax1 = min(abs(d1)) < 1e-9
            # tangent intersection
            A_ = np.array([d0, -d1]).T
            if abs(np.linalg.det(A_)) < 1e-9: continue
            sol = np.linalg.solve(A_, p3 - p0); T = p0 + sol[0] * d0
            k0 = np.hypot(*d0) / np.hypot(*(T - p0)); k1 = np.hypot(*d1) / np.hypot(*(T - p3))
            small = max(abs(p3 - p0)) <= max(S.BR_X, S.BR_Y) + 1 and min(abs(p3 - p0)) >= min(S.BR_X, S.BR_Y) - 1      # a bracket is BR_X by BR_Y; a smaller curve is a neck or a cut piece
            ks.append((ci, k0, k1, ax0 and ax1, small))
            if not (0.3 <= k0 <= 0.8 and 0.3 <= k1 <= 0.8): bad_k.append((k0, k1))
            # handles of one segment must not cross: both on the near side of T
            if sol[0] <= 1 or sol[1] <= 1: bad_k.append(('passes T', k0, k1))
    ck('no curve has an extreme inside it (every extreme carries a point)', not ext, f'{len(ext)} offending')
    ck('handle share within 0.30-0.80 and short of the tangent intersection', not bad_k, str([tuple(np.round(b, 3)) if not isinstance(b[0], str) else b for b in bad_k]))
    br = [k for k in ks if k[4] and k[3]]; rd = [k for k in ks if not k[4]]; fl = [k for k in ks if k[4] and not k[3]]
    if fl: note('slab-to-diagonal corner arcs (pieces of circles), handle shares: ' + ', '.join('%.3f/%.3f' % (b[1], b[2]) for b in fl))
    if br: ck(f'bracket squareness = {S.BR_K} +-0.03 ', all(abs(k - S.BR_K) <= 0.03 for b in br for k in b[1:3]), 'range %.3f-%.3f over %d brackets' % (min(min(b[1:3]) for b in br), max(max(b[1:3]) for b in br), len(br)))
    if g in 'oO':
        ko = [k for b in rd if b[0] == big for k in b[1:3]]; ki = [k for b in rd if b[0] != big for k in b[1:3]]
        ck(f'outer squareness {S.K_OUT} +-{S.K_TOL}', all(abs(k - S.K_OUT) <= S.K_TOL for k in ko), '%.3f-%.3f' % (min(ko), max(ko)))
        ck(f'inner squareness {S.K_IN} +-{S.K_TOL}', all(abs(k - S.K_IN) <= S.K_TOL for k in ki), '%.3f-%.3f' % (min(ki), max(ki)))
    elif rd: note('large curves, handle shares: ' + ', '.join('%.3f/%.3f' % (b[1], b[2]) for b in rd))
    # --- smooth joins: collinear, curvature ---
    notcol = []; jumps = []
    for sg in segs_all:
        n = len(sg)
        for i in range(n):
            a, b = sg[i], sg[(i + 1) % n]
            ta = (a[-1] - a[-2]) if a[0] == 'C' else (a[2] - a[1]); tb = (b[2] - b[1])
            ta = ta / np.hypot(*ta); tb = tb / np.hypot(*tb); ang = np.degrees(np.arccos(np.clip(ta @ tb, -1, 1)))
            if 0.05 < ang < 12: notcol.append((tuple(a[-1]), round(float(ang), 2)))
            if ang <= 0.05:
                ka = abs(curvature(*a[1:], np.array([1.0]))[0]) if a[0] == 'C' else 0.0; kb = abs(curvature(*b[1:], np.array([0.0]))[0]) if b[0] == 'C' else 0.0
                jumps.append((tuple(int(v) for v in a[-1]), ka, kb))
    ck('smooth points are collinear (no join between 0.05 and 12 degrees)', not notcol, str(notcol))
    cc = [(p, max(ka, kb) / max(min(ka, kb), 1e-9)) for p, ka, kb in jumps if ka > 0 and kb > 0]
    ck('curvature jump at curve-to-curve joins <= 2.0x', all(r <= 2.0 for _, r in cc), ', '.join('%s %.2fx' % (p, r) for p, r in cc))
    lc = [(p, 1 / max(ka, kb)) for p, ka, kb in jumps if (ka == 0) != (kb == 0)]
    if lc: note('line-to-curve joins (curvature steps from zero; radius of the curve at the join): ' + ', '.join('%s r=%.0f' % (p, r) for p, r in lc))
    # --- point economy ---
    n_on = sum(len(sg) for sg in segs_all); note(f'on-curve points {n_on}' + (f'; Kyoto Regular {g}: {KY[g][0]}' if g in KY else ''))
    # --- metrics ---
    G = F.glyph(g); adv = f['hmtx'][g][0]
    ck('advance is a width class', adv in S.WIDTHS, str(adv))
    note('ink %.0f..%.0f  bearings %.0f / %.0f  height %.0f..%.0f' % (G.xmin, G.xmax, G.lsb, G.rsb, G.ymin, G.ymax))

res.append('\n== ladder, by raster scan (second method; tolerance 1 unit) ==')
G = {c_: F.glyph(c_) for c_ in names}
def lad(name, v, target): ck(f'{name} = {target}', v is not None and abs(v - target) <= 1.0, '-' if v is None else '%.1f' % v)
for g, y in [(g, 150) for g in 'nhmilr'] + [('u', 300)] + [('b', 640), ('d', 640), ('p', -70), ('q', -70)]:
    runs = [b_ - a_ for a_, b_ in G[g].hruns(y)]; ck(f'{g}: every stem = {S.STEM}', all(abs(w - S.STEM) <= 1 for w in runs), str(runs))
for g in 'nhmuilrdpq': lad(f'{g} foot slab', R.bar_v(G[g], G[g].xmin + 6, G[g].xmin + 14, 0, 5) if g not in 'dq' else R.bar_v(G[g], G[g].xmax - 14, G[g].xmax - 6, 0, 5), S.SLAB)
for g in 'nhmuilrbp': lad(f'{g} head slab', R.bar_v(G[g], G[g].xmin + 6, G[g].xmin + 14, -1, 5), S.SLAB)
H, O, o, n = G['H'], G['O'], G['o'], G['n']
lad('H left stem', R.stem_h(H, 150, 250, 0), S.CAP_STEM); lad('H right stem', R.stem_h(H, 150, 250, -1), S.CAP_STEM)
lad('H slab foot', R.bar_v(H, H.xmin + 6, H.xmin + 14, 0, 5), S.SLAB); lad('H slab head', R.bar_v(H, H.xmin + 6, H.xmin + 14, -1, 5), S.SLAB)
hx = (H.xmin + H.xmax) / 2; lad('H bar', R.bar_v(H, hx - 15, hx + 15, 0), S.HAIR)
rr = H.vruns(hx)[0]; bc = (rr[0] + rr[1]) / 2 / S.CAP; ck('H bar centre / cap within 0.505-0.525', 0.505 <= bc <= 0.525, '%.3f' % bc)
for nm, g_, thick in (('o', o, S.BOWL), ('O', O, S.CAP_BOWL)):
    st = R.stress(g_); lad(f'{nm} thickest (normal distance)', st['thick'], thick); lad(f'{nm} thin top', st['thin_top'], S.HAIR); lad(f'{nm} thin bottom', st['thin_bot'], S.HAIR)
    cx = (g_.xmin + g_.xmax) / 2; cy = (g_.ymin + g_.ymax) / 2
    lad(f'{nm} thickest (straight scan)', R.stem_h(g_, cy - 6, cy + 6, 0, 5), thick); lad(f'{nm} thin (straight scan)', R.bar_v(g_, cx - 6, cx + 6, -1), S.HAIR)
    ck(f'{nm} stress 90 +-1 degrees', abs(st['axis'] - 90) <= 1, '%.1f' % st['axis'])
for g, which in (('b', -1), ('p', -1), ('d', 0), ('q', 0)): lad(f'{g} bowl at its thickest', R.stem_h(G[g], 257, 263, which, 5), S.BOWL)
lad('c left side at its thickest', R.stem_h(G['c'], 257, 263, 0, 5), S.C_BOWL); lad('e left side at its thickest', R.stem_h(G['e'], 278, 286, 0, 5), S.C_BOWL)
for g in 'bdpq':
    pass
CX = S.CE_X0 - 2 + S.CE_TOP * S.CE_INK; CXL = S.CE_X0 - 2 + S.C_BOWL + (S.CE_INK - S.C_BOWL - S.HAIR) / 2
for g in 'ce':
    xi = CX - (S.C_NECK_BACK if g == 'c' else 0); v = G[g].vruns(xi); op = np.array([(x_, G[g].vruns(x_)[-1][1]) for x_ in np.arange(xi - 40, xi + 40, 0.5)])
    lad(f'{g} top arc (normal distance from the inner peak to the outer contour)', np.hypot(op[:, 0] - xi, op[:, 1] - v[-1][0]).min(), S.HAIR); v = G[g].vruns(CXL); lad(f'{g} lower arc', v[0][1] - v[0][0], S.LOW_ARC)
    t_ = G[g].hruns(S.TIP_Y * S.XH - 2)[-1]; lad(f'{g} lower terminal width at the cut', t_[1] - t_[0], S.HAIR); ck(f'{g} lower terminal ends at {S.TIP_Y} x-height', abs(max(r_[1] for r_ in G[g].vruns(t_[0] + 10) if r_[1] < 260) - S.TIP_Y * S.XH) <= 1)
v = G['e'].vruns(CX); lad('e bar', v[1][1] - v[1][0], S.HAIR); ck('e bar centre / x-height 0.60-0.62 (Kyoto 0.610)', 0.60 <= (v[1][0] + v[1][1]) / 2 / S.XH <= 0.62, '%.3f' % ((v[1][0] + v[1][1]) / 2 / S.XH))
YT = S.E_BAR * S.XH + S.HAIR / 2; v_ = R.stem_h(G['e'], YT + 1, YT + 5, -1, 5); ck('e right side of the eye = %d at its extreme; the extreme lies inside the bar, so read just above it: %d-%d' % (S.STEM, S.STEM - 2, S.STEM), S.STEM - 2 <= v_ <= S.STEM, '%.1f' % v_)
lad('r ball diameter', R.max_disc(G['r'], (.55, 1), (.6, 1))['d'], S.BALL); lad('c ball diameter', R.max_disc(G['c'], (.55, 1), (.5, 1))['d'], S.BALL); dr = G['i'].hruns(S.DOT_Y)[0]; dv = G['i'].vruns((dr[0] + dr[1]) / 2)[-1]; lad('i dot width (level scan; the inscribed-disc reading runs about 1 low at this size)', dr[1] - dr[0], S.DOT); lad('i dot height (upright scan)', dv[1] - dv[0], S.DOT)

res.append('\n== r06: hooks, tails, diagonals (raster; tolerance 1 unit) ==')
def normal_w(g_, y1_, y2_, which):
    r1, r2 = g_.hruns(y1_)[which], g_.hruns(y2_)[which]; lean = ((r2[0] + r2[1]) - (r1[0] + r1[1])) / 2 / (y2_ - y1_); return (r1[1] - r1[0]) / (1 + lean ** 2) ** .5
for g, which, tgt in (('v', 0, S.DIAG), ('v', -1, S.HAIR), ('w', 0, S.DIAG), ('w', -1, S.HAIR), ('z', 0, S.DIAG)):
    lad(f'{g} diagonal {which} normal thickness', normal_w(G[g], 200, 300, which), tgt)
lad('w second stroke (thin)', normal_w(G['w'], 150, 200, 1), S.HAIR); lad('w third stroke (thick)', normal_w(G['w'], 150, 200, 2), S.DIAG)
lad('x thick stroke', normal_w(G['x'], 120, 200, -1), S.DIAG); lad('x thin stroke', normal_w(G['x'], 120, 200, 0), S.HAIR)
lad('k arm', normal_w(G['k'], 350, 400, -1), S.HAIR); lad('k leg', normal_w(G['k'], 100, 180, -1), S.DIAG)
for g in 'vwxk': lad(f'{g} slab', R.bar_v(G[g], G[g].xmax - 14, G[g].xmax - 6, -1, 5), S.SLAB)
lad('z top bar', R.bar_v(G['z'], G['z'].xmin + 190, G['z'].xmin + 210, -1, 5), S.SLAB); lad('z bottom bar', R.bar_v(G['z'], G['z'].xmin + 190, G['z'].xmin + 210, 0, 5), S.SLAB)
for g in 'ftjak': ck(f'{g}: every stem = {S.STEM}', all(abs((b_ - a_) - S.STEM) <= 1 for a_, b_ in G[g].hruns({'f': 300, 't': 300, 'j': 300, 'a': 330, 'k': 620}[g])[-1:]), str(G[g].hruns({'f': 300, 't': 300, 'j': 300, 'a': 330, 'k': 620}[g])))
for g, box in (('f', ((.6, 1), (.6, 1))), ('j', ((0, .5), (0, .3))), ('a', ((0, .45), (.5, .9)))): lad(f'{g} ball diameter', R.max_disc(G[g], *box)['d'], S.BALL)
for g in 'fjayg':
    nfo = J['notes'][g]; tp = nfo['taper']; ck(f'{g} hook: stroke stays between HAIR - 3 and STEM + 2 from the stem to its peak (no thin spot, no swelling)', min(tp) >= S.HAIR - 3 and max(tp) <= S.STEM + 2, ' '.join('%.0f' % v for v in tp))
    ck(f'{g} ball: neck handles both within 0.35-0.70 (neither end of the neck is forced)', all(0.35 <= k_ <= 0.70 for k_ in nfo['k_neck']), '%.2f / %.2f' % tuple(nfo['k_neck']))
    ck(f'{g} ball: neck and outer curve reach curvature continuity (remaining ratio <= 1.30)', max(nfo['ratio_neck'], nfo['ratio_out']) <= 1.30, 'neck %.2f outer %.2f' % (nfo['ratio_neck'], nfo['ratio_out']))
for g in 'ta':
    r_ = G[g].hruns(150)[-1]; lad(f'{g} tail width', r_[1] - r_[0], S.HAIR); xm = (r_[0] + r_[1]) / 2 - S.HAIR / 2 - (r_[0] - [q for q in G[g].hruns(150) if q[1] < r_[0]][-1][1]) / 2
    v_ = G[g].vruns(xm)[0]; lad(f'{g} tail bottom arc', v_[1] - v_[0], S.TAIL_ARC)
sG = G['s']; scx = sG.xmin + S.S_PEAK; v_ = sG.vruns(sG.xmin + S.S_PEAK_UP); lad('s top arc', v_[2][1] - v_[2][0], S.HAIR); v_ = sG.vruns(scx); lad('s spine (upright, at the centre)', v_[1][1] - v_[1][0], S.STEM); v_ = sG.vruns(sG.xmin + S.S_PEAK_LOW); lad('s bottom arc', v_[0][1] - v_[0][0], S.HAIR)
# the counter's side extreme sits 17-18 above or below the outer one (solved for an even stroke), so the side is read between the two extremes
ru = [sG.hruns(y_)[0] for y_ in range(S.S_UP_MID - 10, S.S_IN_UP + 11, 2)]; rl = [sG.hruns(y_)[-1] for y_ in range(S.S_IN_LOW - 10, S.S_LOW_MID + 11, 2)]
lad('s upper bowl, left side (outer extreme to counter extreme)', min(r_[1] for r_ in ru) - min(r_[0] for r_ in ru), S.STEM); lad('s lower bowl, right side (outer extreme to counter extreme)', max(r_[1] for r_ in rl) - max(r_[0] for r_ in rl), S.STEM)
lad('s upper beak width', R.stem_h(sG, S.XH - 30, S.XH - 10, -1, 5), S.HAIR); lad('s lower beak width', R.stem_h(sG, 10, 30, 0, 5), S.HAIR)
ck('s beaks are cut %d below the x-height and %d above the baseline' % (S.S_BEAK_UP, S.S_BEAK_LOW), abs(sG.vruns(sG.xmax - 40)[-1][0] - (S.XH - S.S_BEAK_UP)) <= 1 and abs(sG.vruns(sG.xmin + 10)[0][1] - S.S_BEAK_LOW) <= 1, '%.0f, %.0f' % (sG.vruns(sG.xmax - 40)[-1][0], sG.vruns(sG.xmin + 10)[0][1]))
import engine.parts as _Pt, engine.glyphs as _Gl
aG = G['a']; ax0 = S.A_X0; v_ = aG.vruns(ax0 + S.A_BOWL_REACH - 3); lad('a bowl top where it meets the stem', v_[1][1] - v_[1][0], S.HAIR)
lad('a bowl left side at its thickest', R.stem_h(aG, S.A_BOWL_MID - 4, S.A_BOWL_MID + 4, 0, 5), S.C_BOWL)
cnt = ndi.binary_fill_holes(aG.a) & ~aG.a; d_ = ndi.distance_transform_edt(np.pad(ndi.binary_fill_holes(aG.a), 4))[4:-4, 4:-4]; edge = cnt & ~ndi.binary_erosion(cnt); ys_, xs_ = np.where(edge)
low_ = (aG.ytop - ys_ / R.S < S.A_BOWL_MID) & (aG.x0 + xs_ / R.S > ax0 + S.A_BOWL_LOW_IN); lad('a bowl lower join thinnest (raster, normal distance)', d_[ys_[low_], xs_[low_]].min() / R.S, S.HAIR)
gG = G['g']; gx0 = (gG.adv - S.G['ink']) / 2; gy = (S.G['bowl'][2] + S.XH + S.OS) / 2; lad('g bowl left side', R.stem_h(gG, gy - 4, gy + 4, 0, 5), S.C_BOWL); gl = (S.G['loop'][2] + S.G['loop'][3]) / 2
lad('g loop left side', R.stem_h(gG, gl - 16, gl - 8, 0, 5), S.STEM); lad('g loop right side', R.stem_h(gG, gl - 16, gl - 8, -1, 5), S.STEM); v_ = gG.vruns(gx0 + 300); lad('g bar', v_[1][1] - v_[1][0], S.STEM); lad('g loop bottom', v_[0][1] - v_[0][0], S.HAIR)
lad('g link at its left extreme', gG.hruns(S.G['link_y'])[0][1] - gG.hruns(S.G['link_y'])[0][0], S.STEM); lad('g ball diameter', R.max_disc(gG, (.7, 1), (.8, 1))['d'], S.BALL); lad('y ball diameter', R.max_disc(G['y'], (0, .35), (0, .3))['d'], S.BALL)
lad('y thick stroke', normal_w(G['y'], 250, 350, 0), S.DIAG); lad('y thin stroke', normal_w(G['y'], 250, 350, -1), S.HAIR); lad('y tail below the baseline', normal_w(G['y'], -60, -20, -1), S.HAIR)
lad('f bar', R.bar_v(G['f'], G['f'].xmin + 6, G['f'].xmin + 14, 1, 5), S.SLAB); lad('t bar', R.bar_v(G['t'], G['t'].xmin + 6, G['t'].xmin + 14, 0, 5), S.SLAB)

res.append('\n== the arch (n h m u) and the roots ==')
CY = S.XH + S.OS - S.ARCH - S.ARCH_RY
def arch_raster(g_, xs, counter):
    a = g_.a.copy(); a[g_.row(1), g_.col(xs):g_.col(xs + counter)] = True
    filled = ndi.binary_fill_holes(a); cnt = filled & ~a; d_ = ndi.distance_transform_edt(np.pad(filled, 4))[4:-4, 4:-4]
    edge = cnt & ~ndi.binary_erosion(cnt); ys, xs_ = np.where(edge); ux = g_.x0 + xs_ / R.S; uy = g_.ytop - ys / R.S; th = d_[ys, xs_] / R.S
    sel = (ux > xs + 2) & (ux < xs + 0.5 * counter) & (uy > CY + 20)
    return th[sel].min(), (S.XH + S.OS) - uy.max()
xs = S.LEFT + S.N_SERIF_OUT + S.STEM; CY = S.XH + S.OS - S.ARCH - S.ARCH_RY; RX = S.N_COUNTER / 2
for g in 'nh':
    br, top_th = arch_raster(G[g], xs, S.N_COUNTER); lad(f'{g} branch thinnest (raster, normal distance)', br, S.BRANCH); lad(f'{g} arch at its top (raster)', top_th, S.ARCH)
    vr = G[g].vruns(xs + 1); ck(f'{g} inner contour leaves the stem at %.3f x-height (read 1 unit out on the tangent ellipse; Kyoto reads 0.60 the same way)' % ((CY + S.ARCH_RY * (1 - ((RX - 1) / RX) ** 2) ** .5) / S.XH), abs(vr[-1][0] - (CY + S.ARCH_RY * (1 - ((RX - 1) / RX) ** 2) ** .5)) <= 2, '%.3f' % (vr[-1][0] / S.XH))
    ck(f'{g} outer contour meets the stem at 0.79-0.86 x-height (references 0.79-0.84)', 0.79 <= vr[-1][1] / S.XH <= 0.86, '%.3f' % (vr[-1][1] / S.XH))
for g in 'bdpq':
    cnt = ndi.binary_fill_holes(G[g].a) & ~G[g].a; d_ = ndi.distance_transform_edt(np.pad(ndi.binary_fill_holes(G[g].a), 4))[4:-4, 4:-4]
    edge = cnt & ~ndi.binary_erosion(cnt); lad(f'{g} bowl thinnest anywhere (raster, normal distance)', d_[edge].min() / R.S, S.HAIR)
a_ = G['r'].a; d_ = ndi.distance_transform_edt(np.pad(a_, 4))[4:-4, 4:-4]
note('n m: outer ellipse runs %.1f into the stem; outer contour meets the stem at y = %.0f; inner contour leaves it at y = %.0f' % (J['notes']['n']['d'], J['notes']['n']['join'], J['notes']['n']['crotch']))
for g in 'rc':
    nfo = J['notes'][g]; ck(f'{g} ball: neck and outer curve reach curvature continuity (remaining ratio <= 1.30)', max(nfo['ratio_neck'], nfo['ratio_out']) <= 1.30, 'neck %.2f outer %.2f; shares %s %s' % (nfo['ratio_neck'], nfo['ratio_out'], np.round(nfo['k_neck'], 3), np.round(nfo['k_out'], 3)))

res.append('\n== metrics and overshoot ==')
for g in 'nhmrbdpqceoas': ck(f'{g} top overshoot = {S.OS}', abs(G[g].ymax - (S.XH + S.OS)) <= .5 or g in 'hbd', '%.0f' % G[g].ymax)
for g in 'ubdpqceoatvw': ck(f'{g} bottom overshoot = {S.OS}', abs(G[g].ymin + S.OS) <= .5 or g in 'pq', '%.0f' % G[g].ymin)
for g in 'hlbd': ck(f'{g} ascender = {S.ASC}', abs(G[g].ymax - S.ASC) <= .5)
for g in 'pq': ck(f'{g} descender = {S.DESC}', abs(G[g].ymin - S.DESC) <= .5)
for g in 'jyg': ck(f'{g} lowest point = {S.J_BOTTOM if g != "g" else S.G["loop"][2]}', abs(G[g].ymin - (S.J_BOTTOM if g != 'g' else S.G['loop'][2])) <= .5, '%.0f' % G[g].ymin)
ck('s stands on the baseline and reaches the x-height at its beaks; its arcs overshoot by %d' % S.OS, abs(G['s'].ymin + S.OS) <= .5 and abs(G['s'].ymax - S.XH - S.OS) <= .5)
ck('O overshoot top and bottom = %d' % S.OS, abs(O.ymax - S.CAP - S.OS) <= .5 and abs(-O.ymin - S.OS) <= .5); ck('H height = cap', abs(H.ymax - S.CAP) <= .5 and abs(H.ymin) <= .5)
for g in names: ck(f'{g} ink inside its advance', G[g].xmin >= 0 and G[g].xmax <= G[g].adv, '%.0f..%.0f of %d' % (G[g].xmin, G[g].xmax, G[g].adv))
ck('no kerning table', 'GPOS' not in f and 'kern' not in f)

res.append('\n== parts: identical local geometry ==')
groups = {}
for kind, params, loc in J['parts']: groups.setdefault((kind, json.dumps(params)), []).append(json.dumps(loc))
for (kind, params), locs in groups.items(): ck(f'{kind} {params}: {len(locs)} instance(s) identical', len(set(locs)) == 1)
ck('every slab uses the ladder thickness', all(json.loads(p)[2] == S.SLAB for (k, p) in groups if k in ('foot', 'head')))

res.append('\n== text colour: ink between baseline and x-height per unit of advance, against the median ==')
def band(g_):
    r0, r1 = g_.row(S.XH), g_.row(0); return g_.a[r0:r1].sum() / R.S / R.S
dens = {g: band(G[g]) / G[g].adv for g in names if g.islower()}; med_ = float(np.median(list(dens.values())))
note('  '.join(f'{g} {v / med_:.2f}' for g, v in dens.items()))
ck('no lowercase letter more than 25% off the median', all(0.75 <= v / med_ <= 1.25 for v in dens.values()), ', '.join(g for g, v in dens.items() if not 0.75 <= v / med_ <= 1.25))
res.append(f'\n{fails} FAIL, {sum(r_.startswith("PASS") for r_ in res)} PASS')
open(f'build/{tag}/checks.txt', 'w').write('\n'.join(res) + '\n'); print('\n'.join(res))
