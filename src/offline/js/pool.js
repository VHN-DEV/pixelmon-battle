// The pool of the water arena, under the grass pitch the battle begins on: a stadium's pool with floating platforms (pool-plan.js), its
// floor painted (pool-paint.js), its water in motion (pool-water.js), its ice in floes (pool-ice.js), its platforms riding the waves with
// whoever stands on them. Its rules are the water field's: once the pitch has opened (pool-change.js), field.js keeps one of these and
// asks it for the floor, the water's look and the platforms.
import { canDive, livesInWater, runsOnWater } from '/offline/js/field-fit.js';
import { GROUND } from '/offline/js/field-grid.js';
import { WaveSurface } from '/offline/js/field-waves.js';
import { entryInWater } from '/offline/js/pool-entry.js';
import { PoolGrid } from '/offline/js/pool-grid.js';
import { PoolIce } from '/offline/js/pool-ice.js';
import { runOnPool } from '/offline/js/pool-moves.js';
import { atOnce, drawPlatform, drawSide, layFloor, PLATFORM_FINE } from '/offline/js/pool-paint.js';
import { partOfPlatform, waterBeside } from '/offline/js/pool-plan.js';
import { PoolSplashes } from '/offline/js/pool-splash.js';
import { paintingOf, placeTrainers, planOf, teamsOf } from '/offline/js/pool-stage.js';
import { PoolSwimmers } from '/offline/js/pool-swim.js';
import { PoolTraces } from '/offline/js/pool-traces.js';
import { PoolSurface } from '/offline/js/pool-water.js';

/** The arena is big: its waves are worked out in so many cells along it. */
const WAVE_CELLS = 380;
/** How a platform follows the water round it: how fast, a tick; the most it rises or sinks, px, rolls (px down for each px to the right)
 *  and pitches (for each px towards you). */
const RIDE = { ease: 0.12, most: 5, roll: 0.09, pitch: 0.22 };
/** A surfed wave (pool-surf.js) does more: a platform's foot rises with this part of the wave's height and its top with all of it, faster, and leans this far. */
const SURF_RIDE = { foot: 0.55, ease: 0.4, roll: 0.5, pitch: 0.45 };
/** One whose surfer gave it up falls, this much of its height a tick. */
const SURF_FALL = 0.06;
/** A Pokémon on it presses it down, px for each px of its radius and at most, and its side lower the farther from the middle it stands. */
const WEIGHT = { sink: 0.05, most: 3, roll: 0.02 };
/** Left alone it bobs this much, px, once in so many ticks. */
const IDLE = { height: 0.8, ticks: 190 };
/** What comes down on it pushes it under by so many px for each px of its radius, and it bobs up again: springs back, and dies away. */
const LANDING = { perRadius: 0.13, most: 4.5, speed: 0.32, spring: 0.055, damping: 0.9 };
/** The foam round a platform where it stands in the water, and its shadow. */
const RING = { colour: 'rgba(226, 243, 255, 0.95)', faint: 'rgba(170, 214, 248, 0.5)', shadow: 'rgba(5, 22, 66, 0.38)' };
/** It leans that little, px, that its picture as a whole will do. */
const LEVEL_PX = 1.2;
/** What stands on a platform rides with it up to this height off it, px. */
const ON_IT_PX = 12;
/** A hop to a platform that is not straight ahead: how far off its way it may lie (the cosine), and where on it one lands (part of its radius). */
const ASIDE = { least: 0.68, inside: 0.5 };

/** A splash of size 1 (a Charizard falling in, field.js): its crown's ring, and the body a column of water rises after, px; the bigger, the less
 *  it grows with its size. One that goes under from the surface makes a smaller ring; one smaller than `drops` throws up drops only. */
const SPLASH = { ring: 36, ringGrowth: 0.75, dip: 0.62, body: 26, bodyGrowth: 0.8, drops: 0.35 };
/** A blow's burst of water by the move's power, px, at least and at most. */
const STRIKE = { perPower: 0.32, least: 14, most: 46 };
/** An explosion's radius over this is its splash's size, and at most. */
const EXPLOSION = { perSize: 28, most: 1.6 };
/** An Ice move freezes a way over the water from its user to where it strikes: so wide to each side, px, wider by its power, growing this
 *  fast, px a tick, from this far before the user, px over its radius. The ice melts again after so many ticks, each floe in its time. */
