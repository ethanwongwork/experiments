"""Every number in the face. M = measured (phase1.md, phase1-tables.md, measure/m5-m7), D = derived, C = choice. Regular master.
r04 (owner, 2026-12-11): follow PP Kyoto's dimensions much more closely (wide serifs, wide round bowls, its widths), keep the
geometric curves, make the thin parts thicker. Kyoto figures below are m7_dims.py readings scaled so its x-height is 520."""
UPM = 1000
XH, CAP, ASC, DESC = 520, 728, 760, -200          # M: Kyoto ascender 759 (r01-r03: 740); descender -206, held at -200 (C). r08: cap 728 (M: Kyoto 700 at x-height 500;
# r01-r07 kept 700 from before the x-height was matched to Kyoto's, which made the capitals 4% short against the lowercase)
OS = 10                                           # M: round overshoot, 2% of x-height in all references

# --- the ladder, thick to thin: no other thickness may appear in an outline ---
CAP_BOWL = 108   # M (r08): Kyoto O, D, P, Q, C, G 108-110 (r01-r07: 104, derived)
BOWL = 100       # M: Kyoto o, b, d, p, q 101 (r03: 92)
C_BOWL = 90      # M: Kyoto c 89, e 88: the open letters are lighter on the left than o
CAP_STEM = 84
STEM = 80        # M: Kyoto 79
LOW_ARC = 76     # M: lower arc of Kyoto c 77, e 74 (r03: 64)
ARCH = 66        # M: Kyoto n arch at its top 60; C: +10% (owner: thicker thin parts)
SLAB = 56        # M: Kyoto 53-55; C: +2
DIAG = 78        # M: thick diagonals, normal thickness (Kyoto v 77, z 77, k 74, x 70)
HAIR = 54        # C (owner: thicker thin parts): Kyoto 40-42, r03 44. Tops of o c e, bars, bowl joins, the c e tail
BRANCH = 44      # C (owner: thicker thin parts): where the arch leaves the stem. Kyoto 26, r03 36
LADDER = dict(diag=DIAG, cap_bowl=CAP_BOWL, bowl=BOWL, c_bowl=C_BOWL, cap_stem=CAP_STEM, stem=STEM, low_arc=LOW_ARC, arch=ARCH, slab=SLAB, hair=HAIR, branch=BRANCH)
BALL = 108       # C (r09, owner: terminals feel heavy): 0.9 x Kyoto's (c 123, r 115; r04-r08: 120)
DOT = 150        # M: Kyoto i dot 150 (r03 used the ball, 112)

# --- the curve rule (r03, kept): every curve is a quarter of an ellipse or circle with horizontal and vertical ends,
# or an exact piece cut from one. One handle share. The only exceptions are the two curves that tie a ball to its stroke:
# quadrants too, with handles solved so curvature is continuous at both ends.
K = 0.5523
K_OUT, K_IN, K_TOL = K, K, 0.02
BR_X, BR_Y, BR_K = 40, 40, 0.5523                 # C (owner: serif curves very smooth): a quarter circle. Kyoto's is a tight 26 x 34

# --- widths: a grid of 56 units. r01-r03 used 450/600/750/900, which squeezed every letter away from Kyoto's proportions ---
UNIT = 56
W_NARROW = 6 * UNIT    # 336  i l            (Kyoto 346)
W_MID = 10 * UNIT      # 560  c e r          (Kyoto 531, 532, 540)
W_O = 11 * UNIT        # 616  o              (Kyoto 602)
W_J = 7 * UNIT        # 392  (unused since r07: j moved to the narrow cell)
W_T = 8 * UNIT        # 448  t              (Kyoto 475)
W_S = 9 * UNIT        # 504  s f            (Kyoto s 504; f 421 with its hook hanging 62 outside)
W_BASE = 12 * UNIT     # 672  n h u b d p q  (Kyoto 671, 671, 679, 652, 681, 673, 640)
W_W = 15 * UNIT        # 840  w              (Kyoto 817)
W_CAP = 14 * UNIT      # 784  A B C D E G O V Y      (Kyoto 750-796)
W_CAP_I = 7 * UNIT     # 392  I                      (Kyoto 389)
W_CAP_S = 12 * UNIT    # 672  S Z                    (Kyoto 644, 665)
W_CAP_M = 13 * UNIT    # 728  F L P T                (Kyoto 714-734)
W_CAP_W = 15 * UNIT    # 840  H K N Q R U X          (Kyoto 805-847)
W_CAP_X = 18 * UNIT    # 1008 W                      (Kyoto 1115, with its middle strokes crossing; ours do not)
W_WIDE = 16 * UNIT     # 896  m              (Kyoto 882)
W_SPACE = 5 * UNIT     # C: 280, until the spacing phase
WIDTHS = (W_SPACE, W_NARROW, W_J, W_T, W_S, W_MID, W_O, W_BASE, W_CAP, W_W, W_WIDE, W_CAP_M, W_CAP_X)

