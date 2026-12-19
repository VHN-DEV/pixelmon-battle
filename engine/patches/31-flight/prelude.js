// Engine patch 31-flight: Pokémon that can fly spend a battle in the air, as in the anime, and walk when they are knocked down.
//
// The engine had its fliers walk 2 to 4 s of every 6 to 11 s, come out of the ball on foot, and never take off on Manual. It also took
// the wings off every species it builds from another one (the adventure's, and most legendaries: Dialga is built from Metagross).
//
// Who flies: every Flying type but PB_GROUNDED, and PB_OTHER_FLIERS. Where it comes from, for the next ones to add:
// - Scarlet and Violet, which show each Pokémon over water flying, swimming or put on a float (serebii.net/scarletviolet/swim.shtml);
// - Sky Battles in X and Y, only for Pokémon that fight in the air (serebii.net/xy/skybattles.shtml).
// A Pokémon that always floats (Diancie, Uxie, Mew) is not here but in src/offline/js/hover.js: it never sets foot on the ground.
// The whole list of legendaries, on foot ones included: docs/battle/bay-luon.md.

/** Flying types that fight on foot: by National Pokédex number, or a form's sprite id. */
var PB_GROUNDED = new Set([
  84, 85, 177, 566, 629, '0145ga', // cannot fly (field-fit.js's FLIGHTLESS): Doduo, Dodrio, Natu, Archen, Vullaby, Galarian Zapdos
  83, 225, 701, // kept out of Sky Battles, they fight with a leek, a sack, wrestling holds: Farfetch'd, Delibird, Hawlucha
  130, // Gyarados swims
  773, // Silvally: only its memory disc is Flying-type
]);

/** Not Flying types, some without wings, but they have the power to fly: Latias, Latios, Dialga, Palkia, Arceus, Solgaleo, Lunala,
 *  Fezandipiti; Giratina's Altered Forme (its Origin Forme floats: hover.js), Black and White Kyurem (Kyurem alone does not fly). */
var PB_OTHER_FLIERS = new Set([
  380, 381, 483, 484, 493, 791, 792, 1016,
  '0487', '0487-0002',
  '0646-0001', '0646-0002', '0646-0006', '0646-0007', '0646-0102', '0646-0103',
]);

/** How high a flier cruises, px: the engine's own height, and for a big one this share of its body, or it looks as if it stood. */
var PB_FLIGHT_HEIGHT = 15;
var PB_FLIGHT_HEIGHT_OF_BODY = 0.4;
const pbFlightHeight = (fighter) => Math.max(PB_FLIGHT_HEIGHT, fighter.bodyH * PB_FLIGHT_HEIGHT_OF_BODY);

/** How dark a shadow is (the engine's: 0.38), and how much of its size and darkness it loses at cruise height, and at most, higher up. */
var PB_SHADOW_ALPHA = 0.5;
var PB_SHADOW_LOSS = 0.2;
var PB_SHADOW_LOSS_MAX = 0.6;
const pbShadowShare = (fighter) => 1 - Math.min(PB_SHADOW_LOSS_MAX, (PB_SHADOW_LOSS * fighter.z) / pbFlightHeight(fighter));

/** Ticks (60 a second) a flier stays in the air, then touches down for, when nothing brings it down. */
var PB_FLY_TICKS = [420, 720];
var PB_TOUCHDOWN_TICKS = [30, 60];

/** @returns {boolean} whether a fighter of this species takes to the air; one the engine floats or soars, or a G-Max, stays the engine's */
function pbFlies(spec) {
  const listed = (set) => set.has(spec.dex) || set.has(parseInt(spec.dex, 10));
  if (listed(PB_GROUNDED)) return false;
  if (spec.flies || spec.hover || spec.soar || spec.rkGmax) return !!spec.flies;
  return spec.types.includes('flying') || listed(PB_OTHER_FLIERS);
}

/**
 * Once a tick a flier is free to move: it takes off as soon as it may, and touches down now and then; asleep, it comes down.
 * pbUpAt: the tick it may take off again. A blow that knocks it down sets it 2.5 s ahead (edits.js); a move that lands it does not.
 */
function pbFlightClock(fighter) {
  if (!fighter.flies) return;
  if (fighter.status === 'slp') {
    if (fighter.flying) fighter.setFlying(false);
    return;
  }
  const { tick, rng } = fighter.b;
  if (fighter.flying ? --fighter.flyT > 0 : tick < (fighter.pbUpAt || 0)) return;
  fighter.setFlying(!fighter.flying);
  fighter.flyT = rng.int(...PB_FLY_TICKS);
  if (!fighter.flying) fighter.pbUpAt = tick + rng.int(...PB_TOUCHDOWN_TICKS);
}