const ICE_WAY = { half: 32, perPower: 0.08, speed: 13, step: 12, from: 10 };
const ICE_LASTS = { least: 1700, more: 900 };
/** A puff of steam's width beside the circle that boils, and at most, px. */
const STEAM = { width: 1.7, most: 46 };

const clamp = (value, most) => Math.max(-most, Math.min(most, value));

/** An ellipse as a box with round corners: a graphics card draws and clips one by itself; the path of an ellipse is cut into triangles first. */
const oval = (context, x, y, rx, ry) => context.roundRect(x - rx, y - ry, 2 * rx, 2 * ry, { x: rx, y: ry });

/** The parts of a pool that take long to make, for its plan: its floor's painting and its platforms' pictures, in steps. */
function* poolPictures(b, plan) {
  const painting = yield* paintingOf(b, plan, true), platforms = [];
  for (const platform of plan.platforms) { platforms.push(drawPlatform(platform, platforms.length)); yield; }
  return { painting, platforms };
}

/**
 * Makes the pool for a battle in small steps, so that it can be done while the battle goes on over it.
 * @param {object} b the engine's battle
 * @param {import('/offline/js/pool-plan.js').PoolPlan} plan
 * @yields {undefined} after each step
 * @returns {Generator<undefined, object>} the made pool, for PoolArena
 */
export function* makePool(b, plan) {
  const grid = new PoolGrid(plan);
  yield;
  return { plan, grid, pictures: yield* poolPictures(b, plan) };
}

export class PoolArena {
  /**
   * @param {object} b the engine's battle
   * @param {{ plan: object, grid: PoolGrid, pictures: object }} made from makePool; the floor is not laid yet (showFloor)
   * @param {object} field what it asks of the field
   * @param {(x: number, y: number, radius: number) => void} field.freeze the water in a circle freezes
   * @param {(box: object) => void} field.changed ice melted in a box of the floor
   * @param {(fighter: object) => void} field.dive it goes under, for as long as its move lasts or until surface
   * @param {(fighter: object) => void} field.surface it bursts out again
   * @param {(fighter: object) => object} field.stateOf how it is in the water: how deep, how fast it comes up (field.js)
   * @param {(x: number, y: number, radius: number) => void} field.breakIce whatever ice there is breaks
   */
  constructor(b, { plan, grid, pictures }, field) {
    this.b = b;
    this.field = field;
    this.teams = teamsOf(b);
    this.splashes = new PoolSplashes(b, (x, y) => this.grid.at(x, y) === GROUND.WATER);
    this.traces = new PoolTraces(b, context => this.clipToWater(context));
    this.swimmers = new PoolSwimmers(this);
    this.floating = [];            // the Pokémon afloat in the water now
    this.sunk = new Set();         // what is seen down in the water: (context) => whether it goes on (pool-entry.js)
    this.iceWays = [];             // growing now: { x, y, dx, dy, at, far, half, beam }
    this.surfs = [];               // waves running through the pool, and funnels open in it: { wave (pool-surf.js, pool-whirl.js), rider, action (its move) }
    this.stands = new WeakMap();   // fighter → { platform, across, down }: where on a platform it stands
    this.plan = plan;
    this.grid = grid;
    this.ice = new PoolIce(grid, plan);
    this.layOut(pictures);
    for (const team of this.teams) for (const mon of team.mons) if (mon.hidden !== false) Object.assign(mon, team.spawn);
    b.pbBeforeSendOut = (team, mon) => this.placeFor(team, mon);   // (engine patch 37)
    b.pbMoveRun = (move, user, foe, engineRun) => runOnPool(this, move, user, foe, engineRun);   // (engine patch 23)
  }

  /** The platforms afloat, the trainers and their Pokémon's balls in their places. */
  layOut({ painting, platforms }) {
    const { b, plan } = this;
    this.painting = painting;
    this.platforms = plan.platforms.map((platform, i) => ({ ...platform, seed: i, picture: platforms[i], afloat: 0, sink: 0, roll: 0, pitch: 0, dip: 0, dipSpeed: 0, phase: i * 1.7, lift: 0 }));
    for (const team of this.teams) this.placeFor(team, b.fighters.find(mon => mon && !mon.hidden && team.mons.includes(mon)) ?? team.mons[0]);
    placeTrainers(b, plan);
  }

