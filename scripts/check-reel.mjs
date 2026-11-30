// Checks a piece in the 9:16 reel frame, for each of its views:
//
//   node scripts/check-reel.mjs <slug> [--t 0,2.5] [--out dir]
//
// - render(t, 1080) returns 1080 x 1920 (src/export.js, src/frame.js);
// - the loop closes (end-to-start gap, mean difference per channel, 0–255; under 1 is clean);
// - saves, per view and per time, <out>/<slug>-<view>-<t>.png at 540 x 960 with the guides
//   drawn over it (red: Reels no-go bands; blue: the 3:4 profile-grid crop; green: STAGE),
//   and a clean one without guides, to look at.
// Also screenshots the piece live in the viewer (no ?thumb) at 1440 x 900 as <slug>-viewer.png.
import { createServer } from 'vite';
import { chromium } from 'playwright-core';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const slug = args.find((a) => !a.startsWith('--'));
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const times = opt('--t', '0,2').split(',').map(Number);
const out = resolve(opt('--out', resolve(root, 'recordings', 'check')));
mkdirSync(out, { recursive: true });
const vpath = resolve(root, 'public/views', slug, 'views.json');
const views = existsSync(vpath) ? JSON.parse(readFileSync(vpath, 'utf8')).views.filter((v) => !v.zoom) : [{ id: 'hero', params: {} }];

const browsers = [process.env.CHROME_PATH, '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
const server = await createServer({ root, configFile: resolve(root, 'vite.config.js'), server: { port: 5400 + Math.floor(Math.random() * 400), strictPort: false }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch({ executablePath: browsers.find((p) => existsSync(p)), headless: true, args: ['--guest', '--disable-features=msImplicitSignin', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-scrollbars', '--force-color-profile=srgb'] });
const report = [];
try {
  for (const v of views) {
    const page = await browser.newPage({ viewport: { width: 675, height: 1200 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${base}e/${slug}/?${new URLSearchParams({ thumb: '', ...(v.params ?? {}) })}`);
    await page.waitForFunction(() => window.__export?.ready, null, { timeout: 120000 });
    await page.evaluate(() => document.fonts.ready);
    const r = await page.evaluate(
      async ({ times }) => {
        const { drawGuides, W } = await import('/src/frame.js');
        const { loopGap } = await import('/src/record.js');
        const ex = window.__export;
        const probe = ex.render(times[0], 1080);
        const shots = [];
        for (const t of times) {
          const f = ex.render(t, 1080);
          for (const guides of [false, true]) {
            const c = document.createElement('canvas');
            c.width = 540;
            c.height = 960;
            const g = c.getContext('2d');
            g.drawImage(f, 0, 0, 540, 960);
            if (guides) {
              g.scale(540 / W, 540 / W);
              drawGuides(g);
            }
            shots.push({ t, guides, data: c.toDataURL('image/png') });
          }
        }
        return { w: probe.width, h: probe.height, loop: ex.loop, fps: ex.fps, gap: ex.loop ? loopGap(270) : 0, shots };
      },
      { times },
    );
    for (const s of r.shots) writeFileSync(resolve(out, `${slug}-${v.id}-${s.t}${s.guides ? '-guides' : ''}.png`), Buffer.from(s.data.split(',')[1], 'base64'));
    const ok = r.w === 1080 && r.h === 1920;
    report.push({ view: v.id, size: `${r.w}x${r.h}`, ok, loop: r.loop, fps: r.fps, gap: +r.gap.toFixed(2), errors });
    await page.close();
  }
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${base}e/${slug}/`);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: resolve(out, `${slug}-viewer.png`) });
  report.push({ view: 'viewer (live page)', errors });
} finally {
  await browser.close();
  await server.close();
}
console.log(JSON.stringify(report, null, 1));
console.log(`stills in ${out}`);
