// Frame-exact exports. Every frame is drawn at its own moment by the piece's render(t, size)
// and encoded in order, so a loop closes exactly and nothing depends on how fast the machine is.
//
// Every piece is drawn as a full-screen reel, 9:16 (src/frame.js). Exports come in the two
// shapes Instagram shows at their best (SHAPES), both 1080 wide, the widest it keeps:
//   reel  1080 x 1920 (9:16), the whole frame: motion is posted as a reel.
//   post  1080 x 1440 (3:4), the tallest feed post and exactly the profile grid's tile: the
//         middle of the reel (the grid's own crop, y 240 to 1680), or the piece composed for it
//         when the view asks for ?format=post.
// Stills are sRGB PNG; motion is H.264 (high profile, 4:2:0, as Instagram asks), whole loops of
// at least 8 s, at the piece's own frame rate (60 at most; below 23, each frame is held to reach
// 24 or more).
// Quality (2026-12-10, owner: post 2 looked pixelated): every frame is drawn at twice the size
// and scaled down (SS), so edges are smooth and fine detail doesn't crawl, and encoded at a
// constant quantizer (QP 16) instead of a fixed 25 Mbit/s. On dense, hard-edged motion
// 25 Mbit/s left the frames 33 dB from the render in brightness (blocky); QP 16 keeps them near
// 44 dB, visually lossless, at whatever rate that takes (about 90 Mbit/s for mirror-ellipses).
// Instagram compresses every upload again, and starts from a cleaner source this way. Where the
// browser has no quantizer mode, the fallback is a fixed 80 Mbit/s.
import { Muxer, ArrayBufferTarget } from 'mp4-muxer';

export const SHAPES = { reel: { w: 1080, h: 1920, label: '9:16 reel' }, post: { w: 1080, h: 1440, label: '3:4 post' } };
// Instagram takes video at 23 to 60 frames a second, so stop motion (8 or 12 fps) is written
// with each frame held a whole number of times (8 → 24, 12 → 24): same cadence, inside the range.
export const ENCODE = { qp: 16, bitrate: 80e6, ss: 2, maxFps: 60, minFps: 23 };
/** How many times each frame is written so `fps` reaches Instagram's range. */
export const holdFor = (fps) => Math.max(1, Math.ceil(ENCODE.minFps / fps - 1e-9));

export const save = (blob, name) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  setTimeout(() => (URL.revokeObjectURL(a.href), a.remove()), 4000);
};

const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const blobOf = (c, type = 'image/png', q) => (c.convertToBlob ? c.convertToBlob({ type, quality: q }) : new Promise((r) => c.toBlob(r, type, q)));

/**
 * The piece at `t`, `size` px wide and 9:16 (a reel); with `zoom` and `focus` a crop of it
 * drawn larger. `focus` is the centre of the crop, as fractions of the width and height.
 */
export function frame(t, size, { zoom = 1, focus = [0.5, 0.5], ex = window.__export, ss = 1 } = {}) {
  if (ss > 1) return down(frame(t, size * ss, { zoom, focus, ex }), size);
  if (!zoom || zoom <= 1) return ex.render(t, size);
  const big = ex.render(t, Math.round(size * zoom));
  const c = canvas(size, Math.round((big.height / big.width) * size));
  const BW = big.width, BH = big.height, w = c.width, h = c.height;
  const x = Math.min(BW - w, Math.max(0, focus[0] * BW - w / 2)), y = Math.min(BH - h, Math.max(0, focus[1] * BH - h / 2));
  c.getContext('2d', { colorSpace: 'display-p3' }).drawImage(big, x, y, w, h, 0, 0, w, h);
  return c;
}

