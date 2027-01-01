// How those that live in the water come out of their Poké Balls on the water arena: the ball opens close over the water, its light
// goes straight down into it, the Pokémon takes shape down there, and it comes up to float half out of the water while its colours come
// back. Lugia has a way of its own (pool-leap.js). pool.js gives each Pokémon its entry (mon.pbEntry); the engine steps it from the ball's
// opening on (engine patch 37-send-out-show): up to 'out', when it sets the Pokémon on its spot, and then the rest.
import { LugiaLeap } from '/offline/js/pool-leap.js';
import { ballLight } from '/offline/js/pool-light.js';

/** The Pokédex number of the one that leaps out of the water, in all its forms. */
const LUGIA = 249;
/** Ticks: the light reaches the water, and the Pokémon takes shape under it; it begins to come up; its head breaks the surface; it has its own colours. */
const TIMES = { shape: 7, rises: 13, breaks: 18, done: 34 };
/** So deep it takes shape, beside its height, and so much of the way up it goes each tick. */
const UNDER = { depth: 1.8, rise: 0.1 };
/** Its shape under the water: from the colour of the light to the dark of a diver (field-swim.js). */
const SHAPE = { light: [226, 243, 255, 0.9], diver: [9, 30, 80, 0.8] };
/** The water it throws up as it comes through: drops, and clouds of spray round it, how far out and how big beside its radius, and how long
 *  they last, ticks; and the water that runs off it: drops, one shower every so many ticks. */
const SPRAY = { drops: 40, clouds: 7, out: 1.15, size: [0.28, 0.5], life: 36 };
const DRIPS = { every: 5, count: 5, force: 0.7 };
/** The floor is seen at a slant: what lies on the water is this much shorter up and down. */
const SLANT = 0.5;

/**
 * How a Pokémon comes out in the water.
 * @param {import('/offline/js/pool.js').PoolArena} pool
 * @param {object} mon
 * @returns {(ball: { x: number, y: number, z: number }) => Generator} the ball: where it has opened, over the Pokémon's spot
 */
export const entryInWater = (pool, mon) => ball => (parseInt(mon.spec.dex, 10) === LUGIA ? new LugiaLeap(pool, mon, ball).run() : floatUp(pool, mon, ball));

function* floatUp(pool, mon, ball) {
  const { b, field, splashes } = pool, { x, y } = ball;
  field.breakIce(x, y, mon.radius);
  ballLight(pool, ball, mon.radius * 1.5, TIMES.done);
  for (let tick = 0; tick < TIMES.shape; tick++) yield;
  yield 'out';
  const state = field.stateOf(mon);
  Object.assign(state, { depth: mon.bodyH * UNDER.depth, ease: 0 });
  mon.pbAppearT = TIMES.done;   // (the engine's shape of light, growing, then its colours: patch 37, pbSendOutLook)
  for (let tick = 0; tick < TIMES.done; tick++) {
    const turned = Math.min(1, tick / TIMES.breaks), [r, g, blue, alpha] = SHAPE.light.map((value, i) => value + (SHAPE.diver[i] - value) * turned);
    state.tint = `rgba(${r}, ${g}, ${blue}, ${alpha})`;
    if (tick === TIMES.rises) state.ease = UNDER.rise;
    if (tick === TIMES.breaks) {
      splashes.drops(x, y, mon.radius * SPRAY.out, SPRAY.drops, 1.2);
      for (let i = 0; i < SPRAY.clouds; i++) {
        const angle = ((i + Math.random() * 0.6) / SPRAY.clouds) * Math.PI * 2, [least, most] = SPRAY.size;
        splashes.cloud(x + Math.cos(angle) * mon.radius * SPRAY.out, y + Math.sin(angle) * mon.radius * SPRAY.out * SLANT, mon.radius * (least + Math.random() * (most - least)), SPRAY.life);
      }
      pool.waves?.drop(x, y, mon.radius, 6);
      b.sfx('splash', 0.7, x, 0.95);
    }
    if (tick > TIMES.breaks && tick % DRIPS.every === 0) splashes.drops(x, y - mon.bodyH * 0.2, mon.radius, DRIPS.count, DRIPS.force);
    if (tick % 4 === 0) pool.waves?.press(x, y, mon.radius, 1.2);
    yield;
  }
  state.ease = state.tint = undefined;
}
