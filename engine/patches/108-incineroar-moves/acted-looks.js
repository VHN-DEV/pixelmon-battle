// Engine patch 108-incineroar-moves: Incineroar's other moves are the engine's own playing, acted out in the poses of the Smash sheet
// (pbPkActing, patch 56, says how the table is read), some with an effect added. Sleep Talk stays as it is: it does that asleep.

/** @type {Object<number, PbPkPart>} */
const PB_INC_RUNS = { 0: ['RingRun', 0, 5, 2, true] }, PB_INC_CROUCHES = { 0: ['SquatsLow', 0, 2, 5] }, PB_INC_TURNS = { 0: ['TurnsOver', 0, 5, 3, true] }, PB_INC_WHIRLS = { 0: ['LariatWhirl', 0, 4, 2, true] }; // prettier-ignore
/** Its belt catches fire, and the fire shoots out of it. */
const PB_INC_BELT_LIGHTS = { 0: ['BeltWinds', 0, 1, 8, true] }, PB_INC_BELT_FIRES = { 0: ['BeltBlast', 1, 3, 5] }; // prettier-ignore

const PB_INC_ACTS = {
  // a wrestler's own
  'Cross Chop': { Walk: PB_INC_RUNS, Hurt: { 0: ['RopeLean', 0, 0] }, Hop: { 0: ['CrossesUp', 0, 2, 3], 9: ['TurnsOver', 0, 2, 2], 14: ['CrossDive', 0, 0] }, Attack: { 0: ['CrossDive', 1, 1], 10: ['LandsFist', 0, 2, 9] }, Pose: { 0: ['Win', 1, 4, 5] } },
  'Fake Out': { Walk: PB_INC_RUNS, Ricochet: { 0: ['PalmSlam', 1, 1], 9: ['LungeGrab', 2, 2] }, Hop: PB_INC_TURNS, Pose: { 0: ['PointsAt', 0, 1, 5] } },
  'Knock Off': { Punch: [{ 0: ['ClubPunch', 0, 0] }, { 0: ['ClubPunch', 1, 3, 7] }], Walk: PB_INC_RUNS, Pose: { 0: ['FingerUp', 0, 3, 6] } },
  'Parting Shot': { Pose: { 0: ['FingerUp', 0, 1, 9] }, Punch: { 0: ['PointsAt', 0, 1, 5], 30: ['PointsAt', 2, 4, 4] }, Hop: { 0: ['LeapUp', 0, 3, 3] } },
  'Body Slam': { Walk: PB_INC_RUNS, Attack: { 0: ['SquatsLow', 0, 1, 5], 10: ['LeapUp', 1, 3, 3], 19: ['TurnsOver', 0, 5, 2], 31: ['BodyPress', 0, 0], 41: ['BodyPress', 1, 1], 56: ['LandsFist', 0, 2, 8] } },
  'Heat Crash': [{ 0: ['DaresIt', 0, 4, 7] }, { 0: ['TurnsOver', 0, 5, 2], 12: ['BodyPress', 0, 0] }, { 0: ['BodyPress', 1, 1], 18: ['LandsFist', 0, 2, 9] }],
  'Double-Edge': [{ 0: ['DaresIt', 0, 4, 6] }, { 0: ['LungeGrab', 1, 2, 4], 12: ['LungeGrab', 3, 5, 8] }],
  'Giga Impact': [{ 0: ['DaresIt', 0, 4, 9] }, { 0: ['DropKick', 2, 3, 4], 22: ['DropKick', 4, 10, 3] }],
  'Close Combat': [
    PB_INC_RUNS,
    { 0: ['ClubPunch', 1, 2, 4] },
    { 0: ['StepPunch', 3, 4, 4] },
    { 0: ['PalmSlam', 3, 4, 4] },
    { 0: ['RisingHook', 2, 3, 4] },
    { 0: ['SpunKick', 1, 2, 4] },
    { 0: ['HeadSmash', 3, 4, 4] },
    { 0: ['ClawJab', 2, 3, 4] },
    { 0: ['KneeKick', 2, 4, 3] },
    { 0: ['SwingsUp', 4, 5, 4] },
    { 0: ['LariatTurn', 1, 5, 3], 16: ['LariatEnd', 1, 4, 6] },
  ],
  Superpower: [{ 0: ['ChestThump', 0, 8, 4] }, { 0: ['LeapUp', 1, 3, 6] }, { 0: ['LeapSlam', 5, 7, 11] }],
  Earthquake: [{ 0: ['SquatsLow', 0, 1, 7], 14: ['LeapUp', 1, 3, 6], 32: ['LeapSlam', 4, 4], 36: ['LeapSlam', 5, 7, 14] }],
  'Stomping Tantrum': [{ 0: ['LeapUp', 0, 3, 5], 20: ['SquatsLow', 1, 1], 26: ['LeapUp', 1, 2, 5] }, { 0: ['LeapSlam', 5, 7, 9] }],
  'Brutal Swing': { Hop: PB_INC_CROUCHES, Swing: { 0: ['LariatWinds', 0, 2, 4], 12: ['LariatWhirl', 0, 4, 2, true], 62: ['LariatEnd', 1, 4, 5] } },
  // its arms
  'Aerial Ace': [PB_INC_CROUCHES, { 0: ['RingRun', 0, 5, 2, true], 14: ['ClawJab', 2, 5, 7] }],
  'Brick Break': [PB_INC_RUNS, { 0: ['PalmSlam', 0, 2, 6] }, { 0: ['PalmSlam', 2, 2] }, { 0: ['PalmSlam', 3, 6, 8] }],
  'Drain Punch': [PB_INC_CROUCHES, PB_INC_RUNS, { 0: ['StepPunch', 3, 3], 46: ['StepPunch', 4, 6, 6] }],
  Endeavor: [{ 0: ['Winces', 0, 2, 5] }, { 0: ['StepPunch', 2, 3, 3] }, { 0: ['DaresIt', 0, 0] }, { 0: ['ClubPunch', 1, 2, 3] }, { 0: ['DaresIt', 0, 4, 3] }, PB_INC_RUNS, PB_INC_CROUCHES, { 0: ['HeadSmash', 2, 7, 5] }],
  Facade: [PB_INC_RUNS, { 0: ['StepPunch', 0, 2, 3] }, { 0: ['StepPunch', 3, 6, 9] }],
  'Fire Punch': [{ 0: ['ClubPunch', 0, 0], 24: ['ClubPunch', 1, 3, 10] }],
  'Focus Punch': [{ 0: ['DaresIt', 0, 0], 12: ['ClubPunch', 0, 0] }, { 0: ['LeapUp', 1, 1] }, { 0: ['StepPunch', 2, 3, 4], 22: ['StepPunch', 4, 6, 5] }, { 0: ['ArmsHigh', 1, 4, 5] }],
  Revenge: { Swing: [{ 0: ['Winces', 0, 2, 5] }, { 0: ['FingerUp', 3, 4, 8] }], Walk: PB_INC_RUNS, Kick: { 0: ['ClubPunch', 0, 0] }, Punch: { 0: ['StepPunch', 3, 6, 6] } },
  'Shadow Claw': [{ 0: ['ClawJab', 0, 1, 12] }, { 0: ['ClawJab', 2, 2] }, { 0: ['ClawJab', 3, 5, 5] }],
  'Thunder Punch': [{ 0: ['ClubPunch', 0, 0] }, PB_INC_RUNS, { 0: ['ClubPunch', 1, 3, 9] }],
  'Pay Day': [{ 0: ['PalmSlam', 0, 2, 7] }, { 0: ['PalmSlam', 3, 5, 8] }, { 0: ['PalmSlam', 6, 6] }],
  // its feet
  Acrobatics: [PB_INC_CROUCHES, PB_INC_TURNS, PB_INC_TURNS, { 0: ['FlyingKick', 1, 3, 4] }, PB_INC_TURNS, { 0: ['HeelKick', 1, 3, 5] }, PB_INC_TURNS, { 0: ['DropKick', 2, 4, 3] }, PB_INC_TURNS],
  'Blaze Kick': [PB_INC_CROUCHES, PB_INC_TURNS, { 0: ['SpunKick', 0, 0] }, { 0: ['SpunKick', 1, 4, 5] }, { 0: ['SquatsLow', 0, 0] }],
  'Double Kick': [PB_INC_RUNS, PB_INC_RUNS, { 0: ['KneeKick', 1, 5, 3], 24: ['HeelKick', 1, 3, 6] }, { 0: ['ArmsHigh', 1, 2, 6] }],
  'Low Kick': [{ 0: ['LowSweep', 0, 0] }, { 0: ['LowSweep', 1, 1], 3: ['LowSweep', 2, 6, 7] }],
  'Mega Kick': { Charge: { 0: ['SquatsLow', 0, 2, 11] }, Walk: PB_INC_RUNS, FlyingKick: { 0: ['FlyingKick', 0, 1, 4], 8: ['FlyingKick', 2, 7, 5] } },
  'U-turn': [PB_INC_CROUCHES, { 0: ['FlyingKick', 1, 2, 5] }, { 0: ['FlyingKick', 3, 3], 8: ['TurnsOver', 0, 5, 3, true] }],
  Trailblaze: [PB_INC_CROUCHES, PB_INC_RUNS, { 0: ['LungeGrab', 2, 4, 6] }],
  // its head and its jaws
  'Iron Head': [PB_INC_CROUCHES, { 0: ['HeadSmash', 2, 7, 6] }],
  'Flame Charge': [{ 0: ['BigSteps', 0, 5, 3, true] }, { 0: ['HeadSmash', 0, 1, 5] }, { 0: ['HeadSmash', 2, 7, 5] }],
  'Flare Blitz': { Charge: [{ 0: ['DaresIt', 0, 4, 6] }, { 0: ['SquatsLow', 1, 1] }], Hurt: { 0: ['DropKick', 3, 3], 24: ['Winces', 0, 2, 10] } },
  Bite: [PB_INC_CROUCHES, { 0: ['LeapUp', 1, 3, 6] }, { 0: ['LungeGrab', 2, 3, 12] }, { 0: ['LungeGrab', 4, 5, 6] }],
  Crunch: [PB_INC_CROUCHES, { 0: ['LungeGrab', 0, 0] }, { 0: ['LungeGrab', 1, 1] }, { 0: ['LungeGrab', 2, 5, 12] }],
  'Fire Fang': [PB_INC_CROUCHES, { 0: ['LungeGrab', 1, 1] }, { 0: ['LungeGrab', 2, 3, 12], 24: ['LungeGrab', 4, 5, 6] }],
  'Leech Life': [PB_INC_RUNS, { 0: ['LungeGrab', 1, 1] }, { 0: ['LungeGrab', 2, 3, 9, true] }, { 0: ['LungeGrab', 3, 5, 7] }],
  Lick: { Charge: { 0: ['DaresIt', 0, 1, 6] }, Walk: PB_INC_RUNS, Attack: { 0: ['LungeGrab', 1, 5, 4] } },
  // the fire of its belt
  'Fire Blast': [PB_INC_BELT_LIGHTS, { 0: ['BeltBlast', 0, 0], 9: ['BeltBlast', 1, 3, 9] }],
  'Fire Spin': [PB_INC_BELT_LIGHTS, { 0: ['BeltWinds', 0, 0], 3: ['BeltBlast', 1, 2, 7, true] }],
  Flamethrower: [{ 0: ['BeltWinds', 0, 1, 6, true], 22: ['BeltBlast', 0, 0], 26: ['BeltBlast', 1, 2, 6, true] }],
  'Scorching Sands': [{ 0: ['SquatsLow', 0, 2, 8] }, { 0: ['RoarsLoud', 0, 1, 3], 6: ['RoarsLoud', 2, 4, 6, true] }],
  'Heat Wave': [PB_INC_BELT_LIGHTS, PB_INC_BELT_FIRES, PB_INC_BELT_FIRES, PB_INC_BELT_FIRES],
  Overheat: [PB_INC_BELT_LIGHTS, { 0: ['BeltBlast', 0, 0], 16: ['BeltBlast', 1, 2, 6, true] }],
  'Will-O-Wisp': [PB_INC_BELT_LIGHTS],
  // out of its mouth, and from between its hands
  'Blast Burn': [PB_INC_CROUCHES, { 0: ['LeapUp', 1, 3, 6] }, { 0: ['TurnsOver', 0, 5, 2] }, { 0: ['LeapSlam', 5, 5] }, { 0: ['LandsFist', 1, 2, 12], 30: ['DaresIt', 1, 4, 7] }],
  'Hyper Beam': [{ 0: ['DaresIt', 0, 4, 9], 46: ['RoarsLoud', 0, 1, 20] }, { 0: ['RoarsLoud', 2, 3, 6, true] }],
  'Dark Pulse': [{ 0: ['SquatsLow', 0, 2, 9], 28: ['RoarsLoud', 1, 2, 9], 48: ['RoarsLoud', 2, 3, 6, true] }],
  'Focus Blast': [{ 0: ['PalmSlam', 0, 1, 12] }, { 0: ['PalmSlam', 1, 1], 6: ['StepPunch', 3, 5, 9] }],
  // for the crowd
  'Swords Dance': [{ 0: ['LariatWinds', 0, 2, 5] }, PB_INC_WHIRLS, { 0: ['LariatEnd', 1, 4, 5], 20: ['ArmsHigh', 1, 4, 10] }],
  Outrage: [{ 0: ['RoarsLoud', 0, 5, 7] }, PB_INC_RUNS, { 0: ['PalmSlam', 2, 5, 4] }, PB_INC_RUNS, { 0: ['RisingHook', 1, 4, 4] }, PB_INC_RUNS, { 0: ['LariatTurn', 1, 7, 5] }],
  'Temper Flare': { Double: { 0: ['LeapUp', 1, 3, 3], 9: ['SquatsLow', 0, 0], 13: ['LeapUp', 1, 3, 3], 22: ['SquatsLow', 0, 0], 26: ['LeapUp', 1, 3, 3], 35: ['SquatsLow', 0, 0] }, Walk: PB_INC_RUNS, Attack: { 0: ['StepPunch', 3, 6, 9] } },
  Thrash: { Charge: { 0: ['RoarsLoud', 0, 5, 6] }, Rotate: PB_INC_WHIRLS, Attack: [{ 0: ['ClubPunch', 1, 1] }, { 0: ['HeadSmash', 3, 3] }, { 0: ['StepPunch', 3, 3] }, { 0: ['PalmSlam', 3, 3] }], Double: [{ 0: ['RisingHook', 2, 2] }, { 0: ['SpunKick', 1, 3, 6] }, { 0: ['KneeKick', 2, 2] }, { 0: ['SwingsUp', 4, 8, 4] }] },
  'Nasty Plot': [{ 0: ['DaresIt', 0, 4, 8] }, { 0: ['FingerUp', 0, 3, 5] }],
  Protect: [{ 0: ['GuardArms', 0, 0] }],
  'Scary Face': [{ 0: ['DaresIt', 2, 4, 6] }, { 0: ['RoarsLoud', 2, 4, 6] }],
  'Sunny Day': [{ 0: ['ArmsHigh', 0, 0], 10: ['ArmsHigh', 1, 2, 10, true] }],
  'Double Team': [PB_INC_RUNS],
  Torment: [{ 0: ['DaresIt', 0, 4, 4] }, { 0: ['FingerUp', 1, 4, 5] }],
  Toxic: [{ 0: ['SquatsLow', 0, 2, 7] }, { 0: ['RoarsLoud', 1, 5, 8] }],
}; // prettier-ignore

