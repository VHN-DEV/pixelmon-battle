// Engine patch 95-zeraora-moves: Zeraora's moves drawn with the effects and the poses of XxAlexsmashxX's Smash sheet: the atlas
// public/assets/fx/zeraora-smash.png (tools/sprites/zeraora-smash-fx.js) and the extra poses of patch 25-sheet-art
// (tools/sprites/zeraora-smash.js). Mega Zeraora, of another body, has the effects and plays them in the engine's poses.
//
// Each is a look of its own (PB_ZE_LOOKS, patch 54) of a move it has, with the move's own name, power, range, cooldown and effects; for
// everybody else the move stays as it was. Its electricity is white with an edge of light blue, on the sheet as in the anime.
//
//   its fists and claws (fist-looks.js)
//     Plasma Fists    as in the 21st film: a ball of lightning on each fist, bolts between them; it leaps, slams both on the ground, and
//                     crystals of lightning break out of it, one after another, up to the target.
//     Thunder Punch   a ball of lightning on its fist, that leaves a crescent of it in the air.
//     Slash           it is a blur, and its claws leave three cuts of light.
//     Fury Swipes     Zoroark's (patch 93), with its own claws. (It learns the move; the engine lacked it.)
//     Quick Attack    a blur in a light-blue outline.
//     Spark           it slides in low, sparks flying up from the ground behind it.
//     Wild Charge     it runs within a ball of lightning, that bursts on the target; it is hurt itself.
//   from afar (bolt-looks.js)
//     Volt Switch     it is drawn out into a flash, gone: a bolt runs through the target and home, and it stands up out of a flash.
//     Discharge       a ball of lightning grows out of it as far as it reaches, bolts in all of it.
//     Thunder         a bolt climbs from its raised fist into the clouds, and out of them the lightning strikes.
//     Thunderbolt     a bolt out of its fist, stretched out at the target.
//     Electro Ball    a ball of lightning grows before its fist, and it punches it at the target.
//     Thunder Wave    a ring of lightning flies out of its hand and closes round the target.
//     Taunt           it crouches like a cat, stands up and folds its arms, its head turned away.
//   the engine's own playing, acted out in the sheet's poses (acted-looks.js)
//     its other moves, but for Sleep Talk, that it does asleep; in Bounce with the sheet's bows of lightning.
//
// Between its moves it fights up close in the sheet's poses too (basic-attacks.js).

/** The sheet's effects. */
const PB_ZE_FX = pbFxAtlas('zeraora-smash');
const { visual: pbZeVisual, burst: pbZeBurst } = pbFxDrawnWith(PB_ZE_FX);

/** Battle units a pixel of them, so that they are as large beside it as on the sheet (its poses are cut down as much: SCALE, zeraora-smash.js). */
const pbZeSize = (f) => f.scale * 0.61;

/** Its electricity, for what draws Pikachu's (PB_PK_YELLOW, patch 56). */
const PB_ZE_BLUE = {
  bolt: ['#0093fe', '#8fe6ff', '#ffffff'],
  thread: ['#00a4ff', '#e6fbff'],
  light: [120, 214, 255],
  stops: [[0, [255, 255, 255], 1], [0.4, [130, 226, 255], 1], [1, [0, 130, 240], 0]],
  rim: [150, 230, 255],
  fx: 'blueelec',
  flash: [224, 246, 255],
  sparks: (b, at, k) => pbZeBurst(b, 'dome.scatter', at, { k: k * 0.45, ticks: 5 }),
  ring: (b, at, k) => pbZeBurst(b, 'ring.electric', at, { k: k * 0.45, ticks: 3, grow: 0.3 }), // (small and quick: the large one is Thunder Wave's)
}; // prettier-ignore

