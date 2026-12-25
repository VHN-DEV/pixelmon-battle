// Engine patch 82-arena-things: puddles that lie on an arena from the start, not left by a wave.
//
// Each is a small piece of the water a wave leaves (patch 09's PbFlood: it draws it, freezes it plate by plate, boils it, and rings it where
// Pokémon step), in finer cells, that does not dry up:
//   Fire boils off as much of it as the fire is big; what is left runs together, so that the puddle is smaller; an empty one leaves damp
//   ground, which dries
//   Water, and rain, fill it up again; the sun dries it slowly
//   Ice freezes it; after a while it thaws, on a floor of snow or ice it is the other way round: there it is a sheet of ice
//   electricity runs through it (57-elements, shock.js), a blow to who stands in it splashes it up, a wind ruffles it
// It hides nobody and slows nobody down.

const PB_PUDDLE = {
  /** Half as wide, battle units, on the smallest arenas: from, and so much more; how flat they lie; how near the arena's edge they come. */
  wide: [21, 13],
  flat: 0.5,
  edge: 8,
  /** Of which blobs one is made, by its width: [from its middle, half as wide, how far it can lie up or down]. The floor's bumps make its edge so uneven. */
  blobs: [
    [0, 0.62, 0.1],
    [0.5, 0.46, 0.55],
    [-0.55, 0.38, 0.5],
  ],
  uneven: 0.8,
  /** The ground round it is damp, up to so many times its width. */
  damp: 1.5,
  /** It is looked after every so many ticks; in rain it fills by one step (of the PB_FLOOD_AT.share it is deep) each so many, in the sun it loses one. */
  every: 4,
  rains: 12,
  suns: 60,
  /** What Water brings, for each battle unit of its radius. */
  fills: 0.6,
  /** Frozen, or thawed on a cold floor, it stays so, ticks. */
  stays: 900,
  /** What a blow splashes up: a drop for so much power, at most so many, and a ring at most every so many ticks. */
  splash: { every: 14, perDrop: 5, most: 22 },
  /** So much of it (of 256) shows the sky in thin streaks that move. */
  sky: 26,
};
const PB_PUDDLE_SKY = pbPacked([140, 186, 230, 0.6]);

class PbPuddle extends PbFlood {
  constructor(b, { x, y }, half, seed) {
    const high = half * PB_PUDDLE.flat;
    super(b, { x0: x - half, y0: y - high, w: 2 * half, h: 2 * high, cell: 1, half, seed });
    Object.assign(this, { half, onward: 0, turnedAt: b.tick });
  }

  /** (The arena that turns takes it along by its middle: 28-turn-arena.) */
  get x() {
    return this.x0 + (this.wide * this.cell) / 2;
  }
  set x(x) {
    const far = x - this.x;
    this.x0 += far;
    this.floor.x0 += far;
    this.floor.x1 += far;
    this.rings.length = this.drops.length = 0;
  }
  get y() {
    return this.y0 + (this.high * this.cell) / 2;
  }
  set y(y) {
    const far = y - this.y;
    this.y0 += far;
    this.floor.y0 += far;
    this.floor.y1 += far;
  }

  /** How high each cell lies: a hollow of a few blobs, as deep in its middle as a wave's deepest puddles, and the damp ground round it. */
  layFloor({ wide: across, high: down, at }) {
    const { b, wide, high, cell, since, fate, arena } = this,
      { half, seed } = arena,
      { blobs, uneven, damp, flat } = PB_PUDDLE,
      hollow = new Int16Array(wide * high),
      deep = PB_FLOOD_AT.share[PB_PUDDLES_LIE],
      [left, top, side] = [1, 2, 3].map((n) => pbCellHash(n, 0, seed)),
      turned = side < 0.5 ? -1 : 1;
    for (let row = 0, i = 0; row < high; row++)
      for (let column = 0; column < wide; column++, i++) {
        const u = ((column - wide / 2) * cell) / half,
          v = ((row - high / 2) * cell) / half / flat;
        let near = 0;
        blobs.forEach(([out, size, strays], n) => {
          const dy = v - strays * (2 * pbCellHash(n, 1, seed) - 1);
          near += (((u - out * turned) ** 2 + dy ** 2) / size ** 2 + 1e-3) ** -2;
        });
        const bump =
            at[((row + Math.floor(top * down)) & (down - 1)) * across + ((column + Math.floor(left * across)) & (across - 1))] / 256 - 0.5,
          out = near ** -0.25 + uneven * bump;
        hollow[i] = out < 1 ? deep * Math.max(0, out) ** 2 : deep + (256 - deep) * ((out - 1) / (damp - 1)) ** 0.6;
        const floor = out < damp && pbFloorAt(b, this.x0 + column * cell, this.y0 + row * cell);
        if (!floor || floor.boils) continue;
        since[i] = 1;
        fate[i] = floor.freezes ? PB_FREEZES : 0;
      }
    this.home = fate.slice();
    this.lying = since.reduce((cells, isWet, i) => (isWet && cells.push(i), cells), []);
    return hollow;
  }

