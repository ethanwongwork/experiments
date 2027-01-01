// The set: copy, styles and the 11 views, shared by the layout and motion pages.
const UPPER = ['ABCDEF', 'GHIJKL', 'MNOPQR', 'STUVWX', 'YZ0123', '456789'];
const LOWER = ['abcdef', 'ghijkl', 'mnopqr', 'stuvwx', 'yz.,;:'];
const SIGNS = ['!?&@#%', '*+-=/\\', '()[]{}', '<>"\'$_'];
// Euclid, Elements I, Definitions 15 and 16 (Heath, 1908)
const EUCLID = 'A circle is a plane figure contained by one line such that all the straight lines falling upon it from one point among those lying within the figure are equal to one another; and the point is called the centre of the circle.';
function wrap(text, cols) {
  const words = text.split(/\s+/).filter(Boolean), lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (t.length <= cols || !cur) cur = t; else { lines.push(cur); cur = w; } }
  if (cur) lines.push(cur); return lines.length ? lines : [' '];
}
// the line width that sets the copy largest in the frame
function bestWrap(text, px) {
  let best = null;
  for (let c = 6; c <= 28; c++) { const ls = wrap(text, c), d = layout(ls, fontDens(DEP, px, ls), { w: W, h: HH }).d; if (!best || d > best.d) best = { d, ls }; }
  return best.ls;
}
const STY = { ring: { bead: 'ring', big: 'ring', inter: 'ring', edge: 'ring' }, fill: { bead: 'fill', big: 'fill', inter: 'fill', edge: 'fill' },
  mix: { bead: 'ring', big: 'ring', inter: 'fill', edge: 'fill' } };
const PAT = { equal: {}, inter: { inter: true }, full: { inter: true, edge: true }, checker: { checker: true } };
const dep = (o) => ({ joins: true, pack: 'rule', font: 'dep', lat: 'sq', px: 1, style: STY.ring, rw: 0.03, black: true, ...PAT.full, ...o });
const FIGS = ['012', '345', '678', '9+='];
const VIEWS = [
  dep({ label: '1 · Capitals and figures', lines: UPPER,
    note: 'The hero: A–Z and 0–9 as rings on black, three circle sizes, each fixed by the one before.',
    decide: 'Hero? My pick: yes.' }),
  dep({ label: '2 · Lowercase', lines: LOWER,
    note: 'a–z and four marks by the same rules.',
    decide: 'In the set?' }),
  dep({ label: '3 · Figures, filled', lines: FIGS, style: STY.fill,
    note: 'Your figures on black: discs at large size, so the gap and edge circles read as a second and third size.',
    decide: 'Filled for this one slide, or rings throughout?' }),
  dep({ label: '4 · Figures, rings', lines: FIGS,
    note: 'One change from 3: rings.',
    decide: 'Compare with 3.' }),
  dep({ label: '5 · Capitals, small circles filled', lines: UPPER, style: STY.mix,
    note: 'One change from 1: the pixel circles stay rings, the gap and edge circles are filled dots, so the joins read as a second layer.',
    decide: 'Rings only (1), or rings with dots (5)?' }),
  dep({ label: '6 · Capitals, four circles per pixel', lines: UPPER, px: 2,
    note: 'One change from 1: each pixel is 2 × 2 circles, so the texture is finer and every stroke is two circles wide.',
    decide: 'A finer variation in the set, or one per pixel only?' }),
  dep({ label: '7 · Copy: Euclid, Definitions 15 and 16', lines: bestWrap(EUCLID, 1),
    note: 'Euclid, Elements I, Definitions 15 and 16 (Heath, 1908), in upper and lower case.',
    decide: 'Does the rhythm hold at reading size?' }),
  dep({ label: '8 · Circle, at size', lines: ['Ci', 'rc', 'le'], tight: true,
    note: 'One word large, so each rule can be seen: the inside corners of C and e, the diagonal of r.',
    decide: 'A word slide in the set?' }),
  dep({ label: '9 · Construction: R on its grid', lines: ['R'], ghost: true,
    note: 'One letter with its grid drawn: each grid point is a pixel centre.',
    decide: 'Construction slide in the set?' }),
  dep({ label: '10 · Signs and brackets', lines: SIGNS,
    note: 'The rest of ASCII by the same rules.',
    decide: 'In the set, or leave out?' }),
  dep({ label: '11 · Capitals on white', lines: UPPER, black: false,
    note: 'One change from 1: black on white.',
    decide: 'Black stays? My pick: yes.' }),
];
