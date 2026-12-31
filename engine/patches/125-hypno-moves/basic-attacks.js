// Engine patch 125-hypno-moves: Hypno's basic attacks, the close combat its sheet draws (when it strikes, dashes in and dodges: patch
// 24-basic-attacks): its fists, its pendulum on its string, its feet and its head. It dodges rolled up in a ball, and runs flat out.

/** The arc of light its pendulum leaves as it swings. */
const pbHySwings = (b, f) => pbHyBurst(b, 'sway.arc', pbHyCoin(f), { k: pbHySize(f), ticks: 3, flip: Math.cos(f.ang) < 0 });

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_HY_STRIKES = [
  { anim: 'CoinJab', type: 'normal', power: 30, hits: [[1, 1, 2]] },
  { anim: 'LongJab', type: 'fighting', power: 30, hits: [[1, 1, 2.2]] },
  { anim: 'CoinSwing', type: 'normal', power: 30, hits: [[3, 1, 2]], effect: pbHySwings },
  { anim: 'HandCut', type: 'psychic', power: 30, hits: [[1, 1, 2]] },
  { anim: 'LeapSwipe', type: 'normal', power: 30, hits: [[1, 1, 2]] },
  { anim: 'LowSweep', type: 'fighting', power: 30, hits: [[1, 1, 2]] },
  { anim: 'HighKick', type: 'fighting', power: 30, hits: [[1, 1, 2.2]] },
  { anim: 'LiftedHand', type: 'normal', power: 40, hits: [[1, 1, 2.4]], up: true },
  { anim: 'FlipKick', type: 'fighting', power: 40, hits: [[2, 1, 2.4]], up: true },
  { anim: 'HeelDrop', type: 'fighting', power: 40, hits: [[2, 1, 2.2]] },
  { anim: 'AirPunch', type: 'fighting', power: 40, hits: [[4, 1, 3]], push: true },
  { anim: 'BackKick', type: 'fighting', power: 40, hits: [[1, 1, 2.6]], push: true },
  { anim: 'Vaults', type: 'normal', power: 40, hits: [[1, 1, 2.4]], push: true },
  { anim: 'Tumbles', type: 'psychic', power: 40, hits: [[3, 1, 2.6]], push: true },
  { anim: 'BrowSmash', type: 'normal', power: 40, hits: [[3, 1, 3]], push: true },
]; // prettier-ignore

PB_BASIC_ATTACKS['0097'] = {
  strikes: PB_HY_STRIKES,
  reach: 36,
  quick: { dodge: 'RollsUp', 'dash-in': 'Sprints', chase: 'Sprints' },
};
