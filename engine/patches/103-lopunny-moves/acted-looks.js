// Engine patch 103-lopunny-moves: Lopunny's other moves are the engine's own playing, acted out in the poses of the Smash sheets
// (pbPkActing, patch 56, says how the table is read), some with their effects added. Sleep Talk stays as it is: it does it asleep.

/** @type {Object<number, PbPkPart>} */
const PB_LP_RUNS = { 0: ['LightRun', 0, 3, 2, true] }, PB_LP_CROUCHES = { 0: ['CrouchLow', 0, 2, 4] }, PB_LP_LANDS = { 0: ['CrouchLow', 2, 5, 4] }, PB_LP_SPINS = { 0: ['TuckSpin', 0, 3, 2, true] }; // prettier-ignore
const PB_LP_COMES_DOWN = { 0: ['FallFeetFirst', 3, 5, 4] },
  PB_LP_GUARDS = { 0: ['HugsEars', 0, 3, 4] };
/** What it gathers it holds before its paw; then it strikes it off, or holds its paw out as long as it fires. */
const PB_LP_GATHERS = { 0: ['PawOut', 0, 5, 6, true] },
  PB_LP_PUSHES = { 0: ['PawPunch', 2, 6, 6] },
  PB_LP_FIRES = { 0: ['PawPunch', 2, 3, 3] };
/** Its ears stand up, and wave as it calls something down. */
const PB_LP_EARS_UP = { 0: ['EarsUp', 0, 2, 5], 15: ['EarsUp', 5, 6, 9, true] };

