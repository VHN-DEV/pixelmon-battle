// Card pictures of the two mice of Tandemaus alone, its skins Shirt (public/assets/cards/0924-0001.gif) and Pants (0924-0002.gif), which
// nobody has drawn: each cut out of the picture of both (card-art.js) along its outline.
//
// Run from the repository root: node tools/sprites/tandemaus-cards.js
const path = require('node:path');
const { readGif, writeGif } = require('./gif');
const { toLab } = require('./skin-cards');

const CARDS = path.join(__dirname, '..', '..', 'public', 'assets', 'cards');
/** The frames of each, to and fro: on the others it hugs the other mouse. */
const MICE = [
  { dex: '0924-0001', isFront: true, frames: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1] },
  { dex: '0924-0002', isFront: false, frames: [1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 2] },
];
/** Darker than this is outline. */
const OUTLINE = 0.6;

/** The pixels of one mouse: what its outline encloses, and that. */
function cutOut(data, w, isFront) {
  const around = (i) => [i - 1, i + 1, i - w, i + w, i - w - 1, i - w + 1, i + w - 1, i + w + 1];
  const isDrawn = (i) => data[i * 4 + 3] > 0;
  const isOutline = (i) => isDrawn(i) && toLab(data.subarray(i * 4, i * 4 + 3))[0] < OUTLINE;
  const parts = [];
  const seen = new Set();
  for (let start = 0; start < data.length / 4; start++) {
    if (!isDrawn(start) || isOutline(start) || seen.has(start)) continue;
    const part = new Set([start]);
    for (const i of part) for (const next of around(i).slice(0, 4)) if (isDrawn(next) && !isOutline(next)) part.add(next);
    for (const i of part) seen.add(i);
    parts.push([...part]);
  }
  // (the two largest are their heads with the ears; the hands and what the lines of an ear part off go with the nearer one)
  const x = (part) => part.reduce((total, i) => total + (i % w), 0) / part.length;
  const [left, right] = parts
    .toSorted((one, other) => other.length - one.length)
    .slice(0, 2)
    .toSorted((one, other) => x(one) - x(other));
  const [own, others] = isFront ? [right, left] : [left, right];
  const inside = parts.filter((part) => part === own || (part !== others && Math.abs(x(part) - x(own)) < Math.abs(x(part) - x(others))));
  return new Set(inside.flat().flatMap((i) => [i, ...around(i).filter(isOutline)]));
}

for (const folder of ['', 'shiny']) {
  const both = readGif(path.join(CARDS, folder, '0924.gif'));
  for (const { dex, isFront, frames } of MICE) {
    const cut = frames.map((f) => ({ data: both.frames[f].data, mouse: cutOut(both.frames[f].data, both.width, isFront) }));
    // as large as it needs
    const columns = cut.flatMap(({ mouse }) => [...mouse].map((i) => i % both.width));
    const rows = cut.flatMap(({ mouse }) => [...mouse].map((i) => Math.floor(i / both.width)));
    const [left, top] = [columns, rows].map((all) => all.reduce((a, b) => Math.min(a, b)));
    const [w, h] = [
      [columns, left],
      [rows, top],
    ].map(([all, first]) => all.reduce((a, b) => Math.max(a, b)) - first + 1);
    const made = cut.map(({ data, mouse }, n) => {
      const out = new Uint8Array(w * h * 4);
      for (const i of mouse)
        out.set(data.subarray(i * 4, i * 4 + 4), ((Math.floor(i / both.width) - top) * w + (i % both.width) - left) * 4);
      return { data: out, ms: both.frames[frames[n]].ms };
    });
    writeGif(path.join(CARDS, folder, `${dex}.gif`), { w, h, frames: made });
  }
}