  /** Lays the deck and the still pool as the arena's floor. */
  showFloor() {
    layFloor(this.b.ground, this.painting);
  }

  /** Where a team's Pokémon comes out, and how: on the team's ball, or in the water beside it when it is one that swims and dives. */
  placeFor(team, mon) {
    const ball = this.plan.platforms[this.teams.indexOf(team)], { spec } = mon, inWater = canDive(spec) && !runsOnWater(spec);
    team.spawn = inWater ? waterBeside(this.plan, ball, mon.radius) : { x: ball.x, y: ball.y };
    mon.pbEntry = inWater && !spec.giant ? entryInWater(this, mon) : null;   // (engine patch 37)
  }

  /** The arena has turned with the phone: whoever stood on a platform stands on the same one, where it floats now. */
  turn() {
    this.plan = planOf(this.b);
    this.surfs = [];   // (their moves were given up)
    this.iceWays = [];
    this.grid.turnTo(this.plan);
    this.ice.layOut(this.plan);
    this.layOut(atOnce(poolPictures(this.b, this.plan)));
    this.showFloor();
    for (const fighter of this.b.fighters) {
      const spot = fighter && this.stands.get(fighter), platform = spot && this.platforms[spot.platform];
      if (platform) { fighter.x = platform.x + spot.across * platform.rx; fighter.y = platform.y + spot.down * platform.ry; }
    }
  }

  // ---------- its water, for field-liquid.js ----------

  makeWaves() {
    return (this.waves = new WaveSurface(this.plan.width, this.plan.height, { cell: Math.round(this.plan.long / WAVE_CELLS) }));
  }

  makeView(waves) {
    return new PoolSurface(waves, this.plan, this.grid);
  }

  /** Whether a Pokémon swims under the water too. */
  dives(fighter) {
    return canDive({ types: fighter.spec?.types || fighter.types || [], dex: fighter.spec?.dex });
  }

  /** Whether waves pass at a point: over the water and under the ice on it. */
  isAfloat(x, y) {
    const kind = this.grid.at(x, y);
    return kind === GROUND.WATER || kind === GROUND.ICE;
  }

  // ---------- what happens on its water ----------

  /** @param {number} size 1: as a Pokémon falling in. kind: see field-liquid.js, splash. */
  splash(x, y, size, kind = 'fall') {
    const ring = SPLASH.ring * size ** SPLASH.ringGrowth;
    if (size < SPLASH.drops) this.splashes.drops(x, y, ring, Math.round(2 + size * 12), 0.8);
    else if (kind === 'leap') this.splashes.leap(x, y, SPLASH.body * size ** SPLASH.bodyGrowth);
    else this.splashes.fall(x, y, ring * (kind === 'dip' ? SPLASH.dip : 1), kind === 'dip');
  }

  /** A blow on a Pokémon in the water: water flies the way it was struck. */
  strike(attacker, target, move) {
    const dx = target.x - (attacker?.x ?? target.x), dy = target.y - (attacker?.y ?? target.y - 1), away = Math.hypot(dx, dy) || 1;
    this.splashes.burst(target.x, target.y, dx / away, dy / away, Math.min(STRIKE.most, Math.max(STRIKE.least, (move.power || 40) * STRIKE.perPower)));
  }

  /** An explosion on the water: fire boils it, anything else throws it up. radius: the explosion's, px. */
  explode(x, y, radius, type) {
    if (type === 'fire') for (let i = 0; i < 4; i++) this.steam(x, y, radius);
    else this.splash(x, y, Math.min(EXPLOSION.most, radius / EXPLOSION.perSize));
  }

