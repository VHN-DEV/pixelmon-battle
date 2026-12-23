// Builds the poses Fennekin has for its basic attacks and its own looks of moves (engine patch 60-fennekin-moves) from XxAlexsmashxX's
// Smash-style sheet "Fennekin" (deviantart.com/xxalexsmashxx; kept in docs/smash). Fennekin (0653) keeps its PMD sheets for everything
// else; the engine adds these poses to them as it loads them (engine patch 25-sheet-art). How to do the same for another Pokémon:
// docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/0653s/<Pose>.png and its markers in public/baked2/0653s.json
//   the same in public/baked2/shiny
//   the poses' table: public/adventure/anims.json, 0653s
//
// How the poses are laid out and baked: smash-poses.js. The sheet draws Fennekin at PMD's size and in PMD's colours, so they are cut out
// as they are; what is of another colour is an effect, and is left out. The head marker is at its mouth, as PMD's.
//
// Run from the repository root: node tools/sprites/fennekin-smash.js   (it writes all of the above again each time)
const fs = require('node:fs');
const path = require('node:path');
const { readPng } = require('./png');
const { markerGrid } = require('./sheets');
const { ROOT, beside, buildPose, cutPose, smashSheet, smearOf, trunk, writeLooks } = require('./smash-poses');

const DEX = '0653';
const BLACK = '0,0,0', NAVY = '11,21,50', RED = '255,118,77', DARK_RED = '217,59,35', WHITE = '255,255,255', GREY = '196,196,196'; // prettier-ignore
const FUR = [BLACK, '255,227,125', '232,167,93', '186,107,58', RED, DARK_RED, '148,24,24', WHITE, GREY];
const STEEL = ['212,229,247', '142,168,203', '109,134,177', '39,69,109']; // its tail in SteelTurn
const BODY = new Set([...FUR, ...STEEL]);
/** PMD Fennekin's colours in its shiny sheets. */
const SHINY_COLOURS = { '255,227,125': [172, 173, 179], '232,167,93': [131, 134, 154], '186,107,58': [113, 117, 141], [RED]: [229, 54, 74], [DARK_RED]: [198, 44, 73] };
/** ... and those of a smear, one shade of blue off (drawing). */
const SHINY = new Map(Object.entries(SHINY_COLOURS).flatMap(([from, [r, g, b]]) => [[from, [r, g, b]], [from.replace(/\d+$/, (blue) => +blue + 1), [r, g, b + 1]]]));

