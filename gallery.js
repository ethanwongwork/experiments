import experiments from './experiments.json';
import draftsFile from './profile/drafts.json';
import { esc, filtersHTML, kindsPresent, nameHTML } from './src/ui.js';
import { playWhenSeen } from './src/views.js';

const grid = document.querySelector('.grid');
const filters = document.querySelector('.ui-filters');

// Numbered pieces only (drafts stay out), newest first. 0 is a number: Area Cross is piece 0.
const list = experiments.filter((e) => !e.draft && Number.isInteger(e.number)).sort((a, b) => b.number - a.number);

grid.innerHTML = list
  .map((e) => {
    const [w, h] = e.ratio.split('/').map(Number);
    return `<li data-kind="${e.kind}">
      <a href="./e/${e.slug}/">
        <video src="./views/${e.slug}/hero.mp4" poster="./views/${e.slug}/hero.jpg" width="${w * 100}" height="${h * 100}"
               muted loop playsinline preload="none" aria-hidden="true"></video>
        ${nameHTML(e)}
      </a>
    </li>`;
  })
  .join('');

// Every piece moves: its hero preview (scripts/previews.mjs) plays while it is on screen.
playWhenSeen(grid);

// Drafts still being worked on (profile/drafts.json): each opens its own page; the still is
// made by scripts/draft-thumbs.mjs. A name stays on each, since a draft has no number yet.
const drafts = draftsFile.drafts.filter((d) => d.active !== false);
document.querySelector('.drafts-grid').innerHTML = drafts
  .map(
    (d) => `<li data-kind="${d.kind}">
      <a href="./${d.href}">
        <img src="./thumbs/drafts/${d.slug}.jpg" alt="" loading="lazy" width="720" height="960">
        <span class="draft-name">${esc(d.title)}</span><span class="draft-note">${esc(d.status ?? '')}</span>
      </a>
    </li>`,
  )
  .join('');

const present = kindsPresent(list);
filters.innerHTML = filtersHTML(present, '#');

function route() {
  const hash = decodeURIComponent(location.hash.slice(1));
  const kind = present.find((k) => k.toLowerCase() === hash) ?? 'All';
  filters.querySelectorAll('a').forEach((a) => a.toggleAttribute('aria-current', a.dataset.kind === kind));
  for (const li of grid.children) li.hidden = !(kind === 'All' || li.dataset.kind === kind);
}

addEventListener('hashchange', route);
route();
