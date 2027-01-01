"""Phase 1, part 4: the image references. Threshold at mid grey; every length is in pixels of the image as
given, so the error bar is +-1 px on each edge pair (stated per number as a share)."""
import sys, os, numpy as np
from PIL import Image
from scipy import ndimage as ndi
D = os.path.join(os.path.dirname(__file__), '..', 'scratch', 'img')
def load(i): return np.array(Image.open(f'{D}/{i}.png').convert('L')) < 128
def runs(v):
    d = np.diff(np.concatenate([[0], v.astype(np.int8), [0]])); return [(int(a), int(b)) for a, b in zip(np.where(d == 1)[0], np.where(d == -1)[0])]
def comp(a, box):
    x0, x1, y0, y1 = box; lab, k = ndi.label(a); sub = lab[y0:y1, x0:x1]; ids = np.bincount(sub.ravel())[1:]; j = ids.argmax() + 1
    m = (lab == j); ys, xs = np.where(m); return m[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
def hr(m, yf): return [(a, b, b - a) for a, b in runs(m[int(yf * (m.shape[0] - 1))])]
def vr(m, xf): return [(a, b, b - a) for a, b in runs(m[:, int(xf * (m.shape[1] - 1))])]
def disc(m, xf, yf):
    d = ndi.distance_transform_edt(np.pad(m, 2))[2:-2, 2:-2]; h, w = m.shape
    s = d[int(h * yf[0]):int(h * yf[1]), int(w * xf[0]):int(w * xf[1])]; return 2 * s.max()
def med(m, fs, fn, which): 
    v = []
    for f in fs:
        r = fn(m, f)
        try: v.append(r[which][2])
        except IndexError: pass
    return float(np.median(v)) if v else None
def kq(m):
    f = ndi.binary_fill_holes(m); out = []
    for mm in (f, max((lambda l: [(l[0] == i) for i in range(1, l[1] + 1)])(ndi.label(f & ~m)), key=lambda z: z.sum())):
        ys, xs = np.where(mm); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        cx = np.mean(np.where(mm[y0])[0]) + .5; cy = np.mean(np.where(mm[:, x0])[0]) + .5
        ts = np.linspace(.5, 1, 1001); ins = mm[np.floor(cy + ts * (y0 - cy)).astype(int).clip(0), np.floor(cx + ts * (x0 - cx)).astype(int).clip(0)]
        out.append((8 * ts[np.where(ins)[0][-1]] - 4) / 3)
    return out

a = load(1); print('IMAGE 1 (1080 px; unknown heavy Clarendon-style face)')
A = comp(a, (10, 539, 10, 514)); la = comp(a, (537, 941, 136, 521)); c = comp(a, (563, 881, 668, 1052)); dot = comp(a, (887, 986, 954, 1052))
cap = A.shape[0]; print(' cap height px', cap, ' a height (with overshoot)', la.shape[0], ' c height', c.shape[0], ' period', dot.shape)
for yf in (.95, .7, .5, .35, .6): print('  A row', yf, hr(A, yf))
print('  A col .5', vr(A, .5), ' col .02', vr(A, .02), 'col .1', vr(A, .1))
for yf in (.3, .45, .6, .75): print('  a row', yf, hr(la, yf))
for xf in (.3, .45, .6, .95): print('  a col', xf, vr(la, xf))
print('  a ball', disc(la, (0, .35), (.1, .5)), ' c ball', disc(c, (.6, 1), (.2, .55)))
for yf in (.3, .5, .7): print('  c row', yf, hr(c, yf))
for xf in (.4, .5, .6): print('  c col', xf, vr(c, xf))

b = load(2); print('\nIMAGE 2 (720 px wide; Montagu Slab Regular, word "Matte")')
M = comp(b, (37, 215, 186, 320)); la2 = comp(b, (216, 326, 219, 322)); e2 = comp(b, (479, 572, 219, 322)); tt = comp(b, (314, 477, 193, 322))
print(' M', M.shape, ' a', la2.shape, ' e', e2.shape, ' tt', tt.shape)
for yf in (.3, .5, .7, .97, .03): print('  M row', yf, hr(M, yf))
print('  M col .08', vr(M, .08), 'col .04', vr(M, .04))
for yf in (.5, .7): print('  a row', yf, hr(la2, yf))
for xf in (.4, .5): print('  a col', xf, vr(la2, xf), ' e col', xf, vr(e2, xf))
for yf in (.3, .5, .7): print('  e row', yf, hr(e2, yf))
for yf in (.5, .7): print('  tt row', yf, hr(tt, yf))
print('  tt col .2', vr(tt, .2), 'col .5', vr(tt, .5))
print('  a ball', disc(la2, (0, .4), (0, .5)))

d = load(3); print('\nIMAGE 3 (736 px; stencil figures with ball terminals)')
one = comp(d, (312, 454, 7, 242)); eight = comp(d, (455, 647, 247, 489)); nine = comp(d, (114, 304, 491, 733)); two = comp(d, (115, 307, 3, 245))
print(' 1', one.shape, ' 8', eight.shape, ' 9', nine.shape, ' 2', two.shape)
for yf in (.4, .5, .6, .97): print('  1 row', yf, hr(one, yf))
print('  1 col .1', vr(one, .1), ' col .9', vr(one, .9))
for yf in (.25, .5, .72): print('  8 row', yf, hr(eight, yf))
for xf in (.5,): print('  8 col', xf, vr(eight, xf), ' 9 col', vr(nine, xf))
for yf in (.3, .7): print('  9 row', yf, hr(nine, yf))
print('  9 ball', disc(nine, (0, .4), (.65, 1)), ' 2 ball', disc(two, (0, .4), (0, .4)))
