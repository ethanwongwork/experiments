// Builds the media for the profile preview's gallery view and its carousel posts:
//
//   node scripts/profile-sets.mjs                 every gallery piece
//   node scripts/profile-sets.mjs torus-numbers   only these
//   node scripts/profile-sets.mjs --stills-only   skip the videos
//
// For every piece in the gallery, every view in public/views/<slug>/views.json as a 540 x 960
// still (profile/dist/media/views/<slug>/<id>.jpg). For every post in profile/posts.json that
// is a carousel, each slide cut to the post's ratio at 720 px wide: a JPEG, and an MP4 when
// the slide moves (profile/dist/media/sets/<slug>/<id>.jpg/.mp4); for every 'alts' reel made of
// parts, the parts back to back in one 9:16 MP4. Area Cross also gives the profile picture
// (media/avatar.jpg). Writes media/sets.json, which scripts/profile.mjs reads.
import { createServer } from 'vite';
import { chromium } from 'playwright-core';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const stillsOnly = process.argv.includes('--stills-only');
const media = resolve(root, 'profile/dist/media');
const registry = JSON.parse(readFileSync(resolve(root, 'experiments.json'), 'utf8'));
const posts = JSON.parse(readFileSync(resolve(root, 'profile/posts.json'), 'utf8'));
const pieces = registry.filter((e) => !e.draft && !e.archived && Number.isInteger(e.number)).sort((a, b) => a.number - b.number);
const setsPath = resolve(media, 'sets.json');
const sets = existsSync(setsPath) ? JSON.parse(readFileSync(setsPath, 'utf8')) : {};
const SLIDE = 720, BITRATE = 2.5e6, MIN_SECONDS = 6, MAX_SECONDS = 12;
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const viewsOf = (slug) => {
  const p = resolve(root, 'public/views', slug, 'views.json');
  return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')).views : [{ id: 'hero', label: 'Hero', params: {}, video: true }];
};
const b64 = (d) => Buffer.from(d.split(',')[1], 'base64');

