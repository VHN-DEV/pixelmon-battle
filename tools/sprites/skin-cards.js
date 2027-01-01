// Card pictures (public/assets/cards/<dex>.gif) of skins that are their Pokémon's own drawing in other colours and that nobody has drawn for
// a card: the Pokémon's animated picture (card-art.js) in the colours of the skin. Which colour becomes which is read off the two battle
// sheets, alike pixel for pixel; the picture's own shades, a little different, change as those nearest to them do.
//
// Run from the repository root: node tools/sprites/skin-cards.js
const fs = require('node:fs');
const path = require('node:path');
const { readPng } = require('./png');
const { readGif, writeGif } = require('./gif');

const PUBLIC = path.join(__dirname, '..', '..', 'public');
const CARDS = path.join(PUBLIC, 'assets', 'cards');

/** The skins made so, by species key. Not one where a colour becomes two (Shadow Mewtwo: its purple is blue on the belly, gold on the tail). */
const SKINS = [
  'dialgaprimal',
  'lugiashadow',
  'rayquazaaltcolor',
  'garchompaltcolor',
  'metagrossaltcolor',
  'arcaninealtcolor',
  'snorlaxaltcolor',
  'dragonitealtcolor',
];
const ANIMS = ['Idle', 'Walk', 'Attack', 'Sleep'];
/** How near a shade has to be to count, and how much less its lightness counts than its hue: the best of those tried on the shiny pictures. */
const REACH = 0.02;
const LIGHTNESS = 0.2;
/** A change this great makes it another colour: nothing of the old hue is left. */
const NEW_COLOUR = 0.1;

// Oklab: as far apart in numbers as to the eye
const toLinear = (v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
const fromLinear = (v) => Math.round(255 * Math.min(1, Math.max(0, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)));
function toLab(rgb) {
  const [r, g, b] = [...rgb].map(toLinear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
function toRgb([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map(fromLinear);
}

/**
 * What each colour of a Pokémon's sheets becomes on the other look's: most often, where a colour becomes several.
 * @param {[img: object, other: object][]} sheets  the same animations of both looks (readPng)
 * @returns {{ from: number[], to: number[] }[]}  in Oklab
 */
function learnColours(sheets) {
  const counts = new Map();
  for (const [img, other] of sheets) {
    let drawn = 0,
      shared = 0;
    for (let o = 0; o < img.data.length; o += 4) {
      if (!img.data[o + 3]) continue;
      drawn++;
      if (!other.data[o + 3]) continue;
      shared++;
      const from = img.data.subarray(o, o + 3).join(),
        to = other.data.subarray(o, o + 3).join();
      const seen = counts.get(from) || new Map();
      counts.set(from, seen.set(to, (seen.get(to) || 0) + 1));
    }
    if (img.width !== other.width || img.height !== other.height || shared < drawn * 0.97) throw new Error('not the same drawing');
  }
  const lab = (colour) => toLab(colour.split(',').map(Number));
  return [...counts].map(([from, seen]) => ({ from: lab(from), to: lab([...seen].sort((a, b) => b[1] - a[1])[0][0]) }));
}

/**
 * A colour of the card picture in the other look: as much lighter or darker as the sheet's shades near it become. Its hue changes as theirs
 * do, and the more they change, the more it is theirs: a blue that turns silver keeps no blue of its own.
 */
function recolour(rgb, colours) {
  const lab = toLab(rgb),
    from = [0, 0, 0],
    to = [0, 0, 0];
  let total = 0;
  for (const shade of colours) {
    const apart = Math.hypot(LIGHTNESS * (shade.from[0] - lab[0]), shade.from[1] - lab[1], shade.from[2] - lab[2]);
    const weight = Math.exp(-((apart / REACH) ** 2)) + 1e-12 / (apart + 1e-6); // (the second: for a shade with none near, the nearest)
    total += weight;
    for (let i = 0; i < 3; i++) ((from[i] += weight * shade.from[i]), (to[i] += weight * shade.to[i]));
  }
  for (let i = 0; i < 3; i++) ((from[i] /= total), (to[i] /= total));
  const own = 1 - Math.min(1, Math.hypot(...to.map((v, i) => v - from[i])) / NEW_COLOUR);
  return toRgb(lab.map((v, i) => to[i] + (v - from[i]) * (i ? own : 1)));
}

/** A GIF's frames (readGif) in the other look. */
function recolourFrames(frames, colours) {
  const known = new Map();
  return frames.map(({ data, ms }) => {
    const out = Uint8Array.from(data);
    for (let o = 0; o < out.length; o += 4) {
      if (!out[o + 3]) continue;
      const rgb = out.slice(o, o + 3),
        key = rgb.join();
      if (!known.has(key)) known.set(key, recolour(rgb, colours));
      out.set(known.get(key), o);
    }
    return { data: out, ms };
  });
}

const normalSheet = (dex, anim) => path.join(PUBLIC, 'assets/sprites', dex, `${anim}-Anim.png`);
const shinySheet = (dex, anim) => path.join(PUBLIC, 'baked2/shiny', dex, `${anim}.png`);
/** The sheets both have of some animations: `base`'s normal ones, and `dex`'s of the kind `sheetOf` gives. */
function sheetsOf(base, dex, sheetOf) {
  const files = ANIMS.map((anim) => [normalSheet(base, anim), sheetOf(dex, anim)]);
  return files.filter((pair) => pair.every((file) => fs.existsSync(file))).map((pair) => pair.map(readPng));
}

function main() {
  const read = (file) => Object.values(JSON.parse(fs.readFileSync(path.join(PUBLIC, file), 'utf8')));
  const pokemon = new Map([...read('adventure/species.json'), ...read('roster.json')].map((p) => [p.key, p]));
  for (const key of SKINS) {
    const { dex, skinOf } = pokemon.get(key),
      base = pokemon.get(skinOf).dex;
    const { width: w, height: h, frames } = readGif(path.join(CARDS, `${base}.gif`));
    for (const [file, sheetOf] of [
      [`${dex}.gif`, normalSheet],
      [`shiny/${dex}.gif`, shinySheet],
    ]) {
      const sheets = sheetsOf(base, dex, sheetOf);
      if (!sheets.length) continue; // (most skins have no shiny)
      writeGif(path.join(CARDS, file), { w, h, frames: recolourFrames(frames, learnColours(sheets)) });
      console.log(`${key}: ${file} out of ${base}.gif, ${frames.length} frames`);
    }
  }
}

if (require.main === module) main();

module.exports = { SKINS, CARDS, toLab, shinySheet, sheetsOf, learnColours, recolourFrames };
