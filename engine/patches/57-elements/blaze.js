// Engine patch 57-elements: fire on what grows on the floor: grass, a wood's undergrowth, dry leaves, and the grass of Grassy Terrain.
//
// Enough fire on one spot lights it (a stream comes as many small touches, and they add up). The fire runs outwards from there as a ring
// and leaves ash behind; whoever stands in it is hurt, and may be burned. Water puts it out, the wave of Surf all it runs over, and what
// has burnt does not burn again. It heats what stands in it (the crates), and eats up Grassy Terrain.
// Where something grows: the ordinary arenas in PB_GROWS, and the battle fields say so themselves (battle.pbGrowsAt, and
// battle.pbBurnt for what else a burnt spot is there: src/offline/js/field.js). The rules are the same in every view.

const PB_BLAZE = {
  /** Fire that lights a spot, counted as for a crate (PB_CRATE.lights), and what of it goes again each tick: green grass takes more than
   *  dry wood, so what a fireball flies over is only singed. */
  lights: 32,
  settles: 0.05,
  /** Spots are counted by squares of this side, battle units. */
  square: 16,
  /** A fire is so many times as wide as the flame that lit it, at least and at most so wide, battle units; so many burn at once. */
  spreads: 1.1,
  radius: [12, 42],
  most: 10,
  /** Ticks it burns (longer if the sun has dried the grass: PB_WEATHERS). */
  burns: 300,
  /** It hurts by this share of the whole HP, every so many ticks, and burns with this chance. */
  hurts: 1 / 16,
  hurtsEvery: 60,
  burnChance: 0.3,
  /** Water that puts it out, for each battle unit of its radius (PB_CRATE.cools says how much a move brings). */
  drinks: 1.6,
  /** It heats the crates in it every so many ticks, by so much of a flame of its size. */
  heatsEvery: 15,
  heats: 0.12,
  /** Grassy Terrain loses so many ticks of its time in each tick that a fire of its own size burns in it. */
  eats: 8,
};

/** The flames' pictures: tufts of so many heights, each a strip of frames drawn with pbDrawFire the first time they are needed. A wind makes them lean so many ticks. */
const PB_TUFTS = { sizes: [4.5, 6.5, 9], frames: 24, ticks: 2, wide: 66, high: 50, area: 120, leans: 60 };
const pbTuftPictures = PB_TUFTS.sizes.map(() => []);
function pbTuftPicture(size, frame) {
  return (pbTuftPictures[size][frame] ||= (() => {
    const { wide, high, sizes, ticks } = PB_TUFTS,
      canvas = Object.assign(document.createElement('canvas'), { width: wide, height: high }),
      r = sizes[size];
    pbDrawFire(
      canvas.getContext('2d'),
      wide / 2,
      high - r - 3,
      (dx, dy) => pbFireHeat(dx * 0.95, dy, r, PB_FIRE_UP, 3),
      r * 3 + 5,
      500 * size + frame * ticks,
      PB_FIRE_UP,
      r * 0.45,
    );
    return canvas;
  })());
}

const PB_ASH = [
  [26, 21, 18, 0.86],
  [38, 31, 27, 0.8],
  [58, 52, 48, 0.72],
  [92, 86, 80, 0.6],
].map(pbPacked);

/** Where grass, leaves or undergrowth cover the ordinary arenas, by the engine's key, and Royale's island (its tiles: grass, tall grass). */
const PB_GROWS = {
  wyndon: () => true,
  ilexshrine: () => true,
  route103: (b, x, y) => !!pbFloorAt(b, x, y), // (not on its pond)
  route30: (b, x, y) => !b.route30.onPath(x, y),
  belltower: (b, x, y) => !b.belltower.onPath(x, y),
  island: ({ island }, x, y) => 'gt'.includes(island.world.at(Math.floor(x / 16), Math.floor(y / 16))) && !island.insideOf(x, y),
};
const pbGrowthOf = (b) => b.pbGrowsAt || PB_GROWS[b.island ? 'island' : b.theme];

/** Whether something that burns grows at a spot. */
function pbGrowsAt(b, x, y) {
  if (x < 0 || y < 0 || x > b.W || y > b.H) return false;
  return !!(b.pbGrowsAt ? b.pbGrowsAt(x, y) : pbGrowthOf(b)?.(b, x, y)) || !!pbGrassyTerrainAt(b, x, y);
}
const pbGrassyTerrainAt = (b, x, y) => b.rkTerrains?.find((t) => t.kind === 'grassy' && Math.hypot(x - t.x, y - t.y) < t.r);

