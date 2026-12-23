// Engine patch 55-talonflame-moves: Talonflame's moves drawn with the effects and the poses of XxAlexsmashxX's Smash sheet: the atlas
// public/assets/fx/talonflame-smash.png (tools/sprites/talonflame-smash-fx.js) and the extra poses of patch 25-sheet-art
// (tools/sprites/talonflame-smash.js).
//
// None of its moves is new: each is a look of its own (PB_TF_LOOKS, patch 54) of a move it has, with the move's own name, power, range,
// cooldown and effects; for everybody else the move stays as it was. Those marked * are the engine's own playing, acted out in the
// sheet's poses and with its effects added (pbTfActed); the others are played anew here.
//
//   flying into the target (rush-looks.js)
//     Brave Bird      it climbs, folds its wings and dives in a cloak of blue fire, a bow of air before it that breaks on the target.
//     Flame Charge    balls of fire whirl in and wrap it; the ground it flies over catches fire, and a blaze breaks out of the target.
//     Flare Blitz     it catches fire, and rolls like a drill inside a bird of flame that blows up on the target.
//     Steel Wing      a wing whitens and gleams; it cuts past level, or chops down from above, and flies on.
//     Temper Flare    it alights and scrapes the ground in anger, fire shooting up behind it; it rushes in, and a pillar of fire breaks
//                     out of the ground under the target.
//   fire (fire-looks.js)
//     Flamethrower *  the stream leaves its open beak as a thick breath.
//     Heat Wave *     its wings rise, and each beat of them sends a wave of fire out over the ground.
//     Fire Spin       it spins in a whirl of fire, that runs across to the target and closes round it.
//     Overheat        a small sun grows before its beak; thrown, it swells into a dome of fire, and that blows up.
//   wing and wind (wind-looks.js)
//     Razor Wind      it spins in a whirlwind, and three strokes of its wings throw blades of air.
//     Air Cutter      its wings swing back and cut across each other: one great whirl of blades.
//     Acrobatics *    it rolls through rings of wind, and dives.
//     Dual Wingbeat * a wing beaten down across the target on each pass.
//   no blow (status-looks.js)
//     Tailwind *      three great beats of its wings, a ring of wind opening at each.
//     Defog *         the same, and the last clears the air over the ground.
//     Taunt           it flits about before the target, then cries out at it.
//     Swords Dance *  it spins among the swords, and throws its wings up.
//     Bulk Up *       it swells its breast, its wings wrapped round it and thrown open.
//
// Between its moves it fights up close in the sheet's poses too (basic-attacks.js).

/** The sheet's effects. */
const PB_TF_FX = pbFxAtlas('talonflame-smash');
const { visual: pbTfVisual, burst: pbTfBurst } = pbFxDrawnWith(PB_TF_FX);

/** Particle colours. */
const PB_TF_STOPS = {
  blue: [[0, [240, 252, 255], 1], [0.35, [130, 220, 250], 1], [0.75, [34, 132, 236], 0.9], [1, [16, 50, 150], 0]], // Brave Bird's fire
  wind: [[0, [255, 255, 255], 0.9], [0.5, [190, 226, 240], 0.8], [1, [140, 196, 222], 0]],
};

/** A ball of fire of radius `r` round `at`: what burns, for the living flames (patch 34). */
function pbTfDrawFuel(ctx, at, r) {
  ['rgb(240,90,20)', 'rgb(255,214,96)'].forEach((colour, i) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.ellipse(at.x, at.y, r * (1 - 0.4 * i), r * (0.9 - 0.4 * i), 0, 0, Math.PI * 2);
    ctx.fill();
  });
}

/** Holds it in a pose, [name, frame]: one for when it flies, its legs hanging, one for when it stands. */
const pbTfHold = (f, flying, standing) => pbLsHold(f, ...(f.airborne ? flying : standing));

/** The middle of its body on screen, in the pose it is in and however it is tilted. */
function pbTfMiddle(f) {
  const { x, y } = f.pt('center'), feet = f.y - f.z, dx = x - f.x, dy = y - feet, cos = Math.cos(f.tilt), sin = Math.sin(f.tilt);
  return { x: f.x + dx * cos - dy * sin, y: feet + dx * sin + dy * cos };
}

/** Tilts it, in a pose drawn from the side, to fly the way `way` points on screen (from the front and from behind it is drawn so already). */
function pbTfLean(f, way) {
  f.tilt = [1, 2, 6, 7].includes(f.dir) ? pbFxToward(way).angle : 0;
}

/** It is done: it flies, or stands, as before the move. */
function pbTfRest(f) {
  f.freezeFrame = null;
  f.tilt = 0;
  f.play(f.airborne ? 'Hover' : 'Idle', { loop: true });
}

/**
 * The engine's own playing of a move, acted out in the sheet's poses.
 * @param {() => Generator} plain
 * @param {(now: {i: number, pose: string, since: number, plays: number}) => void} act  after each of its ticks (`i` from 0) puts Talonflame
 *   in a pose in place of the one that playing has it in: `pose`, its `plays`-th, put on `since` ticks ago
 * @param {boolean} [actsIdle]  also when that playing has it stand in Idle; otherwise it rests then
 */
