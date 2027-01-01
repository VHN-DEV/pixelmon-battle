// Engine patch 133-own-tally: what each Pokémon did, counted on the fighter itself (f.pbTally), for the page's board after the battle.
// The engine counts by name (b.monStats): two of a species are one there, whichever team they are of, a regional form has the name of its
// species, a Zoroark in its Illusion that of the teammate it looks like; and it counts no knock-outs in a Free-for-all.

const pbNewTally = () => ({ dealt: 0, taken: 0, kos: 0, faints: 0 });

/** Counts for a fighter, or a copy of it that strikes or is struck in its place: a copy has the tally of the one it was made from. */
function pbCount(fighter, what, amount) {
  if (fighter.pbTally) fighter.pbTally[what] += amount;
}
