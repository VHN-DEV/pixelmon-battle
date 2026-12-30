// Engine patch 108-incineroar-moves: Incineroar's moves drawn with the poses of XxAlexsmashxX's Smash sheet, the extra poses of patch
// 25-sheet-art (tools/sprites/incineroar-smash.js), and the pieces of its wrestling ring, the atlas public/assets/fx/incineroar-smash.png
// (tools/sprites/incineroar-smash-fx.js). A wrestler that plays to the crowd, its fire shooting out of its belt.
//
// These are looks of its own (PB_INC_LOOKS, patch 54) of moves it has, with the move's own name, power, range, cooldown and effects; for
// everybody else the move stays as it was. What Professor Kukui's Incineroar does in the anime goes before the sheet.
//
//   in the ring (ring-looks.js)
//     Darkest Lariat   its arms catch fire, and it whirls at the foe, a red blur under a broad blazing disc.
//     Take Down        a side of the ring stands up behind it: it throws itself back into the ropes, and they hurl it at the foe.
//     Throat Chop      its hand blazes magenta, and it chops at the foe's throat.
//     Bulk Up          it beats its chest, and roars in a cloak of white light.
//     Taunt            it points at the foe, that has a red target on it, and beckons.
//   the engine's own playing (acted-looks.js)
//     its other moves, acted out in the sheet's poses, but for Sleep Talk, that it does asleep; Cross Chop with a golden cross as it lands.
//
// Between its moves it fights up close in the sheet's poses too (basic-attacks.js).

/** The sheet's effects. */
const PB_INC_FX = pbFxAtlas('incineroar-smash');
const { visual: pbIncVisual } = pbFxDrawnWith(PB_INC_FX);

/** Battle units a pixel of them, so that they are as large beside it as on the sheet (its poses are cut down as much: SCALE, incineroar-smash.js). */
const pbIncSize = (f) => f.scale * 0.78;

/** Its fist, or the foot it strikes with: the sheet's poses mark it. */
const pbIncFist = (f) => f.pt('rh');
const pbIncRuns = (f, i) => pbZrHold(f, 'RingRun', Math.floor(i / 2) % 6);

/** Colours of the light round its hand, from its rim to its heart, and of what flies off it: from the first tick of a particle to its last. */
const PB_INC_NIGHT = ['#5a0a78', '#e03cf0', '#ffd8ff'], PB_INC_GOLD = ['#e07a08', '#ffc830', '#fffbd8']; // prettier-ignore
const PB_INC_NIGHT_STOPS = [[0, [255, 226, 255], 1], [0.35, [240, 80, 250], 1], [0.75, [130, 20, 160], 0.95], [1, [50, 4, 70], 0]]; // prettier-ignore

/** A crescent of light `long` long, its back bulging to the left of the way `way` points; `colours`: from its rim to its heart. */
function pbIncDrawCrescent(ctx, { x, y }, way, long, thick, colours, alpha = 1) {
  if (alpha <= 0 || long <= 0) return;
  const bow = long * 0.3; // (a curve goes half as far as the point that bends it)
  ctx.save();
  ctx.globalAlpha *= Math.min(1, alpha);
  ctx.translate(x, y);
  ctx.rotate(way);
  ctx.translate(0, bow / 2);
  colours.forEach((colour, n) => {
    const half = (long / 2) * (1 - 0.07 * n), wide = thick * (1 - 0.32 * n); // prettier-ignore
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(-half, 0);
    ctx.quadraticCurveTo(0, -bow - wide, half, 0);
    ctx.quadraticCurveTo(0, -bow + wide, -half, 0);
    ctx.fill();
  });
  ctx.restore();
}

/** Incineroar's looks of moves, by the moves' names. */
const PB_INC_LOOKS = {
  'Darkest Lariat': pbIncDarkestLariat,
  'Take Down': pbIncTakeDown,
  'Throat Chop': pbIncThroatChop,
  'Bulk Up': pbIncBulkUp,
  Taunt: pbIncTaunt,
};
PB_OWN_LOOKS['0727'] = PB_INC_LOOKS;
