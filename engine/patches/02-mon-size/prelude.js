// Engine patch 02-mon-size: every Pokémon is drawn at its real height, on one scale for all.
//
// The scale is 1.7 m = 36 px, the one the engine's md() already used. Every Pokémon is drawn in proportion, giants too, as huge
// beside a trainer as the anime shows them; nothing is drawn under 8 px, so tiny ones stay visible. A fighter's radius and bodyH
// follow its drawn size. Dex codes missing from PB_SIZE (heights.js) keep the engine's own size. A form taller or shorter than its
// base species has its own height: Primal Groudon 5 m, Hoopa Unbound 6.5 m, Shaymin Sky 0.4 m, Zygarde 10% 1.2 m / Complete 4.5 m, ...
// One the anime draws bigger or smaller than its Pokédex height is drawn so (PB_ANIME_SCALE, heights.js): the ones it shows side
// by side, a legendary trio or two rivals, as big as each other.
// Nothing is drawn over PB_TALLEST_METRES, the most an arena has room for: most G-Max forms (17 to 75 m) and Eternamax stand there.
// Trainers are drawn PB_TRAINER_SCALE times larger to stand about 1.6 m on the same scale.
// A ranked battle with a Pokémon taller than PB_ARENA_ROOM_METRES gets a bigger arena (pbArenaLayout), so a giant still fits.
// The engine calls pbFit where it builds a fighter, pbArenaLayout where it starts a ranked battle, and scales trainers where it
// draws them (edits.js).

/** Trainers' sprites (about 25 px tall) are drawn this many times larger, so they stand about 1.6 m on the Pokémon's scale. */
var PB_TRAINER_SCALE = 1.36;

/** The tallest a Pokémon is drawn, in metres (Eternatus): a G-Max form's 35 m would be taller than the biggest arena is deep. */
var PB_TALLEST_METRES = 20;

/**
 * The widest body two Pokémon keep each other away with, however big they are drawn (Steelix's): giants kept further apart stand out
 * of the reach of their own moves, and the battle goes to the time limit with hardly a blow.
 */
var PB_WIDEST_RADIUS = 60;

/**
 * Drawn height of a Pokémon from its real height.
 * @param {number} heightMetres
 * @returns {number} px: 36 per 1.7 m, never under 8 nor over PB_TALLEST_METRES
 */
function pbHeightPx(heightMetres) {
  return Math.max(8, (36 * Math.min(heightMetres, PB_TALLEST_METRES)) / 1.7);
}

/**
 * The height a Pokémon is drawn at, in metres: its line in PB_SIZE, times PB_ANIME_SCALE for one the anime draws bigger or smaller.
 * @param {string|number} dex  its dex code: '0383', '0383-0001', '0384m', 1007
 * @returns {number|undefined}  undefined for a dex code missing from PB_SIZE
 */
function pbDrawnMetres(dex) {
  let size = PB_SIZE[dex];
  return size && size[0] * (PB_ANIME_SCALE[dex] ?? PB_ANIME_SCALE[parseInt(dex, 10)] ?? 1);
}

/**
 * Rescales a fighter so its species is drawn at its real height, a giant (rkGiant) still that many times larger.
 * Does nothing for a species missing from PB_SIZE.
 * @param {object} fighter  the fighter being built: its scale, radius and bodyH are set
 * @param {object} species  its species entry: dex, scale, radius, bodyH, rkGiant
 * @returns {object} the fighter
 */
function pbFit(fighter, species) {
  let size = PB_SIZE[species?.dex]; // [real height in metres, px its idle sprite shows]
  if (!size) return fighter;
  let factor = (pbHeightPx(pbDrawnMetres(species.dex)) * (species.rkGiant || 1)) / (size[1] * (species.scale || 1));
  fighter.scale = (species.scale || 1) * factor;
  species.radius && (fighter.radius = Math.min(PB_WIDEST_RADIUS, Math.max(4, species.radius * factor)));
  species.bodyH && (fighter.bodyH = Math.max(7, species.bodyH * factor));
  return fighter;
}

/**
 * The size a species is drawn at, for the animations that grow a Pokémon into its G-Max form and shrink it back (edits.js).
 * @param {object} species  its species entry
 * @returns {{ scale: number, radius: number, bodyH: number }}
 */
function pbSizeOf(species) {
  return pbFit({ scale: species.scale || 1, radius: species.radius, bodyH: species.bodyH }, species);
}

/** The tallest Pokémon a ranked arena has room for, in metres: a battle with a taller one gets a bigger arena. */
var PB_ARENA_ROOM_METRES = 5;
/** Arenas that keep their own size, giants or not: the Lumiose Conference's stadium is built at one size, and on a bigger world its
 * trainers stood at the world's edge, far off the stadium. It is big enough already (800 x 400). */
var PB_OWN_SIZE_ARENAS = new Set(['lumiconf']);
/**
 * The arenas' layouts held upright, by arena (filled in edits.js where the engine makes its wide ones): taller than wide, the trainers
 * at the top and the bottom, for a phone held upright. The engine draws and fights on both; its ranked battles only used the wide ones.
 */
var pbUprightLayouts = {};

/**
 * The layout a ranked battle uses (singles, Doubles, Tag or free-for-all): a copy of its arena's, so a page may give it the shape of
 * its canvas (H). When a Pokémon in it stands taller than PB_ARENA_ROOM_METRES, the arena is up to twice as wide and deep (in
 * quarter steps), so that a giant drawn at its real height still fits; the camera pulls back to show it all. The engine builds its
 * arenas from this size, as it does for its own bigger battles. A battle's teams' list may carry arenaGrowth (more room still, and past
 * twice the arena's own size when it asks for more than one arena more: up to twice what it asks for), arenaUpright (the arena's upright
 * layout) and arenaForms (the species ids of the forms its Pokémon can take that the engine is not told of: Primal Kyogre).
 * @param {object} layout     the arena's own layout (the engine's XP[arena], or pbUprightLayouts[arena]): F0's sizes for it
 * @param {Array<string|undefined>} dexes  the dex codes of every Pokémon in the battle and of the forms they can take in it
 * @param {number} [growth]  how much more room than that the battle asks for, in arena widths (0.5: half as wide again)
 * @param {string} [arena]   the arena's key: one of PB_OWN_SIZE_ARENAS keeps its own size
 * @returns {object} its copy, as big as the battle needs
 */
function pbArenaLayout(layout, dexes, growth = 0, arena) {
  if (PB_OWN_SIZE_ARENAS.has(arena)) return structuredClone(layout);
  let tallest = Math.max(0, ...dexes.map((dex) => (PB_SIZE[dex] ? pbHeightPx(pbDrawnMetres(dex)) : 0)));
  let k = Math.min(Math.max(2, 2 * growth), Math.max(1, Math.ceil((tallest / pbHeightPx(PB_ARENA_ROOM_METRES)) * 4) / 4) + growth);
  return { ...structuredClone(layout), worldW: Math.round(layout.worldW * k), worldH: Math.round(layout.worldH * k) };
}
