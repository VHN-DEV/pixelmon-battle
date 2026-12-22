// The water arena ("Đấu trường nước"): a stadium's pool with floating platforms (pool-plan.js), its floor painted (pool-paint.js), its
// water in motion (pool-water.js), its ice in floes (pool-ice.js), its platforms riding the waves with whoever stands on them. Its rules
// are the water field's: field.js keeps one of these on that arena and asks it for the floor, the water's look and the platforms.
import { canDive, livesInWater, runsOnWater } from '/offline/js/field-fit.js';
import { GROUND } from '/offline/js/field-grid.js';
import { WaveSurface } from '/offline/js/field-waves.js';
import { PoolGrid } from '/offline/js/pool-grid.js';
import { PoolIce } from '/offline/js/pool-ice.js';
import { drawPlatform, paintPool, PLATFORM_FINE } from '/offline/js/pool-paint.js';
import { partOfPlatform, planPool, roomBeside, waterBeside } from '/offline/js/pool-plan.js';
import { PoolSplashes } from '/offline/js/pool-splash.js';
import { PoolTraces } from '/offline/js/pool-traces.js';
import { PoolSurface } from '/offline/js/pool-water.js';

/** The arena is big: its waves are worked out in so many cells along it. */
const WAVE_CELLS = 380;
/** Where the trainers stand, along the arena, part of its length: one alone on the stand, two or three on the deck beside the pool. */
const TRAINER_AT = { alone: 0.045, together: 0.027 };
/** How a platform follows the water round it: how fast, a tick; the most it rises or sinks, px, rolls (px down for each px to the right)
 *  and pitches (for each px towards you). */
const RIDE = { ease: 0.12, most: 5, roll: 0.09, pitch: 0.22 };
/** A Pokémon on it presses it down, px for each px of its radius and at most, and its side lower the farther from the middle it stands. */
const WEIGHT = { sink: 0.05, most: 3, roll: 0.02 };
/** Left alone it bobs this much, px, once in so many ticks. */
const IDLE = { height: 0.8, ticks: 190 };
/** What comes down on it pushes it under by so many px for each px of its radius, and it bobs up again: springs back, and dies away. */
const LANDING = { perRadius: 0.13, most: 4.5, speed: 0.32, spring: 0.055, damping: 0.9 };
/** The foam round a platform where it stands in the water, and its shadow. */
const RING = { colour: 'rgba(226, 243, 255, 0.95)', faint: 'rgba(170, 214, 248, 0.5)', shadow: 'rgba(5, 22, 66, 0.38)' };
/** What stands on a platform rides with it up to this height off it, px. */
const ON_IT_PX = 12;
/** A hop to a platform that is not straight ahead: how far off its way it may lie (the cosine), and where on it one lands (part of its radius). */
const ASIDE = { least: 0.68, inside: 0.5 };
/** One that lives in the water keeps this far off the platforms, px for each px of its radius and at most, and slides back in from one it
 *  was thrown on, or lunged on, this fast, px a tick, looking for the water this far, px. */
const KEEP_OFF = { perRadius: 0.6, most: 38, speed: 1.6, reach: 200 };

/** A splash of size 1 (a Charizard falling in, field.js): its crown's ring, and the body a column of water rises after, px; the bigger, the less
 *  it grows with its size. One that goes under from the surface makes a smaller ring; one smaller than `drops` throws up drops only. */
const SPLASH = { ring: 36, ringGrowth: 0.75, dip: 0.62, body: 26, bodyGrowth: 0.8, drops: 0.35 };
/** A blow's burst of water by the move's power, px, at least and at most. */
const STRIKE = { perPower: 0.32, least: 14, most: 46 };
/** An explosion's radius over this is its splash's size, and at most. */
const EXPLOSION = { perSize: 28, most: 1.6 };
/** A puff of steam's width beside the circle that boils, and at most, px. */
const STEAM = { width: 1.7, most: 46 };

const clamp = (value, most) => Math.max(-most, Math.min(most, value));

