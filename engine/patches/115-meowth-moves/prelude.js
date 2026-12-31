// Engine patch 115-meowth-moves: Meowth's moves drawn with the effects and the poses of XxAlexsmashxX's Smash sheets, of the Kanto one and
// of the Alolan one: the atlas public/assets/fx/meowth-smash.png (tools/sprites/meowth-smash-fx.js) and the extra poses of patch
// 25-sheet-art (tools/sprites/meowth-smash.js). The Galarian and the Gigantamax one are not on them, and stay as they were.
//
// Each is a look of its own (PB_NY_LOOKS, patch 54) of a move it has, with the move's own name, power, range, cooldown and effects; for
// everybody else the move stays as it was.
//
//   its looks (tricks.js)
//     Pay Day        it throws gold coins at the foe, one after the other; they ring off it and lie about for a while.
//     Fury Swipes    it darts through the foe again and again, three white lines each time.
//     Taunt          it sits down and folds its arms; the Alolan one turns up its nose at the foe.
//   the moves the engine lacked (new-moves.js)
//     Screech        its shriek flies at the foe in jagged yellow lines, whose Defense falls harshly.
//     Fling          Team Rocket's balloon comes for it, and it throws three bombs at the foe from up there.
//   the engine's own playing, acted out in the sheet's poses (acted-looks.js)
//     its other moves, three lines of light where its claws struck: white, magenta for Night Slash (as in the anime), violet for Shadow Claw.
//
// Between its moves it fights up close in the sheet's poses too (basic-attacks.js).

/** The sheet's effects. */
const PB_NY_FX = pbFxAtlas('meowth-smash');
const { visual: pbNyVisual, burst: pbNyBurst } = pbFxDrawnWith(PB_NY_FX);

/** Battle units a pixel of them, so that they are as large beside it as on the sheet (its poses are cut down as much: SCALE, meowth-smash.js). */
const pbNySize = (f) => f.scale * 0.72;
/** How many times the sheet's size its claws' lines are to cover fighter `f`: no more than three times. */
const pbNyCovers = (user, f) => Math.min(3, Math.max(pbNySize(user), (Math.max(f.bodyH, f.radius * 2) * 1.25) / 28));

/** The paw it strikes and throws with: the sheet's poses mark it. */
const pbNyPaw = (f) => f.pt('rh');

/** Colours of what flies off its effects: from the first tick of a particle to its last. */
const PB_NY_STOPS = {
  light: [[0, [255, 255, 255], 1], [0.5, [226, 232, 250], 1], [1, [160, 170, 210], 0]],
  night: [[0, [255, 236, 255], 1], [0.4, [248, 108, 246], 1], [1, [130, 24, 180], 0]],
  shade: [[0, [226, 196, 255], 1], [0.4, [132, 62, 220], 1], [1, [40, 10, 84], 0]],
  gold: [[0, [255, 255, 230], 1], [0.4, [255, 224, 96], 1], [1, [214, 150, 30], 0]],
  shriek: [[0, [255, 255, 236], 1], [0.4, [255, 246, 110], 1], [1, [224, 194, 50], 0]],
  smoke: [[0, [150, 130, 110], 0.8], [0.5, [96, 84, 78], 0.6], [1, [50, 46, 48], 0]],
}; // prettier-ignore

/** Meowth's looks of moves, by the moves' names. */
const PB_NY_LOOKS = { 'Pay Day': pbNyPayDay, 'Fury Swipes': pbNyFurySwipes, Taunt: pbNyTaunt };
PB_OWN_LOOKS['0052'] = PB_NY_LOOKS;
PB_OWN_LOOKS['0052-0002'] = PB_OWN_LOOKS['0052-0003'] = {}; // (Galarian, Gigantamax)
