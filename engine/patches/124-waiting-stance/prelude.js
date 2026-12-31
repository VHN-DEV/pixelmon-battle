// Engine patch 124-waiting-stance: how a Pokémon stands while it waits to be struck, for Counter and Mirror Coat (the engine's vTt), and for
// Metal Burst. It waited in the pose it gathers power in (Charge), whoever it was. Now each waits in a guard of its own: Squirtle and Golem
// draw into their shells, Sandslash and Donphan roll up, Poliwrath, Hitmonchan and Hariyama hold their fists or palms up, Graveler covers
// its face, Mr. Mime leans on its wall of air, Wobbuffet salutes, Bisharp holds its blade before its face, Archaludon plants itself with its
// arms spread, as in the anime (EP1355); those with poses from a Smash-style sheet take their guard there. Who is not listed gathers in a pose
// that is a guard already: crouched on four legs, claws crossed (Weavile), pillars planted (Conkeldurr).
//
// Its edge shines silver, coming and going, as Glaceon's did in Mirror Coat (EP548). It is the same light and the same pose for Counter and
// Mirror Coat: the engine calls out only "Stance", so that the foe cannot tell which of the two it is. Metal Burst, which shows itself by the
// shields and blades the engine draws round it, keeps the guard and the light until it strikes back. The rules and the times are the engine's.

/** The pose of its own sheet (tools/sprites, <dex>s) one waits in, by its number: the pose, its frame, or the first and the last. */
const PB_WS_OWN = {
  '0009': ['GuardBack', 0], '0025': ['Brace', 0], '0068': ['GuardArms', 0], '0094': ['ShadeGuard', 0, 1], '0097': ['GuardsFace', 0], '0143': ['Guards', 0, 1],
  '0157': ['GuardStand', 2], '0254': ['GuardArms', 0, 1], '0257': ['GuardUp', 3], '0303': ['JawGuard', 2], '0359': ['LowStalk', 1],
  '0428': ['ReadyStance', 0, 5], '0448': ['GuardUp', 0, 1], '0571': ['GuardArms', 1],
}; // prettier-ignore

/** The same out of the sheets everybody has, by the sheet's name. */
const PB_WS_STANCES = {
  '0006': ['Attack', 4], '0006x': ['Attack', 5], '0006y': ['Attack', 4], '0007': ['Withdraw', 0], '0009m': ['Withdraw', 0],
  '0028': ['Withdraw', 0], '0028a': ['Withdraw', 0], '0031': ['Attack', 0],
  '0034': ['Double', 0], '0036': ['Withdraw', 3], '0062': ['Swing', 0], '0065': ['Attack', 2], '0067': ['Swing', 0], '0075': ['Attack', 0],
  '0076': ['Withdraw', 0], '0106': ['Withdraw', 0], '0107': ['Attack', 3], '0112': ['Attack', 3], '0122': ['Swing', 0],
  '0123': ['Double', 0], '0124': ['Attack', 2], '0125': ['Attack', 2], '0126': ['Attack', 2], '0145ga': ['Attack', 3], '0160': ['Attack', 0],
  '0181': ['Attack', 2], '0186': ['Attack', 6], '0195': ['Swing', 0], '0202': ['Double', 0], '0212': ['Attack', 9], '0215': ['Attack', 2],
  '0225': ['Attack', 3], '0227': ['Attack', 5], '0227m': ['Attack', 2], '0232': ['Withdraw', 5], '0248': ['Attack', 0],
  '0248m': ['Attack', 0], '0260': ['Attack', 8], '0272': ['Attack', 3], '0277': ['Attack', 0], '0286': ['Attack', 3],
  '0289': ['Double', 0], '0295': ['Attack', 3], '0297': ['Strike', 4], '0302': ['Swing', 0], '0305': ['Attack', 2], '0306': ['Attack', 2], '0306m': ['Attack', 2],
  '0311': ['Attack', 3], '0312': ['Attack', 3], '0342': ['Swing', 0], '0356': ['Punch', 1], '0454': ['Attack', 5],
  '0464': ['Attack', 0], '0468': ['Attack', 2], '0477': ['Attack', 0], '0497': ['Attack', 0], '0534': ['Attack', 4], '0553': ['Attack', 0],
  '0560': ['Attack', 1], '0589': ['Attack', 0], '0612': ['Attack', 2], '0612s': ['Attack', 2], '0625': ['Shoot', 0], '0745m': ['Attack', 0], '0815': ['Double', 0], '0862': ['Swing', 0],
  '0865': ['Swing', 0], '0884': ['Attack', 0], '0968': ['Attack', 0], '0982': ['Attack', 3], '0983': ['Attack', 2], '1018': ['Attack', 1],
}; // prettier-ignore

/** Its light: silver. */
const PB_WS_SILVER = { rim: [226, 234, 246] };

/** The pose fighter `f` waits in: of its own sheet, of everybody's (a skin or another colour: as the Pokémon itself), or none. */
function pbWsStanceOf({ sp }) {
  const own = PB_WS_OWN[sp.dex.slice(0, 4)];
  return own && sp.anims[own[0]] ? own : PB_WS_STANCES[sp.dex] || PB_WS_STANCES[sp.dex.split('-')[0]];
}

/** Fighter `user` begins to wait: the light comes, and goes when `waits` says no more. */
function pbWsBegins(b, user, waits = () => user.rkStance) {
  const { tick } = b;
  if (!pbWsStanceOf(user)) user.play(user.sp.anims.Charge ? 'Charge' : 'Idle', { loop: true });
  pbOsShines(b, user, PB_WS_SILVER, () => (waits() ? 0.5 + 0.5 * Math.sin((b.tick - tick) * 0.14) : 0));
}

/** Holds it there, a tick at a time. */
function pbWsWaits(user, tick) {
  const [pose, first, last = first] = pbWsStanceOf(user) || [];
  if (pose) pbLsHold(user, pose, first + (Math.floor(tick / 10) % (last - first + 1)));
}
