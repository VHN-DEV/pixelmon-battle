// Engine patch 61-braixen-moves: Braixen's basic attacks, the close combat its sheet draws (when it strikes, dashes in and dodges: patch
// 24-basic-attacks): cuts, thrusts and twirls of its stick, alight or not, and its tail; from further off the stick itself, that comes
// back to it. It dodges with a turn on its heel. Most of the fire is in the poses.

/** Embers fly off the end of its burning stick as it swings it in the pose `anim`. */
const pbBxStrewn = (anim) => (b, f) =>
  pbBxVisual(b, {
    layer: 'top',
    life: 30,
    update: () => f.anim !== anim || f.hidden || (b.tick % 2 && pbTfPuffs(b, pbBxTip(f), f.ang, 1, { speed: 0.6, spread: 2, size: [1, PB_FLAME_SPARK] }), false),
    draw: () => {},
  });

/** pbFkStrikeFx (patch 60) with this sheet's effects. */
const pbBxStrikeFx = (b, f, anim, after, life, draw, more) => pbFkStrikeFx(b, f, anim, after, life, (ctx, age) => PB_BX_FX.ready && draw(ctx, age, PB_BX_FX), more);

/** A ball of fire opens into a ring where the stick comes down. */
const pbBxRingBlast = (b, f) =>
  pbBxStrikeFx(b, f, 'TorchSmash', 9, 15, (ctx, age, { burst }) => {
    const ahead = (f.radius + 14 * pbFkSize(f)) * (Math.cos(f.ang) < 0 ? -1 : 1);
    pbFxPieceAt(ctx, pbFxOnce(burst.ring, age / 15), { x: f.x + ahead, y: f.y - f.z - 8 * pbFkSize(f) }, pbFkSize(f) * 0.7, { flip: ahead < 0 });
  });

/** Fire breaks out over the ground to both sides where it lands with the stick. */
const pbBxGroundBlast = (b, f) =>
  pbBxVisual(b, {
    layer: 'depth',
    y: () => f.y + 1,
    pbFlame: 'fire',
    life: 32,
    draw: (ctx, t, age, { ground }) =>
      age >= 18 && f.anim === 'TorchDrop' && !f.hidden && pbFxFireAt(ctx, pbFxOnce(ground.fire, (age - 18) / 14), { x: f.x + 12 * f.scale * (Math.cos(f.ang) < 0 ? -1 : 1), y: f.y - f.z + 2 }, pbFkSize(f) * 0.6),
  });

/** A ring of fire round it, as it whirls the stick behind its tail (Fennekin's ring, patch 60). */
const pbBxTailRing = (b, f) =>
  pbFkStrikeFx(b, f, 'TailHoop', 8, 18, (ctx, age, { ring }) => pbFxPieceAt(ctx, pbFxOnce(ring.fire, age / 18), pbTfMiddle(f), pbFkSize(f) * 0.5, { flip: Math.cos(f.ang) < 0 }));

