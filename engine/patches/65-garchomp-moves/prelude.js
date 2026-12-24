// Engine patch 65-garchomp-moves: Garchomp's moves drawn with the effects and the poses of XxAlexsmashxX's Smash sheet: the atlas
// public/assets/fx/garchomp-smash.png (tools/sprites/garchomp-smash-fx.js) and the extra poses of patch 25-sheet-art
// (tools/sprites/garchomp-smash.js).
//
// None of its moves is new: each is a look of its own (PB_GC_LOOKS, patch 54) of a move it has, with the move's own name, power, range,
// cooldown and effects; for everybody else the move stays as it was. Those marked * are the engine's own playing, acted out in the
// sheet's poses and with its effects added; the others are played anew here.
//
//   a dragon's (dragon-looks.js)
//     Dragon Claw       its claws light up blue-green, it runs in and cuts twice, crosswise, and the light flies on past the target.
//     Dragon Rush       it winds itself up and dives at the target inside a great dragon of light, through ring after ring of air.
//     Outrage           it roars, red and violet with rage, and comes at the target 3 to 5 times, turning over with its fin or tearing it
//                       upwards; it is confused then.
//   the ground's (ground-looks.js)
//     Dig               it dives into the ground, swims through it with only its fin out, and bursts out under the target.
//     Stone Edge        it drags its claws up through the ground: glowing blue stones break out, row upon row, up to under the target.
//     Sand Tomb         it spins up a whirl of sand, which runs to the target and closes round it.
//     Sandstorm         it spins inside a whirl of sand that grows till it breaks out over the whole arena.
//   the engine's own playing (acted-looks.js)
//     Earthquake *, Stomping Tantrum *   rock breaks out of the ground on both sides of it.
//
// Mega Garchomp has the sheet's poses only in part, and its own sheets' anims stand in for the others (PB_MT_STAND_INS); of the acted
// moves it acts out those it has all the poses of.
//
// Between its moves it fights up close in the sheet's poses too (basic-attacks.js).

/** The sheet's effects. */
const PB_GC_FX = pbFxAtlas('garchomp-smash');
const { visual: pbGcVisual, burst: pbGcBurst } = pbFxDrawnWith(PB_GC_FX);

/** Battle units a pixel of them for fighter `f`: they are cut down as much as its poses were (tools/sprites/garchomp-smash.js). */
const pbGcSize = (f) => 0.72 * f.scale;

/** Colours of what it is lit by and throws up: from the first tick of a particle to its last. */
const PB_GC_STOPS = {
  claw: [[0, [240, 255, 250], 1], [0.35, [110, 255, 214], 1], [1, [18, 150, 140], 0]],
  dragon: [[0, [255, 255, 255], 1], [0.35, [130, 232, 255], 1], [1, [112, 84, 255], 0]],
  rage: [[0, [255, 226, 220], 1], [0.35, [240, 44, 70], 1], [1, [108, 54, 242], 0]],
  crystal: [[0, [255, 255, 255], 1], [0.4, [120, 206, 255], 1], [1, [24, 74, 190], 0]],
  sand: [[0, [244, 222, 170], 1], [0.5, [206, 168, 110], 0.9], [1, [146, 110, 70], 0]],
  earth: [[0, [132, 113, 64], 1], [0.6, [103, 84, 58], 1], [1, [60, 50, 44], 0.9]],
}; // prettier-ignore
/** Colours of a cut's trace (PB_STRIKE's kind). */
const PB_GC_CUT = {
  claw: pbStrikeStyles([8, 78, 84], [20, 156, 146], [64, 228, 194], [186, 255, 236], [255, 255, 255]),
  dragon: pbStrikeStyles([66, 44, 170], [58, 130, 236], [96, 212, 255], [206, 246, 255], [255, 255, 255]),
  rage: pbStrikeStyles([60, 26, 140], [108, 54, 242], [214, 34, 62], [255, 96, 104], [255, 236, 232]),
};

