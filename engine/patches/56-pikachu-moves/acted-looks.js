// Engine patch 56-pikachu-moves: the moves that stay as the engine plays them, acted out in the sheet's poses (pbTfActed, patch 55).

/** @typedef {[string, number, number, number?, boolean?]} PbPkPart  a part of a pose: its name, the first and the last frame, the ticks a
 *  frame (3), and whether it goes on over and over (or stays on the last) */

/** @type {Object<number, PbPkPart>}  (parts by the ticks they start after) */
const PB_PK_RUNS = { 0: ['Sprint', 0, 13, 2, true] };
const PB_PK_BRACES = { 0: ['Brace', 0, 0] };
const PB_PK_SITS = { 0: ['SitCalm', 0, 1, 12, true] };
const PB_PK_FEELS_CHEEKS = { 0: ['CheekTouch', 0, 5, 4, true] };
const PB_PK_WINDS_UP = { 0: ['LeanToss', 0, 4, 4] };
const PB_PK_ARRIVES = { 0: ['QuickDash', 6, 12, 1] };

/** What it does for each pose the engine's playing puts it in, one after another; null: it goes on with what it was doing. In an Idle that
 *  is not listed it rests. */
const PB_PK_ACTS = {
  // running into the target
  'Double-Edge': [{ 0: ['RunUp', 0, 8, 3] }, { 0: ['Sprint', 0, 13, 1, true], 10: ['BellyRam', 3, 9, 4] }],
  'Take Down': [{ 0: ['RunUp', 0, 6, 3] }, PB_PK_RUNS, null, { 0: ['BellyRam', 4, 9, 3] }, null, PB_PK_RUNS],
  Facade: [{ 0: ['RunUp', 0, 8, 3] }, { 0: ['BellyRam', 1, 9, 2] }, { 0: ['RollAway', 0, 7, 5] }],
  Trailblaze: [{ 0: ['RunUp', 0, 6, 2] }, PB_PK_RUNS, { 0: ['BellyRam', 4, 9, 3] }],
  'Extreme Speed': [PB_PK_ARRIVES, PB_PK_ARRIVES, PB_PK_ARRIVES],
  'Volt Switch': [{ 0: ['SparkBurst', 0, 0], 16: ['Sprint', 0, 13, 1, true] }, { 0: ['SideHop', 0, 4, 2] }],
  Rollout: [{ 0: ['SideHop', 0, 1, 7] }, { 0: ['RollAway', 0, 6, 2, true] }, { 0: ['RollAway', 7, 7] }],
  // blows
  Headbutt: [{ 0: ['HeadJab', 0, 0] }, PB_PK_RUNS, null, { 0: ['HeadJab', 0, 1, 3] }, { 0: ['HeadJab', 2, 7, 3] }],
  'Double Kick': [PB_PK_RUNS, null, { 0: ['MuleKick', 2, 8, 2], 23: ['MuleKick', 1, 8, 2], 42: ['MuleKick', 9, 11, 4] }],
  'Mega Kick': { Charge: PB_PK_BRACES, Walk: PB_PK_RUNS, Attack: { 0: ['MuleKick', 1, 3, 3], 9: ['MuleKick', 4, 11, 5] } },
  'Knock Off': [{ 0: ['FlatSpin', 0, 1, 6] }, PB_PK_RUNS, { 0: ['FlatSpin', 1, 10, 2] }],
  'Rock Smash': [{ 0: ['TailSmash', 0, 2, 6] }, { 0: ['TailSmash', 3, 6, 1] }, { 0: ['TailSmash', 7, 11, 3] }, { 0: ['TailSmash', 12, 15, 4] }],
  'Brick Break': [PB_PK_RUNS, PB_PK_WINDS_UP, { 0: ['LeanToss', 5, 6, 1] }, { 0: ['LeanToss', 7, 11, 5] }],
  'Dynamic Punch': [{ 0: ['LeanToss', 0, 4, 7] }, PB_PK_RUNS, { 0: ['LeanToss', 5, 11, 2] }],
  'Focus Punch': [{ 0: ['LeanToss', 0, 4, 9] }, PB_PK_RUNS, { 0: ['LeanToss', 5, 11, 2] }],
  Counter: [{ 0: ['Brace', 0, 0], 22: ['LeanToss', 0, 4, 6] }, PB_PK_RUNS, { 0: ['LeanToss', 5, 6, 2] }, { 0: ['LeanToss', 7, 11, 4] }], // (once hit: until then it waits in its guard, patch 124)
  Feint: [PB_PK_RUNS, { 0: ['SideHop', 0, 4, 2] }, { 0: ['HeadJab', 0, 7, 2] }],
  'Fake Out': [PB_PK_RUNS, { 0: ['Clap', 0, 3, 3] }, { 0: ['Clap', 4, 4] }, { 0: ['RollAway', 0, 7, 2] }, { 0: ['Clap', 0, 4, 2] }],
  Slam: [{ 0: ['TailFlip', 0, 0] }, { 0: ['TailFlip', 1, 3, 7], 22: ['TailFlip', 4, 8, 4] }],
  'Body Slam': [{ 0: ['Leap', 0, 0], 10: ['Leap', 1, 5, 4], 30: ['BellyRam', 4, 6, 4], 48: ['BellyRam', 7, 9, 4] }],
  'Seismic Toss': [PB_PK_RUNS, { 0: ['HeaveUp', 0, 2, 2] }, { 0: ['HeaveUp', 3, 6, 10] }, { 0: ['HeaveUp', 7, 14, 2] }],
  Strength: [{ 0: ['HeaveUp', 0, 1, 5] }, PB_PK_RUNS, { 0: ['HeaveUp', 2, 4, 3] }, { 0: ['HeaveUp', 5, 7, 13] }, { 0: ['HeaveUp', 8, 14, 3] }, null],
  'Play Rough': [{ 0: ['RunUp', 0, 6, 2] }, { 0: ['RollPlay', 0, 8, 2, true] }, { 0: ['RollAway', 0, 6, 2, true] }, PB_PK_FEELS_CHEEKS],
  Endeavor: [null, null, null, null, null, PB_PK_RUNS, { 0: ['HeadJab', 0, 0] }, { 0: ['HeadJab', 1, 7, 2] }],
  Dig: [{ 0: ['Leap', 1, 6, 3] }, { 0: ['ScrewDive', 0, 5, 2], 12: ['ScrewDive', 6, 15, 1, true] }, { 0: ['ScrewDive', 6, 15, 1, true], 28: ['Leap', 6, 13, 4] }],
  Fly: [{ 0: ['Leap', 0, 0] }, { 0: ['Leap', 1, 3, 4] }, { 0: ['BellyRam', 4, 6, 3, true] }, { 0: ['BellyRam', 7, 9, 6] }],
  // from afar
  Electroweb: [{ 0: ['TailFlip', 0, 1, 13] }, { 0: ['TailFlip', 4, 8, 4] }],
  Swift: [{ 0: ['FlatSpin', 0, 2, 4] }, { 0: ['FlatSpin', 3, 10, 3], 24: ['FlatSpin', 3, 10, 3] }],
  'Charge Beam': [{ 0: ['SparkThrust', 0, 0] }, { 0: ['SparkThrust', 0, 3, 4, true], 26: ['SparkThrust', 4, 4] }, { 0: ['SparkThrust', 5, 8, 3], 24: ['SparkThrust', 9, 12, 3] }, null],
  'Signal Beam': [{ 0: ['SparkThrust', 0, 4, 6] }, { 0: ['SparkThrust', 5, 6, 3], 6: ['SparkThrust', 7, 8, 4, true], 54: ['SparkThrust', 9, 12, 3] }],
  'Zap Cannon': [{ 0: ['SparkThrust', 0, 4, 10] }, { 0: ['SparkThrust', 5, 8, 2] }, null],
  'Rising Voltage': [{ 0: ['ThunderCall', 0, 10, 2] }, { 0: ['ThunderCall', 11, 13, 3], 9: ['ThunderCall', 14, 18, 3, true] }, { 0: ['ThunderCall', 14, 18, 3, true], 24: ['ThunderCall', 19, 24, 3] }],
  'Shock Wave': [{ 0: ['JoltCast', 3, 7, 3] }, { 0: ['JoltCast', 8, 14, 3] }],
  'Thunder Wave': [{ 0: ['JoltCast', 0, 6, 3] }, { 0: ['JoltCast', 7, 14, 4] }],
  'Electric Terrain': [{ 0: ['JoltCast', 0, 6, 4] }, { 0: ['JoltCast', 7, 14, 3] }],
  'Grass Knot': [{ 0: ['JoltCast', 0, 2, 2] }, { 0: ['JoltCast', 3, 6, 2] }, { 0: ['JoltCast', 7, 9, 4, true] }],
  'Pay Day': [PB_PK_WINDS_UP, { 0: ['LeanToss', 5, 11, 2] }, null],
  Present: [{ 0: ['LeanToss', 0, 3, 5] }, { 0: ['LeanToss', 4, 11, 4] }, null, null, null],
  Toxic: [PB_PK_WINDS_UP, { 0: ['LeanToss', 5, 11, 3] }],
  Surf: [{ 0: ['JoltCast', 0, 9, 9] }, { 0: ['SurfRide', 0, 0] }], // (on the engine's board: its Surf was drawn for Pikachu)
  // no blow
  Agility: [{ 0: ['QuickDash', 0, 4, 3], 14: ['Dart', 0, 6, 2, true] }],
  'Double Team': [{ 0: ['Dart', 0, 6, 2, true] }],
  Protect: [PB_PK_BRACES],
  Reflect: [PB_PK_BRACES],
  'Light Screen': [{ 0: ['TurnAbout', 0, 14, 2], 30: ['Brace', 0, 0] }],
  Curse: [{ 0: ['SkullDrill', 0, 5, 6] }, PB_PK_BRACES],
  'Calm Mind': [PB_PK_SITS],
  Refresh: [PB_PK_SITS],
  Wish: [PB_PK_SITS, null, null],
  'Magnet Rise': [{ 0: ['SparkBurst', 0, 0], 18: ['SparkBurst', 1, 6, 5, true] }],
  Charm: [PB_PK_FEELS_CHEEKS, { 0: ['Wave', 2, 11, 3] }],
  'Nasty Plot': [PB_PK_FEELS_CHEEKS, { 0: ['Wave', 2, 8, 3] }],
  'Fake Tears': [PB_PK_FEELS_CHEEKS, null],
  Yawn: [PB_PK_FEELS_CHEEKS, null],
  'Draining Kiss': [PB_PK_FEELS_CHEEKS, { 0: ['CheekRub', 2, 4, 4] }, PB_PK_FEELS_CHEEKS],
  Sing: [{ 0: ['Wave', 2, 17, 4, true] }],
  'Follow Me': [{ 0: ['TurnAbout', 0, 14, 2], 30: ['Wave', 2, 17, 3, true] }, null],
  Encore: [{ 0: ['Clap', 0, 4, 3, true] }],
  'Rain Dance': [{ 0: ['TurnAbout', 0, 14, 2, true] }, { 0: ['Wave', 2, 17, 3, true] }, null],
}; // prettier-ignore

