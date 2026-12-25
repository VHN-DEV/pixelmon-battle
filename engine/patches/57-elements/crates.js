// Engine patch 57-elements: the wooden crates that stand on most arenas (the engine's props.crates).
//
// A wave (Surf) lifts them, carries them off, and dashes them to pieces when it falls. Fire heats them: once they are hot enough they
// catch fire, burn down to charcoal and are gone, unless water puts them out first; a singed one lights sooner, a wet one later. Until
// then they stand in the way as ever. The things of patch 82 (rocks, ice, plants) are in the same list: the plants burn as crates do. A burning one lights the grass it stands in (blaze.js), and the wave puts out what burns there. The rules are the same in every view.

const PB_CRATE = {
  /** Half its side, battle units (the engine's Op). */
  half: 8,
  /** It catches fire at this heat. For scale: Fire Blast brings 68 at its middle, one lick of a flame about 16. */
  lights: 18,
  /** Burning, it grows as hot as this; each tick by so much. That much more water it takes to put it out. */
  hottest: 60,
  heats: 0.6,
  /** Each tick the heat (or the wetness, below 0) of one that does not burn goes back by so much; so wet it can get at most. */
  settles: 0.05,
  wettest: -40,
  /** Ticks it burns before it falls in. */
  burns: 300,
  /** What water, ice take off its heat, for each battle unit of their radius, beside PB_HEAT for fire. */
  cools: { water: 4, ice: 1.5 },
  /** What rain or hail does each tick, of what it brings to a grass fire (PB_WEATHERS): more than it heats in rain, less in hail. */
  drips: 2.6,
};
/** A burning crate is a flame of this size to the grass round it, so much of one every so many ticks. */
const PB_CRATE_LIGHTS = { radius: 14, part: 0.25, every: 15 };
/** A wave lifts a crate when its front is this near, battle units, and it is this high; it floats at so much of its height. */
const PB_CARGO = { near: [-30, 4], leastHigh: 20, floats: 0.74, grav: 0.25 };
/** A crate that comes down from no higher than this, battle units, stays whole. */
const PB_CRATE_HOLDS = 14;

/** An element reaches the crates round a spot (pbReachGround). */
function pbReachCrates(b, x, y, radius, type, part) {
  for (const crate of b.props.crates) {
    const out = Math.hypot(crate.x - x, (crate.y - y) / 0.7) / (radius + (crate.half ?? PB_CRATE.half));
    if (!crate.alive || out > 1) continue;
    const much = radius * part * (1 - 0.8 * out);
    if (crate.touch?.(type, much, x, y)) continue;
    if (type === 'fire') pbHeatCrate(b, crate, PB_HEAT * much);
    else pbCoolCrate(b, crate, PB_CRATE.cools[type] * much);
  }
}

function pbHeatCrate(b, crate, heat) {
  crate.heat = Math.min(PB_CRATE.hottest, (crate.heat || 0) + heat);
  if (!crate.burning && crate.heat >= (crate.lights ?? PB_CRATE.lights) * pbWeatherNow(b).lights) {
    Object.assign(crate, { burning: true, lit: b.tick });
    b.sfx('flame_start', crate.loud ?? 0.6, crate.x, 0.9);
  }
  pbWatchCrates(b);
}

function pbCoolCrate(b, crate, cold) {
  crate.heat = Math.max(PB_CRATE.wettest, (crate.heat || 0) - cold);
  if (crate.burning && crate.heat <= 0) {
    crate.burning = false;
    b.sfx('steam', 0.6, crate.x);
    for (let n = 0; n < 6; n++) pbCratePuff(b, crate, n, PB_WATER_STOPS.steam);
  }
  pbWatchCrates(b);
}

/** From the first that is heated or wetted on, every tick. */
function pbWatchCrates(b) {
  const { props } = b;
  if (props.pbWatched) return;
  props.pbWatched = true;
  b.visual({
    layer: 'ground',
    owner: 'arena',
    draw() {},
    update() {
      for (const crate of props.crates) if (crate.alive && crate.heat && !crate.isOwn) pbTendCrate(b, crate);
    },
  });
}

