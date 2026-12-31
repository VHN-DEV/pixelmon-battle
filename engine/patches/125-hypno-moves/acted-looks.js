// Engine patch 125-hypno-moves: Hypno's other moves are the engine's own playing, acted out in the poses of the Smash sheet
// (pbPkActing, patch 56, says how the table is read). Belly Drum, Sleep Talk and Draining Kiss stay as they are.

/** @type {Object<number, PbPkPart>} */
const PB_HY_SWAYS = { 0: ['SwaysCoin', 0, 3, 6, true] }, PB_HY_IS_BORED = { 0: ['SwaysIdly', 0, 3, 7, true] }, PB_HY_LEANS_BACK = { 0: ['LeansBack', 0, 1, 8, true] }, PB_HY_CROUCHES = { 0: ['Crouches', 0, 1, 8] }; // prettier-ignore
const PB_HY_RUNS = { 0: ['Sprints', 0, 5, 3, true] }, PB_HY_LIFTS = { 0: ['LiftsArms', 0, 3, 6] }, PB_HY_LIGHTS = { 0: ['EyesLit', 0, 1, 6], 12: ['EyesLit', 2, 3, 8, true] }, PB_HY_IS_LIT = { 0: ['EyesLit', 2, 3, 8, true] }; // prettier-ignore
const PB_HY_SHUTS_EYES = { 0: ['EyesShut', 0, 3, 7, true] }, PB_HY_POINTS = { 0: ['PointsAt', 0, 3, 5] }, PB_HY_HOLDS_BALL = { 0: ['Palms', 0, 1, 14] }, PB_HY_PUSHES = { 0: ['Palms', 2, 4, 6] }; // prettier-ignore
const PB_HY_IS_SPENT = { 0: ['Sulks', 0, 1, 9, true] };

