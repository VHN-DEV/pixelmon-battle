// Engine patch 117-reuniclus-moves: Reuniclus's other moves are the engine's own playing, acted out in the poses of the Smash sheet
// (pbPkActing, patch 56, says how the table is read). Rest and Sleep Talk stay as they are: asleep.

/** @type {Object<number, PbPkPart>} */
const PB_RC_RUSHES = { 0: ['FloatDash', 0, 2, 4, true] }, PB_RC_LOADS = { 0: ['LoadsFist', 0, 3, 5] }, PB_RC_PUNCHES = { 0: ['RocketFist', 0, 0], 9: ['RocketFist', 1, 4, 5] }, PB_RC_CURLS = { 0: ['CurlsUp', 0, 2, 6] }; // prettier-ignore
const PB_RC_THINKS = { 0: ['Focuses', 0, 7, 4, true] }, PB_RC_OPENS = { 0: ['OpensMind', 0, 1, 6, true] }, PB_RC_RESTS_MIND = { 0: ['Trance', 0, 7, 5, true] }; // prettier-ignore
const PB_RC_HOLDS = { 0: ['HoldsOrb', 0, 3, 5, true] }, PB_RC_THRUSTS = { 0: ['TwinFists', 4, 6, 4], 14: ['TwinFists', 7, 8, 5] }, PB_RC_LIFTS_FINGER = { 0: ['LiftsFinger', 0, 5, 4] }, PB_RC_SWEEPS = { 0: ['SweepsDown', 0, 3, 5] }; // prettier-ignore

