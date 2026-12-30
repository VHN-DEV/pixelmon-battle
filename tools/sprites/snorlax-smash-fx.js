// Cuts the effects of Snorlax's own looks of moves out of XxAlexsmashxX's sheet "Snorlax" (kept in docs/smash; see snorlax-smash.js,
// which cuts its poses) into an atlas for engine patch 111-snorlax-moves:
//   plume     what it throws up as it comes down, bent round it, from the first to the last tick (dust: Body Slam)
//   bubble    a ring of light with sparkles in it, as wide as it ever is and back (light: Rest; breath, in pink: Yawn)
//   berry     a berry it eats, bite by bite (pink: Swallow)
//   blast     the explosion as it lands, two rings of light round it, from the first to the last tick (gold: Pulverizing Pancake)
//   giant     its belly and its feet as those see it that it falls on (normal, shiny, altcolor: Pulverizing Pancake)
// The colours follow the anime: the dust is the colour of the ground, the smoke of the explosion is pale and its rings are white.
// Left out: see docs/battle/nang-cap-pokemon.md, chapter 8.
//
//   public/assets/fx/snorlax-smash.png and public/assets/fx/snorlax-smash.json
//
// Run from the repository root: node tools/sprites/snorlax-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, onGround, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

const img = smashSheet('snorlax_sprite_sheet_credits_desc_by_xxalexsmashxx_dllc8fv.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0);

// The colours of each effect on the sheet, each to what it is drawn in: whatever has another colour there is not the effect's.
const DUST = { '230,249,255': '255,248,226', '167,191,214': '232,214,176', '112,83,77': '112,83,77', '82,61,56': '82,61,56', '26,26,26': '52,40,38' };
const LIGHT = { '230,249,255': '214,240,255', '167,191,214': '120,176,240', '240,252,255': '255,255,255' };
const BREATH = { '230,249,255': '255,214,236', '167,191,214': '240,140,196', '240,252,255': '255,255,255' };
const BLAST = {
  '255,254,230': '255,254,234', '255,252,100': '255,250,170', '253,223,58': '255,236,110', '255,134,33': '255,206,64', '255,132,53': '255,206,64', '224,46,2': '255,164,40',
  '87,48,48': '255,248,220', '50,31,34': '255,232,170', '40,22,13': '96,72,64', '106,54,21': '222,194,174', '66,34,18': '176,142,124',
}; // prettier-ignore
// (as snorlax-smash.js has them)
const body = (fur, shade, cream, tan, pad) => ({ '0,0,0': '26,16,24', '81,139,172': fur, '48,89,123': shade, '248,224,152': cream, '216,168,96': tan, '163,91,64': pad, '74,31,21': '26,16,24', '152,168,152': '159,175,159', '221,238,240': '255,255,255' }); // prettier-ignore
const all = (colour) => (colour === BACKGROUND ? null : colour);

/** Pieces of one kind, each in its region [x, y, w, h], held at `pivot`, in `colours` (or what a colour becomes, by a function). */
const each = (boxes, pivot, colours) => ({ boxes, pivot, colourOf: typeof colours === 'function' ? colours : (colour) => colours[colour] });
const RINGS = [[573, 1083, 77, 81], [653, 1083, 79, 81], [733, 1083, 81, 81], [815, 1083, 79, 81]], GIANT = [[784, 1802, 168, 129]]; // prettier-ignore
const PIECES = {
  plume: { dust: each([[371, 1205, 42, 27], [428, 1205, 47, 27], [485, 1205, 56, 27], [548, 1205, 60, 27]], onGround, DUST) },
  bubble: { light: each(RINGS, middle, LIGHT), breath: each(RINGS, middle, BREATH) },
  berry: { pink: each([[450, 1115, 12, 26], [472, 1115, 15, 26], [499, 1115, 13, 26], [525, 1115, 15, 26], [552, 1115, 13, 26]], middle, all) },
  blast: { gold: each([[870, 1698, 86, 102], [960, 1698, 102, 102], [1064, 1698, 113, 102], [1177, 1698, 119, 102], [1306, 1698, 100, 102], [1415, 1698, 87, 102]], middle, BLAST) },
  giant: {
    normal: each(GIANT, middle, body('95,135,135', '63,87,71', '255,231,159', '223,175,103', '191,119,39')),
    shiny: each(GIANT, middle, body('49,123,197', '32,74,164', '255,246,180', '230,205,156', '164,123,74')),
    altcolor: each(GIANT, middle, body('70,123,142', '35,88,114', '253,240,224', '237,210,180', '157,130,91')),
  },
}; // prettier-ignore

/** What splashes up off flat ground on the sheet, bent round the front of a body: its foot is the lower edge of an ellipse. */
function bend({ px, w, h, pivot: [x, y] }) {
  const DEEP = 6, bent = new Uint8Array(w * (h + DEEP) * 4); // prettier-ignore
  for (let xx = 0; xx < w; xx++) {
    const down = Math.round(DEEP * Math.sqrt(1 - ((2 * xx + 1) / w - 1) ** 2));
    for (let yy = 0; yy < h; yy++) bent.set(px.subarray((yy * w + xx) * 4, (yy * w + xx) * 4 + 4), ((yy + down) * w + xx) * 4);
  }
  return { px: bent, w, h: h + DEEP, pivot: [x, y + DEEP / 2] };
}

const cuts = Object.entries(PIECES).flatMap(([effect, parts]) =>
  Object.entries(parts).flatMap(([part, { boxes, pivot, colourOf }]) => boxes.map((box) => ({ effect, part, ...cutPiece([box, pivot], (x, y) => colourOf(at(x, y))?.split(',').map(Number)) }))),
); // prettier-ignore
writeAtlas('snorlax-smash', cuts.map((cut) => (cut.effect === 'plume' ? { ...cut, ...bend(cut) } : cut))); // prettier-ignore