function pbTendCrate(b, crate) {
  if (!crate.burning) {
    crate.heat -= Math.sign(crate.heat) * Math.min(Math.abs(crate.heat), PB_CRATE.settles);
    return;
  }
  crate.heat = Math.min(PB_CRATE.hottest, crate.heat + PB_CRATE.heats - PB_CRATE.drips * pbWeatherNow(b).cools);
  if (crate.heat <= 0) return pbCoolCrate(b, crate, 0); // (the rain has put it out)
  crate.burnt = (crate.burnt || 0) + 1 / (crate.burns ?? PB_CRATE.burns);
  if (b.tick % 9 === 0) pbCratePuff(b, crate, 0, PB_SMOKE, crate.high ?? 24); // off the tips of its flames
  if (b.tick % PB_CRATE_LIGHTS.every === 0) {
    const { radius, part } = PB_CRATE_LIGHTS;
    pbReachPlants(b, crate.x, crate.y, radius, 'fire', part);
    pbHeatWebs(b, crate.x, crate.y, radius, part);
    b.pbDust?.light(crate.x, crate.y, radius);
  }
  if (b.pbIs3DView && !crate.kind && b.tick % 2 === 0) pbCratePuff(b, crate, 1, v0.fire); // (the 2D view draws its flames: pbDrawCrate)
  if (crate.burnt < 1) return;
  if (crate.burnDown) return crate.burnDown();
  crate.alive = false;
  crate.burning = false;
  b.decals.blob(crate.x, crate.y - 2, 10, [16, 12, 10], 0.8, 0.3, 0.55);
  b.sfx('og11_wood_crack', 0.6, crate.x, 0.8);
  for (let n = 0; n < 14; n++) pbCratePuff(b, crate, n, n % 2 ? PB_SMOKE : PB_EMBER);
}

const PB_SMOKE = [
  [0, [96, 88, 84], 0],
  [0.3, [78, 72, 70], 0.3],
  [1, [58, 56, 58], 0],
];
const PB_EMBER = [
  [0, [255, 226, 130], 1],
  [0.5, [255, 132, 40], 1],
  [1, [120, 30, 14], 0],
];

/** A puff of smoke, steam or fire, or an ember, off a crate, so many battle units up. */
function pbCratePuff(b, { x, y }, n, stops, up = 4) {
  const chance = (k) => pbCellHash(n, b.tick, k + Math.round(x)),
    isEmber = stops === PB_EMBER,
    isSteam = stops === PB_WATER_STOPS.steam;
  return b.fx.add({
    x: x + 12 * (chance(1) - 0.5),
    y: y - up - 10 * chance(2),
    vx: (isEmber ? 1.6 : 0.5) * (chance(3) - 0.5),
    vy: -0.4 - (isEmber ? 1.2 : 0.5) * chance(4),
    drag: 0.02,
    turb: 0.2,
    life: 26 + 26 * chance(5),
    size: isEmber ? 1.6 : 4,
    size1: isEmber ? 0.6 : 12,
    stops,
    shape: isEmber ? 'px' : isSteam ? 'fog' : 'pxpuff',
    add: false,
    pbDrifts: true, // (a wind carries it off: wind.js)
  });
}

/** The crate's picture charred, in steps from singed to nearly gone: planks turn black, then holes show. */
const PB_CHAR_STEPS = 6;
let pbCharredCrates = null;
function pbCharredCrate(sprite, burnt) {
  pbCharredCrates ||= Array.from({ length: PB_CHAR_STEPS }, (_, step) => {
    const { width, height } = sprite,
      canvas = Object.assign(document.createElement('canvas'), { width, height }),
      ctx = canvas.getContext('2d'),
      k = (step + 1) / PB_CHAR_STEPS;
    ctx.drawImage(sprite, 0, 0);
    const image = ctx.getImageData(0, 0, width, height),
      { data } = image;
    for (let i = 0; i < width * height; i++) {
      const column = i % width,
        row = Math.floor(i / width),
        // it burns from below and from its edges
        near = 0.55 * pbCellHash(column >> 1, row >> 1, 31) + 0.45 * (1 - row / height),
        dark = 1 - 0.78 * Math.max(0, Math.min(1, (k * 1.5 - near) / 0.4));
      for (let n = 0; n < 3; n++) data[i * 4 + n] *= dark * (n ? 1 : 1.06);
      if (row < height * 0.75 && pbCellHash(column >> 1, row >> 1, 32) < (k - 0.55) * 0.8) data[i * 4 + 3] = 0;
    }
    ctx.putImageData(image, 0, 0);
    return canvas;
  });
  return pbCharredCrates[Math.min(PB_CHAR_STEPS - 1, Math.floor(burnt * PB_CHAR_STEPS))];
}
const pbCratePicture = (crate, sprite) => (crate.burnt ? pbCharredCrate(sprite, crate.burnt) : sprite);

