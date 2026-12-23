// Engine patch 62-blaziken-moves: Blaziken's basic attacks, the close combat its sheet draws (when it strikes, dashes in and dodges:
// patch 24-basic-attacks): its fists, its elbow, its knees and above all its feet, some of them alight; from further off a small ball of
// fire. It dodges by slipping away under the blow.

const pbBzFireArc = (b, f) => pbBzFireOf(b, f, 'arc.fire', 'RisingKick', 2);
const pbBzFireJet = (b, f) => pbBzFireOf(b, f, 'jet.left', 'BackKick', 3, { at: 'foot' });
const pbBzFireRound = (b, f) => pbBzFireOf(b, f, 'round.fire', 'LegSweep', 2);
const pbBzFirePlume = (b, f) => pbBzFireOf(b, f, 'plume.up', 'SplitKick', 2);
const pbBzFireRing = (b, f) => pbBzFireOf(b, f, 'ring.fire', 'FistRaise', 2);
const pbBzFireSwirl = (b, f) => pbBzFireOf(b, f, 'swirl.fire', 'StraightPunch', 4, { at: 'rh' });

/** The small ball of fire it throws at the foe as FireToss strikes: it grows over its hand first, and bursts where it lands. */
function pbBzBall(b, f, foe) {
  const LEAVES = 12, LANDS = 18, BURSTS = 12;
  let from = null;
  pbBzVisual(b, {
    layer: 'top',
    life: LANDS + BURSTS,
    draw: (ctx, t, age, { orb, spiral }) => {
      if (f.anim !== 'FireToss' || f.hidden) return;
      const k = pbBzSize(f), hand = f.pt('rh'), to = pbLmBody(foe);
      if (age < LEAVES) return pbFxPieceAt(ctx, pbFxFrame(orb.growing, age, 2), { x: hand.x, y: hand.y - 6 * k }, (k * (age + 1)) / LEAVES);
      from ||= { ...hand };
      if (age >= LANDS) return pbFxPieceAt(ctx, pbFxOnce(spiral.small, (age - LANDS) / BURSTS), to, k);
      const u = (age - LEAVES) / (LANDS - LEAVES);
      pbFxPieceAt(ctx, pbFxFrame(orb.flying, age, 2), { x: pbLmLerp(from.x, to.x, u), y: pbLmLerp(from.y, to.y, u) }, k, pbFxToward(pbLmAngle(from, to)));
    },
  });
}

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_BZ_STRIKES = [
  { anim: 'FistJab', type: 'fighting', power: 30, hits: [[1, 1, 1.6]] },
  { anim: 'RisingHook', type: 'fighting', power: 40, hits: [[2, 1, 2.2]], up: true },
  { anim: 'ElbowKnee', type: 'fighting', power: 40, hits: [[2, 1, 2.2]] },
  { anim: 'SideKick', type: 'fighting', power: 40, hits: [[2, 1, 2.8]] },
  { anim: 'KickBarrage', type: 'fighting', power: 40, hits: [[1, 0.3, 0.4], [4, 0.3, 0.4], [7, 0.4, 2.6]] },
  { anim: 'AxeKick', type: 'fighting', power: 40, hits: [[3, 1, 2.4]] },
  { anim: 'KneeLift', type: 'fighting', power: 30, hits: [[2, 1, 2]], up: true },
  { anim: 'BicycleKick', type: 'fighting', power: 40, hits: [[2, 1, 2.4]], up: true },
  { anim: 'HandChop', type: 'normal', power: 40, hits: [[3, 1, 2.2]] },
  { anim: 'DiveKick', type: 'fighting', power: 40, hits: [[3, 1, 2.6]] },
  { anim: 'StraightPunch', type: 'fire', power: 40, hits: [[4, 1, 3]], push: true, starts: pbBzFireSwirl, fx: 'fire' },
  { anim: 'RisingKick', type: 'fire', power: 40, hits: [[3, 1, 2.4]], up: true, starts: pbBzFireArc, fx: 'fire' },
  { anim: 'BackKick', type: 'fire', power: 40, hits: [[3, 1, 3.6]], push: true, starts: pbBzFireJet, fx: 'fire' },
  { anim: 'SplitKick', type: 'fire', power: 40, hits: [[3, 1, 2.4]], up: true, starts: pbBzFirePlume, fx: 'fire' },
  { anim: 'LegSweep', type: 'fire', power: 30, hits: [[2, 1, 2]], starts: pbBzFireRound, fx: 'fire' },
  { anim: 'FistRaise', type: 'fire', power: 40, hits: [[3, 1, 3.4]], push: true, starts: pbBzFireRing, fx: 'fire' },
  { anim: 'FireToss', type: 'fire', cat: 'spec', power: 30, hits: [[6, 1, 2.2]], push: true, reach: 60, starts: pbBzBall, fx: 'fire', sfx: 'flame_start' },
]; // prettier-ignore
const PB_BZ_BASIC = { strikes: PB_BZ_STRIKES, reach: 40, quick: { dodge: 'SlipAway', 'dash-in': 'Sprint', chase: 'Sprint' } };
/** Mega Blaziken's: the sheet's kicks, and its own sheets' blows. */
const PB_BZ_MEGA_BASIC = {
  strikes: [
    { anim: 'SideKick', type: 'fighting', power: 40, hits: [[2, 1, 2.8]] },
    { anim: 'DiveKick', type: 'fighting', power: 40, hits: [[3, 1, 2.6]] },
    { anim: 'Kick', type: 'fighting', power: 40, hits: [[3, 1, 2.4]] },
    { anim: 'Swing', type: 'fire', power: 40, hits: [[5, 1, 2.8]], push: true, fx: 'fire' },
    { anim: 'Strike', type: 'fire', power: 40, hits: [[6, 1, 2.4]], fx: 'fire' },
  ],
  reach: 40,
  quick: { dodge: 'Rotate', 'dash-in': 'Walk', chase: 'Walk' },
};
Object.assign(PB_BASIC_ATTACKS, { '0257': PB_BZ_BASIC, '0257-f': PB_BZ_BASIC, '0257-0002': PB_BZ_BASIC, '0257m': PB_BZ_MEGA_BASIC });
