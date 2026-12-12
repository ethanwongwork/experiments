// 8 System Inspector. A design tool's inspector drawn in 1-bit, early-Mac pixels: six panels (Frame,
// Position, Layout, Appearance, Typography, Fill), each alone on a dithered desktop, each doing one small
// thing at 24 frames a second: a corner redrawn as a staircase, a rotation clicked round, a resizing mode
// swapped, an opacity scrubbed, a style picked from the menu, a fill stepped from black to white.
//
// The panels are real HTML and CSS (panels.html, inspector.css: the draft from 2026-11-19), kept live in
// a hidden copy of the page. Each frame of a panel's loop is set on that copy, drawn through an SVG
// foreignObject at 1 px per CSS pixel (its type snapped to that grid), cut to pure black and white, and
// kept; the piece shows those frames at 4 px per CSS pixel, so every pixel of the panel is a 4 x 4 block
// in a 1080 px post.
import { shell } from '../../src/shell.js';
import { exportable } from '../../src/export.js';
import { W as FW, H as REEL_H, POST, STAGE, formatOf } from '../../src/frame.js';
import CSS from './inspector.css?raw';
import PANELS from './panels.html?raw';

const { thumb, panel, reduced } = shell('system-inspector', { viewer: true });

const FORMAT = formatOf();
const FH = FORMAT === 'post' ? POST.h : REEL_H;
const PX = 4; // device pixels per CSS pixel of the panel in a 1080 px frame
// The raster: 1 px per CSS pixel, cut to 1-bit there, then scaled up in whole blocks. Every pixel of
// the panel, type included, is one 4 x 4 block at 1080 (owner, 2026-12-10: at 2 px per CSS pixel the
// 8–9 px type fell between pixels and came out in half pixels, a false grid).
const R = 1;
const CW = FW / PX, CH = FH / PX; // the frame in CSS pixels: 270 x 360 (post) or 270 x 480 (reel)
// A panel sits in the middle of a post; in a reel, on the middle of STAGE (clear of the app's bars).
const CY = FORMAT === 'post' ? CH / 2 : Math.round(STAGE.cy / PX);
// 24 frames a second (owner, 2026-12-10: the 8 fps stop motion read as choppy). The clicks keep their
// eighth-of-a-second beats, each held three frames, while the cursor glides between its targets and
// the scrubbed values (radius, opacity) run through every whole step.
const FPS = 24, SUB = 3;

const PANELS_ORDER = ['frame', 'position', 'layout', 'appearance', 'typography', 'fill'];
const NAMES = { frame: 'Frame', position: 'Position', layout: 'Layout', appearance: 'Appearance', typography: 'Typography', fill: 'Fill', all: 'All six' };
const GROUNDS = {
  dither: 'repeating-conic-gradient(#000 0 25%, #fff 0 50%) 0 0 / 2px 2px',
  white: '#ffffff',
};

// ── State, from the URL ──
const DEFAULTS = { panel: 'frame', motion: 'on', ground: 'dither' };
const CHOICES = { panel: [...PANELS_ORDER, 'all'], motion: ['on', 'off'], ground: Object.keys(GROUNDS) };
const query = new URLSearchParams(location.search);
const state = { ...DEFAULTS };
for (const [k, list] of Object.entries(CHOICES)) if (list.includes(query.get(k))) state[k] = query.get(k);
function remember() {
  const url = new URL(location.href);
  for (const k of Object.keys(DEFAULTS)) state[k] === DEFAULTS[k] ? url.searchParams.delete(k) : url.searchParams.set(k, state[k]);
  history.replaceState(null, '', url);
}

// ── The font: Pixelify Sans (OFL), embedded so the SVG frames can use it ──
async function pixelify() {
  try {
    const css = await (await fetch('https://fonts.googleapis.com/css2?family=Pixelify+Sans:wght@400..700&display=block')).text();
    const faces = [];
    for (const block of css.split('@font-face').slice(1)) {
      if (!/U\+0000-00FF/.test(block)) continue; // latin only
      const url = block.match(/url\((.*?)\)/)[1];
      const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer());
      let s = '';
      for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      faces.push('@font-face' + block.trim().replace(url, `data:font/woff2;base64,${btoa(s)}`));
    }
    return faces.join('\n');
  } catch (e) {
    console.warn('Pixelify Sans could not be fetched; the panels fall back to a monospace face.', e);
    return '';
  }
}