/** Mega Garchomp plays these in place of the poses the sheet does not draw it in, as Mewtwo's Mega forms do (patch 54; Bellow: patch 59). */
Object.assign(PB_MT_STAND_INS, {
  RushSpin: ['Charge'],
  RushDive: ['Attack'],
  RushEnd: ['Landing'],
  RageFlip: ['Rotate', 'Swing'],
  RageWing: ['Swing', 'Attack'],
  RockUpper: ['Swing', 'Attack'],
  SandSpin: ['Rotate', 'Swing'],
  Spent: ['LowCrouch'],
  FinGuard: ['Charge'],
  BackGlide: ['Hop'],
});
Object.assign(PB_MT_BLOWS, { RushDive: 0, RageWing: 1, RockUpper: 4 });

const pbGcRuns = (f, i) => (f.sp?.anims?.Sprint ? pbLsHold(f, 'Sprint', Math.floor(i / 2) % 6) : f.anim !== 'Walk' && f.play('Walk', { loop: true, speed: 3 }));

/** The trace of a cut over `at`, `size` large, by something that comes from above (`rises`: from below) as it strikes the way `way` points. */
function pbGcSlash(b, at, way, size, styles, rises = false) {
  const LIFE = 14, isLeft = Math.cos(way) < 0, turn = isLeft !== rises ? -1 : 1;
  pbGcVisual(b, {
    layer: 'top',
    owner: 'arena',
    life: LIFE,
    draw: (ctx, t, age) => {
      const u = Math.min(1, (age + 1) / 4), lead = (rises ? 1 : -1) * (2 - 2.9 * u);
      pbDrawBlade(ctx, at.x - (isLeft ? -1 : 1) * size * 0.4, at.y, { radius: size, lead: isLeft ? Math.PI - lead : lead, sweep: turn * 2.5 * u, thick: size * 0.34, worn: Math.max(0, (age - 4) / (LIFE - 4)) }, styles);
    },
  });
}

/** `count` clods of earth flung up out of the ground at (x, y), `power` strong. */
function pbGcClods(b, x, y, count, power = 1) {
  const rng = b.vrng;
  for (let n = 0; n < count; n++) {
    const a = rng.range(0, Math.PI * 2), v = rng.range(0.5, 2.2) * power;
    b.fx.add({ x: x + Math.cos(a) * 5, y: y + Math.sin(a) * 3, z: 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6, vz: rng.range(1.5, 3.8) * power, grav: 0.22, bounce: 0.3, life: rng.int(26, 46), size: rng.range(1.4, 2.8), stops: PB_GC_STOPS.earth, shape: 'px', add: false });
  }
}

/** Rock breaking out of the ground on both sides of (x, y), as the sheet has it round Garchomp when it stamps. */
function pbGcSpikes(b, x, y, k) {
  const TICKS = 4, STANDS = 10, life = 6 * TICKS + STANDS;
  pbGcVisual(b, {
    layer: 'depth',
    y: () => y + 1,
    owner: 'arena',
    life,
    draw: (ctx, t, age, { spikes: { rock } }) => pbFxPieceAt(ctx, rock[Math.min(5, Math.floor(age / TICKS))], { x, y: y + 2 }, k, { alpha: (life - age) / STANDS }),
  });
}

/** It lands in a crouch and stands up again, `ticks` long. */
function* pbGcLands(f, ticks) {
  for (let i = 0; i < ticks; i++) {
    pbLsHold(f, 'Landing', Math.floor((4 * i) / ticks));
    yield;
  }
  pbTfRest(f);
}

/** Garchomp's looks of moves, by the moves' names. */
const PB_GC_LOOKS = {
  'Dragon Claw': pbGcDragonClaw,
  'Dragon Rush': pbGcDragonRush,
  Outrage: pbGcOutrage,
  Dig: pbGcDig,
  'Stone Edge': pbGcStoneEdge,
  'Sand Tomb': pbGcSandTomb,
  Sandstorm: pbGcSandstorm,
};
PB_OWN_LOOKS['0445'] = PB_OWN_LOOKS['0445z'] = PB_GC_LOOKS;
