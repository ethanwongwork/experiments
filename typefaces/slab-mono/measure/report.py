"""Writes phase1-tables.md from the measurement JSON files. Lengths in font units (1000/em); 'x stem' = divided
by that font's own lowercase stem."""
import json, os, statistics as S
H = os.path.dirname(__file__)
M = json.load(open(H + '/out_metrics.json')); D = json.load(open(H + '/out_shapes.json'))
cols = ['Kyoto Light', 'Kyoto Regular', 'Kyoto Medium', 'Kyoto Heavy', 'Stringer Regular', 'Even Mono Regular']
hd = ['Ky Light', 'Ky Regular', 'Ky Medium', 'Ky Heavy', 'Stringer Rg', 'Even Mono']
out = []
def table(title, rows, note=''):
    out.append(f'\n### {title}\n'); 
    if note: out.append(note + '\n')
    out.append('| measure | ' + ' | '.join(hd) + ' |'); out.append('|---|' + '---:|' * len(hd))
    for label, fn, fmt in rows:
        cells = []
        for c in cols:
            try: v = fn(M[c], D[c]); cells.append(fmt % v)
            except Exception: cells.append('n/m')
        out.append(f'| {label} | ' + ' | '.join(cells) + ' |')
st = lambda m, d: m['stem_n']
u = lambda k: (lambda m, d: m[k]); r = lambda k: (lambda m, d: m[k] / m['stem_n'])
table('1. Vertical metrics', [('x-height', u('xh'), '%d'), ('cap height', u('cap'), '%d'), ('x-height / cap', lambda m, d: m['xh'] / m['cap'], '%.3f'),
    ('ascender (l)', u('asc'), '%d'), ('descender (p)', u('desc'), '%d'), ('figure height (1)', u('fig_one_h'), '%d'),
    ('overshoot o, top = bottom', u('os_o_top'), '%d'), ('overshoot o / x-height', lambda m, d: m['os_o_top'] / m['xh'], '%.3f'), ('overshoot O top', u('os_O_top'), '%d'), ('overshoot O bottom', u('os_O_bot'), '%d'),
    ('overshoot v bottom (pointed)', u('os_v_bot'), '%d'), ('overshoot A top (pointed)', u('os_A_top'), '%d')])
table('2. Stroke ladder', [('lowercase stem (n, l, i agree)', st, '%d'), ('cap stem H', u('stem_H'), '%d'), ('cap stem x stem', r('stem_H'), '%.2f'), ('figure stem 1', u('stem_1'), '%d'),
    ('o thickest', u('o_thick'), '%.0f'), ('o thickest x stem', r('o_thick'), '%.2f'), ('O thickest x stem', r('O_thick'), '%.2f'), ('e thickest x stem', r('e_thick'), '%.2f'),
    ('o thinnest (hairline)', u('o_thin'), '%.0f'), ('hairline x stem', r('o_thin'), '%.2f'), ('O thinnest', u('O_thin'), '%.0f'), ('b/d/p/q bowl thinnest', lambda m, d: S.mean(m[c + '_thin'] for c in 'bdpq'), '%.0f'),
    ('H crossbar', u('bar_H'), '%d'), ('e bar', u('e_bar'), '%d'), ('e bar centre / x-height', u('e_bar_center'), '%.2f'),
    ('slab thickness (l, n, i, H agree)', u('slab_l'), '%d'), ('slab x stem', r('slab_l'), '%.2f'),
    ('v thick diagonal', u('v_diag_l'), '%.0f'), ('v thin diagonal', u('v_diag_r'), '%.0f'), ('V thick diagonal', u('V_diag_l'), '%.0f'), ('V thin diagonal', u('V_diag_r'), '%.0f'),
    ('n branch at thinnest', lambda m, d: d['n_branch_thin'], '%.0f'), ('branch x stem', lambda m, d: d['n_branch_thin'] / m['stem_n'], '%.2f'),
    ('contrast: stem / hairline', lambda m, d: m['stem_n'] / m['o_thin'], '%.2f'), ('contrast: o thick / o thin', lambda m, d: m['o_thick'] / m['o_thin'], '%.2f')],
    'Method: run lengths along the stroke normal on a 2000 px/em raster, median of 5-15 stations. Second method for the round letters: distance from each counter-edge pixel to the outside (true normal thickness) against a straight scan at the extreme; the two agree within 0.5 unit in every column.')