// ── The live copy, hidden: laid out so sizes and positions can be read ──
const host = Object.assign(document.createElement('div'), { style: 'position:fixed;left:-10000px;top:0;' });
document.body.append(host);
const root = host.attachShadow({ mode: 'open' });
const EXTRA = `
.insp .win{width:198px}
.pop-btn .st-b{font-weight:700} .pop-btn .st-i{font-style:italic} .pop-btn .st-u{text-decoration:underline}
.pop-btn .st-o{color:#fff; text-shadow:1px 0 #000, -1px 0 #000, 0 1px #000, 0 -1px #000}
.pop-btn .st-s{color:#fff; text-shadow:1px 0 #000, -1px 0 #000, 0 1px #000, 0 -1px #000, 2px 2px #000}
/* Pixelify Sans draws on a grid of 13 pixels to 1.2 em: at 10.833 px each of its pixels is one CSS
   pixel and its line is 13 px. One size, one weight. Its advances and side bearings are not whole
   pixels, so each frame's letters are snapped onto the grid one by one (see snapped()). */
.insp, .insp *{font-size:10.8333px !important; font-weight:400 !important}
.insp .dl{height:13px; line-height:13px}
.insp .st-b{text-shadow:1px 0 currentColor}`;
const STYLE = CSS + EXTRA;
root.innerHTML = `<style>${STYLE}</style><div class="insp">${PANELS}</div>`;
const $ = (s, r = root) => r.querySelector(s);
const $$ = (s, r = root) => [...r.querySelectorAll(s)];
const DEFS = $('svg').outerHTML;
const secs = Object.fromEntries($$('section.win').map((s, i) => [PANELS_ORDER[i], s]));

// Number fields show their value with its unit, as the draft's fields do.
const show = (input, v) => { input.value = v + (input.dataset.suffix || ''); };
$$('input.num').forEach((i) => show(i, parseInt(i.value, 10) || 0));

