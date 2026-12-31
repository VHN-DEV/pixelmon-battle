// Engine patch 114-eevee-moves: Eevee's moves drawn with the effects and the poses of XxAlexsmashxX's Smash sheet: the atlas
// public/assets/fx/eevee-smash.png (tools/sprites/eevee-smash-fx.js) and the extra poses of patch 25-sheet-art
// (tools/sprites/eevee-smash.js).
//
// Each is a look of its own (PB_EV_LOOKS, patch 54) of a move it has, with the move's own name, power, range, cooldown and effects; for
// everybody else the move stays as it was.
//
//   its tail (tail-looks.js)
//     Swift           it whirls round, and golden stars fly off its tail and find the target, wherever it is.
//     Refresh         its tail shines, light runs over it, and what ails it flakes off.
//   its body and its mouth (body-looks.js)
//     Take Down       it runs within a comet of golden light, rams the target, and is hurt itself.
//     Dig             the engine's own playing; rocks burst out of the ground with it as it comes up under the target.
//     Hyper Beam      a rose ball of light grows before its mouth, and a beam as thick as itself breaks out of it.
//     Reflect         it rears up, and a pane of rose glass stands before it, then guards its side.
//   the moves the engine lacked, both from the anime (last-moves.js)
//     Extreme Evoboost  its eight evolutions stand round it, each in its own light, and lend it their power.
//     Last Resort     a golden star grows, many times as large as it is, and it strikes that at the target with its tail.
//   three more it lacked, from the anime (helping-moves.js)
//     Baby-Doll Eyes  it sits up and looks at the target with big shining eyes; that gets hearts in its own, and its Attack falls.
//     Helping Hand    it claps its paws twice, and golden light goes over to its partner, whose next move is half as strong again.
//     Copycat         light in the colour of the move's type closes round it, and it uses the target's last move.
//   the engine's own playing, acted out in the sheet's poses (acted-looks.js)
//     its other moves.
//
// Between its moves it fights up close in the sheet's poses too (basic-attacks.js).

/** The sheet's effects. */
const PB_EV_FX = pbFxAtlas('eevee-smash');
const { visual: pbEvVisual, burst: pbEvBurst } = pbFxDrawnWith(PB_EV_FX);

/** Battle units a pixel of them, so that they are as large beside it as on the sheet (its poses are cut down as much: SCALE, eevee-smash.js). */
const pbEvSize = (f) => f.scale * 0.62;
/** ... of what leaves it: no smaller than from a Pokémon of the usual size (patch 39), as it is a foot tall. */
const pbEvShotSize = (f) => Math.max(0.62, pbEffectScale(f.spec, {}) * 0.62);
/** The end of its tail, up behind it. */
const pbEvTail = (f) => ({ x: f.x - (Math.cos(f.ang) < 0 ? -1 : 1) * f.bodyH * 0.55, y: f.y - f.z - f.bodyH * 0.75 });

/** Colours of its light: from the first tick of a particle to its last. */
const PB_EV_STOPS = {
  gold: [[0, [255, 255, 236], 1], [0.4, [255, 236, 96], 1], [1, [240, 176, 32], 0]],
  rose: [[0, [255, 255, 255], 1], [0.4, [255, 190, 224], 1], [1, [255, 92, 160], 0]],
  clear: [[0, [255, 255, 255], 1], [0.4, [190, 255, 240], 1], [1, [90, 210, 220], 0]],
}; // prettier-ignore
const PB_EV_GOLD = [255, 226, 90];
const PB_EV_ROSE = [255, 110, 170];

/** Eevee's looks of moves, by the moves' names. */
const PB_EV_LOOKS = {
  Swift: pbEvSwift,
  Refresh: pbEvRefresh,
  'Take Down': pbEvTakeDown,
  'Hyper Beam': pbEvHyperBeam,
  Reflect: pbEvReflect,
};
pbEvSwift.drawnFlat = true; // (the 2.5D view's own stars were still round it when these had struck)
PB_OWN_LOOKS['0133'] = PB_EV_LOOKS;
