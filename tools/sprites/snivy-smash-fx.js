// Cuts the effects of Snivy's own looks of moves out of XxAlexsmashxX's sheet "Snivy" (kept in docs/smash; see snivy-smash.js, which cuts
// its poses) into an atlas for engine patch 113-snivy-moves.
//   storm     the whirlwind its tail raises, in the anime's green (rises, turns, dies: Leaf Tornado, Leaf Storm)
//   burst     light and leaves whirling up out of the ground, from its breaking to its fading (whirl: Grass Pledge, Leaf Storm)
//   ball      a ball of green energy, from a dot to its full size (grows, full: Energy Ball)
//   seed      a seed, turning over (turns), and the vines it grows into, from the first to the thickest (tangle: Leech Seed)
//   root      a thorny root that breaks out of the ground, bows and goes back into it (sprouts: Grass Knot)
// Left out: see docs/battle/nang-cap-pokemon.md, chapter 8.
//
//   public/assets/fx/snivy-smash.png and public/assets/fx/snivy-smash.json
//
// Run from the repository root: node tools/sprites/snivy-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, onGround, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

const img = smashSheet('snivy_sprite_sheet_credits_desc_by_xxalexsmashxx_dll686v.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const numbers = (colour) => colour.split(',').map(Number);
/** The pixels of the colours `to` names only, in what it makes of them. */
const recoloured = (to) => (x, y) => to[at(x, y)] && numbers(to[at(x, y)]);
const asDrawn = (...colours) => recoloured(Object.fromEntries(colours.map((colour) => [colour, colour])));

/** The sheet's grey wind as the green one of Leaf Tornado in the anime. */
const WIND = { '214,247,189': '206,255,140', '222,222,222': '238,255,214', '153,153,153': '134,224,92', '181,181,181': '178,242,128', '197,222,206': '206,255,140', '123,123,123': '84,184,70', '74,74,74': '44,132,56' };
const BURST = { '133,214,143': '150,236,120', '64,191,80': '84,208,70', '172,227,180': '222,255,190', '52,158,66': '48,160,60', '91,200,105': '112,220,92' };
/** Its vines, the sheet's white glints in the green of light. */
const VINES = { '16,123,41': '16,103,41', '66,165,82': '66,165,82', '123,206,99': '123,206,99', '90,181,90': '90,181,90', '148,140,140': '146,214,110', '222,222,222': '222,255,176', '189,181,189': '190,238,140', '197,222,206': '222,255,176' };
const ROOT = { '0,0,0': '22,40,18', '95,179,88': '95,179,88', '75,123,64': '66,128,62', '34,15,84': '34,70,30', '20,9,50': '22,46,22' };

const pieces = (effect, part, regions, pixel) => regions.map((region) => ({ effect, part, ...cutPiece(region, pixel) }));
const centred = (boxes) => boxes.map((box) => [box, middle]);
/** Boxes on the ground, whose foot is at `x` on the sheet. */
const footed = (boxes) => boxes.map(([x, y, w, h, foot]) => [[x, y, w, h], ([, top, , tall]) => [foot, top + tall]]);

const cuts = [
  ...pieces('storm', 'rises', footed([[203, 462, 70, 66, 240]]), recoloured(WIND)),
  ...pieces('storm', 'turns', footed([[295, 470, 63, 56, 335], [392, 469, 60, 57, 421], [469, 470, 63, 56, 509], [566, 469, 60, 57, 595]]), recoloured(WIND)),
  ...pieces('storm', 'dies', footed([[640, 469, 54, 55, 676], [715, 472, 48, 46, 752], [788, 480, 60, 24, 812]]), recoloured(WIND)),
  ...pieces('burst', 'whirl', footed([[1605, 1258, 96, 122, 1655], [1712, 1258, 122, 122, 1772], [1866, 1258, 144, 122, 1927]]), recoloured(BURST)),
  ...pieces('ball', 'grows', centred([[728, 1499, 6, 6], [708, 1495, 14, 14]]), asDrawn('214,247,189', '153,255,153', '0,82,0', '0,239,0', '0,197,0', '33,181,74', '247,230,148', '156,189,99')),
  ...pieces('ball', 'full', centred([[676, 1489, 26, 26], [642, 1488, 28, 28]]), asDrawn('214,247,189', '153,255,153', '0,82,0', '0,239,0', '0,197,0', '33,181,74', '247,230,148', '156,189,99')),
  ...pieces('seed', 'turns', centred([[657, 1739, 7, 5], [672, 1738, 5, 7], [684, 1738, 7, 5], [698, 1737, 5, 7]]), asDrawn('58,181,82', '16,115,41', '41,148,58')),
  ...pieces('seed', 'opens', centred([[709, 1735, 7, 10], [723, 1732, 10, 14]]), asDrawn('58,181,82', '16,115,41', '41,148,58')),
  ...pieces('seed', 'tangle', [[741, 1710, 27, 54], [772, 1710, 50, 54], [825, 1710, 53, 54]].map((box) => [box, onGround]), recoloured(VINES)),
  ...pieces('root', 'sprouts', footed([[1814, 1430, 14, 4, 1821], [1844, 1425, 18, 9, 1853], [1872, 1401, 18, 33, 1879], [1899, 1408, 18, 26, 1907], [1928, 1415, 18, 19, 1937], [1955, 1422, 20, 12, 1964], [1984, 1426, 18, 8, 1992]]), recoloured(ROOT)),
]; // prettier-ignore
writeAtlas('snivy-smash', cuts);
