// Makes what the galleries show: for every view in public/views/<slug>/views.json, its card
// (<id>.jpg, 720 x 960, the profile grid's 3:4 tile) and, when it moves, its moving preview
// (<id>.mp4: 720 x 960 at 4 Mbit/s, whole loops up to 45 s, else 45 s that dissolve into the
// start), and records in views.json whether it moves. The home page plays each piece's hero
// preview. The previews are git-ignored (too large to keep); the cards are committed.
//
//   node scripts/previews.mjs                every piece with views
//   node scripts/previews.mjs word-web mesh  only these
//   node scripts/previews.mjs --cards        cards only, no previews
//
// Prints each view as it goes; a full run takes about ten to twenty minutes.
import { createServer } from 'vite';
import { chromium } from 'playwright-core';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const only = args.filter((a) => !a.startsWith('--'));
const cardsOnly = args.includes('--cards');
const viewsDir = resolve(root, 'public/views');
const slugs = readdirSync(viewsDir).filter((s) => existsSync(resolve(viewsDir, s, 'views.json')) && (!only.length || only.includes(s)));
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const browsers = [process.env.CHROME_PATH, '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
const server = await createServer({ root, configFile: resolve(root, 'vite.config.js'), server: { port: 5332, strictPort: false }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch({ executablePath: browsers.find((p) => existsSync(p)), headless: true, args: ['--guest', '--disable-features=msImplicitSignin', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-scrollbars', '--force-color-profile=srgb'] });

let bytes = 0;
for (const slug of slugs) {
  const file = resolve(viewsDir, slug, 'views.json');
  const set = JSON.parse(readFileSync(file, 'utf8'));
  // `explore`: options still being decided between (the gallery's Studio); made the same way.
  const all = [...set.views, ...(set.explore ?? [])];
  log(`${slug}: ${set.views.length} views${set.explore?.length ? `, ${set.explore.length} to decide` : ''}`);
  const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 540, height: 960 } });
  const page = await ctx.newPage();
  const errors = new Set();
  page.on('pageerror', (e) => errors.add(e.message));
  for (const v of all) {
    await page.goto(`${base}e/${slug}/?${new URLSearchParams({ thumb: '', ...(v.params ?? {}) })}`);
    await page.waitForFunction(() => window.__export?.ready, null, { timeout: 120000 });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    // Each file comes back as base64 and is written here, so nothing depends on downloads.
    const out = await page.evaluate(
      async ({ v, cardsOnly, cy }) => {
        const r = await import('/src/record.js');
        const b64 = async (blob) => {
          const u = new Uint8Array(await blob.arrayBuffer());
          let s = '';
          for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
          return btoa(s);
        };
        const ex = window.__export;
        const files = { [`${v.id}.jpg`]: await b64(await r.card({ t: v.t ?? 0, cy, size: 720 })) };
        const moving = ex.loop > 0;
        let info = null;
        if (moving && !cardsOnly) {
          // Up to 45 s, so a long journey shows whole in the gallery (a longer loop dissolves).
          // Each file at most about 4 MB: a browser opens only 6 connections to the dev server,
          // and a preview it can't buffer whole (about 5 MB and up) keeps its connection open
          // while it plays, so a seventh long preview on screen never started (6 Torus, 44 s at
          // 4 Mbit/s, was 22 MB each). Long loops get a lower rate; short ones keep 4 Mbit/s.
          const secs = ex.loop <= 45 ? ex.loop * Math.max(1, Math.floor(22.5 / ex.loop)) : 45;
          const p = await r.preview({ cy, t0: v.t ?? 0, max: 45, bitrate: Math.min(4e6, (4e6 * 8) / secs) });
          files[`${v.id}.mp4`] = await b64(p.blob);
          info = `${p.seconds.toFixed(1)} s${p.whole ? '' : ', dissolved'}`;
        }
        return { files, moving, info };
      },
      { v, cardsOnly, cy: set.cy },
    );
    for (const [name, data] of Object.entries(out.files)) {
      const to = resolve(viewsDir, slug, name);
      writeFileSync(to, Buffer.from(data, 'base64'));
      if (name.endsWith('.mp4')) bytes += statSync(to).size;
    }
    v.moving = out.moving;
    log(`  ${v.id}: ${out.moving ? `moving${out.info ? `, preview ${out.info}` : ''}` : 'holds still'}`);
  }
  // One view per line, as the files are written by hand.
  const line = (v) => `    ${JSON.stringify(v).replace(/^\{/, '{ ').replace(/\}$/, ' }').replace(/,"/g, ', "').replace(/":/g, '": ')}`;
  const list = (k) => `  "${k}": [\n${set[k].map(line).join(',\n')}\n  ]`;
  const head = Object.entries(set).filter(([k]) => k !== 'views' && k !== 'explore').map(([k, v]) => `  "${k}": ${JSON.stringify(v)},\n`).join('');
  writeFileSync(file, `{\n${head}${list('views')}${set.explore?.length ? `,\n${list('explore')}` : ''}\n}\n`);
  if (errors.size) log(`  page errors: ${[...errors].join(' | ')}`);
  await ctx.close();
}
await browser.close();
await server.close();
log(`done; previews ${(bytes / 1e6).toFixed(1)} MB`);
