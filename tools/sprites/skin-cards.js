// Card pictures (public/assets/cards/<dex>.gif) of the skins nobody has drawn for a card. Nearly all are their Pokémon's own drawing in other
// colours: they get the Pokémon's animated picture (card-art.js) in the colours of the skin. Which colour becomes which is read off the two
// battle sheets, alike pixel for pixel; the picture's own shades, a little different, change as those they match do. The sweets of Alcremie
// are made by alcremie-cards.js, the two mice of Tandemaus by tandemaus-cards.js, Mewtwo's cloak by mewtwo-cloak-card.js and the Drone Rotom
// by drone-rotom-card.js; Mewtwo in armour is a picture by DarkwarePX (docs/ghi-cong.md).
//
// Run from the repository root: node tools/sprites/skin-cards.js [part of a skin's key]
const fs = require('node:fs');
const path = require('node:path');
const { readPng } = require('./png');
const { readGif, writeGif } = require('./gif');
const { IS_GILDED, gild } = require('./shadow-mewtwo-cards');

const PUBLIC = path.join(__dirname, '..', '..', 'public');
const CARDS = path.join(PUBLIC, 'assets', 'cards');

/** The skins made here, by their key. (…alternatefemale: card-art.js has the female's real picture.) */
const IS_MADE =
  /(altcolor(P|male|female)?|alternate2?|alternate2female|cutscene(female)?|shadow|primal|purple|beta|questionmark|classic|skytemple|temp)$/;
/** Their sheets are another artist's drawing of the same look in the same colours: they have their Pokémon's picture as it is. */
const SAME_LOOK = new Set(
  (
    'charizardaltcolor rattataalternate ninetalesalternate golbatalternate chinchoualternate gligaralternate sneaselalternate ' +
    'stantleralternate larvitaralternate tyranitaralternate treeckoalternate cameruptaltcolor cameruptaltcolorP archeopsalternate ' +
    'klinkalternate klangalternate klinklangalternate reshiramskytemple golisopodalternate marshadowalternate woolooalternate tinglutemp ' +
    'kyuremclassic kyuremwhiteclassic kyuremblackclassic'
  ).split(' '),
);
/** Of another shape than their Pokémon, and no picture of them in this style is known: the game does not offer them (HIDDEN_SKINS, main.js). */
const OWN_SHAPE = new Set(['sunkernbeta', 'probopassbeta', 'arceusbeta', 'applinnoapple', 'mausholdbaby']);
/** Colours of the picture for what the sheets do not have, which stay: the smoke of Torkoal. */
const STAYS = { torkoalaltcolor: ['189,173,165', '239,222,214', '214,206,198'] };
const ANIMS = ['Idle', 'Walk', 'Attack', 'Sleep'];
/** How near a shade has to be to count, and how much less its lightness counts than its hue: the best of those tried on the shiny pictures. */
const REACH = 0.025;
const LIGHTNESS = 0.3;
/** Fewer pixels than this, beside the most one shade becomes, are strays. */
const STRAY = 0.1;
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

/** How far two colours are from each other, their lightness counting less than their hue: a shadow is still the same fur. */
const apart = (one, other) => Math.hypot(LIGHTNESS * (one[0] - other[0]), one[1] - other[1], one[2] - other[2]);
const sum = (numbers) => numbers.reduce((total, n) => total + n, 0);

/**
 * What each colour of a Pokémon's sheets becomes on the other look's. One may become several: what is one green on the sheet may be a body
 * that turns blue and a leaf that stays.
 * @param {[img: object, other: object][]} sheets  the same animations of both looks (readPng)
 * @returns {{ from: number[], area: number, parts: { to: number[], share: number }[] }[]}  in Oklab; how many pixels have it, and what part
 *   of them become which
 * @param {number} [stray]  1: a colour becomes only what it does most often
 */
