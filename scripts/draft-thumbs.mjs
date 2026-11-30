// Takes the home page's still of every active draft in profile/drafts.json: its page (href)
// opened headless at 3:4 and saved as public/thumbs/drafts/<slug>.jpg, 720 x 960.
//
//   node scripts/draft-thumbs.mjs                 every active draft
//   node scripts/draft-thumbs.mjs curved-serif    only these
import { createServer } from 'vite';
import { chromium } from 'playwright-core';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const only = process.argv.slice(2);
const out = resolve(root, 'public/thumbs/drafts');
mkdirSync(out, { recursive: true });
const drafts = JSON.parse(readFileSync(resolve(root, 'profile/drafts.json'), 'utf8')).drafts.filter((d) => d.active !== false && (!only.length || only.includes(d.slug)));
const browsers = [process.env.CHROME_PATH, '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
const server = await createServer({ root, configFile: resolve(root, 'vite.config.js'), server: { port: 5333, strictPort: false }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch({ executablePath: browsers.find((p) => existsSync(p)), headless: true, args: ['--guest', '--disable-features=msImplicitSignin', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-scrollbars', '--force-color-profile=srgb'] });
for (const d of drafts) {
  const page = await browser.newPage({ viewport: { width: 900, height: 1200 }, deviceScaleFactor: 0.8 });
  await page.goto(`${base}${d.href}`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: resolve(out, `${d.slug}.jpg`), type: 'jpeg', quality: 88 });
  console.log(`${d.slug}: thumbs/drafts/${d.slug}.jpg`);
  await page.close();
}
await browser.close();
await server.close();