// ── Frame: the diagram (from the draft): margins, padding, gaps, radius staircase, size ──
const F = { mt: 20, mb: 20, ml: 20, mr: 20, pt: null, pb: null, pl: null, pr: null, gr: null, gc: 8, tl: 28, tr: 28, br: 28, bl: 28, w: 360, h: 48 };
const alias = { gr2: 'gr', gc2: 'gc' };
const DW = 184, DH = 120, FWD = 124, FHD = 72, X0 = (DW - FWD) / 2, Y0 = (DH - FHD) / 2, DCX = DW / 2, DCY = DH / 2;
const dia = $('#dia'), fr = $('#fr'), kid = $('#kid'), ants = $('#ants');
const labs = $$('.dl[data-f]', dia);
const at = (el, x, y) => { el.style.left = Math.round(x) + 'px'; el.style.top = Math.round(y) + 'px'; };
const box = (el, x, y, w, h) => Object.assign(el.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
box($('#ln-t'), DCX, 0, 1, Y0); box($('#ln-b'), DCX, Y0 + FHD, 1, DH - Y0 - FHD);
box($('#ln-l'), 0, DCY, X0, 1); box($('#ln-r'), X0 + FWD, DCY, DW - X0 - FWD, 1);
box(fr, X0, Y0, FWD, FHD); fr.setAttribute('width', FWD); fr.setAttribute('height', FHD); fr.setAttribute('viewBox', `0 0 ${FWD} ${FHD}`);
const roundRect = ({ tl, tr, br, bl }) =>
  `M${tl} 0H${FWD - tr}A${tr} ${tr} 0 0 1 ${FWD} ${tr}V${FHD - br}A${br} ${br} 0 0 1 ${FWD - br} ${FHD}H${bl}A${bl} ${bl} 0 0 1 0 ${FHD - bl}V${tl}A${tl} ${tl} 0 0 1 ${tl} 0Z`;
const rcv = Object.assign(document.createElement('canvas'), { width: FWD, height: FHD });
const rcx = rcv.getContext('2d', { willReadFrequently: true });
function staircase(r) {
  rcx.clearRect(0, 0, FWD, FHD);
  rcx.fill(new Path2D(roundRect(r)));
  const a = rcx.getImageData(0, 0, FWD, FHD).data;
  const inS = (x, y) => x >= 0 && y >= 0 && x < FWD && y < FHD && a[(y * FWD + x) * 4 + 3] >= 128;
  const cs = [[r.tl, r.tl, r.tl], [FWD - r.tr, r.tr, r.tr], [FWD - r.br, FHD - r.br, r.br], [r.bl, FHD - r.bl, r.bl]].filter((c) => c[2] >= 3);
  const inC = (x, y) => cs.some(([ox, oy, q]) => (x + 0.5 - ox) ** 2 + (y + 0.5 - oy) ** 2 <= q * q);
  const runs = { sf: [], se: [], cf: [], ce: [] };
  for (let y = 0; y < FHD; y++) {
    let cur = null, x0 = 0;
    for (let x = 0; x <= FWD; x++) {
      let k = null;
      if (x < FWD && inS(x, y)) {
        if (!inS(x - 1, y) || !inS(x + 1, y) || !inS(x, y - 1) || !inS(x, y + 1)) k = 'se';
        else if (inC(x, y)) k = !inC(x - 1, y) || !inC(x + 1, y) || !inC(x, y - 1) || !inC(x, y + 1) ? ((x + y) % 2 ? 'cf' : 'ce') : 'cf';
        else k = 'sf';
      }
      if (k !== cur) { if (cur) runs[cur].push(`<rect x="${x0}" y="${y}" width="${x - x0}" height="1"/>`); cur = k; x0 = x; }
    }
  }
  return Object.entries(runs).map(([k, v]) => `<g class="p-${k}">${v.join('')}</g>`).join('');
}
const padPx = (v) => Math.max(10, Math.min(20, 10 + (v ?? 0) * 0.35));
const rowPx = (v) => Math.max(10, Math.min(16, 10 + (v ?? 0) * 0.3));
const colPx = (v) => Math.max(9, Math.min(22, 9 + (v ?? 0) * 0.5));
const radPx = (v) => Math.min(FHD / 2, Math.round((v ?? 0) * 0.55));
function diagram() {
  const r = { tl: radPx(F.tl), tr: radPx(F.tr), br: radPx(F.br), bl: radPx(F.bl) };
  fr.firstElementChild.innerHTML = staircase(r);
  const P = { t: padPx(F.pt), b: padPx(F.pb), l: padPx(F.pl), r: padPx(F.pr) };
  const kx = X0 + P.l, ky = Y0 + P.t, kw = FWD - P.l - P.r, kh = FHD - P.t - P.b;
  box(kid, kx, ky, kw, kh);
  const gy = rowPx(F.gr), gx = colPx(F.gc);
  ants.style.inset = `${gy - 1}px ${gx - 1}px`;
  const pos = {
    mt: [DCX, Y0 / 2], mb: [DCX, DH - Y0 / 2], ml: [X0 / 2, DCY], mr: [DW - X0 / 2, DCY],
    pt: [DCX, Y0 + P.t / 2], pb: [DCX, Y0 + FHD - P.b / 2], pl: [X0 + P.l / 2, DCY], pr: [X0 + FWD - P.r / 2, DCY],
    gr: [DCX, ky + gy / 2], gr2: [DCX, ky + kh - gy / 2], gc: [kx + gx / 2, DCY], gc2: [kx + kw - gx / 2, DCY],
    tl: [X0 + Math.max(r.tl, 8), Y0 + Math.max(r.tl, 7)], tr: [X0 + FWD - Math.max(r.tr, 8), Y0 + Math.max(r.tr, 7)],
    br: [X0 + FWD - Math.max(r.br, 8), Y0 + FHD - Math.max(r.br, 7)], bl: [X0 + Math.max(r.bl, 8), Y0 + FHD - Math.max(r.bl, 7)],
  };
  for (const l of labs) {
    const k = l.dataset.f, key = alias[k] || k;
    l.value = F[key] === null ? '' : String(F[key]);
    l.style.width = Math.max(1, (l.value || l.placeholder).length) * 6 + 4 + 'px';
    if (pos[k]) at(l, ...pos[k]);
  }
  at($('#szl'), kx + kw / 2, ky + kh / 2);
}

// ── Fill: a colour's 1-bit swatch, an ordered dither of its luminance (from the draft) ──
const B4 = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
function swatch(hex) {
  const n = parseInt(hex, 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const L = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  let rects = '';
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if ((B4[y][x] + 0.5) / 16 >= L) rects += `<rect x='${x}' y='${y}' width='1' height='1'/>`;
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='4' height='4' shape-rendering='crispEdges'><rect width='4' height='4' fill='#fff'/>${rects}</svg>`)}")`;
}

// Three fills, as a layer with stacked fills would show them; the first is the one being changed.
{
  const fills = $('#fills'), first = $('.fillrow', fills);
  for (const [hex, op] of [['808080', 50], ['FFFFFF', 100]]) {
    const row = first.cloneNode(true);
    $('.hex', row).value = hex;
    show($('.num', row), op);
    $('.sw', row).style.backgroundImage = swatch(hex);
    fills.append(row);
  }
}

// ── Cursors, 1-bit: X black, o white ──
const BITMAPS = {
  arrow: ['o', 'oo', 'oXo', 'oXXo', 'oXXXo', 'oXXXXo', 'oXXXXXo', 'oXXXXXXo', 'oXXXXXXXo', 'oXXXXXXXXo', 'oXXXXXooooo', 'oXXoXXo', 'oXo.oXXo', 'oo..oXXo', 'o....oXXo', '.....oXXo', '......oo'],
  scrub: ['...o.......o', '..oXo.....oXo', '.oXXooooooXXo', 'oXXXXXXXXXXXXo', '.oXXooooooXXo', '..oXo.....oXo', '...o.......o'],
};
const HOT = { arrow: [0, 0], scrub: [7, 3] };
const cursor = (kind, x, y) => ({ kind, x, y });
function cursorSvg({ kind, x, y }) {
  const rows = BITMAPS[kind], [hx, hy] = HOT[kind];
  let rects = '';
  rows.forEach((row, j) => [...row].forEach((c, i) => {
    if (c !== '.') rects += `<rect x="${i}" y="${j}" width="1" height="1" fill="${c === 'X' ? '#000' : '#fff'}"/>`;
  }));
  const w = Math.max(...rows.map((r) => r.length));
  return `<svg class="cursor" xmlns="http://www.w3.org/2000/svg" width="${w}" height="${rows.length}" style="left:${Math.round(x - hx)}px;top:${Math.round(y - hy)}px">${rects}</svg>`;
}
/** Where an element's centre is in its section, in CSS pixels. */
const centre = (el, sec, dx = 0, dy = 0) => {
  const a = el.getBoundingClientRect(), s = sec.getBoundingClientRect();
  return [a.left - s.left + a.width / 2 + dx, a.top - s.top + a.height / 2 + dy];
};
const clearMarks = (sec) => $$('.hot, .press, .hi', sec).forEach((e) => e.classList.remove('hot', 'press', 'hi'));

// ── Each panel's loop: a list of frames; each frame sets the panel from scratch and may add a cursor ──
// Every frame is a beat of 1/8 s (held SUB frames at 24 fps, the cursor gliding), or with `fine` a
// frame of its own at 24 fps. `still` is the frame a motionless view shows.
const LOOPS = {
  frame: {
    still: 0,
    fine: true, // already at 24 fps
    frames: (() => {
      // 4 s: the radius eases from 28 to 0 over 1.5 s, holds half a second, eases back over a
      // second and holds a second; the staircase redraws at every whole pixel of radius.
      const ease = (u) => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2);
      const list = Array.from({ length: 96 }, (_, i) => {
        const t = i / FPS;
        if (t < 1.5) return 28 * (1 - ease(t / 1.5));
        if (t < 2) return 0;
        if (t < 3) return 28 * ease(t - 2);
        return 28;
      });
      return list.map((r, i) => () => {
        clearMarks(secs.frame);
        F.tl = F.tr = F.br = F.bl = Math.round(r);
        diagram();
        // The radius being typed shows as selected, while it changes.
        if ((i >= 3 && i < 36) || (i >= 48 && i < 75)) $('.dl[data-f="tl"]').classList.add('hot');
        ants.classList.toggle('ants1', Math.floor(i / 6) % 2 === 1);
      });
    })(),
  },
  position: {
    still: 9,
    frames: (() => {
      const turns = [90, 180, -90, 0];
      const out = [];
      turns.forEach((deg, i) => {
        for (let j = 0; j < 8; j++) out.push(() => {
          clearMarks(secs.position);
          const btn = $('#rot90');
          // pressed on the click's first frame; the value changes as it is let go
          if (j === 0) btn.classList.add('press');
          show($('#rot'), j === 0 ? turns[(i + 3) % 4] : deg);
          if (j === 1) $('#rot').closest('.field').classList.add('hot');
          const [x, y] = centre(btn, secs.position, 1, 1);
          return cursor('arrow', x, y);
        });
      });
      return out;
    })(),
  },
  layout: {
    still: 12,
    frames: (() => {
      const modes = ['w', 'h', 'f'];
      const out = [];
      modes.forEach((m, i) => {
        for (let j = 0; j < 8; j++) out.push(() => {
          clearMarks(secs.layout);
          const now = j === 0 ? modes[(i + 2) % 3] : m;
          $$('#resize button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.rs === now)));
          for (const [input, field, off] of [[$('#dw'), $('#fw'), now === 'w'], [$('#dh'), $('#fh'), now === 'h']]) {
            input.disabled = off;
            field.classList.toggle('off', off);
          }
          const target = $(`#resize [data-rs="${m}"]`);
          if (j === 0) target.classList.add('press');
          const [x, y] = centre(target, secs.layout, 1, 1);
          return cursor('arrow', x, y);
        });
      });
      return out;
    })(),
  },
  appearance: {
    still: 48,
    fine: true,
    frames: (() => {
      // 4 s: holds at 100%, scrubbed down to 0 over 1.25 s, holds, scrubbed back up.
      const ease = (u) => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);
      const vals = Array.from({ length: 96 }, (_, i) => {
        const t = i / FPS;
        if (t < 0.75) return 100;
        if (t < 2) return 100 * (1 - ease((t - 0.75) / 1.25));
        if (t < 2.75) return 0;
        return 100 * ease((t - 2.75) / 1.25);
      }).map(Math.round);
      return vals.map((v, k) => () => {
        clearMarks(secs.appearance);
        show($('#op'), v);
        const scrubbing = (k >= 15 && k < 48) || k >= 63;
        if (scrubbing) $('#op').closest('.field').classList.add('hot');
        // the scrub cursor drags left as the value falls, right as it rises
        const [x, y] = centre($('#op').closest('.field').querySelector('.ico'), secs.appearance, (v - 100) * 0.12, 0);
        return cursor('scrub', x, y);
      });
    })(),
  },
  typography: {
    still: 2,
    frames: (() => {
      const styles = ['Regular', 'Bold', 'Italic', 'Underline', 'Outline', 'Shadow'];
      const cls = [null, 'st-b', 'st-i', 'st-u', 'st-o', 'st-s'];
      const out = [];
      let cur = 0;
      // pick each style in turn, then back to Regular: open, run down (or up) the menu, hold, let go
      for (const next of [1, 2, 3, 4, 5, 0]) {
        const from = cur, path = [];
        const step = next > from ? 1 : -1;
        for (let i = from; i !== next; i += step) path.push(i);
        path.push(next);
        const seq = [{ open: true, hi: from, press: true }, ...path.slice(1).map((i) => ({ open: true, hi: i })), { open: true, hi: next }, { open: true, hi: next }, ...Array(4).fill({ open: false, sel: next })];
        for (const f of seq) {
          const selected = f.open ? from : f.sel;
          out.push(() => {
            clearMarks(secs.typography);
            const pop = $$('.pop', secs.typography)[1];
            const btn = $('.pop-btn', pop), menu = $('.menu', pop), items = $$('.menu button', pop);
            menu.hidden = !f.open;
            btn.setAttribute('aria-expanded', String(f.open));
            if (f.press) btn.classList.add('press');
            items.forEach((it, i) => it.setAttribute('aria-checked', String(i === selected)));
            const v = $('.v', btn);
            v.innerHTML = cls[selected] ? `<span class="${cls[selected]}">${styles[selected]}</span>` : styles[selected];
            let at;
            if (f.open) { items[f.hi].classList.add('hi'); at = centre(items[f.hi], secs.typography, 6, 2); }
            else at = centre(btn, secs.typography, 6, 2);
            return cursor('arrow', ...at);
          });
        }
        cur = next;
      }
      return out;
    })(),
  },
  fill: {
    still: 0,
    frames: (() => {
      const ramp = ['1F1F1F', '404040', '606060', '808080', 'A0A0A0', 'C0C0C0', 'E0E0E0', 'FFFFFF'];
      const list = [...ramp, ...ramp.slice(1, -1).reverse()].flatMap((h) => [h, h]);
      return [...list, '1F1F1F', '1F1F1F', '1F1F1F', '1F1F1F'].map((hex, k) => () => {
        clearMarks(secs.fill);
        const hx = $('.hex', secs.fill);
        hx.value = hex;
        $('.sw', secs.fill).style.backgroundImage = swatch(hex);
        // the field is in use while the value steps; the last four frames rest
        if (k < list.length) hx.closest('.field').classList.add('hot');
      });
    })(),
  },
};

// ── Snapping the type to the pixel grid ──
// A copy of the panel is set beside the live one with every input turned into a plain box of the same
// size and every character into its own box a whole number of pixels wide (its advance, rounded).
// Each character is then nudged by the fraction of a pixel it sits off the grid, its left edge and
// its baseline both, so every letter is drawn exactly on the panel's pixels.
const SIZE = 1000 / (1200 / 13), ASC = 0.92 * SIZE, LINE = 13; // Pixelify Sans: size, ascent, line
const meas = document.createElement('canvas').getContext('2d');
const GLYPH = new Map();
// A character's advance (rounded to whole pixels) and where its ink starts: left of the pen and above
// the baseline.
const glyph = (ch) => {
  if (!GLYPH.has(ch)) {
    meas.font = `400 ${SIZE}px "Pixelify Sans"`;
    const m = meas.measureText(ch);
    GLYPH.set(ch, { w: Math.max(1, Math.round(m.width)), l: -m.actualBoundingBoxLeft, a: m.actualBoundingBoxAscent });
  }
  return GLYPH.get(ch);
};
const scratch = Object.assign(document.createElement('div'), { className: 'insp', style: 'position:absolute;left:0;top:0' });
root.append(scratch);
const KEEP = ['color', 'backgroundColor', 'backgroundImage', 'backgroundSize', 'backgroundPosition', 'backgroundRepeat', 'webkitBackgroundClip', 'backgroundClip', 'textAlign', 'paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom', 'borderTop', 'borderRight', 'borderBottom', 'borderLeft', 'boxShadow', 'outline', 'position', 'left', 'top', 'right', 'bottom', 'zIndex', 'textShadow', 'fontStyle', 'textDecoration', 'alignSelf', 'margin'];
function snapped(sec) {
  const clone = sec.cloneNode(true);
  const live = $$('input', sec), copy = [...clone.querySelectorAll('input')];
  live.forEach((el, i) => {
    const cs = getComputedStyle(el), r = el.getBoundingClientRect();
    const box = document.createElement('span');
    box.className = el.className;
    box.textContent = el.value || el.placeholder || '';
    for (const k of KEEP) box.style[k] = cs[k];
    const bt = parseFloat(cs.borderTopWidth) || 0, bb = parseFloat(cs.borderBottomWidth) || 0, pt = parseFloat(cs.paddingTop) || 0, pb = parseFloat(cs.paddingBottom) || 0;
    // A centred box (translate -50%) is set back by whole pixels.
    const tr = cs.translate && cs.translate !== 'none' && cs.translate.includes('%') ? `${-Math.round(r.width / 2)}px ${-Math.round(r.height / 2)}px` : cs.translate;
    Object.assign(box.style, {
      display: 'inline-block', boxSizing: 'border-box', width: r.width + 'px', height: r.height + 'px', flex: 'none',
      lineHeight: r.height - bt - bb - pt - pb + 'px', whiteSpace: 'pre', overflow: 'hidden', translate: tr ?? 'none',
    });
    copy[i].replaceWith(box);
  });
  // Every character its own box, a whole number of pixels wide.
  const walker = document.createTreeWalker(clone, NodeFilter.SHOW_TEXT);
  const texts = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) if (n.data.trim() && !n.parentElement.closest('svg, style')) texts.push(n);
  for (const n of texts) {
    const under = n.parentElement.closest('.st-u');
    const run = Object.assign(document.createElement('span'), { style: 'white-space:pre' }); // one flex item
    // × is the one glyph drawn off the font's pixel grid: an x stands in, as on the old systems.
    for (const ch of n.data.replace(/\s+/g, ' ').replace(/×/g, 'x')) {
      const c = document.createElement('span');
      c.className = 'ch';
      c.textContent = ch;
      c.style.cssText = `display:inline-block;width:${glyph(ch).w}px;height:${LINE}px;line-height:${LINE}px;white-space:pre;vertical-align:baseline${under ? ';text-decoration:underline' : ''}`;
      run.append(c);
    }
    n.replaceWith(run);
  }
  scratch.style.width = sec.offsetWidth + 'px';
  scratch.replaceChildren(clone);
  const o = clone.getBoundingClientRect();
  for (const c of clone.querySelectorAll('.ch')) {
    const r = c.getBoundingClientRect(), g = glyph(c.textContent);
    const x = r.left - o.left + g.l, y = r.top - o.top + ASC - g.a; // the ink's top left
    c.style.position = 'relative';
    c.style.left = Math.round(x) - x + 'px';
    c.style.top = Math.round(y) - y + 'px';
  }
  scratch.replaceChildren();
  return clone;
}

