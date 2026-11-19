// Routes Word Web's arrows: for every word and layout, searches each arrow's own curve
// (e/word-web/route.html, scored by e/word-web/route.js) and writes the bends into
// e/word-web/placements.json as layouts[n].bends, one per arrow.
//
//   node scripts/route-web.mjs [word id …] [--jobs 6] [--moves 400] [--layouts 2,3,4]
//
// --moves also nudges letters (a little, scored against how far they drift) where curves
// alone leave shallow crossings or slivers.
//
// Runs several headless Edge pages at once; a full run takes about ten minutes.
import { createServer } from 'vite';
import { chromium } from 'playwright-core';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const jobs = args.includes('--jobs') ? Number(args[args.indexOf('--jobs') + 1]) : 6;
const moves = args.includes('--moves') ? Number(args[args.indexOf('--moves') + 1]) : 0; // letter moves for layouts curves can't clear
const layoutsOnly = args.includes('--layouts') ? args[args.indexOf('--layouts') + 1].split(',').map(Number) : null;
const only = args.filter((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
const fileArg = args.includes('--file') ? args[args.indexOf('--file') + 1] : null; // route candidates instead of the piece's layouts
const file = fileArg ? resolve(fileArg) : resolve(root, 'e/word-web/placements.json');
const placements = JSON.parse(readFileSync(file, 'utf8'));
const tasks = placements.filter((p) => !only.length || only.includes(p.id)).flatMap((p) => p.layouts.map((_, i) => [p.id, i + 1])).filter(([, n]) => !layoutsOnly || layoutsOnly.includes(n));

const server = await createServer({ root, configFile: resolve(root, 'vite.config.js'), server: { port: 5333, strictPort: false }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls.local[0];
const exe = ['/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => existsSync(p));
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--guest', '--disable-features=msImplicitSignin'] });
const results = [];
const t0 = Date.now();
async function worker() {
  for (;;) {
    const task = tasks.shift();
    if (!task) return;
    const [id, layout] = task;
    const page = await browser.newPage();
    await page.goto(`${base}e/word-web/route.html?id=${id}&layout=${layout}&moves=${moves}${fileArg ? `&file=/@fs${file}` : ''}`);
    await page.waitForFunction(() => document.title === 'ready', null, { timeout: 1800000 });
    const r = await page.evaluate(() => window.RESULT);
    await page.close();
    results.push(r);
    const f = (s) => `score ${s.score} cut ${s.cut} shallow ${s.shallow} sliver ${s.sliver} near ${s.near} x${s.crossings}`;
    console.log(`${((Date.now() - t0) / 1000).toFixed(0).padStart(4)}s ${id.slice(0, 18).padEnd(18)} ${layout}: ${f(r.before)}  →  ${f(r.after)}  (${r.tried} tries${r.moved ? `, letters moved ${r.moved}` : ''})`);
  }
}
await Promise.all(Array.from({ length: jobs }, worker));
for (const r of results) Object.assign(placements.find((p) => p.id === r.id).layouts[r.layout - 1], { bends: r.bends, pos: r.pos });
writeFileSync(file, JSON.stringify(placements));
writeFileSync(fileArg ? file.replace(/\.json$/, '-report.json') : resolve(root, 'e/word-web/route-report.json'), JSON.stringify(results, null, 1));
await browser.close();
await server.close();
console.log('done');
