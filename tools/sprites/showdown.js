// Pokémon and forms nobody has drawn Pokémon Mystery Dungeon sprites of (SpriteCollab, checked 2026-12-22), from the animated front and
// back sprites of the Smogon Sprite Project, as Pokémon Showdown serves them (play.pokemonshowdown.com/sprites: gen5ani, gen5ani-back,
// their -shiny folders, and gen5-back's stills for those with no animated back; the 14 species of 2026-12-30: ani, ani-back). Their idle loop is kept as drawn; posing.js makes the
// battle animations out of its frames. The sprites are free to use, not for profit, with credit to the project (docs/ghi-cong.md).
// Mega Chandelure, Mega Meganium and Brambleghast are Ghasty001's, better drawn than Showdown's, whose are made out of 3D models:
// github.com/Ghasty001/Animated_sprites_by_Ghasty001 (CHANDELURE_Mega, MEGANIUM_Mega, in
// FRONT_SHINY MEGANIUM_1, BRAMBLEGHAST), free to use with credit (docs/ghi-cong.md). The other Megas of Legends: Z-A, both of Magearna's and that
// of Lucario (Z) too, are stills by DoveKyle (Kyle Dovey), as PokeAPI has them before it fits them into 96 x 96
// px (github.com/PokeAPI/sprites/pull/236, za_megas.zip: mega_front/<PokeAPI's number>.png and so on), free to use with credit (docs/ghi-cong.md).
// Another 39 (Zarude, Wo-Chien, Ogerpon's Tera forms...) are PokeRogue's, drawn by hand where Showdown's are made out of 3D models:
// github.com/pagefaultgames/pokerogue-assets, branch beta, images/pokemon/{,back/,shiny/,back/shiny/}<number>[-<form>].png and .json,
// CC BY-NC-SA 4.0; docs/ghi-cong.md lists them, docs/ghi-cong-pokerogue.md the artists.
//
// Run from the repository root: node tools/sprites/showdown.js <folder> [id ...]
//   folder: <folder>/{front,back,front-shiny,back-shiny}/<id>.gif or .png (.png and .json: an atlas of several frames)
// It writes the sheets and the entry in public/adventure/anims.json (isRanked: in public/assets/sprites/anims.json too); the Pokémon
// themselves: tools/species/new-species.js.
const fs = require('node:fs');
const path = require('node:path');
const { readPng } = require('./png');
const { readGif } = require('./gif');
const { readMarkers, addToAnimData, editJsonEntry, writeJsonEntry } = require('./sheets');
const { PUBLIC, makeAnimations } = require('./posing');

/**
 * By Showdown's name: dex, the game's id for it (SpriteCollab's number for the form); mouth, where it is on the first frame of the front
 * sprite and of the back one (moves come out there), px, read off the picture; mirrored: the sides drawn the other way round than all
 * others (front: looking down to the right, back: up to the left), they are turned round first, and their mouth's place is told on the
 * turned one; unpainted: the side whose shiny sprite still has parts in their normal colours; backTimes: its back is drawn smaller than
 * its front, it is made so many times as large (so is its mouth's place there); isRanked: a Pokémon of public/roster.json turns into
 * it, so its table goes in the engine's own list as well (a battle of such Pokémon alone loads no other).
 */
