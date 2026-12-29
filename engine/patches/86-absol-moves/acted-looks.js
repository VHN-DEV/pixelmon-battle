// Engine patch 86-absol-moves: Absol's other moves are the engine's own playing, acted out in the poses of the Smash sheet (pbPkActing,
// patch 56, says how the table is read).

/** @type {Object<number, PbPkPart>} */
const PB_AB_LOWERS = { 0: ['LowStalk', 0, 2, 5] }, PB_AB_RUNS = { 0: ['Gallop', 0, 3, 3, true] }, PB_AB_BOUNDS = { 0: ['Bound', 1, 3, 5] }, PB_AB_IS_SPENT = { 0: ['WornOut', 0, 1, 12] }; // prettier-ignore
const PB_AB_BREATHES_IN = { 0: ['LowBreath', 0, 0] }, PB_AB_BREATHES_OUT = { 0: ['LowBreath', 1, 2, 4, true] }, PB_AB_SITS = { 0: ['SitProud', 0, 3, 7] };
const PB_AB_LOOKS_UP = { 0: ['HeadHigh', 0, 2, 7] }, PB_AB_STILL_LOOKS_UP = { 0: ['HeadHigh', 2, 2] }, PB_AB_LEAPS_IN = { 0: ['LongLeap', 0, 3, 5] };
const PB_AB_CLEAVES = { 0: ['HornCleave', 3, 5, 5] }, PB_AB_TURNS = { 0: ['HornTurn', 0, 9, 3, true] };