// ── Drawing a frame: the panel's live copy, serialised into an SVG foreignObject, cut to 1-bit ──
let FONT = '';
const xml = new XMLSerializer();
async function rasterOf(name, extra) {
  const sec = secs[name];
  const w = sec.offsetWidth, h = sec.offsetHeight;
  const clone = snapped(sec);
  const x = Math.round((CW - w) / 2), y = Math.round(CY - h / 2);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${CW * R}" height="${CH * R}" viewBox="0 0 ${CW} ${CH}"><foreignObject x="0" y="0" width="${CW}" height="${CH}"><div xmlns="http://www.w3.org/1999/xhtml" class="insp" style="position:relative;width:${CW}px;height:${CH}px;overflow:hidden;background:${GROUNDS[state.ground]}"><style><![CDATA[${FONT}\n${STYLE}]]></style>${DEFS}<div style="position:absolute;left:${x}px;top:${y}px">${xml.serializeToString(clone)}</div>${extra ? `<div style="position:absolute;z-index:10;left:${x}px;top:${y}px;width:0;height:0">${extra}</div>` : ''}</div></foreignObject></svg>`;
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await img.decode();
  const c = Object.assign(document.createElement('canvas'), { width: CW * R, height: CH * R });
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  // Pure black and white: every pixel is ink or paper.
  const d = g.getImageData(0, 0, c.width, c.height);
  const a = d.data;
  for (let i = 0; i < a.length; i += 4) {
    const v = 0.299 * a[i] + 0.587 * a[i + 1] + 0.114 * a[i + 2] < 128 ? 0 : 255;
    a[i] = a[i + 1] = a[i + 2] = v;
    a[i + 3] = 255;
  }
  g.putImageData(d, 0, 0);
  return { canvas: c, key: svg };
}

