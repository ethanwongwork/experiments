# Experiments

A gallery of one-off visual experiments: typographic compositions, component
interactions, vector studies, colour, interactive posters and 3D. Each piece is a
single page with its own motion. The gallery itself is plain HTML and CSS: images and
captions in a grid, filtered by kind.

Its own repository (`~/Desktop/experiments`, github.com/ethanwongwork/experiments), moved out of
the Area repo on 2026-11-18 with its history.

## Run

```bash
npm install
npm run dev          # http://localhost:5190
npm run new -- "Title" Type          # scaffold e/title/ as the next number (DOM)
npm run new -- "Title" 3D three      # scaffold with a three.js canvas
npm run thumbs                       # capture public/thumbs/*.jpg (all)
node scripts/export-set.mjs           # every piece's views for Instagram: 3:4 posts (png), 9:16 reels (mp4), captions, credits
node scripts/previews.mjs             # the galleries' cards and moving previews (public/views)
node scripts/draft-thumbs.mjs         # the home page's stills of the active drafts
npm run thumbs 003 005               # only these
npm run build                        # static site in dist/ (relative paths, host anywhere)
```

Clicking a piece in the gallery opens it full screen beside a panel: its number and name, a
short description, its controls (only the few choices still open), and a colophon (typeface,
credits, format). **T** hides the panel, **Esc** goes back to the index, **G** shows every
parameter for work on the piece. A piece opts in with `shell(slug, { viewer: true })` and fills
the panel with `panel.controls(...)` and `panel.details(...)`; its description and colophon live
in `experiments.json`.

Numbering: pieces carry a `number` in the registry (1, 2, 3…); `draft: true` keeps one out of
the gallery; `archived: true` marks one set aside (Eddy) whose source is kept.

## Layout

```
index.html, gallery.css, gallery.js   the gallery (no framework)
experiments.json                      the registry: slug, title, kind, ratio, thumbnail moment
e/<slug>/                             one experiment: index.html, main.js, style.css
src/shell.js, shell.css               the shared frame: viewer + panel, controls (tweaks.js), lil-gui, ?thumb
fonts/trial/                          your trial fonts (git-ignored; see its README)
public/thumbs/                        gallery stills
scripts/                              new.mjs, thumbs.mjs
```

## Tools