const PB_LP_ACTS = {
  // its feet
  'Close Combat': [
    PB_LP_RUNS,
    { 0: ['PawPunch', 2, 3, 3], 10: ['EarArc', 0, 2, 5], 25: ['EarArc', 3, 8, 5] }, // (blow after blow comes sooner than that: then it is the one throw)
    { 0: ['PawUpper', 2, 3, 3] },
    { 0: ['KickFlurry', 3, 4, 4] },
    { 0: ['EarFlick', 2, 3, 3] },
    { 0: ['HighSide', 3, 4, 4] },
    { 0: ['KickFlurry', 5, 6, 4] },
    { 0: ['EarSweep', 2, 3, 4] },
    { 0: ['LowHeel', 3, 4, 4] },
    { 0: ['TurnKick', 2, 3, 4] },
    { 0: ['KickFlurry', 7, 7], 3: ['KickFlurry', 8, 12, 7] },
  ],
  'Double Kick': [PB_LP_RUNS, PB_LP_RUNS, { 0: ['KickFlurry', 2, 2], 3: ['KickFlurry', 3, 4, 7], 17: ['TwirlKick', 0, 2, 4], 27: ['TwirlKick', 3, 7, 6] }, PB_LP_LANDS],
  Facade: [{ 0: ['SkipsUp', 0, 3, 5] }, { 0: ['EarTop', 0, 0] }, { 0: ['EarTop', 1, 5, 3], 15: ['EarTop', 6, 7, 8] }],
  'High Jump Kick': [PB_LP_RUNS, { 0: ['SkipsUp', 0, 1, 2], 4: ['SkipsUp', 1, 3, 4] }, { 0: ['FlyingHeel', 1, 5, 5] }],
  'Iron Tail': [PB_LP_CROUCHES, { 0: ['LightRun', 0, 3, 2, true], 12: ['TurnKick', 0, 1, 4], 20: ['TurnKick', 2, 7, 5] }],
  'Low Kick': [{ 0: ['LowHeel', 0, 2, 4] }, { 0: ['LowHeel', 2, 2], 3: ['LowHeel', 3, 7, 6] }],
  'Mega Kick': { Charge: { 0: ['ReadyStance', 0, 5, 6, true] }, Walk: PB_LP_RUNS, Attack: { 0: ['FlyingHeel', 0, 0], 5: ['FlyingHeel', 1, 3, 8], 29: ['FlyingHeel', 4, 5, 6] } },
  'Quick Attack': [{ 0: ['LightRun', 0, 3, 2, true], 18: ['FlyingHeel', 1, 5, 3] }, { 0: ['LightRun', 0, 0], 2: ['FlyingHeel', 1, 3, 4] }, { 0: ['LightRun', 2, 2], 2: ['LowHeel', 3, 5, 4] }, { 0: ['LightRun', 0, 0], 2: ['HighSide', 3, 7, 4] }], // (once, or three times)
  Retaliate: [{ 0: ['Startled', 0, 1, 8] }, PB_LP_RUNS, { 0: ['TurnKick', 1, 1], 3: ['TurnKick', 2, 3, 4] }, { 0: ['BackEars', 1, 1], 3: ['BackEars', 2, 6, 6] }],
  'Triple Axel': { Hop: [PB_LP_CROUCHES, { 0: ['AxeWheel', 5, 5], 4: ['AxeWheel', 6, 9, 7] }], Rotate: { 0: ['TwirlKick', 0, 7, 2, true] } },
  'U-turn': [PB_LP_CROUCHES, PB_LP_RUNS, { 0: ['FlyingHeel', 1, 1], 6: ['TuckSpin', 0, 3, 3, true], 28: ['FallFeetFirst', 3, 5, 5] }],
  // up, and down on them
  Acrobatics: [PB_LP_CROUCHES, PB_LP_SPINS, null, { 0: ['TwirlKick', 3, 7, 3] }, PB_LP_SPINS, { 0: ['EarSweep', 1, 1], 2: ['EarSweep', 2, 5, 3] }, PB_LP_SPINS, { 0: ['HeelDrop', 0, 1, 4] }, { 0: ['HeelDrop', 2, 3, 6], 14: ['TuckSpin', 0, 3, 3, true] }, PB_LP_COMES_DOWN],
  Bounce: [PB_LP_CROUCHES, { 0: ['SpringUp', 3, 6, 2], 8: ['SpringUp', 7, 10, 3], 46: ['HeelDrop', 1, 2, 4] }, { 0: ['HeelDrop', 3, 3], 7: ['CrouchLow', 2, 5, 4] }],
  Dig: [{ 0: ['JumpsHigh', 1, 4, 5] }, PB_LP_SPINS, { 0: ['PawUpper', 2, 4, 5], 15: ['SkipsUp', 1, 3, 4], 27: ['CrouchLow', 2, 5, 9] }],
  Splash: [{ 0: ['CrouchLow', 1, 2, 3] }, { 0: ['JumpsHigh', 2, 6, 5] }, { 0: ['FallsFlat', 2, 2] }, { 0: ['FallsFlat', 3, 4, 3] }, { 0: ['JumpsHigh', 2, 6, 5] }, { 0: ['FallsFlat', 2, 2] }, { 0: ['FallsFlat', 3, 5, 6] }],
  // its fists
  'Dizzy Punch': [{ 0: ['PawPunch', 0, 1, 6] }, PB_LP_RUNS, { 0: ['PawUpper', 2, 5, 5] }],
  'Drain Punch': [PB_LP_CROUCHES, PB_LP_RUNS, { 0: ['PawPunch', 2, 2], 6: ['PawPunch', 3, 3], 44: ['PawPunch', 4, 6, 7] }],
  'Fire Punch': [{ 0: ['PawPunch', 0, 1, 13], 26: ['PawPunch', 2, 6, 7] }],
  'Focus Punch': [{ 0: ['ReadyStance', 0, 5, 8, true] }, { 0: ['PawPunch', 0, 0] }, { 0: ['PawPunch', 1, 1], 3: ['PawPunch', 2, 2], 11: ['PawPunch', 3, 6, 7] }, { 0: ['ReadyStance', 0, 1, 7] }],
  'Ice Punch': [{ 0: ['PawPunch', 0, 1, 6] }, PB_LP_RUNS, { 0: ['PawPunch', 2, 6, 4] }],
  'Sky Uppercut': [{ 0: ['PawUpper', 0, 1, 9] }, { 0: ['PawUpper', 1, 1] }, { 0: ['PawUpper', 2, 3, 5], 10: ['SkipsUp', 1, 1], 24: ['SkipsUp', 2, 3, 5] }, PB_LP_COMES_DOWN, PB_LP_LANDS],
  'Thunder Punch': [{ 0: ['PawPunch', 0, 1, 9] }, PB_LP_RUNS, { 0: ['PawPunch', 1, 1], 3: ['PawPunch', 2, 6, 5] }],
  // its ears
  'Brutal Swing': { Hop: { 0: ['EarSwing', 0, 1, 6] }, Idle: [{ 0: ['EarSwing', 2, 2] }], Swing: { 0: ['EarSwing', 2, 2], 26: ['EarSwing', 3, 6, 4], 44: ['EarSweep', 1, 1], 49: ['EarSweep', 2, 5, 5] } }, // (it goes on putting itself in Idle)
  Cut: [{ 0: ['EarFling', 0, 1, 6] }, PB_LP_RUNS, null, { 0: ['EarFling', 1, 2, 2], 4: ['EarFling', 3, 6, 7] }],
  Endeavor: [{ 0: ['FallsFlat', 0, 2, 5] }, { 0: ['FallsFlat', 2, 2] }, { 0: ['FallsFlat', 3, 3] }, { 0: ['FallsFlat', 4, 4] }, { 0: ['FallsFlat', 4, 5, 7] }, PB_LP_RUNS, { 0: ['EarSlam', 0, 2, 7] }, { 0: ['EarSlam', 2, 2], 3: ['EarSlam', 3, 6, 6] }],
  'Fake Out': [PB_LP_RUNS, { 0: ['EarClap', 0, 2, 5], 14: ['EarClap', 3, 6, 4] }, { 0: ['SkipsUp', 1, 3, 4] }, PB_LP_LANDS],
  'Fury Cutter': [PB_LP_RUNS, { 0: ['EarFlick', 1, 1] }, { 0: ['EarFlick', 2, 3, 2] }, { 0: ['EarSweep', 1, 1] }, { 0: ['EarSweep', 2, 4, 3] }, { 0: ['SkipsUp', 2, 4, 6] }],
  'Giga Impact': [{ 0: ['ReadyStance', 0, 5, 8] }, { 0: ['EarStab', 1, 1], 3: ['EarStab', 2, 4, 11] }, { 0: ['Droops', 0, 1, 10, true] }],
  Headbutt: [PB_LP_CROUCHES, PB_LP_CROUCHES, PB_LP_CROUCHES, PB_LP_RUNS, { 0: ['EarStab', 2, 5, 5] }],
  Payback: { Charge: { 0: ['Winces', 0, 2, 6] }, Hop: [{ 0: ['SkipsUp', 0, 1, 3] }, { 0: ['SkipsUp', 2, 4, 4] }], Attack: { 0: ['EarArc', 2, 2], 6: ['EarArc', 3, 8, 4] } },
  'Play Rough': [PB_LP_CROUCHES, { 0: ['SkipsUp', 1, 3, 4], 12: ['LowSpin', 0, 4, 4], 28: ['EarFlick', 1, 4, 4], 44: ['EarSweep', 1, 5, 4], 61: ['TurnKick', 1, 7, 4] }, { 0: ['SkipsUp', 1, 3, 5] }, { 0: ['PawToFace', 0, 4, 4] }],
  'Rock Smash': { Walk: PB_LP_RUNS, Swing: { 0: ['EarSlam', 0, 2, 7], 21: ['EarSlam', 3, 6, 5] } },
  Strength: [{ 0: ['PawOut', 0, 1, 5] }, PB_LP_RUNS, { 0: ['EarClap', 3, 4, 5] }, { 0: ['EarsUp', 5, 6, 8] }, { 0: ['EarSlam', 1, 2, 3], 6: ['EarSlam', 3, 6, 7] }, { 0: ['Win', 2, 5, 5, true] }],
  // out of its paw
  'Aura Sphere': [PB_LP_GATHERS, { 0: ['PawPunch', 1, 1], 4: ['PawPunch', 2, 3, 8] }, { 0: ['PawPunch', 3, 6, 6] }],
  'Charge Beam': [{ 0: ['PawOut', 0, 0] }, PB_LP_GATHERS, PB_LP_FIRES, { 0: ['PawPunch', 4, 6, 5] }],
  'Focus Blast': [PB_LP_GATHERS, PB_LP_PUSHES],
  'Hyper Beam': [PB_LP_GATHERS, PB_LP_FIRES, { 0: ['Droops', 0, 1, 12, true] }],
  'Ice Beam': [PB_LP_GATHERS, PB_LP_FIRES],
  'Shadow Ball': [PB_LP_GATHERS, PB_LP_PUSHES],
  'Solar Beam': [PB_LP_GATHERS, PB_LP_FIRES],
  'Thunder Wave': [{ 0: ['PawOut', 0, 5, 3] }, PB_LP_PUSHES],
  Toxic: [{ 0: ['PawOut', 0, 5, 4] }, PB_LP_PUSHES],
  'Water Pulse': [{ 0: ['PawOut', 0, 5, 5], 26: PB_LP_PUSHES[0] }],
  // its ears call it down, or fan it over
  Blizzard: [{ 0: ['EarsUp', 0, 2, 3], 9: ['EarsUp', 5, 6, 6, true] }, { 0: ['EarsUp', 6, 7, 6, true] }, PB_LP_COMES_DOWN],
  'Grass Knot': [{ 0: ['CrouchLow', 0, 1, 3] }, { 0: ['CrouchLow', 2, 2] }, { 0: ['CrouchLow', 3, 4, 8, true], 54: ['CrouchLow', 4, 5, 8] }],
  'Hyper Voice': [{ 0: ['EarsUp', 0, 2, 8] }, { 0: ['EarsUp', 5, 6, 4, true] }],
  'Rain Dance': [{ 0: ['Sways', 0, 4, 6, true] }, { 0: ['EarsUp', 5, 6, 9, true] }, { 0: ['Sways', 0, 4, 5, true] }],
  'Shock Wave': [{ 0: ['EarsUp', 0, 2, 5] }, { 0: ['EarsUp', 5, 8, 5] }],
  'Sunny Day': [PB_LP_EARS_UP],
  Swift: [{ 0: ['EarSwing', 0, 2, 5] }, { 0: ['EarSwing', 3, 8, 8] }],
  Thunder: [PB_LP_EARS_UP],
  Thunderbolt: [{ 0: ['EarsUp', 0, 2, 8] }, { 0: ['EarsUp', 5, 5] }, { 0: ['EarsUp', 5, 6, 8, true] }, { 0: ['EarsUp', 7, 8, 8] }],
  // behind its ears
  'Mirror Coat': { Charge: PB_LP_GUARDS, Attack: PB_LP_PUSHES, Shoot: PB_LP_FIRES }, // (once it has caught something: until then the ranked rules have it wait)
  Protect: [PB_LP_GUARDS],
  // its airs
  Agility: [{ 0: ['CrouchLow', 0, 2, 4], 14: ['LightRun', 0, 3, 1, true], 52: ['CrouchLow', 2, 5, 5] }],
  'Cosmic Power': [{ 0: ['HugsEars', 0, 3, 5] }, { 0: ['TwirlKick', 0, 7, 3, true], 28: ['SplitLeap', 3, 5, 9], 55: ['HugsEars', 1, 3, 10, true] }, PB_LP_COMES_DOWN],
  'Double Team': [{ 0: ['Prances', 0, 2, 5, true] }],
  Encore: [{ 0: ['Win', 0, 1, 5], 10: ['Win', 2, 5, 6, true] }],
  'Fake Tears': [{ 0: ['Droops', 0, 1, 7, true] }, { 0: ['PawToFace', 0, 4, 4] }],
  'Healing Wish': [{ 0: ['HugsEars', 0, 3, 8] }, { 0: ['TwirlKick', 0, 7, 4, true] }, { 0: ['HugsEars', 1, 3, 8] }, { 0: ['FallsFlat', 0, 2, 5] }],
}; // prettier-ignore

