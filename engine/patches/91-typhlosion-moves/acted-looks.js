// Engine patch 91-typhlosion-moves: Typhlosion's other moves are the engine's own playing, acted out in the poses of the Smash sheet
// (pbPkActing, patch 56, says how the table is read), some with the sheet's fire added. Iron Tail stays as it is: there is no tail to speak
// of, on the sheet or off it.

/** @type {Object<number, PbPkPart>} */
const PB_TY_CROUCHES = { 0: ['CollarFlare', 0, 0] }, PB_TY_FLARES = { 0: ['CollarFlare', 0, 2, 6], 18: ['CollarFlare', 1, 2, 5, true] }, PB_TY_LIGHTS = { 0: ['CollarLit', 0, 4, 6] }, PB_TY_HEAD_BACK = { 0: ['HeadBack', 0, 2, 5] }; // prettier-ignore
const PB_TY_BREATHES = { 0: ['FireBreath', 0, 2, 4], 12: ['FireBreath', 1, 2, 5, true] }, PB_TY_RUNS = { 0: ['FourRun', 0, 3, 2, true] }, PB_TY_POUNCES = { 0: ['Pounce', 1, 2, 6] }, PB_TY_REELS = { 0: ['Reeling', 0, 1, 6] }; // prettier-ignore
const PB_TY_LEAPS = { 0: ['UpLeap', 0, 3, 3] }, PB_TY_LANDS = { 0: ['UpLeap', 4, 5, 5] }, PB_TY_CURLS = { 0: ['BallRoll', 0, 1, 4] }, PB_TY_ROLLS = { 0: ['BallRoll', 2, 4, 2, true] }, PB_TY_UNCURLS = { 0: ['BallRoll', 5, 6, 5] }; // prettier-ignore
const PB_TY_DRAWS_BACK = { 0: ['PalmSwing', 0, 0] }, PB_TY_PUNCHES = { 0: ['PalmSwing', 1, 3, 4] }, PB_TY_LIFTS_ARM = { 0: ['ArmDrop', 0, 0] }, PB_TY_CHOPS = { 0: ['ArmDrop', 1, 2, 5] }; // prettier-ignore
const PB_TY_LIFTS_CLAW = { 0: ['ClawRake', 0, 1, 8] }, PB_TY_RAKES = { 0: ['ClawRake', 1, 4, 3] }, PB_TY_REARS = { 0: ['NeckWhip', 0, 2, 7] }, PB_TY_BUTTS = { 0: ['NeckWhip', 3, 5, 6] }, PB_TY_HOLDS_ON = { 0: ['GuardStand', 1, 2, 7, true] }; // prettier-ignore

