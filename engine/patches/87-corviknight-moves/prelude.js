// Engine patch 87-corviknight-moves: Corviknight's moves drawn with the effects and the poses of XxAlexsmashxX's Smash sheet: the atlas
// public/assets/fx/corviknight-smash.png (tools/sprites/corviknight-smash-fx.js) and the extra poses of patch 25-sheet-art
// (tools/sprites/corviknight-smash.js). The sheet's wind is drawn as on Talonflame's, whose atlas (patch 55) shows it here too.
//
// Each is a look of its own (PB_CK_LOOKS, patch 54) of a move the engine has, with the move's own name, power, range, cooldown and
// effects; for everybody else the move stays as it was. Steel Beam, which it learns in the games, is new to its pool (public/roster.json).
//
//   out of its beak, and with the wind of its wings (cast-looks.js)
//     Flash Cannon    it rears up, light flashing before its beak, and thrusts its neck out: a white beam (as Mawile's, patch 71).
//     Steel Beam      the same, far larger, white and violet, that costs it half its HP: it grows thinner and thinner, and it reels.
//     Air Slash       its wings cut three times, and each cut flies off, a white crescent (as Absol's, patch 86).
//     Hurricane       it beats its wings to the ground, and the storm rises round the target (as Lugia's, patch 70).
//     Taunt           it scrapes the ground with its talons, and throws its wings open with a cry.
//   flying into the target (rush-looks.js)
//     Take Down       it scrapes the ground, a glow gathers round it, and it rushes in low, trailing gold light.
//     Aerial Ace      it rolls over and over, rings of white wind round it, right through the target.
//   as Talonflame has them (patch 55), in its own poses
//     Air Cutter, Steel Wing, Dual Wingbeat
//
// Its other moves (acted-looks.js) are the engine's own playing, acted out in the sheet's poses, with the wind and the dust of its wings
// where they beat. Those the site drew for Corviknight itself (Iron Head, Brave Bird, Drill Peck, Body Press) stay as they are.
//
// Between its moves it fights up close in the sheet's poses too (basic-attacks.js). In battle it flies: for the poses it stands in it comes
// down to the ground (pbCkAlights). Its Gigantamax form has its own art and none of this.

/** The sheet's effects. */
const PB_CK_FX = pbFxAtlas('corviknight-smash');
const { visual: pbCkVisual, burst: pbCkBurst } = pbFxDrawnWith(PB_CK_FX);

/** Battle units a pixel of them: as large as the engine's own effects would be from one so large (patch 39). */
const pbCkSize = (f) => pbEffectScale(f.spec, {});

/** Colours of what it gathers and throws up: from the first tick of a particle to its last. */
const PB_CK_STOPS = {
  gleam: [[0, [255, 255, 255], 1], [0.45, [206, 238, 246], 1], [1, [120, 172, 200], 0]],
  steel: [[0, [255, 255, 255], 1], [0.4, [214, 198, 255], 1], [1, [128, 92, 226], 0]],
  gold: [[0, [255, 254, 240], 1], [0.4, [255, 236, 176], 1], [1, [255, 176, 82], 0]],
  air: [[0, [255, 255, 255], 1], [0.45, [214, 236, 252], 1], [1, [140, 190, 232], 0]],
}; // prettier-ignore

/** While it is in a pose it stands in, it comes down to the ground (the engine lets it rise again after the move). */
const pbCkAlights = (f) => (f.hoverTarget = -1);

/** The end of its beak, marked in the sheet's poses, or `r` before it. */
function pbCkBeak(f, facing, r = 0) {
  const head = f.pt('head'), far = r + 3 * f.scale;
  return { x: head.x + Math.cos(facing) * far, y: head.y + Math.sin(facing) * far };
}

/** Wind sweeping out over the ground from under fighter `f` to both sides, `size` times as wide as the sheet draws it. */
function pbCkSweep(b, f, size = 1) {
  const TICKS = 4, { x, y, scale } = f;
  pbCkVisual(b, {
    layer: 'ground',
    owner: 'arena',
    life: 4 * TICKS,
    draw: (ctx, t, age, { sweep }) => pbFxPieceAt(ctx, sweep.wind[Math.floor(age / TICKS)], { x, y: y + 4 }, scale * size, { alpha: Math.min(1, 1.6 - age / 12) }),
  });
}

/** Dust it throws up as it comes down, or takes off, on both sides of its feet. */
function pbCkDust(b, f, size = 1) {
  const TICKS = 3, { x, y } = f, k = f.scale * size;
  pbCkVisual(b, {
    layer: 'depth',
    y: () => y + 1,
    owner: 'arena',
    life: 8 * TICKS,
    draw: (ctx, t, age, { dust }) => {
      for (const side of [-1, 1]) pbFxPieceAt(ctx, dust.puff[Math.floor(age / TICKS)], { x: x + side * (14 + age * 0.5) * k, y: y + 2 }, k, { flip: side > 0 });
    },
  });
}

/** Corviknight's looks of moves, by the moves' names. */
const PB_CK_LOOKS = {
  'Flash Cannon': pbCkFlashCannon,
  'Steel Beam': pbCkSteelBeam,
  'Air Slash': pbCkAirSlash,
  Hurricane: pbCkHurricane,
  Taunt: pbCkTaunt,
  'Take Down': pbCkTakeDown,
  'Aerial Ace': pbCkAerialAce,
  'Air Cutter': pbTfAirCutter,
  'Steel Wing': pbTfSteelWing,
  'Dual Wingbeat': pbTfDualWingbeat,
};
PB_OWN_LOOKS['0823'] = PB_CK_LOOKS;
