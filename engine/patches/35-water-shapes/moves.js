// The moves of engine patch 35-water-shapes (prelude.js).

/** Pool ids of the Water moves left as they are drawn. */
const PB_WATER_AS_DRAWN = new Set([
  // their rain falls in straight thin drops, not in tongues
  'kingdraD:Rain Dance',
  'luvdisc:Rain Dance',
  'wormadam:Rain Dance',
  // what looks like splashes are its teeth
  'dracovish:Fishious Rend',
]);

/** Marks each Water move of the engine's species table with its kind of water, or null. */
function pbMarkWaterMoves(table) {
  for (const id of PB_WATER_AS_DRAWN) {
    const [species, name] = id.split(':'),
      move = table[species]?.moves?.find((m) => m.name === name);
    if (move) move.pbFlame = null;
  }
  // (species share moves: one named above keeps its mark under every other species)
  for (const { moves } of Object.values(table))
    for (const move of moves || [])
      if (move.type === 'water' && move.pbFlame === undefined) move.pbFlame = move.name === 'Muddy Water' ? 'mud' : 'water';
}