  /**
   * An Ice move goes over the water: it freezes under it, from its user on.
   * @param {object} user
   * @param {number} angle
   * @param {number} far how far it goes, px
   * @param {number} power the move's
   * @param {object} [beam] the engine's, if it is one: the ice keeps up with it
   */
  iceWay(user, angle, far, power, beam = null) {
    const { action } = user, known = this.iceWays.find(way => way.user === user && way.action === action);
    if (known) { known.far = Math.max(known.far, far); return; }
    this.iceWays.push({ user, action, beam, x: user.x, y: user.y, dx: Math.cos(angle), dy: Math.sin(angle), at: user.radius + ICE_WAY.from, far, half: ICE_WAY.half + power * ICE_WAY.perPower });
  }

  /** Ice reaches the water in a circle: a funnel there freezes with its spout. */
  frost(x, y, radius) {
    for (const { wave } of this.surfs) if (wave.freeze && Math.hypot(wave.x - x, wave.y - y) < wave.radius + radius) wave.freeze();
  }

  growIceWays() {
    for (const beam of this.b.beams || [])
      if (beam.alive && beam.owner?.lastMove?.type === 'ice' && beam.len > ICE_WAY.step) this.iceWay(beam.owner, beam.ang, beam.len, beam.owner.lastMove.power || 0, beam);
    for (const way of this.iceWays) {
      const to = Math.min(way.far, way.at + ICE_WAY.speed);
      for (; way.at < to; way.at += ICE_WAY.step) this.field.freeze(way.x + way.dx * way.at, way.y + way.dy * way.at, way.half);
    }
    this.iceWays = this.iceWays.filter(({ user, action, at, far }) => at < far || (action && user.action === action));
    // (one floe at a time looked at, so that the ice melts here and there, not all at once)
    const box = this.ice.meltOld(this.b.tick, ICE_LASTS);
    if (box) this.field.changed(box);
  }

  /** An Electric move strikes the water. */
  shock(x, y, power) {
    this.traces.shock(x, y, power);
  }

  /** The water in a circle boils: a puff of steam somewhere in it. */
  steam(x, y, radius) {
    const angle = Math.random() * Math.PI * 2, out = Math.sqrt(Math.random()) * radius * 0.7;
    this.splashes.steam(x + Math.cos(angle) * out, y + Math.sin(angle) * out * 0.6, Math.min(STEAM.most, radius * STEAM.width));
  }

  /** A wave to run through the pool: it is the move's that made it as long as the rider is at it. */
  addWave(wave, rider) {
    this.surfs.push({ wave, rider, action: rider.action });
    return wave;
  }

  /** How high the surfed waves raise the water at a point, or a funnel lowers it (below 0), px. */
  swellAt(x, y) {
    let height = 0;
    for (const { wave } of this.surfs) height += wave.heightAt(x, y);
    return height;
  }

  // ---------- its platforms ----------

  /** The platform a point of the floor is on. */
  platformAt(x, y) {
    return this.grid.at(x, y) === GROUND.LAND ? this.platforms.find(platform => partOfPlatform(platform, x, y) === 'top') : undefined;
  }

  /**
   * Where a hop from a point goes when nothing to land on lies straight ahead: the platform nearest its way, if one is in reach.
   * @param {number} x
   * @param {number} y
   * @param {number} dx its way, a unit
   * @param {number} dy
   * @returns {{ x: number, y: number } | null}
   */
  platformToward(x, y, dx, dy) {
    let best = null, most = 0;
    for (const platform of this.platforms) {
      if (partOfPlatform(platform, x, y)) continue;
      const toX = platform.x - x, toY = platform.y - y, away = Math.hypot(toX, toY), ahead = (toX * dx + toY * dy) / away;
      const spot = { x: platform.x - (toX / away) * platform.rx * ASIDE.inside, y: platform.y - (toY / away) * platform.ry * ASIDE.inside };
      const distance = Math.hypot(spot.x - x, spot.y - y), worth = ahead - (0.3 * distance) / this.plan.hopRange;
      if (ahead > ASIDE.least && distance < this.plan.hopRange && worth > most) { most = worth; best = spot; }
    }
    return best;
  }

  /** How far what stands at a point is lowered with its platform, or its floe, px (below 0: raised). */
  sinkAt(x, y) {
    const kind = this.grid.at(x, y), platform = kind === GROUND.LAND && this.platformAt(x, y);
    if (platform) return platform.sink - platform.lift + platform.roll * (x - platform.x) + platform.pitch * (y - platform.y);
    const isIce = kind === GROUND.ICE || kind === GROUND.CRUST;
    return (isIce ? this.ice.sinkAt(x, y) : 0) - (isIce || kind === GROUND.WATER ? this.swellAt(x, y) : 0);
  }

