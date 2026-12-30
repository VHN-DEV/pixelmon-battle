// Engine patch 109-luxray-moves: Luxray's basic attacks, the close combat its sheet draws (when it strikes, dashes in and dodges: patch
// 24-basic-attacks): its paws, its jaws, its head and its tail, lightning in some. It dodges in a roll and runs in low.

/** `part` of the sheet flashes where it strikes with its `marker` (rh: its paw or its tail; head: its jaws). */
const pbLxFlashes = (part, marker) => (b, f) => pbLxBurst(b, part, f.pt(marker), { k: pbLxSize(f), ticks: 3, flip: Math.cos(f.ang) < 0 });
/** Lightning shoots up out of the ground it stamps on. */
const pbLxStamps = (b, f) =>
  pbLxPillar(b, { x: f.x + Math.cos(f.ang) * f.radius * 1.4, y: f.y + Math.sin(f.ang) * f.radius + 1 }, pbLxSize(f) * 0.8, 3);

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_LX_STRIKES = [
  { anim: 'LowPaw', type: 'electric', power: 30, hits: [[2, 1, 2]], effect: pbLxFlashes('paw.low', 'rh'), fx: 'blueelec' },
  { anim: 'HighPaw', type: 'normal', power: 30, hits: [[4, 1, 2.2]] },
  { anim: 'RingSnap', type: 'electric', power: 30, hits: [[2, 1, 2.4]], push: true, effect: pbLxFlashes('ring.snap', 'head'), fx: 'elec' },
  { anim: 'ChinToss', type: 'normal', power: 40, hits: [[2, 1, 2.4]], up: true },
  { anim: 'PounceKicks', type: 'normal', power: 40, hits: [[2, 0.3, 0.4], [4, 0.3, 0.4], [6, 0.4, 2.4]] },
  { anim: 'TailWhirl', type: 'normal', power: 30, hits: [[2, 1, 2.2]] },
  { anim: 'TailSweep', type: 'normal', power: 40, hits: [[1, 1, 2.8]], push: true },
  { anim: 'RearStamp', type: 'electric', power: 40, hits: [[4, 1, 2.2]], effect: pbLxStamps, fx: 'elec' },
  { anim: 'ButtUp', type: 'normal', power: 40, hits: [[2, 1, 2.4]], up: true },
  { anim: 'SkullBash', type: 'normal', power: 40, hits: [[1, 1, 2.8]], push: true },
  { anim: 'HindStamp', type: 'electric', power: 30, hits: [[2, 1, 2]], effect: pbLxFlashes('paw.under', 'rh'), fx: 'blueelec' },
  { anim: 'JawBite', type: 'dark', power: 40, hits: [[2, 1, 2.2]], effect: pbLxFlashes('paw.bite', 'head') },
  { anim: 'BoltToss', type: 'electric', power: 40, hits: [[3, 1, 2.4]], up: true, effect: pbLxFlashes('paw.up', 'head'), fx: 'blueelec' },
  { anim: 'DartPast', type: 'normal', power: 30, hits: [[3, 1, 2.4]], push: true },
  { anim: 'LongPounce', type: 'normal', power: 40, hits: [[2, 1, 2.6]] },
  { anim: 'TumbleClaw', type: 'normal', power: 40, hits: [[5, 1, 2.4]] },
]; // prettier-ignore

for (const dex of ['0405', '0405-f', '0405-0001', '0405-0001-f'])
  PB_BASIC_ATTACKS[dex] = { strikes: PB_LX_STRIKES, reach: 34, quick: { dodge: 'SideRoll', 'dash-in': 'PadRun', chase: 'PadRun' } };