const SPRITES = {
  trumbeak: {
    dex: '0732',
    mouth: [
      [4, 24],
      [41, 23],
    ],
  },
  gumshoos: {
    dex: '0735',
    mouth: [
      [11, 20],
      [62, 17],
    ],
  },
  shiinotic: {
    dex: '0756',
    mouth: [
      [47, 39],
      [48, 39],
    ],
  },
  mrrime: {
    dex: '0866',
    mouth: [
      [30, 26],
      [40, 16],
    ],
  },
  wochien: {
    dex: '1001',
    mouth: [
      [20, 27],
      [50, 22],
    ],
    mirrored: ['front', 'back'],
  },
  chienpao: {
    dex: '1002',
    mouth: [
      [13, 16],
      [70, 14],
    ],
  },
  oranguru: {
    dex: '0765',
    mouth: [
      [25, 38],
      [57, 20],
    ],
  },
  zarude: {
    dex: '0893',
    mouth: [
      [30, 26],
      [62, 20],
    ],
  },
  maschiff: {
    dex: '0942',
    mouth: [
      [10, 29],
      [53, 22],
    ],
  },
  shroodle: {
    dex: '0944',
    mouth: [
      [2, 27],
      [27, 21],
    ],
  },
  brambleghast: {
    dex: '0947',
    mouth: [
      [43, 56],
      [50, 46],
    ],
  },
  toedscruel: {
    dex: '0949',
    mouth: [
      [32, 38],
      [40, 42],
    ],
    unpainted: 'front',
  },
  klawf: {
    dex: '0950',
    mouth: [
      [30, 18],
      [36, 6],
    ],
  },
  rabsca: {
    dex: '0954',
    mouth: [
      [23, 58],
      [24, 56],
    ],
  },
  ironboulder: {
    dex: '1022',
    mouth: [
      [15, 37],
      [80, 42],
    ],
  },
  ironcrown: {
    dex: '1023',
    mouth: [
      [7, 22],
      [69, 24],
    ],
  },
  'beedrill-mega': {
    dex: '0015-0001',
    mouth: [
      [54, 40],
      [52, 33],
    ],
  },
  'salamence-mega': {
    dex: '0373-0001',
    mouth: [
      [27, 32],
      [74, 25],
    ],
  },
  'mewtwo-megax': {
    dex: '0150-0001',
    mouth: [
      [24, 23],
      [54, 25],
    ],
  },
  'meowth-gmax': {
    dex: '0052-0003',
    mouth: [
      [27, 42],
      [86, 33],
    ],
  },
  'eevee-gmax': {
    dex: '0133-0001',
    mouth: [
      [26, 36],
      [64, 40],
    ],
  },
  'garbodor-gmax': {
    dex: '0569-0001',
    mouth: [
      [62, 20],
      [52, 18],
    ],
  },
  'cinderace-gmax': {
    dex: '0815-0001',
    mouth: [
      [39, 13],
      [57, 12],
    ],
  },
  'orbeetle-gmax': {
    dex: '0826-0001',
    mouth: [
      [31, 30],
      [71, 49],
    ],
  },
  'drednaw-gmax': {
    dex: '0834-0001',
    mouth: [
      [40, 32],
      [84, 32],
    ],
  },
  'coalossal-gmax': {
    dex: '0839-0001',
    mouth: [
      [46, 46],
      [62, 30],
    ],
  },
  'flapple-gmax': {
    dex: '0841-0001',
    mouth: [
      [35, 12],
      [58, 24],
    ],
  },
  'appletun-gmax': {
    dex: '0842-0001',
    mouth: [
      [35, 12],
      [58, 24],
    ],
  },
  'hatterene-gmax': {
    dex: '0858-0001',
    mouth: [
      [24, 25],
      [62, 24],
    ],
  },
  'pikachu-gmax': {
    dex: '0025-0001',
    mouth: [
      [30, 54],
      [78, 56],
    ],
  },
  'kingler-gmax': {
    dex: '0099-0001',
    mouth: [
      [46, 43],
      [60, 40],
    ],
  },
  'melmetal-gmax': {
    dex: '0809-0001',
    mouth: [
      [51, 39],
      [38, 39],
    ],
  },
  'rillaboom-gmax': {
    dex: '0812-0001',
    mouth: [
      [41, 24],
      [49, 26],
    ],
  },
  'inteleon-gmax': {
    dex: '0818-0001',
    mouth: [
      [35, 23],
      [66, 33],
    ],
  },
  'corviknight-gmax': {
    dex: '0823-0001',
    mouth: [
      [46, 20],
      [49, 25],
    ],
  },
  'sandaconda-gmax': {
    dex: '0844-0001',
    mouth: [
      [34, 15],
      [64, 16],
    ],
  },
  'copperajah-gmax': {
    dex: '0879-0001',
    mouth: [
      [40, 30],
      [79, 50],
    ],
  },
  'duraludon-gmax': {
    dex: '0884-0001',
    mouth: [
      [49, 14],
      [46, 11],
    ],
  },
  'pikachu-original': {
    dex: '0025-0008',
    mouth: [
      [13, 19],
      [38, 18],
    ],
  },
  'pikachu-hoenn': {
    dex: '0025-0009',
    mouth: [
      [13, 19],
      [38, 18],
    ],
  },
  'pikachu-sinnoh': {
    dex: '0025-0010',
    mouth: [
      [13, 19],
      [38, 18],
    ],
  },
  'pikachu-unova': {
    dex: '0025-0011',
    mouth: [
      [13, 19],
      [38, 18],
    ],
  },
  'pikachu-kalos': {
    dex: '0025-0012',
    mouth: [
      [13, 19],
      [38, 18],
    ],
  },
  'pikachu-alola': {
    dex: '0025-0013',
    mouth: [
      [13, 19],
      [38, 18],
    ],
  },
  'pikachu-partner': {
    dex: '0025-0014',
    mouth: [
      [13, 19],
      [38, 18],
    ],
  },
  'pikachu-world': {
    dex: '0025-0015',
    mouth: [
      [13, 19],
      [62, 41],
    ],
  },
  'victreebel-mega': {
    dex: '0071-0001',
    mouth: [
      [30, 46],
      [38, 37],
    ],
  },
  'starmie-mega': {
    dex: '0121-0001',
    mouth: [
      [23, 29],
      [25, 35],
    ],
  },
  'pinsir-mega': {
    dex: '0127-0001',
    mouth: [
      [39, 40],
      [49, 27],
    ],
    unpainted: 'back',
  },
  'meganium-mega': {
    dex: '0154-0001',
    mouth: [
      [31, 33],
      [76, 37],
    ],
    backTimes: 1.4,
  },
  'feraligatr-mega': {
    dex: '0160-0001',
    mouth: [
      [31, 43],
      [54, 48],
    ],
  },
  'heracross-mega': {
    dex: '0214-0001',
    mouth: [
      [35, 50],
      [50, 43],
    ],
  },
  'garchomp-mega': {
    dex: '0445-0001',
    mouth: [
      [46, 16],
      [55, 18],
    ],
  },
  'lucario-megaz': {
    dex: '0448-0002',
    mouth: [
      [21, 22],
      [48, 21],
    ],
  },
  'heatran-mega': {
    dex: '0485-0001',
    mouth: [
      [54, 21],
      [80, 18],
    ],
  },
  'emboar-mega': {
    dex: '0500-0001',
    mouth: [
      [34, 42],
      [41, 26],
    ],
  },
  'audino-mega': {
    dex: '0531-0001',
    mouth: [
      [18, 29],
      [25, 28],
    ],
  },
  'scolipede-mega': {
    dex: '0545-0001',
    mouth: [
      [22, 53],
      [60, 55],
    ],
  },
  'chandelure-mega': {
    dex: '0609-0001',
    mouth: [
      [53, 56],
      [55, 59],
    ],
  },
  'golurk-mega': {
    dex: '0623-0001',
    mouth: [
      [50, 35],
      [50, 32],
    ],
  },
  'chesnaught-mega': {
    dex: '0652-0001',
    mouth: [
      [37, 38],
      [80, 34],
    ],
  },
  'pyroar-mega': {
    dex: '0668-0001',
    mouth: [
      [24, 54],
      [66, 52],
    ],
  },
  'meowstic-mmega': {
    dex: '0678-0001',
    mouth: [
      [23, 37],
      [17, 37],
    ],
  },
  'malamar-mega': {
    dex: '0687-0001',
    mouth: [
      [43, 33],
      [47, 29],
    ],
  },
  'scovillain-mega': {
    dex: '0952-0001',
    mouth: [
      [10, 29],
      [75, 30],
    ],
  },
  'glimmora-mega': {
    dex: '0970-0001',
    mouth: [
      [41, 46],
      [53, 46],
    ],
  },
  'baxcalibur-mega': {
    dex: '0998-0001',
    mouth: [
      [11, 40],
      [84, 42],
    ],
  },
  'necrozma-duskmane': {
    dex: '0800-0001',
    mouth: [
      [27, 38],
      [89, 36],
    ],
  },
  'necrozma-dawnwings': {
    dex: '0800-0002',
    mouth: [
      [57, 24],
      [34, 20],
    ],
  },
  'calyrex-ice': {
    dex: '0898-0001',
    mouth: [
      [37, 26],
      [46, 22],
    ],
  },
  'calyrex-shadow': {
    dex: '0898-0002',
    mouth: [
      [5, 33],
      [79, 31],
    ],
  },
  'darmanitan-galarzen': {
    dex: '0555-0003',
    mouth: [
      [48, 107],
      [61, 84],
    ],
  },
  gimmighoul: {
    dex: '0999',
    mouth: [
      [17, 34],
      [20, 30],
    ],
  },
  stunfiskgalar: {
    dex: '0618-0001',
    mouth: [
      [21, 24],
      [35, 25],
    ],
  },
  'oinkologne-f': {
    dex: '0916-f',
    mouth: [
      [10, 37],
      [42, 22],
    ],
    mirrored: ['front'],
  },
  'squawkabilly-blue': {
    dex: '0931-0001',
    mouth: [
      [36, 41],
      [67, 38],
    ],
  },
  'squawkabilly-yellow': {
    dex: '0931-0002',
    mouth: [
      [36, 41],
      [67, 38],
    ],
  },
  'squawkabilly-white': {
    dex: '0931-0003',
    mouth: [
      [36, 41],
      [67, 38],
    ],
  },
  'ogerpon-tealtera': {
    dex: '1017-0008',
    mouth: [
      [31, 53],
      [58, 46],
    ],
  },
  'ogerpon-wellspringtera': {
    dex: '1017-0009',
    mouth: [
      [32, 59],
      [57, 45],
    ],
  },
  'ogerpon-hearthflametera': {
    dex: '1017-0010',
    mouth: [
      [32, 60],
      [60, 50],
    ],
  },
  'ogerpon-cornerstonetera': {
    dex: '1017-0011',
    mouth: [
      [40, 55],
      [58, 46],
    ],
  },
  'magearna-mega': {
    dex: '0801-0002',
    isRanked: true,
    mouth: [
      [43, 27],
      [42, 24],
    ],
  },
  'magearna-originalmega': {
    dex: '0801-0003',
    mouth: [
      [43, 27],
      [42, 24],
    ],
  },
  'terapagos-stellar': {
    dex: '1024-0002',
    mouth: [
      [27, 64],
      [77, 47],
    ],
  },
  'pikachu-rockstar': {
    dex: '0025-0002',
    mouth: [
      [19, 33],
      [60, 32],
    ],
  },
  'pikachu-belle': {
    dex: '0025-0003',
    mouth: [
      [13, 34],
      [52, 33],
    ],
  },
  'pikachu-popstar': {
    dex: '0025-0004',
    mouth: [
      [22, 32],
      [68, 32],
    ],
  },
  'pikachu-phd': {
    dex: '0025-0005',
    mouth: [
      [19, 33],
      [65, 33],
    ],
  },
  'furfrou-heart': {
    dex: '0676-0001',
    mouth: [
      [27, 37],
      [69, 37],
    ],
  },
  'furfrou-star': {
    dex: '0676-0002',
    mouth: [
      [27, 37],
      [69, 37],
    ],
  },
  'furfrou-diamond': {
    dex: '0676-0003',
    mouth: [
      [27, 37],
      [69, 37],
    ],
  },
  'furfrou-debutante': {
    dex: '0676-0004',
    mouth: [
      [27, 37],
      [69, 37],
    ],
  },
  'furfrou-matron': {
    dex: '0676-0005',
    mouth: [
      [27, 37],
      [69, 37],
    ],
  },
  'furfrou-dandy': {
    dex: '0676-0006',
    mouth: [
      [27, 37],
      [69, 37],
    ],
  },
  'furfrou-lareine': {
    dex: '0676-0007',
    mouth: [
      [27, 37],
      [69, 37],
    ],
  },
  'furfrou-pharaoh': {
    dex: '0676-0009',
    mouth: [
      [27, 37],
      [69, 37],
    ],
  },
  'zarude-dada': {
    dex: '0893-0001',
    mouth: [
      [31, 22],
      [62, 18],
    ],
  },
  'dudunsparce-threesegment': {
    dex: '0982-0001',
    mouth: [
      [8, 52],
      [86, 20],
    ],
  },
};
const MOST_FRAMES = 16; // in the idle loop: a sheet is that many frames wide and 8 rows high
const LOOP_MS = [700, 2600]; // a loop between these, or the sheets get too large
const TICKS = 60 / 1000; // the engine's, a millisecond

