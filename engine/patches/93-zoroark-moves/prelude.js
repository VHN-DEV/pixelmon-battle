// Engine patch 93-zoroark-moves: Zoroark's moves drawn with the effects and the poses of XxAlexsmashxX's Smash sheet: the atlas
// public/assets/fx/zoroark-smash.png (tools/sprites/zoroark-smash-fx.js) and the extra poses of patch 25-sheet-art
// (tools/sprites/zoroark-smash.js). Hisuian Zoroark, of another body, keeps the engine's looks.
//
// Most are a look of its own (PB_ZR_LOOKS, patch 54) of a move it has, with the move's own name, power, range, cooldown and effects; for
// everybody else the move stays as it was. Those marked * are the engine's own playing, acted out in the sheet's poses and with its
// effects added; the others are played anew here. Colours after the film "Zoroark: Master of Illusions": its night is crimson and magenta.
//
//   its claws and its night (night-looks.js)
//     Night Slash     its claws glow red; it is a blur, cuts through the target and back again, and the two cuts light up across each other.
//     Shadow Claw     it runs in and tears at the target with claws of shadow, low and up.
//     Dark Pulse      it leaps, its limbs spread, and rings of dark fly off it to the target, one after another.
//     Night Daze *    it crouches, leaps with its arms up, and comes down: a dome of night bursts out round it.
//   its illusions (illusion-looks.js): light all over, it is a shape, and then what it turns into; and at the end itself again
//     Flamethrower *  Entei, whose fire bursts on the target.
//     Thunderbolt     Raikou, lightning out of its mouth. (It has the move for this: the sheet draws it, as in the film.)
//     Rain Dance *    Suicune, that rears up, water splashing under it.
//     Counter *       what was struck is a doll: a puff of smoke, and it kicks from behind.
//     Substitute *    it leaves the doll in a puff of smoke. (It has the move for this.)
//     Taunt           it stands there haughtily, beckons, is a doll for a moment, and folds its arms.
//   new (new-moves.js)
//     Fury Swipes     what it does in the Smash games: a blur from one side and another, and a last rake down from above.
//   the engine's own playing (acted-looks.js)
//     its other moves *, but for Sleep Talk, that it does asleep.
//
// Under its Illusion it has the sprite of another Pokémon, and moves as that one: the engine's own playing (pbZrOpenly).
//
// Between its moves it fights up close in the sheet's poses too (basic-attacks.js).

/** The sheet's effects. */
const PB_ZR_FX = pbFxAtlas('zoroark-smash');
const { visual: pbZrVisual, burst: pbZrBurst } = pbFxDrawnWith(PB_ZR_FX);

/** Battle units a pixel of them: as large as the engine's own effects would be from one its size (patch 39). */
const pbZrSize = (f) => pbEffectScale(f.spec, {});
/** How many times the sheet's size an effect is that has to cover fighter `f`, `px` pixels large on the sheet: no more than `most`. */
const pbZrCovers = (user, f, px, most = 3) => Math.min(most, Math.max(pbZrSize(user) * 0.7, (Math.max(f.bodyH, f.radius * 2) * 1.2) / px));

/** Colours of what it gathers and throws up: from the first tick of a particle to its last. */
const PB_ZR_STOPS = {
  night: [[0, [255, 206, 228], 1], [0.35, [236, 50, 120], 1], [0.75, [120, 12, 70], 0.95], [1, [40, 2, 30], 0]],
  claws: [[0, [255, 240, 240], 1], [0.4, [255, 80, 90], 1], [1, [150, 0, 20], 0]],
  dark: [[0, [236, 170, 255], 1], [0.35, [150, 50, 226], 1], [1, [34, 8, 60], 0]],
  illusion: [[0, [255, 255, 255], 1], [0.4, [255, 170, 240], 1], [1, [190, 40, 170], 0]],
}; // prettier-ignore
const PB_ZR_LIGHT = [255, 120, 224];

/** A pose without the sheet's sprite (its Illusion broken off in mid-move, or not broken yet), for the one move that has no engine's playing. */
Object.assign(PB_MT_STAND_INS, { BlurDash: ['Walk'], BlinkFront: ['Idle'], DiveRake: ['Attack'], Stalk: ['Charge', 'Idle'] });
Object.assign(PB_MT_BLOWS, { DiveRake: 2 });

/** Holds it upright in frame `n` of a pose. */
function pbZrHold(f, pose, n) {
  f.tilt = 0;
  pbMtHold(f, pose, n);
}

/** Tick `i` of its dash, a blur the way `way` points (`blur`: the pose of it, Zeraora's in patch 95). */
function pbZrBlurs(f, way, i, blur = 'BlurDash') {
  const { ang } = f;
  f.face(Math.cos(way) < 0 ? Math.PI : 0); // (the sheet draws it sideways only)
  f.ang = ang;
  pbZrHold(f, blur, i % 2);
  if (f.anim === blur) f.tilt = pbFxToward(way).angle;
}

/** A puff of smoke at (x, y), as large as fighter `f`. */
function pbZrPuff(b, { x, y }, f) {
  pbZrBurst(b, 'smoke.puff', { x, y }, { k: Math.max(1, f.bodyH / 26), ticks: 3 });
  b.sfx('steam', 0.6, x, 1.4);
}

/** The look `own` while it shows itself; under its Illusion the engine's own playing, as whom it seems to be. */
function pbZrOpenly(own) {
  return function* look(b, user, target, move, helpers) {
    yield* user.sp?.anims?.BlurDash ? own(b, user, target, move, helpers) : helpers.plain();
  };
}

/** Zoroark's looks of moves, by the moves' names. */
const PB_ZR_LOOKS = {
  'Night Slash': pbZrOpenly(pbZrNightSlash),
  'Shadow Claw': pbZrOpenly(pbZrShadowClaw),
  'Dark Pulse': pbZrOpenly(pbZrDarkPulse),
  Thunderbolt: pbZrOpenly(pbZrThunderbolt),
  Taunt: pbZrOpenly(pbZrTaunt),
};
PB_OWN_LOOKS['0571'] = PB_ZR_LOOKS;
