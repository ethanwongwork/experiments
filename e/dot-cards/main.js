// Dot Cards: a library's menu, four classes of the Dewey Decimal Classification as a 2 × 2
// grid of cards in an interface, everything drawn in dots. Outlines and rules are rows of
// small dots; each icon is a 9 × 9 matrix of larger ones, scaled to fill its card.
//
// Composed as a 3:4 post (1080 × 1440, the profile grid's tile); ?format=reel sets the same
// interface in a 9:16 reel, inside the stage. Every choice is read from the URL, so each view
// in public/views/dot-cards/views.json is just its params.
import { shell, fontsReady } from '../../src/shell.js';
import { exportable } from '../../src/export.js';
import { STAGE } from '../../src/frame.js';

const { thumb, panel, font } = shell('dot-cards', { viewer: true });
const SANS = font(['PPNeueMontreal'], 'Host Grotesk');

// ── State, from the URL ──
const params = new URLSearchParams(location.search);
const FORMAT = params.get('format') === 'reel' ? 'reel' : 'post';
const FW = 1080, FH = FORMAT === 'reel' ? 1920 : 1440;
const DEFAULTS = { cards: 'square', corners: 'soft', ground: 'paper', chrome: 'full', open: 'none' };
const OPTIONS = {
  cards: { square: 1, wide: 4 / 5, tall: 5 / 4 }, // height over width
  corners: { sharp: 0, soft: 28, round: 64 },
  ground: {
    paper: { bg: '#F2F1EC', ink: '#141414' },
    white: { bg: '#FFFFFF', ink: '#141414' },
    black: { bg: '#141414', ink: '#F2F1EC' },
  },
  chrome: ['full', 'cards'],
  open: ['none', '500', '600', '700', '800'],
};
const state = { ...DEFAULTS };
for (const k of Object.keys(DEFAULTS)) {
  const v = params.get(k);
  if (v != null && (Array.isArray(OPTIONS[k]) ? OPTIONS[k].includes(v) : v in OPTIONS[k])) state[k] = v;
}
function remember() {
  const url = new URL(location.href);
  for (const k of Object.keys(DEFAULTS)) state[k] === DEFAULTS[k] ? url.searchParams.delete(k) : url.searchParams.set(k, state[k]);
  history.replaceState(null, '', url);
}

// ── Copy: the Dewey Decimal Classification (OCLC), four of its ten classes ──
const CLASSES = [
  { n: '500', name: 'Science', ink: '#D8BEFF', icon: 'science', divs: [['510', 'Mathematics'], ['520', 'Astronomy'], ['530', 'Physics'], ['540', 'Chemistry']] },
  { n: '600', name: 'Technology', ink: '#D6EC8F', icon: 'technology', divs: [['610', 'Medicine and health'], ['620', 'Engineering'], ['630', 'Agriculture'], ['640', 'Home and family management']] },
  { n: '700', name: 'Arts and recreation', ink: '#BCD6FF', icon: 'arts', divs: [['720', 'Architecture'], ['750', 'Painting'], ['770', 'Photography'], ['780', 'Music']] },
  { n: '800', name: 'Literature', ink: '#C9C0BA', icon: 'literature', divs: [['810', 'American literature in English'], ['820', 'English and Old English literatures'], ['830', 'German and related literatures'], ['840', 'French and related literatures']] },
];
const DARK = '#141414';

// ── Icons: 9 × 9 dot matrices ──
const ICONS = {
  science: ['...xxx...', '...x.x...', '...x.x...', '..x...x..', '.x.....x.', 'x.xxxxx.x', 'x.xxxxx.x', 'x.......x', '.xxxxxxx.'],
  technology: ['....x....', '.x.xxx.x.', '..xx.xx..', '.xx...xx.', 'xx..x..xx', '.xx...xx.', '..xx.xx..', '.x.xxx.x.', '....x....'],
  arts: ['...xxx...', '...x.xx..', '...x..xx.', '...x...x.', '...x.....', '.xxx.....', 'xxxx.....', 'xxxx.....', '.xx......'],
  literature: ['.........', 'xxx...xxx', 'x..x.x..x', 'x...x...x', 'x...x...x', 'x...x...x', 'x...x...x', 'xxx.x.xxx', '...xxx...'],
  search: ['.xxx...', 'x...x..', 'x...x..', 'x...x..', '.xxx...', '....x..', '.....x.'],
};

