// Reads the outlines the piece draws into glyphs.json, so no font file ships with it.
//
//   node e/type-boxes/extract.mjs            everything (Noto Sans JP takes minutes to open)
//   node e/type-boxes/extract.mjs --latin    only the Latin, keeping the Han already read
//
// Latin: every word of the copy, laid out with the font's own spacing and kerning, at a ladder
// of widths (Roboto Flex wdth 25 to 151, Bricolage Grotesque 75 to 100), heaviest weight.
// Letters: every capital of the copy alone, at the same widths, for the boxes set letter by letter.
// Han: every character of the copy, alone, from Shippori Mincho ExtraBold (and Noto Sans JP
// Black when it can be read). Each outline is stored normalised to its own ink box (0..1 both
// ways, y down) with that box's size in em, so the page can wrap a box tightly round the ink.
import { openSync } from 'fontkit';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { TOKENS } from './copy.js';

const root = resolve(import.meta.dirname, '../..');
const nm = (p) => resolve(root, 'node_modules', p);
const ofl = (f) => resolve(root, 'fonts/ofl', f);
// wdths: the width axis ladder when the face has one; else one width, stretched by scale alone.
const LATIN = {
  martian: { file: ofl('MartianMono-wdth-wght.ttf'), name: 'Martian Mono ExtraBold', wdths: [75, 87.5, 100, 112.5], wght: 800 },
  host: { file: ofl('HostGrotesk-wght.ttf'), name: 'Host Grotesk ExtraBold', wdths: [null], wght: 800 },
  inter: { file: ofl('InterTight-wght.ttf'), name: 'Inter Tight Black', wdths: [null], wght: 900 },
};
// Noto Sans JP Black (OFL, from the owner's ~/Documents/Fonts; slow to open, give it minutes) and
// Shippori Mincho ExtraBold (OFL, from the grain kanji draft's fonts).
const HAN = {
  gothic: { file: resolve(process.env.HOME, 'Documents/Fonts/NotoSansJP-Black.otf'), name: 'Noto Sans JP Black', optional: true },
  mincho: { file: resolve(root, 'drafts/grain-kanji/fonts/ShipporiMincho-ExtraBold.ttf'), name: 'Shippori Mincho ExtraBold' },
};

/** Path commands → normalised to the ink box (0..1, y down), rounded; returns { d, w, h } in em. */
function norm(cmds, upm) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const { args } of cmds) for (let i = 0; i < args.length; i += 2) {
    x0 = Math.min(x0, args[i]); x1 = Math.max(x1, args[i]);
    y0 = Math.min(y0, args[i + 1]); y1 = Math.max(y1, args[i + 1]);
  }
  const w = x1 - x0, h = y1 - y0;
  const out = [];
  const L = { moveTo: 'M', lineTo: 'L', quadraticCurveTo: 'Q', bezierCurveTo: 'C', closePath: 'Z' };
  for (const { command, args } of cmds) {
    const pts = [];
    for (let i = 0; i < args.length; i += 2) pts.push(+((args[i] - x0) / w).toFixed(4), +((y1 - args[i + 1]) / h).toFixed(4));
    out.push(L[command] + pts.join(' '));
  }
  return { d: out.join(''), w: +(w / upm).toFixed(4), h: +(h / upm).toFixed(4) };
}

const words = [...new Set(TOKENS.flatMap((t) => t.en.split(' ')))];
const chars = [...new Set(TOKENS.flatMap((t) => [...t.zh]))];
const letters = [...new Set(words.join(''))];
const out = resolve(import.meta.dirname, 'glyphs.json');
const latinOnly = process.argv.includes('--latin');
const data = { latin: {}, han: latinOnly ? JSON.parse(readFileSync(out, 'utf8')).han : {} };

for (const [key, F] of Object.entries(LATIN)) {
  const font = openSync(F.file);
  data.latin[key] = { name: F.name, wdths: F.wdths, words: {}, letters: {} };
  for (const ch of letters)
    data.latin[key].letters[ch] = F.wdths.map((wdth) => {
      const f = font.getVariation(wdth == null ? { wght: F.wght } : { wdth, wght: F.wght });
      return norm(f.layout(ch).glyphs[0].path.commands, f.unitsPerEm);
    });
  for (const word of words) {
    data.latin[key].words[word] = F.wdths.map((wdth) => {
      const f = font.getVariation(wdth == null ? { wght: F.wght } : { wdth, wght: F.wght });
      const run = f.layout(word);
      const cmds = [];
      let x = 0;
      run.glyphs.forEach((g, i) => {
        const p = run.positions[i];
        for (const c of g.path.commands) {
          const a = [];
          for (let k = 0; k < c.args.length; k += 2) a.push(c.args[k] + x + p.xOffset, c.args[k + 1] + p.yOffset);
          cmds.push({ command: c.command, args: a });
        }
        x += p.xAdvance;
      });
      return norm(cmds, f.unitsPerEm);
    });
  }
}

for (const [key, F] of latinOnly ? [] : Object.entries(HAN)) {
  if (!existsSync(F.file)) continue;
  try {
    const font = openSync(F.file);
    data.han[key] = { name: F.name, chars: {} };
    for (const ch of chars) data.han[key].chars[ch] = norm(font.glyphForCodePoint(ch.codePointAt(0)).path.commands, font.unitsPerEm);
  } catch (e) {
    if (!F.optional) throw e;
  }
}

writeFileSync(out, JSON.stringify(data));
console.log('latin', Object.keys(data.latin), words.length, 'words', letters.length, 'letters; han', Object.keys(data.han), chars.length, 'characters');
