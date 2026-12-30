// Engine patch 109-luxray-moves: Luxray's moves drawn with the effects and the poses of XxAlexsmashxX's Smash sheet: the atlas
// public/assets/fx/luxray-smash.png (tools/sprites/luxray-smash-fx.js) and the extra poses of patch 25-sheet-art
// (tools/sprites/luxray-smash.js).
//
// Each is a look of its own (PB_LX_LOOKS, patch 54) of a move it has, with the move's own name, power, range, cooldown and effects; for
// everybody else the move stays as it was. Its electricity is yellow, and light blue in Spark and Shock Wave, as in the anime.
//
//   at the foe (rush-looks.js)
//     Spark           it runs in a ball of light-blue lightning, a blaze of it streaming off behind.
//     Wild Charge     it runs within a golden ball of lightning, that bursts on the target; it is hurt itself.
//   from afar (bolt-looks.js)
//     Shock Wave      a light-blue bolt with a star at its head shoots out of its mouth and finds the target, wherever it is.
//     Thunderbolt     it braces itself, and a bolt leaps out of its mouth.
//     Thunder         it roars at the sky, a bolt climbs out of its mouth into the clouds, and out of them the lightning strikes.
//     Discharge       it stamps, and lightning breaks out of all of it.
//     Electro Ball    a ball of lightning with a dark heart grows before its mouth, and flies at the target.
//     Thunder Wave    rings of lightning fly out of its mouth, one behind another, and close round the target.
//     Electroweb      a net of lightning flies out of its mouth, and shuts over the target.
//     Rising Voltage  it stamps, and pillars of lightning shoot up out of the ground, nearer and nearer, and the largest under the target.
//   the engine's own playing, acted out in the sheet's poses (acted-looks.js)
//     its other moves, but for Sleep Talk, that it does asleep; in Night Slash with the sheet's dark whirl round the target.
//
// Between its moves it fights up close in the sheet's poses too (basic-attacks.js).

/** The sheet's effects. */
const PB_LX_FX = pbFxAtlas('luxray-smash');
const { visual: pbLxVisual, burst: pbLxBurst } = pbFxDrawnWith(PB_LX_FX);

/** Battle units a pixel of them, so that they are as large beside it as on the sheet (its poses are cut down as much: SCALE, luxray-smash.js). */
const pbLxSize = (f) => f.scale * 0.5;

/** Its mouth: the sheet's poses mark it as their head. */
const pbLxMouth = (f) => f.pt('head');

/** Its electricity, for what draws Pikachu's (PB_PK_YELLOW, patch 56): the yellow, and the light blue. */
const PB_LX_YELLOW = {
  ...PB_PK_YELLOW,
  sparks: (b, at, k) => pbLxBurst(b, 'ring.snap', at, { k: k * 0.4, ticks: 3 }),
  ring: (b, at, k) => pbLxBurst(b, 'ring.snap', at, { k: k * 0.6, ticks: 4, grow: 0.4 }),
};
const PB_LX_BLUE = {
  ...PB_ZE_BLUE,
  sparks: (b, at, k) => pbLxBurst(b, 'thread.blue', at, { k: k * 0.4, ticks: 2 }),
  ring: (b, at, k) => pbLxBurst(b, 'ring.blue', at, { k: k * 0.6, ticks: 4, grow: 0.4 }),
};

/** Its runs, for tick i of them. */
const pbLxRuns = (f, i) => pbZrHold(f, 'PadRun', Math.floor(i / 2) % 7);
/** It crouches, ready to leap or to strike. */
const pbLxCrouches = (f, i) => pbZrHold(f, 'Crouches', Math.floor(i / 6) % 2);
/** It braces itself, its tail up. */
const pbLxBraces = (f, i) => pbZrHold(f, 'Skids', Math.floor(i / 4) % 2);

/** Luxray's looks of moves, by the moves' names. */
const PB_LX_LOOKS = {
  Spark: pbLxSpark,
  'Wild Charge': pbLxWildCharge,
  'Shock Wave': pbLxShockWave,
  Thunderbolt: pbLxThunderbolt,
  Thunder: pbLxThunder,
  Discharge: pbLxDischarge,
  'Electro Ball': pbLxElectroBall,
  'Thunder Wave': pbLxThunderWave,
  Electroweb: pbLxElectroweb,
  'Rising Voltage': pbLxRisingVoltage,
};
PB_OWN_LOOKS['0405'] = PB_LX_LOOKS;