const pbTuftAt = ({ x, y }, { dx, dy }) => ({ x: Math.round(x) + dx, y: Math.round(y) + dy });

/** The fires of a battle, and the ash they have left. */
class PbBlaze {
  /** @param {object} b the engine's battle */
  constructor(b) {
    Object.assign(this, { b, fires: [], ashes: [], warm: new Map(), hurtAt: new WeakMap() });
    const draw = (ctx) => b.pbIs3DView || this.drawFloor(ctx);
    b.visual({ layer: 'ground', owner: 'arena', draw, update: () => void this.tick() });
  }

  /** Fire at a spot: it warms it, and lights it once that is enough. */
  heat(x, y, radius, part) {
    const { b, warm, fires } = this,
      { lights, settles, square, spreads, radius: size, most } = PB_BLAZE;
    if (!pbGrowsAt(b, x, y)) return;
    const key = `${Math.floor(x / square)},${Math.floor(y / square)}`,
      was = warm.get(key),
      heat = Math.max(0, (was?.heat || 0) - settles * (b.tick - (was?.at || 0))) + PB_HEAT * radius * part;
    warm.set(key, { heat, at: b.tick });
    const takes = lights * pbWeatherNow(b).lights * (1 + PB_SOAK.shields * (b.pbSoak?.at(x, y) || 0));
    if (heat < takes || fires.length >= most || !this.canBurn(x, y)) return;
    this.light(x, y, Y(radius * spreads, ...size));
  }

  /** Whether a spot has not burnt yet, nor is about to. */
  canBurn(x, y) {
    const isIn = (spot) => Math.hypot(x - spot.x, (y - spot.y) / 0.8) < spot.r * 0.9,
      grown = pbGrassyTerrainAt(this.b, x, y)?.born ?? -1; // (Grassy Terrain grows on ash as well)
    return !this.fires.some(isIn) && !this.ashes.some((ash) => ash.at > grown && isIn(ash));
  }

  light(x, y, r) {
    const { b } = this,
      fire = { x, y, r, lit: b.tick, burns: PB_BLAZE.burns * pbWeatherNow(b).burns, wet: 0, isOut: false };
    Object.assign(fire, { tufts: this.plant(fire), ash: this.strew(fire) });
    this.fires.push(fire);
    b.sfx('flame_start', 0.5, x);
    // its far half stands behind who is in it, its near half before them
    for (const near of [false, true])
      b.visual({
        layer: 'depth',
        owner: 'arena',
        y: () => fire.y + (near ? 0.4 : -0.3) * fire.r,
        draw: (ctx) => b.pbIs3DView || this.drawTufts(ctx, fire, near),
        update: () => fire.isOut,
      });
  }

  /** The tufts of flame of a fire: where, and from when to when, in shares of the time it burns. */
  plant({ x, y, r }) {
    const { b } = this,
      count = Math.round((Math.PI * r * r * 0.8) / PB_TUFTS.area),
      tufts = [];
    for (let n = 0; n < count; n++) {
      const chance = (k) => pbCellHash(n, Math.floor(x) + Math.floor(y) * 977, k),
        angle = 6.2832 * ((n * 0.618) % 1), // (spread evenly: the golden angle)
        out = Math.sqrt((n + 0.5) / count),
        dx = Math.round(Math.cos(angle) * out * r),
        dy = Math.round(Math.sin(angle) * out * r * 0.8);
      if (!pbGrowsAt(b, x + dx, y + dy) || !this.canBurn(x + dx, y + dy)) continue;
      const from = 0.45 * Math.max(0, out - 0.4) + 0.06 * chance(1);
      tufts.push({
        dx,
        dy,
        from,
        to: Math.min(1, from + 0.48 + 0.2 * chance(2)),
        size: Math.floor(PB_TUFTS.sizes.length * chance(3) * (1 - 0.4 * out)), // (lower towards its edge)
        phase: Math.floor(PB_TUFTS.frames * chance(4)),
      });
    }
    return tufts.sort((a, c) => a.dy - c.dy);
  }