/* ----------------------------------------------------------------------------------------------- What of its own it adds */

/** The great golden cross its two arms cut as they come down on the foe, as in the anime. */
const pbIncGoldenCross = pbTkAtBlow((b, user, target) => {
  const at = pbLmBody(target), life = 20, long = 52 * Math.max(user.scale, target.bodyH / 40); // prettier-ignore
  const draw = (ctx, t, age) => {
    const u = 1 - (1 - Math.min(1, (age + 2) / 6)) ** 2, alpha = (life - age) / 9; // prettier-ignore
    for (const way of [-1.05, -2.09]) pbIncDrawCrescent(ctx, at, way, long * u, long * 0.1 * Math.min(1, alpha), PB_INC_GOLD, alpha);
  };
  b.visual({ layer: 'top', owner: 'arena', life, draw });
  pbLmSparks(b, at, PB_FIRE_EMBERS, 14, [2, 5]);
});

/** Its fist blazes orange as it pays the foe back, and leaves a streak of it. */
function pbIncPaysBack(b, user) {
  const LASTS = 34, trail = []; // prettier-ignore
  b.visual({
    layer: 'top',
    life: LASTS,
    draw: (ctx, t, age) => {
      if (user.hidden || !user.action) return;
      const { x, y } = pbIncFist(user), r = 6 * user.scale * Math.min(1, age / 8, (LASTS - age) / 8); // prettier-ignore
      trail.push({ x, y });
      if (trail.length > 7) trail.shift();
      pbDrawFire(ctx, x, y, (dx, dy) => Math.max(...trail.map((at, n) => pbFireHeat(dx + x - at.x, dy + y - at.y, r * (0.4 + 0.09 * n), PB_FIRE_UP, 1.6))), 34 * user.scale, t, PB_FIRE_UP, 1); // prettier-ignore
    },
  });
}

/** The effects added to a move, by the tick of its playing they come at: (b, user, target) => void. */
const PB_INC_ADDS = { 'Cross Chop': pbIncGoldenCross, Revenge: { 16: pbIncPaysBack } };

for (const name in PB_INC_ACTS) PB_INC_LOOKS[name] = pbZrActing(PB_INC_ACTS[name], PB_INC_ADDS[name]);
