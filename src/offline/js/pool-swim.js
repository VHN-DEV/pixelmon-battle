// How those that swim and dive get about on the water arena, after the Pokémon Arena 2D trailer (Big Kid Nation): afloat they are
// a little faster than on foot, under the water more than twice as fast, gathering way and gliding round the platforms, never so fast that
// the eye loses them. A blow of the body begins down there: a dark
// shape races round the foe, bursts out of the water beside it, and strikes; and one with no legs to stand on does not stay on the
// platform it came down on: it leaps on over it, back into the water.
// Used by pool.js; field.js decides who dives of its own accord, or under an attack, and brings a leap down where this says.
import { runsOnWater } from '/offline/js/field-fit.js';
import { GROUND } from '/offline/js/field-grid.js';
import { deepAt, roomBeside } from '/offline/js/pool-plan.js';

/** How many times its walking step one swims, afloat and under the water, and how fast it gathers way and loses it again, a tick. */
const SWIM = { afloat: 1.2, under: 2.6, ease: 0.16 };
/** One under the water that is not going anywhere (its steps under `idle`, px a tick), has not just been struck and is not on its way round it (engine patch 77, ambush.js), circles its foe this fast, px a tick. */
const CIRCLING = { idle: 0.5, speed: 3.5 };
/** A diver stays where the water is this deep, px from the shore: in less it would come up (field-data.js: diveMinDepthPx). */
const DIVER_DEPTH = 16;
/** One that lives in the water keeps this far off the platforms, px for each px of its radius and at most. */
const KEEP_OFF = { perRadius: 0.6, most: 38 };
/** The run up to a blow: how fast at most and at first, and faster each tick, px a tick; how long at most, ticks; how far round the foe it
 *  comes out, radians, the first way with room; how far from the platform the foe is on, or from the foe's body, px over its own reach. */
const STRIKE = { speed: 7, first: 2, gathers: 0.6, longest: 60, ways: [1.7, 1.2, 2.3, -1.7, 0.7, -1.2, 0.2], beside: 10, besideFoe: 30, arrived: 10 };
/** It bursts out of the water this fast upwards, px a tick. */
const BURST_LIFT = 4.2;
/** The leap back into the water: as far as this, px, to water this deep, and this far past its edge, px over its own radius. */
const LEAP = { reach: 260, depth: 14, past: 8 };
/** The floor is seen at a slant: a ring on it is this much shorter up and down. */
const SLANT = 0.62;

const keepOff = ({ radius }) => Math.min(KEEP_OFF.most, radius * KEEP_OFF.perRadius);

export class PoolSwimmers {
  /** @param {import('/offline/js/pool.js').PoolArena} pool */
  constructor(pool) {
    this.pool = pool;
    this.ways = new WeakMap();   // fighter → how fast it goes besides its own steps, px a tick, and which way round it circles
  }

  /** One in the water takes a step: the engine has made it at a walk, the rest of the way it swims. */
  swim(fighter, isUnder, isFinned) {
    const way = this.ways.get(fighter) ?? { x: 0, y: 0, side: Math.random() < 0.5 ? -1 : 1 }, times = (isUnder ? SWIM.under : SWIM.afloat) - 1;
    let x = (fighter.mvx || 0) * times, y = (fighter.mvy || 0) * times;
    if (isUnder && Math.hypot(fighter.mvx || 0, fighter.mvy || 0) < CIRCLING.idle && !(fighter.stagger > 0 || fighter.pbSneaks) && !this.isSteered(fighter)) {
      const { foe } = this.foeOf(fighter), dx = foe.x - fighter.x, dy = (foe.y - fighter.y) / SLANT, away = Math.hypot(dx, dy) || 1;
      x = (-dy / away) * CIRCLING.speed * way.side; y = (dx / away) * CIRCLING.speed * way.side * SLANT;
    }
    way.x += (x - way.x) * SWIM.ease;
    way.y += (y - way.y) * SWIM.ease;
    this.ways.set(fighter, way);
    if (isUnder || isFinned) { if (!this.glide(fighter, way.x, way.y)) way.side *= -1; }
    else { fighter.x += way.x; fighter.y += way.y; }
  }

  /** For the way round a foe (field.js): how many times as far as its step one gets under the water, how soon it has to slow down, and how near it gets to a place, px. */
  get pace() {
    return { times: SWIM.under, brakes: 1 / SWIM.ease, near: 12 };
  }

  /** Whether the platforms leave one room at a point, and some more to glide past them. */
  isOpen(fighter, x, y) {
    return this.pool.platforms.every(platform => roomBeside(platform, x, y) > keepOff(fighter) + 8);
  }

  /** Whether you steer it yourself (Manual). */
  isSteered(fighter) {
    const { b } = this.pool, places = b.rk?.doubles ? b.rk.seats : b.rk?.sides, place = places?.[b.fighters.indexOf(fighter)];
    return !!place?.manual && !place.bot;
  }

  /** Its foe, and the platform that one is on. */
  foeOf(fighter) {
    const foe = fighter.foe ?? fighter.opp ?? fighter;
    return { foe, platform: this.pool.platformAt(foe.x, foe.y) };
  }

