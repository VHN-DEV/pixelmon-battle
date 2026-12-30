// Cuts the effects of Incineroar's own looks of moves out of XxAlexsmashxX's sheet "Incineroar" (kept in docs/smash; see
// incineroar-smash.js, which cuts its poses) into an atlas for engine patch 108-incineroar-moves.
//   ring     a post of the sheet's wrestling ring (post: Take Down; the engine draws the ropes)
//   mark     the red target the one it points at is given (target: Taunt)
// Left out: see docs/battle/nang-cap-pokemon.md, chapter 8.
//
//   public/assets/fx/incineroar-smash.png and public/assets/fx/incineroar-smash.json
//
// Run from the repository root: node tools/sprites/incineroar-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, onGround, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

const img = smashSheet('incineroar_sprite_sheet_credits_desc_roa_by_xxalexsmashxx_df4m20d.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0);
const all = (x, y) => at(x, y) !== BACKGROUND && at(x, y).split(',').map(Number);
/** Under its ball a post is five pixels wide, with its ropes on either side of it. */
const POST = { x: 50, w: 6, under: 2172 };
const post = (x, y) => (y < POST.under || (x >= POST.x && x < POST.x + POST.w)) && all(x, y);

const cuts = [
  { effect: 'ring', part: 'post', ...cutPiece([[46, 2161, 14, 45], onGround], post) },
  { effect: 'mark', part: 'target', ...cutPiece([[922, 1176, 33, 33], middle], all) },
];
writeAtlas('incineroar-smash', cuts);
