// Card pictures (public/assets/cards/0869-<n>.gif) of Alcremie's creams with another sweet than the strawberry. Those with the strawberry are
// drawn moving (card-art.js); the others only still, in PokeAPI's set, but the same drawing pixel for pixel. So what the still one has in
// other pixels, the sweets on the ears and the eyes in their colour, is laid on every frame of the moving one, where the strawberries are.
//
// Run from the repository root: node tools/sprites/alcremie-cards.js
const fs = require('node:fs');
const path = require('node:path');
const { readPng } = require('./png');
const { readGif, writeGif } = require('./gif');

const CARDS = path.join(__dirname, '..', '..', 'public', 'assets', 'cards');
const STILLS = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/869-';
/** In the order of their dex: 0869, 0869-0001, … */
const CREAMS = 'vanilla-cream ruby-cream matcha-cream mint-cream lemon-cream salted-cream ruby-swirl caramel-swirl rainbow-swirl'.split(
  ' ',
);
const SWEETS = ['strawberry', 'berry', 'love', 'star', 'clover', 'flower', 'ribbon'];
/** Where a still picture has the first frame's top left corner. */
const CORNER = { x: 25, y: 5 };
/** What moves each in its own way, on the first frame: the sweets left and right, the eyes. */
const PARTS = [
  { left: 4, right: 14, top: 29, bottom: 37 },
  { left: 28, right: 38, top: 30, bottom: 38 },
  { left: 15, right: 19, top: 42, bottom: 47 },
  { left: 22, right: 24, top: 43, bottom: 46 },
];

const dexOf = (cream, sweet) => {
  const n = CREAMS.indexOf(cream) * SWEETS.length + SWEETS.indexOf(sweet);
  return n ? `0869-${String(n).padStart(4, '0')}` : '0869';
};
/** A pixel's colour, '' where there is none. */
const colourAt = (data, i) => (data[i * 4 + 3] ? data.subarray(i * 4, i * 4 + 3).join() : '');
const colours = (data) => Array.from({ length: data.length / 4 }, (_, i) => colourAt(data, i));

/** A still picture's colours, as large as the moving one's frames. */
async function readStill(cream, sweet, { width, height }) {
  const response = await fetch(`${STILLS}${cream}-${sweet}-sweet.png`);
  if (!response.ok) throw new Error(`${cream} ${sweet}: ${response.status}`);
  const file = path.join(fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'alcremie-')), 'still.png');
  fs.writeFileSync(file, Buffer.from(await response.arrayBuffer()));
  const still = readPng(file);
  fs.rmSync(path.dirname(file), { recursive: true });
  return Array.from({ length: width * height }, (_, i) =>
    colourAt(still.data, (Math.floor(i / width) + CORNER.y) * still.width + (i % width) + CORNER.x),
  );
}

/** How far some pixels of the first frame have moved on each frame: where most of them are found again. */
function follow(pixels, frames, width) {
  const [first] = frames;
  return frames.map((frame) => {
    let best = { found: -1 };
    for (let y = -18; y <= 10; y++)
      for (let x = -5; x <= 5; x++) {
        const found = pixels.filter((i) => frame[i + y * width + x] === first[i]).length;
        if (found > best.found) best = { found, by: y * width + x };
      }
    if (best.found < pixels.length * 0.7) throw new Error(`lost on a frame: ${best.found} of ${pixels.length} pixels`);
    return best.by;
  });
}

async function main() {
  const gifOf = (dex) => readGif(path.join(CARDS, `${dex}.gif`));
  const plain = gifOf('0869');
  const { width, height } = plain;
  const frames = plain.frames.map(({ data }) => colours(data));
  const stills = {};
  await Promise.all(
    CREAMS.flatMap((cream) => SWEETS.map(async (sweet) => ((stills[cream] ??= {})[sweet] = await readStill(cream, sweet, plain)))),
  );
  const isIn = (part, i) => {
    const [x, y] = [i % width, Math.floor(i / width)];
    return x >= part.left && x <= part.right && y >= part.top && y <= part.bottom;
  };
  // the pixels some sweet has otherwise than the strawberry, and their way through the frames
  const { strawberry, ...others } = stills[CREAMS[0]];
  const changed = strawberry.flatMap((colour, i) => (Object.values(others).some((still) => still[i] !== colour) ? [i] : []));
  const parts = PARTS.map((part) => changed.filter((i) => isIn(part, i)));
  if (parts.flat().length !== changed.length) throw new Error('the sweets lie elsewhere');
  const ways = parts.map((pixels) => follow(pixels, frames, width));

  const make = (from, cream, sweet, file) => {
    const moving = gifOf(from);
    // (a few shades of the still pictures are a little off, and a shiny's cream is another)
    const shown = new Map(stills[cream].strawberry.map((colour, i) => [colour, colourAt(moving.frames[0].data, i)]));
    const made = moving.frames.map(({ data, ms }, f) => {
      const out = Uint8Array.from(data);
      parts.forEach((pixels, p) => {
        for (const i of pixels) {
          const colour = stills[cream][sweet][i];
          if (colour === stills[cream].strawberry[i]) continue;
          const rgb = shown.get(colour) ?? colour;
          out.set(rgb ? [...rgb.split(',').map(Number), 255] : [0, 0, 0, 0], (i + ways[p][f]) * 4);
        }
      });
      return { data: out, ms };
    });
    writeGif(path.join(CARDS, file), { w: width, h: height, frames: made });
  };
  for (const cream of CREAMS)
    for (const sweet of SWEETS.slice(1)) make(dexOf(cream, 'strawberry'), cream, sweet, `${dexOf(cream, sweet)}.gif`);
  // (the vanilla ones are all the game has a shiny of)
  for (const sweet of SWEETS.slice(1)) make('shiny/0869', CREAMS[0], sweet, `shiny/${dexOf(CREAMS[0], sweet)}.gif`);
}

main();
