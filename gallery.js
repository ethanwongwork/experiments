// The gallery: three places, one per question.
//   Feed     how the profile will look: the posts in order, newest first, each moving.
//   To post  everything that goes up, in posting order: the slides, the caption, the credits,
//            and Download all (the post's files and caption in one zip).
//   Studio   what is still being decided: each piece's options (views.json `explore`) and the
//            drafts, with Pick / Maybe / No and a note, saved to studio/picks.json.
// Selecting a post opens the viewer: the live piece at full size, its slides, caption and
// downloads; arrow keys move between slides and posts.
import experiments from './experiments.json';
import posts from './profile/posts.json';
import draftsFile from './profile/drafts.json';
import { esc } from './src/ui.js';
import { exportMenu, exportView, media, playWhenSeen } from './src/views.js';

const main = document.querySelector('main');
const tabs = document.querySelector('.g-tabs');
const nn = (n) => String(n).padStart(2, '0');

// ── Data ──
const pieces = experiments.filter((e) => !e.draft && Number.isInteger(e.number)).sort((a, b) => b.number - a.number);
const sets = {};
const setOf = (slug) =>
  (sets[slug] ??= fetch(`./views/${slug}/views.json`)
    .then((r) => (r.ok ? r.json() : { views: [] }))
    .catch(() => ({ views: [] })));

/** How a piece is posted (profile/posts.json): a reel of its hero unless it says carousel. */
function postOf(e, set) {
  const p = posts[e.slug] ?? {};
  if (p.post === false || !set.views?.length) return null;
  const byId = Object.fromEntries(set.views.map((v) => [v.id, v]));
  const carousel = p.as === 'carousel';
  const ids = carousel ? (p.slides ?? set.views.map((v) => v.id)) : [set.views[0].id];
  const slides = ids
    .map((id) => byId[id])
    .filter(Boolean)
    .map((v) => ({ ...v, params: { ...(v.params ?? {}), ...(p.params ?? {}) } }));
  return { e, carousel, slides, cy: set.cy };
}
const allPosts = async () => (await Promise.all(pieces.map(async (e) => postOf(e, await setOf(e.slug))))).filter(Boolean);

/** What each slide is downloaded as: a reel's hero is a 9:16 MP4; a carousel slide a 3:4 MP4 when it moves, else a PNG. */
const kindOf = (post, v) => (v.moving === false ? 'still' : post.carousel ? 'motion' : 'reel');
const formatLabel = (post) => (post.carousel ? `Carousel, ${post.slides.length} slides, 3:4` : 'Reel, 9:16');

// The caption lives on the piece's own page (its panel builds it): read it from a hidden copy.
const captions = {};
function captionOf(slug) {
  return (captions[slug] ??= new Promise((resolve) => {
    const el = document.createElement('iframe');
    el.style.cssText = 'position:fixed;left:-9999px;top:0;width:900px;height:800px;border:0;';
    el.src = `./e/${slug}/`;
    document.body.append(el);
    let n = 0;
    const tick = setInterval(() => {
      let c = null;
      try {
        c = el.contentWindow?.__caption;
      } catch {}
      if (c || ++n > 200) {
        clearInterval(tick);
        resolve(c ? String(c()).trim() : '');
        el.remove();
      }
    }, 100);
  }));
}

/** Typeface notes that block posting, read from the colophon. */
function licence(e) {
  const type = (e.colophon ?? []).filter(([k]) => /type/i.test(k)).map(([, v]) => v).join(' ');
  if (/trial/i.test(type)) return 'Uses a trial typeface: license it (or use the fallback) before posting.';
  if (/personal use/i.test(type)) return 'Uses a free-for-personal-use typeface: posting needs the commercial license.';
  return '';
}

// ── The studio's record (studio/*.json, through the dev server) ──
const store = {
  async get(name) {
    try {
      return await (await fetch(`/__studio/${name}`)).json();
    } catch {
      return {};
    }
  },
  put: (name, data) => fetch(`/__studio/${name}`, { method: 'POST', body: JSON.stringify(data) }),
};

