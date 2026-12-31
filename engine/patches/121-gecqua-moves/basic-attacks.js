// Engine patch 121-gecqua-moves: Gecqua's basic attacks, the close combat its sheet draws (when it strikes, dashes in and dodges: patch
// 24-basic-attacks): its head, its tail and its water. It dodges turning round on the spot.

/** White streaks off its head, and a star where that strikes. */
const pbGqStar = (b, f) => pbGqBurst(b, 'burst.star', f.pt('head'), { k: pbGqSize(f), ticks: 4, grow: 0.3, ...pbFxToward(f.ang) });
const pbGqRams = (b, f) => {
  pbGqBurst(b, 'air.ram', pbTfMiddle(f), { k: pbGqSize(f) * 0.5, ticks: 3, ...pbFxToward(f.ang) });
  pbGqStar(b, f);
};

/** A column of water spouting straight up out of its mouth, as the sheet has it, and its crest falling back. */
function pbGqSpouts(b, f) {
  const RISES = 10,
    LIFE = 26,
    k = pbGqSize(f) * 0.6;
  pbGqVisual(b, {
    layer: 'top',
    life: LIFE,
    draw: (ctx, t, age, { geyser: { up, crown } }) => {
      const at = f.pt('head');
      if (age < RISES) pbFxPieceAt(ctx, up[age < RISES / 2 ? 3 : 4], at, k);
      else pbFxPieceAt(ctx, pbFxOnce(crown, (age - RISES) / (LIFE - RISES)), at, k, { alpha: (2 * (LIFE - age)) / (LIFE - RISES) });
    },
  });
  b.sfx('splash', 0.6, f.x, 1.3);
}

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_GQ_STRIKES = [
  { anim: 'Attack', type: 'normal', power: 30, hits: [[3, 1, 2]], effect: pbGqStar },
  { anim: 'Strike', type: 'normal', power: 30, hits: [[3, 1, 2]] },
  { anim: 'Swing', type: 'normal', power: 40, hits: [[4, 1, 2.6]], push: true },
  { anim: 'GqSweep', type: 'normal', power: 30, hits: [[2, 1, 2]] },
  { anim: 'GqRam', type: 'normal', power: 40, hits: [[2, 1, 2.8]], push: true, effect: pbGqRams },
  { anim: 'GqRear', type: 'water', power: 30, hits: [[4, 1, 2.2]], up: true, effect: pbGqSpouts },
  { anim: 'GqPound', type: 'water', power: 40, hits: [[1, 1, 2.4]], effect: (b, f) => pbGqSplashes(b, f) },
];

PB_BASIC_ATTACKS['1032'] = { strikes: PB_GQ_STRIKES, reach: 30, quick: { dodge: 'Rotate', 'dash-in': 'Walk', chase: 'Walk' } };