const PB_TY_ACTS = {
  // its head
  Headbutt: [PB_TY_RUNS, PB_TY_RUNS, PB_TY_RUNS, { 0: ['NeckWhip', 2, 3, 3] }, PB_TY_BUTTS],
  'Iron Head': [PB_TY_REARS, PB_TY_BUTTS],
  'Zen Headbutt': [PB_TY_REARS, { 0: ['NeckWhip', 2, 2], 3: ['NeckWhip', 3, 5, 6] }],
  'Fire Fang': [{ 0: ['NeckWhip', 0, 2, 4] }, { 0: ['NeckWhip', 2, 2] }, PB_TY_BUTTS],
  // its claws and its fists
  'Aerial Ace': [PB_TY_CROUCHES, { 0: ['FourRun', 0, 3, 2, true], 12: ['ClawRake', 1, 4, 4] }],
  Cut: [{ 0: ['ClawRake', 0, 0] }, PB_TY_RUNS, PB_TY_RUNS, { 0: ['ClawRake', 1, 4, 4] }],
  'Crush Claw': [PB_TY_RUNS, PB_TY_LIFTS_CLAW, PB_TY_RAKES, PB_TY_LANDS],
  'Fury Cutter': [PB_TY_RUNS, { 0: ['ClawRake', 1, 1] }, { 0: ['ClawRake', 2, 4, 3] }, { 0: ['ClawRake', 1, 1] }, { 0: ['ClawRake', 2, 4, 3] }, PB_TY_LANDS],
  'Brick Break': [PB_TY_RUNS, PB_TY_LIFTS_ARM, PB_TY_LIFTS_ARM, PB_TY_CHOPS],
  'Rock Smash': { Walk: PB_TY_RUNS, Swing: { 0: ['ArmDrop', 0, 0], 19: ['ArmDrop', 1, 2, 6] } },
  'Thunder Punch': [PB_TY_DRAWS_BACK, PB_TY_DRAWS_BACK, PB_TY_PUNCHES],
  'Throat Chop': [PB_TY_DRAWS_BACK, PB_TY_DRAWS_BACK, { 0: ['PalmSwing', 0, 0], 3: ['PalmSwing', 1, 3, 4] }],
  Endeavor: [PB_TY_REELS, { 0: ['Reeling', 1, 1] }, PB_TY_CROUCHES, { 0: ['Reeling', 1, 1] }, PB_TY_CROUCHES, PB_TY_RUNS, PB_TY_LIFTS_CLAW, PB_TY_RAKES],
  Thrash: { Charge: PB_TY_FLARES, Rotate: PB_TY_RUNS, Attack: { 0: ['ClawRake', 1, 3, 2] }, Double: { 0: ['NeckWhip', 2, 4, 2] }, Hurt: { 0: ['Panting', 0, 2, 7, true] } },
  Strength: [PB_TY_CROUCHES, PB_TY_RUNS, { 0: ['GuardStand', 0, 2, 3] }, PB_TY_HOLDS_ON, PB_TY_LIFTS_ARM, PB_TY_CHOPS],
  'Seismic Toss': [PB_TY_POUNCES, { 0: ['GuardStand', 0, 2, 2] }, PB_TY_HOLDS_ON, { 0: ['ArmDrop', 0, 0], 7: ['ArmDrop', 1, 2, 6] }, PB_TY_LANDS],
  // its feet
  'Double Kick': { Walk: PB_TY_RUNS, Attack: { 0: ['KneeFlare', 1, 3, 3], 27: ['HindKick', 0, 3, 4] }, Pose: PB_TY_LANDS },
  'Low Kick': [PB_TY_CROUCHES, { 0: ['KneeFlare', 1, 3, 3] }],
  // all of it
  Tackle: [PB_TY_CROUCHES, PB_TY_POUNCES, { 0: ['CurlFlip', 3, 4, 6] }],
  'Body Slam': [{ 0: ['UpLeap', 0, 1, 6], 12: ['UpLeap', 2, 3, 9], 32: ['Pounce', 1, 2, 7], 48: ['UpLeap', 5, 5] }],
  'Scorching Sands': [{ 0: ['HeadBack', 0, 2, 8] }, PB_TY_BREATHES],
  'Double-Edge': [PB_TY_FLARES, { 0: ['Pounce', 1, 2, 8], 18: ['UpLeap', 4, 5, 6] }],
  'Take Down': [PB_TY_FLARES, PB_TY_RUNS, PB_TY_RUNS, { 0: ['Pounce', 1, 2, 8] }, PB_TY_REELS, PB_TY_RUNS],
  'Wild Charge': [PB_TY_FLARES, PB_TY_RUNS, PB_TY_REELS],
  'Giga Impact': [PB_TY_FLARES, { 0: ['Pounce', 1, 2, 4], 16: ['UpLeap', 4, 5, 6] }],
  'Quick Attack': [{ 0: ['FourRun', 0, 3, 2, true], 24: ['UpLeap', 5, 5] }],
  Facade: [PB_TY_RUNS, PB_TY_POUNCES, { 0: ['CurlFlip', 2, 4, 5] }],
  'Mega Kick': { Charge: { 0: ['CollarLit', 0, 4, 7] }, Walk: PB_TY_RUNS, Strike: { 0: ['KneeFlare', 0, 1, 4], 8: ['KneeFlare', 2, 3, 12] } },
  'Play Rough': [PB_TY_RUNS, { 0: ['UpLeap', 0, 4, 3], 15: ['CurlFlip', 1, 4, 3, true] }, PB_TY_POUNCES, PB_TY_LANDS],
  Rollout: [PB_TY_CURLS, PB_TY_ROLLS, PB_TY_UNCURLS],
  'Gyro Ball': [{ 0: ['BallRoll', 0, 1, 4], 8: ['BallRoll', 2, 4, 2, true], 104: ['BallRoll', 5, 6, 6] }],
  Dig: [PB_TY_CURLS, PB_TY_ROLLS, { 0: ['UpLeap', 2, 5, 6] }],
  'Rock Climb': [PB_TY_LEAPS, PB_TY_LEAPS, { 0: ['UpLeap', 2, 3, 4], 8: ['NeckWhip', 3, 5, 6] }],
  // the ground
  Earthquake: [{ 0: ['ArmDrop', 0, 0], 34: ['ArmDrop', 1, 2, 8] }],
  'Stomping Tantrum': [{ 0: ['ArmDrop', 0, 1, 6, true], 24: ['ArmDrop', 0, 0], 27: ['ArmDrop', 1, 2, 5] }],
  'Rock Slide': [PB_TY_CROUCHES, { 0: ['ArmDrop', 0, 0], 5: ['ArmDrop', 1, 2, 8] }, { 0: ['HeadBack', 0, 2, 5], 40: ['HeadBack', 3, 3] }],
  'Rock Tomb': [PB_TY_LEAPS, PB_TY_RUNS, PB_TY_LEAPS, PB_TY_CHOPS, PB_TY_LIGHTS, PB_TY_LEAPS, PB_TY_RUNS, PB_TY_LANDS],
  'Temper Flare': { Double: { 0: ['ArmDrop', 0, 1, 3] }, Walk: PB_TY_RUNS, Attack: { 0: ['NeckFlare', 2, 3, 7] } },
  // out of its mouth
  Flamethrower: [PB_TY_BREATHES],
  'Fire Blast': [PB_TY_FLARES, PB_TY_BREATHES],
  'Heat Wave': [PB_TY_FLARES, PB_TY_BREATHES, PB_TY_BREATHES, PB_TY_BREATHES],
  'Hyper Beam': [PB_TY_FLARES, PB_TY_BREATHES],
  'Solar Beam': [PB_TY_HEAD_BACK, PB_TY_BREATHES],
  'Focus Blast': [PB_TY_DRAWS_BACK, PB_TY_PUNCHES],
  Swift: [{ 0: ['HeadThrow', 0, 2, 4] }, { 0: ['HeadThrow', 3, 6, 6] }],
  Toxic: [{ 0: ['HeadThrow', 0, 2, 7] }, { 0: ['HeadThrow', 3, 5, 5], 24: ['HeadThrow', 6, 6] }],
  Extrasensory: [PB_TY_HEAD_BACK, { 0: ['HeadThrow', 2, 5, 6], 30: ['HeadThrow', 6, 6] }],
  // no blow
  Protect: [{ 0: ['GuardStand', 0, 2, 4] }],
  Counter: [{ 0: ['GuardStand', 0, 2, 5] }],
  Howl: [PB_TY_CROUCHES, { 0: ['HeadBack', 0, 2, 4], 28: ['HeadBack', 3, 3] }],
  'Sunny Day': [{ 0: ['HeadBack', 0, 2, 5], 56: ['CollarLit', 3, 4, 10] }],
  Curse: [PB_TY_LIGHTS, { 0: ['ArmDrop', 0, 0], 8: ['ArmDrop', 1, 2, 8] }],
  'Double Team': [PB_TY_RUNS],
  'Will-O-Wisp': [{ 0: ['CollarLit', 0, 3, 7], 28: ['CollarLit', 3, 4, 10, true] }],
}; // prettier-ignore

