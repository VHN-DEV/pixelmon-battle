// Engine patch 122-sceptile-moves: Sceptile's other moves are the engine's own playing, acted out in the poses of the sheet (pbPkActing,
// patch 56, says how the table is read). Sleep Talk stays as it is: it does that asleep.

/** @type {Object<number, PbPkPart>} */
const PB_SQ_SPRINTS = { 0: ['Sprints', 0, 5, 2, true] }, PB_SQ_DUCKS = { 0: ['Ducks', 0, 1, 5] }, PB_SQ_LEAPS = { 0: ['LeapsUp', 0, 2, 3] }, PB_SQ_LANDS = { 0: ['Lands', 0, 1, 6] }, PB_SQ_HONES = { 0: ['HonesBlades', 0, 3, 5] }, PB_SQ_STANDS = { 0: ['SquaresUp', 0, 3, 7] }, PB_SQ_GATHERS = { 0: ['DrawsSun', 0, 3, 7] }, PB_SQ_CASTS = { 0: ['CastsSeeds', 0, 1, 3], 6: ['CastsSeeds', 2, 3, 8] }; // prettier-ignore
/** It breathes, or looses what it has gathered, leaning into it. */
const PB_SQ_ROARS = {
  0: ['SpreadsArms', 0, 0],
  4: ['SpreadsArms', 1, 2, 5, true],
};

