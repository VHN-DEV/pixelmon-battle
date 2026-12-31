// Engine patch 97-lucario-moves: Lucario's moves, the engine's own playing acted out in the poses of its sheet (pbPkActing, patch 56,
// says how the table is read). Sleep Talk stays as it is: it does it asleep.

/** @type {Object<number, PbPkPart>} */
const PB_LC_RUNS = { 0: ['LowRun', 0, 7, 2, true] }, PB_LC_CROUCHES = { 0: ['BraceLow', 1, 2, 5] }, PB_LC_LANDS = { 0: ['LandLow', 1, 8, 3] }; // prettier-ignore
/** It gathers a ball between its paws at its hip, `ticks` a step, after it has brought them together. */
const pbLcGathers = (ticks) => ({ 0: ['GatherIn', 0, 1, 4], 8: ['AuraHold', 0, 8, ticks] });
/** It holds a ball too large for its hip before both its palms, `ticks` a step, after it has brought them together. */
const pbLcHoldsBefore = (ticks) => ({ 0: ['GatherIn', 0, 1, 4], 8: ['TwinPalms', 5, 8, ticks] });
/** Both palms at the target, as long as it fires. */
const PB_LC_FIRES = { 0: ['TwinPalms', 3, 4, 2] };

const PB_LC_ACTS = {
  // out of its paws
  'Aura Sphere': [pbLcHoldsBefore(14), { 0: ['AuraThrow', 2, 7, 3] }],
  'Flash Cannon': [pbLcHoldsBefore(8), PB_LC_FIRES],
  'Focus Blast': [pbLcHoldsBefore(11), { 0: ['TwinPalms', 2, 8, 4] }],
  'Shadow Ball': [pbLcGathers(3), { 0: ['AuraThrow', 0, 7, 3] }],
  'Water Pulse': [{ 0: ['TwinPalms', 5, 8, 7], 26: ['AuraThrow', 1, 7, 4] }],
  'Dark Pulse': [{ 0: ['SensorsUp', 0, 4, 6], 30: ['TwinPalms', 3, 4, 3] }],
  'Dragon Pulse': [pbLcGathers(2), PB_LC_FIRES],
  'Hyper Beam': [{ 0: ['SensorsUp', 0, 7, 4], 32: ['TwinPalms', 5, 8, 14] }, PB_LC_FIRES],
  'Steel Beam': [{ 0: ['SensorsUp', 0, 7, 5] }, PB_LC_FIRES, { 0: ['Winces', 0, 3, 8] }],
  // its palms and its paws
  'Brick Break': [PB_LC_RUNS, { 0: ['SlamDown', 0, 2, 6] }, { 0: ['SlamDown', 3, 3] }, { 0: ['SlamDown', 5, 8, 7] }],
  'Bone Rush': { Charge: { 0: ['GatherIn', 0, 2, 6] }, Walk: PB_LC_RUNS, Strike: { 0: ['PalmDrop', 2, 4, 5] }, Swing: { 0: ['OpenPalm', 1, 4, 4] }, Attack: [{ 0: ['BackPalm', 3, 5, 5], 9: ['SlamDown', 2, 6, 3] }, { 0: ['SlamDown', 2, 6, 3] }], Hop: { 0: ['Somersault', 0, 7, 2, true] } }, // (a blow takes nine ticks: from then on it is the last one; or it vaults)
  'Bulk Up': [PB_LC_CROUCHES, { 0: ['LongPalm', 1, 3, 2] }, { 0: ['BackPalm', 3, 4, 3] }, { 0: ['OpenPalm', 1, 3, 2] }, { 0: ['TwinPalms', 3, 5, 2] }, { 0: ['SpinUpper', 3, 5, 2] }, { 0: ['Kata', 9, 15, 5] }],
  'Bullet Punch': [{ 0: ['LongPalm', 1, 2, 2], 8: ['BackPalm', 3, 4, 3], 14: ['LongPalm', 2, 5, 4] }],
  'Close Combat': [
    PB_LC_RUNS,
    { 0: ['LongPalm', 2, 3, 4], 10: ['HurlOver', 1, 8, 2] }, // (blow after blow comes sooner than that: then it is the one throw)
    { 0: ['BackPalm', 4, 5, 4] },
    { 0: ['PalmDrop', 3, 5, 3] },
    { 0: ['SlideKick', 2, 3, 4] },
    { 0: ['TwoKicks', 3, 4, 4] },
    { 0: ['RisingPalm', 4, 5, 4] },
    { 0: ['HeelWheel', 5, 6, 4] },
    { 0: ['OpenPalm', 2, 3, 4] },
    { 0: ['LowTurn', 3, 4, 4] },
    { 0: ['CrescentKick', 3, 4, 4] },
    { 0: ['SpinUpper', 4, 5, 4] },
    { 0: ['TwinPalms', 3, 4, 3], 24: ['TwinPalms', 5, 8, 4] },
  ],
  'Cross Chop': { Charge: [{ 0: ['SplitPalms', 0, 0] }, { 0: ['SplitPalms', 1, 1] }], Hop: { 0: ['Somersault', 0, 7, 2] }, Attack: [{ 0: ['LeapHigh', 0, 1, 5] }, { 0: ['SplitPalms', 2, 6, 6] }], Swing: { 0: ['SplitPalms', 5, 8, 6] } },
  'Drain Punch': [PB_LC_CROUCHES, PB_LC_RUNS, { 0: ['SeizePalm', 4, 4], 44: ['SeizePalm', 5, 8, 5] }],
  'Focus Punch': [{ 0: ['BraceLow', 0, 3, 11] }, { 0: ['TwistAway', 0, 2, 2] }, { 0: ['ForcePalm', 6, 7, 4], 28: ['ForcePalm', 8, 10, 4] }, { 0: ['ArmsCrossed', 0, 0] }],
  'Force Palm': [{ 0: ['ForcePalm', 0, 4, 3] }, { 0: ['ForcePalm', 5, 6, 3] }, { 0: ['ForcePalm', 7, 7], 14: ['ForcePalm', 8, 10, 5] }],
  'Ice Punch': [{ 0: ['BackPalm', 0, 3, 6] }, PB_LC_RUNS, { 0: ['BackPalm', 4, 4], 18: ['BackPalm', 4, 5, 6] }],
  'Metal Claw': [{ 0: ['PalmDrop', 0, 2, 5] }, { 0: ['PalmDrop', 2, 2] }, { 0: ['PalmDrop', 3, 5, 7] }],
  'Meteor Mash': [{ 0: ['BraceLow', 0, 3, 7] }, { 0: ['LowRun', 0, 7, 1, true], 3: ['LongPalm', 2, 2], 20: ['LongPalm', 3, 5, 6] }],
  Payback: { Charge: { 0: ['Winces', 0, 3, 5] }, Hop: [{ 0: ['LeapHigh', 2, 5, 2] }, { 0: ['LandLow', 5, 8, 3] }], Attack: { 0: ['SlamDown', 3, 3], 5: ['SlamDown', 4, 5, 2], 18: ['SlamDown', 6, 8, 3] } },
  'Poison Jab': [{ 0: ['BraceLow', 1, 3, 5] }, { 0: ['LongPalm', 0, 1, 3], 6: ['LongPalm', 2, 4, 6] }, { 0: ['ReturnPalm', 3, 5, 4] }],
  Retaliate: [{ 0: ['Winces', 0, 2, 5] }, PB_LC_RUNS, { 0: ['ReturnPalm', 1, 3, 2] }, { 0: ['SplitPalms', 3, 8, 5] }],
  Revenge: { Swing: [{ 0: ['Winces', 0, 3, 4] }, { 0: ['ArmsCrossed', 2, 5, 4] }], Walk: PB_LC_RUNS, Attack: { 0: ['ReturnPalm', 0, 2, 3], 7: ['ReturnPalm', 3, 5, 6] } },
  'Rock Smash': [{ 0: ['BackPalm', 0, 3, 5] }, { 0: ['BackPalm', 4, 4] }, { 0: ['BackPalm', 4, 5, 9] }],
  'Shadow Claw': [{ 0: ['BackSwipe', 0, 4, 6] }, { 0: ['BackSwipe', 5, 6, 8] }, { 0: ['BackSwipe', 7, 10, 3] }],
  'Sky Uppercut': [{ 0: ['RisingPalm', 0, 2, 6] }, { 0: ['RisingPalm', 3, 3] }, { 0: ['RisingPalm', 4, 4], 24: ['TwirlUp', 0, 7, 3, true] }, { 0: ['Somersault', 3, 7, 3] }, PB_LC_LANDS],
  Strength: [{ 0: ['ReachOut', 0, 2, 4] }, PB_LC_RUNS, { 0: ['ReachOut', 3, 3] }, { 0: ['HurlOver', 0, 2, 8] }, { 0: ['HurlOver', 3, 5, 5] }, { 0: ['HurlOver', 6, 8, 6] }],
  'Thunder Punch': [{ 0: ['BackPalm', 0, 3, 4] }, PB_LC_RUNS, { 0: ['LongPalm', 1, 2, 2], 14: ['LongPalm', 3, 5, 5] }],
  Trailblaze: [PB_LC_CROUCHES, PB_LC_RUNS, { 0: ['OpenPalm', 2, 5, 4] }],
  // its feet
  'Blaze Kick': [PB_LC_CROUCHES, { 0: ['Somersault', 0, 4, 2] }, { 0: ['CrescentKick', 0, 1, 8] }, { 0: ['CrescentKick', 2, 7, 4] }, { 0: ['Somersault', 5, 7, 5] }, PB_LC_LANDS],
  'High Jump Kick': { Hop: [{ 0: ['LeapHigh', 0, 1, 3] }, { 0: ['FlipKick', 2, 2], 12: ['FlipKick', 3, 8, 4] }], Rotate: { 0: ['Somersault', 0, 7, 2, true] } },
  'Low Kick': [{ 0: ['SlideKick', 0, 1, 6] }, { 0: ['SlideKick', 1, 1], 3: ['SlideKick', 2, 5, 6] }],
  'Iron Tail': [PB_LC_CROUCHES, { 0: ['LowRun', 0, 7, 2, true], 12: ['LowTurn', 0, 8, 4] }],
  // all of it
  'Aerial Ace': [{ 0: ['SkidStop', 1, 2, 6] }, { 0: ['LowRun', 0, 7, 1, true], 13: ['BackSwipe', 4, 10, 4] }],
  'Body Slam': [{ 0: ['LeapHigh', 0, 1, 4], 8: ['Somersault', 0, 5, 4], 32: ['KipUp', 6, 6], 41: ['LandLow', 1, 8, 4] }],
  'Extreme Speed': [{ 0: ['KipUp', 6, 6] }, { 0: ['FlipKick', 2, 3, 6] }, { 0: ['KipUp', 6, 6], 10: ['TuckedTurn', 0, 4, 2] }, { 0: ['FlipKick', 2, 3, 6] }, { 0: ['KipUp', 6, 6], 10: ['TuckedTurn', 0, 4, 2] }], // (three times, or five)
  Facade: [PB_LC_RUNS, { 0: ['FlipKick', 0, 1, 5] }, { 0: ['FlipKick', 2, 8, 4] }],
  'Mega Kick': { Charge: { 0: ['BraceLow', 1, 3, 11] }, Walk: PB_LC_RUNS, Strike: { 0: ['FlipKick', 0, 1, 4], 8: ['FlipKick', 2, 8, 5] } },
  'Giga Impact': [{ 0: ['SensorsUp', 0, 7, 6] }, { 0: ['KipUp', 6, 6], 14: ['LandLow', 1, 4, 5] }, { 0: ['LandLow', 4, 8, 8] }],
  Headbutt: { Hop: [PB_LC_CROUCHES, { 0: ['KipUp', 6, 9, 5] }], Attack: { 0: ['LowRun', 0, 7, 1, true] } },
  'Quick Attack': [{ 0: ['LowRun', 0, 7, 1, true], 14: ['CreepPalm', 2, 4, 6] }],
  'Rock Climb': { Attack: [{ 0: ['ClimbUp', 0, 4, 6], 30: ['ClimbUp', 5, 7, 5] }] },
  'Take Down': [PB_LC_CROUCHES, PB_LC_RUNS, null, { 0: ['KipUp', 6, 7, 6] }, { 0: ['Winces', 0, 3, 3] }, { 0: ['LeanAway', 0, 7, 4] }],
  'Zen Headbutt': [{ 0: ['AuraSense', 4, 5, 8] }, { 0: ['LowRun', 0, 7, 1, true], 6: ['KipUp', 6, 6], 16: ['LandLow', 1, 8, 4] }],
  // its jaws
  Bite: [PB_LC_CROUCHES, { 0: ['LeapHigh', 2, 5, 4] }, { 0: ['HoldFast', 0, 3, 5] }, { 0: ['LeanAway', 0, 7, 2] }],
  Crunch: [PB_LC_CROUCHES, PB_LC_RUNS, { 0: ['HoldFast', 0, 3, 5] }, { 0: ['LeanAway', 0, 5, 2] }, { 0: ['LeanAway', 6, 7, 6] }],
  // through the ground
  Dig: [{ 0: ['LeapHigh', 0, 3, 5] }, { 0: ['TumbleRoll', 0, 5, 2, true] }, { 0: ['SpinUpper', 4, 7, 7] }],
  Earthquake: [{ 0: ['LeapHigh', 0, 3, 4], 16: ['PalmsDown', 0, 4, 6], 47: ['SlamDown', 5, 8, 9] }],
  'Rock Slide': [{ 0: ['SlamDown', 0, 2, 6] }, { 0: ['SlamDown', 3, 3] }, { 0: ['SlamDown', 4, 5, 3], 30: ['SlamDown', 6, 8, 6] }],
  'Stone Edge': [{ 0: ['SensorsUp', 0, 2, 8], 24: ['LeapHigh', 0, 3, 3] }, { 0: ['PalmsDown', 0, 4, 4], 20: ['SlamDown', 5, 5], 50: ['SlamDown', 6, 8, 6] }],
  // by the power of its mind, its sensors up
  'Calm Mind': [{ 0: ['ArmsCrossed', 1, 1], 8: ['ArmsCrossed', 0, 0] }],
  Metronome: [null, { 0: ['WaveArm', 0, 9, 5] }, { 0: ['AuraSense', 5, 10, 6] }],
  Psychic: [{ 0: ['AuraSense', 0, 9, 4] }, { 0: ['AuraSense', 5, 10, 6] }],
  Swift: [{ 0: ['WaveArm', 0, 2, 4] }, { 0: ['WaveArm', 2, 3, 6], 13: ['ReachOut', 1, 5, 9] }],
  Toxic: [{ 0: ['WaveArm', 4, 6, 7] }, { 0: ['WaveArm', 7, 9, 5], 15: ['ReachOut', 3, 5, 8] }],
  // no blow
  Agility: [{ 0: ['GatherIn', 0, 2, 5], 14: ['LowRun', 0, 7, 1, true] }],
  Counter: { Charge: { 0: ['Beckon', 0, 3, 6, true] }, Walk: PB_LC_RUNS, Attack: { 0: ['ReturnPalm', 2, 5, 5] }, Strike: { 0: ['ReturnPalm', 2, 5, 5] } },
  'Double Team': [PB_LC_RUNS],
  Feint: [{ 0: ['TwistAway', 0, 1, 2] }, PB_LC_RUNS, { 0: ['CreepPalm', 1, 4, 4] }],
  'Focus Energy': [{ 0: ['SensorsUp', 0, 7, 7] }],
  'Follow Me': [{ 0: ['TwirlUp', 0, 7, 3], 24: ['Beckon', 0, 3, 5, true] }, { 0: ['Beckon', 0, 3, 5, true] }],
  'Fury Cutter': [PB_LC_RUNS, { 0: ['PalmDrop', 2, 2] }, { 0: ['PalmDrop', 3, 4, 3] }, { 0: ['BackPalm', 3, 3] }, { 0: ['BackPalm', 4, 5, 6] }, { 0: ['LeanAway', 0, 7, 2] }],
  Howl: [{ 0: ['HeadThrown', 0, 2, 4] }, { 0: ['HeadThrown', 3, 5, 5] }],
  'Magnet Rise': [{ 0: ['RiseUp', 0, 7, 4], 32: ['GlideOn', 0, 11, 4] }],
  'Metal Sound': [null, { 0: ['HeadThrown', 1, 3, 3] }, { 0: ['HeadThrown', 4, 5, 6] }],
  'Nasty Plot': [{ 0: ['FoldsArms', 0, 0] }, { 0: ['HeadThrown', 5, 7, 7] }],
  Protect: [{ 0: ['GuardUp', 0, 1, 4] }],
  'Rain Dance': [{ 0: ['Kata', 0, 7, 5] }, { 0: ['Kata', 9, 12, 8] }, { 0: ['Kata', 13, 15, 8] }],
  'Rock Tomb': { Hop: [{ 0: ['LeapHigh', 0, 1, 3] }, { 0: ['Somersault', 0, 5, 1] }, { 0: ['LeapHigh', 1, 8, 2] }], Walk: PB_LC_RUNS, HitGround: { 0: ['SlamDown', 4, 5, 6] }, Pose: [{ 0: ['SlamDown', 5, 7, 18] }, { 0: ['ArmsCrossed', 0, 0] }] },
  'Scary Face': [{ 0: ['HeadThrown', 0, 1, 9] }, { 0: ['HeadThrown', 2, 5, 4] }],
  'Sunny Day': [{ 0: ['RiseUp', 5, 7, 5], 15: ['OrbOverhead', 0, 3, 8, true] }],
  'Swords Dance': [{ 0: ['SplitPalms', 0, 2, 5] }, { 0: ['WhirlPalms', 0, 9, 2, true] }, { 0: ['RisingPalm', 2, 4, 6] }, { 0: ['SplitPalms', 4, 8, 3] }],
}; // prettier-ignore

for (const name in PB_LC_ACTS) PB_LC_LOOKS[name] = pbZrActing(PB_LC_ACTS[name]);