# --- serifs (M: Kyoto n foot 101 outside, 79 inside; i l 101 each side; head flags 101) ---
N_SERIF_OUT = 100      # 1.25 x stem
N_SERIF_IN = 80        # 1.00 x stem
M_SERIF_IN = 72        # M: Kyoto m 71-72
SERIF_LONG = 120       # 1.50 x stem. M: right foot of r 126, left foot of q 126, inner flag of u 123
I_SERIF = 100
I_FLAG = 100
LEFT = 32              # D: bearing at the serif tips, (672 - 608) / 2. Kyoto 31-33

# --- n h m u ---
N_COUNTER = 248        # M: Kyoto 248
M_COUNTER = 196        # D: fills 896 at the same bearings (Kyoto 191)
ARCH_TOP_OUT = 0.68    # M (m8_peaks.py): Kyoto's outer arch peaks at .68 of the counter from the stem (n .68, m .70). r03-r04: centred
ARCH_TOP_IN = 0.60     # M: inner arch peaks at .58-.62
SHOULDER_Y = 0.735     # M: right side of the arch is straight up to .74 (outer) / .727 (inner) of the x-height; the shoulder is the quarter above it
ARCH_RY = 158          # M: Kyoto's inner arch is 158 high over a half-width of 124 (crotch at 0.60 x-height). r03 forced a semicircle (123)

# --- i ---
DOT_Y = ASC - DOT / 2  # D: dot top = ascender (M: Kyoto 758)

# --- o ---
O_INK = 516            # M: Kyoto 516

# --- b d p q ---
BOWL_REACH = 417       # M: Kyoto bowl extreme 417 right of the stem's inner edge (r03: 363)

# --- c, e ---
CE_INK = 454           # D: box of the shared bowl; c's ink then measures 448 (Kyoto 449), e's 454 (452)
CE_TOP = 0.56          # M (m8_peaks.py): c and e peak right of centre: Kyoto c .566, e .549 of the width. r03-r04: centred
CE_X0 = 50             # C: left bearing in the 560 cell (Kyoto 44)
TIP_Y = 0.38           # M: lower terminal ends at .38 x-height (Kyoto .382/.380)
C_BALL_DROP = 0.27     # r09: with the smaller ball its centre sits higher, so the outer curve's handles are unforced (M: Kyoto .289, r04-r08 0.29)
C_BALL_INSET = 14      # M: upper right of c reaches .97 of its width
C_NECK_BACK = 30       # C: in c the inner peak sits this far left of the outer peak, for the same reason
E_INSET = 6            # M: the upper right of e is close to a quarter circle of radius 194 whose extreme sits 6 inside the box (fit to Kyoto's reach at four heights)
E_BAR = 0.61           # M: bar centre / x-height (Kyoto .610)

# --- r ---
R_BALL_DROP = 0.24     # M: Kyoto .235
R_REACH = 298          # M: Kyoto 3.78 x stem right of the stem (r03: 256, held in for the old 450 cell)
R_INNER = 110          # C: the inside of the arm peaks here, left of the outer peak, so the neck has room to turn into the ball (Kyoto 145, with a tight neck)
R_TOP_DX = 52          # M: outer peak of the arm 162 from the stem (Kyoto 162).  Was a choice:         # C: top of the arm's outer curve this far right of the inner top

# --- H, O (provisional: not remeasured against Kyoto in r04) ---
BAR_H = 0.51           # M: H bar centre / cap (Kyoto .509)
H_SERIF_OUT = 108      # M: Kyoto H 1.37 x stem (unused since r08: see CAPS)
CAP_O_INK = 696        # M: Kyoto 696

