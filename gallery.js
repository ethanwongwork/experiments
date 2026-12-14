// The gallery: two places.
//   Feed      how the profile will look: the posts in order, newest first, each moving.
//   Projects  every project: its post (approved versions, order, format) above every version
//             made for it; a version opens a popup with a feedback box and Approve.
// Selecting a post opens the viewer: the live piece at full size, its slides and caption, and
// the three things posting takes: Download (the files, as Instagram wants them), Copy caption,
// Posted. Arrow keys move between slides and posts.
import experiments from './experiments.json';
import postsFile from './profile/posts.json';
import draftsFile from './profile/drafts.json';
import { esc } from './src/ui.js';
import { exportView, media, playWhenSeen } from './src/views.js';

const main = document.querySelector('main');
const tabs = document.querySelector('.g-tabs');
const nn = (n) => String(n).padStart(2, '0');

// ── Data ──
const pieces = experiments.filter((e) => !e.draft && !e.archived && Number.isInteger(e.number)).sort((a, b) => b.number - a.number);
const sets = {};
const setOf = (slug) =>
  (sets[slug] ??= fetch(`./views/${slug}/views.json`)
    .then((r) => (r.ok ? r.json() : { views: [] }))
    .catch(() => ({ views: [] })));

// How each piece is posted (profile/posts.json): `as` reel (default), carousel or single, and
// `slides`, the approved versions in order (the first is the main one). Read live from the dev
// server, so Approve and reordering in Projects show at once; the build uses the file as imported.
let posts = postsFile;

/** The approved versions of a piece, in order. */
function approvedOf(slug, set) {
  // Only what was approved: nothing is posted, or downloaded, until it is.
  return (posts[slug]?.slides ?? []).slice();
}

/** What goes up: a reel or single image of the main version, or a carousel of all of them. */
function postOf(e, set) {
  const p = posts[e.slug] ?? {};
  if (p.post === false || !set.views?.length) return null;
  const byId = Object.fromEntries([...(set.explore ?? []), ...set.views].map((v) => [v.id, v]));
  const as = p.as ?? 'reel';
  const carousel = as === 'carousel';
  const ids = approvedOf(e.slug, set).filter((id) => byId[id]);
  const slides = (carousel ? ids : ids.slice(0, 1)).map((id) => ({ ...byId[id], params: { ...(byId[id].params ?? {}), ...(p.params ?? {}) } }));
  return slides.length ? { e, as, carousel, single: as === 'single', slides, cy: set.cy } : null;
}
const allPosts = async () => (await Promise.all(pieces.map(async (e) => postOf(e, await setOf(e.slug))))).filter(Boolean);

/** What each slide is posted as: a reel's hero is a 9:16 MP4; a carousel slide a 3:4 MP4 when it moves, else a PNG. */
const kindOf = (post, v) => (v.moving === false || post.single ? 'still' : post.carousel ? 'motion' : 'reel');
const formatLabel = (post) => (post.carousel ? `Carousel · ${post.slides.length} slides` : post.single ? 'Single image' : 'Reel');
/** The files a post is made of, in words: what Download saves. */
function filesLabel(post) {
  if (!post.carousel) return post.single ? '1080 × 1440 PNG' : '1080 × 1920 MP4';
  const videos = post.slides.filter((v) => kindOf(post, v) === 'motion').length, stills = post.slides.length - videos;
  return `1080 × 1440 · ${[videos && `${videos} MP4`, stills && `${stills} PNG`].filter(Boolean).join(', ')}`;
}
/** The post's folder (and zip) name, and each slide's file name without its extension. */
const folderOf = (post) => `${nn(post.e.number)} ${post.e.slug}`;
const fileOf = (post, i) => (post.carousel ? `${nn(i + 1)} ${post.slides[i].id}` : post.e.slug);