  /** It lies as a wave's puddles do once that has run off, and does not dry like them. */
  settle(from, to = from + 1) {
    const { since, fate, age, depth, hollow, boiled } = this;
    for (let i = from; i < to; i++) {
      if (!since[i]) continue;
      age[i] = fate[i] === PB_FREEZES ? PB_ICE_LIES : PB_PUDDLES_LIE;
      depth[i] = PB_FATES[fate[i]][age[i]] - hollow[i] - boiled[i];
    }
  }

  turn(i, share) {
    super.turn(i, share);
    this.since[i] = 1;
  }

  touch(x, y, radius, type, part = 1) {
    const { b, half, boiled } = this;
    if (Math.abs(x - this.x) > half * PB_PUDDLE.damp + radius || Math.abs(y - this.y) > half + radius) return;
    if (type !== 'water') {
      this.turnedAt = b.tick;
      return super.touch(x, y, radius, type, part);
    }
    const brought = Math.ceil(PB_PUDDLE.fills * radius * part);
    for (let i = 0; i < boiled.length; i++) boiled[i] = Math.max(0, boiled[i] - brought);
  }

  tick() {
    super.tick();
    if (this.b.tick % PB_PUDDLE.every === 0) this.level();
  }

  /** The water runs together and leaves or comes with the weather; what is dry dries on; ice thaws, or water on a cold floor freezes. */
  level() {
    const { b, lying, fate, home, depth, hollow, boiled, wide } = this,
      { rains, suns, stays } = PB_PUDDLE,
      { plates } = pbFloodTiles,
      kind = pbWeatherOf(b),
      deep = PB_FLOOD_AT.share[PB_PUDDLES_LIE];
    if (kind === 'hail' || kind === 'sun') this.turnedAt = b.tick; // (they freeze and thaw it themselves: PbFlood.weather)
    let water = 0,
      gone = 0,
      isWet = false;
    for (const i of lying) {
      this.settle(i);
      isWet ||= depth[i] > 0;
      if (fate[i] !== PB_FREEZES && hollow[i] < deep) (water++, (gone += boiled[i]));
    }
    const level = Math.round(gone / Math.max(1, water)),
      weather = kind === 'rain' && b.tick % rains === 0 ? -1 : kind === 'sun' && b.tick % suns === 0 ? 1 : 0;
    for (const i of lying) {
      const plate = (Math.floor(i / wide) & (plates.high - 1)) * plates.wide + ((i % wide) & (plates.wide - 1));
      if (depth[i] > 0 && fate[i] !== home[i] && b.tick - this.turnedAt > stays + (plates.frozenAt[plate] - PB_FROZEN_AT) * PB_SKY.slower)
        this.turn(i, 1);
      if (fate[i] === PB_FREEZES && depth[i] > 0) continue;
      if (isWet && hollow[i] < deep) boiled[i] += Math.sign(level - boiled[i]);
      boiled[i] = Math.min(256, Math.max(0, boiled[i] + weather + (isWet || kind === 'rain' ? 0 : 1)));
    }
  }

  paintCells(top, bottom, shimmer) {
    super.paintCells(top, bottom, shimmer);
    const { wide, pixels } = this,
      { glints } = pbFloodTiles,
      tones = PB_FLOOD_TONES[(PB_PUDDLES_LIE / PB_TONE_STEP) | 0];
    for (let i = top * wide; i < bottom * wide; i++)
      if (
        (pixels[i] === tones[1] || pixels[i] === tones[2]) &&
        glints.at[(Math.floor(i / wide) & (glints.high - 1)) * glints.wide + (((i % wide) + shimmer) & (glints.wide - 1))] < PB_PUDDLE.sky
      )
        pixels[i] = PB_PUDDLE_SKY;
  }

  /** A blow strikes who stands in it. */
  splash({ x, y, z, radius }, power) {
    const { b, rings } = this,
      { every, perDrop, most } = PB_PUDDLE.splash;
    if (z > 4 || !this.holds(x, y)) return;
    if (!rings.some(({ born }) => b.tick - born < every)) rings.push({ x, y, from: radius * 0.7, born: b.tick });
    for (let n = 0; n < Math.min(most, power / perDrop); n++) {
      const at = (k) => pbCellHash(n, b.tick, k),
        angle = at(31) * Math.PI * 2,
        far = 0.5 + 1.1 * at(32);
      b.fx.add({
        x: x + Math.cos(angle) * radius * 0.9,
        y: y + Math.sin(angle) * radius * 0.45,
        z: 1,
        vx: Math.cos(angle) * far,
        vy: Math.sin(angle) * far * 0.5,
        vz: 1.6 + 1.6 * at(33),
        grav: 0.14,
        life: 26 + 10 * at(34),
        size: 1.4 + 1.2 * at(35),
        stops: PB_WATER_STOPS.drop,
        shape: 'px',
        add: false,
      });
    }
  }
}

/** Whether open water of a puddle lies at a spot, not ice. */
const pbPuddleAt = (b, x, y) => !!b.pbPuddles?.some((puddle) => puddle.holds(x, y));
