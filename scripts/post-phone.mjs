// Phone copies of a post's moving slides, small enough to send in chat (30 MiB a file): the same
// frames as the export at a fixed bitrate instead of constant quality. The originals in
// exports/instagram/<post>/ stay as they are; these go to exports/instagram-phone/<post>/ with the
// caption. Needs the gallery dev server (port 5190).
//
//   node scripts/post-phone.mjs variable-kanji          (optionally: --mbit 16)
import { chromium } from 'playwright-core';
import { existsSync, mkdirSync, readFileSync, writeFileSync, copyFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve, basename } from 'node:path';

const slug = process.argv[2];
const flag = process.argv.indexOf('--mbit');
const mbit = flag > 0 ? +process.argv[flag + 1] : 16;
const root = resolve(import.meta.dirname, '..');
const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: root, encoding: 'utf8' }).trim();
const main = basename(common) === '.git' ? resolve(common, '..') : root;
const post = JSON.parse(readFileSync(resolve(root, 'profile/posts.json'), 'utf8'))[slug];
const set = JSON.parse(readFileSync(resolve(root, `public/views/${slug}/views.json`), 'utf8'));
const byId = Object.fromEntries([...(set.explore ?? []), ...set.views].map((v) => [v.id, v]));
const from = readdirSync(resolve(main, 'exports/instagram')).find((d) => d.endsWith(` ${slug}`));
if (!post?.slides?.length || !from) throw new Error(`no exported carousel for ${slug}`);
const out = resolve(main, 'exports/instagram-phone', from);
mkdirSync(out, { recursive: true });

const browsers = [process.env.CHROME_PATH, '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
const browser = await chromium.launch({ executablePath: browsers.find((p) => existsSync(p)), headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--force-color-profile=srgb'] });
let n = 0;
for (const id of post.slides) {
  const v = byId[id]; n++;
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(`http://localhost:5190/e/${slug}/?${new URLSearchParams({ bare: '', ...v.params })}`);
  await page.waitForFunction(() => window.__export?.ready);
  const b64 = await page.evaluate(async ({ t, bitrate }) => {
    await document.fonts.ready;
    const rec = await import('/src/record.js');
    const r = await rec.video({ t0: t, shape: 'post', qp: null, bitrate, download: false });
    const u = new Uint8Array(await r.blob.arrayBuffer()); let s = '';
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(s);
  }, { t: v.t ?? 0, bitrate: mbit * 1e6 });
  const name = `${String(n).padStart(2, '0')} ${id}.mp4`;
  writeFileSync(resolve(out, name), Buffer.from(b64, 'base64'));
  console.log(name, (Buffer.byteLength(b64, 'base64') / 2 ** 20).toFixed(1), 'MiB');
  await page.close();
}
if (existsSync(resolve(main, 'exports/instagram', from, 'caption.txt'))) copyFileSync(resolve(main, 'exports/instagram', from, 'caption.txt'), resolve(out, 'caption.txt'));
console.log(out);
await browser.close();
