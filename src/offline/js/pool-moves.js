// Moves the water arena plays its own way. Some, whatever the species' own look of them is, because there they move the pool itself: the
// water, the platforms and whoever stands on them. And the blows of the body of those that dive: they begin under the water. Who may
// use a move, the rules that stop it, its damage, range and cooldown stay the engine's (engine patch 23-field-water asks for these as
// each move starts).
import { muddyWater, surf } from '/offline/js/pool-surf.js';
import { strikesFromBelow } from '/offline/js/pool-swim.js';
import { whirlpool } from '/offline/js/pool-whirl.js';

/** By name: run(pool, user, foe, move), a generator, a step a tick. */
const POOL_MOVES = { Surf: surf, 'Muddy Water': muddyWater, Whirlpool: whirlpool };

/**
 * A move as the water arena plays it.
 * @param {import('/offline/js/pool.js').PoolArena} pool
 * @param {object} move the engine's
 * @param {object} user
 * @param {?object} foe
 * @param {() => Generator} engineRun the move as the engine plays it
 * @returns {Generator}
 */
export function runOnPool(pool, move, user, foe, engineRun) {
  if (!foe) return engineRun();
  return POOL_MOVES[move.name]?.(pool, user, foe, move) ?? (!pool.field.isBelow() && strikesFromBelow(pool, user, move) ? pool.swimmers.strike(user, engineRun) : engineRun());
}