// The frames of the current view: one panel, or all six one after another.
let FRAMES = [];
async function build() {
  const names = state.panel === 'all' ? PANELS_ORDER : [state.panel];
  const out = [], seen = new Map();
  const keep = async (name, extra) => {
    const r = await rasterOf(name, extra);
    if (!seen.has(r.key)) seen.set(r.key, r.canvas);
    out.push(seen.get(r.key));
  };
  for (const name of names) {
    const L = LOOPS[name];
    if (state.motion === 'off') {
      const c = L.frames[L.still]();
      await keep(name, c ? cursorSvg(c) : '');
      continue;
    }
    if (L.fine) {
      for (const set of L.frames) { const c = set(); await keep(name, c ? cursorSvg(c) : ''); }
      continue;
    }
    // Each beat held SUB frames; where the cursor moves to the next beat's target it glides there
    // over this beat's frames (eased in and out), arriving as the next beat begins.
    const curs = L.frames.map((set) => set());
    const ease = (u) => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);
    for (let k = 0; k < L.frames.length; k++) {
      L.frames[k]();
      const a = curs[k], b = curs[(k + 1) % curs.length];
      for (let j = 0; j < SUB; j++) {
        let c = a;
        if (a && b && a.kind === b.kind && (a.x !== b.x || a.y !== b.y)) {
          const e = ease((j + 1) / SUB);
          c = { kind: a.kind, x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e };
        }
        await keep(name, c ? cursorSvg(c) : '');
      }
    }
  }
  FRAMES = out;
}

