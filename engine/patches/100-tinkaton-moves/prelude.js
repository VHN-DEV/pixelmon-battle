// Engine patch 100-tinkaton-moves: Tinkaton's moves drawn with the effects and the poses of XxAlexsmashxX's Smash sheet: the atlas
// public/assets/fx/tinkaton-smash.png (tools/sprites/tinkaton-smash-fx.js) and the extra poses of patch 25-sheet-art
// (tools/sprites/tinkaton-smash.js). It does everything with its hammer, that is larger than itself.
//
// These are a look of its own (PB_TK_LOOKS, patch 54) of a move it has, with the move's own name, power, range, cooldown and effects; for
// everybody else the move stays as it was. Fairy Wind, which it learns in the games, is in its pool for the sheet's sake
// (tools/species/add-engine-moves.js).
//
//   its hammer (hammer-looks.js)
//     Smack Down      it has a rock leap out of the ground, and strikes it into the sky with its hammer, as it does to shoot down Corviknight.
//     Gigaton Hammer  the engine's own playing, drawn for Tinkaton itself, with the sheet's wind round its feet as it holds its hammer up,
//                     and the smoke its blow throws up.
//   the wind it stirs up with it (fairy-wind.js)
//     Fairy Wind      it whirls round with its hammer, until a pink whirlwind stands round it, and sends that to the target.
//   the engine's own playing (acted-looks.js)
//     its other moves, acted out in the sheet's poses, but for Sleep Talk, that it does asleep, and Brutal Swing, Knock Off, Play Rough,
//     Stealth Rock and Thunder Wave, which the engine drew for Tinkaton itself, its hammer in every frame.
//
// Between its moves it fights up close in the sheet's poses too (basic-attacks.js).

/** The sheet's effects. */
const PB_TK_FX = pbFxAtlas('tinkaton-smash');
const { visual: pbTkVisual, burst: pbTkBurst } = pbFxDrawnWith(PB_TK_FX);

/** Battle units a pixel of them, so that they are as large beside it as on the sheet (its poses are cut down as much: SCALE, tinkaton-smash.js). */
const pbTkSize = (f) => f.scale * 0.8;
/** How many times the sheet's size an effect is that has to cover fighter `f`, `px` pixels large on the sheet: no more than `most`. */
const pbTkCovers = (user, f, px, most = 2.4) => Math.min(most, Math.max(pbTkSize(user), (Math.max(f.bodyH, f.radius * 2) * 1.25) / px));

/** Colours of what it throws up: from the first tick of a particle to its last. */
const PB_TK_STOPS = {
  stone: [[0, [226, 196, 140], 1], [0.5, [150, 116, 66], 1], [1, [84, 60, 34], 0]],
  fairy: [[0, [255, 255, 255], 1], [0.35, [255, 176, 255], 1], [1, [150, 90, 255], 0]],
}; // prettier-ignore

/** Tinkaton's looks of moves, by the moves' names. */
const PB_TK_LOOKS = {
  'Smack Down': pbTkSmackDown,
  'Gigaton Hammer': pbTkGigatonHammer,
  'Fairy Wind': pbTkFairyWind,
};
PB_OWN_LOOKS['0959'] = PB_TK_LOOKS;