/** Hisuian Typhlosion calls its ghost fires with its arms. */
const PB_TY_CALLS = { 0: ['ParadeCast', 0, 1, 8] }, PB_TY_SENDS = { 0: ['ParadeCast', 2, 3, 7, true] }; // prettier-ignore
const PB_TY_HISUI_ACTS = {
  'Confuse Ray': [{ 0: ['ParadeCast', 0, 1, 8], 36: ['ParadeCast', 2, 4, 9] }],
  Hex: [PB_TY_CALLS, PB_TY_SENDS, { 0: ['ParadeCast', 2, 4, 9] }],
  'Night Shade': [{ 0: ['ParadeCast', 0, 1, 12], 90: ['ParadeCast', 2, 3, 8, true] }],
  Poltergeist: [PB_TY_CALLS, PB_TY_SENDS],
  Extrasensory: { Shoot: [{ 0: ['ParadeCast', 0, 1, 7] }, { 0: ['ParadeCast', 2, 4, 8] }] },
  'Calm Mind': [{ 0: ['ParadeCast', 0, 1, 14, true] }],
}; // prettier-ignore

/* ------------------------------------------------------------------------------------------------------- the effects added */

const pbTyCrown = (b, user) => pbTyGroundFire(b, 'crown.up', user.x, user.y + 5 * user.scale, user.scale);
/** Fire shooting up out of the ground where it stamps, to one side and the other. */
const pbTyStampFire = (side) => (b, user) => pbTyGroundFire(b, 'pillar.up', user.x + side * 13 * user.scale, user.y + 1, user.scale * 0.8, { flip: side < 0 });