// ── Page ──
const stage = document.getElementById('stage');
const canvas = document.createElement('canvas');
canvas.className = 'poster';
if (FORMAT === 'post') document.documentElement.dataset.format = 'post';
canvas.setAttribute('role', 'img');
canvas.setAttribute('aria-label', 'A design tool’s inspector panel drawn in 1-bit pixels on a dithered desktop');
stage.append(canvas);
const ctx = canvas.getContext('2d');

/** The frame at `t` seconds, `size` px wide, from the kept frames, scaled in whole pixels where it can. */
// At a whole multiple of the raster (1080 is 4 x, 2160 is 8 x) each pixel is an exact block; at any
// other width (the gallery's 720 px cards, the live view) the frame is blown up to the next whole
// multiple and then scaled down smoothly, so the blocks stay even instead of 2 and 3 px at random.
const big = document.createElement('canvas');
function frameAt(t, size, c) {
  const k = FRAMES.length ? Math.floor(t * FPS + 1e-6) % FRAMES.length : 0;
  c.width = size;
  c.height = Math.round((size * FH) / FW);
  const g = c.getContext('2d');
  const f = FRAMES[k];
  if (!f) return c;
  const n = size / f.width;
  if (Math.abs(n - Math.round(n)) < 1e-6) {
    g.imageSmoothingEnabled = false;
    g.drawImage(f, 0, 0, c.width, c.height);
    return c;
  }
  const m = Math.ceil(n);
  big.width = f.width * m;
  big.height = f.height * m;
  const b = big.getContext('2d');
  b.imageSmoothingEnabled = false;
  b.drawImage(f, 0, 0, big.width, big.height);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(big, 0, 0, c.width, c.height);
  return c;
}
const loopSeconds = () => (state.motion === 'off' ? 0 : FRAMES.length / FPS);