// ── Downloads ──
async function downloadPost(post, setLabel) {
  const { zipSync, strToU8 } = await import('fflate');
  const { save } = await import('./src/record.js');
  const files = {};
  const base = `./e/${post.e.slug}/`;
  for (const [i, v] of post.slides.entries()) {
    const step = `${i + 1} of ${post.slides.length}`;
    setLabel(`Exporting ${step}…`);
    const { blob, name } = await exportView(post.e.slug, v, kindOf(post, v), { base, cy: post.cy, download: false, name: `${nn(i + 1)} ${v.id}`, onProgress: (p) => setLabel(`Exporting ${step}, ${Math.round(p * 100)}%`) });
    files[name] = [new Uint8Array(await blob.arrayBuffer()), { level: 0 }];
  }
  setLabel('Reading the caption…');
  const caption = await captionOf(post.e.slug);
  if (caption) files['caption.txt'] = strToU8(caption + '\n');
  const credits = (post.e.colophon ?? []).map(([k, v]) => `${k}: ${v}`).join('\n');
  if (credits) files['credits.txt'] = strToU8(credits + '\n');
  setLabel('Zipping…');
  save(new Blob([zipSync(files)], { type: 'application/zip' }), `${post.e.number} ${post.e.slug}, ${post.carousel ? 'carousel' : 'reel'}.zip`);
}

const button = (text, onclick) => Object.assign(document.createElement('button'), { type: 'button', textContent: text, onclick });

/** A button that runs a long job and shows its progress in its own label. */
function jobButton(text, job) {
  const b = button(text, async () => {
    b.disabled = true;
    try {
      await job((s) => (b.textContent = s));
      b.textContent = 'Saved';
    } catch (e) {
      b.textContent = `Couldn’t: ${e.message}`;
    } finally {
      setTimeout(() => ((b.textContent = text), (b.disabled = false)), 2400);
    }
  });
  return b;
}

async function copyText(btn, text, label) {
  try {
    await navigator.clipboard.writeText(text);
    btn.textContent = 'Copied';
  } catch {
    btn.textContent = 'Couldn’t copy';
  }
  setTimeout(() => (btn.textContent = label), 1500);
}

// ── Feed ──
async function feed() {
  const list = await allPosts();
  const posted = await store.get('posted');
  main.innerHTML = `<section class="g-feed" aria-label="Profile">
      <header class="g-profile">
        <img class="g-avatar" src="./profile/media/avatar.jpg" alt="" width="77" height="77">
        <div><b>aaeereeaa</b><span>${list.length} posts · ${Object.keys(posted).length} posted</span><span class="g-soft">design</span></div>
      </header>
      <ol class="grid g-grid"></ol>
    </section>`;
  const grid = main.querySelector('.g-grid');
  for (const [i, post] of list.entries()) {
    const li = document.createElement('li');
    const hero = post.slides[0];
    li.innerHTML = `<button type="button" class="g-tile" aria-label="${esc(`${post.e.number}, ${post.e.title}`)}">
        ${media(`./views/${post.e.slug}/`, hero.id, hero.moving)}
        <span class="g-badge">${post.carousel ? `1/${post.slides.length}` : 'Reel'}</span>
        ${posted[post.e.slug] ? '<span class="g-up">Posted</span>' : ''}
      </button>`;
    li.querySelector('button').onclick = () => viewer(list, i);
    grid.append(li);
  }
  playWhenSeen(grid);
}

// ── To post ──
async function toPost() {
  const list = (await allPosts()).slice().sort((a, b) => a.e.number - b.e.number);
  const posted = await store.get('posted');
  main.innerHTML = `<section class="g-queue" aria-label="To post">
      <p class="g-lede">In posting order, oldest first, so the newest ends up first on the profile. Files are made for Instagram: stills 3:4 at 1080 × 1440 PNG; motion as 9:16 reels or 3:4, 1080 wide, H.264 at 25 Mbit/s.</p>
      <ol class="g-rows"></ol>
    </section>`;
  const rows = main.querySelector('.g-rows');
  for (const [i, post] of list.entries()) {
    const e = post.e;
    const li = document.createElement('li');
    li.className = 'g-row';
    li.innerHTML = `<div class="g-row-head">
        <span class="g-num">${e.number}</span>
        <span class="g-row-title"><b>${esc(e.title)}</b><span class="g-soft">${esc(formatLabel(post))}</span></span>
        <label class="g-done"><input type="checkbox" ${posted[e.slug] ? 'checked' : ''}> Posted</label>
      </div>
      <ol class="g-slides"></ol>
      <div class="g-row-body">
        <pre class="g-caption g-soft">Reading the caption…</pre>
        <div><dl class="g-info"></dl><div class="g-actions"></div></div>
      </div>`;
    const strip = li.querySelector('.g-slides');
    for (const [j, v] of post.slides.entries()) {
      const s = document.createElement('li');
      s.innerHTML = `<button type="button" class="g-tile" aria-label="${esc(`Slide ${j + 1}, ${v.label}`)}">${media(`./views/${e.slug}/`, v.id, v.moving)}<span class="g-badge">${j + 1}</span></button>`;
      s.querySelector('button').onclick = () => viewer(list, i, j);
      strip.append(s);
    }
    const kinds = post.slides.map((v) => kindOf(post, v));
    const pngs = kinds.filter((k) => k === 'still').length;
    const info = [
      ['Files', [pngs && `${pngs} PNG`, kinds.length - pngs && `${kinds.length - pngs} MP4`].filter(Boolean).join(', ') + ', caption, credits'],
      ...(e.colophon ?? []).filter(([k]) => /type|copy/i.test(k)),
    ];
    const warn = licence(e);
    li.querySelector('.g-info').innerHTML = info.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('') + (warn ? `<div class="g-warn"><dt>Before posting</dt><dd>${esc(warn)}</dd></div>` : '');
    const actions = li.querySelector('.g-actions');
    const copy = button('Copy caption', async () => copyText(copy, await captionOf(e.slug), 'Copy caption'));
    actions.append(jobButton('Download all', (set) => downloadPost(post, set)), copy, button('Open', () => viewer(list, i)));
    li.querySelector('input').onchange = async (ev) => {
      const now = await store.get('posted');
      if (ev.target.checked) now[e.slug] = new Date().toISOString().slice(0, 10);
      else delete now[e.slug];
      store.put('posted', now);
    };
    rows.append(li);
    const pre = li.querySelector('.g-caption');
    captionOf(e.slug).then((c) => ((pre.textContent = c || 'No caption yet.'), pre.classList.toggle('g-soft', !c)));
  }
  playWhenSeen(rows);
}

