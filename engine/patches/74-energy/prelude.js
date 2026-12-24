// Engine patch 74-energy: ENERGY, a battle played on one pool for all of a Pokémon's moves (edits.js). Only where b.pbUsesEnergy is set (the
// builder's "Năng lượng" switch); without it nothing here does anything.
//
// Every Pokémon has 100 and gets 10 of it back a second, 20 while it rests on the bench. A move takes what it is worth, by its cooldown,
// which it keeps: Ember 15, Flamethrower 30, Fire Blast 50, Hyper Beam 80. One that costs more than is left has to wait. Guard and Dodge
// take 10 each and give 20 when an attack is stopped or missed by them: at the right moment they pay for themselves, at a wrong one they
// are wasted. Basic attacks are free, and 10 are back in a second, so an empty Pokémon is in danger, not helpless.
//
// The computer saves up for a move that is only a little too dear yet, unless the foe is open now; it keeps away while it is empty and
// goes at a foe that is; and it would rather have a Pokémon out that is full. (Liking cheap moves more as it ran low won it nothing, 25
// battles to 24, and few big ones were left to see.)

const PB_ENERGY = {
  most: 100,
  perTick: 10 / 60,
  // what a second of cooldown costs, and the least and the most a move may (in fives); a status move strikes nobody: half of it
  attack: { perSecond: 8, least: 10, most: 80 },
  status: { perSecond: 4, least: 10, most: 40 },
  // Guard and Dodge: what one takes, and what it gives when it was worth it; and how much faster energy comes back on the bench
  reflex: { costs: 10, earns: 20 },
  rests: 2,
  // the computer: how much it waits for when it saves up for a move, what counts as empty, and what that does to where it wants to go;
  // and what a full Pokémon is worth more than an empty one when it switches (one with all of its HP is worth 0.6 more than one with none)
  saves: 25,
  empty: 25,
  tired: { approach: 0.5, retreat: 1.7, hold: 0.5 },
  presses: { approach: 1.7, retreat: 0.4, bait: 0.5 },
  fresh: 1,
};

/** What a move costs. */
function pbEnergyCost({ cat, cooldown }) {
  const { perSecond, least, most } = cat === 'status' || cat === 'stat' ? PB_ENERGY.status : PB_ENERGY.attack;
  return Math.max(least, Math.min(most, 5 * Math.round((((cooldown || 0) / 60) * perSecond) / 5)));
}

/** The energy a Pokémon has now. (Kept as what was left at a tick, so the bench needs no looking after.) */
function pbEnergyOf(b, f) {
  const { left, at, rests } = f.pbEnergy || { left: PB_ENERGY.most, at: b.tick };
  return Math.min(PB_ENERGY.most, left + (b.tick - at) * PB_ENERGY.perTick * (rests ? PB_ENERGY.rests : 1));
}

/** Takes energy from it (below 0), or gives it some; rests: whether it is on the bench from now on. */
function pbAddEnergy(b, f, amount, rests = f.pbEnergy?.rests) {
  f.pbEnergy = { left: Math.min(PB_ENERGY.most, pbEnergyOf(b, f) + amount), at: b.tick, rests };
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
  pbAddEnergy(b, f, -pbEnergyCost(move));
  return true;
}

/**
 * Every tick of a fight, for every place on the field: who has come in or gone to the bench, and whether it can pay for a Guard or a
 * Dodge. Everybody who asks for one (the engine, the computer, the page's buttons) goes by the seat's guardReady and dodgeReady, so it is
 * these that wait; the engine's other dashes share the second one, and are too much for a second as well.
 * @param {object} b the engine's battle
 * @param {[object, object][]} places the engine's seats, each with its fighter
 */
function pbEnergyTick(b, places) {
  if (!b.pbUsesEnergy) return;
  for (const [seat, f] of places) {
    if (!seat || !f) continue;
    if (seat.pbOut !== f) {
      if (seat.pbOut) pbAddEnergy(b, seat.pbOut, 0, true);
      pbAddEnergy(b, f, 0, false);
      seat.pbOut = f;
    }
    if (pbEnergyOf(b, f) >= PB_ENERGY.reflex.costs) continue;
    for (const ready of ['guardReady', 'dodgeReady']) seat[ready] = Math.max(seat[ready] || 0, b.tick + 2);
  }
}

/** A Guard or a Dodge begins (pbEnergyTick has seen to it that it can be paid). */
function pbPaysReflex(b, f) {
  if (b.pbUsesEnergy) pbAddEnergy(b, f, -PB_ENERGY.reflex.costs);
}

/** A Guard or a Dodge was worth it. */
function pbEarnsReflex(b, f) {
  if (!b.pbUsesEnergy) return;
  pbAddEnergy(b, f, PB_ENERGY.reflex.earns);
  const { x, y } = O(f);
  b.text(x, y - 44, `+${PB_ENERGY.reflex.earns} ENERGY`, { kind: 'status', color: '#ffd23f', life: 50 });
}

/** An attack misses it: once for every leap aside (dodgedFrom: the engine's, and patch 69's). */
function pbMisses(b, f) {
  const leap = f?.dodgedFrom;
  if (!leap || leap.pbEarned || b.tick > leap.until) return;
  leap.pbEarned = true;
  pbEarnsReflex(b, f);
}

/** What its energy adds to how gladly the computer has a Pokémon out: 0 at half of it. */
const pbFreshness = (f) => (f.b?.pbUsesEnergy ? (pbEnergyOf(f.b, f) / PB_ENERGY.most - 0.5) * PB_ENERGY.fresh : 0);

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
