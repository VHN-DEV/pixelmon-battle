// Engine patch 58-decidueye-moves: Decidueye's moves drawn with the effects and the poses of XxAlexsmashxX's Smash sheet: the atlas
// public/assets/fx/decidueye-smash.png (tools/sprites/decidueye-smash-fx.js) and the extra poses of patch 25-sheet-art
// (tools/sprites/decidueye-smash.js).
//
// Each but one is a look of its own (PB_DC_LOOKS, patch 54) of a move it has, with the move's own name, power, range, cooldown and
// effects; for everybody else the move stays as it was. Hisuian Decidueye (0724h) is drawn otherwise and has none of them.
//
//   of the night (ghost-looks.js)
//     Spirit Shackle  it plucks a quill, its wing the bow; the arrow, in ghostly fire, nails the target's shadow to the ground.
//     Shadow Sneak    it sinks into its shadow, that runs across to the target; its shape rises there behind it, and strikes.
//     Phantom Force   a hole into the dark swallows it; it breaks out of another one beside the target, ghostly fire bowing before it.
//   of leaves and wood (grass-looks.js)
//     Leaf Blade      its wing alight, it cuts round, then over its head.
//     Leaf Storm      leaves of light whirl up round it; a beat of its wings sends the whirl across, and it breaks up on the target.
//     Frenzy Plant    it calls, wings raised; roots break out of the ground round the target, one after another, and a giant one under it.
//     Grassy Glide    it shoots off low over the ground, leaf green light bowing before it.
//   as Talonflame has them (patch 55), in its own poses
//     Brave Bird, Steel Wing, Dual Wingbeat
//   new (new-moves.js): the engine has Water Pledge only
//     Grass Pledge    it strikes the ground with its wings; pillars of light break out of it, over to the target, the greatest under it.
//
// Its other moves (PB_DC_ACTS, acted-looks.js) are the engine's own playing, acted out in the sheet's poses; to some the sheet's effects
// are added: the ring and the pillar of light of Grassy Terrain, Synthesis's column, Hurricane's whirlwind, Night Shade's rings...
//
// Between its moves it fights up close in the sheet's poses too (basic-attacks.js).

/** The sheet's effects: cut down as its poses are, so that `scale` of its own draws them as large against it as the sheet does. */
const PB_DC_FX = pbFxAtlas('decidueye-smash');
const { visual: pbDcVisual, burst: pbDcBurst } = pbFxDrawnWith(PB_DC_FX);
/** The size of a pixel of the pieces that are not cut down (those drawn larger than on the sheet: pinned, dark, whirl,
 *  meadow, roots, gale). */
const PB_DC_FINE = 0.52;

/** Particle colours. */
const PB_DC_STOPS = {
  leaf: [[0, [250, 255, 224], 1], [0.35, [190, 255, 110], 1], [0.75, [74, 190, 56], 0.9], [1, [22, 96, 34], 0]],
  ghost: [[0, [255, 244, 255], 1], [0.35, [214, 140, 252], 1], [0.7, [116, 48, 196], 0.95], [1, [40, 12, 84], 0]],
  wood: [[0, [168, 116, 62], 1], [1, [74, 44, 22], 1]],
}; // prettier-ignore
const PB_DC_LEAF = [176, 255, 110], PB_DC_GHOST = [186, 110, 250], PB_DC_NIGHT = [16, 8, 30]; // prettier-ignore
/** Its wing alight as a blade (patch 43's styles: the edge first). */
const PB_DC_BLADE = pbStrikeStyles([24, 92, 26], [84, 188, 44], [160, 244, 84], [220, 255, 164], [255, 255, 244]);

const pbDcHasPoses = (f) => !!f.sp?.anims?.BowAim;

/** An even way of passing: slow, fast, slow. */
const pbDcEase = (u) => u * u * (3 - 2 * u);

/**
 * Leaves of light flung out from `at`, on all sides or the way `way` points: they slow down, turning over, and sink.
 * @param {{way?: number, far?: number, life?: number}} [how]
 */
function pbDcLeaves(b, at, count, k, { way = null, far = 44, life = 30 } = {}) {
  const seed = b.tick * 7;
  pbDcVisual(b, {
    layer: 'top',
    owner: 'arena',
    life,
    draw: (ctx, t, age, { leaf }) => {
      const u = age / life;
      for (let n = seed; n < seed + count; n++) {
        const a = way === null ? pbLmNoise(n) * Math.PI * 2 : way + (pbLmNoise(n) - 0.5) * 1.6, r = far * k * (0.35 + 0.65 * pbLmNoise(n + 0.3)) * pbLmEaseOut(u);
        const spot = { x: at.x + Math.cos(a) * r, y: at.y + Math.sin(a) * r * 0.7 + 16 * k * u * u };
        pbFxPieceAt(ctx, leaf.light[n % 4], spot, k * 0.75, { angle: a + (pbLmNoise(n + 0.6) - 0.5) * 0.5 * age, alpha: 3 * (1 - u) });
      }
    },
  });
}

/** Decidueye's looks of moves, by the moves' names. */
const PB_DC_LOOKS = {
  'Spirit Shackle': pbDcSpiritShackle,
  'Shadow Sneak': pbDcShadowSneak,
  'Phantom Force': pbDcPhantomForce,
  'Leaf Blade': pbDcLeafBlade,
  'Leaf Storm': pbDcLeafStorm,
  'Frenzy Plant': pbDcFrenzyPlant,
  'Grassy Glide': pbDcGrassyGlide,
  'Brave Bird': pbTfBraveBird,
  'Steel Wing': pbTfSteelWing,
  'Dual Wingbeat': pbTfDualWingbeat,
};
PB_OWN_LOOKS['0724'] = PB_DC_LOOKS;
