// Engine patch 127-floragato-moves: Floragato's flower and the leaves of its line, with the effects of Fizzno1998's "Floragato Spritesheet
// for MUGEN": the atlas public/assets/fx/floragato-smash.png (tools/sprites/floragato-smash-fx.js). They keep their own bodies and poses:
// drawn as small as those, the sheet's stand stiffer.
//
//   Leafage (leaf-looks.js), the engine's move of the Adventure's Rowlet (one leaf, flung), as in the anime:
//     Sprigatito, Floragato, Meowscarada   a stream of leaves in a bright light, wider the further it goes (Liko's Sprigatito).
//     Rowlet, Dartrix, Decidueye           it whirls, large leaves of light round it, that dart at the target from both sides (Ash's Rowlet).
//   Magical Leaf (leaf-looks.js)
//     Sprigatito, Floragato                leaves of light whirl round it, rise in a ribbon and come down on the target (Liko's Floragato).
//   Seed Bomb (flower-looks.js)
//     Floragato                            the engine's playing, but it throws its flower on its vine, and that bursts into rings of pink.
//
// Looks of their own (patch 54), with the move's own power, range, cooldown and effects; for everybody else the moves stay as they were.
// Between its moves Floragato strikes with its flower, the vine going out and back like a yo-yo's (basic attacks, patch 24).

/** The sheet's effects. */
const PB_FL_FX = pbFxAtlas('floragato-smash');
const { visual: pbFlVisual, burst: pbFlBurst } = pbFxDrawnWith(PB_FL_FX);
/** Battle units a pixel of them: larger beside it than on the sheet, where its flower is a fifth of its height, and no smaller than can be
 *  made out (beside Rowlet and Sprigatito). */
const pbFlSize = (f) => Math.max(0.5, f.scale * 0.55);

/** Colours of what they gather and throw up: from the first tick of a particle to its last. */
const PB_FL_STOPS = {
  leaf: [[0, [236, 255, 214], 1], [0.35, [140, 232, 70], 1], [1, [16, 96, 34], 0]],
  mint: [[0, [255, 255, 255], 1], [0.4, [170, 255, 200], 1], [1, [40, 170, 110], 0]],
  petal: [[0, [255, 226, 236], 1], [0.4, [255, 100, 136], 1], [1, [135, 0, 28], 0]],
}; // prettier-ignore

/**
 * How each acts out its leaves, by its number: `whirls(f, i)` and `casts(f, i)`, its pose at tick i of gathering them and of letting them go,
 * and `from(f, way)`, where they leave it. Their own sheets have no pose of a paw held out but Meowscarada's.
 */
const PB_FL_TURNS = (f, i) => pbLsHold(f, 'Rotate', Math.floor(i / 2) % 9);
const PB_FL_SHOOTS = { whirls: PB_FL_TURNS, casts: (f, i) => pbLsHold(f, 'Shoot', Math.min(3, 1 + Math.floor(i / 2))), from: (f) => pbLmBody(f) }; // prettier-ignore
const PB_FL_ACTS = {
  '0906': { whirls: PB_FL_TURNS, casts: (f, i) => pbLsHold(f, 'Shoot', 5 + (Math.floor(i / 3) % 6)), from: pbLmMouth },
  '0907': { whirls: PB_FL_TURNS, casts: (f, i) => pbLsHold(f, 'Charge', Math.floor(i / 3) % 2), from: (f) => f.pt('rh') },
  '0908': { whirls: (f, i) => pbZrHold(f, 'Twirling', Math.floor(i / 4) % 2), casts: (f, i) => pbZrHold(f, 'PalmOut', i < 4 ? 1 : 2), from: (f) => f.pt('head') },
  '0722': PB_FL_SHOOTS,
  '0723': PB_FL_SHOOTS,
  '0724': PB_FL_SHOOTS,
}; // prettier-ignore
const pbFlActsOf = (f) => PB_FL_ACTS[f.spec.dex.slice(0, 4)];

/** One of the sheet's leaves, `long` long, that lies the way `way` points. */
const pbFlDrawLeaf = (ctx, { leaf }, at, way, long, isLit) => pbFxPieceAt(ctx, (isLit ? leaf.lit : leaf.shade)[0], at, long / 12, { angle: way + 0.5 }); // prettier-ignore

/**
 * Leaves whirling round fighter `f`, the far ones behind it.
 * @param {{power: number}} whirl  0..1, how many of them show
 * @param {(ctx, at: {x, y}, way: number, leaf: {at, off, size, turns}, fx) => void} drawLeaf
 * @returns {object[]} the two visuals
 */
function pbFlWhirls(b, f, whirl, leaves, drawLeaf) {
  const size = pbFlSize(f);
  const half = (isBehind) =>
    pbFlVisual(b, {
      layer: 'depth',
      y: () => f.y + (isBehind ? -1 : 1),
      draw: (ctx, t, age, fx) => {
        if (whirl.power < 0.02 || f.hidden) return;
        ctx.save();
        ctx.globalAlpha *= whirl.power;
        for (const leaf of leaves) {
          const a = leaf.at * Math.PI * 2 + t * 0.2 * leaf.turns, r = Math.max(f.radius * 1.5, 26 * size) * (1 + 0.35 * leaf.off); // prettier-ignore
          if (Math.sin(a) < 0 !== isBehind) continue;
          const high = f.bodyH * (0.1 + 0.9 * ((leaf.at * 7) % 1));
          drawLeaf(ctx, { x: f.x + Math.cos(a) * r, y: f.y - f.z - high + Math.sin(a) * r * 0.35 }, a + Math.PI / 2, leaf, fx);
        }
        ctx.restore();
      },
    });
  return [half(true), half(false)];
}

/** `count` leaves of a whirl or a stream: each its place in it (at: 0..1, off: -1..1 to the side), its size and how fast it goes. */
const pbFlLeaves = (b, count) => Array.from({ length: count }, (_, n) => ({ n, at: b.vrng.range(0, 1), off: b.vrng.range(-1, 1), size: b.vrng.range(0.7, 1.3), turns: b.vrng.range(0.75, 1.25) })); // prettier-ignore

/** The looks of the line, by the moves' names. */
PB_OWN_LOOKS['0906'] = { Leafage: pbFlLeafage, 'Magical Leaf': pbFlMagicalLeaf };
PB_OWN_LOOKS['0907'] = { ...PB_OWN_LOOKS['0906'], 'Seed Bomb': pbFlSeedBomb };
PB_MC_LOOKS.Leafage = pbFlLeafage;
PB_OWN_LOOKS['0722'] = PB_OWN_LOOKS['0723'] = { Leafage: pbFlRowletsLeafage };
PB_DC_LOOKS.Leafage = pbFlRowletsLeafage;