# --- r06: hooks and tails (M: measure/m9_hooks.py and m7_dims.py on Kyoto; x from the stem edge nearest the ball) ---
TAIL_ARC = ARCH        # C: bottom of the tail of t and a (Kyoto 57-65; ladder value 66)
F_TOP = 780            # M: Kyoto f 788; C: ascender + 20
F_PEAK, F_PEAK_IN, F_REACH, F_DROP = 106, 82, 262, 118     # M: outer peak 105, ball right 261, ball centre 123 below the top; inner peak C (Kyoto ~110, tight neck)
F_BAR_R = 175          # M: Kyoto 155; C: +20 for the same reason as F_SHIFT
J_PEAK, J_PEAK_IN, J_REACH, J_DROP = 70, 45, 196, 108      # M: Kyoto peak 81, reach 216 (109 ball), ball centre 108 above the bottom. r07: 70 and 196 so the hook stays inside the narrow cell
J_FLAG = 170           # C: head serif of j (Kyoto 130)
J_RSB = 50             # C. r07: j sits in the narrow cell (336) like i and l; in 392 its colour read 0.74-0.76 of the median
J_BOTTOM = DESC - OS   # M: Kyoto -216 against descender -206
T_TOP = 730            # M: Kyoto 732
T_TOP_W = BRANCH       # M: top of t is 42 wide; ladder value 44
T_BAR_L, T_BAR_R = 122, 200   # M: bar 122 left of the stem, 201 right
T_REACH = 212          # M: tail extreme 213 right of the stem's right edge
T_SPUR = 82            # M: the left side of the top is a quarter ellipse rising from the bar 82 left of the stem (fit to Kyoto's edge at two heights)
T_TIP = 215            # M: Kyoto's t tail ends at 215 (a: 199)
T_TURN = 135.5         # D: centre height of the turn, so the inner curve is a circle
A_REACH, A_PEAK, A_PEAK_IN, A_DROP = 262, 106, 82, 118     # r09: a's hook is f's, mirrored (one part).  r07: 290, 108, 95, 128    # M: ball left 290 from the stem, peak 108, ball centre 128 below the top
A_BOWL_REACH, A_BOWL_TOP = 308, 300   # M: bowl extreme 308 left of the stem; its top at 0.58 x-height (Kyoto 288-300)
# r07 (m10_afs.py): the bowl of a is its own part. Kyoto's is not a level ellipse: its top rises all the way to the stem and
# arrives level; its left extreme sits at 130; its bottom is lowest 145 from the left (counter: 175); the counter leaves the
# stem upright at the same height as the extreme. Top and bottom joins are hairlines (Kyoto 36-45; r06 drew 69-74 there).
A_BOWL_MID = 148       # r10 C (owner: counter more geometric): the left extreme sits at the middle of the bowl's height (r07-r09: 130).  M: height of the bowl's left extreme (Kyoto 125-150)
A_BOWL_LOW, A_BOWL_LOW_IN = 175, 199   # r10: the top peaks sit above the lowest points, so each half of the bowl is half an ellipse (r07-r09: 170, 195, top curve one long quarter).  M: Kyoto 133-186 and 175-186. D: placed so the two quarters meeting at each lowest point have nearly the same width
# (at 145 and 175 the curvature stepped 2.3x and 2.4x there; now 1.25x and 1.16x)
A_BOWL_BOTTOM = ARCH   # M: bowl is 54-66 thick at its lowest point; ladder value 66
A_TAIL_L, A_TAIL_R = 130, 96           # M: the tail's outer curve leaves the stem at 130 and reaches its right extreme at 96 (r06: both ~40, a squat corner)
A_TAIL_REACH = 142     # M: tail extreme 143 right of the stem
# r07: the inner curve of each hook is solved for an even taper (scratch/hook_explore.py): the stroke must narrow from the stem's
# thickness to the slab's without dipping below it on the way. r06 values dipped to 52 before the peak and stepped from 80 to 71 at the stem.
F_RY_IN, A_RY_IN, J_RY_IN = 130, 130, 100     # D: f 80 77 69 60 55 56; a 80 77 69 61 56 56; j 81 79 71 62 56 56. The inner peaks (80, 95, 70) are the
# positions where the neck's two handles come out nearly equal (0.52/0.53, 0.54/0.52, 0.62/0.44) with curvature continuous at both ends.
F_SHIFT = 16           # C: f sits this far right of n's stem position, to bring its weight toward the middle of its cell (r06: centre of gravity 13.9% left)
A_X0 = 43              # D: (616 - 530) / 2
# s (r07, m10_afs.py): two half rings joined level at the centre, each ending in an upright beak like z's.
# Sides and spine are all the stem's thickness (M: Kyoto 81 upper left, 78 lower right, spine 80; r06 drew the sides 76).
S_INK = 410            # M: Kyoto 410
S_MID = 265            # M: spine centre (Kyoto 225..305)
S_PEAK = 205           # the spine's joins sit at the middle of the ink
S_PEAK_UP, S_PEAK_LOW = 195, 210       # M: top arc peaks at 184-205, bottom arc lowest at 205-225. D: chosen inside those ranges so the quarters either side
# of each peak have nearly the same width (curvature step 1.39x and 1.11x; with both at 205 the top stepped 1.75x)
S_UP_L, S_UP_R = 6, 375                # M: upper half runs from 6 to the beak's outer edge at 375 (Kyoto 6, 372-380)
S_UP_MID, S_LOW_MID = 370, 160         # M: heights of the upper bowl's left extreme and the lower bowl's right extreme
S_IN_UP, S_IN_LOW = 387, 142           # D: heights of the counters' side extremes (scratch/s_explore.py). 380/150 gives the most even stroke (79-82) but
# a 2.0x curvature step at the counters' sides; 387/142 keeps the stroke within 77-85 and the step under 1.4x
S_BEAK_UP, S_BEAK_LOW = 170, 190       # M: the upper beak is cut 170 below the x-height (Kyoto 350), the lower 190 above the baseline (Kyoto 190)
S_IN_DROP = 30         # D: each counter's last quarter is centred this far beyond the beak's cut, and is cut by it. Centred on the cut the arc thinned
# to 47-49 between peak and beak (audit r07); now it stays at 53-56 there
S_ARC_IN = 20          # D: the outer arc's own extreme lies this far inside the beak's outer edge, so the beak stands 49 clear of the arc (Kyoto 40-45)
# The corner between beak and arc is left plain. A rounding was tried at radius 20 and 40: the arc arrives 40-50 degrees off
# the beak's edge, so a tangent circle turns through 130-145 degrees and reads as a dimple, not as a bracket.