  /** The burnt ground under a fire, as a picture: ragged, and only where something grew. */
  strew({ x, y, r }) {
    const wide = Math.ceil(r * 2.3),
      high = Math.ceil(r * 1.9),
      canvas = Object.assign(document.createElement('canvas'), { width: wide, height: high }),
      ctx = canvas.getContext('2d'),
      image = ctx.createImageData(wide, high),
      pixels = new Uint32Array(image.data.buffer),
      left = Math.round(x - wide / 2),
      top = Math.round(y - high / 2);
    for (let row = 0; row < high; row++)
      for (let column = 0; column < wide; column++) {
        const px = left + column,
          py = top + row,
          rough = 0.6 * pbCellHash(px >> 2, py >> 1, 61) + 0.4 * pbCellHash(px, py, 62),
          out = Math.hypot(px - x, (py - y) / 0.8) / r + 0.34 * (rough - 0.4);
        if (out > 1 || !pbGrowsAt(this.b, px, py)) continue;
        pixels[row * wide + column] =
          PB_ASH[out > 0.86 ? 3 : Math.min(3, Math.floor(rough * 2.4 + (pbCellHash(px, py, 63) < 0.06 ? 2 : 0)))];
      }
    ctx.putImageData(image, 0, 0);
    return { picture: canvas, dx: left - x, dy: top - y };
  }

  /** Water, or ice, on the fires round a spot. */
  cool(x, y, radius, type, part) {
    for (const fire of this.fires) {
      const out = Math.max(0, Math.hypot(x - fire.x, (y - fire.y) / 0.8) - fire.r * 0.6) / radius;
      if (out < 1) fire.wet += PB_CRATE.cools[type] * radius * part * (1 - 0.6 * out);
      if (fire.wet >= fire.r * PB_BLAZE.drinks) this.douse(fire);
    }
  }

  douse(fire) {
    if (fire.isOut) return;
    const { b } = this;
    b.sfx('steam', 0.6, fire.x);
    for (const [n, tuft] of fire.tufts.entries()) if (n % 3 === 0) pbCratePuff(b, pbTuftAt(fire, tuft), n, PB_WATER_STOPS.steam);
    this.end(fire);
  }

  /** A wind has blown a fire out: its tufts leave only smoke. */
  blowOut(fire) {
    if (fire.isOut) return;
    for (const [n, tuft] of fire.tufts.entries()) if (n % 3 === 0) pbCratePuff(this.b, pbTuftAt(fire, tuft), n, PB_SMOKE);
    this.end(fire);
  }

  /** A fire has gone out: what of it has burnt stays burnt. */
  end(fire) {
    const { b } = this,
      { x, y, r, ash } = fire;
    fire.isOut = true;
    this.ashes.push({ x, y, r, at: b.tick, ash, dark: this.burntOf(fire) });
    b.pbBurnt?.(fire);
  }

  /** How much of a fire has burnt, 0..1. */
  burntOf(fire) {
    return Math.min(1, ((this.b.tick - fire.lit) / fire.burns) * 1.8);
  }

  /** The fire that burns at a spot now: its ring has come there and not yet gone on. */
  at(x, y) {
    return this.fires.find((fire) => {
      const out = Math.hypot(x - fire.x, (y - fire.y) / 0.8) / fire.r,
        t = (this.b.tick - fire.lit) / fire.burns,
        from = 0.45 * Math.max(0, out - 0.4);
      return !fire.isOut && out < 1 && t >= from && t < from + 0.58;
    });
  }

  tick() {
    const { b } = this,
      { heatsEvery, heats, eats, drinks } = PB_BLAZE,
      { cools } = pbWeatherNow(b);
    for (const fire of this.fires) {
      const age = b.tick - fire.lit;
      fire.wet += cools;
      if (cools && fire.wet >= fire.r * drinks) {
        this.douse(fire); // (by the rain)
        continue;
      }
      if (age >= fire.burns || !pbGrowsAt(b, fire.x, fire.y)) {
        this.end(fire); // (or what grew there has gone: Grassy Terrain is over, the pitch has opened)
        continue;
      }
      if (age % heatsEvery === 0) {
        pbReachCrates(b, fire.x, fire.y, fire.r, 'fire', heats);
        pbHeatWebs(b, fire.x, fire.y, fire.r, heats);
        b.pbDust?.light(fire.x, fire.y, fire.r);
      }
      const terrain = pbGrassyTerrainAt(b, fire.x, fire.y);
      if (terrain) terrain.until -= eats * (fire.r / terrain.r) ** 2;
      this.smoke(fire, age);
    }
    this.fires = this.fires.filter((fire) => !fire.isOut);
    if (this.fires.length) for (const f of b.fighters) if (f) this.scorch(f);
  }

