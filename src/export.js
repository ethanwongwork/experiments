// How a piece tells the exporter (scripts/export-set.mjs) to draw it.
//
//   exportable({ loop, fps, render, caption })
//
// loop     seconds in one seamless loop: the piece at `loop` is the piece at 0. 0 for a still.
// fps      the frame rate its motion is made for (8 for stop motion, 30 or 60 for smooth).
// render   (t, size) → a canvas `size` px wide and 9:16 (size x size*16/9, see src/frame.js)
//          showing the piece at `t` seconds, the same frame every time it is asked for (no
//          randomness, no clock). The logical frame is 1080 x 1920.
// caption  optional; the panel's caption is used when the piece shares one.
// post     optional: (t, size) → the piece composed for a 3:4 post (size x size*4/3), for a piece whose
//          reel can't be cut to 3:4 (type set to the edges). Cards, stills and moving posts use it.
// stillAt  optional: the `t` stills and cards are drawn at, when no moment of the loop is the piece at
//          rest. It is passed to render and post as it is, so it can be null.
// seamless false when `loop` is only a length and the piece never repeats: recordings then
//          dissolve their end into their start.
//
// The page's own view comes from its URL, so the exporter opens `?thumb&<a view's params>`
// and then asks for frames. Each piece lists its views in public/views/<slug>/views.json.
export function exportable(spec) {
  window.__export = { fps: 30, loop: 0, ...spec, ready: true };
}
