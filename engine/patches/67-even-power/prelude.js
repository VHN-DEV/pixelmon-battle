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
