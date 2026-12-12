// Sets and samples the glyphs for 5 Oval Morph: e/oval-morph/cells.json.
//
//   node scripts/oval-morph-cells.mjs [--seed n]
//
// Starts its own Vite server and reads Geist with fontkit in a headless browser. Needs
// fonts/trial/Geist-VariableFont_wght.ttf (Geist, SIL Open Font License).
//
// The layout: six centred lines of glyphs on one grid of square cells, 64 across and 114 down
// (it fills the 1080 x 1920 reel with a 2.4 px margin). Every line is R rows tall and the lines
// are set solid, one under the next. Every glyph is drawn at one size on a common baseline: the
// line's R rows run from the top of the tallest glyph in the set to the foot of the deepest.
// Each glyph sits in its own slot, a block of the grid as wide as its ink (rounded up to whole
// cells), with one empty column between slots: tracking as tight as the dots allow.
//
// A slot changes glyph in place, so it holds STATES glyphs of nearly the same width, one per
// state of the loop; the slot is as wide as the widest of them and each is centred on its ink.
// The lines are drawn at random (seeded) from the forty glyphs to hit each line's width exactly.
//
// Per slot and state, the cells: [x, y, v 0–9, angle 0–35, coherence 0–9] in the slot's own
// block, for Extrabold (`bold`) and Regular (`light`).
import { createServer } from 'vite';
import { chromium } from 'playwright-core';
import { existsSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const SEQ = ['g', 'Ж', 'W', '∞', '&', 'ß', 'R', '∂', '@', 'Ѫ', 'q', '¶', '8', 'Ω', '?', '₴', 'm', 'Ю', 'Q', '∫', 'a', 'Þ', '%', 'λ', 'G', '❸', 'y', '§', 'M', '√', '$', 'Ф', '☺', 'ð', '∑', 'Ø', '#', 'Я', '₪', 'Щ'];
// --single: one glyph at a time, all forty in turn, on a coarse grid of 18 by 32 (60 px cells,
// no margin), each glyph in one 16 by 16 block centred on STAGE: e/oval-morph/cells-single.json.
// --post n: the same for a 3:4 post (1080 x 1440), on a grid n across and n·4/3 down with no
// margin, each glyph as large as a block one cell in from every edge allows: e/oval-morph/cells-post-n.json.
// With --fit each glyph is drawn as large as that block allows, centred on its own ink, instead of
// all at one size on one baseline: cells-post-n-fit.json.
const POSTN = process.argv.includes('--post') ? Number(process.argv[process.argv.indexOf('--post') + 1]) : 0;
const FIT = POSTN > 0 && process.argv.includes('--fit');
const SINGLE = process.argv.includes('--single') || POSTN > 0;
const COLS = POSTN || (SINGLE ? 18 : 64), ROWS = POSTN ? (POSTN * 4) / 3 : SINGLE ? 32 : 114;
const R = POSTN ? ROWS - 2 : SINGLE ? 16 : 12, LINES = SINGLE ? 1 : 6, STATES = SINGLE ? SEQ.length : 4, GAP = 1;
// Line widths in cells, centred in the 64 columns: STAGE (x 35 to 1045) holds 60.
const WIDTHS = [60, 52, 58, 48, 60, 54];
const CELL = POSTN ? 1080 / POSTN : SINGLE ? 60 : 16.8, EDGE = SINGLE ? 0 : 2.4;
// The first row of the block: centred on STAGE's y 855 in the reel, on the middle of a post.
const TOP = POSTN ? (ROWS - R) / 2 : Math.round((855 - EDGE) / CELL - (LINES * R) / 2);
const K = 4, P = 4; // fine samples per cell, canvas px per fine sample

const args = process.argv.slice(2);
const SEED = Number(args.includes('--seed') ? args[args.indexOf('--seed') + 1] : 11);
const root = resolve(import.meta.dirname, '..');
const browsers = [process.env.CHROME_PATH, '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
const server = await createServer({ root, configFile: resolve(root, 'vite.config.js'), server: { port: 5800 + Math.floor(Math.random() * 100), strictPort: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ executablePath: browsers.find((p) => existsSync(p)), headless: true, args: ['--guest', '--disable-features=msImplicitSignin'] });
const page = await browser.newPage();
await page.goto(server.resolvedUrls.local[0], { waitUntil: 'load' });

// 1. Measure: one scale for both weights, from the Extrabold set.
const m = await page.evaluate(async ({ SEQ, R }) => {
  const { loadGlyphFont, trialFiles } = await import('/src/glyphs.js');
  window.gf = await loadGlyphFont(trialFiles().find((f) => /^Geist-Variable/.test(f.name)).url);
  const B = SEQ.map((ch) => window.gf.get(window.gf.font.glyphForCodePoint(ch.codePointAt(0)).id, { wght: 800 }).bbox);
  const top = Math.max(...B.map((b) => b.maxY)), foot = Math.min(...B.map((b) => b.minY));
  const s = R / (top - foot); // cells per font unit
  return { s, top, foot, widths: B.map((b) => (b.maxX - b.minX) * s), units: B.map((b) => b.maxX - b.minX) };
}, { SEQ, R });
if (SINGLE) {
  // The widest glyph must fit the 16 columns too; if it sets the scale, the glyphs are centred
  // down the block instead of hanging from its top.
  const W = COLS - 2, s = Math.min(m.s, W / Math.max(...m.units));
  const pad = (R - (m.top - m.foot) * s) / 2;
  m.top += pad / s;
  m.s = s;
}

// 2. Set the lines.
let seed = SEED;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const byWidth = SEQ.map((ch, i) => ({ ch, w: m.widths[i] })).sort((a, b) => a.w - b.w);
// A slot draws its glyphs from a run of five neighbours in width order, so they differ by about a
// cell at most. The slot is the widest of them rounded to whole cells: a glyph a little wider than
// its slot loses under half a cell of ink at each side, into the empty column.
function slotAt(i) {
  const run = byWidth.slice(i, i + 5);
  const chosen = [];
  while (chosen.length < STATES) {
    const g = pick(run);
    if (!chosen.includes(g)) chosen.push(g);
  }
  return { glyphs: chosen.map((g) => g.ch), w: Math.round(Math.max(...chosen.map((g) => g.w)) + 0.1) };
}
const uses = Array.from({ length: STATES }, () => new Map());
function setLine(width) {
  for (let tries = 0; tries < 200000; tries++) {
    const slots = [];
    let x = 0;
    while (x < width) {
      const s = slotAt(Math.floor(rnd() * (byWidth.length - 4)));
      slots.push(s);
      x += s.w + GAP;
    }
    if (x - GAP !== width || slots.length < 5) continue;
    // Within a state, no glyph twice in a line and none more than twice in the block.
    let ok = true;
    for (let j = 0; j < STATES && ok; j++) {
      const line = slots.map((s) => s.glyphs[j]);
      if (new Set(line).size !== line.length) ok = false;
      for (const ch of line) if ((uses[j].get(ch) ?? 0) >= 2) ok = false;
    }
    if (!ok) continue;
    for (let j = 0; j < STATES; j++) for (const s of slots) uses[j].set(s.glyphs[j], (uses[j].get(s.glyphs[j]) ?? 0) + 1);
    return slots;
  }
  throw new Error(`no line of width ${width}`);
}
const lines = SINGLE ? [[{ glyphs: SEQ, w: COLS - 2 }]] : WIDTHS.map(setLine);
const slots = [];
lines.forEach((line, li) => {
  const width = line.reduce((a, s) => a + s.w, 0) + GAP * (line.length - 1);
  let x = Math.floor((COLS - width) / 2);
  for (const s of line) {
    slots.push({ x, y: TOP + li * R, w: s.w, line: li, glyphs: s.glyphs });
    x += s.w + GAP;
  }
});

// 3. Sample every slot's glyphs in its own block.
const cells = await page.evaluate(async ({ slots, R, K, P, s, top, FIT }) => {
  const gf = window.gf;
  const res = {};
  function inkBox(g) {
    const cb = g.bbox, S = 1600, k = (S - 40) / Math.max(cb.maxX - cb.minX, cb.maxY - cb.minY);
    const cv = new OffscreenCanvas(S, S), x = cv.getContext('2d', { willReadFrequently: true });
    x.translate(20 - cb.minX * k, 20 + cb.maxY * k);
    x.scale(k, -k);
    x.fill(g.path);
    const d = x.getImageData(0, 0, S, S).data;
    let x0 = S, x1 = -1, y0 = S, y1 = -1;
    for (let y = 0; y < S; y++) for (let xx = 0; xx < S; xx++) if (d[(y * S + xx) * 4 + 3] > 8) {
      if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    // Back to font units (y up).
    return { minX: cb.minX + (x0 - 20) / k, maxX: cb.minX + (x1 + 1 - 20) / k, maxY: cb.maxY - (y0 - 20) / k, minY: cb.maxY - (y1 + 1 - 20) / k };
  }
  for (const wght of [400, 800]) {
    res[wght] = slots.map((slot) =>
      slot.glyphs.map((ch) => {
        const g = gf.get(gf.font.glyphForCodePoint(ch.codePointAt(0)).id, { wght });
        let b = g.bbox;
        const N = slot.w, FX = N * K, FY = R * K, u = K * P;
        const cv = new OffscreenCanvas(FX * P, FY * P), x = cv.getContext('2d', { willReadFrequently: true });
        // Centred on its ink across the slot; on the common baseline down it.
        if (FIT) {
          // Fitted and centred on the ink itself: fontkit's bbox is the control box, which
          // round glyphs overshoot, so the ink's own bounds are measured from a large raster.
          b = inkBox(g);
          const f = Math.min(N / (b.maxX - b.minX), R / (b.maxY - b.minY));
          x.translate((N / 2) * u, (R / 2) * u);
          x.scale(f * u, -f * u);
          x.translate(-(b.minX + b.maxX) / 2, -(b.minY + b.maxY) / 2);
        } else {
          x.translate((N / 2) * u, top * s * u);
          x.scale(s * u, -s * u);
          x.translate(-(b.minX + b.maxX) / 2, 0);
        }
        x.fillStyle = '#000';
        x.fill(g.path);
        const d = x.getImageData(0, 0, cv.width, cv.height).data;
        const fine = new Float32Array(FX * FY);
        for (let fy = 0; fy < FY; fy++) for (let fx = 0; fx < FX; fx++) {
          let sum = 0;
          for (let py = fy * P; py < fy * P + P; py++) for (let px = fx * P; px < fx * P + P; px++) sum += d[(py * cv.width + px) * 4 + 3];
          fine[fy * FX + fx] = sum / (P * P * 255);
        }
        const c = (X, Y) => (X < 0 || Y < 0 || X >= FX || Y >= FY ? 0 : fine[Y * FX + X]);
        const pts = [];
        for (let cy = 0; cy < R; cy++) for (let cx = 0; cx < N; cx++) {
          let sum = 0;
          for (let y = 0; y < K; y++) for (let xx = 0; xx < K; xx++) sum += c(cx * K + xx, cy * K + y);
          const v = Math.round((sum / (K * K)) * 9);
          if (v < 1) continue;
          // Stroke direction from the structure tensor of the ink around the cell.
          let a2 = 0, b2 = 0, ab = 0;
          const x0 = cx * K + K / 2, y0 = cy * K + K / 2, RR = K * 1.5;
          for (let y = Math.floor(y0 - RR); y < y0 + RR; y++) for (let xx = Math.floor(x0 - RR); xx < x0 + RR; xx++) {
            const d2 = ((xx + 0.5 - x0) ** 2 + (y + 0.5 - y0) ** 2) / (RR * RR);
            if (d2 > 1) continue;
            const wt = 1 - d2, gx = c(xx + 1, y) - c(xx - 1, y), gy = c(xx, y + 1) - c(xx, y - 1);
            a2 += wt * gx * gx; b2 += wt * gy * gy; ab += wt * gx * gy;
          }
          const tr = a2 + b2, coh = tr > 1e-6 ? Math.sqrt((a2 - b2) ** 2 + 4 * ab * ab) / tr : 0;
          let ang = 0.5 * Math.atan2(2 * ab, a2 - b2) + Math.PI / 2;
          ang = ((ang % Math.PI) + Math.PI) % Math.PI;
          pts.push(cx, cy, v, Math.round(ang / (Math.PI / 36)) % 36, Math.round(coh * Math.min(1, tr / 0.6) * 9));
        }
        return pts;
      }),
    );
  }
  return res;
}, { slots, R, K, P, s: m.s, top: m.top, FIT });
await browser.close();
await server.close();

const data = { cols: COLS, rows: ROWS, R, states: STATES, seq: SEQ, slots, light: cells[400], bold: cells[800] };
writeFileSync(resolve(root, POSTN ? `e/oval-morph/cells-post-${POSTN}${FIT ? '-fit' : ''}.json` : SINGLE ? 'e/oval-morph/cells-single.json' : 'e/oval-morph/cells.json'), JSON.stringify(data));
console.log(`scale ${m.s.toFixed(5)} cells per unit; cap height ${(710 * m.s).toFixed(1)} rows; block rows ${TOP} to ${TOP + LINES * R - 1}`);
for (let j = 0; j < STATES; j++) console.log(`state ${j + 1}:`, lines.map((l) => l.map((s) => s.glyphs[j]).join('')).join(' / '));
console.log('slot widths:', lines.map((l) => l.map((s) => s.w).join(',')).join(' / '));
