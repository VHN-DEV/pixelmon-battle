// Engine patch 109-luxray-moves: Luxray's other moves are the engine's own playing, acted out in the poses of the Smash sheet
// (pbPkActing, patch 56, says how the table is read), one with an effect added. Sleep Talk stays as it is: it does that asleep.

/** @type {Object<number, PbPkPart>} */
const PB_LX_RUNS = { 0: ['PadRun', 0, 6, 2, true] }, PB_LX_CROUCHES = { 0: ['Crouches', 0, 1, 6, true] }, PB_LX_BRACES = { 0: ['Skids', 0, 1, 4, true] }; // prettier-ignore
/** It lowers its head, as long as `ticks` a frame. */
const pbLxLowers = (ticks) => ({ 0: ['HeadDown', 0, 2, ticks] });
/** It opens its jaws, leaps at the foe, and bites (as the engine plays its three bites). */
const PB_LX_BITES = [{ 0: ['FangBite', 0, 1, 12] }, { 0: ['FangBite', 2, 2] }, { 0: ['FangBite', 3, 6, 7] }];

const PB_LX_ACTS = {
  // its jaws
  Bite: [{ 0: ['JawBite', 0, 1, 7] }, { 0: ['LeapsUp', 1, 3, 5] }, { 0: ['JawBite', 2, 5, 7] }, { 0: ['LeapsUp', 1, 3, 5] }],
  Crunch: [PB_LX_CROUCHES, { 0: ['FangBite', 0, 1, 2] }, { 0: ['FangBite', 1, 1] }, { 0: ['FangBite', 1, 2, 9], 17: ['FangBite', 3, 6, 8] }],
  'Fire Fang': PB_LX_BITES,
  'Ice Fang': PB_LX_BITES,
  'Thunder Fang': PB_LX_BITES,
  'Psychic Fangs': PB_LX_BITES,
  // its head and its body
  'Body Slam': [{ 0: ['Crouches', 0, 1, 6], 12: ['LeapsUp', 1, 3, 6], 31: ['LongPounce', 1, 1], 40: ['LongPounce', 2, 5, 9] }],
  'Double-Edge': [pbLxLowers(10), { 0: ['SkullBash', 0, 0], 9: ['SkullBash', 1, 5, 8] }],
  Facade: [PB_LX_RUNS, { 0: ['SkullBash', 0, 0] }, { 0: ['SkullBash', 1, 5, 7] }],
  'Giga Impact': [pbLxLowers(15), { 0: ['SkullBash', 0, 0], 7: ['SkullBash', 1, 5, 7] }],
  Headbutt: [{ 0: ['LeapsUp', 0, 1, 5] }, { 0: ['LeapsUp', 1, 2, 5] }, { 0: ['LeapsUp', 1, 2, 5] }, { 0: ['SkullBash', 0, 0] }, { 0: ['SkullBash', 1, 5, 4] }],
  Strength: { Shoot: [pbLxLowers(4), { 0: ['ButtUp', 0, 0], 8: ['ButtUp', 1, 2, 8] }, { 0: ['ButtUp', 0, 0], 6: ['ButtUp', 1, 5, 6] }], Walk: PB_LX_RUNS, Attack: { 0: ['HeadDown', 1, 2, 4] }, Double: { 0: ['Lands', 2, 4, 5] } },
  Superpower: [pbLxLowers(12), { 0: ['LeapsUp', 1, 3, 6] }, { 0: ['LongPounce', 2, 5, 8] }],
  Tackle: [PB_LX_CROUCHES, { 0: ['SkullBash', 0, 1, 4] }, { 0: ['SkullBash', 1, 5, 5] }],
  'Take Down': [pbLxLowers(7), PB_LX_RUNS, PB_LX_RUNS, { 0: ['SkullBash', 1, 5, 4] }, { 0: ['Winces', 0, 2, 4] }, { 0: ['Lands', 0, 4, 6] }],
  Trailblaze: [PB_LX_CROUCHES, PB_LX_RUNS, { 0: ['SkullBash', 1, 5, 4] }],
  'Quick Attack': [{ 0: ['DartPast', 0, 1, 5], 10: ['Streaks', 0, 3, 2, true], 23: ['DartPast', 4, 7, 5] }],
  // its paws and its tail
  'Double Kick': [PB_LX_RUNS, PB_LX_RUNS, { 0: ['PounceKicks', 1, 3, 2], 6: ['PounceKicks', 4, 7, 4], 24: ['HindStamp', 0, 1, 4], 31: ['HindStamp', 2, 3, 10] }, { 0: ['Lands', 2, 4, 4] }],
  'Fury Cutter': [PB_LX_RUNS, { 0: ['LowPaw', 1, 1] }, { 0: ['LowPaw', 2, 4, 3] }, { 0: ['HighPaw', 3, 3] }, { 0: ['HighPaw', 4, 6, 4] }, PB_LX_RUNS],
  'Night Slash': [PB_LX_CROUCHES, { 0: ['HighPaw', 3, 3], 2: ['HighPaw', 4, 6, 6] }],
  'Throat Chop': [{ 0: ['HighPaw', 0, 1, 9] }, PB_LX_RUNS, { 0: ['HighPaw', 3, 3], 4: ['HighPaw', 4, 6, 7] }],
  'Play Rough': { Attack: [{ 0: ['LongPounce', 0, 1, 7] }, { 0: ['RearStamp', 2, 7, 3] }], Hop: { 0: ['TumbleClaw', 0, 6, 3, true] }, Shake: { 0: ['Lands', 0, 4, 4] } },
  'Iron Tail': [PB_LX_CROUCHES, { 0: ['PadRun', 0, 6, 2, true], 9: ['SteelTail', 0, 2, 3], 20: ['SteelTail', 3, 7, 6] }],
  Swift: [{ 0: ['TailLifts', 0, 3, 3] }, { 0: ['TailSweep', 0, 0], 8: ['TailSweep', 1, 5, 4, true] }],
  // lightning and other rays
  'Charge Beam': [{ 0: ['Braces', 0, 0] }, { 0: ['Braces', 0, 1, 16] }, { 0: ['Braces', 2, 2] }, { 0: ['Braces', 2, 2] }, { 0: ['Braces', 0, 1, 6] }],
  'Hyper Beam': [PB_LX_BRACES, PB_LX_BRACES],
  'Signal Beam': [PB_LX_CROUCHES, PB_LX_BRACES],
  Toxic: [PB_LX_CROUCHES, PB_LX_BRACES],
  'Volt Switch': [{ 0: ['Crouches', 0, 1, 6], 12: ['BoltToss', 2, 7, 5] }, { 0: ['DartPast', 0, 1, 3], 5: ['Streaks', 0, 3, 2, true] }, { 0: ['Lands', 0, 4, 3] }],
  // no blow
  Agility: [{ 0: ['Crouches', 0, 1, 7], 14: ['Streaks', 0, 3, 2, true] }],
  'Confuse Ray': [{ 0: ['HeadHigh', 0, 1, 6], 12: ['Howls', 0, 5, 8] }],
  'Double Team': [PB_LX_RUNS],
  'Electric Terrain': [pbLxLowers(9), { 0: ['Howls', 1, 5, 4] }],
  'Fake Tears': [{ 0: ['LiesLow', 0, 3, 7] }, { 0: ['GetsUp', 0, 2, 5] }],
  Howl: [{ 0: ['Howls', 0, 1, 6] }, { 0: ['Howls', 2, 5, 9] }],
  'Light Screen': [{ 0: ['BoltToss', 0, 7, 8] }],
  'Magnet Rise': [{ 0: ['Braces', 0, 2, 6], 18: ['AirBraced', 0, 1, 10, true] }],
  Protect: [{ 0: ['Guards', 0, 1, 10, true] }],
  'Rain Dance': [pbLxLowers(13), { 0: ['Howls', 1, 4, 8] }, { 0: ['Howls', 4, 5, 12] }],
  'Scary Face': [PB_LX_CROUCHES, { 0: ['Howls', 2, 5, 4] }],
  'Sunny Day': [{ 0: ['Howls', 0, 2, 9], 27: ['Howls', 3, 4, 9, true] }],
}; // prettier-ignore

/** The sheet's dark whirl twists up round the target as the claws cut it. */
const pbLxDarkWhirl = pbTkAtBlow((b, user, target) => {
  const { x, y, z, bodyH, radius } = target;
  pbLxBurst(b, 'swirl.dark', { x, y: y - z + 3 }, { k: Math.max((bodyH * 1.2) / 70, (radius * 2.4) / 62), ticks: 3 });
});
/** The effects added to a move, by the tick of its playing they come at: (b, user, target) => void. */
const PB_LX_ADDS = { 'Night Slash': pbLxDarkWhirl };

for (const name in PB_LX_ACTS) PB_LX_LOOKS[name] = pbZrActing(PB_LX_ACTS[name], PB_LX_ADDS[name], 'Streaks');
