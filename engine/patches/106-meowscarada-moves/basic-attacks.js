// Engine patch 106-meowscarada-moves: Meowscarada's basic attacks, the close combat its sheet draws (when it strikes, dashes in and
// dodges: patch 24-basic-attacks): its paws, its claws in the dark, and its feet, upside down too; from further off leaves that shoot out
// of its palm. It dodges in a roll, and runs in leaning forward.

/** The slash of its two paws, on either side of it. */
const pbMcSlashes = (b, f) => {
  for (const side of [-1, 1]) pbMcBurst(b, 'leaf.cut', { x: f.x + side * (f.radius + 7 * f.scale), y: f.y - f.z - f.bodyH * 0.2 }, { k: pbMcSize(f) * 1.1, ticks: 4, flip: side < 0 });
}; // prettier-ignore
/** The leaves that shoot out of its palm. */
const pbMcDarts = (b, f) => pbMcBurst(b, 'dart.shot', f.pt('head'), { k: pbMcSize(f) * 1.2, ticks: 5, ...pbFxToward(f.ang) });

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_MC_STRIKES = [
  { anim: 'PalmPunch', type: 'normal', power: 30, hits: [[2, 1, 2]] },
  { anim: 'JabThrust', type: 'normal', power: 30, hits: [[2, 1, 2.4]], push: true },
  { anim: 'SlapSpin', type: 'normal', power: 30, hits: [[1, 1, 2]] },
  { anim: 'HighKick', type: 'fighting', power: 40, hits: [[1, 1, 2.6]], push: true },
  { anim: 'PounceRake', type: 'dark', power: 40, hits: [[2, 1, 2.4]] },
  { anim: 'KneeSlash', type: 'dark', power: 40, hits: [[1, 1, 2.2]] },
  { anim: 'BackKick', type: 'fighting', power: 40, hits: [[3, 1, 2.8]], push: true },
  { anim: 'HandstandKick', type: 'fighting', power: 40, hits: [[2, 1, 2.4]], up: true },
  { anim: 'RiseArm', type: 'normal', power: 30, hits: [[1, 1, 2]], up: true },
  { anim: 'OverClaws', type: 'dark', power: 40, hits: [[2, 1, 2.2]], up: true },
  { anim: 'TwinPalms', type: 'grass', power: 40, hits: [[4, 1, 2.4]], effect: pbMcSlashes },
  { anim: 'LegSweep', type: 'fighting', power: 30, hits: [[2, 1, 2.2]] },
  { anim: 'AirStomp', type: 'fighting', power: 40, hits: [[1, 0.5, 0.6], [3, 0.5, 2.2]] },
  { anim: 'LowPaw', type: 'normal', power: 30, hits: [[1, 1, 2]] },
  { anim: 'LowKicks', type: 'fighting', power: 30, hits: [[1, 1, 2]] },
  { anim: 'AirJab', type: 'normal', power: 30, hits: [[1, 1, 2]] },
  { anim: 'FlownKick', type: 'fighting', power: 40, hits: [[1, 1, 2.8]], push: true },
  { anim: 'PalmLeaf', type: 'grass', power: 30, hits: [[2, 1, 2]], push: true, reach: 60, effect: pbMcDarts, sfx: 'leaf' },
]; // prettier-ignore
PB_BASIC_ATTACKS['0908'] = { strikes: PB_MC_STRIKES, reach: 34, quick: { dodge: 'TumbleRoll', 'dash-in': 'LeanRun', chase: 'LeanRun' } };
