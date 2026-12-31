// Engine patch 126-genesect-moves: Genesect's moves drawn with the effects and the poses of XxAlexsmashxX's Smash-style sheet: the atlas
// public/assets/fx/genesect-smash.png (tools/sprites/genesect-smash-fx.js) and the extra poses of patch 25-sheet-art
// (tools/sprites/genesect-smash.js). It shoots from the cannon on its back, strikes with its claws and feet, and folds up to fly, as in the
// film "Genesect and the Legend Awakened". The four that carry a Drive have the same looks.
//
//   its cannon (cannon-looks.js)
//     Techno Blast    white light gathers at the muzzle, and the beam leaves in the colour of its Drive, as in the film: magenta round a dark
//                     core without one, water with the Douse Drive, lightning with Shock, fire with Burn, cold with Chill; rings run along it.
//                     (The site drew this move for Genesect too, violet whatever its Drive.)
//     Energy Ball     the green ball of the sheet, small, then big; wisps trail behind it, and it splashes flat on what it hits.
//     Flash Cannon    Mawile's silver beam (patch 71), out of its cannon.
//   Magnet Bomb       (magnet-bomb.js) a move the engine lacked, new for all that learn it by level in the games: three steel balls that cannot miss
//                     stick to the target, the field between them closes on it in rays, and they go off.
//   the engine's own playing (acted-looks.js)
//                     its other moves, acted out in the sheet's poses.
//
// Between its moves it fights up close in the sheet's poses too (basic-attacks.js).

/** The sheet's effects. */
const PB_GN_FX = pbFxAtlas('genesect-smash');
const { visual: pbGnVisual, burst: pbGnBurst } = pbFxDrawnWith(PB_GN_FX);

/** Battle units a pixel of them, so that they are as large beside it as on the sheet (its poses are cut down as much: SCALE, genesect-smash.js). */
const pbGnSize = (f) => f.scale * 0.5;

/** The mouth of its cannon: marked in the sheet's poses; else over its head, or, of who has no cannon, at the head. */
function pbGnMuzzle(f) {
  const { offs, rows } = f.anim_(f.anim), marks = offs?.[f.dir < rows ? f.dir : 0]?.[f.frameIndex()] || {}; // prettier-ignore
  if (marks.cannon) return f.pt('cannon');
  const { x, y } = f.pt('head');
  return { x, y: y - (f.sp?.anims?.TakesAim ? 5 * f.scale : 0) };
}
/** It kneels and brings its cannon to bear, at tick `i` of gathering in it. */
const pbGnAims = (f, i) => pbGgPlay(f, 'TakesAim', i, 0, 3, 4);
/** It shakes as the cannon fires, at tick `i`. */
const pbGnFires = (f, i) => pbGgPlay(f, 'FiresCannon', i, 1, 4, 3, true);

const PB_GN_GREEN = { light: [120, 255, 110], stops: [[0, [244, 255, 226], 1], [0.35, [137, 255, 112], 1], [0.75, [40, 186, 52], 0.95], [1, [0, 82, 45], 0]] }; // prettier-ignore

/** The poses that are new, as those without the sheet's do them (who turns into Genesect, or copies one of its moves). */
Object.assign(PB_MT_STAND_INS, {
  TakesAim: ['Charge', 'Shoot'],
  FiresCannon: ['Shoot', 'Attack'],
  LowersCannon: ['Idle'],
  ShootsMagnet: ['Shoot', 'Attack'],
});
Object.assign(PB_MT_BLOWS, { FiresCannon: 1, ShootsMagnet: 3 });

/** Genesect's looks of moves, by the moves' names. */
const PB_GN_LOOKS = {
  'Techno Blast': pbGnTechnoBlast,
  'Energy Ball': pbGnEnergyBall,
  'Flash Cannon': pbGnFlashCannon,
};
for (const look of [pbGnTechnoBlast, pbGnEnergyBall, pbGnFlashCannon]) look.drawnFlat = true; // (the 2.5D view would show effects of its own instead)
PB_OWN_LOOKS['0649'] = PB_GN_LOOKS;
for (const drive of [1, 2, 3, 4]) PB_OWN_LOOKS[`0649-000${drive}`] = PB_GN_LOOKS;