/** The frames of a TexturePacker atlas, <file>.png and .json, in the order of their names. PokeRogue shows ten a second. */
function readAtlas(file) {
  const sheet = readPng(`${file}.png`),
    atlas = JSON.parse(fs.readFileSync(`${file}.json`, 'utf8')),
    parts = (atlas.textures ? atlas.textures[0] : atlas).frames.sort((a, b) => (a.filename < b.filename ? -1 : 1)),
    { w: width, h: height } = parts[0].sourceSize;
  const frames = parts.map(({ frame, spriteSourceSize: place }) => {
    const data = new Uint8Array(width * height * 4);
    for (let y = 0; y < frame.h; y++) {
      const from = ((frame.y + y) * sheet.width + frame.x) * 4;
      data.set(sheet.data.subarray(from, from + frame.w * 4), ((place.y + y) * width + place.x) * 4);
    }
    return { data, ms: 100 };
  });
  return { width, height, frames };
}

/** A sprite's frames, { width, height, frames: { data, ms }[] }, whichever file there is of it. */
function readSprite(folder, side, id) {
  const file = path.join(folder, side, id);
  if (fs.existsSync(`${file}.gif`)) return readGif(`${file}.gif`);
  if (fs.existsSync(`${file}.json`)) return readAtlas(file);
  if (!fs.existsSync(`${file}.png`)) return null;
  const { width, height, data } = readPng(`${file}.png`);
  return { width, height, frames: [{ data, ms: 100 }] };
}

