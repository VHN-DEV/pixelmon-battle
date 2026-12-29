// Engine patch 90-weather-trio-poses: Primal Groudon and Primal Kyogre strike and breathe in the poses of Jhony Ryu's sheets
// (tools/sprites/weather-trio-poses.js), which patch 25-sheet-art adds to their own: Groudon rears up, an arm flung back or both up, and
// comes down on all fours, its jaws open; Kyogre's fins fold up and beat down, and it bellows. Every move stays the engine's own playing,
// acted out in them (pbPkActing, patch 56, says how the tables are read). Listed are only the moves that look better so, old beside new
// (docs/smash/tools/so-chieu.js): those it stood still in, or struck too early or late in. In the others PMD's own poses are as good or
// better; Hyper Beam and Solar Beam out of Groudon's low jaws would also start past a foe close by, and miss it.
// Groudon and Kyogre have the same moves, but not the poses: they go on as before.

/** @type {Object<number, PbPkPart>}  Groudon's */
const PB_WT_BREATHES = { 0: ['LowRoar', 2, 3, 4, true] }, PB_WT_SLAMS = { 0: ['QuakeSlam', 3, 4] };
const PB_WT_REELS = { 0: ['ClawCrash', 1, 1] }, PB_WT_CLAWS = { 0: ['ClawCrash', 2, 3] };
/** It rears up in so many ticks, or breathes in. */
const pbWtRears = (ticks) => ({ 0: ['QuakeSlam', 0, 2, Math.ceil(ticks / 3)] }), pbWtBreathesIn = (ticks) => ({ 0: ['LowRoar', 0, 1, Math.ceil(ticks / 2)] });

const PB_WT_GROUDON_ACTS = {
  // both arms down on the ground
  'Precipice Blades': [{ 0: ['QuakeSlam', 0, 2, 12], 38: ['QuakeSlam', 3, 4], 150: ['QuakeSlam', 5, 5] }],
  Earthquake: [{ 0: ['QuakeSlam', 0, 2, 14], 44: ['QuakeSlam', 3, 4] }],
  'Stomping Tantrum': [{ 0: ['QuakeSlam', 0, 2, 4], 12: ['QuakeSlam', 3, 4], 22: ['QuakeSlam', 0, 2, 4], 40: ['QuakeSlam', 3, 4] }, PB_WT_SLAMS],
  'Stone Edge': [pbWtRears(34), PB_WT_SLAMS],
  'Rock Slide': [pbWtRears(18), PB_WT_SLAMS, PB_WT_BREATHES],
  // its claws and its fist
  'Metal Claw': [PB_WT_REELS, PB_WT_REELS, PB_WT_CLAWS],
  'Fire Punch': [{ ...PB_WT_REELS, 19: PB_WT_CLAWS[0] }],
  // its jaws
  'Fire Fang': [pbWtBreathesIn(26), { 0: ['LowRoar', 2, 2] }, PB_WT_BREATHES],
  'Scary Face': [pbWtBreathesIn(18), PB_WT_BREATHES],
  Flamethrower: [{ 0: ['LowRoar', 0, 1, 5], 10: ['LowRoar', 2, 3, 4, true] }],
}; // prettier-ignore

/** @type {Object<number, PbPkPart>}  Kyogre's */
const PB_WT_CALLS = { 0: ['Bellow', 0, 2, 14], 42: ['Bellow', 3, 4, 4, true] }, PB_WT_SURGES = { 0: ['FinSurge', 0, 3, 3, true] }, PB_WT_BEATS = { 0: ['FinCrash', 3, 5, 7] };

const PB_WT_KYOGRE_ACTS = {
  // what it calls up
  'Origin Pulse': [PB_WT_CALLS],
  'Water Spout': [PB_WT_CALLS],
  'Muddy Water': [{ 0: ['FinCrash', 0, 2, 16] }, PB_WT_BEATS],
  // blows
  Waterfall: [PB_WT_SURGES, PB_WT_BEATS],
  Liquidation: [{ 0: ['FinCrash', 1, 2, 6] }, PB_WT_SURGES, PB_WT_BEATS],
  'Body Slam': [{ 0: ['FinCrash', 1, 2, 10], 36: ['FinCrash', 3, 5, 8] }],
}; // prettier-ignore

/** Their looks of moves, by the moves' names (PB_OWN_LOOKS, patch 54). */
const pbWtLooks = (acts) => Object.fromEntries(Object.entries(acts).map(([name, own]) => [name, pbPkActing(own, pbBzHasPoses(own))]));
PB_OWN_LOOKS['0383'] = PB_OWN_LOOKS['0383p'] = pbWtLooks(PB_WT_GROUDON_ACTS);
PB_OWN_LOOKS['0382'] = PB_OWN_LOOKS['0382p'] = pbWtLooks(PB_WT_KYOGRE_ACTS);
