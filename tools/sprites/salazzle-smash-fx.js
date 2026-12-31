// Cuts effects for Salazzle's and Salandit's moves (engine patch 120-salazzle-moves) into an atlas. They come from a Smash-style sheet of
// XxAlexsmashxX's of a creature that is no Pokémon: docs/smash holds its effects alone, in their own colours, in two rows.
//   blade    a crescent of venom, thin, then wide (slash: Cross Poison)
//   cloud    a cloud that gathers (grow) and breaks up (part: Venom Drench), in the violet of poison, not the sheet's grey
// Its burst and its geyser are those of the Scolipede sheet, which patch 102-scolipede-moves draws already.
//
//   public/assets/fx/salazzle-smash.png and public/assets/fx/salazzle-smash.json
//
// Run from the repository root: node tools/sprites/salazzle-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

const img = smashSheet('salazzle_effects_by_xxalexsmashxx_dlld76f.png');
const at = (x, y) => img.data[(y * img.width + x) * 4 + 3] && img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3);
const VIOLET = { '37,48,47': [62, 26, 92], '55,70,69': [108, 54, 148] };
const inViolet = (x, y) => at(x, y) && VIOLET[at(x, y).join()];

const CUTS = {
  'blade.slash': [at, [[74, 61, 53, 70], [147, 17, 58, 78]]],
  'cloud.grow': [inViolet, [[2, 170, 22, 12], [30, 170, 24, 13], [60, 170, 25, 14], [91, 169, 25, 15], [121, 169, 27, 16], [155, 168, 30, 17], [190, 167, 32, 19], [230, 166, 34, 22], [273, 165, 36, 23]]],
  'cloud.part': [inViolet, [[394, 157, 57, 38], [462, 153, 61, 44], [539, 151, 66, 50], [624, 150, 70, 52], [724, 148, 71, 56], [823, 147, 72, 57]]],
}; // prettier-ignore

writeAtlas(
  'salazzle-smash',
  Object.entries(CUTS).flatMap(([name, [colour, boxes]]) => {
    const [effect, part] = name.split('.');
    return boxes.map((box) => ({ effect, part, ...cutPiece([box, middle], colour) }));
  }),
);
