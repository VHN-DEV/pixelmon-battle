// Engine patch 02-mon-size: every Pokémon is drawn at its real height, on one scale for all.
//
// The scale is 1.7 m = 36 px, the one the engine's md() already used. Every Pokémon is drawn in proportion, giants too, as huge
// beside a trainer as the anime shows them; nothing is drawn under 8 px, so tiny ones stay visible. A fighter's radius and bodyH
// follow its drawn size. G-Max forms, and dex codes missing from PB_SIZE (heights.js), keep the engine's own size. A form taller
// or shorter than its base species has its own height: Hoopa Unbound 6.5 m, Ultra Necrozma 7.5 m, Shaymin Sky 0.4 m, Kyurem
// Black 3.3 m / White 3.6 m, Zygarde 10% 1.2 m / Complete 4.5 m, Dialga / Palkia Origin 7.0 / 6.3 m, ...
// Trainers are drawn PB_TRAINER_SCALE times larger to stand about 1.6 m on the same scale.
// A ranked battle with a Pokémon taller than PB_ARENA_ROOM_METRES gets a bigger arena (pbArenaLayout), so a giant still fits.
// The engine calls pbFit where it builds a fighter, pbArenaLayout where it starts a ranked battle, and scales trainers where it
// draws them (edits.js).

/** Trainers' sprites (about 25 px tall) are drawn this many times larger, so they stand about 1.6 m on the Pokémon's scale. */
var PB_TRAINER_SCALE = 1.36;

/**
 * Drawn height of a Pokémon from its real height.
 * @param {number} heightMetres
 * @returns {number} px: 36 per 1.7 m, never under 8
 */
function pbHeightPx(heightMetres) {
  return Math.max(8, (36 * heightMetres) / 1.7);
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

/** The tallest Pokémon a ranked arena has room for, in metres: a battle with a taller one gets a bigger arena. */
var PB_ARENA_ROOM_METRES = 5;
/**
 * The arenas' layouts held upright, by arena (filled in edits.js where the engine makes its wide ones): taller than wide, the trainers
 * at the top and the bottom, for a phone held upright. The engine draws and fights on both; its ranked battles only used the wide ones.
 */
var pbUprightLayouts = {};

/**
 * The layout a ranked battle uses (singles, Doubles, Tag or free-for-all): a copy of its arena's, so a page may give it the shape of
 * its canvas (H). When a Pokémon in it stands taller than PB_ARENA_ROOM_METRES, the arena is up to twice as wide and deep (in
 * quarter steps), so that a giant drawn at its real height still fits; the camera pulls back to show it all. The engine builds its
 * arenas from this size, as it does for its own bigger battles. A battle's teams' list may carry arenaGrowth (more room still) and
 * arenaUpright (the arena's upright layout).
 * @param {object} layout     the arena's own layout (the engine's XP[arena], or pbUprightLayouts[arena]): F0's sizes for it
 * @param {Array<string|undefined>} dexes  the dex codes of every Pokémon in the battle, Mega forms included
 * @param {number} [growth]  how much more room than that the battle asks for, in arena widths (0.5: half as wide again)
 * @returns {object} its copy, as big as the battle needs
 */
function pbArenaLayout(layout, dexes, growth = 0) {
  let tallest = Math.max(0, ...dexes.map((dex) => (PB_SIZE[dex] ? pbHeightPx(PB_SIZE[dex][0]) : 0)));
  let k = Math.min(2, Math.max(1, Math.ceil((tallest / pbHeightPx(PB_ARENA_ROOM_METRES)) * 4) / 4) + growth);
  return { ...structuredClone(layout), worldW: Math.round(layout.worldW * k), worldH: Math.round(layout.worldH * k) };
}
