// Engine patch 98-iron-valiant-moves: Iron Valiant's basic attacks, the close combat its sheet draws (when it strikes, dashes in and
// dodges: patch 24-basic-attacks): its glaive, wide, rising, whirling, driven down and thrust, and its feet. It dodges in a roll, and runs
// in leaning forward.

/** A ring of air off its foot. */
const pbIvKicks = (b, f) => pbIvBurst(b, 'foot.ring', pbIvTip(f), { k: pbIvSize(f), ticks: 3, ...pbFxToward(f.ang) });
/** A crescent of light under its shin. */
const pbIvShins = (b, f) => pbIvBurst(b, 'foot.crescent', { x: pbIvTip(f).x, y: f.y - f.z }, { k: pbIvSize(f) * 1.5, ticks: 2, flip: Math.cos(f.ang) < 0 });

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_IV_STRIKES = [
  { anim: 'WideCut', type: 'fairy', power: 40, hits: [[1, 1, 2.2]] },
  { anim: 'RisingCut', type: 'fairy', power: 40, hits: [[3, 1, 2.4]], up: true },
  { anim: 'SweepingCut', type: 'fairy', power: 40, hits: [[2, 1, 2.4]] },
  { anim: 'WhirlCut', type: 'fairy', power: 40, hits: [[2, 0.5, 0.6], [6, 0.5, 2.4]] },
  { anim: 'GroundCleave', type: 'fairy', power: 40, hits: [[1, 1, 2.2]], ground: true },
  { anim: 'LongKick', type: 'fighting', power: 40, hits: [[2, 1, 2.8]], push: true, effect: pbIvKicks },
  { anim: 'AirCleave', type: 'fairy', power: 40, hits: [[3, 1, 2.2]] },
  { anim: 'UpperWhirl', type: 'fairy', power: 40, hits: [[3, 0.5, 0.6], [5, 0.5, 2.2]], up: true },
  { anim: 'HighSweep', type: 'fairy', power: 30, hits: [[2, 1, 2]] },
  { anim: 'LeapCut', type: 'fairy', power: 30, hits: [[1, 1, 2]], up: true },
  { anim: 'ShinKick', type: 'fighting', power: 30, hits: [[1, 1, 2.4]], effect: pbIvShins },
  { anim: 'DropCleave', type: 'fairy', power: 40, hits: [[3, 1, 2.4]], ground: true },
  { anim: 'UnderCut', type: 'fairy', power: 40, hits: [[2, 0.5, 0.6], [3, 0.5, 2.2]] },
  { anim: 'GustCut', type: 'fairy', power: 30, hits: [[2, 1, 2]] },
  { anim: 'LongThrust', type: 'fairy', power: 40, hits: [[2, 1, 3]], push: true },
]; // prettier-ignore
PB_BASIC_ATTACKS['1006'] = { strikes: PB_IV_STRIKES, reach: 36, quick: { dodge: 'TumbleRoll', 'dash-in': 'LeanRun', chase: 'LeanRun' } };