// ── The two dots ──
// Line dots (outlines, rules, pills) are small and close; icon dots are larger, a little over
// half their own pitch, which is set by the room the card leaves.
const LINE = { d: 5, pitch: 12 };
const ICON_FILL = 0.56;

function dot(g, x, y, d, fill) {
  g.fillStyle = fill;
  g.beginPath();
  g.arc(x, y, d / 2, 0, Math.PI * 2);
  g.fill();
}
/** A rounded rectangle's outline in line dots, spaced evenly round the whole perimeter. */
function dotRect(g, x, y, w, h, r, fill) {
  r = Math.min(r, w / 2, h / 2);
  const sw = w - 2 * r, sh = h - 2 * r, arc = (Math.PI / 2) * r;
  const corner = (cx, cy, a0, s) => (r ? [cx + Math.cos(a0 + s / r) * r, cy + Math.sin(a0 + s / r) * r] : [cx, cy]);
  const segs = [
    [sw, (s) => [x + r + s, y]], [arc, (s) => corner(x + w - r, y + r, -Math.PI / 2, s)],
    [sh, (s) => [x + w, y + r + s]], [arc, (s) => corner(x + w - r, y + h - r, 0, s)],
    [sw, (s) => [x + w - r - s, y + h]], [arc, (s) => corner(x + r, y + h - r, Math.PI / 2, s)],
    [sh, (s) => [x, y + h - r - s]], [arc, (s) => corner(x + r, y + r, Math.PI, s)],
  ];
  const L = segs.reduce((n, [l]) => n + l, 0), n = Math.round(L / LINE.pitch), step = L / n;
  for (let i = 0; i < n; i++) {
    let s = i * step;
    for (const [l, at] of segs) {
      if (s <= l + 1e-6) { dot(g, ...at(s), LINE.d, fill); break; }
      s -= l;
    }
  }
}
function dotRow(g, x1, x2, y, fill) {
  const n = Math.max(1, Math.round((x2 - x1) / LINE.pitch));
  for (let i = 0; i <= n; i++) dot(g, x1 + ((x2 - x1) * i) / n, y, LINE.d, fill);
}
/** A matrix icon centred on (cx, cy), `pitch` between dot centres. */
function icon(g, name, cx, cy, pitch, fill, d = pitch * ICON_FILL) {
  const rows = ICONS[name], n = rows.length, x0 = cx - ((n - 1) * pitch) / 2, y0 = cy - ((n - 1) * pitch) / 2;
  rows.forEach((row, j) => [...row].forEach((c, i) => c === 'x' && dot(g, x0 + i * pitch, y0 + j * pitch, d, fill)));
}

// ── Type ──
const text = (g, s, x, y, { size, w = 400, fill, align = 'left', alpha = 1, base = 'alphabetic' }) => {
  g.font = `${w} ${size}px ${SANS}`;
  g.fillStyle = fill;
  g.globalAlpha = alpha;
  g.textAlign = align;
  g.textBaseline = base;
  g.letterSpacing = size >= 40 ? `${-0.01 * size}px` : '0px';
  g.fillText(s, x, y);
  g.globalAlpha = 1;
};
function wrap(g, s, size, w, max) {
  g.font = `${w} ${size}px ${SANS}`;
  const out = [];
  let line = '';
  for (const word of s.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && g.measureText(next).width > max) out.push(line), (line = word);
    else line = next;
  }
  return line ? [...out, line] : out;
}
const width = (g, s, size, w = 400) => ((g.font = `${w} ${size}px ${SANS}`), g.measureText(s).width);

// ── The interface ──
const M = 72, GAP = 24, PAD = 28, BAR = 72, SPACE = 32, FOOT = 40;
const SIZE = { small: 30, name: 46, pill: 30 };