table('3. Stress (thin-axis angle, 90 = vertical)', [(c, u(c + '_axis'), '%.1f') for c in 'oOebdpq'], 'From the normal-thickness profile; centroid of the thin plateau top and bottom. Resolution about 1 degree; b d p q read up to 13 degrees off in Stringer because the bowl thins into the stem, not because the axis tilts.')
g = lambda c, k: (lambda m, d: d['glyphs'][c][k])
table('4. Proportions and counters', [('advance n', g('n', 'adv'), '%d'), ('advance o / n', lambda m, d: d['glyphs']['o']['adv'] / d['glyphs']['n']['adv'], '%.2f'), ('advance H', g('H', 'adv'), '%d'), ('advance O / H', lambda m, d: d['glyphs']['O']['adv'] / d['glyphs']['H']['adv'], '%.2f'), ('advance H / n', lambda m, d: d['glyphs']['H']['adv'] / d['glyphs']['n']['adv'], '%.2f'),
    ('word space', g(' ', 'adv'), '%d'), ('advance 0', g('0', 'adv'), '%d'),
    ('n body (stem to stem, outer) / x-height', lambda m, d: (2 * d['stem'] + d['n_counter']) / m['xh'], '%.2f'), ('n counter x stem', lambda m, d: d['n_counter'] / d['stem'], '%.2f'), ('o counter x stem', lambda m, d: d['o_counter'] / d['stem'], '%.2f'), ('o ink width / x-height', lambda m, d: d['glyphs']['o']['ink'] / m['xh'], '%.2f'),
    ('H counter x stem', lambda m, d: d['H_counter'] / d['stem'], '%.2f'), ('O ink width / cap', lambda m, d: d['glyphs']['O']['ink'] / m['cap'], '%.2f'),
    ('m ink width', g('m', 'ink'), '%d'), ('w ink width', g('w', 'ink'), '%d'), ('i ink width', g('i', 'ink'), '%d'), ('M ink width', g('M', 'ink'), '%d'), ('W ink width', g('W', 'ink'), '%d'),
    ('aperture c (degrees seen from counter)', lambda m, d: d['c_ap_deg'], '%.0f'), ('aperture e (degrees)', lambda m, d: d['e_ap_deg'], '%.0f')])
sf = lambda s, k: (lambda m, d: d[s][k]); sr = lambda s, k: (lambda m, d: d[s][k] / d['stem'])
table('5. Serifs and terminals', [('l foot: length each side x stem', sr('serif_l_foot', 'len_l'), '%.2f'), ('n foot: outer side x stem', sr('serif_n_foot', 'len_l'), '%.2f'), ('n foot: inner side x stem', sr('serif_n_foot', 'len_r'), '%.2f'),
    ('H foot: outer side x stem', sr('serif_H_foot', 'len_l'), '%.2f'), ('I foot: each side x stem', sr('serif_I_foot', 'len_l'), '%.2f'), ('n head serif (flag) x stem', lambda m, d: d['flag_n'] / d['stem'], '%.2f'),
    ('thickness at tip', sf('serif_l_foot', 'tip_l'), '%.0f'), ('thickness 1 unit from tip (square cut if equal)', sf('serif_l_foot', 'tip1_l'), '%.0f'), ('thickness at mid length', sf('serif_l_foot', 'mid_l'), '%.0f'),
    ('bracket reach along serif', sf('serif_l_foot', 'brx_l'), '%.0f'), ('bracket reach up stem', sf('serif_l_foot', 'bry_l'), '%.0f'), ('bracket squareness k', sf('serif_l_foot', 'brk_l'), '%.2f'), ('cup depth', sf('serif_l_foot', 'cup'), '%.0f'),
    ] + [(f'ball diameter {c} x stem', (lambda c: lambda m, d: d['ball'][c] / d['stem'])(c), '%.2f') for c in 'acrfjy69'] + [('c neck before the ball', lambda m, d: d['c_neck'], '%.0f')],
    'Ball = largest inscribed disc in the terminal region. Bracket k: 0.55 would be a quarter circle; lower is a tighter, flatter fillet.')
table('6. Joins', [('n arch leaves stem at (share of x-height)', lambda m, d: d['n_crotch'], '%.3f'), ('branch thinnest', lambda m, d: d['n_branch_thin'], '%.0f'), ('its position (share of counter from stem)', lambda m, d: d['n_branch_thin_at'], '%.2f')])
km = lambda q: (lambda m, d: S.mean(d[q].values())); ks = lambda q: (lambda m, d: max(d[q].values()) - min(d[q].values()))
table('7. Curve character (handle share k; circle = 0.552)', [(f'{n} {w} mean of 4 quadrants', km(f'k_{n}_{w}'), '%.3f') for n in ('o', 'O', 'zero') for w in ('out', 'in')] + [('o outer spread across quadrants', ks('k_o_out'), '%.3f'), ('o inner spread', ks('k_o_in'), '%.3f')],
    'Raster method: where each quadrant crosses its diagonal, converted to the equivalent Bezier handle share. Second method (Kyoto only, read from the outline): o outer 0.540-0.544, inner 0.605-0.613; O outer 0.521/0.547, inner 0.604-0.615. They agree within 0.005.')
table('8. Spacing', [('n: left edge to stem x stem', lambda m, d: d['n_lsb_stem'] / d['stem'], '%.2f'), ('n: right stem to edge x stem', lambda m, d: d['n_rsb_stem'] / d['stem'], '%.2f'), ('n: bearing at serif tips (l / r)', lambda m, d: d['glyphs']['n']['lsb'] * 100 + d['glyphs']['n']['rsb'], '%04d'),
    ('o bearing', g('o', 'lsb'), '%.0f'), ('o bearing / n stem bearing', lambda m, d: d['glyphs']['o']['lsb'] / d['n_lsb_stem'], '%.2f'), ('H: edge to stem x stem', lambda m, d: d['H_lsb_stem'] / d['stem'], '%.2f'), ('O bearing', g('O', 'lsb'), '%.0f'),
    ('n counter / white between two n stems', lambda m, d: d['n_counter'] / d['n_gap_stems'], '%.2f')], 'Row 3 packs left and right as LLRR (e.g. 3230 = 32 and 30).')
open(H + '/../phase1-tables.md', 'w').write('\n'.join(out) + '\n'); print('\n'.join(out))