function learnColours(sheets, stray = STRAY) {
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
    if (img.width !== other.width || img.height !== other.height || shared < drawn * 0.9) throw new Error('not the same drawing');
  }
  const lab = (colour) => toLab(colour.split(',').map(Number));
  return [...counts].map(([from, seen]) => {
    const most = Math.max(...seen.values());
    const kept = [...seen].filter(([, n]) => n >= most * stray);
    const area = sum(kept.map(([, n]) => n));
    return { from: lab(from), area, parts: kept.map(([to, n]) => ({ to: lab(to), share: n / area })) };
  });
}

/** How much each of the sheets' shades is what a colour of the picture shows: by how near it is, and so that each covers as much of the
 * picture as of the sheets. @returns {number[][]} for each colour, the shades' weights, 1 in all */
function matchShades(colours, shades) {
  const near = colours.map(({ lab }) =>
    shades.map(({ from }) => {
      const d = apart(lab, from);
      return Math.exp(-((d / REACH) ** 2)) + 1e-9 * Math.exp(-d / REACH); // (the second: for a colour with none near, the nearest)
    }),
  );
  const [picture, sheet] = [colours, shades].map((all) => sum(all.map(({ area }) => area)));
  let favour = shades.map(() => 1),
    weights;
  for (let round = 0; round <= 10; round++) {
    weights = near.map((row) => {
      const total = sum(row.map((v, s) => v * favour[s]));
      return row.map((v, s) => (v * favour[s]) / total);
    });
    const covered = shades.map((_, s) => sum(weights.map((row, c) => row[s] * colours[c].area)) / picture);
    favour = favour.map((v, s) => v * Math.sqrt((shades[s].area / sheet + 1e-4) / (covered[s] + 1e-4)));
  }
  return weights;
}

/**
 * The colours of a card picture in the other look. Each changes as the sheets' shades it matches do, but no further than to what they become:
 * where the picture had the other look's colour all along, which its artist took from the games, it stays. The more a hue changes, the less
 * is left of the old one: a blue that turns silver keeps no blue of its own.
 * @param {{ lab: number[], area: number }[]} colours
 * @param {ReturnType<typeof learnColours>} shades
 * @returns {number[][]} in Oklab
 */
function recolour(colours, shades) {
  const changes = shades.flatMap(({ from, parts }) => parts.map(({ to }) => ({ from, to })));
  const weights = matchShades(colours, shades).map((row, c) =>
    row.flatMap((weight, s) => {
      // (of a shade that becomes several, the one the picture's own colour is nearest to)
      const fits = shades[s].parts.map(({ to, share }) => share * Math.exp(-((apart(colours[c].lab, to) / REACH) ** 2)) + 1e-12 * share);
      return fits.map((fit) => (weight * fit) / sum(fits));
    }),
  );
  const mix = (amounts, vectors) => [0, 1, 2].map((i) => sum(amounts.map((v, j) => v * vectors[j][i])) / sum(amounts));
  // what the picture has on average where the sheets have each shade
  const shown = changes.map(({ from }, j) =>
    mix([...weights.map((row, c) => row[j] * colours[c].area), 1e-9], [...colours.map(({ lab }) => lab), from]),
  );
  return colours.map(({ lab }, c) => {
    const [from, to, has] = [changes.map((v) => v.from), changes.map((v) => v.to), shown].map((vectors) => mix(weights[c], vectors));
    const change = to.map((v, i) => v - from[i]),
      length = Math.hypot(...change);
    const missing = sum(change.map((v, i) => v * (to[i] - has[i]))) / (length ** 2 || 1),
      step = Math.min(1, Math.max(0, missing));
    const theirs = step * Math.min(1, length / NEW_COLOUR);
    return lab.map((v, i) => v + step * change[i] - (i ? theirs * (v + step * change[i] - to[i]) : 0));
  });
}