# --- r06: diagonals (v w x z k). Straight-sided; thick strokes DIAG, thin strokes HAIR (normal thickness; Kyoto's thin
# diagonals are 37-41). Where a slab meets a diagonal the corner is rounded by a circle arc (an exact piece of a circle),
# radius BR_X, reduced where needed so the arc never takes more than FILLET_REACH of the slab.
FILLET_REACH = 48      # C
APEX = 42              # M: flat at the foot of v (Kyoto ~40 at the same height)
# v: M (ink 605): thick stroke's outer edge at 54 on the x-height line, thin stroke's at 538, apex centred at 306; serifs 0-275 and 365-605
V = dict(ink=605, out_l=54, out_r=538, apex=306, serif_l=(0, 275), serif_r=(365, 605))
# w: M (ink 803): outer edges 61 and 739; thick strokes lean 185 over the height, thin 160.5 (Kyoto 201, 175, narrowed to fit
# the thicker thin strokes); C: the middle vertex is a plain flat top without Kyoto's serif
W = dict(ink=803, out_l=61, lean_k=185.0, lean_n=160.5, serif_l=(0, 275), serif_r=(584, 803))
# x: M (ink 555): both strokes through one centre (C; Kyoto offsets the thin one by 12); leans 0.764 and 0.827 per unit of height
X = dict(ink=555, centre=277, lean_k=0.764, lean_n=0.827, tl=(6, 250), tr=(322, 529), bl=(0, 217), br=(295, 555))
# z: M (ink 421): bars 6-410 above, 0-402 below; beaks 180 long (Kyoto ~180), HAIR wide (Kyoto 41); bars SLAB thick (C; Kyoto 37)
Z = dict(ink=421, top=(6, 410), bot=(0, 402), beak=180)
# k: M, from the stem's right edge: arm centre 66 out at height 260 leaning 1.125; leg centre 154 out leaning 0.81;
# serifs 151-419 above; 169-448 below (Kyoto 169-460, drawn in to hold the 672 cell)
K_ARM, K_LEG, K_TOP, K_BOT = (66, 1.125), (154, 0.81), (151, 419), (169, 448)

# --- r07: y (M: m10_afs.py, m9_hooks.py on Kyoto; ink 587). v's construction above the baseline: thick stroke leaning 0.443 per unit
# of height, thin stroke 0.353, outer edges at 67 and 514 on the x-height line; serifs 10-281 and 357-587. The thin stroke runs
# on below the baseline and turns into j's hook: lowest 88-147 from the ink's left edge (140 used: at 120 the neck cannot reach the ball smoothly), ball's left edge 2 from it.
Y = dict(ink=587, out_l=67, out_r=514, lean_k=0.443, lean_n=0.353, serif_l=(10, 281), serif_r=(357, 587), low=140, ball_l=2)
Y_PEAK_IN, Y_RY_IN, Y_DROP = 20, 190, 108       # D: inner peak 30 back from the outer one, inner curve 160 high: neck handles 0.51/0.64, curvature continuous, stroke 55..52..56; drop as j