  /**
   * Moves a swimmer by so much, round the platforms and not out of the deep water, nor under ice.
   * @returns {boolean} it could go on
   */
  glide(fighter, dx, dy) {
    const { grid, platforms, b: { bounds } } = this.pool, least = keepOff(fighter), depth = grid.depthAt(fighter.x, fighter.y);
    for (const [stepX, stepY] of [[dx, dy], [dx, 0], [0, dy]]) {
      let x = Math.max(bounds.minX, Math.min(bounds.maxX, fighter.x + stepX)), y = Math.max(bounds.minY, Math.min(bounds.maxY, fighter.y + stepY));
      for (const platform of platforms) {
        const room = roomBeside(platform, x, y);
        if (room >= least) continue;
        const fromX = x - platform.x, fromY = y - platform.y - platform.wall / 2, away = Math.hypot(fromX, fromY) || 1;
        x += (fromX / away) * (least - room); y += (fromY / away) * (least - room);
      }
      if (grid.at(x, y) !== GROUND.WATER || grid.depthAt(x, y) < Math.min(DIVER_DEPTH, depth)) continue;
      fighter.x = x; fighter.y = y;
      return true;
    }
    return false;
  }

  /** Where one comes out of the water to strike: round the platform its foe is on, or round the foe, the way round it goes and how far. */
  wayTo(fighter) {
    const { pool: { plan, grid, platforms } } = this, { foe, platform } = this.foeOf(fighter), least = keepOff(fighter);
    const middle = platform ?? foe, far = platform ? platform.rx + least + STRIKE.beside : foe.radius + fighter.radius + STRIKE.besideFoe;
    const from = Math.atan2((fighter.y - middle.y) / SLANT, fighter.x - middle.x), side = Math.random() < 0.5 ? -1 : 1;
    for (const turn of STRIKE.ways) {
      const angle = from + turn * side, x = middle.x + Math.cos(angle) * far, y = middle.y + Math.sin(angle) * far * SLANT;
      if (grid.at(x, y) === GROUND.WATER && -deepAt(plan, x, y) > least && platforms.every(other => roomBeside(other, x, y) > least * 0.9)) return { middle: { x: middle.x, y: middle.y }, far, angle, from };
    }
    return null;
  }

  /**
   * A blow of the body by one that dives, as a move of the engine's: a step a tick.
   * @param {object} user
   * @param {() => Generator} blow the move as the engine plays it
   */
  *strike(user, blow) {
    const { pool: { field } } = this, way = this.wayTo(user);
    if (way) {
      const { middle, far, angle: until } = way;
      let angle = way.from;
      field.dive(user);
      for (let tick = 0; tick < STRIKE.longest; tick++) {
        const dx = user.x - middle.x, dy = (user.y - middle.y) / SLANT, out = Math.hypot(dx, dy) || 1;
        // (where it really is, round the middle: the platforms may have turned it aside)
        const now = Math.atan2(dy, dx);
        angle += Math.atan2(Math.sin(now - angle), Math.cos(now - angle));
        const round = (until - angle) * far, outward = far - out, left = Math.hypot(round, outward);
        if (left < STRIKE.arrived) break;
        const step = Math.min(left, STRIKE.speed, STRIKE.first + tick * STRIKE.gathers), nextOut = out + (outward / left) * step, next = angle + ((round / left) * step) / nextOut;
        const x = middle.x + Math.cos(next) * nextOut, y = middle.y + Math.sin(next) * nextOut * SLANT;
        user.face(Math.atan2(y - user.y, x - user.x));
        user.moveAnim(true, 1.8);
        if (!user.underground || !this.glide(user, x - user.x, y - user.y)) break;   // (a move may have brought it up)
        yield;
      }
      const { foe } = this.foeOf(user);
      user.face(Math.atan2(foe.y - user.y, foe.x - user.x));
      field.surface(user);
      user.vz = BURST_LIFT;
      yield;
    }
    yield* blow();
  }

  /** Whether one that lives in the water is out of it, on a platform or the deck. In the water it goes round the platforms. */
  isOut(fighter) {
    const { x, y, action } = fighter, { grid, platforms } = this.pool, kind = grid.at(x, y);
    if (kind === GROUND.LAND || kind === GROUND.WALL) return true;
    if (!action && platforms.some(platform => roomBeside(platform, x, y) < keepOff(fighter))) this.glide(fighter, 0, 0);
    return false;
  }

  /**
   * Where one that is out of the water leaps back into it: on over the platform, the way it came, or else where it is nearest.
   * @param {object} fighter
   * @param {?{ x: number, y: number }} from where it was in the water last
   * @returns {?{ x: number, y: number }}
   */
  waterAhead(fighter, from) {
    const { x, y, radius } = fighter, { grid } = this.pool, isDeep = (kind, px, py) => kind === GROUND.WATER && grid.depthAt(px, py) > LEAP.depth;
    const dx = x - (from?.x ?? x), dy = y - (from?.y ?? y), away = Math.hypot(dx, dy), gap = away > 1 ? grid.reachAcross(x, y, dx / away, dy / away, LEAP.reach, isDeep) : null;
    if (!gap) return grid.nearest(x, y, isDeep, LEAP.reach);
    const past = gap + LEAP.past + radius * KEEP_OFF.perRadius, landing = { x: x + (dx / away) * past, y: y + (dy / away) * past };
    return isDeep(grid.at(landing.x, landing.y), landing.x, landing.y) ? landing : { x: x + (dx / away) * gap, y: y + (dy / away) * gap };
  }
}

/** Whether a Pokémon's blow of the body begins under the water: one that dives, in deep water. */
export const strikesFromBelow = (pool, user, move) => move.cat === 'phys' && pool.dives(user) && !runsOnWater(user.spec) && user.z <= 2 && pool.grid.at(user.x, user.y) === GROUND.WATER && pool.grid.depthAt(user.x, user.y) > DIVER_DEPTH;
