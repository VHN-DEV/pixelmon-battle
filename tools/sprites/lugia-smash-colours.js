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

/** The same for the Shadow Lugia sheet's: from the front the wings are 142 px from tip to tip, PMD's Hover 80. */
const SKY_SCALE = 0.6;

/** The eyes on the Shadow Lugia sheet, whose colours other parts have too: under keys of their own, to each look's. */
const EYE_KEYS = { '16,16,16': '17,16,16', '233,241,245': '233,241,246', '168,200,216': '168,200,217', '21,175,199': '21,175,200' };
const SKY_EYES = {
  normal: [['17,16,16', [16, 16, 16]]],
  shiny: [['17,16,16', [16, 16, 16]]],
  shadow: [['17,16,16', [240, 132, 122]], ['233,241,246', [239, 46, 39]], ['168,200,217', [197, 27, 21]], ['21,175,200', [255, 167, 159]]],
}; // prettier-ignore

/** The colour of a pixel of that sheet, or nothing: the background, and the darting one's black blur mixed with it. */
function skyColour(colour) {
  const [r, g, b] = colour.split(',').map(Number), light = b / 255; // prettier-ignore
  if (light > 0.12 && Math.abs(r - 145 * light) < 3 && Math.abs(g - 142 * light) < 3) return null;
  return EYE_KEYS[colour] || colour;
}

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

module.exports = { LARGE_SCALE, SKY_EYES, SKY_SCALE, learnColours, skyColour };
