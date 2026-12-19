// Engine patch 29-stand-in-poses: a Pokémon asked for a pose it does not have plays the nearest one it has, instead of standing idle.
//
// A move drawn for one Pokémon is lent to many others, and asks for that Pokémon's poses. Pelipper's Hydro Pump (the one most Pokémon
// use) plays SpAttack, which three Pokémon in four lack: the engine stood them in Idle while the jet came out of them. The stand-ins are
// the ones the engine picks itself in the few moves that think of it.

/** Pose → what stands in for it (and, if that is missing too, what stands in for that). A pose not listed still falls back to Idle. */
const PB_STAND_IN_POSES = {
  // shots, breaths and cries: the mouth opens
  SpAttack: 'Shoot', Emit: 'Shoot', Gas: 'Shoot', Roar: 'Shoot', Sing: 'Shoot', Sound: 'Shoot',
  // blows
  Strike: 'Attack', QuickStrike: 'Attack', Slam: 'Attack', Punch: 'Attack', Kick: 'Attack', Stomp: 'Attack', HitGround: 'Attack',
  Slice: 'Attack', Slap: 'Attack', Scratch: 'Attack', Bite: 'Attack', Lick: 'Attack', LeapForth: 'Attack',
  Swing: 'Attack', Double: 'Attack', Shoot: 'Attack', MultiStrike: 'Double', MultiScratch: 'Double',
  // gathering strength
  RearUp: 'Charge', Pose: 'Charge', Appeal: 'Charge', Dance: 'Charge', DeepBreath: 'Charge', Swell: 'Charge', Withdraw: 'Charge',
  Shake: 'Charge', Rumble: 'Charge', Shock: 'Charge', Coil: 'Charge',
  // turning about (Ricochet: spinning at the foe; Special0: rolled into a ball), flying
  Twirl: 'Rotate', Tumble: 'Rotate', Ricochet: 'Rotate', Special0: 'Rotate',
  FlapAround: 'Walk',
  // hurting
  Pain: 'Hurt', Cringe: 'Hurt',
};

/** Fliers whose Walk is steps, not flight: Dialga, Palkia, Giratina, Arceus, Kyurem, Solgaleo, Landorus's Therian Forme. */
const PB_WALKS_ON_LEGS = new Set([483, 484, 487, 493, 646, 791, '0645-0001']);

/** @returns {string} the pose the fighter plays for `pose`: its own, else a stand-in it has, else `pose` (the engine then plays Idle) */
function pbPoseFor(fighter, pose) {
  const { sp: { anims }, spec } = fighter;
  // Flying with no Hover of its own: its Walk, where it beats its wings or glides; one that would step on air hangs in Idle. Named here,
  // or the engine starts Hover again every tick and it stays on one frame.
  if (pose === 'Hover' && !anims.Hover) {
    const steps = PB_WALKS_ON_LEGS.has(spec.dex) || PB_WALKS_ON_LEGS.has(parseInt(spec.dex, 10));
    return anims.Walk && !steps ? 'Walk' : 'Idle';
  }
  let found = pose;
  while (found && !anims[found]) found = PB_STAND_IN_POSES[found];
  return found || pose;
}

/**
 * The same for a pose held on some of its frames. Their numbers are those of the sheet the move was drawn for, so on a stand-in they
 * only tell the wind-up (from frame 0 or 1) from the blow, which is held where the stand-in's sheet has it: after `hit`, up to `ret`.
 * @returns {[string, number, number]} the pose, and the first and last frame to hold
 */
function pbHeldPoseFor(fighter, pose, from, to) {
  const found = pbPoseFor(fighter, pose);
  const { hit, ret } = fighter.sp.anims[found] || {};
  if (found === pose || hit == null) return [found, from, to];
  if (from < 2) return [found, Math.min(from, hit), Math.min(to, hit)];
  return [found, hit + 1, to > from ? Math.max(hit + 1, ret || 0) : hit + 1];
}

/** What Fighter.play is to play: [pose, options]. */
function pbPlayedPose(fighter, pose, options) {
  if (options.holdFrom == null) return [pbPoseFor(fighter, pose), options];
  const [found, holdFrom, holdTo] = pbHeldPoseFor(fighter, pose, options.holdFrom, options.holdTo);
  return [found, { ...options, holdFrom, holdTo }];
}