/** A GIF's frames (readGif) in the other look, but for the colours that stay ('r,g,b'). */
function recolourFrames(frames, shades, staying = []) {
  const key = (data, o) => (data[o] << 16) | (data[o + 1] << 8) | data[o + 2];
  const areas = new Map();
  for (const { data } of frames)
    for (let o = 0; o < data.length; o += 4) if (data[o + 3]) areas.set(key(data, o), (areas.get(key(data, o)) || 0) + 1);
  for (const rgb of staying) areas.delete(key(rgb.split(','), 0));
  const colours = [...areas].map(([rgb, area]) => ({ lab: toLab([rgb >> 16, (rgb >> 8) & 255, rgb & 255]), area }));
  const made = recolour(colours, shades).map(toRgb);
  const becomes = new Map([...areas.keys()].map((rgb, c) => [rgb, made[c]]));
  return frames.map(({ data, ms }) => {
    const out = Uint8Array.from(data);
    for (let o = 0; o < out.length; o += 4) if (out[o + 3]) out.set(becomes.get(key(data, o)) || [], o);
    return { data: out, ms };
  });
}

const normalSheet = (dex, anim) => path.join(PUBLIC, 'assets/sprites', dex, `${anim}-Anim.png`);
const shinySheet = (dex, anim) => path.join(PUBLIC, 'baked2/shiny', dex, `${anim}.png`);
/** The sheets both have of some animations: `base`'s and `dex`'s, normal (normalSheet) or shiny (shinySheet) ones. */
function sheetsOf(base, dex, sheetOfBase = normalSheet, sheetOfDex = sheetOfBase) {
  const files = ANIMS.map((anim) => [sheetOfBase(base, anim), sheetOfDex(dex, anim)]);
  return files.filter((pair) => pair.every((file) => fs.existsSync(file))).map((pair) => pair.map(readPng));
}

/** Every Pokémon and skin of the game by key. */
function readPokemon() {
  const read = (file) => Object.values(JSON.parse(fs.readFileSync(path.join(PUBLIC, file), 'utf8')));
  return new Map([...read('adventure/species.json'), ...read('roster.json')].map((pokemon) => [pokemon.key, pokemon]));
}

/** The dex of the look a skin is the other colours of: its Pokémon's, or that one's female. */
function baseOf(skin, pokemon) {
  const { dex } = pokemon.get(skin.skinOf);
  return skin.key.endsWith('female') && fs.existsSync(normalSheet(`${dex}-f`, 'Idle')) ? `${dex}-f` : dex;
}

function main() {
  const pokemon = readPokemon();
  const shinies = JSON.parse(fs.readFileSync(path.join(PUBLIC, 'shiny.json'), 'utf8')).dex;
  const part = process.argv[2] || '';
  for (const skin of pokemon.values()) {
    const { key, dex, skinOf } = skin;
    if (!skinOf || !IS_MADE.test(key) || OWN_SHAPE.has(key) || !key.includes(part)) continue;
    const base = baseOf(skin, pokemon);
    const hasShiny = (shinies[dex]?.how ?? 'none') !== 'none';
    const kinds = [['', normalSheet]];
    // (out of the Pokémon's own shiny picture, which is nearer to it than the normal one)
    if (hasShiny) kinds.push(['shiny/', shinySheet]);
    for (const [folder, sheetOf] of kinds) {
      const [from, file] = [base, dex].map((name) => path.join(CARDS, folder, `${name}.gif`));
      if (SAME_LOOK.has(key)) {
        fs.copyFileSync(from, file);
        continue;
      }
      const { width: w, height: h, frames } = readGif(from);
      const shades = learnColours(sheetsOf(base, dex, sheetOf), IS_GILDED.has(key) ? 1 : STRAY);
      writeGif(file, { w, h, frames: gild(key, frames, recolourFrames(frames, shades, STAYS[key]), w) });
    }
    console.log(`${key}: ${dex}.gif out of ${base}.gif${hasShiny ? ', its shiny too' : ''}`);
  }
}

if (require.main === module) main();

module.exports = { OWN_SHAPE, CARDS, toLab, normalSheet, shinySheet, sheetsOf, learnColours, recolourFrames, readPokemon };