// The caption lives on the piece's own page (its panel builds it): read it from a hidden copy.
const captions = {};
const captionText = {}; // the ones read so far, for a copy that cannot wait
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
        resolve((captionText[slug] = c ? String(c()).trim() : ''));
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
// A post is saved as exactly what goes up, in order, with its caption beside it: in dev into
// exports/instagram/<post>/ in the experiments folder (vite.config.js, postFolder), which then opens in Finder ready
// to drag to Instagram or AirDrop; in a build, as one zip.
async function sinkFor(name) {
  if (import.meta.env.DEV) {
    const q = (o) => new URLSearchParams({ dir: name, ...o });
    const call = async (path, body) => {
      const r = await fetch(`/__post/${path}`, { method: 'POST', body });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? 'the folder could not be written');
    };
    await call(`begin?${q()}`);
    return { add: (file, blob) => call(`file?${q({ name: file })}`, blob), done: () => call(`reveal?${q()}`).then(() => 'Saved · opened in Finder') };
  }
  const [{ zipSync }, { save }] = await Promise.all([import('fflate'), import('./src/record.js')]);
  const files = {};
  return {
    add: async (file, blob) => void (files[file] = [new Uint8Array(await blob.arrayBuffer()), { level: 0 }]),
    done: () => (save(new Blob([zipSync(files)], { type: 'application/zip' }), `${name}.zip`), 'Saved'),
  };
}

async function downloadPost(post, setLabel) {
  const sink = await sinkFor(folderOf(post));
  const base = `./e/${post.e.slug}/`;
  for (const [i, v] of post.slides.entries()) {
    const step = post.slides.length > 1 ? `Making ${i + 1} of ${post.slides.length}` : 'Making it';
    setLabel(`${step}…`);
    const { blob, name } = await exportView(post.e.slug, v, kindOf(post, v), { base, cy: post.cy, download: false, name: fileOf(post, i), onProgress: (p) => setLabel(`${step} · ${Math.round(p * 100)}%`) });
    await sink.add(name, blob);
  }
  const caption = await captionOf(post.e.slug);
  if (caption) await sink.add('caption.txt', new Blob([caption + '\n'], { type: 'text/plain' }));
  return sink.done();
}

/** One slide alone, as the post would carry it, straight to the browser's downloads. */
const downloadSlide = (post, i, setLabel) =>
  exportView(post.e.slug, post.slides[i], kindOf(post, post.slides[i]), { base: `./e/${post.e.slug}/`, cy: post.cy, name: `${post.e.slug} ${fileOf(post, i)}`, onProgress: (p) => setLabel(`Making it · ${Math.round(p * 100)}%`) });

const button = (text, onclick) => Object.assign(document.createElement('button'), { type: 'button', textContent: text, onclick });

/** A button that runs a long job and shows its progress in its own label; the job may return its last word. */
function jobButton(text, job) {
  const b = button(text, async () => {
    b.disabled = true;
    try {
      b.textContent = (await job((s) => (b.textContent = s))) || 'Saved';
    } catch (e) {
      b.textContent = `Couldn’t: ${e.message}`;
    } finally {
      setTimeout(() => ((b.textContent = text), (b.disabled = false)), 3000);
    }
  });
  return b;
}

/** Copy caption. The text is handed over as a promise, so the click still counts while it is read. */
function captionButton(slug) {
  const label = 'Copy caption';
  const b = button(label, async () => {
    const text = captionOf(slug);
    try {
      if (window.ClipboardItem && navigator.clipboard.write) await navigator.clipboard.write([new ClipboardItem({ 'text/plain': text.then((t) => new Blob([t], { type: 'text/plain' })) })]);
      else await navigator.clipboard.writeText(await text);
      b.textContent = 'Copied';
    } catch {
      // Where the clipboard API is refused (an embedded browser), the old way, with the text in hand.
      const t = Object.assign(document.createElement('textarea'), { value: captionText[slug] ?? '' });
      (b.closest('dialog') ?? document.body).append(t);
      t.select();
      b.textContent = t.value && document.execCommand('copy') ? 'Copied' : 'Couldn’t copy';
      t.remove();
      b.focus();
    }
    setTimeout(() => (b.textContent = label), 1500);
  });
  b.onpointerenter = b.onfocus = () => void captionOf(slug); // read it ahead of the click
  return b;
}

