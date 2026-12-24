// Engine patch 65-garchomp-moves: Garchomp's basic attacks, the close combat its sheet draws (when it strikes, dashes in and dodges:
// patch 24-basic-attacks): its claws, the fins on its arms, its head and its tail, a spike of rock torn up out of the ground, and from
// further off the light of its claws. It dodges by gliding away backwards.

/** The spike of rock its claws tear up in front of it as RockUpper strikes: it stands there while the pose goes on, crumbling. */
function pbGcTearsUp(b, f) {
  const FROM = 3, TICKS = 5;
  let since = null;
  pbGcVisual(b, {
    layer: 'top',
    life: 60,
    draw: (ctx, t, age, { slab: { rock } }) => {
      if (f.hidden || f.anim !== 'RockUpper') return;
      if (since === null && f.frameIndex() >= FROM) {
        since = age;
        pbGcClods(b, f.x + Math.cos(f.ang) * 16 * f.scale, f.y + 1, 6);
      }
      const piece = since !== null && rock[Math.floor((age - since) / TICKS)];
      if (piece) pbFxPieceAt(ctx, piece, { x: f.x + Math.cos(f.ang) * 14 * f.scale, y: f.y - f.z + 1 }, pbGcSize(f), { flip: Math.cos(f.ang) < 0 });
    },
  });
}

/** The light its claws throw at the foe as DragonClaws strikes. */
function pbGcThrowsLight(b, f, foe) {
  const LEAVES = 11, LANDS = 17;
  let from = null;
  pbGcVisual(b, {
    layer: 'top',
    life: LANDS,
    draw: (ctx, t, age, { bolt }) => {
      if (f.anim !== 'DragonClaws' || f.hidden || age < LEAVES) return;
      from ||= { ...f.pt('rh') };
      const to = pbLmBody(foe), u = (age - LEAVES) / (LANDS - LEAVES);
      pbFxPieceAt(ctx, pbFxFrame(bolt.flying, age, 2), { x: pbLmLerp(from.x, to.x, u), y: pbLmLerp(from.y, to.y, u) }, pbGcSize(f) * 1.2, pbFxToward(pbLmAngle(from, to)));
    },
  });
}

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_GC_STRIKES = [
  { anim: 'ForeClaw', type: 'dragon', power: 30, hits: [[1, 1, 1.6]] },
  { anim: 'BackClaw', type: 'dragon', power: 40, hits: [[2, 1, 2.2]] },
  { anim: 'FinCleave', type: 'dragon', power: 40, hits: [[5, 1, 2.6]] },
  { anim: 'FinUpper', type: 'dragon', power: 40, hits: [[2, 1, 2.2]], up: true },
  { anim: 'FinScoop', type: 'dragon', power: 40, hits: [[1, 1, 2.2]], up: true },
  { anim: 'BladesUp', type: 'dragon', power: 40, hits: [[3, 1, 2.4]], up: true },
  { anim: 'FinFlip', type: 'dragon', power: 40, hits: [[3, 1, 2.6]] },
  { anim: 'SpinFins', type: 'dragon', power: 40, hits: [[3, 1, 2.4]] },
  { anim: 'ClawCatch', type: 'dragon', power: 40, hits: [[1, 0.4, 0.4], [4, 0.6, 2.4]] },
  { anim: 'HeadThrust', type: 'normal', power: 40, hits: [[2, 1, 2.4]] },
  { anim: 'HornSwing', type: 'normal', power: 40, hits: [[4, 1, 2.2]], up: true },
  { anim: 'TailSweep', type: 'normal', power: 40, hits: [[2, 1, 2.6]] },
  { anim: 'TalonKick', type: 'fighting', power: 40, hits: [[2, 1, 2.2]], up: true },
  { anim: 'DropKick', type: 'fighting', power: 40, hits: [[5, 1, 2.8]] },
  { anim: 'GlideKick', type: 'fighting', power: 40, hits: [[2, 1, 2.6]] },
  { anim: 'RockUpper', type: 'ground', power: 40, hits: [[3, 1, 3.2]], push: true, reach: 30, starts: pbGcTearsUp, fx: 'rock' },
  { anim: 'DragonClaws', type: 'dragon', cat: 'spec', power: 30, hits: [[5, 1, 2.2]], push: true, reach: 60, starts: pbGcThrowsLight, fx: 'dragon' },
]; // prettier-ignore
const PB_GC_BASIC = { strikes: PB_GC_STRIKES, reach: 40, quick: { dodge: 'BackGlide', 'dash-in': 'Sprint', chase: 'Sprint' } };
/** Mega Garchomp's: the sheet's cuts, and its own sheets' blows. */
const PB_GC_MEGA_BASIC = {
  strikes: [
    { anim: 'ForeClaw', type: 'dragon', power: 30, hits: [[1, 1, 1.6]] },
    { anim: 'FinCleave', type: 'dragon', power: 40, hits: [[5, 1, 2.6]] },
    { anim: 'DragonClaws', type: 'dragon', cat: 'spec', power: 30, hits: [[5, 1, 2.2]], push: true, reach: 60, starts: pbGcThrowsLight, fx: 'dragon' },
    { anim: 'Swing', type: 'dragon', power: 40, hits: [[5, 1, 2.8]], push: true },
    { anim: 'Strike', type: 'dragon', power: 40, hits: [[2, 1, 2.4]] },
  ],
  reach: 40,
  quick: { dodge: 'Rotate', 'dash-in': 'Walk', chase: 'Walk' },
};
Object.assign(PB_BASIC_ATTACKS, { '0445': PB_GC_BASIC, '0445-f': PB_GC_BASIC, '0445-0003': PB_GC_BASIC, '0445-0003-f': PB_GC_BASIC, '0445z': PB_GC_MEGA_BASIC });