/** A sprite `times` as large, its colours as they are. */
function enlarged({ width, height, frames }, times) {
  const w = Math.round(width * times),
    h = Math.round(height * times);
  const large = ({ data, ms }) => {
    const out = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const from = (Math.floor((y * height) / h) * width + Math.floor((x * width) / w)) * 4;
        out.set(data.subarray(from, from + 4), (y * w + x) * 4);
      }
    return { data: out, ms };
  };
  return { width: w, height: h, frames: frames.map(large) };
}

/**
 * Where a shiny sprite's frame `other` lies best over the normal sprite's frame `one`, no more than FAR px off: { dx, dy, apart },
 * `apart` the number of pixels only one of the two has.
 */
function lieOver(sprite, one, shiny, other, FAR = 20) {
  const { width: w, height: h } = sprite;
  const at = (x, y) => (x < 0 || y < 0 || x >= shiny.width || y >= shiny.height ? -1 : (y * shiny.width + x) * 4);
  let shift = null,
    least = Infinity;
  for (let dy = -FAR; dy <= FAR; dy++)
    for (let dx = -FAR; dx <= FAR; dx++) {
      let apart = 0;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++)
          if (one[(y * w + x) * 4 + 3] > 0 !== (at(x + dx, y + dy) >= 0 && other[at(x + dx, y + dy) + 3] > 0)) apart++;
      if (apart < least) ((least = apart), (shift = { dx, dy, apart }));
    }
  return shift;
}

