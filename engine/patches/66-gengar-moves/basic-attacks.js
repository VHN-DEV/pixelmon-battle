// Engine patch 66-gengar-moves: Gengar's basic attacks, the close combat its sheet draws (when it strikes, dashes in and dodges:
// patch 24-basic-attacks): its fists, its claws of shadow, its ears, its feet and above all its tongue, a drop that has light break out
// of the ground, and from further off a small orb of shadow. It dodges by sinking into its shadow, and glides in.

/** The light that breaks out under it as StarDrop lands. */
function pbGgStarUnder(b, f) {
  const LANDS = 4;
  let since = null;
  pbGgVisual(b, {
    layer: 'top',
    life: 44,
    draw: (ctx, t, age, { star }) => {
      if (f.hidden || f.anim !== 'StarDrop') return;
      if (since === null && f.frameIndex() >= LANDS) since = age;
      const piece = since !== null && star.burst[Math.floor((age - since) / 4)];
      if (piece) pbFxPieceAt(ctx, piece, { x: f.x, y: f.y - f.z + 2 }, pbGgSize(f));
    },
  });
}

/** The small orb of shadow it throws at the foe as BallToss lets go. */
function pbGgThrowsOrb(b, f, foe) {
  const { durations, hit } = f.sp.anims.BallToss, LEAVES = durations.slice(0, hit).reduce((sum, ticks) => sum + ticks, 0) - 6, LANDS = LEAVES + 7;
  let from = null;
  pbGgVisual(b, {
    layer: 'top',
    life: LANDS,
    draw: (ctx, t, age, { orb }) => {
      if (f.anim !== 'BallToss' || f.hidden || age < 2) return;
      const hand = f.pt('rh');
      if (age < LEAVES) return pbFxPieceAt(ctx, pbFxFrame(orb.flying, t, 3), hand, pbGgSize(f) * Math.min(1.2, age / 10), pbFxToward(f.ang));
      from ||= { ...hand };
      const to = pbLmBody(foe), u = (age - LEAVES) / (LANDS - LEAVES);
      pbFxPieceAt(ctx, pbFxFrame(orb.flying, t, 2), { x: pbLmLerp(from.x, to.x, u), y: pbLmLerp(from.y, to.y, u) }, pbGgSize(f) * 1.4, pbFxToward(pbLmAngle(from, to)));
    },
  });
}

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_GG_STRIKES = [
  { anim: 'ShadeJab', type: 'ghost', power: 30, hits: [[3, 1, 1.6]] },
  { anim: 'ShadeHook', type: 'ghost', power: 40, hits: [[2, 1, 2.2]] },
  { anim: 'ClawRake', type: 'ghost', power: 40, hits: [[4, 1, 2.2]], up: true },
  { anim: 'ClawTurn', type: 'ghost', power: 40, hits: [[5, 1, 2.4]], up: true },
  { anim: 'ClawCleave', type: 'ghost', power: 40, hits: [[4, 1, 2.6]] },
  { anim: 'LickLow', type: 'ghost', power: 30, hits: [[3, 1, 1.4]] },
  { anim: 'LickArc', type: 'ghost', power: 40, hits: [[4, 1, 2.2]], up: true },
  { anim: 'LickWhirl', type: 'ghost', power: 40, hits: [[4, 1, 2.4]] },
  { anim: 'LickDive', type: 'ghost', power: 40, hits: [[6, 1, 2.6]] },
  { anim: 'LickFlurry', type: 'ghost', power: 40, hits: [[3, 0.2, 0.2], [5, 0.2, 0.2], [7, 0.2, 0.2], [9, 0.4, 2]] },
  { anim: 'EarSpike', type: 'normal', power: 40, hits: [[3, 1, 2.2]], up: true },
  { anim: 'EarSlam', type: 'normal', power: 40, hits: [[3, 1, 2.4]] },
  { anim: 'HeadRoll', type: 'normal', power: 40, hits: [[3, 1, 2.6]] },
  { anim: 'RollKick', type: 'fighting', power: 40, hits: [[3, 1, 2.6]] },
  { anim: 'Treading', type: 'fighting', power: 40, hits: [[2, 0.4, 0.4], [5, 0.6, 2.2]] },
  { anim: 'StarDrop', type: 'ghost', power: 40, hits: [[4, 1, 3]], push: true, reach: 26, starts: pbGgStarUnder, fx: 'ghost' },
  { anim: 'BallToss', type: 'ghost', cat: 'spec', power: 30, hits: [[7, 1, 2.2]], push: true, reach: 60, starts: pbGgThrowsOrb, fx: 'ghost' },
]; // prettier-ignore
/** Mega Gengar's: its own sheets' blows. */
const PB_GG_MEGA_BASIC = {
  strikes: [
    { anim: 'Strike', type: 'ghost', power: 40, hits: [[4, 1, 2.4]] },
    { anim: 'Swing', type: 'ghost', power: 40, hits: [[5, 1, 2.6]], push: true },
    { anim: 'Attack', type: 'normal', power: 40, hits: [[4, 1, 2.4]] },
  ],
  reach: 36,
  quick: { dodge: 'Hop', 'dash-in': 'Walk', chase: 'Walk' },
};
Object.assign(PB_BASIC_ATTACKS, { '0094': { strikes: PB_GG_STRIKES, reach: 36, quick: { dodge: 'Submerge', 'dash-in': 'ShadeGlide', chase: 'ShadeGlide' } }, '0094m': PB_GG_MEGA_BASIC, '0094-0001': PB_GG_MEGA_BASIC });
