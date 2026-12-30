// Engine patch 110-purrloin-moves: Purrloin's moves drawn with the effects and the poses of XxAlexsmashxX's Smash sheet: the atlas
// public/assets/fx/purrloin-smash.png (tools/sprites/purrloin-smash-fx.js) and the extra poses of patch 25-sheet-art
// (tools/sprites/purrloin-smash.js). A thief that looks as if it could not hurt anybody: it weeps, it winks, and it is gone with the loot.
//
// These are looks of its own (PB_PL_LOOKS, patch 54) of moves it has, with the move's own name, power, range, cooldown and effects; for
// everybody else the move stays as it was. What Purrloin does in the anime goes before the sheet. Sand Attack, Fury Swipes and Attract,
// which it learns in the games, are in its pool (public/adventure/species.json) for the sheet's sake, and Thief and Assist are new.
//
//   its claws and paws (claw-looks.js)
//     Night Slash    its claws light up magenta, leave streaks behind it as it darts in, and cut a great arc across the foe.
//     Shadow Claw    two rakes out of the dark, one with each paw.
//     Fury Swipes    it darts through the foe again and again, a white rake each time.
//     Fake Out       two great pink hands open round the foe and clap: it flinches.
//     Sucker Punch   it is gone, stands before the foe, and jabs it: a yellow flash at its paw.
//   its tricks (trick-looks.js)
//     Fake Tears     two fountains out of its eyes; then it giggles.
//     Taunt          it shows off what it has stolen, and grins.
//     Sand Attack    its hind legs throw up a great cloud of sand.
//     Dark Pulse     rings of the dark that open wide as they reach the foe.
//     Play Rough     its own romp in the cloud of patch 71: tail, stars and sweets show out of it.
//     Charm          as Lopunny's (patch 103): it blows a kiss.
//     Attract        Lopunny's too; then it holds up the heart it has won.
//   new moves (new-moves.js)
//     Thief          it snatches at the foe, leaps off, and shows what it has got: the foe's item, where held items are on.
//     Assist         it calls one of its team off the bench, who leaps over it, runs at the foe and strikes with its own type; with nobody left,
//                    the sheet's Meowth or Oshawott, who runs at the foe shouting, bumps into it, and is flung back.
//   the engine's own playing (acted-looks.js)
//     its other moves, acted out in the sheet's poses, but for Rest and Sleep Talk, that it does asleep.
//
// Between its moves it fights up close in the sheet's poses too (basic-attacks.js).

/** The sheet's effects. */
const PB_PL_FX = pbFxAtlas('purrloin-smash');
const { visual: pbPlVisual, burst: pbPlBurst } = pbFxDrawnWith(PB_PL_FX);

/** Battle units a pixel of them, so that they are as large beside it as on the sheet (its poses are cut down as much: SCALE, purrloin-smash.js). */
const pbPlSize = (f) => f.scale * 0.8;
/** How many times the sheet's size an effect is that has to cover fighter `f`, `px` pixels large on the sheet: no more than `most`. */
const pbPlCovers = (user, f, px, most = 3) => Math.min(most, Math.max(pbPlSize(user), (Math.max(f.bodyH, f.radius * 2) * 1.25) / px));

/** Its paw, or its tail: the sheet's poses mark what it strikes with. */
const pbPlPaw = (f) => f.pt('rh');
const pbPlRuns = (f, i) => pbZrHold(f, 'Sprints', Math.floor(i / 2) % 6);
/** It darts the way `way` points, leaning into it. */
function pbPlDarts(f, way, i) {
  pbZrBlurs(f, way, i, 'Sprints');
  f.freezeFrame = Math.floor(i / 2) % 6;
}

/** Colours of what flies off its effects: from the first tick of a particle to its last. */
const PB_PL_STOPS = {
  night: [[0, [255, 236, 255], 1], [0.4, [248, 108, 246], 1], [1, [130, 24, 180], 0]],
  shade: [[0, [226, 196, 255], 1], [0.4, [132, 62, 220], 1], [1, [40, 10, 84], 0]],
  light: [[0, [255, 255, 255], 1], [0.5, [226, 232, 250], 1], [1, [160, 170, 210], 0]],
  gold: [[0, [255, 255, 230], 1], [0.4, [255, 224, 96], 1], [1, [214, 150, 30], 0]],
  water: [[0, [236, 250, 255], 1], [0.45, [150, 220, 255], 1], [1, [70, 150, 240], 0]],
  sand: [[0, [246, 232, 190], 0.95], [0.55, [222, 198, 140], 0.85], [1, [180, 150, 96], 0]],
  pink: [[0, [255, 240, 250], 1], [0.4, [244, 110, 206], 1], [1, [196, 40, 140], 0]],
}; // prettier-ignore

/** Purrloin's looks of moves, by the moves' names. */
const PB_PL_LOOKS = {
  'Night Slash': pbPlNightSlash,
  'Shadow Claw': pbPlShadowClaw,
  'Fury Swipes': pbPlFurySwipes,
  'Fake Out': pbPlFakeOut,
  'Sucker Punch': pbPlSuckerPunch,
  'Fake Tears': pbPlFakeTears,
  Taunt: pbPlTaunt,
  'Sand Attack': pbPlSandAttack,
  'Dark Pulse': pbPlDarkPulse,
  'Play Rough': pbPlPlayRough,
  Charm: pbLpCharm,
  Attract: pbPlAttract,
};
PB_OWN_LOOKS['0509'] = PB_PL_LOOKS;
