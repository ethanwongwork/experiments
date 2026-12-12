import json, os
D = json.load(open(os.path.dirname(__file__) + '/out_shapes.json'))
names = list(D); sh = lambda n: n.replace('Kyoto', 'Ky').replace('Stringer', 'St').replace('Even Mono Regular', 'Even')[:9]
def row(label, fn, fmt='%7.2f'):
    cells = []
    for n in names:
        try: v = fn(D[n]); cells.append(fmt % v if v is not None else '    -  ')
        except Exception: cells.append('    -  ')
    print(label.ljust(24) + '|' + '|'.join(c.rjust(9) for c in cells))
print(' ' * 24 + '|' + '|'.join(sh(n).rjust(9) for n in names))
G = lambda c, k: (lambda R: R['glyphs'][c][k])
row('stem (units)', lambda R: R['stem'], '%7.0f')
row('adv n', G('n', 'adv'), '%7.0f'); row('adv o', G('o', 'adv'), '%7.0f'); row('adv H', G('H', 'adv'), '%7.0f'); row('adv O', G('O', 'adv'), '%7.0f'); row('adv space', G(' ', 'adv'), '%7.0f'); row('adv 0', G('0', 'adv'), '%7.0f')
row('n counter / stem', lambda R: R['n_counter'] / R['stem'])
row('o counter / stem', lambda R: R['o_counter'] / R['stem'])
row('H counter / stem', lambda R: R['H_counter'] / R['stem'])
row('n counter / nn gap', lambda R: R['n_counter'] / R['n_gap_stems'])
row('n lsb to stem /stem', lambda R: R['n_lsb_stem'] / R['stem']); row('n rsb to stem /stem', lambda R: R['n_rsb_stem'] / R['stem'])
row('o lsb / stem', lambda R: R['glyphs']['o']['lsb'] / R['stem']); row('H lsb to stem /stem', lambda R: R['H_lsb_stem'] / R['stem']); row('O lsb / stem', lambda R: R['glyphs']['O']['lsb'] / R['stem'])
row('n serif tip lsb', G('n', 'lsb'), '%7.0f'); row('H serif tip lsb', G('H', 'lsb'), '%7.0f')
for s in ('serif_l_foot', 'serif_n_foot', 'serif_n_foot_r', 'serif_H_foot', 'serif_H_head', 'serif_I_foot'):
    for k in ('len_l', 'len_r'): row(f'{s[6:]} {k} /stem', lambda R: R[s][k] / R['stem'])
for k in ('tip_l', 'tip1_l', 'mid_l', 'brx_l', 'bry_l', 'brk_l', 'cup'): row(f'l_foot {k}', lambda R: R['serif_l_foot'][k], '%7.1f' if k != 'brk_l' else '%7.2f')
for k in ('brx_l', 'bry_l', 'brk_l'): row(f'H_foot {k}', lambda R: R['serif_H_foot'][k], '%7.1f' if k != 'brk_l' else '%7.2f')
row('flag n len /stem', lambda R: R['flag_n'] / R['stem']); row('flag n thick', lambda R: R['flag_n_th'], '%7.1f'); row('flag l len /stem', lambda R: R['flag_l'] / R['stem'])
row('E arm serif top', lambda R: R['E_arm_serif_top'], '%7.0f'); row('E arm serif bot', lambda R: R['E_arm_serif_bot'], '%7.0f'); row('T arm serif', lambda R: R['T_arm_serif'], '%7.0f')
for c in 'acrfjys2369': row(f'ball {c} / stem', lambda R: R['ball'][c] / R['stem'])
row('c neck', lambda R: R['c_neck'], '%7.1f')
row('n crotch / xh', lambda R: R['n_crotch'], '%7.3f'); row('n branch thin', lambda R: R['n_branch_thin'], '%7.1f'); row('n branch thin /stem', lambda R: R['n_branch_thin'] / R['stem'])
row('c aperture deg', lambda R: R['c_ap_deg'], '%7.0f'); row('c gap / xh', lambda R: R['c_ap_gap']); row('e aperture deg', lambda R: R['e_ap_deg'], '%7.0f'); row('a gap / xh', lambda R: R['a_ap_gap']); row('s top gap / xh', lambda R: R['s_ap_top']); row('s bot gap / xh', lambda R: R['s_ap_bot'])
import statistics as S
for q in ('k_o_out', 'k_o_in', 'k_O_out', 'k_O_in', 'k_zero_out', 'k_zero_in'):
    row(q + ' mean', lambda R: S.mean(R[q].values()), '%7.3f'); row(q + ' spread', lambda R: max(R[q].values()) - min(R[q].values()), '%7.3f')
