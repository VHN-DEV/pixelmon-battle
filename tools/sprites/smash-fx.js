// What the tools that cut the effects of a Pokémon's moves out of XxAlexsmashxX's Smash-style sheets share (lugia-smash-fx.js,
// mewtwo-smash-fx.js): cutting a piece out, and packing the pieces into an atlas the engine reads (pbFxAtlas, engine patch
// 25-sheet-art): public/assets/fx/<name>.png with <name>.json beside it, { <effect>: { <part>: [piece, ...] } }, each piece
// [atlas x, y, w, h, pivot x, pivot y].
const fs = require('node:fs');
const path = require('node:path');
const { writePng } = require('./png');
const { shrink } = require('./sheets');

const FOLDER = path.resolve(__dirname, '..', '..', 'public/assets/fx');
const ATLAS_W = 512;

/** Where a piece cut out of [x, y, w, h] is held: at its middle, or at the middle of its bottom edge. */
const middle = ([x, y, w, h]) => [x + w / 2, y + h / 2];
const onGround = ([x, y, w, h]) => [x + w / 2, y + h];

/**
 * A piece cut out of a sheet, tight round its pixels.
 * @param {[number[], number[] | Function]} piece  the region [x, y, w, h] it is in, and its pivot in the sheet's pixels (a pixel x spans
 *   x..x+1), or how to find it from the tight region (middle, onGround)
 * @param {(x: number, y: number) => ?ArrayLike<number>} pixel  the effect's colour at a pixel of the sheet, nothing where it has none
 * @param {number} [scale]
 * @returns {{px: Uint8Array, w: number, h: number, pivot: number[]}}
 */
function cutPiece([[x, y, w, h], pivot], pixel, scale = 1) {
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (let yy = y; yy < y + h; yy++)
    for (let xx = x; xx < x + w; xx++) if (pixel(xx, yy)) [x0, y0, x1, y1] = [Math.min(x0, xx), Math.min(y0, yy), Math.max(x1, xx), Math.max(y1, yy)];
  if (x1 < 0) throw new Error(`nothing in [${x}, ${y}, ${w}, ${h}]`);
  const tight = { w: x1 - x0 + 1, h: y1 - y0 + 1 }, px = new Uint8Array(tight.w * tight.h * 4);
  for (let yy = 0; yy < tight.h; yy++)
    for (let xx = 0; xx < tight.w; xx++) {
      const colour = pixel(x0 + xx, y0 + yy);
      if (colour) px.set([...colour, 255], (yy * tight.w + xx) * 4);
    }
  const [pivotX, pivotY] = typeof pivot === 'function' ? pivot([x0, y0, tight.w, tight.h]) : pivot;
  return { ...(scale === 1 ? { px, ...tight } : shrink({ px, ...tight }, scale)), pivot: [(pivotX - x0) * scale, (pivotY - y0) * scale] };
}

/**
 * Packs the pieces into one picture, on shelves in the order given, 1 px apart, and writes the atlas.
 * @param {string} name
 * @param {{effect: string, part: string, px: Uint8Array, w: number, h: number, pivot: number[]}[]} cuts
 */
function writeAtlas(name, cuts) {
  let shelfX = 0, shelfY = 0, shelfH = 0;
  const places = cuts.map(({ w, h }) => {
    if (shelfX + w > ATLAS_W) [shelfX, shelfY, shelfH] = [0, shelfY + shelfH + 1, 0];
    const at = [shelfX, shelfY];
    shelfX += w + 1;
    shelfH = Math.max(shelfH, h);
    return at;
  });
  const atlas = { width: ATLAS_W, height: shelfY + shelfH, data: new Uint8Array(ATLAS_W * (shelfY + shelfH) * 4) }, json = {};
  cuts.forEach(({ effect, part, px, w, h, pivot }, i) => {
    const [ax, ay] = places[i];
    for (let y = 0; y < h; y++) atlas.data.set(px.subarray(y * w * 4, (y + 1) * w * 4), ((ay + y) * ATLAS_W + ax) * 4);
    ((json[effect] ??= {})[part] ??= []).push([ax, ay, w, h, ...pivot]);
  });
  fs.mkdirSync(FOLDER, { recursive: true });
  writePng(path.join(FOLDER, `${name}.png`), atlas);
  fs.writeFileSync(path.join(FOLDER, `${name}.json`), JSON.stringify(json) + '\n');
  console.log(`${cuts.length} pieces, atlas ${atlas.width}x${atlas.height}`);
}

module.exports = { cutPiece, middle, onGround, writeAtlas };
