// Engine patch 62-blaziken-moves: Blaziken's moves drawn with the effects and the poses of XxAlexsmashxX's Smash sheet: the atlas
// public/assets/fx/blaziken-smash.png (tools/sprites/blaziken-smash-fx.js) and the extra poses of patch 25-sheet-art
// (tools/sprites/blaziken-smash.js).
//
// None of its moves is new: each is a look of its own (PB_BZ_LOOKS, patch 54) of a move it has, with the move's own name, power, range,
// cooldown and effects; for everybody else the move stays as it was. Those marked * are the engine's own playing, acted out in the
// sheet's poses and with its effects added; the others are played anew here.
//
//   up close (rush-looks.js)
//     Blaze Kick      it turns on its heel, a foot alight over its head, holds it up burning, and flies at the target foot first.
//     Sky Uppercut    low over the ground, then up off it with a fist of light, the target thrown up before it.
//     Flare Blitz     a leap, turning over in a ring of fire, and down at the target inside a comet; it is hurt itself.
//     Fire Punch      its fist held up, fire winding round it, and a straight that flings the fire out behind the target.
//     Flame Charge    it burns white-hot: all there is to see of it as it runs is its shape in fire. It is faster for it.
//     Heat Crash      it leaps, curls up into a ball of fire, and comes down on the target.
//     Brave Bird      Talonflame's (patch 55), in its own poses.
//   fire (fire-looks.js)
//     Blast Burn      it gathers all its fire and kicks it up out of the ground: blaze after blaze up to the target, the greatest under it.
//     Fire Spin       it sweeps a leg round; the fire runs over the ground as a whirl, rises into a storm and closes in bars.
//     Will-O-Wisp     pairs of ghost fires turning round each other over its fist, thrown one after another.
//   the engine's own playing (acted-looks.js)
//     Temper Flare *  a plume out of the ground with each stamp, a blaze under the target.
//     Protect *       fire drawn round it with its arms.
//     Focus Energy *, Bulk Up *   the ring of fire winds up round it.
//     Heat Wave *     fire off its feet as it kicks the waves on their way.
//
// Mega Blaziken has the sheet's poses only in part, and its own sheets' anims stand in for the others (PB_MT_STAND_INS); of the acted
// moves it acts out those it has all the poses of.
//
// Between its moves it fights up close in the sheet's poses too (basic-attacks.js).

/** The sheet's effects. */
const PB_BZ_FX = pbFxAtlas('blaziken-smash');
const { visual: pbBzVisual, burst: pbBzBurst } = pbFxDrawnWith(PB_BZ_FX);

/** Battle units a pixel of them for fighter `f`: they are cut down as much as its poses were (tools/sprites/blaziken-smash.js). */
const pbBzSize = (f) => 0.75 * f.scale;

/** The steam it gives off once it has burnt itself out. */
const PB_BZ_STEAM = [[0, [255, 250, 240], 0.5], [1, [150, 140, 140], 0]];

/** Mega Blaziken plays these in place of the poses the sheet does not draw it in, as Mewtwo's Mega forms do (patch 54). */
Object.assign(PB_MT_STAND_INS, {
  SkyUpper: ['Hop', 'Strike'],
  StraightPunch: ['Strike', 'Attack'],
  FistRaise: ['Charge', 'Shoot'],
  SplitKick: ['Kick', 'Attack'],
  LegSweep: ['Swing', 'Attack'],
  FireToss: ['Charge', 'Shoot'],
  Vault: ['Hop'],
});
Object.assign(PB_MT_BLOWS, { StraightPunch: 4, SplitKick: 3, FireToss: 4 });

const pbBzRuns = (f, i) => (f.sp?.anims?.Sprint ? pbLsHold(f, 'Sprint', Math.floor(i / 2) % 9) : f.anim !== 'Walk' && f.play('Walk', { loop: true, speed: 3 }));

/** Fire at the sheet's own size breaking out of the ground at (x, y): its great `blaze`, or its thinner `plume`. It burns, soft. */
function pbBzErupts(b, x, y, k, { from = 'blaze', flip = false, ticks = 4 } = {}) {
  pbBzVisual(b, {
    layer: 'depth',
    y: () => y,
    owner: 'arena',
    pbFlame: 'fire',
    life: (from === 'blaze' ? 5 : 4) * ticks,
    draw: (ctx, t, age, fx) => pbFxFireAt(ctx, pbFxFrame(fx[from].up, age, ticks), { x, y }, k, { flip }),
  });
}

/** Fire bursting out of the target as it is struck the way `way` points, `size` strong: the sheet's wheel of it, and a blaze thrown on past it. */
function pbBzStrikes(b, target, way, size = 1) {
  const k = Math.min(1, target.bodyH / 30) * size, at = pbLmBody(target);
  pbBzBurst(b, 'spiral.great', at, { k: k * 0.65, ticks: 4, grow: 0.25 });
  pbTfFireBurst(b, { x: at.x + Math.cos(way) * target.radius * 0.6, y: at.y + target.bodyH * 0.25 }, k * 0.6, way);
  pbTfPuffs(b, at, way, Math.round(7 * size), { speed: 2.6, spread: 12, size: [1.8, 3.2], life: [12, 22] });
  b.decals.scorch(target.x, target.y, 8 * size);
  b.sfx('hit_heavy', 0.6, target.x, 1.1);
  b.sfx('flame_start', 0.5, target.x, 1.1);
}

/** The sheet's fire that goes with one of its poses, lying round Blaziken as it was drawn (or held at its marker `at`): the first piece
 *  while the pose is in its frame `first`, and so on. */
function pbBzFireOf(b, f, name, pose, first, { at, life = 44 } = {}) {
  const [effect, part] = name.split('.');
  pbBzVisual(b, {
    layer: 'top',
    life,
    draw: (ctx, t, age, fx) => {
      const piece = f.anim === pose && !f.hidden && fx[effect][part][f.frameIndex() - first];
      if (piece) pbFxPieceAt(ctx, piece, at ? f.pt(at) : { x: f.x, y: f.y - f.z }, pbBzSize(f), { flip: Math.cos(f.ang) < 0 });
    },
  });
}

/** It lands in a crouch and stands up again, `ticks` long. */
function* pbBzLands(f, ticks) {
  for (let i = 0; i < ticks; i++) {
    pbLsHold(f, 'Landing', Math.floor((4 * i) / ticks));
    yield;
  }
  pbTfRest(f);
}

/** Blaziken's looks of moves, by the moves' names. */
const PB_BZ_LOOKS = {
  'Blaze Kick': pbBzBlazeKick,
  'Sky Uppercut': pbBzSkyUppercut,
  'Flare Blitz': pbBzFlareBlitz,
  'Fire Punch': pbBzFirePunch,
  'Flame Charge': pbBzFlameCharge,
  'Heat Crash': pbBzHeatCrash,
  'Brave Bird': pbTfBraveBird,
  'Blast Burn': pbBzBlastBurn,
  'Fire Spin': pbBzFireSpin,
  'Will-O-Wisp': pbBzWillOWisp,
};
PB_OWN_LOOKS['0257'] = PB_OWN_LOOKS['0257m'] = PB_BZ_LOOKS;
