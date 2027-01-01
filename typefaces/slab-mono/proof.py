"""Proof for a build: large glyphs, a line at 1x in the intended sizes, and a point view. Usage: proof.py <tag>"""
import sys, json
from PIL import Image, ImageDraw, ImageFont
from engine import spec as S
tag = sys.argv[1]; fp = f'build/{tag}/SlabSemiMono-Regular.otf'; J = json.load(open(f'build/{tag}/outlines.json'))
lab = ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', 13)
LINE = 'Oh a Slab Serif that jogs my way through 1936, Quickly: 24 foxes mixed 580 swatches; Kiln - Vast! JUMP WAGE ZEBRA'
# --- page 1: text ---
W = 1500; im = Image.new('L', (W, 1200), 255); d = ImageDraw.Draw(im); y = 16
d.text((16, y), f'{tag}  n o H O', font=lab, fill=110); y += 22
d.text((16, y), 'RQGSaf 23569', font=ImageFont.truetype(fp, 150), fill=0); y += 210
for size in (96, 48, 32, 24):
    d.text((16, y), LINE, font=ImageFont.truetype(fp, size), fill=0); y += int(size * 1.35)
y += 10
for size in (16, 14, 12):
    d.text((16, y), f'{size} px at 1x', font=lab, fill=110); d.text((110, y - 2), LINE + '  ' + LINE, font=ImageFont.truetype(fp, size), fill=0); y += size + 14
    big = Image.new('L', (330, size + 8), 255); ImageDraw.Draw(big).text((2, 2), LINE, font=ImageFont.truetype(fp, size), fill=0)
    im.paste(big.resize((330 * 4, (size + 8) * 4), Image.NEAREST), (110, y)); y += (size + 8) * 4 + 12
im.crop((0, 0, W, y + 10)).save(f'build/{tag}/proof-text.png')
# --- page 2: point view, rows of 5 ---
import numpy as np
from engine.geom import flatten
sc = 0.56; pad = 36; names = list(J['glyphs']); per = 5; rows = [names[i:i + per] for i in range(0, len(names), per)]
rowh = int((S.ASC - S.DESC + 60) * sc) + pad; Wd = max(int(sum(J['glyphs'][g]['adv'] for g in r) * sc) + pad * (len(r) + 1) for r in rows)
im = Image.new('RGB', (Wd, rowh * len(rows) + pad), 'white'); d = ImageDraw.Draw(im); sm = ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', 9)
for ri, row in enumerate(rows):
    x0 = pad; ytop = pad + ri * rowh
    for g in row:
        G = J['glyphs'][g]; X = lambda x: x0 + x * sc; Y = lambda y: ytop + (S.ASC + 30 - y) * sc
        for yy in (0, S.XH, S.CAP, S.ASC, S.DESC): d.line([X(0), Y(yy), X(G['adv']), Y(yy)], fill=(200, 215, 235))
        d.line([X(0), Y(S.DESC), X(0), Y(S.ASC)], fill=(200, 215, 235)); d.line([X(G['adv']), Y(S.DESC), X(G['adv']), Y(S.ASC)], fill=(200, 215, 235))
        mask = Image.new('L', im.size, 0); md = ImageDraw.Draw(mask)
        polys = [flatten(c, 40) for c in G['contours']]; areas = [0.5 * float(np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1])) for p in polys]
        for p_, a_ in sorted(zip(polys, areas), key=lambda t: -t[1]): md.polygon([(X(a), Y(b)) for a, b in p_], fill=255 if a_ > 0 else 0)
        im.paste((226, 226, 226), mask=mask)
        for c in G['contours']:
            cur = c[0][1]
            for s in c[1:]:
                if s[0] == 'C':
                    d.line([X(cur[0]), Y(cur[1]), X(s[1][0]), Y(s[1][1])], fill=(230, 60, 60)); d.line([X(s[3][0]), Y(s[3][1]), X(s[2][0]), Y(s[2][1])], fill=(230, 60, 60))
                    for h_ in s[1:3]: d.ellipse([X(h_[0]) - 2, Y(h_[1]) - 2, X(h_[0]) + 2, Y(h_[1]) + 2], outline=(230, 60, 60))
                cur = s[-1]
            p_ = flatten(c, 40); d.line([(X(a), Y(b)) for a, b in p_] + [(X(p_[0][0]), Y(p_[0][1]))], fill=(0, 0, 0))
            for s in c:
                q = s[-1]; d.rectangle([X(q[0]) - 2, Y(q[1]) - 2, X(q[0]) + 2, Y(q[1]) + 2], fill=(20, 60, 200))
                d.text((X(q[0]) + 3, Y(q[1]) - 10), f'{q[0]},{q[1]}', font=sm, fill=(90, 90, 90))
        d.text((X(0) + 2, ytop - 6), f'{g}  adv {G["adv"]}  {sum(len(c) for c in G["contours"])} pts', font=lab, fill=0)
        x0 += int(G['adv'] * sc) + pad
im.save(f'build/{tag}/proof-points.png'); print('ok')
