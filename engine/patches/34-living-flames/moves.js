// The moves of engine patch 34-living-flames (prelude.js), and the colours of their fire.

/** The fires: the hues their moves are drawn in (degrees, from..to), and their bands, as PB_FIRE_BANDS (patch 33). */
const PB_FLAME_COLORS = {
  fire: { hues: [-14, 64], bands: PB_FIRE_BANDS },
  blue: {
    hues: [170, 285],
    bands: [
      [0, [28, 44, 160], 0.45],
      [0.1, [40, 74, 220], 0.95],
      [0.25, [62, 126, 255], 1],
      [0.46, [112, 184, 255], 1],
      [0.7, [188, 228, 255], 1],
      [0.95, [246, 252, 255], 1],
    ],
  },
  purple: {
    hues: [205, 375],
    bands: [
      [0, [70, 22, 140], 0.45],
      [0.1, [106, 40, 196], 0.95],
      [0.25, [150, 74, 246], 1],
      [0.46, [190, 126, 255], 1],
      [0.7, [226, 190, 255], 1],
      [0.95, [252, 245, 255], 1],
    ],
  },
  pink: {
    hues: [240, 375],
    bands: [
      [0, [128, 18, 100], 0.45],
      [0.1, [186, 36, 140], 0.95],
      [0.25, [242, 82, 184], 1],
      [0.46, [255, 142, 210], 1],
      [0.7, [255, 204, 232], 1],
      [0.95, [255, 246, 251], 1],
    ],
  },
};

/** Pool ids of the Fire moves whose fire is not orange. */
const PB_FLAME_COLOR_OF = {
  'ceruledge:Bitter Blade': 'purple',
  'typhlosionHisui:Eruption': 'purple',
  'chandelure:Flamethrower': 'purple',
  'chandelure:Overheat': 'purple',
  'gardevoirM8D:Mystical Fire': 'pink',
  'flutterMane:Mystical Fire': 'purple',
  'sylveon:Mystical Fire': 'purple',
  'mismagius:Mystical Fire': 'pink',
  'delphox:Mystical Fire': 'pink',
  'cofagrigus:Will-O-Wisp': 'blue',
  'gourgeistM8D:Will-O-Wisp': 'purple',
  'spiritombM8C:Will-O-Wisp': 'purple',
  'magmar:Will-O-Wisp': 'blue',
  'dusclops:Will-O-Wisp': 'blue',
  'chandelure:Will-O-Wisp': 'purple',
  'volcanion:Will-O-Wisp': 'blue',
};

/** Pool ids of the Fire moves left as they are drawn. */
const PB_FLAMES_AS_DRAWN = new Set([
  'moltresRG:Fire Blast', // patch 33
  'reshiram:Blue Flare',
  'reshiram:Fusion Flare',
  'infernape:Flare Blitz',
  'pbCommonMoves:Hidden Power Fire',
  // the site's own looks, kept over ours: Sacred Fire's sigil and rainbow-edged pillar, Gouging Fire's rush and shield of burning quills
  'entei:Sacred Fire',
  'gougingFire:Raging Fury',
  'gougingFire:Burning Bulwark',
  // light, not fire
  'exeggutorD:Sunny Day',
  'lurantis:Sunny Day',
  'moltresRG:Sunny Day',
  // hot wind, not fire
  'swoobat:Heat Wave',
]);

/** Marks every Fire move of the engine's species table with the colour of its fire (null: left as drawn); copies of a move keep the mark. */
function pbMarkFlameMoves(table) {
  const mark = (id, fire) => {
    const [species, name] = id.split(':'),
      move = table[species]?.moves?.find((m) => m.name === name);
    if (move) move.pbFlame = fire;
  };
  for (const id of PB_FLAMES_AS_DRAWN) mark(id, null);
  for (const [id, fire] of Object.entries(PB_FLAME_COLOR_OF)) mark(id, fire);
  // (species share moves: one named above keeps its mark under every other species)
  for (const { moves } of Object.values(table))
    for (const move of moves || []) if (move.type === 'fire' && move.pbFlame === undefined) move.pbFlame = 'fire';
}
