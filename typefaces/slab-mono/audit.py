"""Quality and consistency audit of a build. Usage: audit.py <tag>  -> build/<tag>/audit.txt
Four readings per glyph, each by its own method:
 1 smoothness  (outline, before rounding): for every curve the turn it makes, whether its ends are level/upright, whether
               curvature changes sign or has an inner peak; for every smooth join the curvature ratio across it.
 2 arcs        (outline): how many curves are whole quarters (turn 90, ends level and upright), how many are cut pieces,
               how many are fitted (the ball necks), and each curve's proportions (rx, ry).
 3 thick/thin  (raster): stroke thickness all along the stroke's centre line (twice the distance to the edge on the ridge
               of the distance map), giving thickest, thinnest, their ratio, and the share of the centre line near each
               ladder value.
 4 weight      (raster): ink per cell, ink in the x-height band, centre of gravity against the cell centre and the
               x-height centre, left/right and top/bottom halves.
Limits are stated where they are applied; a reading outside a limit is listed under FLAGS, never silently accepted."""
import sys, json, numpy as np
sys.path.insert(0, 'measure')
from engine import spec as S
from engine.geom import segments, bez, dbez, curvature
import raster as R
from scipy import ndimage as ndi
tag = sys.argv[1]; path = f'build/{tag}/SlabSemiMono-Regular.otf'; J = json.load(open(f'build/{tag}/outlines.json')); F = R.Face(path)
out = []; flags = []; fitted_peaks = []
def flag(g, s): flags.append(f'{g}: {s}')
LAD = sorted(set(S.LADDER.values()) | {S.BALL, S.DOT})
rows = {}
for g, D in J['glyphs'].items():
    raw = [[(s[0], *[np.array(q, float) for q in s[1:]]) for s in c] for c in D['raw']]
    # ---- 1, 2: curves ----
    nq = ncut = nfit = 0; worst_join = 1.0; tight = 1e9; infl = 0; peaks = 0; lines = []
    for c in raw:
        sg = segments(c); n = len(sg)
        for i, s in enumerate(sg):
            if s[0] != 'C': continue
            p0, c1, c2, p3 = s[1:]; t = np.linspace(0, 1, 201); kp = curvature(p0, c1, c2, p3, t); d0 = c1 - p0; d1 = p3 - c2
            a0 = np.degrees(np.arctan2(d0[1], d0[0])); a1 = np.degrees(np.arctan2(d1[1], d1[0])); turn = (a1 - a0 + 180) % 360 - 180
            ax0 = min(abs(d0)) < 1e-6; ax1 = min(abs(d1)) < 1e-6
            A_ = np.array([d0, -(c2 - p3)]).T; share = (np.nan, np.nan)
            if abs(np.linalg.det(A_)) > 1e-9:
                sol = np.linalg.solve(A_, p3 - p0); T = p0 + sol[0] * d0; share = (np.hypot(*d0) / np.hypot(*(T - p0)), np.hypot(*(c2 - p3)) / np.hypot(*(T - p3)))
            whole = ax0 and ax1 and abs(abs(turn) - 90) < 1e-6
            std = all(abs(k - S.K) < 0.002 for k in share)
            kind = 'quarter' if whole and std else ('fitted' if whole else 'piece')
            nq += kind == 'quarter'; ncut += kind == 'piece'; nfit += kind == 'fitted'
            if (np.sign(kp[1:-1]).min() < 0) and (np.sign(kp[1:-1]).max() > 0): infl += 1; flag(g, 'curvature changes sign inside a curve ending at (%.0f, %.0f)' % tuple(p3))
            ak = np.abs(kp); inner_peak = bool(((ak[1:-1] > ak[:-2] + 1e-12) & (ak[1:-1] > ak[2:] + 1e-12)).any()) and (ak.max() > (1.05 if kind == 'quarter' else 1.25) * max(ak[0], ak[-1]))
            # a quarter circle drawn as one cubic has curvature 2-3% higher mid-way than at its ends: that ripple is not a bump (limit 5%).
            # a fitted neck may peak up to 25% above its ends; more than that reads as a corner
            peaks += inner_peak; tight = min(tight, 1 / ak.max())
            if kind == 'fitted': fitted_peaks.append((g, ak.max() / max(ak[0], ak[-1])))
            if inner_peak and kind != 'piece': flag(g, 'curvature peaks inside a %s ending at (%.0f, %.0f): %.2fx its ends' % (kind, p3[0], p3[1], ak.max() / max(ak[0], ak[-1])))
            lines.append((kind, abs(turn), share, 1 / max(ak[0], 1e-9), 1 / max(ak[-1], 1e-9), tuple(p3)))
            b = sg[(i + 1) % n]
            if b[0] == 'C':
                tb = b[2] - b[1]; ta = d1 / np.hypot(*d1); tb = tb / np.hypot(*tb)
                if ta @ tb > 0.9999:
                    ka, kb = curvature(*s[1:], np.array([1.0]))[0], curvature(*b[1:], np.array([0.0]))[0]
                    if ka * kb > 0: worst_join = max(worst_join, max(abs(ka), abs(kb)) / min(abs(ka), abs(kb)))
    # ---- 3: thickness along the centre line ----
    G = F.glyph(g); a = np.pad(G.a, 3); dt = ndi.distance_transform_edt(a)
    mx = ndi.maximum_filter(dt, size=5); ridge = (dt >= mx - 1e-9) & (dt > 6 * R.S)        # ridge of the distance map = centre line; ends and corners (under 12 units) left out
    th = 2 * dt[ridge] / R.S - 1.0 / R.S                                                   # pixel centres sit half a pixel inside each edge
    thick, thin = (np.percentile(th, 98), np.percentile(th, 2)) if len(th) else (np.nan, np.nan)
    near = {v: float(np.mean(np.abs(th - v) <= 2.5)) for v in LAD}; off = 1 - float(np.mean(np.min(np.abs(th[:, None] - np.array(LAD)[None]), 1) <= 2.5))
    # ---- 4: weight and balance ----
    adv = D['adv']; ys, xs = np.where(G.a); ux = G.x0 + (xs + .5) / R.S; uy = G.ytop - (ys + .5) / R.S; ink = len(xs) / R.S ** 2
    top = S.CAP if g.isupper() or g.isdigit() else S.XH; inb = (uy >= 0) & (uy <= top); band = inb.sum() / R.S ** 2
    rows[g] = dict(nq=nq, ncut=ncut, nfit=nfit, join=worst_join, tight=tight, infl=infl, thick=thick, thin=thin, off=off, near=near, adv=adv, ink=ink,
                   dens=band / (adv * top), cgx=(ux[inb].mean() - adv / 2) / adv, cgy=uy[inb].mean() / top, lr=(ux[inb] < adv / 2).mean(), tb=(uy[inb] > top / 2).mean(),
                   lsb=G.lsb, rsb=G.rsb, curves=lines)