const PB_AB_ACTS = {
  // its claws, its horn and its teeth
  Bite: [PB_AB_LOWERS, PB_AB_RUNS, PB_AB_LEAPS_IN, PB_AB_BOUNDS],
  Cut: [{ 0: ['HornCleave', 0, 1, 6] }, PB_AB_RUNS, PB_AB_RUNS, PB_AB_CLEAVES],
  'Fury Cutter': { Walk: [PB_AB_RUNS, PB_AB_BOUNDS], Double: { 0: ['PawSwipe', 2, 4, 2], 6: ['PawRake', 1, 4, 3] } },
  'Shadow Claw': [{ 0: ['PawSwipe', 0, 2, 11] }, { 0: ['PawSwipe', 3, 4, 9] }, { 0: ['PawSwipe', 4, 4] }],
  'X-Scissor': { Charge: { 0: ['HornCleave', 0, 2, 5] }, Hop: PB_AB_RUNS, Walk: PB_AB_RUNS, Attack: { 0: ['PawSwipe', 3, 4, 5], 10: ['PawRake', 1, 4, 5] } },
  Feint: [PB_AB_RUNS, PB_AB_RUNS, { 0: ['PawSwipe', 3, 4, 7] }],
  'Knock Off': [{ 0: ['HornCleave', 0, 2, 4] }, PB_AB_RUNS, { 0: ['HornCleave', 3, 5, 4] }],
  'Brutal Swing': { Hop: PB_AB_LOWERS, Swing: { 0: ['HornTurn', 0, 6, 4], 28: ['HornTurn', 0, 6, 3], 49: ['HornTurn', 7, 9, 5] } },
  'Foul Play': [PB_AB_SITS, PB_AB_RUNS, { 0: ['HornTurn', 5, 9, 3] }, PB_AB_BOUNDS],
  Retaliate: [PB_AB_LOWERS, PB_AB_RUNS, { 0: ['PawRake', 2, 4, 4] }, { 0: ['HornTurn', 5, 9, 3] }],
  Payback: { Charge: PB_AB_LOWERS, Hop: [PB_AB_RUNS, PB_AB_BOUNDS], Attack: { 0: ['HornGore', 3, 6, 3] } },
  Pursuit: [{ 0: ['LowStalk', 0, 0], 5: ['Gallop', 0, 3, 2, true], 13: ['PawSwipe', 3, 4, 8] }],
  Counter: { Charge: { 0: ['LowStalk', 0, 1, 6] }, Walk: PB_AB_RUNS, Hop: PB_AB_BOUNDS, Attack: PB_AB_CLEAVES, Swing: PB_AB_CLEAVES },
  // all of it
  Headbutt: [PB_AB_LOWERS, PB_AB_RUNS, PB_AB_RUNS, { 0: ['HornGore', 3, 6, 3] }, PB_AB_BOUNDS],
  Facade: [PB_AB_RUNS, { 0: ['HornGore', 0, 6, 2] }, PB_AB_BOUNDS],
  'Close Combat': { Walk: PB_AB_RUNS, Attack: { 0: ['PawSwipe', 1, 4, 3], 12: ['PawRake', 0, 4, 3], 27: ['HornCleave', 1, 5, 3], 42: ['PawSwipe', 0, 4, 3], 57: ['PawRake', 0, 4, 3], 72: ['HornGore', 0, 6, 3] } },
  'Play Rough': [{ 0: ['SitProud', 0, 1, 6] }, { 0: ['DodgeRoll', 0, 3, 3, true], 24: ['PawRake', 0, 4, 3], 39: ['HornTurn', 0, 9, 2], 59: ['PawSwipe', 0, 4, 3], 74: ['DodgeRoll', 0, 3, 3, true] }, PB_AB_BOUNDS, PB_AB_SITS],
  'Body Slam': { Walk: PB_AB_RUNS, Attack: { 0: ['Bound', 0, 3, 9] } },
  Bounce: [PB_AB_LOWERS, { 0: ['Bound', 0, 1, 6], 28: ['DodgeRoll', 0, 3, 3, true], 50: ['Bound', 2, 3, 8] }],
  'Double-Edge': [{ 0: ['LowStalk', 0, 2, 6], 18: ['Gallop', 0, 3, 3, true] }, { 0: ['LongLeap', 0, 3, 6] }],
  'Giga Impact': [{ 0: ['LowStalk', 0, 2, 8], 26: ['Gallop', 0, 3, 2, true] }, { 0: ['LongLeap', 0, 3, 8] }, PB_AB_IS_SPENT],
  'Quick Attack': { QuickStrike: { 0: ['Gallop', 0, 3, 2, true] } },
  Superpower: [{ 0: ['LowStalk', 0, 2, 7], 21: ['HeadHigh', 0, 2, 5] }, PB_AB_RUNS, { 0: ['HornGore', 5, 6, 8] }],
  Strength: [PB_AB_LOWERS, PB_AB_RUNS, { 0: ['StoneLift', 0, 1, 4] }, { 0: ['StoneLift', 1, 3, 9] }, { 0: ['StoneLift', 3, 5, 9] }, PB_AB_SITS],
  'Rock Smash': [{ 0: ['StoneLift', 0, 1, 14], 28: ['PawStomp', 2, 5, 5] }],
  'Double Team': [PB_AB_RUNS],
  // what it breathes
  Blizzard: [{ 0: ['LowStalk', 0, 1, 10], 22: ['LowBreath', 0, 0] }, PB_AB_BREATHES_OUT],
  'Charge Beam': [PB_AB_LOWERS, PB_AB_BREATHES_IN, PB_AB_BREATHES_OUT, PB_AB_BREATHES_OUT, PB_AB_BREATHES_IN],
  'Dark Pulse': [{ 0: ['LowStalk', 0, 1, 8], 20: ['LowBreath', 0, 0], 44: ['LowBreath', 1, 2, 4, true], 104: ['LowBreath', 0, 0] }],
  Flamethrower: [{ 0: ['LowBreath', 0, 0], 22: ['LowBreath', 1, 2, 4, true], 112: ['LowBreath', 0, 0] }],
  'Hyper Beam': [{ 0: ['LowStalk', 0, 1, 20], 40: ['LowBreath', 0, 0] }, PB_AB_BREATHES_OUT, PB_AB_IS_SPENT],
  'Shadow Ball': [PB_AB_BREATHES_IN, { 0: ['LowBreath', 1, 2, 6] }],
  Toxic: [PB_AB_BREATHES_IN, PB_AB_BREATHES_OUT],
  'Water Pulse': [{ 0: ['LowBreath', 0, 0], 26: ['LowBreath', 1, 2, 6] }],
  // what it calls up
  Hail: [{ 0: ['HornTurn', 0, 9, 3, true] }, PB_AB_LOOKS_UP],
  Hex: [PB_AB_LOWERS, PB_AB_SITS, PB_AB_LOOKS_UP],
  'Rain Dance': [{ 0: ['HeadHigh', 0, 2, 9] }, PB_AB_STILL_LOOKS_UP, PB_AB_STILL_LOOKS_UP],
  'Sunny Day': [{ 0: ['SitFront', 0, 1, 10] }], // (it turns to the viewer)
  'Rock Slide': [PB_AB_LOWERS, { 0: ['StoneLift', 0, 3, 6] }, { 0: ['StoneLift', 4, 5, 12] }],
  'Rock Tomb': [PB_AB_LOWERS, PB_AB_RUNS, PB_AB_BOUNDS, { 0: ['PawStomp', 3, 5, 4] }, PB_AB_LOOKS_UP, PB_AB_BOUNDS, PB_AB_RUNS, PB_AB_SITS],
  Sandstorm: [PB_AB_TURNS, PB_AB_LOOKS_UP],
  'Shock Wave': [{ 0: ['LowStalk', 0, 0], 6: ['HeadHigh', 1, 2, 5] }],
  Swift: [{ 0: ['HornCleave', 0, 2, 5] }, PB_AB_CLEAVES],
  Thunder: [{ 0: ['LowStalk', 0, 2, 7], 21: ['HeadHigh', 0, 2, 7] }],
  Thunderbolt: [PB_AB_LOWERS, PB_AB_LOOKS_UP, PB_AB_STILL_LOOKS_UP],
  'Thunder Wave': [PB_AB_LOWERS, PB_AB_LOOKS_UP],
  'Will-O-Wisp': [{ 0: ['LowStalk', 0, 1, 8], 26: ['HeadHigh', 0, 2, 8] }],
  // no blow
  'Calm Mind': [PB_AB_SITS],
  Curse: [{ 0: ['LowStalk', 0, 2, 9] }, PB_AB_LOOKS_UP],
  'Dream Eater': [PB_AB_LOWERS, PB_AB_LOOKS_UP],
  'Focus Energy': [{ 0: ['LowStalk', 0, 1, 8], 30: ['HeadHigh', 0, 2, 8] }],
  Protect: [{ 0: ['LowStalk', 0, 1, 6] }],
  'Swords Dance': [PB_AB_LOWERS, PB_AB_TURNS, PB_AB_LOOKS_UP],
  Torment: [PB_AB_SITS, { 0: ['PawTap', 1, 3, 5] }],
  Wish: [PB_AB_SITS, PB_AB_LOOKS_UP, PB_AB_SITS],
}; // prettier-ignore

/** The effects added to a move, by the tick of its playing they come at: the sheet's jets of fire, that are Typhlosion's too (patch 91). */
const PB_AB_ADDS = { Flamethrower: { 22: (...on) => pbTyJets('LowBreath', 90)(...on) } };
for (const [name, acts] of Object.entries(PB_AB_ACTS)) PB_AB_LOOKS[name] = pbDcActing(acts, PB_AB_ADDS[name], pbBzHasPoses(acts));