/** The Posted mark (studio/posted.json): ticking it stamps today's date. */
function postedCheck(slug, posted, onChange) {
  const el = Object.assign(document.createElement('label'), { className: 'g-check', innerHTML: `<input type="checkbox" ${posted[slug] ? 'checked' : ''}> Posted` });
  el.querySelector('input').onchange = async (ev) => {
    const now = await store.get('posted');
    if (ev.target.checked) now[slug] = new Date().toISOString().slice(0, 10);
    else delete now[slug];
    for (const k of Object.keys(posted)) delete posted[k];
    Object.assign(posted, now);
    await store.put('posted', now);
    onChange?.();
  };
  return el;
}

/** Everything it takes to put a post up, the same in Projects and the viewer: files, caption, posted. */
function postActions(post, posted, onPosted) {
  const dl = jobButton('Download', (set) => downloadPost(post, set));
  dl.className = 'g-primary';
  const copy = captionButton(post.e.slug);
  copy.className = 'g-secondary';
  const out = [dl, copy, postedCheck(post.e.slug, posted, onPosted)];
  const warn = licence(post.e);
  if (warn) out.push(Object.assign(document.createElement('span'), { className: 'g-warn-text', textContent: warn }));
  return out;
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
        <span class="g-badge">${post.carousel ? `1/${post.slides.length}` : post.single ? 'Image' : 'Reel'}</span>
        ${posted[post.e.slug] ? '<span class="g-up">Posted</span>' : ''}
      </button>`;
    li.querySelector('button').onclick = () => viewer(list, i, posted, () => main.querySelector('.g-feed') && feed());
    grid.append(li);
  }
  playWhenSeen(grid);
}

// ── Projects ──
// One place for everything being made. Each project shows its post (the approved versions, in
// order, and the format: reel, carousel or single image) above every version made for it. A
// version opens a popup: the version live, one big box for feedback, and Approve, which puts it in
// the post. Feedback saves as you type to studio/picks.json (`<slug>/<view id>` → note); the next
// round writes `reply` and `applied` back to say what was done. The post is profile/posts.json.
const FORMATS = [
  ['reel', 'Reel'],
  ['carousel', 'Carousel'],
  ['single', 'Single image'],
];
const formatHint = { reel: 'A 9:16 reel of the first', carousel: '3:4 slides, in this order', single: 'A 3:4 still of the first' };

let postsTimer;
const savePosts = () => (clearTimeout(postsTimer), (postsTimer = setTimeout(() => store.put('posts', posts), 250)));
function setPost(slug, patch) {
  posts[slug] = { ...(posts[slug] ?? {}), ...patch };
  savePosts();
}

async function projectList() {
  const out = [];
  const drafts = experiments.filter((e) => !pieces.includes(e) && !e.archived);
  for (const e of [...drafts, ...pieces]) {
    const set = await setOf(e.slug);
    const seen = new Set();
    const versions = [...(set.views ?? []), ...(set.explore ?? [])].filter((v) => !seen.has(v.id) && seen.add(v.id));
    if (versions.length) out.push({ e, set, versions });
  }
  for (const d of draftsFile.drafts.filter((d) => d.active !== false && !experiments.some((e) => e.slug === d.slug)))
    out.push({ e: { slug: d.slug, title: d.title, draft: true }, outside: true, versions: [{ id: 'draft', label: d.title, note: d.status ?? '', href: `./${d.href}`, thumb: `./thumbs/drafts/${d.slug}.jpg` }] });
  return out;
}

const canPost = (proj) => !proj.outside && posts[proj.e.slug]?.post !== false;
const approvedIn = (proj) => (canPost(proj) ? approvedOf(proj.e.slug, proj.set).filter((id) => proj.versions.some((v) => v.id === id)) : []);
const thumbOf = (proj, v) => (v.thumb ? `<img src="${v.thumb}" alt="" loading="lazy" width="720" height="960">` : media(`./views/${proj.e.slug}/`, v.id, v.moving));

async function projects() {
  const [list, picks, posted] = await Promise.all([projectList(), store.get('picks'), store.get('posted')]);
  main.innerHTML = `<section class="g-projects" aria-label="Projects">
      <p class="g-lede">Click a version to see it large, say what to change, and Approve it into the post. Drag the post’s tiles to reorder them.</p>
    </section>`;
  const root = main.querySelector('.g-projects');
  for (const proj of list) root.append(projectSection(proj, picks, posted));
  playWhenSeen(root);
}

function projectSection(proj, picks, posted) {
  const { e } = proj;
  const sec = document.createElement('section');
  sec.className = 'g-project';
  const redraw = () => {
    const next = projectSection(proj, picks, posted);
    sec.replaceWith(next);
    playWhenSeen(next);
  };
  const ids = approvedIn(proj);
  const as = posts[e.slug]?.as ?? 'reel';
  const status = proj.outside ? 'Draft outside the gallery' : e.draft ? 'Draft: joins the feed once numbered' : posts[e.slug]?.post === false ? 'Not posted' : posted[e.slug] ? `Posted ${posted[e.slug]}` : 'In the feed';
  sec.innerHTML = `<header class="g-project-head">
      <h2>${e.number != null ? `<span class="g-num">${e.number}</span>` : ''}${esc(e.title)}</h2>
      <span class="g-soft">${esc(status)}</span>
    </header>
    ${
      canPost(proj)
        ? `<div class="g-post" data-as="${as}">
        <h3 class="g-block-head"><b>Final post</b> <span class="g-soft">${ids.length ? 'approved, in the format it goes up in' : ''}</span></h3>
        <div class="g-post-bar">
          <div class="g-seg" role="group" aria-label="Format">${FORMATS.map(([id, l]) => `<button type="button" data-as="${id}" aria-pressed="${id === as}">${l}</button>`).join('')}</div>
          <span class="g-soft">${formatHint[as]}</span>
          <span class="g-post-actions"></span>
        </div>
        <ol class="g-strip" aria-label="Approved versions, in order"></ol>
      </div>`
        : ''
    }
    <h3 class="g-block-head g-explore-head"><b>Explorations</b> <span class="g-soft"></span></h3>
    <ol class="g-versions" aria-label="Explorations"></ol>`;

  const open = (id) => versionPopup(proj, Math.max(0, proj.versions.findIndex((v) => v.id === id)), picks, redraw);

  if (canPost(proj)) {
    for (const b of sec.querySelectorAll('[data-as]')) b.onclick = () => (setPost(e.slug, { as: b.dataset.as, slides: approvedIn(proj) }), redraw());
    const strip = sec.querySelector('.g-strip');
    if (!ids.length) strip.innerHTML = '<li class="g-empty g-soft">Nothing approved yet, so nothing to download. Open an exploration below and Approve it.</li>';
    let dragged = null;
    for (const [k, id] of ids.entries()) {
      const v = proj.versions.find((x) => x.id === id);
      const li = document.createElement('li');
      li.draggable = true;
      li.dataset.id = id;
      const used = as === 'carousel' || k === 0;
      if (!used) li.className = 'is-spare';
      li.innerHTML = `<button type="button" class="g-tile" aria-label="${esc(`${k + 1}, ${v.label}`)}">${thumbOf(proj, v)}<span class="g-badge">${k === 0 ? 'Main' : k + 1}</span></button>
        <button type="button" class="g-remove" aria-label="Take ${esc(v.label)} out of the post">×</button>
        <span class="g-strip-name">${esc(v.label)}</span>`;
      li.querySelector('.g-tile').onclick = () => open(id);
      li.querySelector('.g-remove').onclick = () => (setPost(e.slug, { slides: ids.filter((x) => x !== id) }), redraw());
      li.querySelector('.g-tile').onkeydown = (ev) => {
        const d = ev.altKey && { ArrowLeft: -1, ArrowRight: 1 }[ev.key];
        if (!d) return;
        ev.preventDefault();
        const next = ids.slice();
        const to = Math.min(next.length - 1, Math.max(0, k + d));
        next.splice(to, 0, next.splice(k, 1)[0]);
        setPost(e.slug, { slides: next });
        redraw();
      };
      li.ondragstart = (ev) => ((dragged = id), ev.dataTransfer.setData('text/plain', id), li.classList.add('is-dragging'));
      li.ondragend = () => li.classList.remove('is-dragging');
      li.ondragover = (ev) => (ev.preventDefault(), li.classList.add('is-over'));
      li.ondragleave = () => li.classList.remove('is-over');
      li.ondrop = (ev) => {
        ev.preventDefault();
        if (!dragged || dragged === id) return;
        const next = ids.filter((x) => x !== dragged);
        next.splice(next.indexOf(id) + (ids.indexOf(dragged) < k ? 1 : 0), 0, dragged);
        setPost(e.slug, { slides: next });
        redraw();
      };
      strip.append(li);
    }
    if (ids.length > 1 && as !== 'carousel') strip.insertAdjacentHTML('beforeend', `<li class="g-empty g-soft">Only the main one is posted as a ${as === 'reel' ? 'reel' : 'single image'}; the rest wait. Switch to Carousel to post them all.</li>`);

    // Getting it up: files, caption, posted.
    const post = !e.draft && postOf(e, proj.set);
    if (post) {
      sec.querySelector('.g-post-bar .g-soft').textContent = `${formatHint[as]} · ${filesLabel(post)}`;
      sec.querySelector('.g-post-actions').append(...postActions(post, posted, redraw));
    }
  }

  const grid = sec.querySelector('.g-versions');
  // Explorations: every version not in the final post. Approved ones live above, in the post.
  const rest = proj.versions.filter((v) => !ids.includes(v.id));
  sec.querySelector('.g-explore-head .g-soft').textContent = rest.length
    ? `${rest.length} ${rest.length === 1 ? 'version' : 'versions'}, not posted · open one to give feedback or Approve it`
    : 'every version is in the post';
  for (const v of rest) {
    const p = picks[`${e.slug}/${v.id}`] ?? {};
    const at = ids.indexOf(v.id);
    const li = document.createElement('li');
    li.innerHTML = `<button type="button" class="g-tile" aria-label="${esc(v.label)}">${thumbOf(proj, v)}
        ${at >= 0 ? `<span class="g-mark is-in">${at === 0 ? 'Main post' : `In post · ${at + 1}`}</span>` : ''}
        ${p.note && !p.applied ? '<span class="g-up">Feedback</span>' : ''}
      </button>
      <div class="g-version-body"><b>${esc(v.label)}</b>${p.note ? `<span class="g-said">“${esc(p.note)}”</span>` : ''}${p.reply ? `<span class="g-soft">Done: ${esc(p.reply)}</span>` : ''}</div>`;
    li.querySelector('button').onclick = () => open(v.id);
    grid.append(li);
  }
  return sec;
}

/** The version popup: the version live, a big feedback box, Approve. */
function versionPopup(proj, i, picks, onDone) {
  const { e, versions } = proj;
  const box = document.createElement('dialog');
  box.className = 'g-viewer g-pop ui';
  document.body.append(box);
  let timer;
  const flash = (t) => {
    const s = box.querySelector('.g-saved');
    if (s) (s.textContent = t), setTimeout(() => s.textContent === t && (s.textContent = ''), 1500);
  };
  const savePicks = () => (clearTimeout(timer), (timer = setTimeout(() => store.put('picks', picks).then(() => flash('Saved')), 350)));
  const show = () => {
    const v = versions[i];
    const key = `${e.slug}/${v.id}`;
    const p = picks[key] ?? {};
    const ids = approvedIn(proj);
    const at = ids.indexOf(v.id);
    const src = v.href ?? `./e/${e.slug}/?${new URLSearchParams({ bare: '', ...(v.params ?? {}) })}`;
    box.innerHTML = `<div class="g-stage">
        <figure class="g-frame ${v.params?.format === 'post' ? 'is-post' : 'is-reel'}"><iframe tabindex="-1" title="${esc(v.label)}" src="${src}"></iframe></figure>
        ${versions.length > 1 ? '<button type="button" class="g-prev" aria-label="Previous version">‹</button><button type="button" class="g-next" aria-label="Next version">›</button>' : ''}
      </div>
      <aside class="g-side">
        <div class="g-side-head"><span class="g-soft">${i + 1} of ${versions.length}</span><button type="button" class="g-close">Close</button></div>
        <span class="g-soft">${e.number != null ? `${e.number} · ` : ''}${esc(e.title)}</span>
        <h2 class="g-option-title">${esc(v.label)}</h2>
        ${v.note ? `<p class="g-soft">${esc(v.note)}</p>` : ''}
        ${p.reply ? `<p class="g-reply"><b>Last round</b> ${esc(p.reply)}</p>` : ''}
        <textarea class="g-feedback" aria-label="Feedback" placeholder="What to change, keep or try next…">${esc(p.note ?? '')}</textarea>
        ${
          canPost(proj)
            ? `<div class="g-approve">
          <button type="button" class="g-primary" aria-pressed="${at >= 0}">${at >= 0 ? `Approved · ${at === 0 ? 'main post' : `slide ${at + 1}`}` : 'Approve'}</button>
          ${at !== 0 ? '<button type="button" class="g-secondary g-main">Make it the main post</button>' : ''}
        </div>`
            : ''
        }
        ${proj.outside ? '' : '<div class="g-cap-draft"><div class="g-cap-head"><b>Caption draft</b></div><pre class="g-caption g-soft">Reading the caption…</pre></div>'}
        <div class="g-side-foot"><a class="g-link" href="${v.href ?? `./e/${e.slug}/?${new URLSearchParams(v.params ?? {})}`}" target="_blank">Open with its controls ↗</a><span class="g-saved g-soft" aria-live="polite"></span></div>
      </aside>`;
    // The post's caption as drafted on the piece's page, so it can be read (and copied) beside the work.
    const cap = box.querySelector('.g-cap-draft');
    if (cap) {
      cap.querySelector('.g-cap-head').append(captionButton(e.slug));
      captionOf(e.slug).then((c) => {
        const pre = cap.querySelector('.g-caption');
        if (pre && box.contains(pre)) (pre.textContent = c || 'No caption yet.'), pre.classList.toggle('g-soft', !c);
      });
    }
    const text = box.querySelector('.g-feedback');
    text.oninput = () => {
      const next = { ...picks[key], note: text.value, at: new Date().toISOString() };
      delete next.applied; // new feedback waits for the next round
      if (!text.value.trim()) delete next.note;
      picks[key] = next;
      savePicks();
    };
    const approve = box.querySelector('.g-primary');
    if (approve)
      approve.onclick = () => {
        setPost(e.slug, { slides: at >= 0 ? ids.filter((x) => x !== v.id) : [...ids, v.id] });
        flash(at >= 0 ? 'Taken out of the post' : 'Added to the post');
        show();
      };
    const makeMain = box.querySelector('.g-main');
    if (makeMain) makeMain.onclick = () => (setPost(e.slug, { slides: [v.id, ...ids.filter((x) => x !== v.id)] }), show(), flash('Now the main post'));
    box.querySelector('.g-close').onclick = () => box.close();
    box.querySelector('.g-prev')?.addEventListener('click', () => go(-1));
    box.querySelector('.g-next')?.addEventListener('click', () => go(1));
  };
  const go = (d) => {
    i = (i + d + versions.length) % versions.length;
    show();
  };
  const onKey = (ev) => {
    if (ev.target.closest?.('textarea')) {
      if (ev.key === 'Escape') ev.preventDefault(), ev.target.blur();
      return;
    }
    const k = { ArrowLeft: -1, ArrowRight: 1 }[ev.key];
    if (k) ev.preventDefault(), go(k);
  };
  addEventListener('keydown', onKey);
  box.addEventListener('click', (ev) => ev.target === box && box.close());
  box.addEventListener('close', () => (removeEventListener('keydown', onKey), box.remove(), store.put('picks', picks), onDone()));
  show();
  box.showModal();
}

// ── The viewer: one post, full size, the live piece ──
function viewer(list, i, posted = {}, onPosted) {
  let j = 0;
  let marked = false; // Posted was ticked or cleared here: the grid behind redraws on close
  const box = document.createElement('dialog');
  box.className = 'g-viewer ui';
  document.body.append(box);
  let post;
  const show = () => {
    post = list[i];
    const slide = post.slides[j];
    const e = post.e;
    const many = post.slides.length > 1;
    box.innerHTML = `<div class="g-stage">
        <div class="g-frame ${post.carousel || post.single ? 'is-post' : 'is-reel'}"><iframe tabindex="-1" title="${esc(slide.label)}" src="./e/${e.slug}/?${new URLSearchParams({ bare: '', ...slide.params })}"></iframe></div>
        ${many ? `<button type="button" class="g-prev" aria-label="Previous slide">‹</button><button type="button" class="g-next" aria-label="Next slide">›</button><ol class="g-dots" aria-hidden="true">${post.slides.map((_, k) => `<li ${k === j ? 'class="is-on"' : ''}></li>`).join('')}</ol>` : ''}
      </div>
      <aside class="g-side">
        <div class="g-side-head"><span class="g-num">${e.number}</span><button type="button" class="g-close">Close</button></div>
        <b>${esc(e.title)}</b>
        <span class="g-soft">${esc(formatLabel(post))} · ${esc(filesLabel(post))}</span>
        <div class="g-actions"></div>
        <pre class="g-caption g-soft">Reading the caption…</pre>
        <div class="g-side-foot">
          ${many ? `<span class="g-soft">Slide ${j + 1} of ${post.slides.length} · ${esc(slide.label)}</span><span class="g-one"></span>` : ''}
          <a class="g-link" href="./e/${e.slug}/?${new URLSearchParams(slide.params)}">Open the piece with its controls</a>
          <span class="g-soft">${many ? '← → slides · ' : ''}↑ ↓ posts · Esc closes</span>
        </div>
      </aside>`;
    box.querySelector('.g-actions').append(...postActions(post, posted, () => (marked = true)));
    if (many) box.querySelector('.g-one').append(jobButton('Download this slide only', (set) => downloadSlide(post, j, set).then(() => 'Saved to Downloads')));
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
    if (ev.target.closest?.('input, textarea')) return;
    const k = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[ev.key];
    if (k) ev.preventDefault(), go(...k);
  };
  addEventListener('keydown', onKey);
  box.addEventListener('click', (ev) => ev.target === box && box.close());
  box.addEventListener('close', () => (removeEventListener('keydown', onKey), box.remove(), marked && onPosted?.()));
  show();
  box.showModal();
}

// ── Routing: #feed (default), #projects (old links #post and #studio land there) ──
const ROUTES = { feed, projects, post: projects, studio: projects };
async function route() {
  const name = location.hash.slice(1);
  const key = ROUTES[name] ? name : 'feed';
  for (const a of tabs.querySelectorAll('a')) a.toggleAttribute('aria-current', a.dataset.tab === (ROUTES[key] === projects ? 'projects' : key));
  await ROUTES[key]();
}
if (import.meta.env.DEV) {
  const live = await store.get('posts');
  if (Object.keys(live).length) posts = live;
}
addEventListener('hashchange', route);
route();