| Need | Use |
|---|---|
| Timelines, easing, stagger, text splitting, drag and throw, SVG morph | [GSAP](https://gsap.com) 3 (all plugins free): `SplitText`, `Draggable`, `InertiaPlugin`, `MorphSVGPlugin`, `Flip` |
| 3D, shaders, glass, refraction | [three.js](https://threejs.org): `MeshPhysicalMaterial` (transmission, dispersion, iridescence), `ShaderMaterial`, addons |
| Live parameters | [lil-gui](https://lil-gui.georgealways.com) via `shell()` |
| Glyph outlines as points (to bend type in a shader) | [opentype.js](https://opentype.js.org) 1.3, reading a Fontsource `.woff` imported with `?url` |
| Open-source variable type | [Fontsource](https://fontsource.org) variable packages, self-hosted (`@fontsource-variable/*`) |
| Trial type | `fonts/trial/` (dev only unless `FONTS_LICENSED=1`) |

Worth adding when a piece needs it: `@theatre/core` (keyframe a scene by hand),
`postprocessing` (bloom, grain, chromatic aberration for three.js), `matter-js`
(2D physics), `@rive-app/canvas` (state-machine animation), `ogl` (minimal WebGL for
shader-only pieces).

## Fonts in use

Open source, variable: Roboto Flex (wdth 25–151, wght 100–1000, opsz, GRAD and more),
Fraunces (opsz, wght, SOFT, WONK), Inter Tight, Bricolage Grotesque (opsz, wdth, wght),
JetBrains Mono.

Open source, static: Instrument Serif (`@fontsource/instrument-serif`).

Trials (drop in `fonts/trial/`): ABC Dinamo, Pangram Pangram, Displaay, Frostype.
Trial licences cover testing and pitching only; buy a web licence before publishing a
piece that uses one.

Pour (8) reads PP Right Serif Mono and PP Kyoto from the fonts installed on the machine
(`local()` in its stylesheet), so nothing is bundled; without them it falls back to JetBrains Mono.

## Views and exports

Each piece lists its views in `public/views/<slug>/views.json` (carousel order, hero first):
`{ id, label, note, params, video?, t? }`, with an optional top-level `cy` (where the 3:4 crop
centres, as a fraction of the frame's height; 0.5 by default). There are no close-ups: a view
is the whole frame, and a piece that wants its figure larger offers that as one of its own
choices (Area Cross's Size: Huge). A piece makes itself exportable with
`exportable({ loop, fps, render(t, size), seamless? })` from `src/export.js`: `render` draws
any moment at any size, the same every time, and `loop` is a seamless loop (the piece at
`loop` is the piece at 0; `seamless: false` when the piece never repeats). A piece whose reel can't be cut to
3:4 adds `post(t, size)`, its own 3:4 composition, and one that is never at rest inside its loop
adds `stillAt`, the `t` its stills use (Circle Type has both).

Every export is made for Instagram at its best (`src/record.js`, `SHAPES`), 1080 wide (the
widest it keeps), sRGB:
- a still is a 3:4 post, 1080 × 1440 PNG: the tallest shape the feed shows and exactly the
  profile grid's tile (the reel's middle, or the piece composed for it with `?format=post`);
- motion is a 9:16 reel, 1080 × 1920, or a 3:4 post as video: H.264 at 25 Mbit/s, whole
  loops of at least 8 s at the piece's own frame rate (60 at most). Instagram takes 23 to 60
  frames a second, so stop motion (8 or 12 fps) is written with every frame held a whole number
  of times (24 fps): the same cadence, inside the range. Files are tagged BT.709.

In the viewer, every view's tile has Export (a still, and for a view that moves a reel or a
moving post), the panel has Export for the view on screen, and Export all at the top zips the
set with its caption. `scripts/export-set.mjs` makes the same files for every piece into
`exports/` (git-ignored), with each piece's caption, credits (flagging typefaces that may not
be posted) and an all-views sheet; it checks each loop's end against its start (the gap must
be 0).

The galleries always move and show 3:4 tiles edge to edge, as the profile grid does:
`scripts/previews.mjs` makes each view's card (`<id>.jpg`, 720 × 960, committed) and, when it
moves, its preview (`<id>.mp4`, 720 × 960 at 4 Mbit/s, whole loops up to 45 s, else 45 s that
dissolve into the start; git-ignored, so run it after a fresh clone or a change to a piece).
The home page has two places (owner, 2026-12-03: one place to see, judge and post everything):
- **Feed**: the profile as it will look, the posts newest first.
- **Projects**: every project, drafts first. Each has two labelled blocks (owner, 2026-12-09:
  keep finals and explorations clearly apart; only approved versions are exported). **Final
  post** holds only what the owner approved, framed in its format; a project with nothing
  approved has no post, no Download and no place in the Feed. **Explorations** is every other
  version. The final post is (the approved versions in
  order, the first one the main post; the format, Reel, Carousel or Single image; Download,
  Copy caption, licence warnings and a Posted mark, `studio/posted.json`) above a grid of
  **every version** made for it (views.json `views` and `explore` alike; `previews.mjs` makes
  their cards). A version opens a popup: the version live, one big feedback box, Approve (into
  the post) and Make it the main post; ← → move between versions. Drag the post’s tiles (or
  Alt + ← →) to reorder; × takes one out. Feedback saves as it is typed to
  `studio/picks.json` (`<slug>/<id>` → note); the next round writes back `reply` and
  `applied`, shown in the popup and under the tile. Approving, reordering and the format
  write `profile/posts.json` (`as`: reel, carousel or single; `slides`: the approved ids).
Selecting a post opens the viewer: the live piece at full size with its slides and caption
(← → slides, ↑ ↓ posts), and the same three things posting takes as in Projects:
- **Download** makes exactly what goes up, in order (a reel's MP4, a single PNG, or a carousel's
  numbered slides, MP4 where a slide moves) with `caption.txt`, into
  `exports/instagram/<number> <slug>/` in the main experiments checkout, git-ignored (`POST_DIR`
  moves it); only for posts the owner has approved and asked to export and opens the folder in Finder,
  ready to drag onto instagram.com or AirDrop to the phone. A build saves one zip instead.
  A hidden window stalls the render; `node scripts/post-download.mjs 2 3` presses Download
  for those posts in a headless browser instead (the dev server must be running).
- **Copy caption** puts the caption on the clipboard.
- **Posted** stamps the date in `studio/posted.json`.

## Reels and the profile preview

Every piece is a full-screen reel, 9:16 at 1080 × 1920 (`src/frame.js`). Pieces that fill the
frame edge to edge ignore the Reels no-go bands; pieces that sit in the frame keep everything
inside `STAGE` (inside the bands and the profile grid's 3:4 crop). `?guides` draws both;
`node scripts/check-reel.mjs <slug>` checks size, loop and placement and saves stills.

`node scripts/profile.mjs` records each piece's hero as a 720 × 1280 reel preview and a cover,
and writes `profile/dist/index.html` (from `profile/template.html`): the gallery as a profile
grid, with a reel viewer that shows the app's UI, the no-go bands and the grid crop. It is
published as a claude.ai artifact; republish the same file to update it.

### Gallery view and carousels

`profile/posts.json` sets how each piece is posted (set from Projects): a reel of its hero by default (`slides` picks and orders the approved views, the first is the main one; `as: 'single'` posts it as one 3:4 image), a carousel of chosen views cut to 3:4 (or composed for it), `post: false` to keep it off the grid (Area Cross is the profile picture), and `alts` for other ways to post it (Word Web's words joined into one reel). `node scripts/profile-sets.mjs [slug…]` renders every view as a still for the artifact's Gallery view, the carousel slides (videos where the view moves) and the profile picture; then `node scripts/profile.mjs --html-only` rebuilds the page.
