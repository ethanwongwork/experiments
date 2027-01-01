import { defineConfig } from 'vite';
import { createWriteStream, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { execFile, execFileSync } from 'node:child_process';
import { basename, extname, resolve } from 'node:path';

const root = import.meta.dirname;

// Every e/<slug>/index.html is its own page.
const pages = Object.fromEntries(
  readdirSync(resolve(root, 'e'))
    .filter((slug) => existsSync(resolve(root, 'e', slug, 'index.html')))
    .map((slug) => [slug, resolve(root, 'e', slug, 'index.html')]),
);

export default defineConfig({
  base: './',
  // Files the gallery writes or makes as it runs are not part of any page: don't reload for them.
  server: { port: 5190, watch: { ignored: ['**/studio/**', '**/profile/posts.json', '**/profile/dist/**', '**/drafts/**', '**/exports/**', '**/recordings/**', '**/public/views/**/*.mp4'] } },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 800, // three.js is ~540 kB on its own
    rollupOptions: { input: { index: resolve(root, 'index.html'), ...pages } },
  },
  plugins: [trialFonts(), profilePreview(), studioStore(), postFolder()],
});

/**
 * The gallery's own record, kept in studio/ (committed, so decisions travel with the work):
 * GET /__studio/<name> reads studio/<name>.json ({} when missing); POST writes it. Names are
 * picks (feedback on each version) and posted (what has gone up); posts is profile/posts.json
 * (the approved versions and format of each post, set in Projects). Dev only.
 */
function studioStore() {
  const dir = resolve(root, 'studio');
  return {
    name: 'studio-store',
    configureServer(server) {
      server.middlewares.use('/__studio/', (req, res, next) => {
        const name = req.url.split('?')[0].replace(/^\/+/, '');
        if (!/^[a-z-]+$/.test(name)) return next();
        const file = name === 'posts' ? resolve(root, 'profile/posts.json') : resolve(dir, `${name}.json`);
        res.setHeader('Content-Type', 'application/json');
        if (req.method === 'POST') {
          let body = '';
          req.on('data', (c) => (body += c));
          req.on('end', () => {
            try {
              const data = JSON.parse(body);
              mkdirSync(dir, { recursive: true });
              writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
              res.end('{"ok":true}');
            } catch (e) {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: String(e) }));
            }
          });
          return;
        }
        res.end(existsSync(file) ? readFileSync(file) : '{}');
      });
    },
  };
}

/**
 * Where a post's files land, ready to put up: exports/instagram/<post>/ in the main experiments
 * checkout, also when the gallery runs from a worktree (POST_DIR moves it). Nothing is written
 * until the owner approves a post and asks for it (owner, 2026-12-10).
 * One folder per post holding exactly what is uploaded, in order, and caption.txt, so the whole
 * folder is dragged to Instagram or AirDropped as it is. Dev only; a build zips instead.
 *   POST /__post/begin?dir=   empties the post's folder (only the files this made before)
 *   POST /__post/file?dir=&name=   writes the body as that file
 *   POST /__post/reveal?dir=  shows the folder in Finder
 */
// The main checkout: a worktree's git common dir is <main>/.git.
function mainCheckout() {
  try {
    const dir = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: root, encoding: 'utf8' }).trim();
    return basename(dir) === '.git' ? resolve(dir, '..') : root;
  } catch {
    return root;
  }
}

function postFolder() {
  const home = resolve(process.env.POST_DIR ?? resolve(mainCheckout(), 'exports/instagram'));
  const clean = (s) => String(s ?? '').replace(/[\\/:\0]/g, ' ').replace(/^\.+/, '').trim().slice(0, 120);
  const OURS = /\.(png|jpe?g|mp4|txt)$/i;
  return {
    name: 'post-folder',
    configureServer(server) {
      server.middlewares.use('/__post/', (req, res, next) => {
        const url = new URL(req.url, 'http://x');
        const dirName = clean(url.searchParams.get('dir'));
        if (req.method !== 'POST' || !dirName) return next();
        const dir = resolve(home, dirName);
        const done = (data, code = 200) => ((res.statusCode = code), res.setHeader('Content-Type', 'application/json'), res.end(JSON.stringify(data)));
        const action = url.pathname.replace(/^\/+/, '');
        try {
          if (action === 'begin') {
            mkdirSync(dir, { recursive: true });
            for (const f of readdirSync(dir)) if (OURS.test(f) && statSync(resolve(dir, f)).isFile()) rmSync(resolve(dir, f));
            return done({ dir });
          }
          if (action === 'file') {
            const name = clean(url.searchParams.get('name'));
            if (!name || !OURS.test(name)) return done({ error: 'bad name' }, 400);
            mkdirSync(dir, { recursive: true });
            const out = createWriteStream(resolve(dir, name));
            req.pipe(out);
            out.on('finish', () => done({ dir, name }));
            out.on('error', (e) => done({ error: String(e) }, 500));
            return;
          }
          if (action === 'reveal') {
            if (!existsSync(dir)) return done({ error: 'no such folder' }, 404);
            if (process.platform === 'darwin') execFile('open', [dir]);
            return done({ dir });
          }
        } catch (e) {
          return done({ error: String(e) }, 500);
        }
        next();
      });
    },
  };
}