/**
 * What a sprite's colours turn to when it is shiny, [normal, shiny][], each [r, g, b]: read off where the first frames of the two looks
 * lie best over each other (Showdown cuts a few of them otherwise).
 */
function coloursOf(sprite, shiny) {
  const { width: w, height: h } = sprite,
    one = sprite.frames[0].data,
    other = shiny.frames[0].data,
    shift = lieOver(sprite, one, shiny, other, Math.max(20, Math.abs(shiny.width - w), Math.abs(shiny.height - h)));
  const at = (x, y) => (x < 0 || y < 0 || x >= shiny.width || y >= shiny.height ? -1 : (y * shiny.width + x) * 4);
  const votes = new Map();
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4,
        j = at(x + shift.dx, y + shift.dy);
      if (!one[i + 3] || j < 0 || !other[j + 3]) continue;
      const from = one.subarray(i, i + 3).join(),
        to = other.subarray(j, j + 3).join();
      if (!votes.has(from)) votes.set(from, new Map());
      votes.get(from).set(to, (votes.get(from).get(to) || 0) + 1);
    }
  return [...votes].map(([from, all]) => [from, [...all].sort((a, b) => b[1] - a[1])[0][0]].map((rgb) => rgb.split(',').map(Number)));
}

/**
 * A shiny sprite frame for frame with the normal one. Where Showdown's is cut otherwise, for each normal frame the shiny one that lies
 * best over it; where it is a still, the normal frames in its colours.
 */