/** `c` scaled down to `w` wide, with the browser's best filter: the supersampled frame. */
function down(c, w) {
  if (c.width === w) return c;
  const h = Math.round((c.height / c.width) * w);
  // Kept in the piece's own colour space, so nothing is converted on the way down.
  const colorSpace = c.getContext?.('2d')?.getContextAttributes?.().colorSpace ?? 'srgb';
  // Halve at a time: one big step would skip pixels and alias.
  while (c.width >= w * 4) {
    const d = canvas(Math.round(c.width / 2), Math.round(c.height / 2)), g = d.getContext('2d', { colorSpace });
    g.imageSmoothingQuality = 'high';
    g.drawImage(c, 0, 0, d.width, d.height);
    c = d;
  }
  const out = canvas(w, h), g = out.getContext('2d', { colorSpace });
  g.imageSmoothingQuality = 'high';
  g.drawImage(c, 0, 0, w, h);
  return out;
}

/**
 * The middle of a frame cut to another shape: `ratio` is height over width (4/3 for 3:4),
 * `cy` the crop's centre as a fraction of the frame's height (0.5, the profile grid's own crop).
 */
export function cropTo(c, ratio, cy = 0.5) {
  const w = c.width, h = Math.round((ratio * w) / 2) * 2;
  if (Math.abs(h - c.height) < 2) return c;
  const out = canvas(w, h);
  const y = Math.min(c.height - h, Math.max(0, cy * c.height - h / 2));
  out.getContext('2d').drawImage(c, 0, y, w, h, 0, 0, w, h);
  return out;
}

/** The exporter for a 3:4 post: the piece's own `post` composition where it has one, else its reel. */
const posed = (ex, shape) => (shape === 'post' && ex.post ? { ...ex, render: ex.post } : ex);
/** The moment a still shows: the piece at rest where it names one, else `t`. */
const restOf = (ex, t) => ('stillAt' in ex ? ex.stillAt : t);

/** The piece at `t` in `shape` ('reel' or 'post'), `w` px wide (1080 by default). */
export function shaped(t, shape = 'post', { w = SHAPES[shape].w, cy, ex = window.__export, ss = 1 } = {}) {
  const S = SHAPES[shape], h = Math.round((S.h / S.w) * w / 2) * 2;
  let c = frame(t, w, { ex: posed(ex, shape), ss });
  if (shape === 'post') c = cropTo(c, S.h / S.w, cy);
  if (c.width === w && c.height === h) return c;
  const out = canvas(w, h);
  const g = out.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(c, 0, 0, w, h);
  return out;
}

/** A still as a PNG, 1080 wide in `shape`. Resolves to { blob, name }; saves it unless `download` is false. */
export async function still({ t = 0, name = 'still.png', shape = 'post', cy, ex = window.__export, download = true }) {
  const blob = await blobOf(shaped(restOf(ex, t), shape, { cy, ex, ss: ENCODE.ss }));
  if (download) save(blob, name);
  return { blob, name };
}

/** A 3:4 JPEG of the view, `size` px wide, for the galleries' cards (the profile grid's tile). */
export async function card({ t = 0, size = 720, cy, ex = window.__export, quality = 0.9 }) {
  return blobOf(shaped(restOf(ex, t), 'post', { w: size, cy, ex }), 'image/jpeg', quality);
}

/** How far the loop's end is from its start: mean difference per channel, 0–255. */
export function loopGap(size = 360, ex = window.__export) {
  if (!ex.loop) return 0;
  const read = (t) => {
    const f = ex.render(t, size);
    const g = canvas(f.width, f.height).getContext('2d', { willReadFrequently: true });
    g.drawImage(f, 0, 0);
    return g.getImageData(0, 0, f.width, f.height).data;
  };
  const a = read(0), b = read(ex.loop);
  let d = 0;
  for (let i = 0; i < a.length; i += 4) d += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
  return d / ((a.length / 4) * 3);
}

/** Whole loops, at least `min` seconds of them. */
export const loopsFor = (ex, min = 8) => (ex.loop > 0 ? Math.max(1, Math.ceil(min / ex.loop - 1e-6)) : 1);

const even = (n) => Math.round(n / 2) * 2;