  /** What rises from a fire: smoke and embers, and in the 3D view its flames too. */
  smoke(fire, age) {
    const { b } = this,
      { tufts } = fire;
    if (!tufts.length) return;
    const pick = (k) => tufts[Math.floor(pbCellHash(age, b.tick, k) * tufts.length)],
      isLit = ({ from, to }) => age / fire.burns > from && age / fire.burns < to;
    if (pbWeatherNow(b).cools && age % 6 === 0 && isLit(pick(76))) pbCratePuff(b, pbTuftAt(fire, pick(76)), age, PB_WATER_STOPS.steam); // (the rain hisses in it)
    if (age % 12 === 0) pbCratePuff(b, pbTuftAt(fire, pick(71)), age, PB_SMOKE, 26);
    if (age % 5 === 0 && isLit(pick(72))) pbCratePuff(b, pbTuftAt(fire, pick(72)), age, PB_EMBER, 6);
    if (b.pbIs3DView) for (const k of [73, 74, 75]) if (isLit(pick(k))) pbCratePuff(b, pbTuftAt(fire, pick(k)), age + k, v0.fire);
  }

  /** A Pokémon with its feet in the fire is hurt, but for Fire types. */
  scorch(f) {
    const { b, hurtAt } = this,
      { hurts, hurtsEvery, burnChance } = PB_BLAZE;
    if (!aAt(f) || f.types.includes('fire') || b.tick - (hurtAt.get(f) ?? -1e9) < hurtsEvery || !this.at(f.x, f.y)) return;
    hurtAt.set(f, b.tick);
    b.chip(f, Math.max(1, Math.round(f.maxHp * hurts)));
    if (!f.status && b.rng.chance(burnChance)) b.applyStatus(b, f, 'brn');
  }

  /** Which way a Pokémon in a fire gets out of it soonest, or null for one that is not in any. */
  wayOut(f) {
    if (!aAt(f) || f.types.includes('fire')) return null;
    const fire = this.at(f.x, f.y);
    return fire ? Math.atan2(f.y - fire.y, f.x - fire.x) : null;
  }

  drawFloor(ctx) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (const { x, y, ash, dark } of this.ashes) this.drawAsh(ctx, x, y, ash, dark);
    for (const fire of this.fires) {
      this.drawAsh(ctx, fire.x, fire.y, fire.ash, this.burntOf(fire));
      B(ctx, fire.x, fire.y, fire.r * 1.8, PB_FIRE_GLOW, 0.24 + 0.05 * Math.sin(this.b.frame * 0.3 + fire.x));
    }
    ctx.restore();
  }

  drawAsh(ctx, x, y, { picture, dx, dy }, dark) {
    ctx.globalAlpha = dark;
    ctx.drawImage(picture, Math.round(x + dx), Math.round(y + dy));
    ctx.globalAlpha = 1;
  }

  drawTufts(ctx, fire, near) {
    const { b } = this,
      { frames, ticks, wide, high } = PB_TUFTS,
      age = b.tick - fire.lit,
      t = age / fire.burns,
      low = 1 - 0.5 * Math.min(1, fire.wet / (fire.r * PB_BLAZE.drinks)), // (it sinks as it gets wet)
      lean = fire.wind ? fire.wind.x * Math.max(0, 1 - (b.tick - fire.wind.at) / PB_TUFTS.leans) : 0;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (const tuft of fire.tufts) {
      const { from, to, size, phase } = tuft,
        { x, y } = pbTuftAt(fire, tuft);
      if (tuft.dy > 0 !== near || t < from || t > to) continue;
      // it grows out of the grass, and sinks into it
      const grown = low * Math.min(1, (t - from) / 0.05, (to - t) / 0.1),
        up = Math.ceil(high * (0.25 + 0.75 * grown)),
        across = Math.ceil(wide * (0.5 + 0.5 * grown));
      const picture = pbTuftPicture(size, (Math.floor(age / ticks) + phase) % frames);
      if (!lean) {
        ctx.drawImage(picture, x - (across >> 1), y - up + 4, across, up);
        continue;
      }
      ctx.save();
      ctx.transform(1, 0, -lean, 1, x, y); // (its foot stays where it is)
      ctx.drawImage(picture, -(across >> 1), -up + 4, across, up);
      ctx.restore();
    }
    ctx.restore();
  }
}

/** An element reaches what grows round a spot (pbReachGround). */
function pbReachPlants(b, x, y, radius, type, part) {
  if (type === 'fire') {
    if (pbGrowthOf(b) || b.rkTerrains?.length) (b.pbBlaze ||= new PbBlaze(b)).heat(x, y, radius, part);
  } else b.pbBlaze?.cool(x, y, radius, type, part);
}