# --- r07: g, two storeys (M: m10_afs.py, m9_hooks.py on Kyoto; ink 546; x from the ink's left edge) ---
# upper bowl: a ring 44..434 wide, 172..x-height+overshoot; sides 86 (ladder 90), thin top and bottom.
# lower loop: a ring 3..545 wide, descender-6..81; its top is the thick bar (Kyoto 78; ladder 80), its bottom thin, sides 80-83.
# link: the left half of a small ring joining the bowl's lower left to the bar's left end; left extreme 29, stroke 79 (ladder 80).
# D: the link's inner edge is a true half ellipse (60 above and below its extreme at 141; with 126 and 45/75 the curvature stepped 2.7x).
# ear: a hairline stalk (Kyoto 36; ours HAIR) rising from the bowl's upper right, 322-358, turning over at 659 into a ball centred 483, 557.
G = dict(ink=546, bowl=(44, 434, 172), loop=(3, 545, -206, 81), link_l=29, link_r=62, link_y=141, link_up_in=60, link_up_out=125,
         ear=(313, 660), ear_peak=63, ear_reach=176, ear_drop=103)
G_EAR_PEAK_IN, G_EAR_RY_IN = 40, 90    # C: the ear's inner curve (neck handles)

# --- r08: capitals (M: measure/m7_dims.py and m11_caps.py on Kyoto, scaled so the x-height is 520; x from each letter's ink left edge).
# Stems 84 (Kyoto 83-85), thin stems and thin diagonals HAIR (Kyoto 44-46), thick diagonals 84 normal (Kyoto 79-86), bowls 108 (B, R, S: 100;
# Kyoto 94-103), two-sided slabs 56 (Kyoto 55), arms, bars and one-sided head serifs HAIR (Kyoto 41-42), serifs 108 out from the stem.
# Beaks are upright and HAIR wide (Kyoto's lean outward about 5 degrees and are 44-51 wide): cut 238 below the cap line or 270 above the baseline.
CAP_SERIF = 108
CAP_BEAK_T, CAP_BEAK_B = 238, 270      # M: Kyoto top beaks end at 465-496, bottom beaks at 259-278
CAP_APEX = 56          # M: flat at the apex of A (57) and the foot of V (63) and M (59)
CAP_BAR = 0.51         # M: H bar centre / cap (Kyoto .509; E, F .507)
CAPS = dict(
    I=dict(ink=300), H=dict(ink=756), E=dict(ink=662, top=610, bot=636, mid=444, mid_y=371, mid_h=(200, 542)), F=dict(ink=650, top=627, foot=349, mid=457, mid_y=371, mid_h=(202, 541)),
    L=dict(ink=640, bot=640, beak=278), T=dict(ink=660, foot=126),
    Z=dict(ink=565, top=(0, 540), bot=(9, 565)),
    A=dict(ink=738, out_l=82, out_r=665, apex=369, feet=(266, 430), bar=(228, 282)),
    V=dict(ink=738, out_l=73, out_r=658, apex=373, serif_l=(0, 309), serif_r=(471, 738)),
    W=dict(ink=964, out_l=73, out_r=80, ratio=0.943, mid=0.62, serif_l=(0, 309), serif_r=267),
    X=dict(ink=728, centre=366, lean_k=0.732, lean_n=0.752, tl=(12, 317), tr=(435, 699), bl=(0, 276), br=(413, 728)),
    Y=dict(ink=711, out_l=44, out_r=654, lean_k=0.708, lean_n=0.669, stem=(314, 398), serif_l=(0, 313), serif_r=(438, 711)),
    K=dict(ink=748, arm=(91.5, 0.942), leg=(168.5, 0.726), top=(223, 531), bot=(208, 556)),
    N=dict(ink=727, lean=0.626, right=(565, 619), head=(0, 202), foot=261, top_r=(466, 727)),
    M=dict(ink=850, lean_k=0.464, lean_n=0.466, vertex=158, right=(658, 742), foot_l=261, foot_r=549, thin_top=653),
    U=dict(ink=734, right=(572, 626), out=(367, 250), inn=(382, 231), serif_l=303, serif_r=472),
    O=dict(ink=696), D=dict(ink=696, xc=335), B=dict(ink=654, xc=432, up=622, bar=375), P=dict(ink=640, xc=386, bar=295, foot=346), 
    R=dict(ink=727, xc=405, reach=615, bar=362, leg_x=336, lean=0.60, slab=(452, 727), foot=301),   # r09 C: straight leg like K's with a slab (r08: Kyoto's upright leg and tail, which read as odd)
    C=dict(ink=638, peak=352, up_r=622, low_r=638), G=dict(ink=702, peak=352, up_r=622, stem=(550, 634), bar=(359, 702, 356)),
    S=dict(ink=532, mid=367.5, peak_up=239, peak_low=281, up_l=2, up_r=500, up_mid=530, low_mid=200, in_up=545, in_low=185, beak_up=232, beak_low=272),
    J=dict(ink=521, stem=(329, 413), serif=(218, 521), peak=129, reach=329, drop=136, peak_in=105, ry_in=150),
    Q=dict(ink=722, lean=0.49, peak=120, reach=240, ball_r=722, bottom=-134, drop=109, back=45, ry_in=170),   # M: lowest point 600, ball's right edge 712, bottom -134; C: lean, inner peak
)