names = list(rows)
out.append(f'audit of {tag}: {len(names)} glyphs\n')
out.append('== 1-2 curves: quarters / cut pieces / fitted; worst curvature ratio across a smooth curve-to-curve join; tightest radius ==')
for g in names:
    r = rows[g]; out.append(f'{g}  quarters {r["nq"]:2d}  pieces {r["ncut"]:2d}  fitted {r["nfit"]:2d}   worst join {r["join"]:.2f}x   tightest radius {r["tight"]:.0f}')
    if r['join'] > 1.5: flag(g, 'curvature ratio %.2fx at a curve-to-curve join (limit 1.5 for this audit; the hard limit in checks.py is 2.0)' % r['join'])
out.append('fitted necks, curvature peak against the ends: ' + '  '.join(f'{g} {v:.2f}x' for g, v in fitted_peaks))
out.append('\n== 3 thick and thin along the centre line (units); share of the centre line more than 2.5 from every ladder value ==')
for g in names:
    r = rows[g]; out.append(f'{g}  thickest {r["thick"]:5.1f}  thinnest {r["thin"]:5.1f}  ratio {r["thick"] / r["thin"]:.2f}   off-ladder {100 * r["off"]:3.0f}%   ' + ' '.join(f'{v}:{100 * p:.0f}%' for v, p in r['near'].items() if p >= .08))
for grp, sel in (('lowercase', [g for g in names if g.islower()]), ('capitals', [g for g in names if g.isupper()]), ('figures', [g for g in names if g.isdigit()])):
    if not sel: continue
    tk = np.array([rows[g]['thick'] for g in sel]); tn = np.array([rows[g]['thin'] for g in sel]); out.append(f'{grp}: thickest {tk.min():.0f}-{tk.max():.0f} (median {np.median(tk):.0f})   thinnest {tn.min():.0f}-{tn.max():.0f} (median {np.median(tn):.0f})   contrast {np.median(tk) / np.median(tn):.2f}')
    for g in sel:
        if rows[g]['thin'] < np.median(tn) - 6: flag(g, 'thinnest stroke %.0f, more than 6 under the %s median %.0f' % (rows[g]['thin'], grp, np.median(tn)))
out.append('\n== 4 weight and balance: band ink / (advance x height) against the group median; centre of gravity off the cell centre (share of advance) and its height; left and top shares ==')
for grp, sel in (('lowercase', [g for g in names if g.islower()]), ('capitals', [g for g in names if g.isupper()]), ('figures', [g for g in names if g.isdigit()]), ('other', [g for g in names if not g.isalnum()])):
    if not sel: continue
    med = np.median([rows[g]['dens'] for g in sel])
    for g in sel:
        r = rows[g]; rel = r['dens'] / med; out.append(f'{g}  adv {r["adv"]:4d}  bearings {r["lsb"]:4.0f}/{r["rsb"]:4.0f}  colour {rel:.2f}  centre {100 * r["cgx"]:+5.1f}%  height {r["cgy"]:.2f}  left {100 * r["lr"]:.0f}%  top {100 * r["tb"]:.0f}%')
        if grp != 'other' and not 0.80 <= rel <= 1.20: flag(g, 'colour %.2f of the %s median (audit limit 0.80-1.20; hard limit 0.75-1.25)' % (rel, grp))
        if grp != 'other' and abs(r['cgx']) > 0.06: flag(g, 'centre of gravity %.1f%% of the advance off the cell centre (limit 6%%)' % (100 * r['cgx']))
out.append('\n== FLAGS (%d) ==' % len(flags)); out += flags or ['none']
if '-v' in sys.argv:
    out.append('\n== every curve: kind, turn, handle shares, radius at start and end, end point ==')
    for g in names:
        for kind, turn, sh, r0, r1, p in rows[g]['curves']: out.append(f'{g} {kind:8s} turn {turn:5.1f}  shares {sh[0]:.3f}/{sh[1]:.3f}  radius {r0:6.0f} -> {r1:6.0f}  to ({p[0]:.1f}, {p[1]:.1f})')
open(f'build/{tag}/audit.txt', 'w').write('\n'.join(out) + '\n'); print('\n'.join(out))
