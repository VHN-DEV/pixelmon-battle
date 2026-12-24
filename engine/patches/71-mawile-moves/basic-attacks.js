// Engine patch 71-mawile-moves: Mawile's basic attacks, the close combat its sheet draws (when it strikes, dashes in and dodges: patch
// 24-basic-attacks): its jaws bite before it, behind it and over its head, club and sweep, it rolls over them, and drives them into the
// ground, so that stone breaks out of it. It dodges rolled up in a whirl, and runs in.

/** Stone breaking out of the ground under its jaws as JawQuake lands, and sinking back. */
function pbMwStoneUnder(b, f) {
  const LANDS = 2, TICKS = 3, PIECES = [1, 2, 2, 2, 3, 4, 5, 6];
  let since = null;
  pbMwVisual(b, {
    layer: 'depth',
    y: () => f.y + 2,
    life: 48,
    draw: (ctx, t, age, { spikes }) => {
      if (f.hidden || (since === null && f.anim !== 'JawQuake')) return;
      if (since === null && f.frameIndex() >= LANDS) since = age;
      const piece = since !== null && spikes.rising[PIECES[Math.floor((age - since) / TICKS)]];
      if (piece) pbFxPieceAt(ctx, piece, { x: f.x + (Math.cos(f.ang) < 0 ? -1 : 1) * 14 * f.scale, y: f.y - f.z + 3 }, f.scale * 1.8);
    },
  });
}

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_MW_STRIKES = [
  { anim: 'JawSwat', type: 'steel', power: 30, hits: [[4, 1, 1.8]] },
  { anim: 'JawSnap', type: 'dark', power: 40, hits: [[4, 1, 1.8]] },
  { anim: 'JawSlam', type: 'steel', power: 40, hits: [[4, 1, 2.4]] },
  { anim: 'JawSwing', type: 'steel', power: 40, hits: [[3, 1, 2.6]] },
  { anim: 'JawHop', type: 'steel', power: 40, hits: [[4, 1, 2.8]] },
  { anim: 'BackBite', type: 'dark', power: 40, hits: [[2, 1, 1.8]] },
  { anim: 'UpBite', type: 'dark', power: 40, hits: [[5, 1, 1.8]], up: true },
  { anim: 'UpSwing', type: 'steel', power: 40, hits: [[2, 1, 2.2]], up: true },
  { anim: 'LeapBite', type: 'dark', power: 40, hits: [[2, 1, 2]], up: true },
  { anim: 'JawSweep', type: 'steel', power: 40, hits: [[3, 0.6, 0.6], [6, 0.4, 2.4]] },
  { anim: 'JawRoll', type: 'steel', power: 40, hits: [[4, 1, 2.8]] },
  { anim: 'DropBite', type: 'dark', power: 40, hits: [[2, 1, 2.4]] },
  { anim: 'Pounce', type: 'fairy', power: 30, hits: [[2, 1, 2.2]] },
  { anim: 'JawQuake', type: 'steel', power: 40, hits: [[2, 1, 3]], push: true, starts: pbMwStoneUnder },
]; // prettier-ignore
/** Mega Mawile's: its own sheets' blows. */
const PB_MW_MEGA_BASIC = {
  strikes: [
    { anim: 'Bite', type: 'dark', power: 40, hits: [[5, 1, 2]] },
    { anim: 'Swing', type: 'steel', power: 40, hits: [[5, 1, 2.8]], push: true },
  ],
  reach: 36,
  quick: { dodge: 'Hop', 'dash-in': 'Walk', chase: 'Walk' },
};
const PB_MW_BASIC = { strikes: PB_MW_STRIKES, reach: 36, quick: { dodge: 'Whirling', 'dash-in': 'JawRun', chase: 'JawRun' } };
Object.assign(PB_BASIC_ATTACKS, { '0303': PB_MW_BASIC, '0303-0003': PB_MW_BASIC, '0303m': PB_MW_MEGA_BASIC, '0303-0001': PB_MW_MEGA_BASIC });
