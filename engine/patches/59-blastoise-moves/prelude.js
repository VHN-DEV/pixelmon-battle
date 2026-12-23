// Engine patch 59-blastoise-moves: Blastoise's moves drawn with the effects and the poses of XxAlexsmashxX's Smash sheet: the atlas
// public/assets/fx/blastoise-smash.png (tools/sprites/blastoise-smash-fx.js) and the extra poses of patch 25-sheet-art
// (tools/sprites/blastoise-smash.js). Its water is the anime's clear blue with white in it, not the sheet's purple.
//
// None of its moves is new: each is a look of its own (PB_BL_LOOKS, patch 54) of a move it has, with the move's own name, power, range,
// cooldown and effects; for everybody else the move stays as it was. Those marked * are the engine's own playing, acted out in the
// sheet's poses and with its effects added; the others are played anew here.
//
//   from its cannons and its mouth (cannon-looks.js)
//     Hydro Pump      water gathers in its cannons; a jet from each, a thread of it winding round, and both meet on the target.
//     Hydro Cannon    it digs in; an orb of packed water in each cannon, and out of them the sheet's great spirals.
//     Water Gun       two thin jets.
//     Water Pulse     a ball of water from each cannon, that run together and burst on the target.
//     Ice Beam        a star of frost before its mouth, crackling rays, and crystals growing round the target.
//     Water Spout     its cannons turned up: two columns, and balls of water come down out of the sky.
//     Whirlpool       what they shoot up winds itself into a funnel over it, that comes down on the target and holds it.
//     Water Pledge    a fist on the ground, geysers running over to the target, and the greatest under it.
//     Bubble Beam *   the last bubbles close round the target, and burst.
//   with all its weight (rush-looks.js)
//     Skull Bash      its head drawn in; its cannons fire backwards and shoot it off, skull first.
//     Aqua Jet        low over the ground inside a cone of water.
//     Wave Crash      the same, heavier, and it is hurt itself.
//     Flip Turn       it runs in, kicks as it turns over backwards, and its cannons carry it back.
//     Aqua Tail       it whirls round, bands of water winding round its tail.
//     Rapid Spin *    drawn into its shell, water flung off it all round.
//     Earthquake *    a leap, and the ground bursts up on both sides where it comes down.
//
// Its other moves (PB_BL_ACTS, acted-looks.js) are the engine's own playing, acted out in the sheet's poses. Mega Blastoise fires from its
// three cannons in the sheet's poses and does the rest in the engine's (PB_MT_STAND_INS); Gigantamax Blastoise keeps the engine's looks.
//
// Between its moves it fights up close in the sheet's poses too (basic-attacks.js).

/** The sheet's effects. */
const PB_BL_FX = pbFxAtlas('blastoise-smash');
const { visual: pbBlVisual, burst: pbBlBurst } = pbFxDrawnWith(PB_BL_FX);

/** Its water: as a jet (pbWaterStream's colours, patch 35: the edge first), its light, its drops; and its frost. */
const PB_BL_WATER = ['#185cbe', '#2c8ce8', '#68c4fa', '#beecff', '#ffffff'];
const PB_BL_LIGHT = [120, 205, 255];
const PB_BL_STOPS = {
  water: [[0, [255, 255, 255], 1], [0.35, [168, 228, 255], 1], [0.75, [72, 164, 244], 0.95], [1, [30, 100, 200], 0]],
  frost: [[0, [255, 255, 255], 1], [0.5, [190, 240, 255], 1], [1, [96, 190, 240], 0]],
}; // prettier-ignore

/** Mega Blastoise has the sheet's poses only for its cannons, and plays these in place of the others, as Mewtwo's Mega forms do (patch 54). */
Object.assign(PB_MT_STAND_INS, {
  MouthFire: ['Charge', 'Shoot'],
  SkyCall: ['Charge', 'Shoot'],
  Bellow: ['Charge', 'Shoot'],
  SlamDown: ['Charge', 'Attack'],
  SkullRam: ['Attack'],
  SprayRun: ['Walk'],
  JetFlip: ['Hop', 'Attack'],
  BackSweep: ['Swing', 'Attack'],
  ShellSpin: ['Ricochet'],
  BigLeap: ['Hop', 'Attack'],
});
Object.assign(PB_MT_BLOWS, { MouthFire: 2, SkyCall: 2, SlamDown: 4, SkullRam: 2, JetFlip: 2, BackSweep: 3 });
const pbBlHasPoses = (f) => !!f.sp?.anims?.ShellSpin;

/** The mouths of its cannons in the pose it is in: the two on its shell; Mega Blastoise's great one before the two on its arms. */
function pbBlMuzzles(f) {
  const { offs, rows } = f.anim_(f.anim), marks = offs?.[f.dir < rows ? f.dir : 0]?.[f.frameIndex()] || {};
  const points = ['cannon', 'lh', 'rh'].filter((name) => marks[name]).map((name) => f.pt(name));
  return points.length ? points : [f.pt('head')];
}

/** The point in the middle of some. */
const pbBlAmong = (points) => ({ x: points.reduce((sum, { x }) => sum + x, 0) / points.length, y: points.reduce((sum, { y }) => sum + y, 0) / points.length });