/** The sheet's jets of fire out of its mouth, while it is in `pose` and the engine's stream pours, `life` ticks: they burn with it, as one.
 *  (Mawile's and Absol's sheets have the very same: patches 71 and 86.) */
function pbTyJets(pose, life) {
  const TILT = 0.26; // (how far down they point on the sheet)
  return (b, user, target) =>
    pbTyVisual(b, {
      layer: 'top',
      pbFlame: 'fire',
      life,
      draw(ctx, t, age, { jet }) {
        if (user.hidden || user.anim !== pose) return;
        const at = user.pt('head'), { flip, angle } = pbFxToward(pbLmAngle(at, pbLmBody(target)));
        pbFxFireAt(ctx, pbFxFrame(jet.out, t, 3), at, user.scale * 0.9 * Math.min(1, age / 8), { flip, angle: angle + (flip ? TILT : -TILT) });
      },
    });
}

/** The effects added to a move, by the tick of its playing they come at: (b, user, target) => void. */
const PB_TY_ADDS = {
  Flamethrower: { 6: pbTyJets('FireBreath', 106) },
  // (sparks between its jaws as they close)
  'Fire Fang': { 1: (b, user) => pbTyShows('NeckWhip', 3, 'spark.burst', { at: pbTyMouth, ticks: 4 })(b, user) },
  'Temper Flare': { 4: pbTyStampFire(1), 11: pbTyStampFire(-1), 18: pbTyStampFire(1), 25: pbTyStampFire(-1), 32: pbTyCrown },
  'Heat Wave': { 31: pbTyCrown, 62: pbTyCrown, 95: pbTyCrown },
};

const pbTyActing = (acts, name) => pbDcActing(acts, PB_TY_ADDS[name], pbBzHasPoses(acts));
for (const [name, acts] of Object.entries(PB_TY_ACTS)) {
  PB_TY_LOOKS[name] = pbTyActing(acts, name);
  PB_TY_HISUI_LOOKS[name] ??= PB_TY_LOOKS[name];
}
for (const [name, acts] of Object.entries(PB_TY_HISUI_ACTS)) PB_TY_HISUI_LOOKS[name] = pbTyActing(acts, name);
// (the engine has it strike with its back to the target, as a horse kicks; its poses are drawn as they strike)
PB_TY_LOOKS['Double Kick'] = PB_TY_HISUI_LOOKS['Double Kick'] = pbBzTurnsTo(['KneeFlare', 'HindKick'], PB_TY_LOOKS['Double Kick']);