// ── Studio ──
async function studio() {
  const picks = await store.get('picks');
  const groups = [];
  for (const e of experiments.filter((x) => !x.archived)) {
    const set = await setOf(e.slug);
    if (set.explore?.length) groups.push({ e, items: set.explore, what: 'Options' });
    else if (e.draft && set.views?.length) groups.push({ e, items: set.views, what: 'Draft' });
  }
  const drafts = draftsFile.drafts.filter((d) => d.active !== false && !experiments.some((e) => e.slug === d.slug));
  main.innerHTML = `<section class="g-studio" aria-label="Studio">
      <p class="g-lede">What is still being decided. Mark each option Pick, Maybe or No, with a note if you like; it is saved to studio/picks.json for the next round. Once a piece's choices are made it moves to To post.</p>
    </section>`;
  const root = main.querySelector('.g-studio');
  const save = () => store.put('picks', picks);
  const verdictHTML = (cur) =>
    `<div class="g-verdict" role="group" aria-label="Verdict">${['Pick', 'Maybe', 'No'].map((k) => `<button type="button" aria-pressed="${cur.verdict === k.toLowerCase()}" data-v="${k.toLowerCase()}">${k}</button>`).join('')}</div>`;
  for (const g of groups) {
    const sec = document.createElement('section');
    sec.className = 'g-group';
    sec.innerHTML = `<h2>${g.e.number != null ? `${g.e.number} ` : ''}${esc(g.e.title)} <span class="g-soft">${g.what}, ${g.items.length}</span></h2><ol class="g-options"></ol>`;
    const ol = sec.querySelector('ol');
    for (const v of g.items) {
      const key = `${g.e.slug}/${v.id}`;
      const li = document.createElement('li');
      li.className = 'g-option';
      li.innerHTML = `<a class="g-tile" href="./e/${g.e.slug}/?${new URLSearchParams(v.params ?? {})}">${media(`./views/${g.e.slug}/`, v.id, v.moving)}</a>
        <div class="g-option-body"><b>${esc(v.label)}</b><span class="g-soft">${esc(v.note ?? '')}</span>
          ${verdictHTML(picks[key] ?? {})}
          <input class="g-note" placeholder="Note" aria-label="Note on ${esc(v.label)}" value="${esc(picks[key]?.note ?? '')}"></div>`;
      for (const b of li.querySelectorAll('[data-v]'))
        b.onclick = () => {
          const next = picks[key]?.verdict === b.dataset.v ? undefined : b.dataset.v;
          picks[key] = { ...picks[key], verdict: next, at: new Date().toISOString() };
          for (const o of li.querySelectorAll('[data-v]')) o.setAttribute('aria-pressed', String(o.dataset.v === next));
          save();
        };
      li.querySelector('.g-note').onchange = (ev) => {
        picks[key] = { ...picks[key], note: ev.target.value, at: new Date().toISOString() };
        save();
      };
      ol.append(li);
    }
    root.append(sec);
  }
  if (drafts.length) {
    const sec = document.createElement('section');
    sec.className = 'g-group';
    sec.innerHTML = `<h2>Drafts outside the gallery <span class="g-soft">${drafts.length}</span></h2><ol class="g-options"></ol>`;
    sec.querySelector('ol').innerHTML = drafts
      .map((d) => `<li class="g-option"><a class="g-tile" href="./${d.href}"><img src="./thumbs/drafts/${d.slug}.jpg" alt="" loading="lazy" width="720" height="960"></a><div class="g-option-body"><b>${esc(d.title)}</b><span class="g-soft">${esc(d.status ?? '')}</span></div></li>`)
      .join('');
    root.append(sec);
  }
  if (!groups.length && !drafts.length) root.insertAdjacentHTML('beforeend', '<p>Nothing to decide right now.</p>');
  playWhenSeen(root);
}

