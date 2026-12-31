// Engine patch 93-zoroark-moves: Zoroark's other moves are the engine's own playing, acted out in the poses of the Smash sheet
// (pbPkActing, patch 56, says how the table is read). Sleep Talk stays as it is: it does it asleep.

/** @type {Object<number, PbPkPart>} */
const PB_ZR_RUNS = { 0: ['SwiftRun', 0, 8, 2, true] }, PB_ZR_BLURS = { 0: ['BlurDash', 0, 1, 2, true] }, PB_ZR_CROUCHES = { 0: ['NightCall', 0, 2, 6] }; // prettier-ignore
const PB_ZR_CALLS = { 0: ['NightCall', 4, 5, 9, true] }, PB_ZR_DRAWS_BACK = { 0: ['LungeRake', 0, 0] }, PB_ZR_SNARLS = { 0: ['LungeRake', 3, 3] }; // prettier-ignore
const PB_ZR_HOLDS_ORB = { 0: ['OrbToss', 0, 0] }, PB_ZR_THROWS = { 0: ['OrbToss', 1, 2, 8] }, PB_ZR_LOOMS = { 0: ['LoomOver', 0, 1, 7, true] }, PB_ZR_BECKONS = { 0: ['Luring', 0, 1, 4, true] }; // prettier-ignore

const PB_ZR_ACTS = {
  // its claws
  'Aerial Ace': [PB_ZR_CROUCHES, { 0: ['BlurDash', 0, 1, 2, true], 12: ['LeapSlash', 1, 4, 4] }],
  Cut: [{ 0: ['LowRake', 0, 0] }, PB_ZR_RUNS, PB_ZR_RUNS, { 0: ['LowRake', 0, 3, 5] }],
  Facade: [PB_ZR_RUNS, { 0: ['LungeRake', 0, 1, 4] }, { 0: ['LungeRake', 2, 4, 5] }],
  'Feint Attack': { Charge: PB_ZR_CROUCHES, Hop: PB_ZR_BLURS, Attack: { 0: ['LungeRake', 1, 4, 4] } },
  'Knock Off': [{ 0: ['OverArcs', 0, 1, 5] }, PB_ZR_RUNS, { 0: ['OverArcs', 1, 5, 4] }],
  Payback: { Charge: { 0: ['GuardArms', 0, 1, 5] }, Hop: [{ 0: ['SlowRise', 0, 2, 2] }, { 0: ['SlowRise', 4, 5, 5] }], Attack: { 0: ['DiveRake', 0, 1, 4], 7: ['DiveRake', 2, 4, 6] } },
  Pursuit: [{ 0: ['Stalk', 0, 2, 3], 15: ['LungeRake', 1, 1], 16: ['LungeRake', 2, 4, 6] }], // (out of the shadow it sank in)
  Revenge: { Swing: [{ 0: ['Staggered', 0, 1, 6] }, { 0: ['SlySteps', 3, 4, 6] }], Walk: PB_ZR_RUNS, Attack: { 0: ['RiseRake', 0, 0], 7: ['RiseRake', 1, 6, 4] } },
  'Sucker Punch': [{ 0: ['LungeRake', 0, 1, 2] }, { 0: ['LungeRake', 2, 4, 6] }],
  'Throat Chop': [{ 0: ['RiseRake', 0, 0] }, PB_ZR_RUNS, { 0: ['RiseRake', 0, 6, 4] }],
  // its palms and its feet
  'Brick Break': [PB_ZR_RUNS, { 0: ['SlowRise', 0, 2, 6] }, { 0: ['DiveRake', 1, 1] }, { 0: ['DiveRake', 2, 3, 6], 14: ['LyingDown', 2, 2] }],
  'Foul Play': [{ 0: ['Haughty', 0, 5, 7] }, PB_ZR_RUNS, { 0: ['RoundKick', 1, 5, 3] }, { 0: ['SlySteps', 3, 4, 6] }],
  'Low Kick': [{ 0: ['SlideKick', 0, 0] }, { 0: ['SlideKick', 0, 2, 4] }],
  'Mega Kick': { Charge: { 0: ['NightCall', 0, 2, 11] }, Walk: PB_ZR_RUNS, Attack: { 0: ['RoundKick', 0, 1, 4], 8: ['RoundKick', 2, 6, 5] } },
  Retaliate: [PB_ZR_DRAWS_BACK, PB_ZR_RUNS, { 0: ['PalmJab', 0, 2, 3] }, { 0: ['RoundKick', 1, 5, 3] }],
  'Rock Smash': { Swing: { 0: ['LungeRake', 0, 0], 22: ['PalmJab', 1, 2, 6] } },
  // all of it
  'Body Slam': [{ 0: ['SlowRise', 0, 4, 6], 30: ['DiveRake', 1, 3, 5], 46: ['LyingDown', 1, 2, 8] }],
  Bounce: [{ 0: ['LyingDown', 2, 2] }, { 0: ['SlowRise', 0, 4, 6], 44: ['DiveRake', 1, 3, 6] }],
  Crunch: [{ 0: ['Stalk', 0, 2, 8] }, PB_ZR_RUNS, { 0: ['SwiftRun', 0, 8, 2, true], 14: ['LeapSlash', 1, 4, 4] }],
  Dig: [{ 0: ['SlowRise', 0, 2, 4], 12: ['DiveRake', 1, 3, 3] }, { 0: ['BodyRoll', 0, 7, 2, true] }, { 0: ['RiseRake', 1, 6, 6] }],
  'Giga Impact': [{ 0: ['NightCall', 0, 2, 8], 24: ['NightCall', 3, 5, 6] }, { 0: ['BlurDash', 0, 1, 2, true], 12: ['LyingDown', 2, 2] }],
  'Take Down': [{ 0: ['Stalk', 0, 2, 7] }, PB_ZR_RUNS, PB_ZR_RUNS, { 0: ['LeapSlash', 2, 4, 5] }, { 0: ['Staggered', 0, 3, 4] }, PB_ZR_RUNS],
  'U-turn': [{ 0: ['SlowRise', 0, 0] }, PB_ZR_BLURS, { 0: ['LightLeap', 0, 3, 5], 20: ['SwiftRun', 0, 8, 2, true] }],
  // out of its mouth, and out of its hands
  'Hyper Beam': [{ 0: ['NightCall', 0, 2, 12], 36: ['NightCall', 3, 3], 78: ['LungeRake', 2, 2] }, PB_ZR_SNARLS],
  'Hyper Voice': [PB_ZR_CROUCHES, PB_ZR_SNARLS],
  'Shadow Ball': [PB_ZR_HOLDS_ORB, PB_ZR_THROWS],
  'Sludge Bomb': [PB_ZR_HOLDS_ORB, PB_ZR_THROWS],
  'Focus Blast': [PB_ZR_HOLDS_ORB, PB_ZR_THROWS],
  Toxic: [PB_ZR_HOLDS_ORB, PB_ZR_THROWS],
  // it calls it
  'Night Daze': [{ 0: ['NightCall', 0, 2, 9] }, { 0: ['NightCall', 3, 4, 6] }, { 0: ['NightCall', 2, 2], 6: ['NightCall', 4, 5, 8] }],
  'Confuse Ray': [{ 0: ['NightCall', 0, 3, 7], 28: ['NightCall', 4, 5, 10, true] }],
  Extrasensory: [{ 0: ['NightCall', 0, 3, 6] }, PB_ZR_CALLS],
  Hex: [PB_ZR_CROUCHES, { 0: ['NightCall', 3, 3], 6: ['NightCall', 4, 5, 9, true] }, { 0: ['NightCall', 5, 7, 8] }],
  'Pain Split': [{ 0: ['Staggered', 0, 1, 8] }, { 0: ['NightCall', 3, 5, 8] }],
  Psychic: [{ 0: ['NightCall', 0, 5, 6] }, PB_ZR_CALLS],
  Swift: [{ 0: ['NightCall', 0, 3, 3] }, PB_ZR_CALLS],
  'Sunny Day': [{ 0: ['ArmHigh', 0, 0], 16: ['ArmHigh', 1, 2, 10, true] }],
  'Grass Knot': [{ 0: ['ArmHigh', 0, 0] }, { 0: ['LowSwipe', 2, 3, 4] }, { 0: ['LowSwipe', 3, 5, 8] }],
  // no blow
  Agility: [{ 0: ['LungeRake', 0, 0], 14: ['BlurDash', 0, 1, 2, true] }],
  'Calm Mind': [{ 0: ['Luring', 0, 0] }],
  'Double Team': [PB_ZR_RUNS],
  Encore: [{ 0: ['SlySteps', 0, 4, 4, true] }],
  'Fake Tears': [{ 0: ['LyingDown', 0, 1, 8] }, PB_ZR_BECKONS],
  'Nasty Plot': [{ 0: ['ArmsFolded', 0, 1, 8, true] }, PB_ZR_LOOMS],
  'Night Shade': [{ 0: ['NightCall', 0, 3, 8], 32: ['LoomOver', 0, 1, 10, true] }],
  Protect: [{ 0: ['GuardArms', 0, 1, 5] }],
  'Scary Face': [PB_ZR_CROUCHES, PB_ZR_LOOMS],
  Substitute: [{ 0: ['NightCall', 0, 3, 6] }],
  'Swords Dance': [{ 0: ['GuardArms', 0, 2, 5] }, { 0: ['RoundKick', 0, 6, 3, true] }, { 0: ['ArmsFolded', 0, 1, 10, true] }],
  Torment: [{ 0: ['Haughty', 0, 3, 5] }, PB_ZR_BECKONS],
}; // prettier-ignore

