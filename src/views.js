// Exports and the views gallery under each piece.
//
// Every export is made for Instagram at its best (src/record.js, SHAPES): a still is a 3:4 post,
// 1080 × 1440 PNG (the profile grid's tile); motion is a 9:16 reel, 1080 × 1920 H.264, or the
// same 3:4 post as video, of whole loops. A view is drawn in a hidden copy of the page opened at
// its own URL, frame by frame, so what is exported is exactly the view.
//
// public/views/<slug>/views.json lists the views; scripts/previews.mjs adds each one's card
// (<id>.jpg), its moving preview (<id>.mp4) and whether it moves (`moving`).
import { esc } from './ui.js';

const KINDS = { still: 'Still · 3:4 post, PNG', reel: 'Motion · 9:16 reel, MP4', motion: 'Motion · 3:4 post, MP4' };
const EXT = { still: 'png', reel: 'mp4', motion: 'mp4' };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const nn = (n) => String(n).padStart(2, '0');

/**
 * Opens the view in a hidden frame and resolves to its exporter, with `close()`. `base` is the
 * piece's page (its own directory by default: '' from the piece, './e/<slug>/' from home).
 */
export async function load(params, base = '') {
  const el = document.createElement('iframe');
  el.style.cssText = 'position:fixed;left:-9999px;top:0;width:450px;height:800px;border:0;';
  el.src = `${base}?${new URLSearchParams({ thumb: '', ...params })}`;
  document.body.append(el);
  for (let i = 0; i < 600 && !el.contentWindow?.__export?.ready; i++) await wait(100);
  const ex = el.contentWindow?.__export;
  if (!ex?.ready) {
    el.remove();
    throw new Error('the view did not load');
  }
  await el.contentWindow.document.fonts.ready;
  return { ex, close: () => el.remove() };
}

/** One view as a still, a reel or a moving post: resolves to { blob, name }. `cy` centres the 3:4 crop. */
export async function exportView(slug, v, kind, { name, cy, base, onProgress, download = true } = {}) {
  const rec = await import('./record.js');
  const { ex, close } = await load(v.params ?? {}, base);
  try {
    name = `${name ?? `${slug} ${v.id}`}${kind === 'reel' ? ' reel' : ''}.${EXT[kind]}`;
    if (kind === 'still') return await rec.still({ ex, cy, t: v.t ?? 0, name, download });
    // A view may set its own `bitrate` (bits/s) instead of the constant quality: for long, dense loops
    // (the Métro's 90 s of small moving type came to 2.5 GB at QP 16, past what one Blob can hold).
    const rate = v.bitrate ? { qp: null, bitrate: v.bitrate } : {};
    // A view may also set its own length in `seconds`, shorter than its whole loop (the Métro's 90 s
    // posted as 30 s, owner 2026-12-17): the file then ends where it is cut instead of looping round.
    return await rec.video({ ex, cy, t0: v.t ?? 0, name, download, shape: kind === 'reel' ? 'reel' : 'post', onProgress, ...rate, ...(v.seconds ? { seconds: v.seconds } : {}) });
  } finally {
    close();
  }
}

/**
 * An Export button that opens its choices: still always, motion when the view moves.
 * `run(kind, setLabel)` does the export.
 */
export function exportMenu({ label = 'Export', kinds, run }) {
  const wrap = document.createElement('span');
  wrap.className = 'x-export';
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.setAttribute('aria-expanded', 'false');
  const menu = document.createElement('span');
  menu.className = 'x-export-menu';
  menu.setAttribute('role', 'menu');
  menu.hidden = true;
  const item = (kind, text) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'menuitem');
    b.textContent = text;
    b.onclick = async () => {
      set(false);
      button.disabled = true;
      const setLabel = (s) => (button.textContent = s);
      try {
        await run(kind, setLabel);
        setLabel('Saved');
      } catch (e) {
        setLabel(`Couldn’t export: ${e.message}`);
      } finally {
        setTimeout(() => ((button.textContent = label), (button.disabled = false)), 2200);
      }
    };
    return b;
  };
  // `kinds` may be a function, read each time the menu opens.
  const set = (open) => {
    if (open) menu.replaceChildren(...Object.entries(typeof kinds === 'function' ? kinds() : kinds).map(([k, t]) => item(k, t)));
    menu.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    if (open) menu.querySelector('button')?.focus();
  };
  button.onclick = () => set(menu.hidden);
  wrap.addEventListener('keydown', (e) => e.key === 'Escape' && !menu.hidden && (e.stopPropagation(), set(false), button.focus()));
  document.addEventListener('pointerdown', (e) => !wrap.contains(e.target) && set(false));
  wrap.append(button, menu);
  return wrap;
}

const kindsFor = (v) => (v.moving === false ? { still: KINDS.still } : KINDS);
const W = 720, H = 960; // a card: the profile grid's 3:4 tile

/** Plays a card's preview only while it is on screen. */
const watcher = new IntersectionObserver(
  (entries) => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) {
        target.preload = 'auto';
        target.play().catch(() => {});
      } else target.pause();
    }
  },
  { rootMargin: '200px' },
);

