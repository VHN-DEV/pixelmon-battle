// Lugia's colours, and the size of its large drawings, for what is cut out of XxAlexsmashxX's Smash-style sheet: shared by
// lugia-smash.js (poses) and lugia-smash-fx.js (effects). The sheet draws Lugia in the Pokémon Mystery Dungeon palette cut to 5 bits a
// channel (255 → 248); the game's normal, shiny and Shadow Lugia are the same drawing in three palettes, so each of the sheet's body
// colours is learnt from them: the colour the game's Lugia has on the pixels where PMD Lugia has that one.
const path = require('node:path');
const { readPng } = require('./png');

const ROOT = path.resolve(__dirname, '..', '..');
const PMD = path.join(ROOT, 'public/assets/sprites/0249');
/** Each look's sheets, drawn pixel for pixel like PMD Lugia's: normal, shiny (the baked ones), Shadow. */
const LOOKS = {
  normal: (anim) => path.join(PMD, `${anim}-Anim.png`),
  shiny: (anim) => path.join(ROOT, `public/baked2/shiny/0249/${anim}.png`),
  shadow: (anim) => path.join(ROOT, `public/assets/sprites/0249-0001/${anim}-Anim.png`),
};
const ANIMS = ['Idle', 'Walk', 'Attack', 'Hop', 'Shoot', 'Swing', 'Charge'];

/** Brings the sheet's large drawings of Lugia to the size of PMD Lugia: the gliding one is 97 px from tail to head, PMD's Hover 69. */
const LARGE_SCALE = 0.7;

/** The sheet's few body colours PMD Lugia lacks, to the nearest it has: the mouth, and the shades of the large flying poses. */
const SAME_AS = {
  '144,64,0': '112,56,0',
  '224,88,0': '216,112,24',
  '114,142,177': '96,128,168',
  '86,108,171': '72,88,144',
  '112,117,192': '80,96,176',
  '120,152,232': '128,152,248',
  '16,16,16': '0,0,0',
  '26,9,21': '0,0,0',
};

/**
 * @param {'normal' | 'shiny' | 'shadow'} look
 * @returns {Map<string, number[]>} each body colour of the sheet ('r,g,b') to the look's ([r, g, b])
 */
function learnColours(look) {
  const counts = new Map();
  for (const anim of ANIMS) {
    const from = readPng(LOOKS.normal(anim)), to = readPng(LOOKS[look](anim));
    if (from.width !== to.width || from.height !== to.height) throw new Error(`${look} ${anim}: not drawn like PMD Lugia's`);
    for (let o = 0; o < from.data.length; o += 4) {
      if (!from.data[o + 3]) continue;
      const key = [0, 1, 2].map((c) => from.data[o + c] & 0xf8).join(','), colour = [...to.data.subarray(o, o + 3)].join(',');
      const seen = counts.get(key) || new Map();
      counts.set(key, seen.set(colour, (seen.get(colour) || 0) + 1));
    }
  }
  const colours = new Map([...counts].map(([key, seen]) => [key, [...seen].sort((a, b) => b[1] - a[1])[0][0].split(',').map(Number)]));
  for (const [key, same] of Object.entries(SAME_AS)) colours.set(key, colours.get(same));
  return colours;
}

module.exports = { LARGE_SCALE, learnColours };