/** Mega Lopunny's, of the two poses the sheet has of it: it kicks, and takes up its stance. */
const pbLpKick = (first, last) => ({ 0: ['KickFlurry', first, last, 4] });
const PB_LP_MEGA_ACTS = {
  'Close Combat': [
    null,
    { 0: ['KickFlurry', 3, 4, 4], 10: ['KickFlurry', 6, 7, 8], 26: ['KickFlurry', 8, 12, 5], 51: ['ReadyStance', 0, 5, 5] }, // (or the one throw)
    ...[pbLpKick(5, 6), pbLpKick(3, 4), pbLpKick(8, 9), pbLpKick(5, 6), pbLpKick(3, 4), pbLpKick(8, 9), pbLpKick(5, 6), pbLpKick(3, 4)],
    { 0: ['KickFlurry', 7, 7], 3: ['KickFlurry', 8, 12, 5], 28: ['ReadyStance', 0, 5, 5] },
  ],
  'Double Kick': [null, null, { 0: ['KickFlurry', 2, 2], 3: ['KickFlurry', 3, 4, 9], 21: ['KickFlurry', 7, 7], 27: ['KickFlurry', 8, 12, 5] }, { 0: ['ReadyStance', 0, 2, 4] }],
}; // prettier-ignore

/* ---------------------------------------------------------------------------------------------- What of the sheets it adds */