function shinyOf(sprite, shiny) {
  if (!shiny || (shiny.width === sprite.width && shiny.height === sprite.height && shiny.frames.length === sprite.frames.length))
    return shiny;
  if (shiny.frames.length > 1) {
    const { width: w, height: h } = sprite,
      far = Math.max(4, Math.abs(shiny.width - w), Math.abs(shiny.height - h));
    const frames = sprite.frames.map(({ data, ms }) => {
      const over = shiny.frames.map((frame) => ({ frame, ...lieOver(sprite, data, shiny, frame.data, far) })),
        { frame, dx, dy } = over.sort((a, b) => a.apart - b.apart)[0],
        out = new Uint8Array(data.length);
      for (let y = Math.max(0, -dy); y < Math.min(h, shiny.height - dy); y++)
        for (let x = Math.max(0, -dx); x < Math.min(w, shiny.width - dx); x++) {
          const from = ((y + dy) * shiny.width + x + dx) * 4;
          out.set(frame.data.subarray(from, from + 4), (y * w + x) * 4);
        }
      return { data: out, ms };
    });
    return { ...sprite, frames };
  }
  const turnsTo = new Map(coloursOf(sprite, shiny).map(([from, to]) => [from.join(), to]));
  const frames = sprite.frames.map(({ data, ms }) => {
    const out = Uint8Array.from(data);
    for (let i = 0; i < out.length; i += 4) if (out[i + 3]) out.set(turnsTo.get(out.subarray(i, i + 3).join()) || [], i);
    return { data: out, ms };
  });
  return { ...sprite, frames };
}

/** How far apart two frames are: the share of the body's pixels that differ. */
function difference(a, b) {
  let apart = 0,
    body = 0;
  for (let i = 0; i < a.length; i += 4) {
    if (!a[i + 3] && !b[i + 3]) continue;
    body++;
    if (a[i + 3] !== b[i + 3] || Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 48) apart++;
  }
  return apart / body;
}

/**
 * The part of an animation that plays over and over with the least of a jump, from its first frame: its frames' numbers, no more than
 * MOST_FRAMES (evenly thinned out), and how long they last.
 */
function idleLoop({ frames }) {
  const lengths = [];
  let ms = 0;
  for (let end = 1; end <= frames.length; end++) {
    ms += frames[end - 1].ms;
    const next = frames[end % frames.length].data;
    if (end === frames.length || (ms >= LOOP_MS[0] && ms <= LOOP_MS[1]))
      lengths.push({ end, ms, jump: end === frames.length ? 0 : difference(frames[0].data, next) });
  }
  // the whole animation when it is short, else the best-closing part of it
  const whole = lengths.find((l) => l.end === frames.length),
    { end, ms: total } =
      whole.ms <= LOOP_MS[1] ? whole : lengths.filter((l) => l !== whole).sort((a, b) => a.jump - b.jump || a.end - b.end)[0] || whole;
  const count = Math.min(MOST_FRAMES, end);
  return { picks: Array.from({ length: count }, (_, i) => Math.floor((i * end) / count)), ms: total };
}

/** Where a spot of the first frame has moved to on each frame: the place round the last one whose pixels are most like it. */
function follow({ width, height, frames }, spot) {
  const HALF = 6,
    STEP = 2,
    first = frames[0].data;
  let last = spot;
  return frames.map(({ data }) => {
    let best = last,
      least = Infinity;
    for (let dy = -STEP; dy <= STEP; dy++)
      for (let dx = -STEP; dx <= STEP; dx++) {
        let sum = (dx * dx + dy * dy) * 4; // (nothing to choose between two places: the nearer)
        for (let y = -HALF; y <= HALF; y++)
          for (let x = -HALF; x <= HALF; x++) {
            const at = (px, py) => (px < 0 || py < 0 || px >= width || py >= height ? -1 : (py * width + px) * 4);
            const a = at(spot.x + x, spot.y + y),
              b = at(last.x + dx + x, last.y + dy + y);
            for (let c = 0; c < 3; c++)
              sum += Math.abs((a < 0 || !first[a + 3] ? 128 : first[a + c]) - (b < 0 || !data[b + 3] ? 128 : data[b + c]));
          }
        if (sum < least) ((least = sum), (best = { x: last.x + dx, y: last.y + dy }));
      }
    return (last = best);
  });
}