function card(g, c, x, y, w, h, r) {
  const open = state.open === c.n;
  g.fillStyle = c.ink;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
  dotRect(g, x, y, w, h, r, DARK);
  text(g, c.n, x + PAD, y + PAD + 24, { size: SIZE.small, fill: DARK, alpha: 0.6 });
  text(g, open ? '×' : '10 divisions', x + w - PAD, y + PAD + 24, { size: SIZE.small, fill: DARK, alpha: 0.6, align: 'right' });
  // the name sits on the bottom margin; what is left above it holds the icon or the divisions
  const lines = wrap(g, c.name, SIZE.name, 500, w - 2 * PAD);
  const lead = SIZE.name * 1.05, nameTop = y + h - PAD - (lines.length - 1) * lead - SIZE.name * 0.78;
  lines.forEach((l, k) => text(g, l, x + PAD, y + h - PAD - (lines.length - 1 - k) * lead, { size: SIZE.name, w: 500, fill: DARK }));
  const top = y + PAD + 24 + 24, bottom = nameTop - 24;
  if (open) {
    // the open card lists its divisions under rules of line dots
    const rowH = 52;
    const rows = Math.max(1, Math.min(c.divs.length, Math.floor((bottom - top) / rowH)));
    c.divs.slice(0, rows).forEach(([n, d], k) => {
      const ry = top + k * rowH;
      dotRow(g, x + PAD, x + w - PAD, ry, DARK);
      const room = w - 2 * PAD - 74;
      let label = d;
      while (width(g, label, SIZE.small) > room && label.includes(' ')) label = `${label.split(' ').slice(0, -1).join(' ')}…`.replace(/ …$/, '…');
      text(g, n, x + PAD, ry + rowH / 2 + 11, { size: SIZE.small, fill: DARK, alpha: 0.6 });
      text(g, label, x + PAD + 74, ry + rowH / 2 + 11, { size: SIZE.small, fill: DARK });
    });
    return;
  }
  const pitch = Math.min(28, (bottom - top) / 8.6, (w - 2 * PAD) / 8.6);
  icon(g, c.icon, x + w / 2, (top + bottom) / 2, pitch, DARK);
}

function pill(g, label, x, y, h, { ink, active, bg }) {
  const w = Math.ceil(width(g, label, SIZE.pill, 500) + 2 * PAD);
  if (active) {
    g.fillStyle = ink;
    g.beginPath();
    g.roundRect(x, y, w, h, h / 2);
    g.fill();
  }
  dotRect(g, x, y, w, h, h / 2, ink);
  text(g, label, x + w / 2, y + h / 2 + 1, { size: SIZE.pill, w: 500, fill: active ? bg : ink, align: 'center', base: 'middle' });
  return w;
}

/** The whole frame, in logical px (1080 wide), on a context already scaled to it. */
function render(g) {
  const { bg, ink } = OPTIONS.ground[state.ground];
  g.fillStyle = bg;
  g.fillRect(0, 0, FW, FH);
  const cw = (FW - 2 * M - GAP) / 2, ch = Math.round(cw * OPTIONS.cards[state.cards]), r = OPTIONS.corners[state.corners];
  const full = state.chrome === 'full';
  const gridH = 2 * ch + GAP, totalH = gridH + (full ? BAR + SPACE + SPACE + FOOT : 0);
  const cy = FORMAT === 'reel' ? STAGE.cy : FH / 2;
  let y = Math.round(cy - totalH / 2);
  if (full) {
    // the bar: where you are (classes) and the search across all thousand sections
    let x = M;
    ['Classes', 'Divisions', 'Sections'].forEach((l, i) => (x += pill(g, l, x, y, BAR, { ink, bg, active: i === 0 }) + 12));
    const sw = 300, sx = FW - M - sw;
    dotRect(g, sx, y, sw, BAR, BAR / 2, ink);
    icon(g, 'search', sx + PAD + 14, y + BAR / 2, 5.5, ink, 4);
    text(g, 'Search', sx + PAD + 46, y + BAR / 2 + 1, { size: SIZE.pill, fill: ink, alpha: 0.6, base: 'middle' });
    y += BAR + SPACE;
  }
  CLASSES.forEach((c, i) => card(g, c, M + (i % 2) * (cw + GAP), y + Math.floor(i / 2) * (ch + GAP), cw, ch, r));
  if (full) {
    const fy = y + gridH + SPACE + FOOT - 10;
    text(g, '4 of 10 classes', M, fy, { size: SIZE.small, fill: ink, alpha: 0.6 });
    text(g, 'Dewey Decimal Classification', FW - M, fy, { size: SIZE.small, fill: ink, alpha: 0.6, align: 'right' });
  }
}

