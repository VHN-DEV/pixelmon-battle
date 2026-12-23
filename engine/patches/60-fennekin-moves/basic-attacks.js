// Engine patch 60-fennekin-moves: Fennekin's basic attacks, the close combat its sheet draws (when it strikes, dashes in and dodges:
// patch 24-basic-attacks): its teeth, its shoulder, its tail, and fire; from further off a small ball of it. It dodges by rolling away.

/** An effect of the sheet's as it strikes: draw(ctx, age, fx), `after` so many ticks of the pose `anim`, for `life` ticks. */
function pbFkStrikeFx(b, f, anim, after, life, draw, more) {
  pbFkVisual(b, {
    layer: 'top',
    life: after + life,
    ...more,
    draw: (ctx, t, age, fx) => age >= after && f.anim === anim && !f.hidden && draw(ctx, age - after, fx),
  });
}

/** Fire barked up at the sky. */
const pbFkSkyFire = (b, f) =>
  pbFkStrikeFx(b, f, 'SkyBark', 8, 14, (ctx, age, { burst }) => pbFxPieceAt(ctx, pbFxOnce(burst.up, age / 14), { x: f.pt('head').x, y: f.pt('head').y - 2 }, pbFkSize(f) * 0.6));

/** A ring of fire round it as it turns, wider and wider. */
const pbFkFireRing = (b, f) =>
  pbFkStrikeFx(b, f, 'RingTurn', 10, 14, (ctx, age, { ring }) => pbFxPieceAt(ctx, pbFxOnce(ring.fire, age / 14), pbTfMiddle(f), pbFkSize(f) * 0.45, { flip: Math.cos(f.ang) < 0 }));

/** A lick of flame along the ground. */
const pbFkLowFire = (b, f) =>
  pbFkStrikeFx(b, f, 'LowSpit', 3, 10, (ctx, age, { burst }) => pbFxPieceAt(ctx, pbFxOnce(burst.side, age / 14), pbLmMouth(f, f.ang), pbFkSize(f) * 0.45, pbFxToward(f.ang)));

/** The arc of fire its tail draws as it flips over. */
const pbFkTailArc = (b, f) =>
  pbFkStrikeFx(b, f, 'FlameFlip', 7, 10, (ctx, age, { arc }) => pbFxPieceAt(ctx, pbFxOnce(arc.fire, age / 10), pbTfMiddle(f), pbFkSize(f) * 0.7, { flip: Math.cos(f.ang) < 0 }));

/** A blast going off at its nose. */
const pbFkNoseBlast = (b, f) =>
  pbFkStrikeFx(b, f, 'NoseBlast', 5, 15, (ctx, age, { blast }) => {
    const at = pbLmMouth(f, f.ang);
    pbFxPieceAt(ctx, pbFxOnce(blast.fire, age / 15), { x: at.x + Math.cos(f.ang) * 8 * pbFkSize(f), y: at.y + Math.sin(f.ang) * 8 * pbFkSize(f) }, pbFkSize(f) * 0.5);
  });

/** The small ball of fire it spits at the foe as FireCast strikes, and the fire flaring up where that lands. */
function pbFkSpit(b, f, foe) {
  const LEAVES = 10, LANDS = 16, FLARES = 12, from = pbLmMouth(f, f.ang);
  const flying = (ctx, age, { ember }) => {
    if (age >= LANDS - LEAVES) return;
    const to = pbLmBody(foe), u = age / (LANDS - LEAVES);
    pbFxPieceAt(ctx, pbFxFrame(ember.ball, age, 2), { x: pbLmLerp(from.x, to.x, u), y: pbLmLerp(from.y, to.y, u) }, pbFkSize(f), pbFxToward(pbLmAngle(from, to)));
  };
  pbFkStrikeFx(b, f, 'FireCast', LEAVES, LANDS - LEAVES, flying);
  pbFkStrikeFx(b, f, 'FireCast', LANDS, FLARES, (ctx, age, { spikes }) => pbFxPieceAt(ctx, pbFxOnce(spikes.up, age / FLARES), { x: foe.x, y: foe.y }, pbFkSize(f) * 0.45, { flip: Math.cos(f.ang) < 0 }));
}

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_FK_STRIKES = [
  { anim: 'Snap', type: 'normal', power: 40, hits: [[1, 0.5, 0.6], [2, 0.5, 2]] },
  { anim: 'LowRam', type: 'normal', power: 40, hits: [[1, 0.5, 0.8], [2, 0.5, 2.8]] },
  { anim: 'TurnRound', type: 'normal', power: 40, hits: [[4, 1, 2.4]] },
  { anim: 'TailOver', type: 'normal', power: 40, hits: [[3, 0.6, 0.6], [4, 0.4, 2.4]], up: true },
  { anim: 'RiseUp', type: 'normal', power: 30, hits: [[2, 1, 2]], up: true },
  { anim: 'SkyBark', type: 'fire', cat: 'spec', power: 40, hits: [[2, 1, 2.4]], up: true, starts: pbFkSkyFire, fx: 'fire', sfx: 'flame_start' },
  { anim: 'RingTurn', type: 'fire', cat: 'spec', power: 40, hits: [[5, 0.5, 0.6], [7, 0.5, 3.6]], push: true, starts: pbFkFireRing, fx: 'fire', sfx: 'flame_start' },
  { anim: 'LowSpit', type: 'fire', cat: 'spec', power: 30, hits: [[1, 1, 2]], starts: pbFkLowFire, fx: 'fire', sfx: 'flame_start' },
  { anim: 'FlameFlip', type: 'fire', power: 40, hits: [[3, 0.5, 0.6], [5, 0.5, 2.4]], starts: pbFkTailArc, fx: 'fire', sfx: 'flame_start' },
  { anim: 'NoseBlast', type: 'fire', cat: 'spec', power: 40, hits: [[2, 1, 3.8]], push: true, starts: pbFkNoseBlast, fx: 'fire', sfx: 'flame_start' },
  { anim: 'FireCast', type: 'fire', cat: 'spec', power: 30, hits: [[4, 1, 2.4]], push: true, reach: 60, starts: pbFkSpit, fx: 'fire', sfx: 'flame_start' },
]; // prettier-ignore

PB_BASIC_ATTACKS['0653'] = { strikes: PB_FK_STRIKES, reach: 32, quick: { dodge: 'RollOver', 'dash-in': 'Sprint', chase: 'Sprint' } };