const browsers = [process.env.CHROME_PATH, '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
const server = await createServer({ root, configFile: resolve(root, 'vite.config.js'), server: { port: 5380, strictPort: false }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls.local[0];
const launch = () => chromium.launch({ executablePath: browsers.find((p) => existsSync(p)), headless: true, args: ['--guest', '--disable-features=msImplicitSignin', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-scrollbars', '--force-color-profile=srgb'] });
const urlOf = (slug, v) => `${base}e/${slug}/?${new URLSearchParams({ thumb: '', ...(v.params ?? {}) })}`;

let browser = null;
try {
  for (const e of pieces) {
    if (only.length && !only.includes(e.slug)) continue;
    const views = viewsOf(e.slug);
    const post = posts[e.slug] ?? {};
    const out = { views: [], post: null, alts: [] };
    mkdirSync(resolve(media, 'views', e.slug), { recursive: true });
    mkdirSync(resolve(media, 'sets', e.slug), { recursive: true });
    await browser?.close();
    browser = await launch();
    const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 450, height: 800 } });
    const errors = [];
    let page = null;
    // A fresh page for each view: a 3D piece's GPU memory can run out over many recordings.
    const fresh = async () => {
      await page?.close();
      page = await ctx.newPage();
      page.on('pageerror', (err) => errors.push(err.message));
    };
    await fresh();
    const open = async (v) => {
      await fresh();
      await page.goto(urlOf(e.slug, v));
      await page.waitForFunction(() => window.__export?.ready, null, { timeout: 120000 });
      await page.evaluate(() => document.fonts.ready);
    };
    const slideIds = post.as === 'carousel' ? post.slides : [];
    if (only.length && !stillsOnly) for (const f of ['views', 'sets']) for (const old of existsSync(resolve(media, f, e.slug)) ? readdirSync(resolve(media, f, e.slug)) : []) rmSync(resolve(media, f, e.slug, old));
    for (const v of views) {
      await open(v);
      const slide = slideIds.includes(v.id);
      // A post with its own params (format: 'post') draws its slides in that frame: open the
      // view again with them, and cut nothing when the frame is already the post's shape.
      const own = slide && post.params;
      const r = await page.evaluate(
        async ({ v, cut, ratio, cy }) => {
          const { frame, cropTo } = await import('/src/record.js');
          const shrink = (c, w) => {
            const s = Object.assign(document.createElement('canvas'), { width: w, height: Math.round((c.height / c.width) * w) });
            const g = s.getContext('2d');
            g.imageSmoothingQuality = 'high';
            g.drawImage(c, 0, 0, s.width, s.height);
            return s;
          };
          const full = frame(v.t ?? 0, 1080, { zoom: v.zoom, focus: v.focus });
          return {
            still: shrink(full, 540).toDataURL('image/jpeg', 0.86),
            cut: cut ? shrink(cropTo(full, ratio, v.zoom ? 0.5 : cy), 720).toDataURL('image/jpeg', 0.88) : null,
            loop: window.__export.loop,
          };
        },
        { v, cut: slide && !own, ratio: post.ratio, cy: post.cy ?? 0.5 },
      );
      writeFileSync(resolve(media, 'views', e.slug, `${v.id}.jpg`), b64(r.still));
      out.views.push({ id: v.id, label: v.label ?? v.id, note: v.note ?? '', zoom: v.zoom ?? null, video: !!v.video });
      if (!slide) continue;
      if (own) {
        await open({ ...v, params: { ...(v.params ?? {}), ...post.params } });
        r.cut = await page.evaluate(
          async ({ v, ratio }) => {
            const { frame, cropTo } = await import('/src/record.js');
            const full = cropTo(frame(v.t ?? 0, 720, { zoom: v.zoom, focus: v.focus }), ratio, 0.5);
            return full.toDataURL('image/jpeg', 0.88);
          },
          { v, ratio: post.ratio },
        );
      }
      writeFileSync(resolve(media, 'sets', e.slug, `${v.id}.jpg`), b64(r.cut));
      const moving = (post.allVideo || v.video) && r.loop > 0;
      if (moving && !stillsOnly) {
        const loops = Math.max(1, Math.ceil((post.seconds ?? MIN_SECONDS) / r.loop - 1e-6));
        const seconds = post.seconds ?? (r.loop * loops > MAX_SECONDS ? MAX_SECONDS : undefined);
        const name = `${v.id}.mp4`;
        const dl = page.waitForEvent('download', { timeout: 600000 });
        await page.evaluate(
          ({ size, loops, seconds, name, bitrate, v, ratio, cy }) => import('/src/record.js').then((m) => m.video({ size, loops, seconds, name, bitrate, t0: v.t ?? 0, zoom: v.zoom, focus: v.focus, ratio, cy: v.zoom ? 0.5 : cy })),
          { size: SLIDE, loops, seconds, name, bitrate: BITRATE, v, ratio: post.ratio, cy: own ? 0.5 : (post.cy ?? 0.5) },
        );
        await (await dl).saveAs(resolve(media, 'sets', e.slug, name));
        log(`${e.slug} ${v.id}: slide video`);
      }
    }
    if (post.as === 'carousel') {
      out.post = {
        as: 'carousel',
        ratio: post.ratio,
        slides: post.slides.map((id) => {
          const v = views.find((x) => x.id === id);
          const mp4 = `sets/${e.slug}/${id}.mp4`;
          return { id, label: v?.label ?? id, image: `sets/${e.slug}/${id}.jpg`, video: existsSync(resolve(media, mp4)) && (post.allVideo || v?.video) ? mp4 : null };
        }),
      };
    }
    // Other ways to post the piece: a reel of several views back to back.
    for (const alt of post.alts ?? []) {
      const name = `${alt.id}.mp4`;
      if (!stillsOnly) {
        await fresh();
        await page.goto(`${base}e/${e.slug}/?thumb`);
        const dl = page.waitForEvent('download', { timeout: 600000 });
        const cover = await page.evaluate(
          async ({ urls, seconds, name }) => {
            const frames = await Promise.all(
              urls.map(
                (u) =>
                  new Promise((res, rej) => {
                    const f = Object.assign(document.createElement('iframe'), { src: u, width: 450, height: 800 });
                    f.style.cssText = 'position:fixed;left:-2000px;top:0';
                    document.body.append(f);
                    const t0 = performance.now();
                    const wait = () => (f.contentWindow?.__export?.ready ? res(f.contentWindow.__export) : performance.now() - t0 > 120000 ? rej(new Error('not ready: ' + u)) : setTimeout(wait, 100));
                    wait();
                  }),
              ),
            );
            const m = await import('/src/record.js');
            const c = frames[0].render(0, 720);
            await m.sequence({ parts: frames.map((ex) => ({ ex, seconds })), size: 720, fps: 30, bitrate: 3.5e6, name });
            return c.toDataURL('image/jpeg', 0.86);
          },
          { urls: alt.parts.map((id) => urlOf(e.slug, views.find((x) => x.id === id) ?? { params: {} })), seconds: alt.seconds, name },
        );
        await (await dl).saveAs(resolve(media, 'sets', e.slug, name));
        writeFileSync(resolve(media, 'sets', e.slug, `${alt.id}.jpg`), b64(cover));
        log(`${e.slug} ${alt.id}: ${alt.parts.length} parts in one reel`);
      }
      out.alts.push({ id: alt.id, as: alt.as, label: alt.label, video: `sets/${e.slug}/${name}`, image: `sets/${e.slug}/${alt.id}.jpg`, parts: alt.parts });
    }
    if (e.slug === 'area-cross') {
      await page.goto(`${base}e/${e.slug}/?thumb`);
      await page.waitForFunction(() => window.__avatar && window.__export?.ready, null, { timeout: 60000 });
      await page.evaluate(() => document.fonts.ready);
      writeFileSync(resolve(media, 'avatar.jpg'), b64(await page.evaluate(() => window.__avatar(540))));
      log('area-cross: profile picture');
    }
    if (post.post === false) out.post = { as: 'none', note: post.note };
    sets[e.slug] = out;
    log(`${e.number} ${e.slug}: ${out.views.length} views${errors.length ? `, errors: ${errors.join(' | ')}` : ''}`);
    await ctx.close();
    writeFileSync(setsPath, JSON.stringify(sets, null, 1));
  }
} finally {
  await browser?.close();
  await server.close();
}
log(`wrote ${setsPath}`);