/** The box a drawing fills, and its feet: the middle of its lowest rows. */
function bodyOf({ width, height, frames }) {
  const { data } = frames[0],
    filled = [];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (data[(y * width + x) * 4 + 3]) filled.push({ x, y });
  const xs = filled.map((p) => p.x),
    ys = filled.map((p) => p.y),
    top = Math.min(...ys),
    bottom = Math.max(...ys),
    left = Math.min(...xs),
    right = Math.max(...xs);
  const feet = filled.filter((p) => p.y > bottom - (bottom - top) * 0.15).map((p) => p.x),
    from = Math.min(...feet),
    to = Math.max(...feet);
  return {
    size: bottom - top + 1,
    wide: right - left + 1,
    middle: { x: Math.round((left + right) / 2), y: Math.round((top + bottom) / 2) },
    feet: { x: Math.round((from + to) / 2), y: bottom, wide: to - from + 1 },
  };
}

const turned = ({ data }, w, h) => {
  const out = new Uint8Array(data.length);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) out.set(data.subarray((y * w + x) * 4, (y * w + x) * 4 + 4), (y * w + w - 1 - x) * 4);
  return { data: out };
};

/** One side of a Pokémon as posing.js takes it: the drawings of its loop, facing the way it is drawn and turned round. */
function side(sprite, shinySprite, spot, count) {
  const shiny = shinyOf(sprite, shinySprite);
  const { width: w, height: h, frames } = sprite,
    body = bodyOf(sprite),
    { picks, ms } = idleLoop(sprite),
    mouths = follow(sprite, { x: spot[0], y: spot[1] });
  const hand = Math.round(body.wide * 0.25),
    ground = { x: body.feet.x, y: body.feet.y - Math.round(body.size * 0.05) };
  const chosen = count && picks.length > 1 ? Array.from({ length: count }, (_, i) => picks[Math.floor((i * picks.length) / count)]) : picks;
  const still = (i, isTurned) => {
    const at = (p) => (isTurned ? { x: w - 1 - p.x, y: p.y } : p),
      look = (from) => (isTurned ? turned(from, w, h) : from).data;
    const shift = { x: mouths[i].x - spot[0], y: mouths[i].y - spot[1] },
      { x, y } = body.middle;
    const marks = {
      center: { x: x + Math.round(shift.x / 2), y: y + Math.round(shift.y / 2) },
      head: mouths[i],
      lh: { x: x - hand, y },
      rh: { x: x + hand, y },
    };
    return {
      w,
      h,
      ground: at(ground),
      looks: { normal: look(frames[i]), ...(shiny ? { shiny: look(shiny.frames[i]) } : {}) },
      marks: Object.fromEntries(Object.entries(marks).map(([key, p]) => [key, at(p)])),
      isStep: sprite.areSteps,
    };
  };
  return { body, ms, drawn: chosen.map((i) => still(i, false)), turned: chosen.map((i) => still(i, true)) };
}

/** The shadow every SpriteCollab sheet has, its pixels round its middle. */
function commonShadow() {
  const { w, h } = { w: 32, h: 56 },
    img = readPng(path.join(PUBLIC, 'assets/sprites/0512/Idle-Shadow.png')),
    { x: mx, y: my } = readMarkers(img, w, h, 0, 0).centroid,
    found = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const colour = [...img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 4)];
      if (colour[3]) found.push({ x: x - Math.floor(mx), y: y - Math.floor(my), colour });
    }
  return found;
}

/** A side's shiny sprite whose artist left some parts in their normal colours: those turn to what they do on the other side. */
function painted(sprite, shiny, other, otherShiny) {
  const turnsTo = new Map(coloursOf(other, otherShiny).map(([from, to]) => [from.join(), to]));
  const frames = shiny.frames.map(({ data, ms }, n) => {
    const normal = sprite.frames[n].data,
      out = Uint8Array.from(data);
    for (let i = 0; i < out.length; i += 4) {
      const colour = out.subarray(i, i + 3).join();
      if (out[i + 3] && colour === normal.subarray(i, i + 3).join()) out.set(turnsTo.get(colour) || [], i);
    }
    return { data: out, ms };
  });
  return { ...shiny, frames };
}