/** A card's picture: its preview, moving, over its still; the still alone when it holds still. */
export function media(base, id, moving) {
  if (moving === false) return `<img src="${base}${id}.jpg" alt="" loading="lazy" width="${W}" height="${H}">`;
  return `<video src="${base}${id}.mp4" poster="${base}${id}.jpg" muted loop playsinline preload="none" width="${W}" height="${H}" aria-hidden="true"></video>`;
}

export const playWhenSeen = (root) => root.querySelectorAll('video').forEach((v) => watcher.observe(v));

/** The views gallery: a moving card per view with its own Export, and Export all at the top. */
export async function buildViews(main, slug, entry) {
  let set;
  try {
    const r = await fetch(`../../views/${slug}/views.json`);
    if (!r.ok) return;
    set = await r.json();
  } catch {
    return;
  }
  if (!set.views?.length) return;
  const views = set.views;
  const here = new URLSearchParams(location.search);
  const isHere = (v) => {
    const p = v.params ?? {};
    const keys = new Set([...Object.keys(p), ...[...here.keys()].filter((k) => k !== 'thumb')]);
    return [...keys].every((k) => String(p[k] ?? '') === (here.get(k) ?? ''));
  };
  const sec = document.createElement('section');
  sec.className = 'x-views';
  sec.setAttribute('aria-label', 'Views');
  sec.innerHTML = `<div class="x-views-top"><h2 class="x-views-head">Views</h2><span class="x-views-all"></span>
    <span class="x-views-note">Made for Instagram: stills as 3:4 posts (1080 × 1440 PNG, the grid's tile), motion as 9:16 reels (1080 × 1920) or 3:4 posts, H.264 at 25 Mbit/s in whole loops.</span></div>
    <ol class="x-views-grid"></ol>`;
  const grid = sec.querySelector('ol');
  const moving = views.filter((v) => v.moving !== false);

  // Export all: every view into one zip, in the gallery's order.
  sec.querySelector('.x-views-all').append(
    exportMenu({
      label: 'Export all',
      kinds: moving.length ? { still: 'Stills · 3:4 posts, PNG', reel: 'Motion · 9:16 reels, MP4', motion: 'Motion · 3:4 posts, MP4', both: 'Stills and reels' } : { still: 'Stills · 3:4 posts, PNG' },
      run: async (kind, setLabel) => {
        const { zipSync, strToU8 } = await import('fflate');
        const jobs = [];
        for (const [i, v] of views.entries()) {
          if (kind === 'still' || kind === 'both') jobs.push([v, 'still', i]);
          const k = kind === 'both' ? 'reel' : kind;
          if (k !== 'still' && v.moving !== false) jobs.push([v, k, i]);
        }
        const files = {};
        for (const [j, [v, k, i]] of jobs.entries()) {
          const step = `${j + 1} of ${jobs.length}`;
          setLabel(`Exporting ${step}…`);
          const { blob, name } = await exportView(slug, v, k, { name: `${nn(i + 1)} ${v.id}`, cy: set.cy, download: false, onProgress: (p) => setLabel(`Exporting ${step}, ${Math.round(p * 100)}%`) });
          files[name] = [new Uint8Array(await blob.arrayBuffer()), { level: 0 }];
        }
        const caption = window.__caption?.();
        if (caption) files['caption.txt'] = strToU8(caption.trim() + '\n');
        setLabel('Zipping…');
        const zip = zipSync(files);
        const what = { still: 'stills', reel: 'reels', motion: 'moving posts', both: 'stills and reels' }[kind];
        const { save } = await import('./record.js');
        save(new Blob([zip], { type: 'application/zip' }), `${entry.number ?? ''} ${slug}, ${what}.zip`.trim());
      },
    }),
  );

  for (const v of views) {
    const li = document.createElement('li');
    const href = `?${new URLSearchParams(v.params ?? {})}`;
    li.innerHTML = `<a class="x-view-card" href="${href}">
        ${media(`../../views/${slug}/`, v.id, v.moving)}
        <span class="x-view-name">${esc(v.label)}</span><span class="x-view-note">${esc(v.note ?? '')}</span></a>`;
    const actions = document.createElement('span');
    actions.className = 'x-view-actions';
    actions.append(exportMenu({ kinds: kindsFor(v), run: (kind, setLabel) => exportView(slug, v, kind, { cy: set.cy, onProgress: (p) => setLabel(`Exporting ${Math.round(p * 100)}%`) }) }));
    li.append(actions);
    if (isHere(v)) li.querySelector('a').setAttribute('aria-current', 'true');
    grid.append(li);
  }
  main.append(sec);
  playWhenSeen(sec);
}

/** The panel's Export: the view on screen now, from the page's own URL. */
export function currentExport(slug) {
  const params = Object.fromEntries([...new URLSearchParams(location.search)].filter(([k]) => k !== 'thumb'));
  const v = { id: Object.values(params).join('-') || 'hero', params };
  let cy;
  fetch(`../../views/${slug}/views.json`).then((r) => (r.ok ? r.json() : {})).then((s) => (cy = s.cy)).catch(() => {});
  return exportMenu({
    kinds: () => (window.__export?.loop > 0 ? KINDS : { still: KINDS.still }),
    run: (kind, setLabel) => exportView(slug, v, kind, { cy, onProgress: (p) => setLabel(`Exporting ${Math.round(p * 100)}%`) }),
  });
}
