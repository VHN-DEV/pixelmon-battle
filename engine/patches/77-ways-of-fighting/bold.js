// Engine patch 77-ways-of-fighting: a side that is behind when the time is nearly up has nothing to lose and risks something.
//
// When the time is up the engine gives the battle to the side whose Pokémon have more of their HP left (DIt), a Free-for-all to the one with
// the most points. For the last seconds a Pokémon of the computer's, or the player's on Auto, whose side would lose then goes at its foe: it
// neither runs, hides, kites, buys time (83-gather-power) nor lets its foe begin, strikes again sooner and likes its strongest moves best. It
// still dodges and guards: only what costs time is over. Nothing makes it stronger.

const PB_BOLD = {
  /** With so many of the engine's frames left, if it is so far behind: 1 is all the HP of one Pokémon. */
  left: 45 * 60,
  behind: 0.1,
  /** It waits no longer than this for its next attack, ticks. */
  waits: 20,
  /** A move of this power it likes as much as ever, a stronger one more, a weaker one less. */
  usual: 80,
};

/** What each side has for the end of the time, by side (in a Free-for-all by player): 1 is all the HP of one Pokémon. */
function pbPointsOf(b) {
  if (b.royale) return b.royale.pts?.map((points) => points / 100) || [];
  const points = [0, 0];
  for (const { side, mons } of b.teams) for (const { fainted, hp, maxHp } of mons) if (!fainted) points[side] += Math.max(0, hp) / maxHp;
  return points;
}

/** Whether its side is behind and the time nearly up. */
function pbIsBold(b, f) {
  if (!(b.rk?.limitFrame - b.frame < PB_BOLD.left)) return false;
  const points = pbPointsOf(b),
    mine = points[b.royale ? f.team14?.royale : f.side];
  return mine < Math.max(...points) - PB_BOLD.behind;
}

/** Each time it thinks: it is in a hurry from then on, and says so, once a battle for its side. */
function pbTurnsBold(b, f) {
  if (!pbIsBold(b, f) || pbIsTold(b, f)) return;
  f.ai.nextAttack = Math.min(f.ai.nextAttack, b.tick + PB_BOLD.waits);
  const side = b.royale ? f.team14.royale : f.side;
  if ((b.pbBoldSides ||= new Set()).has(side)) return;
  b.pbBoldSides.add(side);
  const { x, y } = O(f);
  b.text(x, y - Math.max(44, f.bodyH * 0.5 + 14), 'ALL OR NOTHING!', { kind: 'status', color: '#ffb070', life: 70 });
  b.glint(f);
}
