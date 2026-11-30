// The frame every piece is drawn in: a full-screen Instagram Reel, 9:16.
//
//   import { W, H, SAFE, GRID, STAGE, reelCanvas, fitReel } from '../../src/frame.js';
//
// Logical size 1080 x 1920 (what Instagram shows). Exports scale from that.
//
// SAFE   the Reels app draws over the top 220 px (header) and the bottom 450 px (caption,
//        avatar, music) and keeps 35 px clear at each side. Nothing a viewer must read goes
//        there.
// GRID   the profile grid shows the middle 3:4 of a reel, 1080 x 1440, from y 240 to 1680.
// STAGE  where a piece that sits in the frame (an object, a diagram, a block with labels)
//        keeps everything that matters: inside both SAFE and GRID, so it reads in the reel
//        and in the grid. x 35 to 1045, y 240 to 1470 (1010 x 1230), centred on y 855.
//
// A piece that fills the frame edge to edge (a texture, a field, a pattern) ignores SAFE and
// covers all 1080 x 1920; only the part inside GRID shows on the profile.
export const W = 1080;
export const H = 1920;
export const RATIO = H / W;
export const SAFE = { top: 220, bottom: 450, left: 35, right: 35 };
export const GRID = { x: 0, y: 240, w: 1080, h: 1440 };
export const STAGE = { x: 35, y: 240, w: 1010, h: 1230, cx: 540, cy: 855 };

// POST   a feed post or carousel slide, 3:4 portrait, 1080 x 1440: the tallest shape the
//        feed shows and exactly the profile grid's tile (full screen it sits under the app's
//        bars, so it has no no-go bands of its own). A piece that is posted as a carousel draws
//        in it with ?format=post, composed for that shape rather than cut from the reel.
export const POST = { w: 1080, h: 1440 };
/** 'post' when the URL asks for the 3:4 post frame (?format=post), else 'reel'. */
export const formatOf = () => (new URLSearchParams(location.search).get('format') === 'post' ? 'post' : 'reel');

/** The height of a reel `width` px wide. */
export const reelHeight = (width) => Math.round((width * H) / W);

/** A canvas for a reel `width` px wide, 9:16. */
export function reelCanvas(width) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = reelHeight(width);
  return c;
}

/** The largest 9:16 box that fits in `w` x `h` (CSS px), centred: { x, y, w, h }. */
export function fitReel(w, h) {
  const bw = Math.min(w, h / RATIO), bh = bw * RATIO;
  return { x: (w - bw) / 2, y: (h - bh) / 2, w: bw, h: bh };
}

/** True when the URL asks for the layout guides (?guides). */
export const guidesOn = () => new URLSearchParams(location.search).has('guides');

/**
 * Draws the layout guides on a context already scaled to the 1080 x 1920 logical frame:
 * the Reels no-go bands in red, the 3:4 grid crop in blue, STAGE in green.
 */
export function drawGuides(g) {
  g.save();
  g.fillStyle = 'rgba(255,0,80,0.18)';
  g.fillRect(0, 0, W, SAFE.top);
  g.fillRect(0, H - SAFE.bottom, W, SAFE.bottom);
  g.fillRect(0, SAFE.top, SAFE.left, H - SAFE.top - SAFE.bottom);
  g.fillRect(W - SAFE.right, SAFE.top, SAFE.right, H - SAFE.top - SAFE.bottom);
  g.setLineDash([12, 10]);
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(0,120,255,0.9)';
  g.strokeRect(GRID.x + 1.5, GRID.y, GRID.w - 3, GRID.h);
  g.strokeStyle = 'rgba(0,170,90,0.9)';
  g.strokeRect(STAGE.x, STAGE.y, STAGE.w, STAGE.h);
  g.restore();
}
