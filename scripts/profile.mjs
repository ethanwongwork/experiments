// Builds the profile preview: the gallery as it will look on the Instagram profile, every
// piece a full-screen reel, published as a claude.ai artifact.
//
//   node scripts/profile.mjs              every published piece
//   node scripts/profile.mjs mesh eddy    re-record only these (the rest are kept)
//
// Writes profile/dist/ (git-ignored):
//   media/<slug>.mp4    the hero view as a reel preview, 720 x 1280, H.264, whole loops
//                       (capped at 20 s), small enough to publish
//   media/<slug>.jpg    the cover: the hero at rest, 720 x 1280 (the grid shows its middle 3:4)
//   index.html          profile/template.html with the pieces' data filled in
// Then publish index.html with media/* as the artifact's files (see README, "Profile preview").
import { createServer } from 'vite';
import { chromium } from 'playwright-core';
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const htmlOnly = process.argv.includes('--html-only');
const dist = resolve(root, 'profile/dist');
const media = resolve(dist, 'media');
mkdirSync(media, { recursive: true });
const registry = JSON.parse(readFileSync(resolve(root, 'experiments.json'), 'utf8'));
const viewsOf = (slug) => {
  const p = resolve(root, 'public/views', slug, 'views.json');
  return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')).views : null;
};
const pieces = registry.filter((e) => !e.draft && !e.archived && Number.isInteger(e.number)).sort((a, b) => b.number - a.number);
const SIZE = 720, BITRATE = 3.5e6, MAX_SECONDS = 20;
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const browsers = [process.env.CHROME_PATH, '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
const server = await createServer({ root, configFile: resolve(root, 'vite.config.js'), server: { port: 5360, strictPort: false }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls.local[0];
// A fresh browser for each piece: one piece's WebGL can leave the GPU process unable to
// record the next.
const launch = () => chromium.launch({ executablePath: browsers.find((p) => existsSync(p)), headless: true, args: ['--guest', '--disable-features=msImplicitSignin', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-scrollbars', '--force-color-profile=srgb'] });
let browser = null;

const data = [];
try {
  for (const e of pieces) {
    const views = viewsOf(e.slug);
    const hero = views?.[0] ?? { id: 'hero', params: {} };
    await browser?.close();
    browser = await launch();
    const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 450, height: 800 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('crash', () => log(`${e.slug}: page crashed`));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    const row = { slug: e.slug, number: e.number, title: e.title, kind: e.kind, date: e.date ?? String(e.year ?? ''), tools: e.tools ?? [] };
    row.updated = gitDate(e.slug);
    // The caption, from the viewer panel (the page without ?thumb); the title when there is none.
    await page.goto(`${base}e/${e.slug}/`);
    await page.waitForTimeout(1500);
    row.caption = ((await page.evaluate(() => window.__caption?.()).catch(() => null)) ?? e.title).trim();
    const redo = !htmlOnly && (!only.length || only.includes(e.slug) || !existsSync(resolve(media, `${e.slug}.mp4`)));
    await page.goto(`${base}e/${e.slug}/?${new URLSearchParams({ thumb: '', ...(hero.params ?? {}) })}`);
    const ok = await page.waitForFunction(() => window.__export?.ready, null, { timeout: 120000 }).then(() => true, () => false);
    if (!ok) {
      log(`${e.slug}: no exportable, skipped`);
      await ctx.close();
      continue;
    }
    await page.evaluate(() => document.fonts.ready);
    const info = await page.evaluate(() => ({ loop: window.__export.loop, fps: window.__export.fps }));
    row.loop = info.loop;
    row.fps = info.fps;
    if (redo) {
      // Cover: the hero at rest, frame 0 (the gallery's rule for thumbnails).
      const jpg = await page.evaluate(async ({ size, t }) => {
        const c = window.__export.render(t, size);
        return c.toDataURL('image/jpeg', 0.86);
      }, { size: SIZE, t: 0 });
      writeFileSync(resolve(media, `${e.slug}.jpg`), Buffer.from(jpg.split(',')[1], 'base64'));
      // Video: whole loops of the hero, at least 8 s, at most MAX_SECONDS.
      const loop = info.loop || 0;
      const loops = loop > 0 ? Math.max(1, Math.ceil(8 / loop - 1e-6)) : 1;
      const seconds = loop > 0 && loop * loops > MAX_SECONDS ? MAX_SECONDS : undefined;
      row.seamless = !seconds;
      const name = `${e.slug}.mp4`;
      const dl = page.waitForEvent('download', { timeout: 600000 });
      const t0 = Date.now();
      await page.evaluate(({ size, loops, seconds, name, bitrate, t }) => import('/src/record.js').then((m) => m.video({ size, loops, seconds, name, bitrate, t0: t })), { size: SIZE, loops, seconds, name, bitrate: BITRATE, t: hero.t ?? 0 });
      await (await dl).saveAs(resolve(media, name));
      log(`${e.number} ${e.slug}: ${((statSync(resolve(media, name)).size) / 1e6).toFixed(1)} MB, ${((Date.now() - t0) / 1000).toFixed(0)} s to make${errors.length ? `, errors: ${errors.join(' | ')}` : ''}`);
    } else log(`${e.number} ${e.slug}: kept`);
    row.seamless ??= !(info.loop > 0 && info.loop * Math.max(1, Math.ceil(8 / info.loop - 1e-6)) > MAX_SECONDS);
    data.push(row);
    await ctx.close();
  }
} finally {
  await browser?.close();
  await server.close();
}

// How each piece is posted (profile/posts.json) and its views, from scripts/profile-sets.mjs.
const setsPath = resolve(media, 'sets.json');
const sets = existsSync(setsPath) ? JSON.parse(readFileSync(setsPath, 'utf8')) : {};
for (const row of data) {
  const s = sets[row.slug];
  row.views = (s?.views ?? []).map((v) => ({ ...v, image: `views/${row.slug}/${v.id}.jpg` }));
  row.alts = s?.alts ?? [];
  if (s?.post?.as === 'none') Object.assign(row, { post: 'none', postNote: s.post.note });
  else if (s?.post?.as === 'carousel') Object.assign(row, { post: 'carousel', ratio: s.post.ratio, slides: s.post.slides });
  else row.post = 'reel';
  if (!s) log(`${row.slug}: no views or carousel yet, run: node scripts/profile-sets.mjs ${row.slug}`);
}

// Pieces still being worked on (profile/drafts.json), with media from scripts/record-draft.mjs.
const drafts = JSON.parse(readFileSync(resolve(root, 'profile/drafts.json'), 'utf8')).drafts;
for (const d of drafts) {
  if (d.active === false) continue;
  const slides = d.slides ? Array.from({ length: d.slides }, (_, i) => ({ image: `${d.slug}-${i + 1}.jpg` })) : null;
  const have = slides ? slides.every((f) => existsSync(resolve(media, f.image))) : existsSync(resolve(media, `${d.slug}.mp4`));
  if (!have) log(`${d.slug}: no media yet, run: ${d.record}`);
  else data.push({ ...d, draft: true, post: slides ? 'carousel' : 'reel', ratio: slides ? 4 / 3 : null, slides, views: [], alts: [], updated: d.date, caption: d.title });
}
const built = new Date().toISOString();
const tpl = readFileSync(resolve(root, 'profile/template.html'), 'utf8');
writeFileSync(resolve(dist, 'index.html'), tpl.replace('/*DATA*/null', JSON.stringify({ built, pieces: data })));
log(`wrote ${resolve(dist, 'index.html')} with ${data.length} pieces`);

/** When the piece's own files last changed: the working tree if it has edits, else its last commit. */
function gitDate(slug) {
  try {
    const dirty = execFileSync('git', ['status', '--porcelain', '--', `e/${slug}`, `public/views/${slug}`], { cwd: root, encoding: 'utf8' }).trim();
    if (dirty) return new Date().toISOString().slice(0, 10);
    return execFileSync('git', ['log', '-1', '--format=%cs', '--', `e/${slug}`], { cwd: root, encoding: 'utf8' }).trim();
  } catch {
    return '';
  }
}
