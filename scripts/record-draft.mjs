// Records a draft page that isn't in the gallery yet (no exportable) for the profile preview:
// films its canvas in real time into a 9:16 frame, the canvas fitted inside STAGE on its
// own ground, or screenshots its posters as stills.
//
//   node scripts/record-draft.mjs <file or url> <slug> [--canvas '#gl'] [--seconds 8] [--posters '.poster']
//
// Writes profile/dist/media/<slug>.mp4 and <slug>.jpg (canvas), or <slug>-1.jpg, -2.jpg …
// (posters, each fitted into 720 x 1280). Prints JSON with what it made.
import { chromium } from 'playwright-core';
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const [src, slug] = args.filter((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const media = resolve(root, 'profile/dist/media');
mkdirSync(media, { recursive: true });
const url = /^https?:/.test(src) ? src : pathToFileURL(resolve(src)).href;
const browsers = ['/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
const browser = await chromium.launch({ executablePath: browsers.find((p) => existsSync(p)), headless: true, args: ['--guest', '--disable-features=msImplicitSignin', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-scrollbars', '--force-color-profile=srgb', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 1200 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(url, { waitUntil: 'load' });
await page.waitForTimeout(2500);
const out = { slug, errors };
const W = 720, H = +opt('--h', 1280), STAGE = { x: (35 * 2) / 3, y: (240 * 2) / 3, w: (1010 * 2) / 3, h: (1230 * 2) / 3 };

const posters = opt('--posters');
if (posters) {
  const els = await page.$$(posters);
  out.slides = [];
  for (const [i, el] of els.entries()) {
    const png = await el.screenshot({ type: 'png', scale: 'device' });
    const jpg = await page.evaluate(async ({ b64, W, H }) => {
      const img = new Image();
      img.src = 'data:image/png;base64,' + b64;
      await img.decode();
      const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
      const g = c.getContext('2d');
      // the poster's own ground: its top-left pixel
      const p = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d');
      p.drawImage(img, 0, 0, 1, 1, 0, 0, 1, 1);
      const [r, gg, b] = p.getImageData(0, 0, 1, 1).data;
      g.fillStyle = `rgb(${r},${gg},${b})`;
      g.fillRect(0, 0, W, H);
      const k = Math.min(W / img.width, H / img.height), w = img.width * k, h = img.height * k;
      g.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
      return c.toDataURL('image/jpeg', 0.88);
    }, { b64: png.toString('base64'), W, H });
    const name = `${slug}-${i + 1}.jpg`;
    writeFileSync(resolve(media, name), Buffer.from(jpg.split(',')[1], 'base64'));
    out.slides.push(name);
  }
  if (out.slides[0]) copyFileSync(resolve(media, out.slides[0]), resolve(media, `${slug}.jpg`));
} else {
  const sel = opt('--canvas', 'canvas');
  const seconds = +opt('--seconds', 8);
  const r = await page.evaluate(
    async ({ sel, seconds, W, H, S, gl }) => {
      // --gl NAME: a page global with make(canvas) → draw(t), for WebGL drafts whose canvas
      // clears after each frame; drawn into our own canvas and copied straight away.
      let cv, glDraw = null;
      if (gl) {
        cv = Object.assign(document.createElement('canvas'), { width: 1080, height: 1080 });
        glDraw = (0, eval)(gl).make(cv);
        glDraw(0);
      } else {
        const all = [...document.querySelectorAll(sel)].filter((c) => c.width > 0 && !c.hidden && c.offsetParent !== null);
        cv = all.sort((a, b) => b.width * b.height - a.width * a.height)[0];
      }
      if (!cv) throw new Error('no visible canvas for ' + sel);
      let t0 = performance.now();
      const comp = Object.assign(document.createElement('canvas'), { width: W, height: H });
      const g = comp.getContext('2d');
      const probe = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
      const groundOf = () => {
        probe.drawImage(cv, 0, 0, 1, 1, 0, 0, 1, 1);
        const [r, gg, b] = probe.getImageData(0, 0, 1, 1).data;
        return `rgb(${r},${gg},${b})`;
      };
      const k = Math.min(S.w / cv.width, S.h / cv.height), w = cv.width * k, h = cv.height * k;
      const x = S.x + (S.w - w) / 2, y = S.y + (S.h - h) / 2;
      const draw = () => {
        if (glDraw) glDraw(Math.min(seconds, (performance.now() - t0) / 1000));
        g.fillStyle = groundOf();
        g.fillRect(0, 0, W, H);
        g.imageSmoothingQuality = 'high';
        g.drawImage(cv, x, y, w, h);
      };
      draw();
      const cover = comp.toDataURL('image/jpeg', 0.88);

      const stream = comp.captureStream(30);
      const type = ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1', 'video/mp4'].find((t) => MediaRecorder.isTypeSupported(t));
      if (!type) throw new Error('MediaRecorder cannot write mp4 here');
      const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 3.5e6 });
      const chunks = [];
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      let on = true;
      const loop = () => { if (!on) return; draw(); requestAnimationFrame(loop); };
      t0 = performance.now();
      rec.start();
      requestAnimationFrame(loop);
      await new Promise((r) => setTimeout(r, seconds * 1000));
      on = false;
      await new Promise((r) => { rec.onstop = r; rec.stop(); });
      const blob = new Blob(chunks, { type: 'video/mp4' });
      const buf = new Uint8Array(await blob.arrayBuffer());
      let s = '';
      for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      return { cover, video: btoa(s), source: [cv.width, cv.height], type };
    },
    { sel, seconds, W, H, S: STAGE, gl: opt('--gl') },
  );
  writeFileSync(resolve(media, `${slug}.jpg`), Buffer.from(r.cover.split(',')[1], 'base64'));
  writeFileSync(resolve(media, `${slug}.mp4`), Buffer.from(r.video, 'base64'));
  Object.assign(out, { source: r.source, type: r.type, seconds });
}
await browser.close();
console.log(JSON.stringify(out));

