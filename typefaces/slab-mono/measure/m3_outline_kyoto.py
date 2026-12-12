"""Phase 1, part 3 (PP Kyoto only; its licence has no clause against reading the file):
handle shares at axis-aligned quadrants, point economy, kerning. Only statistics leave this script."""
import sys, os, json, string, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from refs import REFS
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import RecordingPen
import uharfbuzz as hb

def stats(path):
    f = TTFont(path); gs = f.getGlyphSet(); cm = f.getBestCmap(); R = {}
    pts = {}; ks = {'out': [], 'in': []}; kall = []; offaxis = 0; ext = 0
    for ch in string.ascii_letters + string.digits:
        pen = RecordingPen(); gs[cm[ord(ch)]].draw(pen)
        n_on = 0; cur = None; ncurve = 0; nline = 0
        for op, a in pen.value:
            if op == 'moveTo': cur = a[0]; n_on += 1
            elif op == 'lineTo': cur = a[0]; n_on += 1; nline += 1
            elif op == 'curveTo':
                p0, p1, p2, p3 = np.array(cur, float), *(np.array(q, float) for q in a); cur = a[2]; n_on += 1; ncurve += 1
                d0 = p1 - p0; d1 = p2 - p3
                if np.hypot(*d0) < 1e-6 or np.hypot(*d1) < 1e-6: continue
                h0 = abs(d0[1]) < 0.5; v0 = abs(d0[0]) < 0.5; h1 = abs(d1[1]) < 0.5; v1 = abs(d1[0]) < 0.5
                if (h0 and v1) or (v0 and h1):
                    T = np.array([p3[0], p0[1]]) if h0 else np.array([p0[0], p3[1]])
                    a0 = np.hypot(*(T - p0)); a1 = np.hypot(*(T - p3))
                    if a0 > 20 and a1 > 20:
                        kall.append((ch, np.hypot(*d0) / a0, np.hypot(*d1) / a1, a0, a1))
            elif op == 'closePath': n_on -= 1  # the closing point repeats the start in most CFF outlines
        pts[ch] = (n_on, ncurve, nline)
    R['pts'] = pts
    R['k'] = kall
    return R

def kerning(path):
    blob = hb.Blob.from_file_path(path); face = hb.Face(blob); font = hb.Font(face)
    def adv(s, kern=True):
        b = hb.Buffer(); b.add_str(s); b.guess_segment_properties()
        hb.shape(font, b, {'kern': kern, 'liga': False})
        return sum(p.x_advance for p in b.glyph_positions)
    out = {}
    L = string.ascii_lowercase; U = string.ascii_uppercase
    for a in L + U + string.digits + '.,':
        for b_ in L + U + string.digits + '.,':
            k = adv(a + b_) - adv(a + b_, False)
            if k: out[a + b_] = k
    return out

if __name__ == '__main__':
    for nm in ('Kyoto Light', 'Kyoto Regular', 'Kyoto Heavy'):
        R = stats(REFS[nm]); k = R['k']
        ka = np.array([[a, b] for _, a, b, _, _ in k]).ravel()
        big = np.array([[a, b] for _, a, b, r0, r1 in k if min(r0, r1) > 120]).ravel()
        print(f'\n## {nm}: axis-aligned quadrant segments {len(k)}; handle share median {np.median(ka):.3f}  p10 {np.percentile(ka,10):.3f} p90 {np.percentile(ka,90):.3f} min {ka.min():.3f} max {ka.max():.3f}; large quadrants (>120u) median {np.median(big):.3f} p10 {np.percentile(big,10):.3f} p90 {np.percentile(big,90):.3f}')
        for ch in 'oO0nec':
            print('   ', ch, [(round(a, 3), round(b, 3)) for c, a, b, _, _ in k if c == ch])
        p = R['pts']
        print('   on-curve points:', ' '.join(f'{c}{p[c][0]}' for c in p))
        print('   totals: lowercase', sum(p[c][0] for c in string.ascii_lowercase), 'caps', sum(p[c][0] for c in string.ascii_uppercase), 'figures', sum(p[c][0] for c in string.digits))
        json.dump({c: p[c] for c in p}, open(os.path.dirname(__file__) + f'/out_points_{nm.split()[1]}.json', 'w'))
    K = kerning(REFS['Kyoto Regular'])
    ll = {k: v for k, v in K.items() if k.islower()}
    print('\n## Kyoto Regular kerning: nonzero pairs among a-zA-Z0-9., x same =', len(K), 'of', 64 * 64, '; lowercase-lowercase', len(ll))
    freq = "th he in er an re on at en nd ti es or te of ed is it al ar st to nt ng se ha as ou io le ve co me de hi ri ro ic ne ea ra ce li ch ll be ma si om ur ca el ta la ns di fo ho pe ec pr no ct us ac ot il tr ly nc et ut ss so rs un lo wa ge ie wh ee wi em ad ol rt po we na ul ni ts mo ow pa im mi ai sh ir su id os iv ia am fi ci vi pl ig tu ev ld ry mp fe bl ab gh ty op wo sa ay ex ke fr oo av ag if ap gr od bo sp rd do uc bu ei ov by rm ep tt oc fa ef cu rn sc gi da yo cr cl du ga qu ue ff ba ey ls va um pp ua up lu go ht ru ug ds lt pi rc rr eg au ck ew mu br bi pt ak pu ui rg ib tl ny ki rk ys ob mm fu ph og ms ye ud mb ip ub oi rl gu dr hr cc tw ft wn nu af hu nn eo vo rv nf xp gn sm fl iz ok nl my gl aw ju oa eq sy sl ps".split()[:200]
    kf = {p_: K[p_] for p_ in freq if p_ in K}
    print('   of the', len(freq), 'most frequent English lowercase pairs, kerned:', len(kf), kf)
    vals = sorted(K.items(), key=lambda t: t[1])
    print('   largest negative:', vals[:12]); print('   largest positive:', vals[-6:])