const PB_RC_ACTS = {
  // its fists
  'Hammer Arm': [{ 0: ['OverSwing', 0, 0] }, PB_RC_RUSHES, { 0: ['OverSwing', 0, 1, 11] }, { 0: ['OverSwing', 2, 2], 7: ['OverSwing', 3, 5, 9] }],
  Superpower: [{ 0: ['Flexes', 0, 7, 5] }, { 0: ['HurlsDown', 0, 5, 3] }, { 0: ['HurlsDown', 6, 9, 8] }],
  'Focus Punch': [{ 0: ['LoadsFist', 0, 3, 11] }, PB_RC_RUSHES, { 0: ['RocketFist', 0, 0], 16: ['RocketFist', 1, 4, 5] }],
  'Drain Punch': [PB_RC_LOADS, PB_RC_RUSHES, { 0: ['RocketFist', 0, 0], 44: ['RocketFist', 2, 4, 5] }],
  'Rock Smash': [PB_RC_LOADS, { 0: ['OverSwing', 0, 1, 7] }, { 0: ['RocketFist', 0, 0] }, { 0: ['RocketFist', 1, 4, 5] }],
  'Knock Off': [{ 0: ['OverSwing', 0, 1, 6] }, PB_RC_RUSHES, { 0: ['Fends', 0, 1, 2], 5: ['Fends', 2, 5, 5] }],
  Facade: [{ 0: ['LoadsFist', 0, 3, 6] }, PB_RC_RUSHES, PB_RC_PUNCHES],
  'Giga Impact': [{ 0: ['CurlsUp', 0, 2, 8], 24: ['Flexes', 0, 3, 5] }, { 0: ['FloatDash', 0, 1, 3], 6: ['TwoArmSlam', 3, 5, 9] }, { 0: ['Reels', 0, 2, 9, true] }],
  Endeavor: [{ 0: ['Reels', 0, 2, 5] }, { 0: ['LongJab', 1, 2, 3] }, { 0: ['LongJab', 3, 4, 3] }, { 0: ['TwinFists', 4, 5, 3] }, { 0: ['Reels', 0, 2, 5, true] }, PB_RC_RUSHES, PB_RC_LOADS, { 0: ['FloatDash', 0, 0], 4: ['RocketFist', 0, 4, 5] }],
  // its body
  'Gyro Ball': [{ 0: ['CurlsUp', 0, 2, 5], 15: ['Windmill', 3, 5, 2, true], 108: ['Unrolls', 2, 5, 4] }],
  Rollout: [{ 0: ['CurlsUp', 0, 2, 5] }, { 0: ['RollsOver', 0, 3, 3, true] }, { 0: ['Unrolls', 0, 0] }, { 0: ['Unrolls', 1, 5, 3] }],
  'Body Slam': { Walk: PB_RC_RUSHES, Attack: { 0: ['HandsHigh', 0, 1, 6], 12: ['Hangs', 0, 3, 3], 23: ['HurlsDown', 0, 5, 3], 41: ['HurlsDown', 6, 9, 8] } },
  'Zen Headbutt': [PB_RC_THINKS, PB_RC_RUSHES],
  Explosion: [{ 0: ['CurlsUp', 0, 2, 8], 30: ['SpreadsOut', 0, 2, 4, true] }, { 0: ['LiesFlat', 0, 3, 4] }],
  // what it holds, and throws
  'Energy Ball': [PB_RC_HOLDS, PB_RC_THRUSTS],
  Toxic: [PB_RC_HOLDS, PB_RC_THRUSTS],
  'Flash Cannon': [PB_RC_THINKS, { 0: ['TwinFists', 4, 6, 4, true] }],
  'Night Shade': [{ 0: ['JoinsHands', 0, 3, 6], 24: ['HoldsOrb', 0, 3, 5, true], 99: ['ThrowsHigh', 0, 2, 6] }],
  Substitute: [{ 0: ['JoinsHands', 0, 3, 6] }],
  // at a sign of its finger
  Psyshock: [PB_RC_LIFTS_FINGER, { 0: ['LiftsFinger', 4, 5, 6, true] }, PB_RC_SWEEPS],
  Swift: [PB_RC_LIFTS_FINGER, PB_RC_SWEEPS],
  'Rock Slide': [{ 0: ['HandsHigh', 0, 5, 3] }, { 0: ['TwoArmSlam', 2, 5, 6] }, PB_RC_OPENS],
  'Rock Tomb': { Hop: PB_RC_RUSHES, Walk: PB_RC_RUSHES, HitGround: { 0: ['TwoArmSlam', 3, 5, 4] }, Charge: [{ 0: ['LiftsFinger', 0, 5, 5] }, { 0: ['GuardsUp', 0, 1, 6] }] },
  'Grass Knot': [{ 0: ['SweepsDown', 0, 0] }, { 0: ['SweepsDown', 1, 1] }, { 0: ['SweepsDown', 2, 3, 5], 12: ['LiftsFinger', 0, 5, 5] }],
  'Shock Wave': [{ 0: ['Crackles', 0, 4, 3] }, { 0: ['Crackles', 3, 4, 6] }],
  'Thunder Wave': [{ 0: ['CallsStorm', 0, 3, 5] }, { 0: ['Crackles', 0, 4, 6] }],
  // its mind
  'Expanding Force': [{ 0: ['CurlsUp', 0, 2, 7] }, { 0: ['SpreadsOut', 0, 5, 4] }],
  'Psychic Terrain': [PB_RC_THINKS, { 0: ['SpreadsOut', 0, 5, 4] }],
  'Dream Eater': [PB_RC_RESTS_MIND, PB_RC_OPENS],
  'Confuse Ray': [{ 0: ['Thinks', 0, 2, 6], 20: ['OpensMind', 0, 1, 6, true] }],
  'Pain Split': [{ 0: ['Reels', 0, 2, 6] }, PB_RC_OPENS],
  'Signal Beam': [PB_RC_THINKS, PB_RC_OPENS],
  'Hyper Beam': [{ 0: ['Focuses', 0, 7, 5, true], 62: ['Flexes', 0, 3, 6] }, PB_RC_OPENS, { 0: ['Reels', 0, 2, 9, true] }],
  'Calm Mind': [PB_RC_RESTS_MIND],
  Recover: [PB_RC_RESTS_MIND],
  // no blow
  'Iron Defense': [{ 0: ['Flexes', 0, 7, 6], 50: ['GuardsUp', 0, 1, 8] }],
  Protect: [{ 0: ['GuardsUp', 0, 1, 6] }],
  'Double Team': [{ 0: ['TurnsRound', 0, 3, 3, true] }],
  Encore: [{ 0: ['Claps', 0, 3, 4, true] }],
  Charm: [{ 0: ['Claps', 0, 3, 4, true] }, { 0: ['ArmsUp', 0, 3, 5] }],
  'Rain Dance': { Charge: { 0: ['CallsStorm', 0, 3, 9] }, Shoot: [{ 0: ['HandsHigh', 0, 5, 4, true] }, { 0: ['Crackles', 3, 4, 6] }] },
  'Sunny Day': [{ 0: ['LiftsBall', 0, 10, 6, true] }],
}; // prettier-ignore

for (const name in PB_RC_ACTS) PB_RC_LOOKS[name] = pbZrActing(PB_RC_ACTS[name]);
