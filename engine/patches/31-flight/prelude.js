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
  '0931-0001', '0931-0002', '0931-0003', // blue, yellow and white Squawkabilly: until there are drawings of them flying, theirs only stand
  773, // Silvally: only its memory disc is Flying-type
]);

/** Not Flying types, some without wings, but they have the power to fly: Latias, Latios, Dialga, Palkia, Arceus, Solgaleo, Lunala,
 *  Fezandipiti, Kyogre (it swims through the air in the anime), Mega Altaria, Dusk Mane and Dawn Wings Necrozma (Solgaleo's and Lunala's bodies); Giratina's Altered Forme (its Origin Forme floats: hover.js), Black and White Kyurem (Kyurem alone does not fly). */
var PB_OTHER_FLIERS = new Set([
  380, 381, 382, 483, 484, 493, 791, 792, 1016,
  '0334-0001', '0487', '0487-0002', '0800-0001', '0800-0002',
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
  fighter.pbWings = 0; // it takes off on a beat of its wings
}

// How it flies. The engine ran a flier's sheet round and round: Lugia beat its wings five times a second. The big ones beat them once or
// twice, slowly, then glide with the wings spread, as birds do: the bigger one is, the slower its beat, and only small birds and insects
// beat all the time. Who glides, by their Pokédex entries, and the sources: docs/battle/bay-luon.md.

/** One beat of the wings of those who glide: its frames on their flight sheet, the last with the wings spread, the one they glide on.
 *  By number, or by sprite id for a form with a sheet of its own (null: it only walks). */
var PB_WINGBEATS = new Map(
  [
    // Aerodactyl, Articuno, Zapdos, Moltres, Noctowl, Lugia, Wingull, Altaria, Archeops, Hisuian Braviary, Mandibuzz, Noivern, Lunala
    [[1, 2, 3, 0], 142, 144, 145, 146, 164, 249, 278, 334, 567, '0628-0001', 630, 715, 792, '0149m'],
    [[1, 2, 3, 4, 5, 0], 226, 717, 973, '0334m', '0334-0001'], // Mantine, Yveltal, Flamigo, Mega Altaria
    [[1, 2, 3, 4, 5, 6, 7, 8, 9, 0], 382], // Kyogre: its fins
    [[0, 1, 2, 3, 4], 6, 250], // Charizard, Ho-Oh
    [[0, 1], 17, 18, 277, 581, 587, 663], // Pidgeotto, Pidgeot, Swellow, Swanna, Emolga, Talonflame
    [[1, 0], 397, 398, 430, 520, 521, 628, 823, 1016], // Staravia, Staraptor, Honchkrow, Tranquill, Unfezant, Braviary, Corviknight, Fezandipiti
    [[0, 1, 2, 3], 962], // Bombirdier
    [[3, 5, 0, 5], 178], // Xatu
    [[1, 2], 722], // Rowlet
    [[0, 3], 723], // Dartrix
    [[4, 5], 845], // Cramorant
    [[3, 4, 6, 7], 22], // Fearow
    [[3, 4, 5, 0, 1, 2], 149], // Dragonite
    [[2, 3], 176], // Togetic
    [[3, 1], '0398-0001'], // Mega Staraptor
    [[6, 7, 0], 207], // Gligar
    [[4, 5], 227], // Skarmory
    [[3, 0, 1, 2], 279], // Pelipper
    [[3, 0, 2, 5], 373], // Salamence
    [[5, 6, 7, 4], 468], // Togekiss
    [[2, 3, 4], 472], // Gliscor
    [[2, 3, 4, 5, 0], 635, 993], // Hydreigon, Iron Jugulis
    [[1, 2, 3, 4, 5], 941], // Kilowattrel
    [[3, 8], 1005], // Roaring Moon (the rest of its sheet takes off and lands)
    [null, '0006-0003', '0006-0004', '0567-0001', '0373-0001'],
  ].flatMap(([beat, ...who]) => who.map((id) => [id, beat])),
);

/** Their Walk is steps and they have no Hover, but another sheet shows them flying: all of it, or on these frames only, with the wings
 *  down, then up. (FlapAround turns about: only its first beat faces ahead.) */
var PB_FLIGHT_SHEETS = new Map(
  [
    ['FlapAround', [0, 1], 16, 17, '0018-0001', 276, 519, 580, 581, 627, 661, 821, 940], // Pidgey, Pidgeotto, Mega Pidgeot, Taillow, Pidove, Ducklett, Swanna, Rufflet, Fletchling, Rookidee, Wattrel
    ['Attack', [0, 1], 520], // Tranquill
    ['Attack', [0, 3], 723], // Dartrix
    ['Shoot', [0, 3, 5], 178], // Xatu
    ['Shoot', [0, 1], 441], // Chatot
    ['Shoot', [1, 2], 163], // Hoothoot
    ['Shoot', [4, 5], 845], // Cramorant
    ['Shoot', [3, 1], '0398-0001'], // Mega Staraptor
    ['Shoot', [1, 5], 741], // Oricorio, Baile and Sensu Style
    ['Shoot', [17, 18], '0741-0001'], // Pom-Pom Style
    ['Shoot', [8, 9], '0741-0002'], // Pa'u Style
    ['Shake', null, 722, '0249-0001'], // Rowlet, Shadow Lugia
    ['Special0', null, 149], // Dragonite
  ].flatMap(([pose, frames, ...who]) => who.map((id) => [id, { pose, frames }])),
);

/** One turn of the flight of those who glide, in beats: they beat their wings up to 2, glide up to 5, beat them up to 6, glide up to 9. */
var PB_FLIGHT_STAGES = [2, 5, 6, 9];
/** How far they rise on the beats and sink as they glide, each way, of their body; and px, the engine's own bob. */
var PB_FLIGHT_LIFT_OF_BODY = 0.08;
var PB_FLIGHT_LIFT = 1.4;

const pbByDex = (map, dex) => map.get(map.has(dex) ? dex : parseInt(dex, 10));
/** Ticks a beat takes: 1 s for Lugia, half as long for Wingull. */
const pbBeatTicks = (fighter) => 24 + 0.4 * fighter.bodyH;

/** Gives a species its missing Hover from the sheet that shows it flying. */
function pbAddHover({ dex, anims }) {
  const { pose, frames } = pbByDex(PB_FLIGHT_SHEETS, dex) || {};
  const sheet = anims.Hover ? null : anims[pose];
  if (!sheet) return;
  // A frame of no ticks is never shown
  const durations = sheet.durations.map((ticks, i) => (!frames ? ticks : frames.includes(i) ? 5 : 0));
  anims.Hover = { ...sheet, durations, total: durations.reduce((sum, ticks) => sum + ticks, 0), hit: null };
}

/**
 * The pose of a fighter in the air and free to move, once a tick. Hanging in one place it glides half as long.
 * pbWings: how far through a turn it is, in beats; it goes on from there after a move.
 */
function pbFly(fighter, moving) {
  if (pbRunsUp(fighter)) return void fighter.ensure('Walk', { loop: true, speed: 2 });
  pbAddHover(fighter.sp);
  const beat = pbByDex(PB_WINGBEATS, fighter.sp.dex);
  const { pbAir: air, pbWings = 0, pbLift = 0 } = fighter;
  if (!beat) {
    const flaps = air && pbFlyingOf(fighter)?.flaps;
    fighter.ensure('Hover', { loop: true, speed: flaps ? (air.vz > 0 ? flaps.up : flaps.down) : moving ? 1.2 : 0.8 });
    return;
  }
  const clock = pbWings % PB_FLIGHT_STAGES[3];
  const at = air ? pbWingsByClimb(fighter, clock) : clock;
  const stage = PB_FLIGHT_STAGES.findIndex((end) => at < end);
  const from = PB_FLIGHT_STAGES[stage - 1] || 0;
  const gliding = stage % 2 === 1;
  const lift = ((at - from) / (PB_FLIGHT_STAGES[stage] - from)) * 2 - 1;
  const rises = gliding ? -lift : lift;
  fighter.pbLift = air ? pbLift + (rises - pbLift) * 0.15 : rises; // (eased: a climb goes from beats straight to beats)
  fighter.pbWings = at + (gliding && !moving ? 2 : air && (air.leapt !== null || pbIsWorn(fighter)) ? 1.6 : 1) / pbBeatTicks(fighter);

  const frame = gliding ? beat[beat.length - 1] : beat[Math.floor((at % 1) * beat.length)];
  // Held on its frame: the engine moves the sheet on by `speed`, and takes 0 for 1
  fighter.ensure('Hover', { loop: true, speed: 1e-6 });
  fighter.animT = fighter.sp.anims[fighter.anim].durations.slice(0, frame).reduce((sum, ticks) => sum + ticks, 0);
}

/** @returns {number} px above or below the height it cruises at */
function pbBob(fighter) {
  if (fighter.pbAir && (fighter.action || fighter.pbAir.leapt != null || !pbByDex(PB_WINGBEATS, fighter.sp.dex))) return 0; // (its way of flying does it: movement.js)
  if (fighter.action || !pbByDex(PB_WINGBEATS, fighter.sp.dex)) return Math.sin(fighter.b.frame * 0.2 + fighter.side) * PB_FLIGHT_LIFT;
  return (fighter.pbLift || 0) * Math.max(PB_FLIGHT_LIFT, fighter.bodyH * PB_FLIGHT_LIFT_OF_BODY);
}