async function encode({ w, h, fps, n, bitrate, qp, draw, onProgress }) {
  const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: 'avc', width: w, height: h, frameRate: fps }, fastStart: 'in-memory' });
  let failed = null;
  const enc = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: (e) => (failed = e) });
  // High profile; level 5.1 above 1080 wide, else 5.0 (1080 x 1920 at up to 60 fps).
  // Constant quality (`qp`) where the browser supports it, else the fixed `bitrate`.
  const base = { codec: w > 1080 ? 'avc1.640033' : 'avc1.640032', width: w, height: h, framerate: fps, latencyMode: 'quality', avc: { format: 'avc' } };
  const byQ = qp != null && (await VideoEncoder.isConfigSupported({ ...base, bitrateMode: 'quantizer' }).catch(() => ({}))).supported;
  enc.configure(byQ ? { ...base, bitrateMode: 'quantizer' } : { ...base, bitrate });
  for (let i = 0; i < n; i++) {
    const vf = new VideoFrame(draw(i), { timestamp: Math.round((i * 1e6) / fps), duration: Math.round(1e6 / fps) });
    enc.encode(vf, byQ ? { keyFrame: i % Math.round(fps * 2) === 0, avc: { quantizer: qp } } : { keyFrame: i % Math.round(fps * 2) === 0 });
    vf.close();
    if (enc.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 0));
    if (failed) throw failed;
    if (onProgress && i % 10 === 0) {
      onProgress(i / n);
      await new Promise((r) => setTimeout(r, 0));
    }
  }
  await enc.flush();
  muxer.finalize();
  return new Blob([muxer.target.buffer], { type: 'video/mp4' });
}

/** Draws `c` into a w x h canvas when it isn't that size already. */
const fit = (c, w, h) => {
  if (c.width === w && c.height === h) return c;
  const d = canvas(w, h);
  d.getContext('2d').drawImage(c, 0, 0, w, h);
  return d;
};

/**
 * An MP4 (H.264, high profile) of `loops` whole loops (by default at least 8 s) at the piece's
 * own frame rate (60 at most), from `t0`, `size` px wide: the whole reel, or with `shape: 'post'`
 * (or a `ratio`, height over width) its middle cut around `cy`. The last frame is one frame short
 * of the loop, so played on repeat it runs on without a stutter. A view that holds still gets an
 * 8 s slow push-in that eases out and back, so its video loops too. Resolves to
 * { blob, name, frames, seconds }; saves it too unless `download` is false.
 */
export async function video({ size = 1080, fps, loops, seconds, bitrate = ENCODE.bitrate * (size / 1080) ** 2, qp = ENCODE.qp, ss = ENCODE.ss, name = 'motion.mp4', zoom, focus, t0 = 0, ex = window.__export, onProgress, shape, ratio, cy, download = true }) {
  if (shape === 'post') ratio = SHAPES.post.h / SHAPES.post.w;
  ex = posed(ex, shape);
  const still = !ex.loop;
  const own = still ? 30 : Math.min(ENCODE.maxFps, fps ?? ex.fps ?? 30); // the piece's own rate
  const hold = holdFor(own);
  fps = own * hold; // the file's rate
  loops ??= loopsFor(ex);
  const total = still ? 8 : (seconds ?? ex.loop * loops);
  const probe = ex.render(t0, 216); // 216 wide: 3:4 and 9:16 both come out whole, so the shape reads exactly
  const aspect = Math.abs(probe.height / probe.width - 16 / 9) < 0.02 ? 16 / 9 : probe.height / probe.width;
  const height = even((ratio ?? aspect) * size);
  const z0 = zoom ?? 1, PUSH = 0.08;
  const base = still ? ex.render(t0, Math.ceil(size * z0 * (1 + PUSH))) : null;
  const push = (i) => {
    const e = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (total * fps));
    const k = (1 + PUSH) / (1 + PUSH * e), BW = base.width, BH = base.height, f = focus ?? [0.5, 0.5];
    const fh = Math.round(aspect * size), sw = size * k, sh = (sw * fh) / size;
    const c = canvas(size, fh);
    const x = Math.min(BW - sw, Math.max(0, f[0] * BW - sw / 2)), y = Math.min(BH - sh, Math.max(0, f[1] * BH - sh / 2));
    const g = c.getContext('2d', { colorSpace: 'display-p3' });
    g.imageSmoothingQuality = 'high';
    g.drawImage(base, x, y, sw, sh, 0, 0, size, fh);
    return c;
  };
  // Whole loops: the frames are spread evenly over exactly the loop (a hair off the nominal rate when
  // the loop isn't a whole number of frames), so on repeat the last frame steps to the first by one
  // ordinary frame and the seam doesn't hitch.
  const steps = Math.round(total * own), dt = still || seconds != null ? 1 / own : total / steps;
  const n = still ? Math.round(total * fps) : steps * hold;
  const blob = await encode({
    w: size, h: height, fps, n, bitrate, qp, onProgress,
    draw: (i) => {
      let c = still ? push(i) : frame(t0 + Math.floor(i / hold) * dt, size, { zoom, focus, ex, ss });
      if (ratio) c = cropTo(c, ratio, cy);
      return fit(c, size, height);
    },
  });
  if (download) save(blob, name);
  return { blob, name, frames: n, seconds: n / fps, fps };
}