function make(folder, id) {
  const { dex, mouth, mirrored = [], unpainted, backTimes, isRanked } = SPRITES[id],
    read = (from) => {
      const sprite = readSprite(folder, from, id);
      if (!mirrored.includes(from.replace('-shiny', ''))) return sprite;
      const { width: w, height: h, frames } = sprite;
      return { ...sprite, frames: frames.map((frame) => ({ ...frame, ...turned(frame, w, h) })) };
    },
    readBack = (from) => (backTimes ? enlarged(read(from), backTimes) : read(from));
  const sides = { front: read('front'), frontShiny: read('front-shiny'), back: readBack('back'), backShiny: readBack('back-shiny') };
  if (unpainted) {
    const other = unpainted === 'front' ? 'back' : 'front';
    sides[`${unpainted}Shiny`] = painted(sides[unpainted], sides[`${unpainted}Shiny`], sides[other], sides[`${other}Shiny`]);
  }
  writeSheets(id, {
    dex,
    isRanked,
    mouth: backTimes ? [mouth[0], mouth[1].map((px) => Math.round(px * backTimes))] : mouth,
    ...sides,
  });
}

/**
 * Writes a Pokémon's sheets, their AnimData.xml and their table in anims.json out of its front and back sprites (as readSprite gives
 * them; back: null where there is none).
 * @param {string} id  its name, for the log
 * @param {{ dex: string, mouth: number[][], front: object, frontShiny?: object, back?: object, backShiny?: object, only?: string[],
 *   isRanked?: boolean }} look  dex, mouth, isRanked: as in SPRITES; front.areSteps: its frames are the 8 of its walk (posing.js); only: just
 *   these of its animations, the others stay as they are
 */
function writeSheets(id, { dex, mouth, front: sprite, frontShiny, back: backs, backShiny, only, isRanked }) {
  const front = side(sprite, frontShiny, mouth[0]),
    back = backs && side(backs, backShiny, mouth[1], front.drawn.length);
  // front sprites look down to the left, back ones up to the right (rows: down, then on to the right, round to down-left)
  const away = back || { drawn: front.turned, turned: front.drawn };
  const rows = [front.drawn, front.turned, front.turned, away.drawn, away.drawn, away.turned, front.drawn, front.drawn];
  const { size, feet } = front.body,
    count = front.drawn.length,
    ticks = Math.max(2, Math.round((front.ms * TICKS) / count));
  // (a lone drawing breathes: posing.js)
  const anims = makeAnimations(dex, rows, {
    size,
    shadow: commonShadow(),
    loop: count > 1 ? { durations: Array(count).fill(ticks) } : null,
    only,
  });
  // (the engine's shadow: 6 + 3 x shadowSize px to each side)
  const shadowSize = Math.max(0, Math.round((feet.wide * 0.42 - 6) / 3)),
    file = path.join(PUBLIC, 'assets/sprites', dex, 'AnimData.xml');
  if (!only)
    fs.writeFileSync(
      file,
      `<?xml version="1.0" ?>\n<AnimData>\n\t<ShadowSize>${Math.min(2, shadowSize)}</ShadowSize>\n\t<Anims>\n\t</Anims>\n</AnimData>\n`,
    );
  for (const [name, anim] of Object.entries(anims)) addToAnimData(file, name, anim);
  for (const name of ['adventure/anims.json', ...(isRanked ? ['assets/sprites/anims.json'] : [])]) {
    const table = path.join(PUBLIC, name);
    if (only) editJsonEntry(table, dex, (entry) => Object.assign(entry.anims, anims));
    else writeJsonEntry(table, dex, { shadowSize, anims });
  }
  console.log(`${id} ${dex}: ${size} px tall, ${count} frames of ${ticks} ticks, shadow ${shadowSize}${back ? '' : ', no back'}`);
}

module.exports = { SPRITES, readSprite, coloursOf, shinyOf, commonShadow, writeSheets };
if (require.main === module) {
  const [folder, ...ids] = process.argv.slice(2);
  for (const id of ids.length ? ids : Object.keys(SPRITES)) make(folder, id);
}
