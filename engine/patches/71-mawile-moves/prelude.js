// Engine patch 71-mawile-moves: Mawile's moves drawn with the effects and the poses of XxAlexsmashxX's Smash sheet: the atlas
// public/assets/fx/mawile-smash.png (tools/sprites/mawile-smash-fx.js) and the extra poses of patch 25-sheet-art
// (tools/sprites/mawile-smash.js).
//
// Each is a look of its own (PB_MW_LOOKS, patch 54) of a move the engine has, with the move's own name, power, range, cooldown and
// effects; for everybody else the move stays as it was. Fairy Wind, which it learns in the games, is in its pool for the sheet's sake
// (tools/species/add-engine-moves.js).
//
//   out of its jaws (jaw-looks.js)
//     Flash Cannon    light gathers in its open jaws, rays flashing off it, and leaves them as a thick, silver-white beam.
//     Ice Beam        a star of frost, and a crackling ray (as Blastoise's, patch 59).
//     Fairy Wind      gusts of pink wind blow out of its jaws, and whirl up round the target.
//   the rest (romp-looks.js)
//     Play Rough      it throws itself at the target, and they roll about in a cloud of dust, stars and hearts flying out of it.
//     Taunt           it giggles, turns to us, and beckons: a hand on a flash of white says so.
//
// Its other moves (acted-looks.js) are the engine's own playing, acted out in the sheet's poses, Flamethrower with the sheet's jets of
// fire. Those the site drew for Mawile itself
// (Iron Head, Crunch, Fire Fang, Sucker Punch, Swords Dance) stay as they are: they are made for its jaws already.
//
// Mega Mawile is on the sheet in a single frame: it has the new effects, and its own sheets' anims stand in for the poses
// (PB_MT_STAND_INS). It acts out none of the other moves, and strikes up close with its own anims (basic-attacks.js).

/** The sheet's effects. */
const PB_MW_FX = pbFxAtlas('mawile-smash');
const { visual: pbMwVisual, burst: pbMwBurst } = pbFxDrawnWith(PB_MW_FX);

/** Battle units a pixel of them: as large as the engine's own effects would be from one so small (patch 39), not as its body. */
const pbMwSize = (f) => pbEffectScale(f.spec, {});

/** How many times the sheet's size an effect is that has to cover fighter `f`, `px` pixels large on the sheet: no more than `most`. */
const pbMwCovers = (user, f, px, most = 3) => Math.min(most, Math.max(pbMwSize(user), (Math.max(f.bodyH, f.radius * 2) * 1.25) / px));

/** Colours of what it gathers and throws up: from the first tick of a particle to its last. */
const PB_MW_STOPS = {
  silver: [[0, [255, 255, 255], 1], [0.45, [206, 220, 244], 1], [1, [120, 140, 180], 0]],
  fairy: [[0, [255, 255, 255], 1], [0.35, [255, 200, 236], 1], [1, [255, 110, 190], 0]],
  dust: [[0, [250, 242, 206], 0.95], [0.6, [222, 205, 139], 0.8], [1, [170, 150, 96], 0]],
}; // prettier-ignore

/** Mega Mawile plays these in place of the sheet's poses, as Mewtwo's Mega forms do (patch 54). */
Object.assign(PB_MT_STAND_INS, {
  JawCannon: ['Charge', 'Shoot'],
  JawGape: ['Charge', 'Shoot'],
  JawRun: ['Walk'],
  JawRoll: ['Rotate', 'Swing'],
  JawSwing: ['Swing', 'Attack'],
  LeapBite: ['Bite', 'Attack'],
  Whirling: ['Rotate'],
  Pounce: ['Hop'],
  RoughPlay: ['Rotate', 'Hop'],
  SkyFlip: ['Rotate', 'Hop'],
  Bound: ['Hop'],
  Giggle: ['Charge', 'Idle'],
  Beckon: ['Twirl', 'Charge'],
});
Object.assign(PB_MT_BLOWS, { JawCannon: 5, JawGape: 1 });

/** Its jaws, where it bites and breathes: marked in the sheet's poses, else looked for in what is drawn, `r` before them. */
const pbMwJaws = (f, facing, r = 0) => (f.anim === 'JawCannon' || f.anim === 'JawGape' ? f.pt('head') : pbLmOrbAtMouth(f, facing, r, false));

/** Its jaws come round to the front and open, at tick `i` of gathering something in them. */
const pbMwOpens = (f, i) => (i < 8 ? pbGgPlay(f, 'JawCannon', i, 0, 3, 2) : pbGgPlay(f, 'JawCannon', i, 4, 4));
/** They tremble, open, at tick `i` of firing, and shut as the last of it has left (`tail`, 0..1). */
const pbMwFires = (f, i, tail) => (tail > 0.6 ? pbMtHold(f, 'JawCannon', 8) : pbGgPlay(f, 'JawCannon', i, 5, 7, 4, true));

/** Mawile's looks of moves, by the moves' names. */
const PB_MW_LOOKS = {
  'Flash Cannon': pbMwFlashCannon,
  'Ice Beam': pbMwIceBeam,
  'Fairy Wind': pbMwFairyWind,
  'Play Rough': pbMwPlayRough,
  Taunt: pbMwTaunt,
};
PB_OWN_LOOKS['0303'] = PB_OWN_LOOKS['0303m'] = PB_MW_LOOKS;