/**
 * Saves one MP4 of several parts back to back, each `seconds` long from its own `t0`, cut
 * hard from one to the next: `parts` are exportables (each a piece's window.__export, from
 * iframes on one page). Same encoding as video(); `ratio`/`cy` crop every frame as there.
 */
export async function sequence({ parts, size = 720, fps = 30, bitrate = 3.5e6, name, ratio, cy }) {
  const probe = parts[0].ex.render(0, 216);
  const aspect = Math.abs(probe.height / probe.width - 16 / 9) < 0.02 ? 16 / 9 : probe.height / probe.width;
  const height = even((ratio ?? aspect) * size);
  const steps = parts.flatMap((p) => Array.from({ length: Math.round(p.seconds * fps) }, (_, j) => [p, j]));
  const blob = await encode({
    w: size, h: height, fps, n: steps.length, bitrate,
    draw: (i) => {
      const [p, j] = steps[i];
      let c = p.ex.render((p.t0 ?? 0) + j / fps, size);
      if (ratio) c = cropTo(c, ratio, cy);
      return fit(c, size, height);
    },
  });
  save(blob, name);
  return { frames: steps.length, seconds: steps.length / fps };
}

/**
 * A 3:4 MP4 for the galleries' cards, `width` px wide: whole loops when one is `max` seconds or
 * shorter, else `max` seconds whose last `fade` seconds dissolve into the moment before the
 * start, so it loops without a jump either way.
 */
export async function preview({ width = 720, bitrate = 4e6, max = 12, fade = 0.75, t0 = 0, cy, ex = window.__export }) {
  if (!(ex.loop > 0)) throw new Error('this view holds still');
  const fps = Math.min(30, ex.fps ?? 30);
  const whole = ex.seamless !== false && ex.loop <= max;
  // The moment just before the start: a loop's end, or, for a piece that never repeats, earlier.
  const before = (left) => (ex.seamless === false ? t0 - left : t0 + ex.loop - left);
  const seconds = whole ? ex.loop * Math.max(1, Math.floor(max / 2 / ex.loop)) : max;
  const n = Math.round(seconds * fps);
  const h = even((SHAPES.post.h / SHAPES.post.w) * width);
  const c = canvas(width, h);
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  const at = (t) => shaped(t, 'post', { w: width, cy, ex });
  const blob = await encode({
    w: width, h, fps, n, bitrate,
    draw: (i) => {
      g.globalAlpha = 1;
      g.drawImage(at(t0 + i / fps), 0, 0);
      const left = seconds - i / fps;
      if (!whole && left < fade) {
        g.globalAlpha = 1 - left / fade;
        g.drawImage(at(before(left)), 0, 0);
      }
      return c;
    },
  });
  return { blob, seconds: n / fps, whole };
}