export class PoolArena {
  /** @param {object} b the engine's battle, just made */
  constructor(b) {
    this.b = b;
    this.teams = b.teams.filter(team => !team.rkGhost);
    this.splashes = new PoolSplashes(b, (x, y) => this.grid.at(x, y) === GROUND.WATER);
    this.traces = new PoolTraces(b, context => this.clipToWater(context));
    this.floating = [];            // the Pokémon afloat in the water now
    this.stands = new WeakMap();   // fighter → { platform, across, down }: where on a platform it stands
    this.plan = this.makePlan();
    this.grid = new PoolGrid(this.plan);
    this.ice = new PoolIce(this.grid, this.plan);
    this.layOut();
    for (const team of this.teams) for (const mon of team.mons) if (mon.hidden !== false) Object.assign(mon, team.spawn);
    b.pbBeforeSendOut = (team, mon) => this.placeFor(team, mon);   // (engine patch 37)
  }

  /** The plan for the arena as it is held now, a ball for each team. */
  makePlan() {
    const { W, H } = this.b, upright = H > W;
    return planPool(W, H, this.teams.map(({ side, spawn }) => ({ side, across: upright ? spawn.x / W : spawn.y / H })));
  }

  /** The floor painted, the platforms afloat, the trainers and their Pokémon's balls in their places. */
  layOut() {
    const { b, plan, teams } = this, stadium = b.silverconf, upright = plan.height > plan.width;
    paintPool(b.ground, plan, stadium?.S ? (x, y) => stadium.place(x, y).d : (x, y) => Math.max(0, -x, -y, x - plan.width, y - plan.height));
    this.platforms = plan.platforms.map((platform, i) => ({ ...platform, picture: drawPlatform(platform, i), afloat: 0, sink: 0, roll: 0, pitch: 0, dip: 0, dipSpeed: 0, phase: i * 1.7 }));
    teams.forEach((team, i) => {
      const alone = teams.filter(({ side }) => side === team.side).length === 1, along = (alone ? TRAINER_AT.alone : TRAINER_AT.together) * plan.long;
      this.placeFor(team, b.fighters.find(mon => mon && !mon.hidden && team.mons.includes(mon)) ?? team.mons[0]);
      if (upright) team.tr.y = team.side ? along + 8 : plan.height - along; else team.tr.x = team.side ? plan.width - along : along;
    });
  }

  /** Where a team's Pokémon comes out: on the team's ball, or in the water beside it when it is one that swims and dives. */
  placeFor(team, mon) {
    const ball = this.plan.platforms[this.teams.indexOf(team)], { spec } = mon;
    team.spawn = canDive(spec) && !runsOnWater(spec) ? waterBeside(this.plan, ball, mon.radius) : { x: ball.x, y: ball.y };
  }