/**
 * Serves the profile preview (scripts/profile.mjs builds it into profile/dist) at /profile/,
 * exactly as built: it is a finished page, so the dev server must not rewrite it.
 */
function profilePreview() {
  const dir = resolve(root, 'profile/dist');
  const types = { '.html': 'text/html; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp4': 'video/mp4', '.json': 'application/json', '.js': 'text/javascript' };
  return {
    name: 'profile-preview',
    configureServer(server) {
      server.middlewares.use('/profile/', (req, res, next) => {
        let file = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html';
        const path = resolve(dir, file);
        if (!path.startsWith(dir) || !existsSync(path)) return next();
        const body = readFileSync(path);
        res.setHeader('Content-Type', types[extname(path).toLowerCase()] ?? 'application/octet-stream');
        // Videos are asked for in ranges.
        const range = /bytes=(\d+)-(\d*)/.exec(req.headers.range ?? '');
        if (range) {
          const start = +range[1], end = range[2] ? +range[2] : body.length - 1;
          res.statusCode = 206;
          res.setHeader('Content-Range', `bytes ${start}-${end}/${body.length}`);
          res.setHeader('Accept-Ranges', 'bytes');
          return res.end(body.subarray(start, end + 1));
        }
        res.end(body);
      });
    },
  };
}

/**
 * Registers every file in fonts/trial as an @font-face on every page.
 * Dev serves them from /@fonts/. A build leaves them out unless FONTS_LICENSED=1,
 * because trial licences don't allow publishing.
 */
function trialFonts() {
  const dir = resolve(root, 'fonts/trial');
  const licensed = process.env.FONTS_LICENSED === '1';
  const types = { '.woff2': 'font/woff2', '.woff': 'font/woff', '.otf': 'font/otf', '.ttf': 'font/ttf' };
  const files = () => (existsSync(dir) ? readdirSync(dir).filter((f) => types[extname(f).toLowerCase()]) : []);
  let build = false;

  return {
    name: 'trial-fonts',
    configResolved(config) {
      build = config.command === 'build';
    },
    configureServer(server) {
      server.middlewares.use('/@fonts/', (req, res, next) => {
        const file = decodeURIComponent(req.url.slice(1).split('?')[0]);
        const path = resolve(dir, file);
        if (!path.startsWith(dir) || !existsSync(path)) return next();
        res.setHeader('Content-Type', types[extname(path).toLowerCase()]);
        res.end(readFileSync(path));
      });
      const families = [...new Set(files().map((f) => face(f).family))];
      server.httpServer?.once('listening', () =>
        server.config.logger.info(
          families.length ? `  trial fonts: ${families.join(', ')}` : '  trial fonts: none (fonts/trial is empty)',
        ),
      );
    },
    generateBundle() {
      if (!licensed) return;
      for (const f of files()) this.emitFile({ type: 'asset', fileName: `fonts/${f}`, source: readFileSync(resolve(dir, f)) });
    },
    transformIndexHtml(html, ctx) {
      if (build && !licensed) return html;
      const list = files();
      if (!list.length) return html;
      const depth = ctx.path.split('/').length - 2; // "/e/001/index.html" → 2
      const prefix = build ? `${'../'.repeat(depth)}fonts/` : '/@fonts/';
      const css = list
        .map((f) => {
          const { family, weight, style, variable } = face(f);
          return `@font-face{font-family:"${family}";src:url("${prefix}${encodeURIComponent(f)}");font-weight:${weight};font-style:${style};${variable ? 'font-stretch:25% 200%;' : ''}font-display:swap}`;
        })
        .join('\n');
      const families = [...new Set(list.map((f) => face(f).family))].join(',');
      const urls = list.map((f) => prefix + encodeURIComponent(f)).join(',');
      return html.replace(
        '</head>',
        `<meta name="trial-fonts" content="${families}"><meta name="trial-font-files" content="${urls}"><style>${css}</style></head>`,
      );
    },
  };
}

function face(file) {
  const stem = basename(file, extname(file));
  const family = stem.split(/[-_]/)[0];
  const words = stem.toLowerCase();
  const variable = /variable|\bvar\b|vf\b/.test(words);
  const weights = [
    [/hairline|thin/, 100],
    [/extralight|ultralight/, 200],
    [/light/, 300],
    [/semibold|demibold|semi-bold/, 600],
    [/extrabold|ultrabold|heavy/, 800],
    [/black|ultra/, 900],
    [/bold/, 700],
    [/medium/, 500],
  ];
  const weight = variable ? '1 1000' : (weights.find(([re]) => re.test(words))?.[1] ?? 400);
  const style = /italic|oblique/.test(words) ? 'italic' : 'normal';
  return { family, weight, style, variable };
}