const PB_SQ_ACTS = {
  // the leaves on its forearms
  'Aerial Ace': [{ 0: ['HonesBlades', 0, 3, 4] }, { 0: ['DashesIn', 0, 2, 3], 9: ['Blurs', 0, 1, 3], 15: ['LungeCut', 2, 3, 9] }],
  'Brick Break': [PB_SQ_SPRINTS, { 0: ['BladeChop', 0, 0] }, { 0: ['BladeChop', 1, 1] }, { 0: ['BladeChop', 2, 3, 12] }],
  'Cross Poison': [{ 0: ['HonesBlades', 0, 3, 4] }, { 0: ['LungeCut', 0, 3, 4], 32: ['RiseBlade', 0, 1, 4], 40: ['RiseBlade', 2, 6, 5] }],
  Cut: [{ 0: ['BackBlade', 0, 0] }, { 0: ['BackBlade', 1, 1] }, { 0: ['BackBlade', 2, 2] }, { 0: ['BackBlade', 2, 2], 4: ['BackBlade', 3, 5, 8] }],
  'Fury Cutter': [PB_SQ_SPRINTS, { 0: ['LungeCut', 1, 1] }, { 0: ['LungeCut', 2, 3, 3] }, { 0: ['BladeChop', 1, 1] }, { 0: ['BladeChop', 2, 3, 5] }, PB_SQ_LANDS],
  'Night Slash': [{ 0: ['HonesBlades', 0, 3, 6] }, { 0: ['BackBlade', 0, 2, 2], 7: ['BackBlade', 3, 5, 8] }],
  'Razor Wind': [{ 0: ['HonesBlades', 0, 3, 5, true] }, { 0: ['BladeChop', 0, 1, 7], 14: ['BladeChop', 2, 3, 8], 30: ['PalmsOut', 2, 3, 8], 46: ['BackBlade', 3, 5, 7] }],
  'Rock Smash': [PB_SQ_STANDS, { 0: ['HandSpear', 0, 0] }, { 0: ['HandSpear', 0, 0] }, { 0: ['HandSpear', 0, 0], 3: ['HandSpear', 1, 2, 10] }],
  Slash: [{ 0: ['PalmsOut', 0, 1, 7] }, PB_SQ_SPRINTS, { 0: ['PalmsOut', 1, 1] }, { 0: ['PalmsOut', 2, 3, 9] }],
  'Swords Dance': [PB_SQ_HONES, { 0: ['HeelTurn', 0, 4, 4, true] }, { 0: ['Win', 0, 11, 5] }],
  'Throat Chop': [{ 0: ['BladeChop', 0, 1, 9] }, PB_SQ_SPRINTS, { 0: ['BladeChop', 1, 1], 3: ['BladeChop', 2, 3, 9] }],
  'X-Scissor': [{ 0: ['HonesBlades', 0, 1, 7] }, PB_SQ_SPRINTS, { 0: ['PalmsOut', 2, 2], 6: ['HonesBlades', 1, 3, 7] }],
  // its hands
  'Crush Claw': [PB_SQ_SPRINTS, { 0: ['PalmsOut', 0, 1, 10] }, { 0: ['PalmsOut', 1, 1], 4: ['PalmsOut', 2, 3, 10] }, PB_SQ_LANDS],
  'Dragon Claw': [{ 0: ['LowClaws', 0, 0] }, PB_SQ_SPRINTS, { 0: ['LowClaws', 1, 3, 3] }, { 0: ['PalmsOut', 1, 1], 3: ['PalmsOut', 2, 3, 10] }],
  'Drain Punch': [{ 0: ['SquaresUp', 2, 3, 6, true] }, PB_SQ_SPRINTS, { 0: ['HandSpear', 1, 2, 24] }],
  'Dynamic Punch': [{ 0: ['SquaresUp', 0, 3, 9] }, PB_SQ_SPRINTS, { 0: ['SitPunch', 0, 0], 3: ['SitPunch', 1, 3, 9] }],
  'Focus Punch': [{ 0: ['SquaresUp', 0, 3, 11], 44: ['SitPunch', 0, 0] }, { 0: ['SitPunch', 0, 0], 3: ['SitPunch', 1, 3, 9] }],
  'Seismic Toss': [{ 0: ['Grips', 0, 1, 5] }, { 0: ['Grips', 2, 3, 3] }, { 0: ['LeapsUp', 0, 2, 5], 30: ['SpinsDown', 0, 3, 3, true] }, { 0: ['DiveDown', 1, 1] }, { 0: ['TurnsOver', 0, 1, 5], 10: ['SlamDown', 0, 0] }],
  Strength: [PB_SQ_STANDS, PB_SQ_SPRINTS, { 0: ['Grips', 0, 1, 4] }, { 0: ['Grips', 2, 3, 5], 14: ['SquaresUp', 0, 0] }, { 0: ['CastsSeeds', 0, 1, 2], 5: ['CastsSeeds', 2, 3, 9] }, { 0: ['CrossesArms', 0, 2, 7] }],
  'Thunder Punch': [{ 0: ['SquaresUp', 2, 3, 6, true] }, PB_SQ_SPRINTS, { 0: ['SitPunch', 0, 0], 7: ['SitPunch', 1, 3, 8] }],
  // its feet and its tail
  Acrobatics: [PB_SQ_LEAPS, { 0: ['FlyKick', 0, 0], 4: ['FlyKick', 1, 3, 5] }, { 0: ['AirTail', 0, 0], 8: ['AirTail', 1, 3, 5] }, { 0: ['BackKick', 0, 0], 12: ['BackKick', 1, 3, 6] }, { 0: ['TurnsOver', 0, 1, 4], 8: ['SlamDown', 0, 0] }],
  'Brutal Swing': { Hop: PB_SQ_DUCKS, Idle: [{ 0: ['TailRound', 0, 0] }], Swing: { 0: ['TailRound', 0, 0], 24: ['TailRound', 1, 4, 4], 41: ['TailRound', 0, 4, 4] } }, // (it goes on putting itself in Idle)
  'Double Kick': [PB_SQ_SPRINTS, PB_SQ_SPRINTS, { 0: ['FootLow', 0, 0], 3: ['FootLow', 1, 2, 5], 11: ['FlyKick', 0, 0], 14: ['FlyKick', 1, 3, 7] }, PB_SQ_LANDS],
  'Dragon Tail': [PB_SQ_SPRINTS, { 0: ['TailRound', 0, 0] }, { 0: ['TailRound', 0, 0], 2: ['TailRound', 1, 4, 5] }],
  'Iron Tail': [PB_SQ_DUCKS, PB_SQ_LEAPS, { 0: ['TailUp', 0, 1, 4] }, { 0: ['TailUp', 2, 3, 10], 20: ['Lands', 0, 1, 6] }],
  'Low Kick': [{ 0: ['FootLow', 0, 0] }, { 0: ['FootLow', 0, 0], 3: ['FootLow', 1, 2, 12] }],
  'Mega Kick': { SitsDown: { 0: ['SquaresUp', 0, 3, 9] }, Walk: PB_SQ_SPRINTS, Strike: { 0: ['FlyKick', 0, 0], 7: ['FlyKick', 1, 3, 9] } },
  Slam: [{ 0: ['Ducks', 0, 1, 10] }, { 0: ['LeapsUp', 0, 2, 4], 12: ['TailUp', 1, 1], 21: ['TailUp', 2, 3, 12], 45: ['Lands', 0, 1, 8] }],
  // its whole weight
  Agility: [{ 0: ['SquaresUp', 0, 3, 3], 14: ['Sprints', 0, 5, 1, true] }],
  'Body Slam': [{ 0: ['Ducks', 0, 1, 5], 10: ['LeapsUp', 0, 2, 5], 25: ['TurnsOver', 0, 1, 5], 35: ['SlamDown', 0, 0], 41: ['SlamDown', 1, 3, 10] }],
  Crunch: [PB_SQ_STANDS, { 0: ['DashesIn', 0, 0] }, { 0: ['DashesIn', 1, 1] }, { 0: ['DashesIn', 1, 2, 6], 14: ['SpreadsArms', 0, 2, 5] }],
  'Double-Edge': [{ 0: ['Ducks', 0, 1, 8], 22: ['Ducks', 1, 1] }, { 0: ['DashesIn', 0, 2, 2], 7: ['LungeCut', 2, 3, 10] }],
  Endeavor: [{ 0: ['Reels', 0, 2, 5] }, { 0: ['LungeCut', 0, 1, 2] }, { 0: ['FallsFlat', 5, 6, 3] }, { 0: ['LungeCut', 0, 1, 2] }, { 0: ['HoldsHead', 0, 2, 5] }, PB_SQ_SPRINTS, { 0: ['HonesBlades', 0, 3, 5] }, { 0: ['LungeCut', 1, 3, 6] }],
  Facade: [{ 0: ['HoldsHead', 0, 2, 8] }, { 0: ['LeapsUp', 0, 2, 3] }, { 0: ['DiveDown', 1, 1], 6: ['DiveDown', 2, 2] }],
  'Giga Impact': [{ 0: ['SquaresUp', 0, 3, 7], 30: ['Ducks', 0, 1, 6] }, { 0: ['DashesIn', 0, 2, 2], 6: ['LungeCut', 2, 3, 10] }, { 0: ['SitsDown', 0, 1, 10, true] }],
  'Grassy Glide': [{ 0: ['Ducks', 0, 1, 4] }, { 0: ['DashesIn', 0, 2, 2, true] }, { 0: ['LungeCut', 1, 1], 3: ['LungeCut', 2, 3, 9] }],
  Headbutt: [PB_SQ_DUCKS, PB_SQ_SPRINTS, PB_SQ_SPRINTS, { 0: ['DashesIn', 0, 2, 2] }, { 0: ['LungeCut', 3, 3], 8: ['Lands', 0, 1, 7] }],
  Outrage: [{ 0: ['SpreadsArms', 0, 2, 5], 15: ['SpreadsArms', 1, 2, 4, true] }, PB_SQ_SPRINTS, { 0: ['LowClaws', 1, 3, 4] }, PB_SQ_SPRINTS, { 0: ['BladeChop', 1, 3, 3] }, PB_SQ_SPRINTS, { 0: ['TailRound', 0, 4, 3], 26: ['HoldsHead', 0, 2, 9] }],
  'Quick Attack': [{ 0: ['Ducks', 0, 1, 3], 6: ['DashesIn', 0, 2, 3], 15: ['Blurs', 0, 1, 3], 21: ['LungeCut', 2, 3, 8] }, { 0: ['DashesIn', 2, 2], 2: ['LungeCut', 2, 3, 4] }, { 0: ['BladeChop', 1, 1], 2: ['BladeChop', 2, 3, 4] }, { 0: ['BackBlade', 2, 2], 2: ['BackBlade', 3, 5, 4] }], // (once, or three times)
  'Take Down': [{ 0: ['Ducks', 0, 1, 7] }, PB_SQ_SPRINTS, PB_SQ_SPRINTS, { 0: ['LungeCut', 2, 3, 9] }, { 0: ['Reels', 0, 3, 3] }, { 0: ['TurnsOver', 0, 1, 5], 10: ['Lands', 0, 1, 8] }],
  // the ground
  Dig: [{ 0: ['Ducks', 0, 1, 4], 9: ['LeapsUp', 0, 2, 5] }, { 0: ['RollsUp', 0, 3, 2, true] }, { 0: ['RiseBlade', 2, 4, 6], 18: ['RiseBlade', 5, 6, 8], 40: ['Lands', 0, 1, 8] }],
  'Earth Power': [{ 0: ['Ducks', 0, 1, 10] }, { 0: ['OnFours', 1, 2, 10, true] }, { 0: ['SlamDown', 1, 3, 10] }],
  Earthquake: [{ 0: ['Ducks', 0, 1, 11], 22: ['LeapsUp', 0, 2, 6], 40: ['SlamDown', 0, 0], 49: ['SlamDown', 1, 3, 11] }],
  'Frenzy Plant': [{ 0: ['Ducks', 0, 1, 8] }, { 0: ['OnFours', 1, 2, 10, true] }, { 0: ['SitsDown', 0, 1, 10, true] }],
  'Grass Knot': [{ 0: ['Ducks', 0, 0] }, { 0: ['Ducks', 0, 1, 3] }, { 0: ['OnFours', 1, 1], 28: ['LooksSkyward', 0, 2, 9] }],
  'Grassy Terrain': [{ 0: ['LooksSkyward', 0, 2, 9] }, { 0: ['SlamDown', 1, 3, 7] }],
  'Rock Climb': [{ 0: ['Ducks', 0, 1, 12] }, PB_SQ_SPRINTS, { 0: ['LeapsUp', 1, 2, 4] }, { 0: ['DiveDown', 0, 0] }, { 0: ['DiveDown', 1, 1] }, { 0: ['DiveDown', 1, 1], 6: ['DiveDown', 2, 2], 14: ['Lands', 0, 1, 6] }],
  'Rock Slide': [{ 0: ['Ducks', 0, 1, 9] }, { 0: ['LeapsUp', 0, 2, 5], 18: ['SlamDown', 0, 0] }, { 0: ['SlamDown', 1, 3, 9], 30: ['CrossesArms', 0, 2, 9] }],
  'Rock Tomb': { Hop: PB_SQ_LEAPS, Walk: PB_SQ_SPRINTS, Attack: { 0: ['DiveDown', 0, 1, 5] }, Charge: { 0: ['SlamDown', 1, 3, 10] } },
  // what it breathes, casts or calls up
  'Bullet Seed': [{ 0: ['CastsSeeds', 0, 1, 7] }, { 0: ['CastsSeeds', 2, 3, 6, true] }],
  'Dragon Breath': [PB_SQ_GATHERS, PB_SQ_ROARS],
  'Energy Ball': [{ 0: ['DrawsSun', 0, 3, 8] }, PB_SQ_CASTS],
  'Focus Blast': [{ 0: ['DrawsSun', 0, 3, 11] }, { 0: ['CastsSeeds', 0, 1, 4] }, { 0: ['CastsSeeds', 2, 3, 10] }],
  'Giga Drain': [{ 0: ['SquaresUp', 0, 1, 8], 16: ['SpreadsArms', 0, 0], 21: ['SpreadsArms', 1, 2, 8, true] }],
  'Hyper Beam': [{ 0: ['SquaresUp', 0, 3, 10], 40: ['DrawsSun', 0, 3, 12] }, PB_SQ_ROARS, { 0: ['SitsDown', 0, 1, 10, true] }],
  'Leaf Storm': [{ 0: ['DrawsSun', 0, 3, 8], 36: ['TailBack', 0, 0] }, { 0: ['TailBack', 1, 2, 4], 8: ['TailRound', 1, 1] }],
  'Magical Leaf': [PB_SQ_GATHERS, { 0: ['HeelTurn', 0, 4, 3, true] }, { 0: ['CastsSeeds', 0, 1, 7], 14: ['CastsSeeds', 2, 3, 6, true] }, { 0: ['HeelTurn', 0, 4, 2] }, { 0: ['CastsSeeds', 2, 3, 8] }],
  'Seed Bomb': [{ 0: ['DrawsSun', 0, 1, 4] }, { 0: ['DrawsSun', 2, 3, 5] }, { 0: ['CastsSeeds', 0, 2, 3], 8: ['CastsSeeds', 3, 3] }, { 0: ['CastsSeeds', 0, 2, 3], 8: ['CastsSeeds', 3, 3] }, { 0: ['CastsSeeds', 0, 2, 3], 8: ['CastsSeeds', 3, 3] }],
  'Solar Beam': [{ 0: ['OnFours', 0, 1, 8], 16: ['OnFours', 2, 5, 13] }, { 0: ['OnFours', 4, 5, 5, true] }],
  'Sunny Day': [{ 0: ['LooksSkyward', 0, 2, 9] }],
  Swift: [{ 0: ['HeelTurn', 0, 4, 3] }, { 0: ['CastsSeeds', 0, 1, 4], 9: ['CastsSeeds', 2, 3, 6, true] }],
  Synthesis: [{ 0: ['SquaresUp', 0, 3, 5] }, { 0: ['LooksSkyward', 0, 2, 11] }, { 0: ['SitsDown', 0, 1, 10, true] }],
  Toxic: [{ 0: ['DrawsSun', 0, 3, 6] }, PB_SQ_CASTS],
  // no blow
  Counter: [{ 0: ['GuardArms', 0, 1, 10, true] }, { 0: ['GuardArms', 0, 1, 10, true] }, { 0: ['SlamDown', 1, 3, 5], 40: ['Lands', 0, 1, 6] }], // (from the blow it is struck: it braces itself, presses down, and slams the ground)
  'Double Team': [PB_SQ_SPRINTS],
  'Dragon Dance': [{ 0: ['HonesBlades', 0, 3, 5, true] }, { 0: ['LooksSkyward', 0, 2, 10] }],
  Protect: [{ 0: ['GuardArms', 0, 1, 6] }],
  Pursuit: [{ 0: ['Ducks', 0, 1, 3], 8: ['DashesIn', 0, 2, 2], 14: ['LungeCut', 2, 3, 9] }],
  Substitute: [{ 0: ['HonesBlades', 0, 3, 7] }, { 0: ['CastsSeeds', 0, 3, 7] }, { 0: ['Blurs', 0, 1, 4, true] }],
}; // prettier-ignore

for (const name in PB_SQ_ACTS) PB_SQ_LOOKS[name] = pbZrActing(PB_SQ_ACTS[name], undefined, '');
PB_SQ_LOOKS['Leech Seed'] = pbSvSeeding(PB_SQ_SEEDS);

// The 2.5D view would show effects of its own of these instead.
for (const look of [pbSqLeafBlade, pbSqTwinBlades, pbSqSolarBlade, pbSqTrailblaze, pbSqDragonPulse, PB_SQ_LOOKS['Leech Seed']]) look.drawnFlat = true; // prettier-ignore

/** Mega Sceptile has them too, in its own poses; what it has none of for, it does as the engine has it. */
PB_OWN_LOOKS['0254m'] = PB_OWN_LOOKS['0254-0001'] = { ...PB_SQ_LOOKS, 'Leaf Blade': pbSqTwinBlades };