/**
 * What `acts` have it do as the engine's playing puts it in `pose`, its `plays`-th: they are listed in the order of its plays, or, for a
 * playing that is not the same each time, by the pose's name: one act, or a list, the next each time it goes over into that pose (`turns`:
 * how often it has).
 */
function pbPkNextAct(acts, pose, was, plays, turns) {
  if (Array.isArray(acts)) return acts[plays - 1];
  const own = pose !== was && acts[pose];
  if (!Array.isArray(own)) return own;
  turns[pose] = (turns[pose] || 0) + 1;
  return own[turns[pose] - 1];
}

/** The look of a move acted out so, for any Pokémon with poses of its own: `hasPoses(user)`, without which the engine's playing stays. */
function pbPkActing(acts, hasPoses = pbPkHasPoses) {
  function* look(b, user, target, move, { plain }) {
    if (!hasPoses(user)) return yield* plain();
    let act = null, start = 0, was = null; // (was: the pose the playing had it in before)
    const turns = {};
    yield* pbTfActed(user, plain, ({ i, pose, since, plays }) => {
      if (since === 0) {
        const next = pbPkNextAct(acts, pose, was, plays, turns);
        if (next) [act, start] = [next, i];
        else if (pose === 'Idle' && was !== 'Idle') act = pbTfRest(user);
        else if (pose === 'Hurt' || pose === 'Pain') act = user.freezeFrame = null; // (as the engine shows it)
        was = pose;
      }
      if (!act) return;
      const at = i - start, from = Object.keys(act).findLast((tick) => tick <= at), [part, first, last, ticks = 3, loops] = act[from];
      const n = Math.floor((at - from) / ticks), count = last - first + 1;
      user.tilt = 0; // (the poses are drawn turned already)
      pbLsHold(user, part, first + (loops ? n % count : Math.min(n, count - 1)));
    }, true);
  }
  look.pbOwnSize = false;
  return look;
}
for (const [name, acts] of Object.entries(PB_PK_ACTS)) PB_PK_LOOKS[name] = pbPkActing(acts);