// The poses, [x, y, w, h] on the sheet, under the sheet's own headings. `base`: the y of the ground under a row; `smear`: the colours of
// what a blow leaves in the air, where they are the body's own.
const row = (base, boxes, smear) => boxes.map((box) => ({ base, box, smear }));
const pick = (frames, order) => order.map((i) => frames[i]);
const SNAP = row(293, [[20, 271, 23, 22], [48, 273, 29, 20], [83, 273, 26, 20]]); // "Attacks"
const CAST = row(531, [[23, 509, 23, 22], [56, 508, 24, 23], [91, 510, 23, 21], [123, 509, 23, 22], [155, 509, 27, 22]]); // "Left/Right Smash", its B and its Final Smash
const STEEL_TURN = row(598, [[25, 576, 23, 21], [55, 577, 25, 22], [88, 578, 15, 19], [111, 577, 25, 22], [143, 576, 27, 21], [174, 576, 22, 21], [203, 576, 17, 21], [227, 576, 22, 21], [257, 576, 23, 21]]); // "(Tilt)"
const RAM = row(597, [[369, 575, 23, 22], [399, 577, 29, 19], [436, 577, 29, 20], [473, 576, 23, 21]]); // beside it: its dash attack
const NOSE_BLAST = row(664, [[23, 641, 24, 23], [58, 642, 23, 22]]); // "(Aerial)"; it stays as in the second
const TURN = row(713, [[22, 691, 24, 19], [52, 692, 15, 17], [73, 691, 24, 19], [104, 690, 23, 22], [134, 692, 22, 21], [162, 691, 17, 22], [185, 692, 22, 21], [216, 691, 27, 22], [253, 691, 23, 22]]); // its "(Back)"
const SOMERSAULT = row(783, [[22, 761, 23, 22], [50, 760, 24, 23], [81, 757, 21, 22], [109, 753, 22, 26], [137, 752, 30, 24], [175, 757, 23, 22], [209, 761, 23, 22], [241, 761, 27, 22]], [RED, DARK_RED]); // "Up + A"
const RISE = row(843, [[23, 821, 23, 22], [54, 820, 24, 23], [86, 813, 19, 29], [113, 820, 24, 23], [145, 821, 28, 22]]); // "(Up Tilt)"
const SKY_BARK = row(941, [[22, 919, 28, 22], [60, 916, 18, 23], [95, 918, 20, 22], [632, 918, 20, 22]]); // its "(Aerial)"; it stays as in the third
const RING_TURN = row(1017, [[22, 996, 23, 21], [52, 997, 25, 22], [85, 998, 15, 19], [108, 997, 25, 22], [140, 996, 23, 21], [210, 997, 22, 20], [311, 996, 17, 21], [443, 996, 22, 21], [592, 996, 23, 21], [691, 996, 23, 21], [723, 995, 23, 22], [755, 995, 27, 22]]); // "Down + A"
const LOW_SPIT = row(1091, [[23, 1074, 27, 17], [57, 1074, 28, 17], [98, 1074, 28, 17]]); // "(Down Tilt)"
const FLIP = row(1159, [[21, 1137, 25, 22], [56, 1137, 23, 22], [104, 1138, 22, 23], [153, 1138, 22, 23], [201, 1140, 25, 22], [251, 1138, 22, 25], [313, 1139, 25, 22]]); // its "(Aerial)"
const BOUND = row(1277, [[19, 1255, 26, 22], [58, 1253, 25, 22], [99, 1252, 25, 22], [144, 1252, 23, 22], [185, 1253, 23, 22], [223, 1255, 23, 22], [259, 1255, 27, 22]]); // "(B + Left/Right)", as "Running"
const LIFT = row(1327, [[20, 1305, 26, 22], [53, 1305, 26, 22], [84, 1300, 25, 22], [116, 1300, 25, 22]]); // "(B + Up)", without its violet rim
const ROLL = row(1511, [[18, 1486, 29, 19], [62, 1482, 19, 29], [93, 1490, 29, 19], [134, 1483, 19, 29]]); // "(Rolling)"
const LYING = row(1556, [[175, 1538, 26, 18], [210, 1539, 24, 18]]);
const STRETCH = row(1743, [[19, 1721, 26, 22], [57, 1723, 30, 21], [98, 1724, 27, 19], [135, 1726, 29, 17], [178, 1724, 27, 19], [215, 1723, 30, 21], [257, 1721, 26, 22]]); // "Taunt"
const WIN = row(1803, [[20, 1782, 23, 21], [50, 1783, 25, 22], [83, 1784, 15, 19], [106, 1783, 25, 22], [138, 1782, 23, 21], [169, 1782, 22, 21], [198, 1782, 17, 21], [222, 1782, 22, 21], [252, 1781, 23, 22], [280, 1780, 24, 23], [311, 1777, 21, 22], [339, 1773, 22, 26], [367, 1772, 30, 24], [405, 1777, 23, 22], [439, 1781, 23, 22], [475, 1783, 22, 21]], [RED, DARK_RED]); // "Win"
// on the right of the sheet, without headings
const BREATH = row(774, [[1015, 752, 27, 22], [1050, 750, 22, 20], [1082, 749, 22, 20], [1114, 748, 22, 20], [1145, 749, 22, 20], [1177, 751, 22, 20], [1209, 754, 22, 20], [1242, 754, 22, 20]]);
const BRACED = row(811, [[1273, 788, 23, 22], [1305, 789, 23, 22], [1337, 788, 23, 22], [1369, 789, 23, 22]]);

