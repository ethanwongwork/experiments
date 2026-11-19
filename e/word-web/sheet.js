// The letters, drawn into one sheet in the browser from Söhne Mono when the trial is in
// fonts/trial (dev only), else JetBrains Mono, so no trial glyphs are ever shipped. Shared by
// the piece (main.js) and the arrow routing search (route.html).
import '@fontsource-variable/jetbrains-mono';
import { Sheet } from './letters.js';

export const WEIGHTS = { buch: ['Buch', 400] };
// The trial files the dev server registered; each weight is loaded under its own name.
const trialFiles = (document.querySelector('meta[name="trial-font-files"]')?.content ?? '').split(',').filter(Boolean);
async function familyFor(weight) {
  const [name] = WEIGHTS[weight];
  const url = trialFiles.find((u) => decodeURIComponent(u).normalize('NFC').endsWith(`Mono-${name}.otf`));
  if (url) {
    try {
      const face = new FontFace(`Word Web ${name}`, `url("${url}")`);
      await face.load();
      document.fonts.add(face);
      return { css: `"Word Web ${name}"`, weight: 400, name: `Söhne Mono ${name}` };
    } catch {}
  }
  await document.fonts.load(`${WEIGHTS[weight][1]} 128px "JetBrains Mono Variable"`);
  return { css: '"JetBrains Mono Variable"', weight: WEIGHTS[weight][1], name: 'JetBrains Mono' };
}

/** Capital letters set into one white sheet, with each glyph's place and the face's cap and stem. */
async function makeSheet(weight) {
  const fam = await familyFor(weight);
  const SIZE = 128, CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', pad = 3;
  const font = `${fam.weight} ${SIZE}px ${fam.css}`;
  const m = document.createElement('canvas').getContext('2d');
  m.font = font;
  const glyphs = {};
  let x = 0, top = 0, bottom = 0;
  for (const ch of CHARS) {
    const t = m.measureText(ch);
    const l = -t.actualBoundingBoxLeft, r = t.actualBoundingBoxRight, a = t.actualBoundingBoxAscent, d = t.actualBoundingBoxDescent;
    top = Math.max(top, a);
    bottom = Math.max(bottom, d);
    const w = Math.ceil(r - l) + pad * 2;
    glyphs[ch] = { x, w, l: l - pad, adv: t.width, a: a + pad, d: d + pad };
    x += w + 2;
  }
  const c = document.createElement('canvas');
  c.width = x;
  c.height = Math.ceil(top + bottom) + pad * 2;
  const g = c.getContext('2d');
  g.font = font;
  g.fillStyle = '#fff';
  const base = Math.ceil(top) + pad;
  for (const ch of CHARS) {
    const gl = glyphs[ch];
    g.fillText(ch, gl.x - gl.l, base);
    gl.y = base - gl.a;
    gl.h = Math.ceil(gl.a + gl.d);
  }
  const cap = m.measureText('H').actualBoundingBoxAscent;
  // Stem: the first run of ink across H, a third of the way down.
  const t = document.createElement('canvas');
  t.width = t.height = SIZE * 2;
  const tg = t.getContext('2d');
  tg.font = font;
  tg.fillStyle = '#fff';
  tg.fillText('H', SIZE * 0.25, SIZE * 1.5);
  const row = tg.getImageData(0, Math.round(SIZE * 1.5 - cap * 0.7), t.width, 1).data;
  let run = 0, stem = 0;
  for (let i = 0; i < t.width; i++) {
    const a = row[i * 4 + 3] / 255;
    if (a > 0.02) run += a;
    else if (run) {
      stem = run;
      break;
    }
  }
  const img = new Image();
  img.src = c.toDataURL('image/png');
  await img.decode();
  return { sheet: new Sheet({ size: SIZE, cap, stem, glyphs }, img), name: fam.name };
}
const sheets = {};
export const sheetFor = (weight) => (sheets[weight] ??= makeSheet(weight));