/** The stick it throws spins to the foe, strikes it, and spins back. */
function pbBxBoomerang(b, f, foe) {
  const LEAVES = 3, LANDS = 9, BACK = 15, from = f.pt('rh');
  pbBxStrikeFx(b, f, 'BoomerangThrow', LEAVES, BACK - LEAVES, (ctx, age, { stick }) => {
    const to = pbLmBody(foe), hand = age < LANDS - LEAVES ? from : pbTfMiddle(f), u = age < LANDS - LEAVES ? age / (LANDS - LEAVES) : 1 - (age - LANDS + LEAVES) / (BACK - LANDS);
    const bow = (age < LANDS - LEAVES ? -1 : 1) * Math.sin(Math.PI * u) * 7;
    pbFxPieceAt(ctx, pbFxFrame(stick.flying, age, 2), { x: pbLmLerp(hand.x, to.x, u), y: pbLmLerp(hand.y, to.y, u) + bow }, f.scale * 0.6);
  });
}

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_BX_STRIKES = [
  { anim: 'TorchSlash', type: 'fire', power: 40, hits: [[1, 0.5, 0.6], [2, 0.5, 2.4]], starts: pbBxStrewn('TorchSlash'), fx: 'fire', sfx: 'flame_start' },
  { anim: 'TorchSweep', type: 'fire', power: 40, hits: [[1, 0.5, 0.6], [2, 0.5, 2.2]], starts: pbBxStrewn('TorchSweep'), fx: 'fire', sfx: 'flame_start' },
  { anim: 'HoopSwing', type: 'fire', power: 40, hits: [[2, 0.5, 0.6], [3, 0.5, 2.4]], starts: pbBxStrewn('HoopSwing'), fx: 'fire', sfx: 'flame_start' },
  { anim: 'WheelTwirl', type: 'fire', power: 40, hits: [[4, 0.25, 0.4], [6, 0.25, 0.4], [8, 0.25, 0.4], [10, 0.25, 2.2]], starts: pbBxStrewn('WheelTwirl'), fx: 'fire', sfx: 'flame_start' },
  { anim: 'DashSwipe', type: 'fire', power: 40, hits: [[5, 0.6, 0.6], [6, 0.4, 2.4]], starts: pbBxStrewn('DashSwipe'), fx: 'fire', sfx: 'flame_start' },
  { anim: 'LowSpit', type: 'fire', power: 30, hits: [[2, 1, 2]], fx: 'fire', sfx: 'flame_start' },
  { anim: 'TorchSmash', type: 'fire', power: 50, hits: [[3, 1, 3.8]], push: true, starts: pbBxRingBlast, fx: 'fire', sfx: 'flame_start' },
  { anim: 'BackFlame', type: 'fire', cat: 'spec', power: 40, hits: [[3, 0.4, 0.6], [4, 0.6, 3.4]], push: true, fx: 'fire', sfx: 'flame_start' },
  { anim: 'TorchDrop', type: 'fire', power: 50, hits: [[4, 0.4, 0.4], [6, 0.6, 3]], starts: pbBxGroundBlast, fx: 'fire', sfx: 'flame_start' },
  { anim: 'TailHoop', type: 'fire', cat: 'spec', power: 40, hits: [[3, 0.5, 0.6], [6, 0.5, 3.2]], push: true, starts: pbBxTailRing, fx: 'fire', sfx: 'flame_start' },
  { anim: 'HoopToss', type: 'fire', power: 40, hits: [[4, 0.6, 0.6], [6, 0.4, 2.4]], up: true, starts: pbBxStrewn('HoopToss'), fx: 'fire', sfx: 'flame_start' },
  { anim: 'TorchJab', type: 'normal', power: 40, hits: [[1, 0.4, 0.6], [2, 0.6, 2.2]] },
  { anim: 'TorchRise', type: 'normal', power: 40, hits: [[3, 0.6, 0.6], [5, 0.4, 2.2]], up: true },
  { anim: 'StickTwirl', type: 'normal', power: 30, hits: [[4, 0.5, 0.5], [6, 0.5, 2]], up: true },
  { anim: 'TailSweep', type: 'normal', power: 40, hits: [[4, 0.6, 0.6], [7, 0.4, 2.4]] },
  { anim: 'StickThrust', type: 'normal', power: 40, hits: [[1, 0.4, 0.6], [3, 0.6, 2.8]] },
  { anim: 'StickPoke', type: 'normal', power: 30, hits: [[1, 1, 2]] },
  { anim: 'BoomerangThrow', type: 'normal', power: 30, hits: [[3, 1, 2]], reach: 60, starts: pbBxBoomerang },
]; // prettier-ignore

PB_BASIC_ATTACKS['0654'] = { strikes: PB_BX_STRIKES, reach: 36, quick: { dodge: 'SpinStep', 'dash-in': 'Sprint', chase: 'Sprint' } };
