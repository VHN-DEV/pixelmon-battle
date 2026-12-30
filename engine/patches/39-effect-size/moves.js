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
 * Marks the moves drawn at their user's real size already: this project's own for Lugia and Mewtwo, held by the species of patches 21
 * and 54. (Dragon Ascent, Kyogre's Hydro Pump and the page's origin-moves.js carry the mark where they are made.)
 * shortcut: Smeargle draws one it has sketched as large as the legendary does, give the mark the owner's size if that is ever noticed.
 * The other legendaries' (patch 07) are drawn in the engine's pixels and grow like any move, but the small ones' (Victini, Jirachi) do
 * not shrink: a legendary's power is not to be the least on the arena.
 * @param {object} table  the engine's species table
 */
function pbMarkOwnSizeMoves(table) {
  for (const holder of ['pbLugiaMoves', 'pbMewtwoMoves']) for (const move of table[holder]?.moves || []) move.pbOwnSize = true;
  for (const move of table.pbLegendMoves?.moves || []) move.pbNoSmaller = true;
}
