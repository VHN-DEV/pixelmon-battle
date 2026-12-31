// Cuts the lightning of Thunder Cage, Wildbolt Storm and Eerie Impulse (engine patch 123-thunder-moves) into an atlas. It comes from a
// Smash-style sheet of XxAlexsmashxX's of a creature that is no Pokémon: docs/smash holds its lightning alone, in the sheet's own colours.
// Here it is yellow, as these moves are in the anime and the games.
//   wave     a wave of electricity that swells and scatters (Eerie Impulse); yellow on the sheet too
//   streak   lightning out of the sky: its first thin thread, the great column, and what is left of it (Wildbolt Storm)
//   ground   sparks that run off to both sides where it strikes, and go out
//   sphere   a round net of lightning (Thunder Cage)
//   cloud    a storm cloud that gathers (grow) and breaks up (part): the very drawing Salazzle's sheet has, here in its own grey
//
//   public/assets/fx/thunder-smash.png and public/assets/fx/thunder-smash.json
//
// Run from the repository root: node tools/sprites/thunder-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

/** The colour of a pixel of `sheet`, as `recolour` has it if it names that one; nothing where the sheet is empty. */
const inkOf =
  (sheet, recolour = {}) =>
  (x, y) => {
    const at = (y * sheet.width + x) * 4,
      ink = sheet.data.subarray(at, at + 3);
    return sheet.data[at + 3] ? recolour[ink.join()] || ink : null;
  };
const YELLOW = {
  ...{ '249,255,249': [255, 254, 226], '151,250,255': [255, 226, 74], '0,245,255': [240, 176, 0] }, // the column
  ...{ '255,255,255': [255, 252, 214], '169,217,255': [255, 228, 84], '83,180,255': [232, 168, 0] }, // the sparks
  '38,255,255': [255, 214, 32], // the net
};
const lightning = inkOf(smashSheet('dazzi_effects_by_xxalexsmashxx_dguztx7.png'), YELLOW);
const clouds = inkOf(smashSheet('salazzle_effects_by_xxalexsmashxx_dlld76f.png'));

/** A frame between `from` and `to`, held at height 21.5: the line the wave runs along. */
const waveAt = (from, to) => [[from, 0, to - from, 46], ([x, , w]) => [x + w / 2, 21.5]];
/** A streak of lightning in `box`, held where it strikes the ground: at `foot`, and as low as it reaches. */
const streakAt = (box, foot) => [box, ([, y, , h]) => [foot, y + h]];
/** Sparks between `from` and `to`, held on the ground halfway between the two sides. */
const sparksAt = (from, to) => [
  [from, 209, to - from, 25],
  [(from + to) / 2, 234],
];

const CUTS = {
  'wave.swell': [lightning, [waveAt(6, 34), waveAt(45, 88), waveAt(94, 138), waveAt(147, 175), waveAt(188, 230), waveAt(241, 279), waveAt(290, 327), waveAt(340, 380), waveAt(393, 404)]],
  'streak.strike': [lightning, [streakAt([4, 52, 26, 151], 15.5), streakAt([42, 52, 50, 151], 68), streakAt([106, 52, 44, 151], 131.5)]],
  'ground.sparks': [lightning, [sparksAt(5, 76), sparksAt(99, 173), sparksAt(199, 275), sparksAt(300, 375)]],
  'sphere.net': [lightning, [[[5, 245, 48, 48], middle], [[76, 245, 48, 48], middle], [[145, 242, 54, 54], middle]]],
  'cloud.grow': [clouds, [[2, 170, 22, 12], [30, 170, 24, 13], [60, 170, 25, 14], [91, 169, 25, 15], [121, 169, 27, 16], [155, 168, 30, 17], [190, 167, 32, 19], [230, 166, 34, 22], [273, 165, 36, 23]].map((box) => [box, middle])],
  'cloud.part': [clouds, [[394, 157, 57, 38], [462, 153, 61, 44], [539, 151, 66, 50], [624, 150, 70, 52], [724, 148, 71, 56], [823, 147, 72, 57]].map((box) => [box, middle])],
}; // prettier-ignore

writeAtlas(
  'thunder-smash',
  Object.entries(CUTS).flatMap(([name, [ink, pieces]]) => {
    const [effect, part] = name.split('.');
    return pieces.map((piece) => ({ effect, part, ...cutPiece(piece, ink) }));
  }),
);
