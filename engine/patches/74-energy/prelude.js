// Engine patch 74-energy: ENERGY, a battle played on one pool for all of a Pokémon's moves (edits.js). Only where b.pbUsesEnergy is set (the
// builder's "Năng lượng" switch); without it nothing here does anything.
//
// Every Pokémon has 100, on the field and on the bench alike, and gets 10 of it back a second. A move takes what it is worth, by its
// cooldown, which it keeps: Ember 15, Flamethrower 30, Fire Blast 50, Hyper Beam 80. One that costs more than is left has to wait. Basic
// attacks, guarding and leaping aside are free, so an empty Pokémon is in danger, not helpless.
//
// The computer saves up for a move that is only a little too dear yet, unless the foe is open now; it keeps away while it is empty and
// goes at a foe that is. (Liking cheap moves more as it ran low won it nothing, 25 battles to 24, and few big ones were left to see.)

const PB_ENERGY = {
  most: 100,
  perTick: 10 / 60,
  // what a second of cooldown costs, and the least and the most a move may (in fives); a status move strikes nobody: half of it
  attack: { perSecond: 8, least: 10, most: 80 },
  status: { perSecond: 4, least: 10, most: 40 },
  // the computer: how much it waits for when it saves up for a move, what counts as empty, and what that does to where it wants to go
  saves: 25,
  empty: 25,
  tired: { approach: 0.5, retreat: 1.7, hold: 0.5 },
  presses: { approach: 1.7, retreat: 0.4, bait: 0.5 },
};

/** What a move costs. */
function pbEnergyCost({ cat, cooldown }) {
  const { perSecond, least, most } = cat === 'status' || cat === 'stat' ? PB_ENERGY.status : PB_ENERGY.attack;
  return Math.max(least, Math.min(most, 5 * Math.round((((cooldown || 0) / 60) * perSecond) / 5)));
}

/** The energy a Pokémon has now. (Kept as what was left at a tick, so the bench needs no looking after.) */
function pbEnergyOf(b, f) {
  const { left, at } = f.pbEnergy || { left: PB_ENERGY.most, at: b.tick };
  return Math.min(PB_ENERGY.most, left + (b.tick - at) * PB_ENERGY.perTick);
}

/** How much of a move's cost it has, 0-1: 1 when it can pay, and always where battles have no energy. */
const pbEnergyFor = (b, f, move) => (b.pbUsesEnergy ? Math.min(1, pbEnergyOf(b, f) / pbEnergyCost(move)) : 1);

/** Whether the computer may plan a move: when it can pay, or soon if the foe is not open now (mode: the engine's, how the foe stands). */
const pbMayPlan = (b, f, move, mode) =>
  !b.pbUsesEnergy || pbEnergyCost(move) - pbEnergyOf(b, f) <= (mode === 'normal' ? PB_ENERGY.saves : 0);

/** A move begins: takes its cost. @returns {boolean} false when it cannot pay, and the move must not begin */
function pbPaysFor(b, f, move) {
  if (!b.pbUsesEnergy) return true;
  if (pbEnergyFor(b, f, move) < 1) return false;
  f.pbEnergy = { left: pbEnergyOf(b, f) - pbEnergyCost(move), at: b.tick };
  return true;
}

/** The battle stood still for `ticks` (a Mega Evolution): no energy for that time, as cooldowns do not run on in it. */
function pbEnergyWaits(f, ticks) {
  if (f?.pbEnergy) f.pbEnergy.at += ticks;
}

/** Where the computer wants to go between its moves (likes: the engine's weights): away while it is empty, at a foe that is. */
function pbEnergyMoves(b, f, foe, likes) {
  if (!b.pbUsesEnergy) return;
  const [own, theirs] = [pbEnergyOf(b, f), pbEnergyOf(b, foe)].map((energy) => energy < PB_ENERGY.empty);
  if (own === theirs) return;
  for (const [way, times] of Object.entries(own ? PB_ENERGY.tired : PB_ENERGY.presses)) likes[way] = (likes[way] || 0) * times;
}