function* pbTfActed(user, plain, act, actsIdle = false) {
  const run = plain(), now = { i: -1, pose: user.anim, since: 0, plays: 0 };
  let options = user.animOpts;
  try {
    while (!run.next().done) {
      now.i++;
      now.since++;
      if (user.animOpts !== options) Object.assign(now, { pose: user.anim, since: 0, plays: now.plays + 1 }); // (every play of a pose comes with options of its own)
      user.sx = user.sy = 1;
      if (actsIdle || now.pose !== 'Idle') act(now);
      else if (!now.since) pbTfRest(user);
      options = user.animOpts;
      yield;
    }
    pbTfRest(user);
  } finally {
    run.return(); // (broken off: the move cleans up after itself)
    user.freezeFrame = null;
  }
}

/** A part of the damage it dealt comes back at it: a third, or one in `parts`. */
function pbTfRecoil(b, user, dealt, parts = 3) {
  if (dealt <= 0 || user.fainted) return;
  pbLmSay(b, user, 'HURT BY RECOIL!', '#ffb0b0');
  b.chip(user, Math.max(1, Math.round(dealt / parts)));
}

/** The sheet's cloak of fire round it as it flies the way `way` points, its colour orange or, `isBlue`, blue; `draw`: what draws its pieces. */
function pbTfDrawCloak(ctx, { cloak }, f, way, t, { isBlue = false, size = 1, alpha = 1, draw = pbFxPieceAt } = {}) {
  const at = pbTfMiddle(f), how = { ...pbFxToward(way), alpha };
  const parts = isBlue ? [cloak.blueTail, cloak.blueMiddle, cloak.blueNose] : [cloak.tail, cloak.middle, cloak.nose];
  for (const part of parts) draw(ctx, pbFxFrame(part, t, 3), at, f.scale * size, how);
}

/** Puffs of fire left at `at`: they burn on (patch 34) as they drift the way `way` points; layer 'ground': behind everybody; `fire`, `stops`:
 *  which of patch 34's fires, and its colours. */
function pbTfPuffs(b, at, way, count, { speed = 1.2, spread = 5, size = [2.6, 4.4], life = [12, 20], rise = 0.3, layer = 'top', fire = 'fire', stops = PB_FIRE_EMBERS } = {}) {
  const rng = b.vrng;
  for (let n = 0; n < count; n++)
    b.fx.add({
      pbFlame: fire,
      x: at.x + rng.range(-spread, spread),
      y: at.y + rng.range(-spread, spread) * 0.7,
      vx: Math.cos(way) * speed + rng.range(-0.3, 0.3),
      vy: Math.sin(way) * speed - rise,
      life: rng.int(...life),
      size: rng.range(...size),
      size1: 0.6,
      stops,
      shape: 'px',
      layer,
      add: false,
    });
}

/** The blaze a blow sends out from `at` the way `way` points: the sheet's, burning. */
function pbTfFireBurst(b, at, k, way) {
  const TICKS = 3;
  pbTfVisual(b, {
    layer: 'top',
    owner: 'arena',
    pbFlame: 'fire',
    life: 9 * TICKS,
    draw: (ctx, t, age, { burst }) => pbFxFireAt(ctx, pbFxFrame(burst.fire, age, TICKS), at, k, pbFxToward(way, true)),
  });
}

/** Flames of the sheet's shape, `size` times it, burning on the ground at (x, y) for `life` ticks. */
function pbTfGroundFire(b, x, y, size, life = 26) {
  pbTfVisual(b, {
    layer: 'depth',
    y: () => y,
    owner: 'arena',
    pbFlame: 'fire',
    life,
    draw: (ctx, t, age, { flame }) => pbFxFireAt(ctx, pbFxFrame(flame.ground, t + x, 4), { x, y }, size, { alpha: (3 * (life - age)) / life }),
  });
}

/** The sheet's wave of fire running out over the ground from under it. */
function pbTfGroundWave(b, f, part, size) {
  const TICKS = 4, { x, y } = f;
  pbTfVisual(b, {
    layer: 'depth',
    y: () => y + 1,
    owner: 'arena',
    pbFlame: 'fire',
    life: 4 * TICKS,
    draw: (ctx, t, age, { wave }) => pbFxFireAt(ctx, pbFxFrame(wave[part], age, TICKS), { x, y }, size),
  });
}

/** Talonflame's looks of moves, by the moves' names. */
const PB_TF_LOOKS = {
  'Brave Bird': pbTfBraveBird,
  'Flame Charge': pbTfFlameCharge,
  'Flare Blitz': pbTfFlareBlitz,
  'Steel Wing': pbTfSteelWing,
  'Temper Flare': pbTfTemperFlare,
  'Razor Wind': pbTfRazorWind,
  'Air Cutter': pbTfAirCutter,
  Flamethrower: pbTfFlamethrower,
  'Heat Wave': pbTfHeatWave,
  'Fire Spin': pbTfFireSpin,
  Overheat: pbTfOverheat,
  Acrobatics: pbTfAcrobatics,
  'Dual Wingbeat': pbTfDualWingbeat,
  Tailwind: pbTfTailwind,
  Defog: pbTfDefog,
  Taunt: pbTfTaunt,
  'Swords Dance': pbTfSwordsDance,
  'Bulk Up': pbTfBulkUp,
};
PB_OWN_LOOKS['0663'] = PB_TF_LOOKS;