/** Mega Zeraora plays these instead, as Mewtwo's do (patch 54). */
Object.assign(PB_MT_STAND_INS, {
  FistsLit: ['Charge'],
  FloorSlam: ['Hop', 'Strike'],
  FistAim: ['Attack'],
  FullPunch: ['Strike'],
  LineDash: ['Walk'],
  FastRun: ['Walk'],
  FlashOut: ['Charge'],
  FlashUp: ['Charge'],
  ReachOut: ['Attack'],
  OverClaw: ['Strike'],
  CurlUp: ['Charge'],
  LowLunge: ['QuickStrike'],
  ArmHigh: ['RearUp'],
  Prowl: ['Charge'],
  Unfazed: ['RearUp'],
  Winces: ['Hurt'],
});
Object.assign(PB_MT_BLOWS, { FloorSlam: 4, FistAim: 0, FullPunch: 3, ReachOut: 2, OverClaw: 4, LowLunge: 2, ArmHigh: 1 });

/** The fist it strikes with. */
const pbZeFist = (user) => user.pt('rh');

/** A ball of lightning on a fist, `power` (0..1) large, bolts crackling off it. */
function pbZeDrawFist(ctx, at, power, t, k, { ball: { orb } }, glow) {
  if (power <= 0.02) return;
  glow(ctx, at.x, at.y, 24 * k * power, PB_ZE_BLUE.light, 0.75);
  pbFxPieceAt(ctx, orb[0], at, k * (0.5 + 0.06 * Math.sin(t * 0.9)) * power, { angle: t * 0.5 });
  pbPkDrawThreads(ctx, at, 4 * k, 17 * k * power, 4, t, k * 0.6, PB_ZE_BLUE);
}

/** A ball of lightning round `at`, `r` large, bolts in all of it. */
function pbZeDrawBall(ctx, frames, at, r, t, alpha = 1) {
  pbFxPieceAt(ctx, pbFxFrame(frames, t, 3), at, r / (frames[1].w / 2), { alpha });
}

/** Under everybody, where 2.5D hides it for a move that has an effect of its own there (what lies on the layer 'ground' it always shows). */
const PB_ZE_UNDER = { layer: 'depth', owner: 'arena', y: () => 0 };

/** A ball of lightning bursts at `at`, up to `r` large: `under` everybody, so that they are seen in it, its bolts faintly over them. */
function pbZeBallBursts(b, at, r, under = PB_ZE_UNDER) {
  const LIFE = 16;
  for (const [place, alpha] of [[under, 0.95], [{ layer: 'top' }, 0.25]])
    pbZeVisual(b, {
      ...place,
      life: LIFE,
      draw: (ctx, t, age, { dome }) => pbZeDrawBall(ctx, dome.small, at, r * pbLmEaseOut(Math.min(1, (age + 3) / 9)), t, alpha * Math.min(1, (LIFE - age) / 7)),
    });
}

/** Crystals of lightning break out of the ground at `at`, leaning the way `way` points. */
function pbZeCrystal(b, at, way, k) {
  const TICKS = [2, 5, 9, 13, 17];
  pbZeVisual(b, {
    layer: 'depth',
    owner: 'arena',
    y: () => at.y,
    life: TICKS.at(-1),
    draw: (ctx, t, age, { ground: { crystal } }) => pbFxPieceAt(ctx, crystal[TICKS.findIndex((until) => age <= until)] || crystal[4], at, k, { flip: Math.cos(way) < 0 }),
  });
}

/** Zeraora's looks of moves, by the moves' names. */
const PB_ZE_LOOKS = {
  'Plasma Fists': pbZePlasmaFists,
  'Thunder Punch': pbZeThunderPunch,
  Slash: pbZeSlash,
  'Fury Swipes': pbZeFurySwipes,
  'Quick Attack': pbZeQuickAttack,
  Spark: pbZeSpark,
  'Wild Charge': pbZeWildCharge,
  'Volt Switch': pbZeVoltSwitch,
  Discharge: pbZeDischarge,
  Thunder: pbZeThunder,
  Thunderbolt: pbZeThunderbolt,
  'Electro Ball': pbZeElectroBall,
  'Thunder Wave': pbZeThunderWave,
  Taunt: pbZeTaunt,
};
PB_OWN_LOOKS['0807'] = PB_ZE_LOOKS;