  /** Cuts what is drawn next off where a platform stands, for what is drawn over everything. */
  clipToWater(context) {
    const { width, height } = this.plan;
    for (const { x, y: middle, rx, ry, wall, sink, lift } of this.platforms) {
      const y = middle - lift;
      context.beginPath();
      context.rect(-width, -height, 3 * width, 3 * height);
      context.moveTo(x + rx, y + sink);
      context.ellipse(x, y + wall, rx, ry, 0, 0, Math.PI);
      context.ellipse(x, y + sink, rx, ry, 0, Math.PI, Math.PI * 2);
      context.clip('evenodd');
    }
  }

  /** Something of a radius comes down on a platform: it dips, and the water round it is pushed away. */
  land(x, y, radius) {
    const platform = this.platformAt(x, y);
    if (!platform) return;
    platform.dipSpeed += Math.min(LANDING.most, radius * LANDING.perRadius) * LANDING.speed;
    for (const [dx, dy] of [[-1.12, 0], [1.12, 0], [0, 1.2]]) this.waves?.press(platform.x + dx * platform.rx, platform.y + platform.wall + dy * platform.ry, radius * 0.9, 2);
  }

  /** Makes a fighter ride up and down with the platform or the floe it stands on. Done once per fighter. */
  carry(fighter) {
    for (const name of ['draw', 'drawShadow']) {
      const draw = fighter[name], arena = this;
      fighter[name] = function (context, ...rest) {
        const sink = arena.sinkAt(this.x, this.y) * (name === 'draw' ? Math.max(0, 1 - this.z / ON_IT_PX) : 1);
        if (Math.abs(sink) < 0.05) return draw.call(this, context, ...rest);
        context.save();
        context.translate(0, sink);
        try { return draw.call(this, context, ...rest); } finally { context.restore(); }
      };
    }
  }

  tick() {
    const { b, waves } = this, standing = b.fighters.filter(f => f && !f.hidden && f.z <= 2);
    this.growIceWays();
    this.ice.tick(b.tick, waves, standing);
    for (const { wave, rider, action } of this.surfs) if (rider.action !== action) wave.strength -= SURF_FALL;
    this.surfs = this.surfs.filter(({ wave, rider, action }) => rider.action === action || wave.strength > 0);
    this.floating = standing.filter(f => !f.flying && !runsOnWater(f.spec) && this.grid.at(f.x, f.y) === GROUND.WATER && Math.abs(this.swellAt(f.x, f.y)) < 2);
    for (const fighter of this.floating) this.traces.wake(fighter);
    for (const fighter of standing) this.stands.delete(fighter);
    for (const platform of this.platforms) {
      const { x, y, rx, ry, wall } = platform, reach = 5, on = standing.filter(f => partOfPlatform(platform, f.x, f.y) === 'top');
      const [left, right, far, near] = waves?.moving
        ? [waves.levelAt(x - rx - reach, y + wall), waves.levelAt(x + rx + reach, y + wall), waves.levelAt(x, y - ry - reach), waves.levelAt(x, y + ry + wall + reach)] : [0, 0, 0, 0];
      for (const f of on) this.stands.set(f, { platform: this.platforms.indexOf(platform), across: (f.x - x) / rx, down: (f.y - y) / ry });
      const weight = Math.min(WEIGHT.most, on.reduce((sum, f) => sum + f.radius * WEIGHT.sink, 0)), aside = on.reduce((sum, f) => sum + ((f.x - x) / rx) * Math.min(1, f.radius / 30) * WEIGHT.roll, 0);
      platform.dipSpeed = (platform.dipSpeed - platform.dip * LANDING.spring) * LANDING.damping;
      platform.dip += platform.dipSpeed;
      const swell = this.swellAt(x, y), isLifted = this.surfs.length > 0, ease = isLifted || platform.lift > 0.5 ? SURF_RIDE.ease : RIDE.ease;
      const [swellLeft, swellRight, swellFar, swellNear] = isLifted ? [this.swellAt(x - rx, y), this.swellAt(x + rx, y), this.swellAt(x, y - ry), this.swellAt(x, y + ry)] : [0, 0, 0, 0];
      platform.lift += (swell * SURF_RIDE.foot - platform.lift) * ease;
      platform.afloat += (weight - clamp((left + right + far + near) * 0.6, RIDE.most) - swell * (1 - SURF_RIDE.foot) - platform.afloat) * ease;
      platform.sink = platform.afloat + platform.dip + Math.sin((b.tick / IDLE.ticks) * Math.PI * 2 + platform.phase) * IDLE.height;
      platform.roll += (clamp((left - right) / rx + aside, RIDE.roll) + clamp((swellLeft - swellRight) / (2 * rx), SURF_RIDE.roll) - platform.roll) * ease;
      platform.pitch += (clamp((far - near) / ry, RIDE.pitch) + clamp((swellFar - swellNear) / (2 * ry), SURF_RIDE.pitch) - platform.pitch) * ease;
    }
  }

