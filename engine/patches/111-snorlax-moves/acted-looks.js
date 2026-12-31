// Engine patch 111-snorlax-moves: Snorlax's other moves are the engine's own playing, acted out in the poses of the Smash sheet
// (pbPkActing, patch 56, says how the table is read). High Horsepower, that the engine drew for Snorlax itself, Belly Drum and Sleep
// Talk stay as they are.

/** @type {Object<number, PbPkPart>} */
const PB_SX_RUNS = { 0: ['HeavyRun', 0, 3, 3, true] }, PB_SX_SHOULDERS = { 0: ['ShoulderRun', 1, 4, 3, true] }; // prettier-ignore
const PB_SX_CROUCHES = { 0: ['SitsDown', 0, 1, 8] }, PB_SX_BRACES = { 0: ['Braces', 0, 1, 8] }, PB_SX_ROARS = { 0: ['BothPalms', 0, 0] }; // prettier-ignore
const PB_SX_CHEERS = { 0: ['Cheers', 1, 4, 5, true] }, PB_SX_GUARDS = { 0: ['Guards', 0, 1, 10, true] }, PB_SX_GETS_UP = { 0: ['GetsUp', 0, 1, 7] }; // prettier-ignore
/** It draws back its fist, and `ticks` after it throws it, strikes. */
const PB_SX_FIST_BACK = { 0: ['LongPush', 0, 0] };
const pbSxPunches = (ticks) => ({ 0: ['LongPush', 1, 1], [ticks]: ['LongPush', 2, 3, 9] });
/** It throws its belly at the foe. */
const PB_SX_BELLY = { 0: ['BellyBump', 2, 4, 7] };
/** It breathes out a ray, a stream, a cry. */
const PB_SX_BREATHES = [PB_SX_BRACES, PB_SX_ROARS, PB_SX_ROARS, PB_SX_ROARS, PB_SX_ROARS];