/** Draws a crate where it stands (the engine's shadow is under it already), burning if it does. */
function pbDrawCrate(ctx, crate, sprite, b) {
  const left = Math.round(crate.x - sprite.width / 2),
    top = Math.round(crate.y - sprite.height + 1);
  ctx.drawImage(pbCratePicture(crate, sprite), left, top);
  if (!crate.burning || b.pbIs3DView) return;
  // the fire grows as it takes hold, and sinks with the wood
  const big = 8.5 * Math.min(1, 0.35 + crate.burnt * 5) * Math.min(1, 0.4 + (1 - crate.burnt) * 3),
    x = crate.x,
    y = crate.y - PB_CRATE.half - 1;
  B(ctx, x, y, big * 4.5, [255, 140, 50], 0.35);
  pbDrawFire(ctx, x, y, (dx, dy) => pbFireBallHeat(dx, dy, big, PB_FIRE_UP), big * 3.2, b.tick, PB_FIRE_UP, big * 0.25);
}

const pbIsOffArena = ({ bounds }, { x, y }) => x < bounds.minX || x > bounds.maxX || y < bounds.minY || y > bounds.maxY;

/** What a wave carries off (see the head of the file). It asks the wave's own note (wave14) where its front is. */
class PbCargo {
  /**
   * @param {object} b the engine's battle
   * @param {object} wave the wave's visual
   */
  constructor(b, wave) {
    Object.assign(this, { b, wave, S: wave.wave14.w, things: [], told: new Set(), width: b.W, highest: 0, isOver: false });
    wave.pbCargo = this;
    b.visual({ layer: 'top', owner: 'arena', draw: (ctx) => void (b.pbIs3DView || this.draw(ctx)), update: () => this.update() });
  }

  update() {
    const { b, wave, S, things } = this;
    if (b.W !== this.width) return true; // (an arena that has turned has lost its wave)
    this.highest = Math.max(this.highest, S.h);
    if (wave.dead || S.h < this.highest - 1) this.isOver = true;
    if (!this.isOver) this.lift();
    for (const thing of things) {
      if (!thing.isThrown && (this.isOver || pbIsOffArena(b, thing))) this.throwOff(thing);
      if (thing.waits && !thing.isThrown) thing.waits = this.placeOf(thing).ahead > PB_CARGO.near[1];
      else if (thing.isThrown) this.drop(thing);
      else if (!S.ice) this.carry(thing);
    }
    this.things = things.filter((thing) => !thing.isDown);
    return this.isOver && !this.things.length;
  }

  /** The crates the wave's front has come to go up with it; it puts out what burns there. */
  lift() {
    const { b, wave, S } = this,
      { half } = wave.wave14,
      { near, leastHigh } = PB_CARGO;
    if (S.h < leastHigh) return;
    pbSoakBehind(b, wave.wave14, this.ranTo ?? S.s, S.s);
    this.ranTo = S.s;
    /** How far across the wave a spot (so wide) is that its front is at, or null for one that it is not. */
    const acrossAt = (spot, wide = 0) => {
      const { ahead, across } = this.placeOf(spot);
      return ahead < near[0] || ahead > near[1] + wide || Math.abs(across) > half * 0.95 + wide || pbIsInLee(S, ahead + S.s, across)
        ? null
        : across;
    };
    pbMeetWalls(this, acrossAt);
    for (const fire of b.pbBlaze?.fires || []) if (acrossAt(fire, fire.r) != null) b.pbBlaze.douse(fire);
    for (const crate of b.props.crates) {
      const across = crate.alive ? acrossAt(crate) : null;
      if (across == null || crate.wash?.()) continue;
      if (crate.burning) pbCoolCrate(b, crate, Infinity);
      crate.alive = false; // (to the engine it is not there)
      const chance = (k) => pbCellHash(Math.round(crate.x), Math.round(crate.y), k);
      this.things.push({ crate, across, x: crate.x, y: crate.y, z: 0, turn: 0, spin: 0.05 + 0.06 * chance(1), phase: 6 * chance(2) });
      b.sfx('og11_wood_crack', 0.5, crate.x, 1.2);
    }
    pbWashTraps(this, acrossAt);
    b.pbDust?.wash(acrossAt);
  }

  /** How far a spot is before the wave's front, and how far across. */
  placeOf({ x, y }) {
    const { ox, oy, ux, uy, nx, ny } = this.wave.wave14,
      [dx, dy] = [x - ox, y - oy];
    return { ahead: dx * ux + dy * uy - this.S.s, across: dx * nx + dy * ny };
  }

