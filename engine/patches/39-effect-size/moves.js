// The moves of engine patch 39-effect-size (prelude.js) that keep their size, whoever uses them.

/** Moves that take up the whole arena, or lay something out on it. */
const PB_FIELD_WIDE = new Set([
  'Rain Dance',
  'Sunny Day',
  'Sandstorm',
  'Hail',
  'Electric Terrain',
  'Grassy Terrain',
  'Misty Terrain',
  'Psychic Terrain',
  'Trick Room',
  'Tailwind',
  'Haze',
  'Perish Song',
  'Stealth Rock',
  'Spikes',
  'Toxic Spikes',
  'Sticky Web',
  'Surf',
  'Muddy Water',
  'Earthquake',
  'Magnitude',
  'Bulldoze',
]);

/**
 * Marks the moves drawn at their user's real size already: this project's own for the legendaries, held by the species of patches 07, 21
 * and 54. (Dragon Ascent, Kyogre's Hydro Pump, Reshiram's flares and the page's origin-moves.js carry the mark where they are made.)
 * shortcut: Smeargle draws one it has sketched as large as the legendary does, give the mark the owner's size if that is ever noticed.
 * @param {object} table  the engine's species table
 */
function pbMarkOwnSizeMoves(table) {
  for (const holder of ['pbLegendMoves', 'pbLugiaMoves', 'pbMewtwoMoves']) for (const move of table[holder]?.moves || []) move.pbOwnSize = true;
}
