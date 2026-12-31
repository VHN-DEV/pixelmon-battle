// Engine patch 67-even-power (see edits.js): which moves never miss by dice.

/**
 * Moves that most Pokémon use without ever missing by dice, while a few missed as often as in the games: for those few, the throw that is
 * their accuracy (by its chance) and how it falls. The engine keeps such a table for Pokémon with No Guard, whose throws fall like this
 * too. One can still get out of the way of each of these moves.
 */
const PB_SURE_THROWS = {
  'Air Slash': { 0.95: true },
  Crabhammer: { 0.9: true },
  'Dragon Rush': { 0.75: true },
  'Focus Blast': { 0.7: true },
  'Gunk Shot': { 0.8: true },
  'Hammer Arm': { 0.9: true },
  Hurricane: { 0.7: true, 0.3: false },
  'Hydro Pump': { 0.8: true },
  'Leaf Storm': { 0.9: true },
  Megahorn: { 0.85: true },
  'Razor Shell': { 0.95: true },
  'Rock Slide': { 0.9: true },
  'Stone Edge': { 0.8: true },
  Toxic: { 0.9: true },
  'Will-O-Wisp': { 0.85: true },
};

/** Moves whose blows come one after the other: the first ones pushed even a foe that stood still out of the way of the rest. */
const PB_PUSH_LAST = new Set(['Air Slash', 'Dark Pulse', 'Lava Plume', 'Pay Day']);

/**
 * What a blow does (b.hit's options, its share of the move's power in `frac`), with its push kept back for the last blow of the move.
 * @returns {object} the options
 */
function pbPushesLast(user, target, move, blow) {
  if (!PB_PUSH_LAST.has(move?.name) || !(blow?.frac < 0.9)) return blow;
  let held = target.pbHeldPush;
  if (held?.by !== user || held.serial !== user.actionSerial)
    held = target.pbHeldPush = { by: user, serial: user.actionSerial, frac: 0, kb: 0 };
  held.frac += blow.frac;
  held.kb += blow.kb || 0;
  return { ...blow, kb: held.frac > 0.95 ? Math.min(held.kb, 6) : 0 };
}
