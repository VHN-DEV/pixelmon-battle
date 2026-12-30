// Engine patch 103-lopunny-moves: Lopunny's moves drawn with the effects and the poses of XxAlexsmashxX's Smash sheets: the atlas
// public/assets/fx/lopunny-smash.png (tools/sprites/lopunny-smash-fx.js) and the extra poses of patch 25-sheet-art
// (tools/sprites/lopunny-smash.js). It fights with its feet and its long ears, and leaps higher than anybody.
//
// These are looks of its own (PB_LP_LOOKS, patch 54) of moves it has, with the move's own name, power, range, cooldown and effects; for
// everybody else the move stays as it was. Attract, which it learns in the games, is in its pool (public/roster.json) for the sheet's sake.
//
//   its hearts (heart-looks.js)
//     Charm    it blows a kiss off its paw: a heart sprouts there, floats to the target and opens round it.
//     Attract  a large heart opens round it, small ones stream over to the target and circle it, and it falls in love.
//   the engine's own playing (acted-looks.js)
//     its other moves, acted out in the sheets' poses, but for Sleep Talk, that it does asleep; earth flies up where it leaps off for
//     Bounce and High Jump Kick, its foot flashes as it kicks, and stars twinkle round it in Encore.
//     Mega Lopunny, of whom the sheet has only a flurry of kicks and its stance, kicks in those; its other moves are the engine's.
//
// Between its moves it fights up close in the sheets' poses too (basic-attacks.js).

/** The sheets' effects. */
const PB_LP_FX = pbFxAtlas('lopunny-smash');
const { visual: pbLpVisual, burst: pbLpBurst } = pbFxDrawnWith(PB_LP_FX);

/** Battle units a pixel of them, so that they are as large beside it as on the sheet (its poses are cut down as much: SCALE, lopunny-smash.js). */
const pbLpSize = (f) => f.scale * 0.76;
/** How many times the sheet's size an effect is that has to cover fighter `f`, `px` pixels large on the sheet: no more than `most`. */
const pbLpCovers = (user, f, px, most = 2.4) => Math.min(most, Math.max(pbLpSize(user), (Math.max(f.bodyH, f.radius * 2) * 1.25) / px));

/** Colours of the sparkles that trail its hearts: from the first tick of a particle to its last. */
const PB_LP_PINK = [[0, [255, 255, 255], 1], [0.35, [255, 170, 208], 1], [1, [240, 80, 150], 0]]; // prettier-ignore

/** Lopunny's looks of moves, by the moves' names. */
const PB_LP_LOOKS = { Charm: pbLpCharm };
PB_OWN_LOOKS['0428'] = PB_LP_LOOKS; // (Mega Lopunny has them too)