/** A jet of water from `from` to `to`, `half` wide each way at its mouth and wider on the way; `winds`: a thread of it winding round. */
function pbBlDrawJet(ctx, from, to, half, t, winds) {
  const long = pbLmDistance(from, to);
  if (long < 4) return;
  const way = pbLmAngle(from, to), at = (u, off) => ({ x: pbLmLerp(from.x, to.x, u) - Math.sin(way) * off, y: pbLmLerp(from.y, to.y, u) + Math.cos(way) * off });
  const wide = (u) => half * (0.7 + 0.5 * Math.min(1, (u * long) / (half * 14)));
  /** The thread's turns on the near side of the jet, or on its far side. */
  const thread = (isNear) => {
    const TURN = half * 7, steps = Math.ceil(long / 3);
    ctx.save();
    ctx.lineCap = 'round';
    for (const [colour, width] of [[PB_BL_WATER[2], half * 0.55], [PB_BL_WATER[4], half * 0.26]]) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = width;
      ctx.beginPath();
      for (let i = 0, isOn = false; i <= steps; i++) {
        const u = i / steps, turn = (u * long - t * 5.5) / TURN * Math.PI * 2, { x, y } = at(u, Math.sin(turn) * wide(u) * 1.6);
        const shows = Math.cos(turn) > 0 === isNear;
        if (shows) ctx[isOn ? 'lineTo' : 'moveTo'](x, y);
        isOn = shows;
      }
      ctx.stroke();
    }
    ctx.restore();
  };
  if (winds) thread(false);
  pbWaterStream(ctx, [from, at(0.5, 0), to], wide, PB_BL_WATER, 1, t);
  if (winds) thread(true);
}

/** Drops of water flung from `at`, all round or the way `way` points. */
function pbBlDrops(b, at, count, { way = null, speed = [1.2, 3.4], spread = 0.8, rise = 0.8, size = [1.2, 2.4], stops = PB_BL_STOPS.water } = {}) {
  const rng = b.vrng;
  for (let n = 0; n < count; n++) {
    const a = way === null ? rng.range(0, Math.PI * 2) : way + rng.range(-spread, spread), s = rng.range(...speed);
    b.fx.add({
      x: at.x,
      y: at.y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s * 0.7 - rise,
      grav: 0.16,
      drag: 0.03,
      life: rng.int(14, 28),
      size: rng.range(...size),
      size1: 0.5,
      stops,
      shape: 'px',
      add: false,
    });
  }
}

/**
 * Water breaking on the target it has struck: the sheet's ring of foam, drops and a puddle, `size` strong. A stronger one has more rings and
 * splashes, not larger ones: blown up, their pixels would be coarser than the Pokémon's.
 */
function pbBlStrikes(b, target, size = 1) {
  const k = Math.min(1.6, target.bodyH / 30), at = pbLmBody(target), one = Math.min(0.85, k * size * 0.8), isGreat = k * size > 1.2;
  pbBlBurst(b, 'burst.foam', at, { from: 1, k: one, ticks: 4, grow: 0.5 });
  if (isGreat) for (const [x, y, from] of [[-0.42, -0.3, 2], [0.4, -0.38, 0], [-0.3, 0.36, 0], [0.44, 0.26, 2]]) pbBlBurst(b, 'burst.foam', { x: at.x + x * target.bodyH, y: at.y + y * target.bodyH }, { from, k: one * 0.8, ticks: 4, grow: 0.5 }); // prettier-ignore
  for (const side of isGreat ? [-1, 1] : [0]) pbBlBurst(b, 'splash.water', { x: target.x + side * target.radius, y: target.y + 2 }, { k: one, ticks: 6, grow: 0.5, flip: side < 0 });
  pbBlDrops(b, at, Math.round(16 * size), { speed: [1.6, 4.4] });
  b.wet(target.x, target.y + 1, 11 * k * size);
  b.sfx('splash', 0.8, target.x, 0.9);
}

/** A tick of it gathering its power, `power` (0..1) strong by now: drops are drawn into the mouths of its cannons. */
function pbBlGather(b, user, i, power) {
  if (i === 0) b.sfx('water_charge', 0.8, user.x, 0.8);
  if (i % 3 === 0) for (const at of pbBlMuzzles(user)) pbLmInflow(b, at, PB_BL_STOPS.water, { near: 12, far: 26 });
  b.dimT = Math.max(b.dimT || 0, 0.25 * power);
}

/** Blastoise's looks of moves, by the moves' names. */
const PB_BL_LOOKS = {
  'Hydro Pump': pbBlHydroPump,
  'Hydro Cannon': pbBlHydroCannon,
  'Water Gun': pbBlWaterGun,
  'Water Pulse': pbBlWaterPulse,
  'Ice Beam': pbBlIceBeam,
  'Water Spout': pbBlWaterSpout,
  Whirlpool: pbBlWhirlpool,
  'Water Pledge': pbBlWaterPledge,
  'Skull Bash': pbBlSkullBash,
  'Aqua Jet': pbBlAquaJet,
  'Wave Crash': pbBlWaveCrash,
  'Flip Turn': pbBlFlipTurn,
  'Aqua Tail': pbBlAquaTail,
};
PB_OWN_LOOKS['0009'] = PB_OWN_LOOKS['0009m'] = PB_BL_LOOKS;