  /** The arena has turned with the phone: whoever stood on a platform stands on the same one, where it floats now. */
  turn() {
    this.plan = this.makePlan();
    this.grid.turnTo(this.plan);
    this.ice.layOut(this.plan);
    this.layOut();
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

  /** An Electric move strikes the water. */
  shock(x, y, power) {
    this.traces.shock(x, y, power);
  }

  /** The water in a circle boils: a puff of steam somewhere in it. */
  steam(x, y, radius) {
    const angle = Math.random() * Math.PI * 2, out = Math.sqrt(Math.random()) * radius * 0.7;
    this.splashes.steam(x + Math.cos(angle) * out, y + Math.sin(angle) * out * 0.6, Math.min(STEAM.most, radius * STEAM.width));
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
    return platform ? platform.sink + platform.roll * (x - platform.x) + platform.pitch * (y - platform.y) : kind === GROUND.ICE || kind === GROUND.CRUST ? this.ice.sinkAt(x, y) : 0;
  }

  /** Cuts what is drawn next off where a platform stands, for what is drawn over everything. */
  clipToWater(context) {
    const { width, height } = this.plan;
    for (const { x, y, rx, ry, wall, sink } of this.platforms) {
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

  /**
   * One that lives in the water goes round the platforms, and slides back into the water from one it was thrown on, or lunged on.
   * @returns {boolean} it is out of the water
   */
  keepInWater(fighter) {
    const { x, y, radius, action } = fighter, kind = this.grid.at(x, y), isDry = kind === GROUND.LAND || kind === GROUND.WALL;
    if (action) return isDry;
    const slideTo = (toX, toY) => { const far = Math.hypot(toX - x, toY - y) || 1, step = Math.min(1, KEEP_OFF.speed / far); fighter.x += (toX - x) * step; fighter.y += (toY - y) * step; };
    if (isDry) {
      const water = this.grid.nearest(x, y, ground => ground === GROUND.WATER, KEEP_OFF.reach);
      if (water) slideTo(water.x, water.y);
      return true;
    }
    const least = Math.min(KEEP_OFF.most, radius * KEEP_OFF.perRadius);
    for (const platform of this.platforms) {
      const room = roomBeside(platform, x, y);
      if (room < least) { const dx = x - platform.x, dy = y - platform.y, away = Math.hypot(dx, dy) || 1; slideTo(x + (dx / away) * (least - room), y + (dy / away) * (least - room)); }
    }
    return false;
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
    this.ice.tick(b.tick, waves, standing);
    this.floating = standing.filter(f => !f.flying && !runsOnWater(f.spec) && this.grid.at(f.x, f.y) === GROUND.WATER);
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
      platform.afloat += (weight - clamp((left + right + far + near) * 0.6, RIDE.most) - platform.afloat) * RIDE.ease;
      platform.sink = platform.afloat + platform.dip + Math.sin((b.tick / IDLE.ticks) * Math.PI * 2 + platform.phase) * IDLE.height;
      platform.roll += (clamp((left - right) / rx + aside, RIDE.roll) - platform.roll) * RIDE.ease;
      platform.pitch += (clamp((far - near) / ry, RIDE.pitch) - platform.pitch) * RIDE.ease;
    }
  }

  /** The ice and the platforms on the water. context: in floor px. */
  draw(context, frame) {
    this.ice.draw(context, this.b.tick);
    this.traces.draw(context, frame, this.floating);
    this.splashes.drawFlat(context);
    const smoothing = context.imageSmoothingEnabled;
    context.imageSmoothingEnabled = true;
    for (const platform of this.platforms) this.drawAfloat(context, platform, frame);
    context.imageSmoothingEnabled = smoothing;
  }

  /** A platform with its shadow on the water and the foam round it: its foot stays at the water while its top rises, sinks and leans. The
   *  marks that moves have left on it lean with it. */
  drawAfloat(context, { x, y, rx, ry, wall, sink, roll, pitch, picture, phase }, frame) {
    const wash = 0.5 + 0.5 * Math.sin(frame * 0.045 + phase), { decals } = this.b;
    const ellipse = (grow, colour, width) => {
      context.beginPath();
      context.ellipse(x, y + wall, rx + grow, ry + grow * 0.8, 0, 0, Math.PI * 2);
      if (width) { context.lineWidth = width; context.strokeStyle = colour; context.stroke(); } else { context.fillStyle = colour; context.fill(); }
    };
    ellipse(5, RING.shadow);
    ellipse(2.4 + wash * 2.2, RING.faint, 0.8);
    ellipse(1.1 + wash * 0.5, RING.colour, 2);
    const { canvas, x: middleX, y: middleY } = picture, draw = () => context.drawImage(canvas, -middleX, -middleY, canvas.width / PLATFORM_FINE, canvas.height / PLATFORM_FINE);
    context.save();
    context.beginPath();
    context.ellipse(x, y + wall, rx + 1, ry + 0.5, 0, 0, Math.PI);
    context.lineTo(x - rx - 1, y - 3 * ry);
    context.lineTo(x + rx + 1, y - 3 * ry);
    context.clip();
    context.translate(x, y);
    draw();   // (as it lies in still water: its side, where it now stands higher)
    context.transform(1, roll, 0, 1 + pitch, 0, sink);
    draw();
    if (decals?.canvas) context.drawImage(decals.canvas, x - rx, y - ry, 2 * rx, 2 * ry, -rx, -ry, 2 * rx, 2 * ry);
    context.restore();
  }
}
