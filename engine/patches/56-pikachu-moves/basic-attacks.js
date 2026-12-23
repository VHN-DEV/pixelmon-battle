// Engine patch 56-pikachu-moves: Pikachu's basic attacks, the close combat its sheet draws (when it strikes, dashes in and dodges:
// patch 24-basic-attacks): its head, its hind legs and above all its tail; from further off a jolt that hops over the ground at the foe.
// It dodges by rolling away. (Pikachu Libre and those in caps have no poses for it: they strike as the engine has them.)

/** The jolt: down on the ground before it and over to the foe in one leap, as JoltCast strikes. */
function pbPkJolt(b, f, foe) {
  const LEAVES = 8, LANDS = 21, from = { x: f.x + Math.cos(f.ang) * f.radius, y: f.y + Math.sin(f.ang) * f.radius };
  pbPkVisual(b, {
    layer: 'top',
    life: LANDS,
    draw: (ctx, t, age, { jolt }) => {
      if (age < LEAVES || f.anim !== 'JoltCast' || f.hidden) return;
      const u = (age - LEAVES) / (LANDS - LEAVES), at = { x: pbLmLerp(from.x, foe.x, u), y: pbLmLerp(from.y, foe.y, u) - 14 * f.scale * Math.sin(Math.PI * u) };
      pbFxPieceAt(ctx, pbFxOnce(jolt.hop, u), at, f.scale * 1.2, { flip: foe.x < from.x });
    },
  });
}

/** The ring of lightning that bursts off it in SparkBurst and goes along with it. */
function pbPkShedsRing(b, f) {
  const LIFE = 16;
  pbPkVisual(b, {
    layer: 'top',
    life: LIFE,
    draw: (ctx, t, age, { ring }) =>
      f.anim === 'SparkBurst' && !f.hidden && pbFxPieceAt(ctx, pbFxOnce(ring.electric, age / LIFE), pbTfMiddle(f), f.scale * (0.8 + (0.5 * age) / LIFE)),
  });
}

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_PK_STRIKES = [
  { anim: 'HeadJab', type: 'normal', power: 40, hits: [[1, 1, 2.2]] },
  { anim: 'LowSweep', type: 'normal', power: 30, hits: [[4, 1, 2]] },
  { anim: 'TailArc', type: 'normal', power: 40, hits: [[5, 1, 2.2]], up: true },
  { anim: 'TailFlick', type: 'normal', power: 30, hits: [[4, 1, 1.8]], up: true },
  { anim: 'MuleKick', type: 'fighting', power: 40, hits: [[4, 1, 2.8]] },
  { anim: 'BellyRam', type: 'normal', power: 40, hits: [[2, 0.5, 0.8], [5, 0.5, 2.8]] },
  { anim: 'SkyWheel', type: 'normal', power: 40, hits: [[3, 0.3, 0.5], [6, 0.3, 0.5], [9, 0.4, 2.4]] },
  { anim: 'FlatSpin', type: 'normal', power: 40, hits: [[3, 0.5, 0.6], [7, 0.5, 2.4]] },
  { anim: 'TailWhirl', type: 'normal', power: 40, hits: [[5, 0.4, 0.8], [9, 0.6, 3.8]], push: true },
  { anim: 'TailSmash', type: 'normal', power: 40, hits: [[7, 1, 3]] },
  { anim: 'SparkBurst', type: 'electric', cat: 'spec', power: 40, hits: [[1, 0.5, 0.6], [4, 0.5, 2.6]], starts: pbPkShedsRing, fx: 'elec', sfx: 'zap' },
  { anim: 'JoltCast', type: 'electric', cat: 'spec', power: 30, hits: [[9, 1, 2.4]], push: true, reach: 60, starts: pbPkJolt, fx: 'elec', sfx: 'zap' },
]; // prettier-ignore

const PB_PK_BASIC = { strikes: PB_PK_STRIKES, reach: 34, quick: { dodge: 'RollAway', 'dash-in': 'Sprint', chase: 'Sprint' } };
Object.assign(PB_BASIC_ATTACKS, { '0025': PB_PK_BASIC, '0025-f': PB_PK_BASIC, '0025-0007': PB_PK_BASIC });