  /** A piece of a trap (traps.js) goes with the wave, once its front has come to the very spot: heavy ones roll along in it, low down. */
  take({ x, y, z = 0, draw, floats, isTorn }) {
    const chance = (k) => pbCellHash(Math.round(x * 3), Math.round(y * 3), k);
    this.things.push({
      piece: draw,
      waits: true,
      isTorn, // (off something the wave tears: not to be seen before)
      across: this.placeOf({ x, y }).across,
      x,
      y,
      z,
      turn: 0,
      spin: (chance(1) < 0.5 ? -1 : 1) * (0.1 + 0.16 * chance(6)),
      phase: 6 * chance(2),
      floats: floats ?? 0.12 + 0.4 * chance(7),
      behind: 12 * chance(8),
    });
  }

  carry(thing) {
    const { b, wave, S } = this,
      { x, y } = wave.wave14.pos(thing.across, S.s - 5 - (thing.behind || 0));
    thing.x += (x - thing.x) * 0.4;
    thing.y += (y - thing.y) * 0.4;
    const floats = wave.wave14.hAt(thing.across, b.frame) * (thing.floats || PB_CARGO.floats) + 4 * Math.sin(b.tick * 0.16 + thing.phase);
    thing.z += (floats - thing.z) * 0.1;
    thing.turn += thing.spin;
  }

  /** The wave falls, or leaves the arena: what it carries flies on, and comes down. */
  throwOff(thing) {
    const { ux, uy } = this.wave.wave14,
      chance = (k) => pbCellHash(Math.round(thing.x), Math.round(thing.y), k),
      speed = 1.2 + 1.8 * chance(3);
    Object.assign(thing, { isThrown: true, vx: ux * speed + chance(4) - 0.5, vy: uy * speed, vz: 0.6 + 1.6 * chance(5) });
  }

  drop(thing) {
    const { b } = this,
      { crate } = thing;
    thing.x += thing.vx;
    thing.y += thing.vy;
    thing.z += thing.vz;
    thing.vz -= PB_CARGO.grav;
    thing.turn += thing.spin * 2;
    if (thing.z > 0) return;
    thing.isDown = true;
    if (!crate) return; // (a trap that has been swept away is broken up)
    Object.assign(crate, { x: thing.x, y: thing.y });
    const fallen = thing.vz ** 2 / (2 * PB_CARGO.grav); // how high it came from
    if (pbIsOffArena(b, crate) || fallen > PB_CRATE_HOLDS) b.props.smash(crate, Math.atan2(thing.vy, thing.vx));
    else crate.alive = true;
  }

  draw(ctx) {
    const { things, S } = this;
    if (!things.length) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (const { crate, piece, x, y, z, turn, phase, isThrown, waits, isTorn } of things) {
      if (waits && isTorn) continue;
      if (piece) {
        ctx.save();
        ctx.translate(Math.round(x), Math.round(y - z));
        ctx.rotate(turn);
        piece(ctx);
        ctx.restore();
        continue;
      }
      const picture = crate.canvas || pbCratePicture(crate, G75);
      if (isThrown) {
        ctx.fillStyle = 'rgba(16, 10, 6, 0.3)';
        ctx.fillRect(Math.round(x - 7), Math.round(y - 2), 14, 4);
      }
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y - z - (crate.half ?? PB_CRATE.half)));
      ctx.rotate(isThrown ? turn : 0.5 * Math.sin(turn * 2 + phase)); // afloat it rocks, in the air it tumbles
      ctx.drawImage(picture, -picture.width / 2, -picture.height / 2);
      ctx.restore();
      if (!isThrown && !S.ice) this.drawFoam(ctx, x, y - z + 1, phase);
    }
    ctx.restore();
  }

  /** The water a floating crate lies in: foam over its lower edge. */
  drawFoam(ctx, x, y, phase) {
    const { frame } = this.b;
    for (let n = 0; n < 7; n++) {
      const size = 2.4 + 1.6 * Math.abs(Math.sin(n * 2.1 + phase + frame * 0.12));
      ctx.fillStyle = n % 3 ? '#ffffff' : '#cfefff';
      ctx.fillRect(
        Math.round(x - 13 + n * 4 - size / 2),
        Math.round(y - size / 2 + Math.sin(n + frame * 0.1)),
        Math.round(size) + 2,
        Math.round(size),
      );
    }
  }
}