# --- r08: figures and punctuation (M: measure/m7_dims.py on Kyoto, in scratch/figs.txt; x from each glyph's ink left edge).
# Figures stand at cap height (Kyoto 728, round ones 738). Sides BOWL (Kyoto 0: 106, 3 5 6 9: 93-104, 8: 101 below), the upper bowls of
# 3 and 8 C_BOWL (Kyoto 93-99), thin arcs HAIR (Kyoto 40-45), the bars of 5 and 7 ARCH (Kyoto 66-70), the diagonals of 2 and 7 STEM.
# C: open arcs end in an upright level cut like the tails of t and a (Kyoto's end in a tapered bulb 66-71 wide); 9 is 6 turned half a circle
# (Kyoto's inks are both 521); 2 and 7 have straight diagonals (Kyoto's curve); every figure upright (Kyoto's 5 stem leans).
FIG_PEAK_IN = 25       # C: inner peak of a ball hook sits this far back from the outer (J: 24)
FIGS = {
    '0': dict(adv=W_O, ink=538), '1': dict(adv=W_CAP_I, ink=300, stem=(108, 192), flag=(110, HAIR)),     # r10 C: a leaning flag, so 1 is not l
    '2': dict(adv=W_MID, ink=466, R=190, right=412, lean=0.75, base=466, beak=CAP_BEAK_B - 70, hook=(40, 140, 130, 15)),      # r10: ball top (ball left, drop, inner height, inner peak back)
    '3': dict(adv=W_MID, ink=462, R=254, drop=136, ry_in=170, xc=250, bar=405, nib=250, up_r=416, up_R=184, hook=(50, 140, 130, 15)),
    '4': dict(adv=W_O, ink=537, stem=(320, 404), foot=(212, 512), bar=(234, 288), apex=345),
    '5': dict(adv=W_MID, ink=466, R=262, drop=136, ry_in=175, in_peak=184, out_peak=231, stem=(50, 104), crotch=380, out_top=472, bar_r=430),   # r10: the bowl springs from the stem as n's arch does (part 'root'); the peaks are placed where both quarters are equally curved
    '6': dict(adv=W_O, ink=520, low_peak=265, left_low=330, bowl_top=480, peak=300, ball_r=478, drop=140, ry_in=200),
    '7': dict(adv=W_MID, ink=478, foot=(176, 260), left=0, beak=CAP - CAP_BEAK_T + 70),
    '8': dict(adv=W_O, ink=526, waist=405, up=(44, 482)), '9': dict(adv=W_O, ink=520),
    '.': dict(adv=W_SPACE, ink=DOT), ':': dict(adv=W_SPACE, ink=DOT), ',': dict(adv=W_SPACE, ink=DOT), ';': dict(adv=W_SPACE, ink=DOT),
    '-': dict(adv=W_NARROW, ink=280, y=314), '!': dict(adv=W_SPACE, ink=DOT, low=HAIR, high=CAP_BOWL, **{'from': 220}),
}
DOT_OS = 12            # M: Kyoto's full stop hangs 11-14 below the baseline
COMMA = dict(bottom=-187, tip_x=20, tip=HAIR, in_y=50, wide=ARCH, tip_k=0.02)     # r09: tail ARCH wide at the dot, tip HAIR tall (r08: 54 and 40, which thinned to 27)    # M: Kyoto -187, tail 55 wide; C: blunt upright tip 40 tall
