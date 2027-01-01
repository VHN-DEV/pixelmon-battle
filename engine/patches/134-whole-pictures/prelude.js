// Engine patch 134-whole-pictures: a drawing that fails spoils one picture, not the rest of the battle.
//
// A move's drawing that throws (an ellipse of less than no width is enough) breaks the picture off there, and what it had set on the canvas
// between its save() and restore() stayed: after Wailord's Surf by Mew, which began at a fifth of full strength, the whole battle was drawn at
// a fifth to its end, a dark arena without trainers. Every picture starts on a clean canvas now (pbCleanSlate), and the moves that did
// fail no longer do (edits.js).

/** As deep as a picture's save() go, and more. */
const PB_SAVES = 16;

/** Takes back what a picture that broke off has left on ctx. */
function pbCleanSlate(ctx) {
  for (let i = 0; i < PB_SAVES; i++) ctx.restore(); // (does nothing once all is taken back)
  Object.assign(ctx, { globalAlpha: 1, globalCompositeOperation: 'source-over', filter: 'none' });
}