  /** What is in the water, and the ice and the platforms on it. context: in floor px. */
  draw(context, frame) {
    this.ice.draw(context, this.b.tick);
    this.traces.draw(context, frame, this.floating);
    this.splashes.drawFlat(context);
    if (this.surfs.length) this.within(context, () => { context.imageSmoothingEnabled = false; for (const { wave } of this.surfs) wave.draw(context, this.b.tick); });
    if (this.sunk.size) this.within(context, () => { for (const draw of this.sunk) if (!draw(context)) this.sunk.delete(draw); });
    const smoothing = context.imageSmoothingEnabled;
    context.imageSmoothingEnabled = true;
    for (const platform of this.platforms) this.drawAfloat(context, platform, frame);
    context.imageSmoothingEnabled = smoothing;
  }

  /** Draws something cut off at the pool's walls. */
  within(context, draw) {
    const { x0, y0, x1, y1 } = this.plan.pool;
    context.save();
    context.beginPath();
    context.roundRect(x0, y0, x1 - x0, y1 - y0, this.plan.corner);
    context.clip();
    draw();
    context.restore();
  }

  /** A platform with its shadow on the water and the foam round it: its foot stays at the water while its top rises, sinks and leans. The
   *  marks that moves have left on it lean with it. */
  drawAfloat(context, platform, frame) {
    const { x, y: still, rx, ry, wall, sink, roll, pitch, picture, seed, phase, lift } = platform, y = still - lift;
    const wash = 0.5 + 0.5 * Math.sin(frame * 0.045 + phase), { decals } = this.b;
    const ellipse = (grow, colour, width) => {
      context.beginPath();
      oval(context, x, y + wall, rx + grow, ry + grow * 0.8);
      if (width) { context.lineWidth = width; context.strokeStyle = colour; context.stroke(); } else { context.fillStyle = colour; context.fill(); }
    };
    ellipse(5, RING.shadow);
    ellipse(2.4 + wash * 2.2, RING.faint, 0.8);
    ellipse(1.1 + wash * 0.5, RING.colour, 2);
    const { x: middleX, y: middleY } = picture, isLevel = Math.abs(roll) * rx + Math.abs(pitch) * ry + Math.max(0, -sink) < LEVEL_PX, canvas = isLevel ? picture.whole : picture.top;
    context.save();
    context.beginPath();
    context.roundRect(x - rx - 1, y - 3 * ry, 2 * rx + 2, wall + 4 * ry + 0.5, { x: rx + 1, y: ry + 0.5 });   // (round at its foot; its top is higher than anything of it)
    context.clip();
    context.translate(x, y);
    if (!isLevel) drawSide(context, platform, seed, platform);
    context.transform(1, roll, 0, 1 + pitch, 0, sink);
    context.drawImage(canvas, -middleX, -middleY, canvas.width / PLATFORM_FINE, canvas.height / PLATFORM_FINE);
    if (decals?.canvas) context.drawImage(decals.canvas, x - rx, still - ry, 2 * rx, 2 * ry, -rx, -ry, 2 * rx, 2 * ry);
    context.restore();
  }
}
