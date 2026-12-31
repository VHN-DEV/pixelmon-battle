// The pictures of the items, public/assets/items/<id>.png, 24 x 24: every item of Pokémon Showdown, cut out of its one sheet by the number
// its item list has; those the list leaves out (potions, TMs…), which Showdown keeps one by one; the few it has no picture of, from
// PokeAPI's sprites, made smaller; and the site's own Field Hourglass, from its drawing in the Adventure's bag.
//
// Run from the repository root: node tools/sprites/item-icons.js D:/Projects/pokemon <pokeapi>
//   pokeapi: a folder with FROM_POKEAPI's pictures (github.com/PokeAPI/sprites, sprites/items)
const fs = require('node:fs');
const path = require('node:path');
const { readPng, writePng } = require('./png');

const OUT = path.resolve(__dirname, '..', '..', 'public', 'assets', 'items');
const SIZE = 24;
const FROM_POKEAPI = ['black-augurite', 'peat-block', 'scroll-of-darkness', 'scroll-of-waters', 'gimmighoul-coin', 'leaders-crest', 'dynamax-band', 'key-stone'];
/** In Showdown's folder of single pictures and no items: a number, the forms that share an item's look. */
const NO_ITEM = /^(\d+$|kyurem|keldeo|landorus|thundurus|tornadus)/;
/** The sheet's see-through colour (its tRNS, which png.js does not read). */
const isClear = ([r, g, b]) => r === 1 && !g && !b;

const idOf = (name) => name.toLowerCase().replace(/[^a-z0-9]/g, '');
const save = (id, data) => writePng(path.join(OUT, `${id}.png`), { width: SIZE, height: SIZE, data });

/** The picture at place `n` of the sheet, or null for an empty one. */
function cutOut(sheet, n) {
  const across = sheet.width / SIZE, left = (n % across) * SIZE, top = Math.floor(n / across) * SIZE, data = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const from = ((top + y) * sheet.width + left + x) * 4, colour = sheet.data.subarray(from, from + 4);
      if (!isClear(colour)) data.set(colour, (y * SIZE + x) * 4);
    }
  return data.some(Boolean) ? data : null;
}

/** A larger picture, its empty border cut off, made to fit: each pixel the mean of those it covers. */
function madeSmall({ width, height, data }) {
  const alpha = (x, y) => data[(y * width + x) * 4 + 3], xs = [], ys = [];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (alpha(x, y) > 20) xs.push(x), ys.push(y);
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs) + 1, Math.min(...ys), Math.max(...ys) + 1];
  const scale = Math.max(1, (right - left) / (SIZE - 2), (bottom - top) / (SIZE - 2)), out = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const fromX = Math.floor((left + right) / 2 + (x - SIZE / 2) * scale), fromY = Math.floor((top + bottom) / 2 + (y - SIZE / 2) * scale), step = Math.ceil(scale), sum = [0, 0, 0, 0];
      for (let v = fromY; v < fromY + step; v++)
        for (let u = fromX; u < fromX + step; u++) {
          const a = u >= 0 && v >= 0 && u < width && v < height ? alpha(u, v) : 0;
          for (let c = 0; c < 3; c++) sum[c] += a && data[(v * width + u) * 4 + c] * a;
          sum[3] += a;
        }
      // (a hard edge, as pixel art has)
      if (sum[3] / step / step > 110) out.set([sum[0] / sum[3], sum[1] / sum[3], sum[2] / sum[3], 255], (y * SIZE + x) * 4);
    }
  return out;
}

async function make(showdown, pokeapi) {
  const { BattleItems } = require(path.resolve(showdown, 'public', 'client', 'data', 'items.js'));
  const sprites = path.join(showdown, 'assets', 'sprites'), sheet = readPng(path.join(sprites, 'itemicons-sheet.png')), made = new Set();
  const add = (id, data) => { if (data) save(id, data), made.add(id); };
  fs.mkdirSync(OUT, { recursive: true });
  for (const [id, { spritenum }] of Object.entries(BattleItems)) if (spritenum) add(id, cutOut(sheet, spritenum));
  for (const file of fs.readdirSync(path.join(sprites, 'itemicons'))) {
    const id = idOf(path.parse(file).name);
    if (!made.has(id) && !NO_ITEM.test(id)) add(id, readPng(path.join(sprites, 'itemicons', file)).data);
  }
  for (const name of FROM_POKEAPI) add(idOf(name), madeSmall(readPng(path.join(pokeapi, `${name}.png`))));
  const { itemPixelsBig } = await import('../../src/adventure/itemicons.js');
  add('fieldhourglass', itemPixelsBig('fieldhourglass', null, null, SIZE / 16).data);
  console.log(`${made.size} pictures`);
}

const [showdown, pokeapi] = process.argv.slice(2);
if (!pokeapi) throw new Error('which folders have the local Pokémon Showdown and the PokeAPI pictures? (D:/Projects/pokemon <pokeapi>)');
make(showdown, pokeapi);
