// Engine patch 111-snorlax-moves: Snorlax's basic attacks, the close combat its sheet draws (when it strikes, dashes in and dodges: patch
// 24-basic-attacks): its palms, its feet, its belly and all its weight. It dodges rolling and runs in like a wall.

/** The ground gives a little where it stamps or sits down on it. */
const pbSxQuakes = (b, f) => {
  b.decals.crack(f.x + Math.cos(f.ang) * f.radius, f.y + Math.sin(f.ang) * f.radius * 0.6, 7 * f.scale, f.ang);
  b.shakeAdd(0.2);
};
/** Dust splashes up on both sides of its belly. */
const pbSxFlops = (b, f) => {
  pbSxSplash(b, { x: f.x, y: f.y + 3 }, f.radius * 4.5);
  pbSxQuakes(b, f);
};

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_SX_STRIKES = [
  { anim: 'PalmSlap', type: 'normal', power: 30, hits: [[1, 1, 2.2]] },
  { anim: 'BothPalms', type: 'fighting', power: 30, hits: [[2, 1, 2.6]], push: true },
  { anim: 'Tread', type: 'ground', power: 30, hits: [[2, 1, 2]], effect: pbSxQuakes },
  { anim: 'Windmill', type: 'normal', power: 40, hits: [[1, 0.3, 0.4], [3, 0.3, 0.4], [6, 0.4, 2.4]] },
  { anim: 'DropKick', type: 'fighting', power: 40, hits: [[4, 1, 3]], push: true },
  { anim: 'LongPush', type: 'normal', power: 30, hits: [[2, 1, 2.4]], push: true },
  { anim: 'BellyBump', type: 'normal', power: 40, hits: [[2, 1, 3]], push: true },
  { anim: 'FlyingKick', type: 'fighting', power: 30, hits: [[1, 1, 2.6]] },
  { anim: 'BackKick', type: 'fighting', power: 30, hits: [[1, 1, 2.4]] },
  { anim: 'ThrowsUp', type: 'normal', power: 40, hits: [[2, 1, 2.2]], up: true },
  { anim: 'ReachesUp', type: 'normal', power: 30, hits: [[1, 1, 2]], up: true },
  { anim: 'SitsDown', type: 'normal', power: 40, hits: [[4, 1, 2.6]], effect: pbSxQuakes },
  { anim: 'Stamp', type: 'ground', power: 40, hits: [[2, 1, 2.2]], effect: pbSxQuakes },
  { anim: 'BellyFlop', type: 'normal', power: 40, hits: [[4, 1, 2.8]], effect: pbSxFlops },
  { anim: 'Squeeze', type: 'normal', power: 40, hits: [[2, 0.5, 0.4], [4, 0.5, 2.2]] },
  { anim: 'ShoulderRun', type: 'normal', power: 40, hits: [[2, 1, 2.8]], push: true },
]; // prettier-ignore

for (const dex of ['0143', '0143-0002'])
  PB_BASIC_ATTACKS[dex] = { strikes: PB_SX_STRIKES, reach: 34, quick: { dodge: 'Tumble', 'dash-in': 'HeavyRun', chase: 'HeavyRun' } };
