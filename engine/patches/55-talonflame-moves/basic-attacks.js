// Engine patch 55-talonflame-moves: Talonflame's basic attacks, the close combat its sheet draws (when it strikes, dashes in and dodges:
// patch 24-basic-attacks). Standing it strikes with its beak; in the air with its wings, a turn on itself, a dive and a ring of heat, and
// from further off it spits a small ball of fire.

/** The ball it spits: out of its open beak, and at the foe as Screech strikes. */
function pbTfSpit(b, f, foe) {
  const LEAVES = 4, LANDS = 12, from = pbLmMouth(f, f.ang);
  pbTfVisual(b, {
    layer: 'top',
    life: LANDS,
    draw: (ctx, t, age, { ball }) => {
      if (age < LEAVES || f.anim !== 'Screech' || f.hidden) return;
      const to = pbLmBody(foe), u = (age - LEAVES) / (LANDS - LEAVES);
      const at = { x: pbLmLerp(from.x, to.x, u), y: pbLmLerp(from.y, to.y, u) };
      pbFxPieceAt(ctx, pbFxFrame(ball.fire, t, 2), at, f.scale * 1.6, pbFxToward(pbLmAngle(from, to)));
    },
  });
}

/** Fire shooting up behind it as it rises. */
function pbTfRisingFire(b, f) {
  const TICKS = 4;
  pbTfVisual(b, {
    layer: 'depth',
    y: () => f.y - 0.6,
    pbFlame: 'fire',
    life: 4 * TICKS,
    draw: (ctx, t, age, { geyser }) =>
      f.anim === 'FlameRise' && !f.hidden && pbFxFireAt(ctx, pbFxFrame(geyser.fire, age, TICKS), { x: f.x, y: f.y - f.z + 2 }, f.scale),
  });
}

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_TF_STRIKES = [
  { anim: 'BeakJab', type: 'flying', power: 40, hits: [[3, 1, 2.4]], ground: true },
  { anim: 'BeakRise', type: 'flying', power: 40, hits: [[4, 0.6, 0.6], [5, 0.4, 2.2]], ground: true, up: true },
  { anim: 'LowBeak', type: 'flying', power: 30, hits: [[1, 1, 2]], ground: true },
  { anim: 'WingCross', type: 'flying', power: 40, hits: [[3, 1, 3]], air: true },
  { anim: 'Twirl', type: 'normal', power: 40, hits: [[2, 0.2, 0.3], [4, 0.2, 0.3], [6, 0.2, 0.3], [8, 0.4, 2.4]], air: true },
  { anim: 'BeakDive', type: 'flying', power: 40, hits: [[1, 1, 2.8]], air: true },
  { anim: 'FlameRise', type: 'fire', power: 40, hits: [[1, 0.5, 0.6], [3, 0.5, 2.4]], up: true, starts: pbTfRisingFire, fx: 'fire', sfx: 'flame_start' },
  { anim: 'HeatRing', type: 'fire', cat: 'spec', power: 40, hits: [[4, 1, 3.8]], push: true, fx: 'fire', sfx: 'flame_start' },
  { anim: 'Screech', type: 'fire', cat: 'spec', power: 30, hits: [[3, 1, 2.4]], air: true, push: true, reach: 60, starts: pbTfSpit, fx: 'fire', sfx: 'flame_start' },
];

PB_BASIC_ATTACKS['0663'] = { strikes: PB_TF_STRIKES, reach: 40, quick: { dodge: 'SideStep', 'dash-in': 'Sprint', chase: 'Sprint' } };
