// Engine patch 57-elements: moves act on the arena, and on what other moves have left on it, as real matter does
// (docs/battle/tuong-tac-he.md). This file tells what is there each time an element reaches the floor; the others answer: the water of
// a wave (patch 09, floor-water.js), the wooden crates (crates.js), what grows there (blaze.js), and the ground itself (mud.js).
// Electricity runs through that water (shock.js). A wave washes the traps off the floor, and Fire burns the webs (traps.js).
// Powder and gas in the air go off when a flame touches them (dust.js). Walls of stone and ice stop fire and water (walls.js).
//
// How much of it comes decides what happens, never the mere touch: radius (how far it reaches, battle units) times part (how much of a
// move this is: a stream comes as many small touches).

/**
 * An element reaches the floor.
 * @param {object} b the engine's battle
 * @param {number} x
 * @param {number} y
 * @param {number} radius how far it reaches, battle units
 * @param {'fire' | 'ice' | 'water'} type
 * @param {number} [part] how much of a move this is
 */
function pbReachGround(b, x, y, radius, type, part = 1) {
  if (type !== 'water') b.pbFlood?.touch(x, y, radius, type, part);
  for (const puddle of b.pbPuddles || []) puddle.touch(x, y, radius, type, part);
  pbSoakFloor(b, x, y, radius, type, part);
  pbReachCrates(b, x, y, radius, type, part);
  pbReachPlants(b, x, y, radius, type, part);
  if (type === 'fire') pbHeatWebs(b, x, y, radius, part);
  if (type === 'fire') b.pbDust?.light(x, y, radius);
  if (type === 'fire') b.pbWalls?.warm(x, y, radius, part);
  if (type === 'water') b.pbDust?.wet(x, y, radius, part);
}

/** On its way to its target a beam or a stream reaches this far to its sides, at a spot every so many battle units. */
const PB_PASSING = { along: 15, every: 18 };

/** A move strikes a Pokémon: its element reaches the floor there, and, thrown from afar, what it passes on the way. */
function pbStrikeGround(b, user, target, move, part = 1) {
  const { type, power, cat, name } = move;
  if (user.pbGale && user.pbGale.move.name === name) user.pbGale.blow(target);
  pbShockWater(b, user, target, move);
  pbShedDust(b, target, move, part);
  pbStrikeThings(b, user, target, move, part);
  if (type === 'fighting' || type === 'ground' || type === 'rock')
    b.pbWalls?.shake(target.x, target.y, name === 'Earthquake' ? b.W : Math.min(38, 18 + (power || 40) / 6) * 0.6);
  pbRaiseWall(b, user, target, move);
  if (type !== 'fire' && type !== 'ice' && type !== 'water') return;
  const { along, every } = PB_PASSING,
    dx = target.x - user.x,
    dy = target.y - user.y,
    steps = cat === 'spec' ? Math.floor(Math.hypot(dx, dy) / every) : 0;
  for (let n = 1; n < steps; n++) pbReachGround(b, user.x + (dx * n) / steps, user.y + (dy * n) / steps, along, type, part);
  pbReachGround(b, target.x, target.y, Math.min(38, 18 + (power || 40) / 6), type, part);
}

/** Few Fire moves tell the battle where they burn (battle.fireAt), but they all scorch the floor there. */
function pbWatchScorches(b) {
  const { decals } = b,
    { scorch } = decals;
  decals.scorch = (x, y, radius, ...rest) => {
    if (b.actor && pbOrbMove(b.actor).type === 'fire') pbReachGround(b, x, y, radius, 'fire');
    scorch.call(decals, x, y, radius, ...rest);
  };
}
