// Engine patch 30-acted-moves: no Pokémon stands idle while its own attack is under way.
//
// The engine's move authors put many users back in Idle too early: the rocks, meteors or wave are still on their way while the one who
// called them stands about, for up to two and a half seconds; a few (Metagross's Rock Slide) never pose at all. For the moves listed
// here (moves.js), the user acts through those stretches instead: it gathers strength until the attack comes, and roars while it does.
// Moves that stand still on purpose are not listed: those that tip or lift the Idle sprite themselves (Snorlax's High Horsepower), and
// the rest after an attack has struck, a recharge included.

/**
 * @typedef {[string, number]} PbActedStep  a pose, and until how many ticks into the stretch of standing it is played
 * @typedef {{ opening?: PbActedStep[], after?: PbActedStep[] }} PbActedPlan  what the user does where the move leaves it standing:
 *   before the move has played any pose, and after it has
 */

/** Poses gone round in as long as they last; any other is held on its blow. */
const PB_LOOPED_POSES = new Set(['Idle', 'Hover', 'Charge', 'Walk', 'Twirl']);

/** Plays a pose of a plan, or the nearest the Pokémon has (patch 29). */
function pbPlayActed(user, pose) {
  if (PB_LOOPED_POSES.has(pose)) return user.play(pose, { loop: true });
  const { hit = 0, ret } = user.sp.anims[pbPoseFor(user, pose)] || {};
  user.play(pbPoseFor(user, pose), { holdFrom: hit + 1, holdTo: Math.max(hit + 1, ret || 0) });
}

/** What pbActOut keeps of one use of a move. The pose its user came with counts as standing. */
const pbActedState = (user) => ({ options: user.animOpts, standing: true, posed: false, still: 0, step: undefined });

/** After each tick of a move with a plan: if the move has left its user standing, the user plays the plan's pose for that moment. */
function pbActOut(state, user, { opening = [], after = [] }) {
  if (user.animOpts !== state.options) {
    // (every play of a pose comes with options of its own: the move has played one)
    const standing = user.anim === 'Idle';
    if (!standing) state.posed = true;
    if (!standing || !state.standing) state.still = 0;
    Object.assign(state, { options: user.animOpts, standing, step: undefined });
  }
  if (!state.standing) return;
  const step = (state.posed ? after : opening).find(([, until]) => state.still < until);
  state.still++;
  if (step === state.step) return;
  pbPlayActed(user, step ? step[0] : user.airborne ? 'Hover' : 'Idle');
  Object.assign(state, { options: user.animOpts, step });
}

/** Makes the moves of PB_ACTED_MOVES (moves.js), found in the engine's species table, play their plans. */
function pbAddActedMoves(table) {
  for (const [id, plan] of Object.entries(PB_ACTED_MOVES)) {
    const [species, name] = id.split(':');
    const move = table[species]?.moves?.find((m) => m.name === name);
    if (!move) continue;
    const { run } = move;
    move.run = function* (battle, user, target) {
      const ticks = run.call(this, battle, user, target);
      const state = pbActedState(user);
      try {
        for (;;) {
          const { done, value } = ticks.next();
          if (done) return value;
          pbActOut(state, user, plan);
          yield value;
        }
      } finally {
        ticks.return(); // (broken off: the move cleans up after itself)
      }
    };
  }
}
