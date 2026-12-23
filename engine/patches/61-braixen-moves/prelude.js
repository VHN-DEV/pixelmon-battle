// Engine patch 61-braixen-moves: Braixen's moves drawn with the effects and the poses of XxAlexsmashxX's Smash sheet: the atlas
// public/assets/fx/braixen-smash.png (tools/sprites/braixen-smash-fx.js) and the extra poses of patch 25-sheet-art
// (tools/sprites/braixen-smash.js). What its sheet has in common with Fennekin's, by the same artist, is patch 60's.
//
// In the anime it draws the stick out of its tail and twirls it before each of its moves; the stick catches fire, and its fire leaves the
// stick's end, not its mouth. So here.
//
// Each is a look of its own (PB_BX_LOOKS, patch 54) of a move the engine has, with the move's own name, power, range, cooldown and
// effects; for everybody else the move stays as it was. Ember, Light Screen, Psybeam and Hidden Power, which it learns in the games, are
// in its pool for the sheet's sake (tools/species/add-engine-moves.js).
//
//   fire (fire-looks.js)
//     Fire Blast      a small sun grows at the end of the stick; it leaps, swings the stick, and the sun flies off as a white-hot 大.
//     Flame Charge    it rides the stick as a witch her broom, two ribbons of fire winding round it.
//     Fire Spin       it plants the stick; the fire whirling up at its foot runs over the ground, and shoots up round the target as a
//                     pillar of woven ribbons.
//     Ember           three swings of the stick, each sending off bulbs of fire.
//     Will-O-Wisp     Fennekin's ghost fires, that it kindles with the stick and pushes over.
//   its mind (mind-looks.js)
//     Psyshock        it swings the stick round into a ring of its mind's power, and darts of light shoot through the ring.
//     Psybeam         a ray out of the end of the stick, wound round by a coil, rings running down it.
//     Light Screen    a disc of its mind's power stands before it, a gleam running over it, and breaks up.
//     Hidden Power    it conducts six bubbles with stars in them; where they strike, they go off as fireworks.
//
// Its other moves (PB_BX_ACTS, mind-looks.js) are the engine's own playing, acted out in the sheet's poses: Flamethrower, Psychic, Solar
// Beam, Sunny Day, Grass Knot, Agility, Calm Mind.
//
// Between its moves it fights up close in the sheet's poses too (basic-attacks.js).

/** The sheet's effects. */
const PB_BX_FX = pbFxAtlas('braixen-smash');
const { visual: pbBxVisual, burst: pbBxBurst } = pbFxDrawnWith(PB_BX_FX);

/** The end of its stick, where its fire burns. */
const pbBxTip = (f) => f.pt('tip');

/** It twirls its burning stick, at tick `i` of 24. */
const pbBxTwirls = (f, i) => pbLsHold(f, 'FireTwirl', Math.min(11, Math.floor(i / 2)));

/** Braixen's looks of moves, by the moves' names. */
const PB_BX_LOOKS = {
  'Fire Blast': pbBxFireBlast,
  'Flame Charge': pbBxFlameCharge,
  'Fire Spin': pbBxFireSpin,
  Ember: pbBxEmber,
  'Will-O-Wisp': pbBxWillOWisp,
  Psyshock: pbBxPsyshock,
  Psybeam: pbBxPsybeam,
  'Light Screen': pbBxLightScreen,
  'Hidden Power': pbBxHiddenPower,
};
PB_OWN_LOOKS['0654'] = PB_BX_LOOKS;
