// Cuts the effects out of XxAlexsmashxX's sheet "Shadow Lugia - Sprite sheet - Credits desc" (kept in docs/smash; lugia-smash.js cuts its
// poses) into an atlas for engine patch 119-shadow-lugia: Shadow Blast, a cone of light with darkness whirling round it. The cone is
// drawn in code (the sheet's is a plain triangle, its colours in the patch), its darkness is the sheet's:
//   swirl     four frames of the darkness that gathers: feathers and drops of it round a white spark (pivot: the spark's middle)
//   crown     the feathers standing up round the beak as it lets go (pivot: the beam's root)
//   ball      the ball of darkness at the cone's tip, four frames (pivot: the tip)
//   front     blades of it passing before the cone, from narrow to wide, left and right as the sheet has them (pivot: the middle)
//   left      ... seen edge-on at its left side, coming round (pivot: the middle)
//   right     ... and at its right side
//   wisps     what is left of it as the light goes out, two frames (pivot: the beam's root)
//
//   public/assets/fx/shadow-lugia-smash.png and public/assets/fx/shadow-lugia-smash.json
//
// Run from the repository root: node tools/sprites/shadow-lugia-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

const sheet = smashSheet('shadow_lugia_sprite_sheet_credits_desc_by_xxalexsmashxx_dllck7e.png');
const BACKGROUND = '145,142,255',
  DARKNESS = '54,18,73';
const colourAt = (x, y) => sheet.data.subarray((y * sheet.width + x) * 4, (y * sheet.width + x) * 4 + 3);

/** Each part's pieces: the sheet's region it is in [x, y, w, h], and its pivot. */
const at = (x, y) => () => [x, y];
const PIECES = {
  swirl: [[[40, 318, 130, 134], at(95.5, 360)], [[180, 318, 152, 134], at(248, 360)], [[350, 318, 130, 134], at(409, 360)], [[500, 318, 140, 134], at(552, 360)]],
  crown: [[[680, 352, 52, 32], at(708, 372)]],
  ball: [[925, 954.5], [1279, 1308.5], [1633, 1662.5], [1987, 2016.5]].map(([x, tip]) => [[x, 338, 58, 39], at(tip, 341)]),
  front: [[1311, 425, 58, 7], [895, 427, 63, 13], [1258, 387, 56, 21], [1641, 387, 62, 15], [1603, 459, 83, 23], [1990, 451, 94, 31]].map((r) => [r, middle]),
  left: [[894, 403, 21, 24], [1225, 458, 31, 17], [1944, 429, 18, 21]].map((r) => [r, middle]),
  right: [[1007, 436, 24, 14], [1364, 433, 31, 24], [2054, 391, 15, 30]].map((r) => [r, middle]),
  wisps: [[[2228, 338, 72, 52], at(2266, 372)], [[2390, 338, 72, 52], at(2424, 372)]],
}; // prettier-ignore

/** The swirl keeps all its colours; of the rest only the darkness, not the light it stands before. */
const pixelOf = (part) => (x, y) => {
  const colour = colourAt(x, y),
    name = colour.join();
  return (part === 'swirl' ? name !== BACKGROUND : name === DARKNESS) ? colour : null;
};

const cuts = Object.entries(PIECES).flatMap(([part, list]) =>
  list.map((piece) => ({ effect: 'blast', part, ...cutPiece(piece, pixelOf(part)) })),
);
writeAtlas('shadow-lugia-smash', cuts);