/** The effects added to a move, by the tick of its playing they come at: (b, user, target) => void. */
const PB_ZR_ADDS = {
  'Night Daze': { 4: pbZrNightGathers, 47: pbZrNightBursts },
  Substitute: { 27: (b, user) => user.subProxy && pbZrPuff(b, { x: user.subProxy.x, y: user.subProxy.y - 8 }, user) },
};

/** A move acted out as `acts` say, with what `adds` says added: as a blur (its pose of that name) it points the way it moves. */
function pbZrActing(acts, adds, blur = 'BlurDash') {
  const acted = pbDcActing(acts, adds, pbBzHasPoses(acts));
  function* look(b, user, target, move, helpers) {
    const run = acted(b, user, target, move, helpers);
    let { x, y, ang: way } = user;
    try {
      for (let i = 0; !run.next().done; i++) {
        const dx = user.x - x, dy = user.y - y;
        if (Math.hypot(dx, dy) > 0.5) way = Math.atan2(dy, dx);
        ({ x, y } = user);
        if (user.anim === blur) pbZrBlurs(user, way, Math.floor(i / 2), blur);
        yield;
      }
    } finally {
      run.return();
      user.tilt = 0;
    }
  }
  look.pbOwnSize = false;
  return look;
}
for (const name in PB_ZR_ACTS) PB_ZR_LOOKS[name] = pbZrActing(PB_ZR_ACTS[name], PB_ZR_ADDS[name]);
