// Engine patch 63-chandelure-moves: Chandelure's basic attacks, the close combat its sheet draws (when it strikes, dashes in and dodges:
// patch 24-basic-attacks): its arms lashing out, its body whirling, and the fire at their ends; from further off a small ghost flame.

/** An effect of the sheet's as it strikes: draw(ctx, age, fx), `after` so many ticks of the pose `anim`, for `life` ticks. */
function pbChStrikeFx(b, f, anim, after, life, draw, more) {
  pbChFire(f).visual(b, {
    layer: 'top',
    life: after + life,
    ...more,
    draw: (ctx, t, age, fx) => age >= after && f.anim === anim && !f.hidden && draw(ctx, age - after, fx),
  });
}

/** Where the arm it strikes with ends, `far` sheet pixels before its body. */
function pbChArmEnd(f, far) {
  const { x, y } = pbTfMiddle(f);
  return { x: x + Math.cos(f.ang) * far * f.scale, y: y + Math.sin(f.ang) * far * f.scale };
}

/** The fire a swing leaves in the air. */
const pbChSwingArc = (b, f) =>
  pbChStrikeFx(b, f, 'SickleLash', 7, 12, (ctx, age, { arc }) => pbFxPieceAt(ctx, pbFxOnce(arc.swing, age / 12), pbChArmEnd(f, 20), f.scale * 1.2, pbFxToward(f.ang)));

/** Fire bursting out of the end of its arm. */
const pbChTorch = (b, f) =>
  pbChStrikeFx(b, f, 'TorchJab', 7, 14, (ctx, age, { jet, side }) => {
    const at = pbChArmEnd(f, 22), how = pbFxToward(f.ang);
    if (age < 8) pbFxPieceAt(ctx, pbFxOnce(jet.tip, age / 8), at, f.scale * 1.2, how);
    else pbFxPieceAt(ctx, pbFxOnce(side.fire, (age - 8) / 6), pbChArmEnd(f, 34), f.scale * 0.8, how);
  });

/** The flame of its head bursting. */
const pbChCrown = (b, f) =>
  pbChStrikeFx(b, f, 'CrownBurst', 7, 18, (ctx, age, { crown }) => pbFxPieceAt(ctx, pbFxOnce(crown.fire, age / 18), { x: pbTfMiddle(f).x, y: pbTfMiddle(f).y - 8 * f.scale }, f.scale * 1.3));

/** Its body thrown open: a ring of its power. */
const pbChPulse = (b, f) =>
  pbChStrikeFx(b, f, 'PulseOpen', 10, 14, (ctx, age, { ring }) => pbFxPieceAt(ctx, pbFxOnce(ring.power, age / 14), pbTfMiddle(f), f.scale * (1.1 + age / 14)));

/** The ghost flame it lets fly at the foe as Reach strikes, and the fire shooting up where that lands. */
function pbChWisp(b, f, foe) {
  const LEAVES = 11, LANDS = 21, FLARES = 12, from = pbChArmEnd(f, 14);
  pbChStrikeFx(b, f, 'Reach', LEAVES, LANDS - LEAVES, (ctx, age, { ember }) => {
    const to = pbLmBody(foe), u = age / (LANDS - LEAVES);
    pbFxPieceAt(ctx, pbFxFrame(ember.ball, age, 2), { x: pbLmLerp(from.x, to.x, u), y: pbLmLerp(from.y, to.y, u) }, pbFkSize(f), pbFxToward(pbLmAngle(from, to)));
  });
  pbChStrikeFx(b, f, 'Reach', LANDS, FLARES, (ctx, age, { spikes }) => pbFxPieceAt(ctx, pbFxOnce(spikes.up, age / FLARES), { x: foe.x, y: foe.y }, pbFkSize(f) * 0.5, { flip: Math.cos(f.ang) < 0 }));
}

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_CH_STRIKES = [
  { anim: 'ArmLash', type: 'normal', power: 40, hits: [[3, 1, 2]] },
  { anim: 'BackLash', type: 'normal', power: 40, hits: [[3, 1, 2.4]] },
  { anim: 'FlameChop', type: 'fire', power: 40, hits: [[3, 1, 2]], fx: 'fire', sfx: 'flame_start' },
  { anim: 'HammerSwing', type: 'normal', power: 40, hits: [[2, 1, 3.4]], push: true },
  { anim: 'WhipDown', type: 'normal', power: 40, hits: [[3, 1, 2]] },
  { anim: 'ScoopLash', type: 'normal', power: 40, hits: [[3, 1, 2.4]], up: true },
  { anim: 'OverLash', type: 'normal', power: 30, hits: [[2, 1, 2]], up: true },
  { anim: 'CrownBurst', type: 'fire', cat: 'spec', power: 40, hits: [[2, 0.6, 0.6], [3, 0.4, 2.4]], up: true, starts: pbChCrown, fx: 'fire', sfx: 'flame_start' },
  { anim: 'LowSlide', type: 'normal', power: 30, hits: [[3, 1, 2]] },
  { anim: 'SickleLash', type: 'fire', power: 40, hits: [[3, 1, 2.4]], starts: pbChSwingArc, fx: 'fire', sfx: 'flame_start' },
  { anim: 'TorchJab', type: 'fire', cat: 'spec', power: 40, hits: [[2, 0.5, 0.6], [3, 0.5, 3]], push: true, starts: pbChTorch, fx: 'fire', sfx: 'flame_start' },
  { anim: 'ClawWhirl', type: 'normal', power: 40, hits: [[3, 0.3, 0.4], [5, 0.3, 0.4], [7, 0.4, 2.6]] },
  { anim: 'RotorSpin', type: 'normal', power: 40, hits: [[3, 0.3, 0.4], [5, 0.3, 0.4], [6, 0.4, 3]], push: true },
  { anim: 'PulseOpen', type: 'ghost', cat: 'spec', power: 40, hits: [[3, 1, 3.8]], push: true, starts: pbChPulse, fx: 'ghost', sfx: 'ghost' },
  { anim: 'Reach', type: 'fire', cat: 'spec', power: 30, hits: [[5, 1, 2.2]], push: true, reach: 60, starts: pbChWisp, fx: 'fire', sfx: 'flame_start' },
]; // prettier-ignore

PB_BASIC_ATTACKS['0609'] = { strikes: PB_CH_STRIKES, reach: 34, quick: { dodge: 'TurnRound', 'dash-in': 'LowSlide', chase: 'DrillRush' } };
