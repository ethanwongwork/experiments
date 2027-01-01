// Downloads approved posts the way the gallery's Download button does, in a headless browser, so a
// hidden window can't stall the render. Needs the gallery dev server (npm run dev, port 5190).
//
//   node scripts/post-download.mjs 2 3     posts by number
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';

const nums = process.argv.slice(2);
const url = process.env.GALLERY_URL ?? 'http://localhost:5190/#projects';
const browsers = [process.env.CHROME_PATH, '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
const browser = await chromium.launch({ executablePath: browsers.find((p) => existsSync(p)), headless: true, args: ['--guest', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--force-color-profile=srgb'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
await page.goto(url);
await page.waitForSelector('.g-project');
for (const n of nums) {
  const result = await page.evaluate(async (n) => {
    const sec = [...document.querySelectorAll('.g-project')].find((s) => s.querySelector('h2 .g-num')?.textContent === n);
    const b = sec?.querySelector('.g-post-actions .g-primary');
    if (!b) return 'nothing approved, skipped';
    let last = '';
    const seen = new Promise((done) => new MutationObserver(() => { last = b.textContent; if (/Saved|Couldn/.test(last)) done(last); }).observe(b, { childList: true, subtree: true, characterData: true }));
    b.click();
    return seen;
  }, n);
  console.log(n, result);
}
await browser.close();
