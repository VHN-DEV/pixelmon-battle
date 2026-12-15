// Engine patch 02-mon-size: every Pokémon is drawn at its real height, on one scale for all.
//
// The scale is 1.7 m = 36 px, the one the engine's md() already used. Up to 2 m a Pokémon is drawn in proportion; above 2 m its
// height is compressed (power 0.48, at most 120 px) so giants still fit the arena, and nothing is drawn under 8 px, so tiny ones stay
// visible. A fighter's radius and bodyH follow its drawn size. G-Max forms, and dex codes missing from PB_SIZE (heights.js), keep the
// engine's own size. A form taller or shorter than its base species has its own height: Hoopa Unbound 6.5 m, Ultra Necrozma 7.5 m,
// Shaymin Sky 0.4 m, Kyurem Black 3.3 m / White 3.6 m, Zygarde 10% 1.2 m / Complete 4.5 m, Dialga / Palkia Origin 7.0 / 6.3 m, ...
// Trainers are drawn PB_TRAINER_SCALE times larger to stand about 1.6 m on the same scale.
// The engine calls pbFit where it builds a fighter, and scales trainers where it draws them (edits.js).

/** Trainers' sprites (about 25 px tall) are drawn this many times larger, so they stand about 1.6 m on the Pokémon's scale. */
var PB_TRAINER_SCALE = 1.36;

/**
 * Drawn height of a Pokémon from its real height.
 * @param {number} heightMetres
 * @returns {number} px: 36 per 1.7 m up to 2 m, compressed above (power 0.48), never under 8 or over 120
 */
function pbHeightPx(heightMetres) {
  return Math.min(120, Math.max(8, heightMetres <= 2 ? (36 * heightMetres) / 1.7 : ((36 * 2) / 1.7) * Math.pow(heightMetres / 2, 0.48)));
}

/**
 * Rescales a fighter so its species is drawn at its real height, a giant (rkGiant) still that many times larger.
 * Does nothing for a species missing from PB_SIZE.
 * @param {object} fighter  the fighter being built: its scale, radius and bodyH are set
 * @param {object} species  its species entry: dex, scale, radius, bodyH, rkGiant
 */
function pbFit(fighter, species) {
  let size = PB_SIZE[species?.dex]; // [real height in metres, px its idle sprite shows]
  if (!size) return;
  let factor = (pbHeightPx(size[0]) * (species.rkGiant || 1)) / (size[1] * (species.scale || 1));
  fighter.scale = (species.scale || 1) * factor;
  species.radius && (fighter.radius = Math.max(4, species.radius * factor));
  species.bodyH && (fighter.bodyH = Math.max(7, species.bodyH * factor));
}