const PB_SX_ACTS = {
  // its fists and paws
  'Brick Break': [PB_SX_RUNS, { 0: ['PalmSlap', 0, 0] }, { 0: ['PalmSlap', 0, 0] }, { 0: ['PalmSlap', 1, 3, 9] }],
  'Dynamic Punch': [PB_SX_FIST_BACK, PB_SX_SHOULDERS, pbSxPunches(4)],
  'Fire Punch': [{ 0: ['LongPush', 0, 0], 23: ['LongPush', 1, 3, 8] }],
  'Focus Punch': [PB_SX_CROUCHES, PB_SX_SHOULDERS, pbSxPunches(4), PB_SX_GETS_UP],
  'Hammer Arm': [PB_SX_CROUCHES, PB_SX_RUNS, { 0: ['ReachesUp', 0, 1, 8] }, { 0: ['SitsDown', 3, 3], 5: ['SitsDown', 4, 8, 9] }],
  'Ice Punch': [PB_SX_FIST_BACK, PB_SX_SHOULDERS, PB_SX_FIST_BACK, pbSxPunches(4)],
  'Pay Day': [{ 0: ['BothPalms', 0, 1, 10] }, { 0: ['BothPalms', 1, 1], 10: ['BothPalms', 2, 3, 8] }, { 0: ['LeansBack', 0, 1, 6, true] }],
  Pursuit: [{ 0: ['ShoulderRun', 0, 4, 3], 15: ['PalmSlap', 1, 3, 9] }],
  Retaliate: [{ 0: ['Rages', 0, 0] }, PB_SX_SHOULDERS, pbSxPunches(2), { 0: ['FlyingKick', 0, 0], 2: ['FlyingKick', 1, 3, 9] }],
  'Rock Smash': [PB_SX_FIST_BACK, PB_SX_FIST_BACK, pbSxPunches(5), { 0: ['LongPush', 2, 3, 12] }],
  'Smack Down': [PB_SX_FIST_BACK, { 0: ['Grabs', 1, 1] }, { 0: ['BothPalms', 2, 3, 8] }],
  'Thunder Punch': [PB_SX_FIST_BACK, PB_SX_SHOULDERS, pbSxPunches(1)],
  // its jaws
  Bite: [PB_SX_CROUCHES, { 0: ['ShoulderRun', 1, 4, 3, true], 15: ['Grabs', 0, 1, 5], 26: ['Gulps', 0, 3, 5] }],
  Crunch: [PB_SX_BRACES, PB_SX_SHOULDERS, PB_SX_SHOULDERS, { 0: ['ShoulderRun', 1, 4, 3, true], 15: ['Grabs', 0, 1, 5], 26: ['Gulps', 0, 3, 8] }],
  Lick: { Charge: PB_SX_BRACES, Walk: PB_SX_RUNS, Attack: PB_SX_ROARS },
  // its head, its shoulder and its belly
  'Body Press': [PB_SX_CROUCHES, PB_SX_CROUCHES, { 0: ['LeapsHigh', 0, 1, 6] }, { 0: ['BellyFlop', 1, 3, 7], 22: ['BellyFlop', 4, 4] }, { 0: ['BellyFlop', 4, 5, 10], 20: ['GetsUp', 0, 1, 7] }],
  'Double-Edge': [PB_SX_CROUCHES, { 0: ['ShoulderRun', 1, 4, 2], 7: ['BellyBump', 2, 4, 8] }, { 0: ['Winces', 0, 1, 6] }, PB_SX_GETS_UP],
  Facade: [PB_SX_RUNS, PB_SX_SHOULDERS, { 0: ['BellyBump', 2, 4, 9] }],
  'Giga Impact': [{ 0: ['Rages', 0, 0] }, { 0: ['ShoulderRun', 1, 4, 2], 6: ['BellyBump', 2, 4, 8] }, { 0: ['BellyBump', 5, 6, 12, true] }, PB_SX_GETS_UP],
  Headbutt: [PB_SX_CROUCHES, PB_SX_SHOULDERS, { 0: ['BellyFlop', 1, 2, 4], 14: ['BellyFlop', 3, 3] }],
  'Heat Crash': [{ 0: ['SquatsLow', 0, 2, 9] }, { 0: ['LeapsHigh', 0, 3, 4], 16: ['FallsBelly', 0, 2, 4] }, { 0: ['LandsFlat', 0, 6, 7] }],
  'Iron Head': [PB_SX_CROUCHES, { 0: ['BellyFlop', 1, 3, 10] }],
  'Skull Bash': [PB_SX_GUARDS, { 0: ['BellyFlop', 1, 2, 4], 10: ['BellyFlop', 3, 5, 8] }],
  Superpower: [{ 0: ['Rages', 0, 2, 12] }, { 0: ['LeapsHigh', 0, 3, 4], 16: ['FallsBelly', 0, 2, 3] }, { 0: ['SitsDown', 4, 8, 7] }],
  Tackle: [PB_SX_CROUCHES, { 0: ['ShoulderRun', 1, 4, 2] }, PB_SX_BELLY],
  'Take Down': [PB_SX_CROUCHES, PB_SX_SHOULDERS, PB_SX_SHOULDERS, PB_SX_BELLY, { 0: ['Winces', 0, 1, 6] }, PB_SX_GETS_UP],
  Trailblaze: [PB_SX_CROUCHES, PB_SX_RUNS, PB_SX_BELLY],
  'Wild Charge': [PB_SX_CROUCHES, { 0: ['ShoulderRun', 1, 4, 3, true], 13: ['BellyBump', 2, 4, 9] }, PB_SX_GETS_UP, { 0: ['Winces', 0, 1, 6] }],
  'Zen Headbutt': [PB_SX_BRACES, { 0: ['ShoulderRun', 1, 4, 3], 9: ['BellyFlop', 1, 2, 5], 22: ['BellyFlop', 3, 3] }],
  // all its weight
  'Darkest Lariat': { Charge: { 0: ['SitsDown', 5, 8, 7] } }, // (it whirls round upright, as PMD draws it)
  Dig: [{ 0: ['JumpsUp', 0, 2, 7] }, { 0: ['Tumble', 0, 3, 2, true] }, { 0: ['ReachesUp', 1, 4, 10] }],
  Earthquake: [{ 0: ['SitsDown', 0, 1, 4], 8: ['SitsDown', 2, 3, 8], 24: ['SitsDown', 4, 6, 6] }, { 0: ['SitsDown', 1, 1], 6: ['SitsDown', 2, 3, 16], 34: ['SitsDown', 4, 8, 7] }],
  'Heavy Slam': [PB_SX_RUNS, { 0: ['LeapsHigh', 0, 3, 8], 34: ['FallsBelly', 0, 2, 6], 51: ['LandsFlat', 0, 6, 9] }],
  Outrage: { Shoot: { 0: ['Rages', 0, 2, 12] }, Walk: PB_SX_SHOULDERS, Attack: [{ 0: ['PalmSlap', 1, 3, 4] }, { 0: ['Tread', 1, 5, 3] }], Swing: { 0: ['Windmill', 0, 8, 3] } },
  'Rock Climb': [PB_SX_CROUCHES, PB_SX_SHOULDERS, { 0: ['LeapsHigh', 0, 1, 4] }, { 0: ['BellyFlop', 2, 2] }, { 0: ['BellyFlop', 3, 3] }, { 0: ['BellyFlop', 4, 5, 10] }],
  'Rock Slide': [PB_SX_CROUCHES, { 0: ['ReachesUp', 0, 1, 12] }, { 0: ['Stamp', 1, 5, 4] }],
  'Rock Tomb': [{ 0: ['JumpsUp', 0, 4, 2] }, PB_SX_RUNS, { 0: ['LeapsHigh', 0, 0] }, { 0: ['LeapsHigh', 1, 3, 4] }, { 0: ['SitsDown', 4, 8, 8] }, { 0: ['JumpsUp', 0, 4, 2] }, PB_SX_RUNS, PB_SX_GETS_UP],
  Sandstorm: [{ 0: ['Windmill', 0, 7, 3, true] }, { 0: ['Windmill', 0, 7, 3, true] }],
  'Seismic Toss': [{ 0: ['Grabs', 0, 0] }, { 0: ['Squeeze', 1, 5, 5, true] }, { 0: ['LeapsHigh', 0, 1, 8] }, { 0: ['ThrowsUp', 2, 5, 8] }, PB_SX_GETS_UP],
  'Stomping Tantrum': [{ 0: ['Tread', 0, 1, 4], 8: ['Tread', 2, 5, 3], 20: ['Stamp', 0, 1, 4], 28: ['Stamp', 2, 5, 3] }, { 0: ['SitsDown', 4, 8, 5] }],
  Strength: { Shoot: [{ 0: ['Grabs', 0, 1, 5] }, { 0: ['ReachesUp', 0, 1, 5], 10: ['Cheers', 1, 2, 9, true], 40: ['BothPalms', 1, 3, 9] }], Walk: PB_SX_RUNS, Attack: { 0: ['Grabs', 0, 1, 4] }, Double: { 0: ['LeansBack', 0, 1, 7, true] } },
  Explosion: [{ 0: ['Guards', 0, 1, 7, true], 44: ['Rages', 0, 1, 4, true] }],
  'Self-Destruct': [{ 0: ['Guards', 0, 1, 9, true], 72: ['Rages', 0, 1, 4, true] }],
  // out of its mouth
  Blizzard: PB_SX_BREATHES,
  'Bubble Beam': PB_SX_BREATHES,
  'Fire Blast': PB_SX_BREATHES,
  Flamethrower: [{ 0: ['Braces', 0, 1, 11], 22: ['BothPalms', 0, 0] }],
  'Hydro Pump': PB_SX_BREATHES,
  'Hyper Beam': [PB_SX_BRACES, PB_SX_ROARS, { 0: ['Nods', 0, 4, 14, true] }, PB_SX_GETS_UP],
  'Hyper Voice': [PB_SX_BRACES, PB_SX_ROARS],
  'Ice Beam': PB_SX_BREATHES,
  'Icy Wind': PB_SX_BREATHES,
  'Seed Bomb': PB_SX_BREATHES,
  'Solar Beam': PB_SX_BREATHES,
  Toxic: PB_SX_BREATHES,
  'Water Gun': PB_SX_BREATHES,
  'Water Pulse': [{ 0: ['Grabs', 1, 1], 27: ['BothPalms', 2, 3, 14] }],
  'Zap Cannon': PB_SX_BREATHES,
  // between its paws, or called up
  'Focus Blast': [{ 0: ['Grabs', 1, 1] }, { 0: ['BothPalms', 2, 3, 12] }],
  'Gunk Shot': [{ 0: ['Grabs', 1, 1] }, { 0: ['BothPalms', 2, 2] }, { 0: ['BothPalms', 2, 3, 8] }],
  'Shadow Ball': [{ 0: ['Grabs', 1, 1] }, { 0: ['BothPalms', 2, 3, 14] }],
  Psychic: [{ 0: ['Cheers', 0, 1, 12] }, { 0: ['BothPalms', 1, 3, 9] }],
  'Shock Wave': [{ 0: ['Guards', 0, 1, 5] }, { 0: ['BothPalms', 2, 3, 12] }],
  Surf: [{ 0: ['Cheers', 0, 0], 12: ['Cheers', 1, 4, 6, true] }, { 0: ['FallsBelly', 0, 1, 8, true] }],
  Thunder: [{ 0: ['Cheers', 0, 0], 14: ['Cheers', 1, 4, 6, true] }],
  Thunderbolt: [PB_SX_GUARDS, { 0: ['BothPalms', 1, 2, 8] }, { 0: ['BothPalms', 2, 2] }],
  Whirlpool: [{ 0: ['Cheers', 0, 0] }, { 0: ['Cheers', 1, 4, 3] }, { 0: ['Cheers', 1, 4, 6, true] }],
  // no blow
  Charm: [{ 0: ['LeansBack', 0, 1, 6, true] }, { 0: ['Nods', 0, 4, 6] }],
  Counter: { Charge: PB_SX_GUARDS, Walk: PB_SX_SHOULDERS, Hop: PB_SX_SHOULDERS, Attack: PB_SX_BELLY, Swing: PB_SX_BELLY }, // (once hit: until then it waits in its guard, patch 124)
  Curse: [{ 0: ['Rages', 0, 0] }, { 0: ['Stamp', 0, 5, 7] }],
  'Double Team': [PB_SX_RUNS],
  Encore: [PB_SX_CHEERS],
  Metronome: [{ 0: ['LeansBack', 0, 1, 8, true] }, { 0: ['Grabs', 3, 4, 8, true] }, PB_SX_CHEERS],
  Protect: [PB_SX_GUARDS],
  'Rain Dance': [{ 0: ['Cheers', 0, 0] }, PB_SX_CHEERS, PB_SX_CHEERS],
  Reflect: [{ 0: ['BothPalms', 0, 1, 10], 20: ['BothPalms', 2, 2] }],
  Refresh: [{ 0: ['LeansBack', 0, 1, 6, true] }],
  Stockpile: [{ 0: ['Gulps', 0, 3, 6, true] }],
  'Sunny Day': [{ 0: ['Cheers', 0, 0], 14: ['Cheers', 1, 4, 8, true] }],
}; // prettier-ignore

for (const name in PB_SX_ACTS) PB_SX_LOOKS[name] = pbZrActing(PB_SX_ACTS[name], undefined, '');