let playing = !reduced && !thumb, clock = 0, last = performance.now();
function draw() {
  const w = canvas.clientWidth;
  if (!w) return;
  const px = Math.round(w * Math.min(devicePixelRatio || 1, 2));
  frameAt(clock, px, canvas);
}
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const L = loopSeconds();
  if (playing && L) clock = (clock + dt) % L;
  draw();
}

document.head.insertAdjacentHTML('beforeend', `<style id="pixelify"></style>`);
FONT = await pixelify();
document.getElementById('pixelify').textContent = FONT;
await document.fonts.load('9px "Pixelify Sans"').catch(() => {});
await build();
draw();

exportable({
  get loop() { return loopSeconds(); },
  fps: FPS,
  render: (t, size) => frameAt(t, size, document.createElement('canvas')),
});
if (thumb) document.documentElement.dataset.rendered = String(Date.now());
else requestAnimationFrame(loop);
new ResizeObserver(draw).observe(stage);

addEventListener('keydown', (e) => {
  if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
  if (e.key === ' ') { e.preventDefault(); playing = !playing; controls.set?.('play', playing ? 'play' : 'pause'); }
});

panel.ground('#ffffff');
panel.share({
  caption: () => [
    'A design inspector drawn in 1-bit pixels',
    '',
    'Six panels of a design tool’s inspector (frame, position, layout, appearance, typography and fill), redrawn as early Mac system software would have drawn them: black and white only, every grey a dither, one pixel font. Each sits alone on a dithered desktop and does one small thing: a corner radius redrawn as a pixel staircase, a rotation clicked round, a resizing mode swapped, an opacity scrubbed, a style picked from the Style menu, a fill stepped from black to white.',
    '',
    'Type: Pixelify Sans by Stefie Justprince',
    'Made with: HTML, CSS, Canvas 2D',
  ].join('\n'),
});

const controls = panel.controls(
  [
    { key: 'panel', label: 'Panel', value: state.panel, options: [...PANELS_ORDER, 'all'].map((value) => ({ value, label: NAMES[value] })) },
    { key: 'motion', label: 'Motion', value: state.motion, options: [{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }] },
    { key: 'ground', label: 'Ground', value: state.ground, options: [{ value: 'dither', label: 'Dither' }, { value: 'white', label: 'White' }] },
    { key: 'format', label: 'Format', value: FORMAT, options: [{ value: 'reel', label: 'Reel 9:16' }, { value: 'post', label: 'Post 3:4' }] },
    { key: 'play', label: 'Play', value: playing ? 'play' : 'pause', options: ['play', 'pause'] },
  ],
  async (key, value) => {
    if (key === 'format') {
      const url = new URL(location.href);
      value === 'post' ? url.searchParams.set('format', 'post') : url.searchParams.delete('format');
      location.replace(url);
      return;
    }
    if (key === 'play') { playing = value === 'play'; return; }
    state[key] = value;
    remember();
    clock = 0;
    await build();
    draw();
  },
);