const TWO = (count) => Array(count).fill(2);
// Each pose sheet the engine gets (buildPose in smash-poses.js); `pmd`: the PMD sprite's anim its rows not drawn on the sheet show, its
// blow on the pose's. The basic attacks' hits are in patch 60-fennekin-moves.
const POSES = {
  // basic attacks and quick moves
  Snap: { side: pick(SNAP, [0, 1, 2, 0]), ticks: [3, 4, 4, 3], hit: 1, pmd: 'Attack' },
  LowRam: { side: RAM, ticks: [3, 4, 5, 3], hit: 1, pmd: 'Attack' },
  TurnRound: { side: TURN, ticks: TWO(9), hit: 4, pmd: 'Rotate' },
  TailOver: { side: SOMERSAULT, ticks: [2, 3, 2, 3, 3, 3, 2, 2], hit: 3, pmd: 'Swing' },
  RiseUp: { side: RISE, ticks: [2, 3, 4, 3, 3], hit: 2, pmd: 'Hop' },
  SkyBark: { side: SKY_BARK, ticks: [4, 4, 10, 4], hit: 2, pmd: 'Shoot' },
  RingTurn: { side: RING_TURN, ticks: [2, 2, 2, 2, 2, 3, 3, 3, 3, 2, 2, 2], hit: 5, pmd: 'Rotate' },
  LowSpit: { side: LOW_SPIT, ticks: [4, 5, 4], hit: 1, pmd: 'Shoot' },
  FlameFlip: { side: FLIP, ticks: [3, 2, 2, 3, 3, 3, 3], hit: 3, pmd: 'Rotate' },
  NoseBlast: { side: pick([...NOSE_BLAST, ...SNAP], [0, 1, 3, 1]), ticks: [4, 3, 6, 4], hit: 2, pmd: 'Shoot' },
  RollOver: { side: ROLL, ticks: [3, 3, 3, 3], pmd: 'Rotate' },
  Sprint: { side: BOUND, ticks: TWO(7), pmd: 'Walk' },
  // its own looks of moves
  FireCast: { side: CAST, ticks: [4, 6, 3, 3, 8], hit: 2, pmd: 'Shoot' },
  FlameBreath: { side: BREATH, ticks: [4, 3, 3, 3, 4, 4, 4, 4], hit: 4, pmd: 'Shoot' },
  SteelTurn: { side: STEEL_TURN, ticks: [2, 2, 2, 2, 3, 3, 3, 2, 2], hit: 4, pmd: 'Swing' },
  MindLift: { side: LIFT, ticks: [4, 4, 4, 4], hit: 2, pmd: 'Float' },
  Focus: { side: BRACED, ticks: [4, 4, 4, 4], pmd: 'Charge' },
  Stretch: { side: STRETCH, ticks: [4, 4, 5, 8, 5, 4, 4], pmd: 'Charge' },
  LieCalm: { side: LYING, ticks: [14, 14], pmd: 'Sleep' },
  Win: { viewer: WIN, ticks: [4, ...TWO(7), 3, 3, 3, 3, 3, 3, 4, 40] },
}; // prettier-ignore

const img = smashSheet('commission_fennekin_sprite_sheet_by_xxalexsmashxx_dllcqwy.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0);

/** A frame without its effects, as a picture of its own. The smear is one shade of blue off, so that it is not taken for the body. */
function drawing(frame) {
  const [x0, y0, w, h] = frame.box, data = new Uint8Array(w * h * 4), smear = smearOf(frame, at, BACKGROUND);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const drawn = at(x0 + x, y0 + y), colour = drawn === NAVY ? BLACK : drawn;
      if (!BODY.has(colour)) continue;
      const [r, g, b] = colour.split(',').map(Number);
      data.set([r, g, smear.has(`${x0 + x},${y0 + y}`) ? b + 1 : b, 255], (y * w + x) * 4);
    }
  return { width: w, height: h, data };
}

/** The head's pixels, whose middle is its mouth: a little before and under the white of its face; or, seen from behind, over its trunk. */
function head(px, w, h) {
  const face = [], body = Array.from({ length: w * h }, (_, i) => px[i * 4 + 3]);
  body.forEach((on, i) => on && [WHITE, GREY].includes(px.subarray(i * 4, i * 4 + 3).join()) && face.push([(i % w) + 1.5, Math.floor(i / w) + 1]));
  const { x, y } = trunk({ w, h, body });
  return face.length ? face : [[x, y - 4]];
}

/** The poses of a row of the sheet. */
const poses = (frames) =>
  frames.map((frame) => {
    const own = drawing(frame), sheet = { img: own, toColour: (colour) => colour, isBody: (colour) => BODY.has(colour), head };
    const pose = cutPose(sheet, [0, 0, own.width, own.height], { base: frame.base - frame.box[1], clean: true });
    return { ...pose, centroid: trunk(pose) };
  });

const pmdFile = (anim, kind) => readPng(path.join(ROOT, `public/assets/sprites/${DEX}/${anim}-${kind}.png`));
const species = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/adventure/anims.json'), 'utf8'))[DEX], { anims } = species;
const pmdMarkers = (anim) => {
  const grid = (kind) => markerGrid(pmdFile(anim, kind), anims[anim].w, anims[anim].h);
  return { offs: grid('Offsets'), shad: grid('Shadow') };
};
const built = Object.entries(POSES).map(([name, spec]) => {
  const pmd = spec.pmd && { anim: spec.pmd, frames: beside(anims[spec.pmd], spec.ticks.length, spec.hit) };
  return buildPose(name, { ...spec, pmd }, { poses, table: anims, pmdSheet: (anim) => pmdFile(anim, 'Anim'), pmdMarkers });
});
writeLooks([{ dex: `${DEX}s`, built, species }, { dex: `${DEX}s`, shiny: true, built, colours: SHINY, species }]);
console.log(built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', '));
