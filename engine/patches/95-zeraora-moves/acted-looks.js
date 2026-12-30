// Engine patch 95-zeraora-moves: Zeraora's other moves are the engine's own playing, acted out in the poses of the Smash sheet
// (pbPkActing, patch 56, says how the table is read). Sleep Talk stays as it is: it does it asleep.

/** @type {Object<number, PbPkPart>} */
const PB_ZE_RUNS = { 0: ['FastRun', 0, 5, 2, true] }, PB_ZE_DASHES = { 0: ['LineDash', 0, 1, 2, true] }, PB_ZE_ROLLS = { 0: ['TumbleRoll', 0, 7, 2, true] }; // prettier-ignore
const PB_ZE_CROUCHES = { 0: ['LowLunge', 0, 0] }, PB_ZE_LIES = { 0: ['LiesFlat', 2, 2] }, PB_ZE_STALKS = { 0: ['Prowl', 1, 2, 10, true] }, PB_ZE_HITS_GROUND = { 0: ['FloorSlam', 4, 8, 4] }; // prettier-ignore
/** Both its fists charged, `ticks` a step. */
const pbZeCharges = (ticks) => ({ 0: ['FistsLit', 0, 2, ticks] });

const PB_ZE_ACTS = {
  // its fists
  'Brick Break': [PB_ZE_RUNS, { 0: ['OverClaw', 1, 2, 6] }, { 0: ['OverClaw', 3, 3] }, { 0: ['OverClaw', 4, 6, 6] }],
  'Bulk Up': [{ 0: ['FistsLit', 0, 0] }, { 0: ['QuickJab', 0, 3, 2] }, { 0: ['FullPunch', 3, 4, 3] }, { 0: ['QuickJab', 1, 3, 2] }, { 0: ['FullPunch', 3, 4, 3] }, { 0: ['CrossRise', 2, 3, 2] }, { 0: ['WideRoar', 0, 2, 6] }],
  'Close Combat': [
    PB_ZE_RUNS,
    { 0: ['QuickJab', 1, 2, 4] },
    { 0: ['OverClaw', 4, 5, 4] },
    { 0: ['LowPalm', 1, 2, 4] },
    { 0: ['RisingClaw', 3, 4, 4] },
    { 0: ['SweepKick', 1, 2, 4] },
    { 0: ['QuickJab', 1, 2, 4] },
    { 0: ['HeelSpin', 2, 3, 4] },
    { 0: ['HookOver', 2, 3, 4] },
    { 0: ['BackhandRake', 1, 2, 4] },
    { 0: ['FullPunch', 2, 5, 3] },
  ],
  'Drain Punch': [pbZeCharges(6), PB_ZE_RUNS, { 0: ['FullPunch', 3, 6, 6] }],
  Endeavor: [{ 0: ['Winces', 0, 1, 7] }, { 0: ['QuickJab', 1, 2, 2] }, pbZeCharges(3), { 0: ['LowPalm', 1, 2, 2] }, pbZeCharges(5), PB_ZE_RUNS, { 0: ['CrossRise', 1, 2, 8] }, { 0: ['LongPunch', 2, 5, 3] }],
  Facade: [PB_ZE_RUNS, { 0: ['LongPunch', 0, 1, 4] }, { 0: ['LongPunch', 3, 5, 6] }],
  'Fire Punch': [{ 0: ['FullPunch', 0, 1, 9], 20: ['FullPunch', 2, 2], 26: ['FullPunch', 3, 7, 5] }],
  'Focus Punch': [pbZeCharges(14), PB_ZE_RUNS, { 0: ['FullPunch', 2, 6, 4] }, { 0: ['Unfazed', 1, 2, 8] }],
  Revenge: { Swing: [{ 0: ['Winces', 0, 2, 5] }, { 0: ['Unfazed', 0, 1, 8] }], Walk: PB_ZE_RUNS, Attack: { 0: ['LongPunch', 0, 2, 2], 7: ['LongPunch', 3, 5, 6] } },
  Superpower: [pbZeCharges(11), PB_ZE_RUNS, { 0: ['FullPunch', 3, 7, 6] }],
  // its claws
  'Aerial Ace': [PB_ZE_CROUCHES, { 0: ['LineDash', 0, 1, 2, true], 12: ['OverClaw', 3, 6, 4] }],
  'Fake Out': [PB_ZE_RUNS, { 0: ['AirClap', 0, 1, 5] }, { 0: ['AirClap', 2, 3, 3] }, PB_ZE_ROLLS, { 0: ['Unfazed', 0, 1, 5] }],
  'Knock Off': [{ 0: ['BackhandRake', 0, 0] }, PB_ZE_RUNS, { 0: ['OverClaw', 3, 6, 4] }],
  Outrage: { Charge: { 0: ['FistsLit', 0, 2, 5], 16: ['WideRoar', 0, 2, 5, true] }, Walk: PB_ZE_RUNS, Attack: [{ 0: ['LongPunch', 2, 5, 3] }, { 0: ['OverClaw', 3, 6, 3] }], Swing: { 0: ['RisingClaw', 2, 6, 3] } },
  'Play Rough': [PB_ZE_RUNS, PB_ZE_ROLLS, { 0: ['Unfazed', 0, 1, 7] }, { 0: ['Unfazed', 2, 3, 9] }],
  'Throat Chop': [{ 0: ['OverClaw', 0, 1, 8] }, PB_ZE_RUNS, { 0: ['OverClaw', 3, 6, 4] }],
  // its feet and its tail
  Acrobatics: { Charge: { 0: ['FistsLit', 0, 1, 7] }, Rotate: PB_ZE_ROLLS, Strike: { 0: ['FlyingKick', 1, 5, 3] } },
  'Blaze Kick': [{ 0: ['FistsLit', 0, 0] }, PB_ZE_CROUCHES, { 0: ['JumpKick', 0, 1, 8] }, { 0: ['JumpKick', 2, 5, 5] }, PB_ZE_LIES, { 0: ['FistsLit', 0, 0] }],
  Bounce: [PB_ZE_LIES, { 0: ['TailUp', 1, 2, 6], 36: ['AirStomps', 1, 2, 4], 50: ['AirStomps', 3, 3] }],
  'Brutal Swing': { Hop: { 0: ['TailUp', 0, 0] }, Swing: { 0: ['LowLunge', 0, 0], 18: ['HeelSpin', 0, 2, 5], 33: ['HeelSpin', 3, 5, 4], 45: ['HeelSpin', 0, 5, 5] } },
  'Iron Tail': [{ 0: ['TailUp', 0, 0] }, { 0: ['FastRun', 0, 5, 2, true], 12: ['MoonKick', 1, 6, 4] }],
  'Low Kick': [{ 0: ['SweepKick', 0, 0] }, { 0: ['SweepKick', 0, 3, 4] }],
  // all of it
  'Giga Impact': [pbZeCharges(12), { 0: ['LineDash', 0, 1, 2, true], 14: ['LiesFlat', 2, 2] }],
  // out of its hands, and out of its mouth
  'Aura Sphere': [pbZeCharges(12), { 0: ['FullPunch', 2, 5, 4] }],
  'Focus Blast': [pbZeCharges(14), { 0: ['FullPunch', 1, 2, 4], 8: ['FullPunch', 3, 6, 5] }],
  'Hyper Beam': [{ 0: ['WideRoar', 0, 2, 10] }, PB_ZE_STALKS],
  'Pay Day': [{ 0: ['BackhandRake', 0, 0] }, { 0: ['BackhandRake', 0, 3, 4] }, { 0: ['Unfazed', 0, 3, 5] }],
  Swift: [{ 0: ['BackhandRake', 0, 0] }, { 0: ['BackhandRake', 0, 3, 4], 20: ['HookOver', 0, 5, 6] }],
  Toxic: [{ 0: ['BackhandRake', 0, 0] }, { 0: ['BackhandRake', 0, 3, 5] }],
  // through the ground, and all round it
  'Electric Terrain': [pbZeCharges(8), PB_ZE_HITS_GROUND],
  'Grass Knot': [{ 0: ['FistsLit', 0, 0] }, { 0: ['FloorSlam', 3, 4, 3] }, { 0: ['FloorSlam', 5, 6, 14] }],
  'Rising Voltage': [pbZeCharges(6), { 0: ['FloorSlam', 3, 3], 4: ['FloorSlam', 4, 8, 5] }],
  'Shock Wave': [{ 0: ['CrossRise', 0, 6, 4] }],
  // no blow
  Agility: [{ 0: ['LowLunge', 0, 0], 14: ['LineDash', 0, 1, 2, true] }],
  'Calm Mind': [{ 0: ['Unfazed', 2, 4, 14, true] }],
  'Double Team': [PB_ZE_RUNS],
  Protect: [{ 0: ['GuardArm', 0, 2, 4] }],
  Rest: [{ 0: ['LiesFlat', 0, 0] }, { 0: ['LiesFlat', 0, 0] }],
  'Scary Face': [{ 0: ['Prowl', 0, 0] }, PB_ZE_STALKS],
  Substitute: [pbZeCharges(8)],
}; // prettier-ignore

/** The sheet's bows of lightning (`part` of its atlas), on the ground under fighter `f`. */
function pbZeBow(b, f, part) {
  const at = { x: f.x, y: f.y };
  pbZeBurst(b, `arch.${part}`, { x: at.x, y: at.y - 8 * f.scale }, { k: pbZeSize(f) * 1.4, ticks: 5 });
  pbLmSparks(b, at, PB_ZE_BLUE.stops, 10);
  b.sfx('zap', 0.6, at.x, part === 'over' ? 1.3 : 0.9);
}

/** The effects added to a move, by the tick of its playing they come at: (b, user, target) => void. */
const PB_ZE_ADDS = {
  Bounce: { 14: (b, user) => pbZeBow(b, user, 'over'), 71: (b, user) => pbZeBow(b, user, 'under') }, // (it leaps, and comes down)
};

for (const name in PB_ZE_ACTS) PB_ZE_LOOKS[name] = pbZrActing(PB_ZE_ACTS[name], PB_ZE_ADDS[name], 'LineDash');