// ── The viewer: one post, full size, the live piece ──
function viewer(list, i, j = 0) {
  const box = document.createElement('dialog');
  box.className = 'g-viewer ui';
  document.body.append(box);
  let post;
  const show = () => {
    post = list[i];
    const slide = post.slides[j];
    const e = post.e;
    box.innerHTML = `<div class="g-stage">
        <div class="g-frame ${post.carousel ? 'is-post' : 'is-reel'}"><iframe tabindex="-1" title="${esc(slide.label)}" src="./e/${e.slug}/?${new URLSearchParams({ bare: '', ...slide.params })}"></iframe></div>
        ${post.slides.length > 1 ? `<button type="button" class="g-prev" aria-label="Previous slide">‹</button><button type="button" class="g-next" aria-label="Next slide">›</button><ol class="g-dots" aria-hidden="true">${post.slides.map((_, k) => `<li ${k === j ? 'class="is-on"' : ''}></li>`).join('')}</ol>` : ''}
      </div>
      <aside class="g-side">
        <div class="g-side-head"><span class="g-num">${e.number}</span><button type="button" class="g-close">Close</button></div>
        <b>${esc(e.title)}</b>
        <span class="g-soft">${esc(formatLabel(post))}${post.slides.length > 1 ? ` · ${j + 1} of ${post.slides.length}, ${esc(slide.label)}` : ''}</span>
        <p class="g-soft">${esc(slide.note ?? '')}</p>
        <div class="g-actions"></div>
        <pre class="g-caption g-soft">Reading the caption…</pre>
        <p class="g-soft">← → slides · ↑ ↓ posts · Esc closes</p>
      </aside>`;
    const kinds = slide.moving === false ? { still: 'Still · 3:4 post, PNG' } : { still: 'Still · 3:4 post, PNG', reel: 'Motion · 9:16 reel, MP4', motion: 'Motion · 3:4 post, MP4' };
    const copy = button('Copy caption', async () => copyText(copy, await captionOf(e.slug), 'Copy caption'));
    box.querySelector('.g-actions').append(
      exportMenu({ label: 'Export this slide', kinds, run: (kind, set) => exportView(e.slug, slide, kind, { base: `./e/${e.slug}/`, cy: post.cy, onProgress: (p) => set(`Exporting ${Math.round(p * 100)}%`) }) }),
      jobButton('Download all', (set) => downloadPost(post, set)),
      copy,
      Object.assign(document.createElement('a'), { href: `./e/${e.slug}/?${new URLSearchParams(slide.params)}`, textContent: 'Open the piece' }),
    );
    captionOf(e.slug).then((c) => {
      const pre = box.querySelector('.g-caption');
      if (pre && post.e === e) (pre.textContent = c || 'No caption yet.'), pre.classList.toggle('g-soft', !c);
    });
    box.querySelector('.g-close').onclick = () => box.close();
    box.querySelector('.g-prev')?.addEventListener('click', () => go(0, -1));
    box.querySelector('.g-next')?.addEventListener('click', () => go(0, 1));
  };
  const go = (dp, ds) => {
    if (dp) (i = (i + dp + list.length) % list.length), (j = 0);
    if (ds) j = (j + ds + post.slides.length) % post.slides.length;
    show();
  };
  // Keys on the window, so they work wherever focus is (the piece's frame never takes it).
  const onKey = (ev) => {
    if (ev.target.closest?.('input, textarea, .x-export-menu')) return;
    const k = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[ev.key];
    if (k) ev.preventDefault(), go(...k);
  };
  addEventListener('keydown', onKey);
  box.addEventListener('click', (ev) => ev.target === box && box.close());
  box.addEventListener('close', () => (removeEventListener('keydown', onKey), box.remove()));
  show();
  box.showModal();
}

// ── Routing: #feed (default), #post, #studio ──
const ROUTES = { feed, post: toPost, studio };
async function route() {
  const name = location.hash.slice(1);
  const key = ROUTES[name] ? name : 'feed';
  for (const a of tabs.querySelectorAll('a')) a.toggleAttribute('aria-current', a.dataset.tab === key);
  await ROUTES[key]();
}
addEventListener('hashchange', route);
route();