/** Earth flies up where it leaps off, or comes down. */
const pbLpEarth = (b, user) => pbLpBurst(b, 'leap.burst', { x: user.x, y: user.y + 1 }, { k: pbLpSize(user) * 1.15, ticks: 4 });
/** It leaps off so fast that the air shows below it. */
function pbLpLeapsOff(b, user) {
  pbLpEarth(b, user);
  pbLpVisual(b, {
    layer: 'depth',
    y: () => user.y - 1,
    life: 14,
    draw: (ctx, t, age, { leap }) => {
      if (user.hidden || user.skyHide) return;
      pbFxPieceAt(ctx, leap.air[0], { x: user.x, y: user.y - user.z - 12 * user.scale }, pbLpSize(user), {
        alpha: 0.85 * Math.min(1, (14 - age) / 6),
      });
    },
  });
}
/** Its foot flashes at `at` as it lands on the target. */
const pbLpGlints = pbTkAtBlow((b, user, target) =>
  pbLpBurst(
    b,
    'glint.kick',
    { x: (pbLmBody(target).x + user.x) / 2, y: pbLmBody(target).y },
    { k: pbLpSize(user) * 1.6, ticks: 5, flip: Math.cos(user.ang) < 0 },
  ),
);
/** Stars twinkle round it, one after the other. */
function pbLpTwinkles(b, user) {
  const AT = [[15, -30, 'large', 0], [-14, -14, 'large', 8], [-17, -32, 'small', 14], [13, -16, 'small', 4], [20, -24, 'small', 20]], LASTS = 14; // prettier-ignore
  pbLpVisual(b, {
    layer: 'top',
    life: 42,
    draw: (ctx, t, age, { twinkle }) => {
      for (const [x, y, part, from] of AT) {
        const u = (age - from) / LASTS;
        if (u > 0 && u < 1)
          pbFxPieceAt(
            ctx,
            twinkle[part][0],
            { x: user.x + x * user.scale, y: user.y - user.z + y * user.scale },
            pbLpSize(user) * 1.4 * Math.sin(u * Math.PI),
          );
      }
    },
  });
}

