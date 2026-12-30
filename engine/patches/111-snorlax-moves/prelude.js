// Engine patch 111-snorlax-moves: Snorlax's moves drawn with the effects and the poses of XxAlexsmashxX's Smash sheet: the atlas
// public/assets/fx/snorlax-smash.png (tools/sprites/snorlax-smash-fx.js) and the extra poses of patch 25-sheet-art
// (tools/sprites/snorlax-smash.js).
//
// Each is a look of its own (PB_SX_LOOKS, patch 54) of a move it has, with the move's own name, power, range, cooldown and effects; for
// everybody else the move stays as it was.
//
//   body-looks.js
//     Body Slam       it leaps up and comes down flat on its belly, as in the anime; dust splashes up on both sides of it.
//     Rollout         it rolls as a whirl of its own colours.
//     Yawn            it sits, stretches with its mouth wide open, and pink bubbles drift out of it to the target, as in the anime.
//     Rest            a ring of blue-white light closes round it, as in the anime, and it falls asleep on its back.
//     Swallow         it eats a berry, bite after bite.
//   pancake.js, the move that is its own in the games and that the engine lacked, as in the anime
//     Pulverizing Pancake  its eyes flash, golden fire flares up round it, it runs, leaps out of sight, and comes down out of the sky on
//                     the target, larger and larger.
//   punch-kick-snore.js, others it uses in the anime
//     Mega Punch      a ball of dark, glittering energy with a golden rim grows round its fist (EP1229), it runs up and punches; new.
//     Mega Kick       blue-white light gathers round its foot (Hitmonlee's in EP653), it runs up, leaps and kicks.
//     Snore           asleep on its back it snores, and waves of air roll out of its mouth (EP822); new, and only while it sleeps.
//   the engine's own playing, acted out in the sheet's poses (acted-looks.js)
//     its other moves, but for High Horsepower, that the engine drew for Snorlax itself, for Belly Drum, whose spiral is drawn on the
//     belly of the pose the engine has it in, and for Sleep Talk, that it does asleep.
//
// Between its moves it fights up close in the sheet's poses too (basic-attacks.js).

/** The sheet's effects. */
const PB_SX_FX = pbFxAtlas('snorlax-smash');
const { visual: pbSxVisual, burst: pbSxBurst } = pbFxDrawnWith(PB_SX_FX);

/** Dust splashes up at `at`, `wide` across, and flies apart. */
const pbSxSplash = (b, at, wide) => pbSxBurst(b, 'plume.dust', at, { k: wide / 46, ticks: 4, grow: 0.25 });

/** Snorlax's looks of moves, by the moves' names. */
const PB_SX_LOOKS = {
  'Body Slam': pbSxBodySlam,
  Rollout: pbZrActing([{ 0: ['SitsDown', 0, 1, 7] }, { 0: ['Tumble', 0, 3, 2, true] }, { 0: ['GetsUp', 0, 1, 7] }], undefined, ''),
  Yawn: pbSxYawn,
  Rest: pbZrActing([{ 0: ['Nods', 0, 3, 3], 12: ['SleepsOnBack', 0, 1, 14, true] }], { 6: pbSxRingOfLight }),
  Swallow: pbSxSwallow,
};
PB_OWN_LOOKS['0143'] = PB_SX_LOOKS;