// ── Page ──
if (FORMAT === 'reel') document.documentElement.dataset.format = 'reel';
const stage = document.getElementById('stage');
const canvas = document.createElement('canvas');
canvas.className = 'poster';
canvas.setAttribute('role', 'img');
canvas.setAttribute('aria-label', 'Four library cards in a 2 by 2 grid, Science, Technology, Arts and recreation, and Literature, each a different ink, drawn in dots');
stage.append(canvas);
const ctx = canvas.getContext('2d');
function draw() {
  const W = canvas.clientWidth;
  if (!W) return;
  const px = Math.round(W * Math.min(devicePixelRatio || 1, 2));
  if (canvas.width !== px) (canvas.width = px), (canvas.height = Math.round((px * FH) / FW));
  ctx.setTransform(px / FW, 0, 0, px / FW, 0, 0);
  render(ctx);
}
await fontsReady(`400 30px ${SANS}`, `500 46px ${SANS}`);
panel.ground(OPTIONS.ground[state.ground].bg);
draw();
new ResizeObserver(draw).observe(stage);

// A still: render(t, size) draws the frame `size` px wide, the same every time.
exportable({
  loop: 0,
  render(t, size) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = Math.round((size * FH) / FW);
    const g = c.getContext('2d');
    g.setTransform(size / FW, 0, 0, size / FW, 0, 0);
    render(g);
    return c;
  },
});
if (thumb) document.documentElement.dataset.rendered = String(Date.now());

panel.share({
  caption: () => [
    'A library’s classes as a menu of cards, drawn in dots',
    '',
    'Four classes of the Dewey Decimal Classification set as cards in an interface, each in its own ink. Every outline and rule is a row of small dots and every icon a nine-by-nine matrix of larger ones, scaled to fill its card. The set varies the shape of the cards, their corners, the ground, and one card opened to its divisions.',
    '',
    'Type: PP Neue Montreal by @pangrampangram',
    'Copy: Dewey Decimal Classification (OCLC)',
    'Made with: Canvas 2D',
  ].join('\n'),
});

panel.controls(
  [
    { key: 'cards', label: 'Cards', value: state.cards, options: [{ value: 'square', label: 'Square' }, { value: 'wide', label: '5:4' }, { value: 'tall', label: '4:5' }] },
    { key: 'corners', label: 'Corners', value: state.corners, options: ['sharp', 'soft', 'round'] },
    { key: 'ground', label: 'Ground', value: state.ground, options: Object.entries(OPTIONS.ground).map(([value, o]) => ({ value, swatch: [o.bg, o.ink] })) },
    { key: 'chrome', label: 'Interface', value: state.chrome, options: [{ value: 'full', label: 'Full' }, { value: 'cards', label: 'Cards only' }] },
    { key: 'open', label: 'Open', value: state.open, options: [{ value: 'none', label: 'None' }, ...CLASSES.map((c) => ({ value: c.n, label: c.n }))] },
    { key: 'format', label: 'Format', value: FORMAT, options: [{ value: 'post', label: 'Post 3:4' }, { value: 'reel', label: 'Reel 9:16' }] },
  ],
  (key, value) => {
    if (key === 'format') {
      const url = new URL(location.href);
      value === 'reel' ? url.searchParams.set('format', 'reel') : url.searchParams.delete('format');
      location.replace(url);
      return;
    }
    state[key] = value;
    if (key === 'ground') panel.ground(OPTIONS.ground[value].bg);
    remember();
    draw();
  },
);
