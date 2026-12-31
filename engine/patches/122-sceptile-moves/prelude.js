// Engine patch 122-sceptile-moves: Sceptile's moves drawn with the effects and the poses of Jhony Rex's sheet in the style of Super Smash
// Flash 2: the atlas public/assets/fx/sceptile-smash.png (tools/sprites/sceptile-smash-fx.js) and the extra poses of patch 25-sheet-art
// (tools/sprites/sceptile-smash.js), of Sceptile and of Mega Sceptile. It fights with the leaves on its forearms, which light up as blades.
//
// These are looks of its own (PB_SQ_LOOKS, patch 54) of moves it has, with the move's own name, power, range, cooldown and effects; for
// everybody else the move stays as it was. Where the site drew a move for Sceptile itself, that stays, acted out in the sheet's poses, but for
// those named here.
//
//   Leaf Blade     (leaf-looks.js) the leaf on its wrist grows into a long blade of light; it runs in with it trailing, cuts right through
//                  the target, and stands behind it, its back turned, as the arc falls apart into leaves.
//                  Mega Sceptile whirls two of them over its head, runs in low, and cuts with both.
//   Trailblaze     it ducks into grass that shoots up round it, leaps out, and comes down head first in a whirl of leaves.
//   Solar Blade    (sun-looks.js) a small sun gathers over its hand; the leaf on its wrist takes its light, it dashes in, and the light
//                  goes off as it cuts.
//   Leech Seed     its seeds, the shape of leaves, sprout round the target's feet.
//   Dragon Pulse   (dragon-looks.js) it flings up the light in its hand, which becomes a dragon, goes up in an arc and comes down on the target.
//                  (The site drew this move for Sceptile too, as a cone with jaws.)
//   the engine's own playing (acted-looks.js)
//                  its other moves, acted out in the sheet's poses.
//
// Between its moves both fight up close in the sheet's poses too (basic-attacks.js).

/** The sheet's effects. */
const PB_SQ_FX = pbFxAtlas('sceptile-smash');
const { visual: pbSqVisual } = pbFxDrawnWith(PB_SQ_FX);

/** Battle units a pixel of them, so that they are as large beside it as on the sheet (its poses are cut down as much: SCALE, sceptile-smash.js). */
const pbSqSize = (f) => f.scale * 0.53;
/** Whether the pose it is in is drawn from the side (from the front and from behind it has its PMD sprite's). */
const pbSqIsSideways = (f) => [1, 2, 6, 7].includes(f.dir);
/** Where the leaf of light grows out of its arm. */
const pbSqWrist = (f) => f.pt('lh');
const pbSqRuns = (f, i) => pbZrHold(f, 'Sprints', Math.floor(i / 2) % 6);

const PB_SQ_LIGHT = [186, 255, 140];
const PB_SQ_SUN_STOPS = [[0, [255, 255, 240], 1], [0.4, [255, 226, 96], 1], [1, [240, 150, 20], 0]]; // prettier-ignore
/** What its blades leave in the air (patch 43's styles: the edge first): nearly white, as in the anime, and that of sunlight. */
const PB_SQ_BLADE = pbStrikeStyles([72, 178, 92], [136, 230, 124], [196, 255, 170], [236, 255, 222], [255, 255, 255]);
const PB_SQ_SUN_BLADE = pbStrikeStyles([226, 142, 24], [252, 196, 56], [255, 230, 120], [255, 249, 206], [255, 255, 252]);

/** The poses that are new, as those without the sheet's do them (who turns into Sceptile, or copies one of its moves). */
Object.assign(PB_MT_STAND_INS, {
  BladeSwing: ['Swing', 'Attack'],
  BladesWhirl: ['Charge', 'Idle'],
  BladesRun: ['Walk'],
  BladesCut: ['Swing', 'Attack'],
  SunCuts: ['Attack'],
  DrawsSun: ['Charge', 'Idle'],
  DashesIn: ['Walk'],
  CastsSeeds: ['Shoot', 'Attack'],
  LoosesDragon: ['Shoot', 'Attack'],
  LeapsUp: ['Hop', 'Idle'],
  TurnsOver: ['Hop', 'Idle'],
  SpinsDown: ['Rotate', 'Idle'],
  Lands: ['Hop', 'Idle'],
  OnFours: ['Charge', 'Idle'],
});
Object.assign(PB_MT_BLOWS, {
  BladeSwing: 3,
  BladesCut: 1,
  SunCuts: 1,
  CastsSeeds: 2,
  LoosesDragon: 3,
});

/** Sceptile's looks of moves, by the moves' names. */
const PB_SQ_LOOKS = {
  'Leaf Blade': pbSqLeafBlade,
  'Solar Blade': pbSqSolarBlade,
  Trailblaze: pbSqTrailblaze,
  'Dragon Pulse': pbSqDragonPulse,
};
PB_OWN_LOOKS['0254'] = PB_SQ_LOOKS;