const PB_HY_ACTS = {
  // its hands and its feet
  'Brick Break': [PB_HY_RUNS, { 0: ['HandCut', 0, 0] }, { 0: ['HandCut', 0, 0] }, { 0: ['HandCut', 1, 3, 6] }],
  'Drain Punch': [{ 0: ['LongJab', 0, 0] }, PB_HY_RUNS, { 0: ['LongJab', 1, 1], 34: ['LongJab', 2, 3, 5] }],
  'Dynamic Punch': [{ 0: ['LongJab', 0, 0] }, PB_HY_RUNS, { 0: ['LongJab', 0, 0], 3: ['LongJab', 1, 3, 6] }],
  Facade: [PB_HY_RUNS, { 0: ['CoinSwing', 0, 5, 4] }, PB_HY_RUNS],
  'Knock Off': [{ 0: ['CoinSwing', 0, 0] }, PB_HY_RUNS, { 0: ['CoinSwing', 2, 5, 4] }],
  Endeavor: [{ 0: ['Reels', 0, 2, 5] }, { 0: ['CoinJab', 1, 1] }, { 0: ['CoinJab', 2, 3, 4] }, { 0: ['LongJab', 1, 1] }, { 0: ['Reels', 0, 2, 6, true] }, PB_HY_RUNS, { 0: ['LongJab', 0, 0] }, { 0: ['LongJab', 1, 3, 5] }],
  'Low Kick': [{ 0: ['Crouches', 0, 0] }, { 0: ['LowSweep', 0, 0], 4: ['LowSweep', 1, 3, 6] }],
  'Mega Kick': { Charge: PB_HY_CROUCHES, Walk: PB_HY_RUNS, Attack: { 0: ['BackKick', 0, 0], 7: ['BackKick', 1, 5, 6] } },
  'Foul Play': [PB_HY_IS_BORED, PB_HY_RUNS, { 0: ['LowSweep', 0, 0], 3: ['LowSweep', 1, 3, 5] }, { 0: ['LeapsUp', 1, 4, 3] }],
  'Seismic Toss': [{ 0: ['LongJab', 0, 1, 5] }, { 0: ['LongJab', 1, 1] }, { 0: ['LongJab', 1, 1] }, { 0: ['HeelDrop', 0, 1, 4], 9: ['HeelDrop', 2, 3, 5] }, { 0: ['Hangs', 1, 3, 5] }],
  // its head and its body
  Headbutt: [PB_HY_CROUCHES, PB_HY_RUNS, { 0: ['BrowSmash', 0, 1, 5] }, { 0: ['BrowSmash', 2, 2] }, { 0: ['BrowSmash', 4, 6, 4] }],
  'Skull Bash': [{ 0: ['BrowSmash', 0, 2, 10] }, { 0: ['BrowSmash', 3, 3], 38: ['BrowSmash', 4, 6, 4] }],
  'Double-Edge': [PB_HY_CROUCHES, { 0: ['BrowSmash', 2, 6, 6] }],
  'Take Down': [PB_HY_CROUCHES, PB_HY_RUNS, PB_HY_RUNS, { 0: ['BrowSmash', 3, 4, 3] }, { 0: ['Reels', 0, 2, 5] }, PB_HY_RUNS],
  'Giga Impact': [{ 0: ['Crouches', 0, 1, 8], 24: ['Sprints', 0, 5, 2, true] }, { 0: ['BrowSmash', 2, 5, 5] }, PB_HY_IS_SPENT],
  Trailblaze: [PB_HY_CROUCHES, PB_HY_RUNS, { 0: ['Tumbles', 3, 7, 4] }],
  'Body Slam': { Walk: PB_HY_RUNS, Attack: { 0: ['BrowSmash', 3, 6, 5] } },
  'Body Press': [PB_HY_CROUCHES, { 0: ['Crouches', 1, 1] }, { 0: ['LeapsUp', 1, 3, 4] }, { 0: ['Hangs', 1, 3, 5], 16: ['BrowSmash', 3, 5, 6] }],
  // what it holds, and throws
  'Focus Blast': [PB_HY_HOLDS_BALL, PB_HY_PUSHES],
  Toxic: [PB_HY_HOLDS_BALL, PB_HY_PUSHES],
  'Zap Cannon': [PB_HY_HOLDS_BALL, { 0: ['Palms', 2, 2] }, { 0: ['Palms', 3, 3] }, { 0: ['Palms', 4, 4] }],
  'Hyper Beam': [PB_HY_LIFTS, { 0: ['PointsAt', 1, 3, 6, true] }, PB_HY_IS_SPENT],
  'Signal Beam': [PB_HY_POINTS],
  'Tri Attack': [PB_HY_LIFTS, PB_HY_POINTS],
  Swift: [PB_HY_IS_BORED, PB_HY_POINTS],
  'Thunder Wave': [{ 0: ['PointsAt', 0, 0] }, { 0: ['PointsAt', 1, 3, 6] }],
  'Grass Knot': [{ 0: ['PointsAt', 0, 0] }, { 0: ['PointsAt', 1, 1] }, { 0: ['PointsAt', 2, 3, 6], 12: ['SwaysCoin', 0, 3, 6, true] }],
  // its mind
  Psyshock: [PB_HY_LIFTS, { 0: ['LiftsArms', 2, 3, 8, true] }, PB_HY_POINTS],
  'Psychic Terrain': [PB_HY_SHUTS_EYES, PB_HY_LIFTS],
  'Dream Eater': [PB_HY_LIGHTS, PB_HY_IS_LIT],
  'Confuse Ray': [PB_HY_SWAYS],
  'Future Sight': [PB_HY_SHUTS_EYES],
  'Night Shade': [PB_HY_LIGHTS],
  Hex: [PB_HY_SWAYS, PB_HY_LIGHTS, PB_HY_PUSHES],
  'Trick Room': [PB_HY_SHUTS_EYES, PB_HY_LIFTS, { 0: ['LiftsArms', 2, 3, 8, true] }],
  'Scary Face': [PB_HY_CROUCHES, { 0: ['EyesLit', 0, 3, 4] }],
  // no blow
  Barrier: [PB_HY_LIFTS],
  Curse: [PB_HY_CROUCHES, { 0: ['Exults', 0, 1, 6, true] }],
  'Double Team': [PB_HY_RUNS],
  Encore: [{ 0: ['Exults', 0, 1, 6, true] }],
  Haze: [{ 0: ['LiftsArms', 0, 0] }, { 0: ['LiftsArms', 1, 3, 6] }],
  Metronome: [PB_HY_SWAYS, PB_HY_LIFTS, PB_HY_POINTS],
  'Nasty Plot': [{ 0: ['FoldsArms', 0, 3, 7, true] }, PB_HY_LEANS_BACK],
  Protect: [{ 0: ['GuardsFace', 0, 1, 6] }],
  'Rain Dance': [PB_HY_IS_BORED, PB_HY_LIFTS, { 0: ['LiftsArms', 2, 3, 8, true] }],
  'Sunny Day': [{ 0: ['LiftsArms', 0, 3, 8] }],
  Torment: [PB_HY_IS_BORED, PB_HY_LEANS_BACK],
  Wish: [PB_HY_SHUTS_EYES, PB_HY_LIFTS],
}; // prettier-ignore

/** What the sheet adds to a move, as its blow lands: (b, user, target) => void. */
const PB_HY_ADDS = {
  Headbutt: pbIvAtBlow((b, user) => {
    const { x, y } = user.pt('rh'), side = Math.cos(user.ang) < 0 ? -1 : 1; // (the way its brow came down)
    pbHyBurst(b, 'brow.arc', { x: x - side * 9 * user.scale, y: y - 9 * user.scale }, { k: pbHySize(user) * 0.8, ticks: 6, flip: side < 0 });
  }),
  'Low Kick': pbIvAtBlow((b, user, target) => pbHyBurst(b, 'foot.arc', { x: target.x, y: target.y + 1 }, { k: pbHyCovers(user, target, 16, 2), ticks: 3, flip: Math.cos(user.ang) < 0 })),
  'Dream Eater': pbIvAtBlow((b, user, target) => pbHyBurst(b, 'star.night', pbLmBody(target), { k: pbHyCovers(user, target, 40), ticks: 7 })),
}; // prettier-ignore

for (const name in PB_HY_ACTS) PB_HY_LOOKS[name] = pbZrActing(PB_HY_ACTS[name], PB_HY_ADDS[name]);
