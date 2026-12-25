// Engine patch 45-lie-down: a Pokémon that faints falls and lies on the ground at its full size.
//
// Five Pokémon in six have no Faint animation. The engine kept those in Hurt and pressed them flat, down to 55% of their height. Now
// they reel in Hurt for a moment, then lie in a pose of their own sheets. The few with no such pose stay in Hurt, at full size.

/** Poses of a Pokémon on the ground, the best first. */
const PB_LYING_POSES = ['Fainted', 'Laying', 'Sleep'];
/** Ticks (60 a second) it reels from the last blow before it is down. */
const PB_REEL_TICKS = 12;

/** Once a tick for a fighter that has fainted; faintT counts them (view3d times the fall of its models by it). */
function pbLieDown(fighter) {
  fighter.faintT = (fighter.faintT || 0) + 1;
  const { anims } = fighter.sp;
  // (it lies down once it is on the ground)
  if (fighter.z > 0 && fighter.anim === 'Faint') fighter.animT = 0;
  if (anims.Faint || fighter.faintT < PB_REEL_TICKS || fighter.z > 0) return;
  const pose = PB_LYING_POSES.find((name) => anims[name]);
  if (pose && fighter.anim !== pose) fighter.play(pose);
}
