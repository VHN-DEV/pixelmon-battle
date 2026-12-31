// Cuts the effects of Floragato's own looks (engine patch 127-floragato-moves) out of Fizzno1998's "Floragato Spritesheet for MUGEN" into an
// atlas. Its body and its poses stay those of its own sheet: drawn as small as those, the sheet's stand stiffer.
//   flower   the bud it throws on its vine (its short and long "Flower String", and the bomb of Seed Bomb)
//   bloom    the rings a bud bursts into (Seed Bomb)
//   leaf     the leaves of Leafage, a lit one and one in the shade: brighter than on the sheet, as they glow in the anime
//   spark    the glint round it as it gathers power (Power Charge)
//
//   public/assets/fx/floragato-smash.png and public/assets/fx/floragato-smash.json
//
// Run from the repository root: node tools/sprites/floragato-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

const sheet = smashSheet('floragato_spritesheet_for_mugen_by_fizzno1998_dnm4oog.png');

/** The colour of a pixel of the sheet, as `recolour` has it if it names that one (null: left out); nothing where the sheet is empty. */
const inkOf =
  (recolour = {}) =>
  (x, y) => {
    const at = (y * sheet.width + x) * 4,
      ink = sheet.data.subarray(at, at + 3),
      other = recolour[ink.join()];
    return !sheet.data[at + 3] || other === null ? null : other || ink;
  };
const ink = inkOf(),
  noLetters = inkOf({ '0,0,0': null }), // (the outline of the lettering beside it)
  leaves = inkOf({
    ...{ '7,174,0': [222, 255, 160], '4,114,0': [104, 216, 62] }, // the lit one
    ...{ '15,116,41': [120, 226, 70], '0,78,19': [24, 138, 34] },
  });

const CUTS = {
  'flower.bud': [ink, [[[173, 698, 22, 20], middle]]],
  'bloom.ring': [noLetters, [[[220, 650, 95, 105], [266, 706]], [[325, 650, 112, 120], [380.5, 710.5]]]],
  'leaf.lit': [leaves, [[[845, 259, 12, 10], middle]]],
  'leaf.shade': [leaves, [[[925, 259, 12, 10], middle]]],
  'spark.glint': [ink, [[[1197, 1118, 11, 11], middle]]],
}; // prettier-ignore

writeAtlas(
  'floragato-smash',
  Object.entries(CUTS).flatMap(([name, [pixel, pieces]]) => {
    const [effect, part] = name.split('.');
    return pieces.map((piece) => ({ effect, part, ...cutPiece(piece, pixel) }));
  }),
);