/** It turns to the target: its ears are drawn from the side only. */
const pbLpTurns = (b, user, target) => user.face(Math.cos(pbLmAngle(user, target)) < 0 ? Math.PI : 0);

/** The effects added to a move, by the tick of its playing they come at: (b, user, target) => void. */
const PB_LP_ADDS = {
  Bounce: { 14: pbLpLeapsOff, 71: pbLpEarth },
  'High Jump Kick': { 14: pbLpEarth, ...pbLpGlints },
  'Double Kick': pbLpGlints,
  'Low Kick': pbLpGlints,
  'Triple Axel': pbLpGlints,
  Encore: { 10: pbLpTwinkles },
  'Sunny Day': { 1: pbLpTurns },
};

for (const name in PB_LP_ACTS) {
  const own = pbZrActing(PB_LP_ACTS[name], PB_LP_ADDS[name]);
  if (!PB_LP_MEGA_ACTS[name]) {
    PB_LP_LOOKS[name] = own;
    continue;
  }
  const mega = pbZrActing(PB_LP_MEGA_ACTS[name]);
  PB_LP_LOOKS[name] = Object.assign((b, user, ...rest) => (user.sp.anims.EarFlick ? own : mega)(b, user, ...rest), { pbOwnSize: false });
}
/** The engine has it kick with its back to the target, as a horse does: it turns round to it. */
PB_LP_LOOKS['Double Kick'] = pbBzTurnsTo(['KickFlurry', 'TwirlKick'], PB_LP_LOOKS['Double Kick']);
