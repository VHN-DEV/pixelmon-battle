// Engine patch 95-zeraora-moves: Zeraora's basic attacks, the close combat its sheets draw (when it strikes, dashes in and dodges: patch
// 24-basic-attacks): its fists, its claws, its palms and its feet, sparks in some; it comes down on the foe with both feet on bows of
// lightning. It dodges in a roll and runs in low.

/** It treads on a bow of lightning, and comes down on another. */
const pbZeStomps = (b, f, foe, n) => pbZeBow(b, f, n ? 'under' : 'over');

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_ZE_STRIKES = [
  { anim: 'QuickJab', type: 'fighting', power: 30, hits: [[1, 1, 2]], push: true },
  { anim: 'BackhandRake', type: 'normal', power: 30, hits: [[1, 1, 2]] },
  { anim: 'LowPalm', type: 'fighting', power: 30, hits: [[1, 1, 2.6]], push: true },
  { anim: 'OverClaw', type: 'electric', power: 40, hits: [[4, 1, 2.4]], fx: 'blueelec' },
  { anim: 'RisingClaw', type: 'electric', power: 40, hits: [[3, 1, 2.4]], up: true, fx: 'blueelec' },
  { anim: 'FlyingKick', type: 'fighting', power: 40, hits: [[2, 1, 2.8]], push: true },
  { anim: 'HeelSpin', type: 'fighting', power: 40, hits: [[2, 1, 2.6]] },
  { anim: 'LongPunch', type: 'electric', power: 40, hits: [[3, 1, 2.8]], push: true, fx: 'blueelec' },
  { anim: 'CrossRise', type: 'normal', power: 40, hits: [[3, 1, 2.2]], up: true },
  { anim: 'HookOver', type: 'normal', power: 30, hits: [[2, 1, 2.2]] },
  { anim: 'AirClap', type: 'electric', power: 30, hits: [[2, 1, 2]], fx: 'blueelec' },
  { anim: 'LowLunge', type: 'normal', power: 30, hits: [[2, 1, 2.2]] },
  { anim: 'SweepKick', type: 'fighting', power: 30, hits: [[1, 1, 2.4]] },
  { anim: 'AirStomps', type: 'electric', power: 40, hits: [[3, 0.5, 0.6], [6, 0.5, 2.6]], effect: pbZeStomps, fx: 'blueelec' },
  { anim: 'JumpKick', type: 'fighting', power: 40, hits: [[2, 1, 2.6]], up: true },
  { anim: 'MoonKick', type: 'normal', power: 40, hits: [[3, 1, 2.6]], up: true },
]; // prettier-ignore
PB_BASIC_ATTACKS['0807'] = { strikes: PB_ZE_STRIKES, reach: 36, quick: { dodge: 'TumbleRoll', 'dash-in': 'FastRun', chase: 'FastRun' } };
