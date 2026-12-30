// Engine patch 97-lucario-moves: Lucario's basic attacks, the close combat its sheet draws (when it strikes, dashes in and dodges: patch
// 24-basic-attacks), instead of those patch 96-brawlers gave it in its PMD poses: its palms, its feet, standing, turning and in the air.
// It boxes and throws in them too (patch 96). It dodges in a roll, and runs in low.

/** (What each field says: patch 24, PB_LS_STRIKES.) The first is the one it throws a foe in (patch 96, pbThrows). */
const PB_LC_STRIKES = [
  { anim: 'TwinPalms', type: 'fighting', power: 40, hits: [[4, 1, 3]], push: true },
  { anim: 'PalmDrop', type: 'fighting', power: 30, hits: [[3, 1, 2]] },
  { anim: 'BackPalm', type: 'fighting', power: 30, hits: [[4, 1, 2.2]] },
  { anim: 'LongPalm', type: 'fighting', power: 40, hits: [[2, 1, 2.8]], push: true },
  { anim: 'OpenPalm', type: 'fighting', power: 40, hits: [[2, 1, 2.8]], push: true },
  { anim: 'CreepPalm', type: 'steel', power: 30, hits: [[2, 1, 2]] },
  { anim: 'WhirlPalms', type: 'steel', power: 40, hits: [[2, 0.5, 0.6], [6, 0.5, 2.4]] },
  { anim: 'SplitPalms', type: 'steel', power: 40, hits: [[4, 1, 2.4]] },
  { anim: 'BackSwipe', type: 'steel', power: 40, hits: [[5, 1, 2.4]] },
  { anim: 'RisingPalm', type: 'fighting', power: 40, hits: [[4, 1, 2.2]], up: true },
  { anim: 'SpinUpper', type: 'fighting', power: 40, hits: [[4, 1, 2.4]], up: true },
  { anim: 'SlamDown', type: 'fighting', power: 40, hits: [[5, 1, 2.2]] },
  { anim: 'TwoKicks', type: 'fighting', power: 40, hits: [[3, 0.5, 0.6], [4, 0.5, 2.6]] },
  { anim: 'LowTurn', type: 'normal', power: 30, hits: [[3, 1, 2.4]] },
  { anim: 'FlipKick', type: 'fighting', power: 40, hits: [[2, 1, 2.8]], push: true },
  { anim: 'CrescentKick', type: 'fighting', power: 40, hits: [[3, 1, 2.4]], up: true },
  { anim: 'OverKick', type: 'normal', power: 40, hits: [[3, 1, 2.2]], up: true },
  { anim: 'HandstandKick', type: 'fighting', power: 40, hits: [[2, 1, 2.2]], up: true },
  { anim: 'SlideKick', type: 'fighting', power: 30, hits: [[2, 1, 2.4]] },
  { anim: 'HeelStomps', type: 'normal', power: 30, hits: [[1, 0.5, 0.5], [3, 0.5, 2.2]] },
  { anim: 'HeelWheel', type: 'fighting', power: 40, hits: [[3, 0.4, 0.5], [5, 0.6, 2.8]] },
]; // prettier-ignore
for (const form of ['0448', '0448-0003'])
  PB_BASIC_ATTACKS[form] = { strikes: PB_LC_STRIKES, reach: 36, quick: { dodge: 'TumbleRoll', 'dash-in': 'LowRun', chase: 'LowRun' } };
