// Engine patch 09-water-moves: the water a wave leaves on the arena's floor (Surf; prelude.js draws the wave itself).
//
// Behind the wave the floor lies under water, foam on it. The water does not fade, it runs off: no floor is quite even, so it draws back
// from the higher ground first, its edge foaming, and gathers in the hollows, where it stays as puddles that shrink until the floor has
// drunk them. The ground it has left is dark with wet, and dries last round the puddles. What the floor is made of, and what else touches
// it, has a say:
//   soil, sand, grass    drink the water soonest
//   stone, tiles, wood   keep their puddles longest
//   ice, snow            the puddles freeze
//   rock over lava       it boils off in steam
//   a lake, lava         nothing stays on it
//   Fire boils it away, as much of it as the fire is big: a small flame dries the shallows, a blaze or a long one all of it
//   Ice freezes it as it lies there, and Fire melts that again
//   rain keeps it there and rings it with drops, the sun dries it sooner and thaws its ice, in hail it freezes (patch 57, weather.js)
//   a Pokémon in it sends rings over it
// It is drawn in the 2D view and on the floor of the 2.5D view, but how much of it lies where goes by the battle's ticks alone,
// whatever is drawn: electricity runs through it (patch 57, shock.js).

/**
 * The kinds of floor. dries: how fast one drinks its puddles, beside soil; runs: how many times faster the water goes from the first, off a
 * bank or as steam; freezes: the puddles turn to ice on it.
 */
const PB_FLOORS = {
  soil: { dries: 1, runs: 1 },
  stone: { dries: 0.5, runs: 1 },
  ice: { dries: 0.7, runs: 1, freezes: true },
  shore: { dries: 1, runs: 3 },
  hot: { dries: 1, runs: 5, boils: true },
  liquid: null,
};

/** What each arena's floor is, by the engine's key; those not named are of stone, tiles or wood. (Battle fields say so themselves, spot by spot: battle.pbGroundAt.) */
const PB_ARENA_FLOORS = Object.fromEntries(
  Object.entries({
    soil: 'stadium lumiconf wyndon sootoisle route103 route30 belltower lilyvalley silverconf lavaridge shamouti viridiangym ilexshrine sootorim celadon55 driftveil grassstadium forestclearing',
    ice: 'mtsilver mtsilver2 snowbelle snowpyramid icefall frozenrink',
    hot: 'ceriseisland volcaniccrater mtchimney',
  }).flatMap(([floor, arenas]) => arenas.split(' ').map((arena) => [arena, floor])),
);

/** Arenas that stand in the sky, the sea or the dark: how far past the arena, battle units, the picture's floor ends at its sides. The water falls off there. */
const PB_ARENA_ENDS = {
  spearpillar: 10,
  distortionworld: 0,
  templesinnoh: 0,
  indigo: 26,
  towerroof53: -16,
  skybattle: -14,
  prismtower: -14,
  aetherdeck: -12,
  nscastle: 40,
  championroom: 36,
  battletower: 84,
};

/** Whether a lake or the sea of an arena lies at a spot. (Battle fields say so themselves: battle.pbLakeAt.) */
function pbLakeAt(b, x, y) {
  const isOwn = b.pbLakeAt?.(x, y);
  if (isOwn != null) return isOwn;
  const arena = b[b.theme] || b.ghosts; // (how the engine keeps the arenas that are more than a picture)
  return !!(arena?.surface
    ? /lake|flood/.test(arena.surface(x, y))
    : (arena?.isWater?.(x, y) ?? arena?.waterAt?.(x, y) ?? arena?.wat?.(x, y) ?? b.decals.wat?.(x, y)));
}

/** The floor at a spot (PB_FLOORS), or null where nothing stays on it. */
function pbFloorAt(b, x, y) {
  const ends = PB_ARENA_ENDS[b.theme];
  if (x < -ends || x > b.W + ends) return null;
  const laid = b.pbGroundAt?.(x, y);
  if (laid) return PB_FLOORS[laid];
  return pbLakeAt(b, x, y) ? PB_FLOORS.liquid : PB_FLOORS[PB_ARENA_FLOORS[b.theme] || (b.island ? 'soil' : 'stone')];
}

/**
 * The pools other Water moves leave (the engine's xg draws them): so flat, so much of their radius covered, and drying up in their last ticks.
 */
const PB_POOL = { flat: 0.46, covers: 0.88, dries: 110 };
function pbNotePool(b, x, y, radius, lasts) {
  b.pbPools = (b.pbPools || []).filter(({ until }) => until > b.tick);
  if (pbFloorAt(b, x, y)) b.pbPools.push({ x, y, radius, until: b.tick + lasts });
}
const pbPoolAt = (b, x, y) =>
  !!b.pbPools?.some((pool) => {
    const left = Math.min(1, (pool.until - b.tick) / PB_POOL.dries);
    return left > 0 && Math.hypot(x - pool.x, (y - pool.y) / PB_POOL.flat) < pool.radius * PB_POOL.covers * (0.55 + 0.45 * left);
  });

const PB_FLOOD_LASTS = 960;
/**
 * How the water goes, by the ticks since the wave passed, on soil: [tick, value]. share: how much of the floor it covers, of 256 (more: it
 * stands over all of it, and up the rising ground round the arena); ice: the same where it freezes, from PB_FROZEN_AT on; damp: how much of the floor is
 * wet at all; foam: how much of the water is under foam.
 */
// prettier-ignore
const PB_FLOOD = {
  share: [[0, 700], [45, 256], [60, 256], [150, 150], [260, 45], [PB_FLOOD_LASTS, 0]],
  ice: [[0, 700], [45, 256], [60, 256], [150, 110], [200, 58], [860, 52], [PB_FLOOD_LASTS, 0]],
  damp: [[0, 256], [200, 256], [560, 150], [PB_FLOOD_LASTS, 0]],
  foam: [[0, 150], [40, 96], [110, 40], [230, 0], [PB_FLOOD_LASTS, 0]],
};
/** How far the water still carries its foam after the wave, in cells. */
const PB_FOAM_DRIFTS = Uint8Array.from({ length: PB_FLOOD_LASTS + 1 }, (_, t) => 26 * (1 - Math.exp(-t / 70)));
const PB_FROZEN_AT = 185;
/** Its plates do not freeze all at once, but up to so many ticks later. */
const PB_FREEZE_TAKES = 44;
/** Ticks since the wave at which ice, and a puddle, begin to lie as they are for long: there Ice, or Fire on ice, puts the water it touches. */
const PB_ICE_LIES = 230;
const PB_PUDDLES_LIE = 260;
/** Water a fire boils off at its middle, of the 256 a flood has and the 45 or less of a puddle, for each battle unit of its radius: Fire Blast (34) empties any puddle at once, a flame of 8 only the shallows, till more of them have come. */
const PB_HEAT = 2;
/** Ticks between two hisses, or two sounds of freezing. */
const PB_SOUND_GAP = 20;
/** In hail its plates freeze one after the other, in the sun they thaw so, in so many times the ticks they take on a floor of ice; all of it is looked at once in so many ticks. */
const PB_SKY = { slower: 6, bands: 30 };
/** Raindrops on it: tried at so many spots a tick on a floor of 100 by 100 battle units; each ring lasts so long, ticks, and runs so far. In the sun it steams off at a spot every so many ticks. */
const PB_DROPS = { many: 1.2, life: 16, reach: 6 };
const PB_SUN_STEAMS = 5;
/** Till then the water's edge foams. */
const PB_EDGE_FOAMS = 230;
/** It is painted anew in so many frames, a band of rows in each, so that no frame pays for all of it: while it runs off, and once only puddles are left. */
const PB_FLOOD_BANDS = { running: 3, still: 8 };
/** Ticks since the wave after which only puddles are left. */
const PB_FLOOD_RUNS = 300;
/** It is drawn this far past the arena, of the arena's size; from so many battle units out (to its sides, and before and behind it) the floor rises, by so much a unit, so that it ends in an uneven edge. */
const PB_FLOOD_BEYOND = 0.45;
const PB_FLOOD_SHORE = { sides: 130, ends: 14, sidesRise: 2.2, endsRise: 8 };
/** So near the edge of where Pokémon can stand, battle units, the floor rises a little too, by so much in all: more than a puddle is deep, so that they stay inside, and none ends in a straight line. */
const PB_FLOOD_RIM = { near: 26, rise: 60 };
/** Once the wave has fallen its water still runs on this far, battle units, in so many ticks. */
const PB_FLOOD_SPILLS = { reach: 90, ticks: 46 };
/** Of a wave that runs up the screen the floor is seen right up to its foot: there the water keeps this far ahead, between two paintings. */
const PB_FLOOD_AHEAD = 14;
/** Rings round a Pokémon in the water: from each step this long, and one now and then while it stands in the flood; how long they last, ticks, and how far they run, battle units. */
const PB_RINGS = { step: 13, standing: 26, life: 34, reach: 15 };

/** Colours as the picture's pixels hold them: little-endian RGBA. */
const pbPacked = ([r, g, b, a]) => ((Math.round(a * 255) << 24) | (b << 16) | (g << 8) | r) >>> 0;
/** The water's colours from its edge to its middle, as it comes and as a puddle; it goes from the one to the other between these ticks. */
// prettier-ignore
const PB_WATER_TONES = [
  [[104, 188, 250, 0.54], [66, 156, 244, 0.64], [38, 118, 226, 0.72]],
  [[104, 156, 206, 0.46], [68, 118, 176, 0.54], [46, 88, 148, 0.62]],
];
const PB_TONES_TURN = [90, 270];
const PB_TONE_STEP = 16; // ticks a shade
const PB_FLOOD_TONES = Array.from({ length: Math.ceil((PB_FLOOD_LASTS + 1) / PB_TONE_STEP) }, (_, step) => {
  const [from, to] = PB_TONES_TURN,
    k = Math.max(0, Math.min(1, (step * PB_TONE_STEP - from) / (to - from)));
  return PB_WATER_TONES[0].map((color, i) => pbPacked(color.map((v, n) => v + (PB_WATER_TONES[1][i][n] - v) * k)));
});
const PB_FLOOD_COLORS = {
  foam: pbPacked([246, 253, 255, 0.92]),
  thinFoam: pbPacked([196, 230, 252, 0.7]),
  bank: pbPacked([16, 34, 70, 0.42]), // the far side of a puddle, in the shadow of its edge
  brim: pbPacked([204, 230, 250, 0.7]), // the near side, where it catches the light
  glint: pbPacked([214, 234, 250, 0.6]),
  ice: [
    [242, 251, 255, 0.95],
    [150, 206, 244, 0.86],
    [176, 222, 250, 0.86],
    [206, 238, 254, 0.88],
  ].map(pbPacked), // the cracks, then the plates
  iceTop: pbPacked([252, 255, 255, 0.97]),
  iceSide: pbPacked([78, 140, 206, 0.92]), // its thickness, seen along the near edge
  damp: Array.from({ length: 24 }, (_, wet) => pbPacked([14, 16, 32, (0.3 * (wet + 1)) / 24])), // from hardly wet to soaked
};

/** A stable 0..1 hash of a cell. */
function pbCellHash(x, y, seed) {
  let n = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ Math.imul(seed + 1, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1103515245);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/** Values as their rank among all, 0..255: what is under 64 is the lowest quarter of them. */
function pbRanked(values) {
  const BINS = 4096;
  let low = Infinity,
    high = -Infinity;
  for (const v of values) ((low = Math.min(low, v)), (high = Math.max(high, v)));
  const bins = new Uint32Array(BINS),
    binOf = (v) => Math.min(BINS - 1, (((v - low) / (high - low)) * BINS) | 0);
  for (const v of values) bins[binOf(v)]++;
  for (let i = 1; i < BINS; i++) bins[i] += bins[i - 1];
  return Uint8Array.from(values, (v) => ((bins[binOf(v)] - 1) / values.length) * 256);
}

/** A rough surface on a tile that repeats: soft bumps and dents strewn over it, of several sizes [how many, half as wide, half as high, how strong]. */
function pbBumps(wide, high, sizes, seed) {
  const surface = new Float32Array(wide * high);
  for (const [many, rx, ry, strong] of sizes)
    for (let n = 0; n < many; n++) {
      const at = (k) => pbCellHash(n, rx, seed + k),
        cx = at(0) * wide,
        cy = at(1) * high,
        rise = (at(2) < 0.5 ? -1 : 1) * strong * (0.6 + at(3));
      for (let y = Math.ceil(cy - ry); y < cy + ry; y++)
        for (let x = Math.ceil(cx - rx); x < cx + rx; x++) {
          const out = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
          if (out < 1) surface[(y & (high - 1)) * wide + (x & (wide - 1))] += rise * (1 - out) ** 2;
        }
    }
  return surface;
}

/**
 * Bubbles strewn over a tile that repeats, one in each of across x down boxes, some up to `uneven` times smaller: thread is 0 in the
 * middle of a bubble and 1 where it meets the next one; (toX, toY) is the way from a cell to the middle of its bubble, in cells.
 */
function pbBubbles(wide, high, across, down, uneven, seed) {
  const points = Array.from({ length: across * down }, (_, i) =>
    [0, 1, 2].map((n) => pbCellHash(i % across, Math.floor(i / across), seed + n)),
  );
  const thread = new Float32Array(wide * high),
    toX = new Int8Array(wide * high),
    toY = new Int8Array(wide * high);
  for (let y = 0, i = 0; y < high; y++)
    for (let x = 0; x < wide; x++, i++) {
      const bx = (x / wide) * across,
        by = (y / high) * down,
        left = Math.floor(bx) - 1,
        top = Math.floor(by) - 1;
      let nearest = 99,
        second = 99;
      for (let row = top; row < top + 3; row++)
        for (let column = left; column < left + 3; column++) {
          const [px, py, small] = points[((row + down) % down) * across + ((column + across) % across)],
            dx = column + px - bx,
            dy = row + py - by;
          const far = (dx * dx + dy * dy) * (1 + uneven * small) ** 2;
          if (far < nearest)
            ((second = nearest),
              (nearest = far),
              (toX[i] = Math.round(((column + px) * wide) / across) - x),
              (toY[i] = Math.round(((row + py) * high) / down) - y));
          else if (far < second) second = far;
        }
      thread[i] = Math.sqrt(nearest / second);
    }
  return { thread, toX, toY };
}

/** The tiles laid over every floor, once made: { wide, high, at: 0..255 a cell }; their sizes are powers of two, so that & wraps them. */
const pbFloodTiles = {};
const PB_FLOOD_TILES = {
  /** How high the floor lies (0: the deepest spots). */
  // prettier-ignore
  hollows() {
    const wide = 512, high = 256;
    return { wide, high, at: pbRanked(pbBumps(wide, high, [[60, 90, 50, 0.4], [260, 34, 17, 0.95], [900, 13, 7, 0.36], [3000, 5, 3, 0.16]], 1)) };
  },
  /** 0 where the foam lasts longest: a net, closer in some spots than in others. */
  foam() {
    const wide = 256,
      high = 128,
      patches = pbBumps(
        wide,
        high,
        [
          [70, 36, 22, 0.3],
          [600, 7, 4, 0.22],
          [1500, 3, 2, 0.12],
        ],
        60,
      );
    return { wide, high, at: pbRanked(pbBubbles(wide, high, 19, 15, 1.6, 80).thread.map((thread, i) => patches[i] - thread)) };
  },
  /** 0: the brightest. */
  glints() {
    const wide = 128,
      high = 64;
    return { wide, high, at: pbRanked(pbBumps(wide, high, [[80, 6, 1, 1]], 100)) };
  },
  /** Plates of ice, by shade, 0 for the cracks between them; frozenAt: when each is ice, ticks since the wave; (toX, toY) as in pbBubbles. */
  plates() {
    const wide = 256,
      high = 128,
      { thread, toX, toY } = pbBubbles(wide, high, 17, 13, 0.5, 120);
    const ofPlate = (i, seed) => pbCellHash(((i % wide) + toX[i]) & (wide - 1), (Math.floor(i / wide) + toY[i]) & (high - 1), seed);
    const at = Uint8Array.from(thread, (v, i) => (v > 0.93 ? 0 : 1 + Math.floor(3 * ofPlate(i, 140))));
    return { wide, high, at, frozenAt: Uint8Array.from(thread, (_, i) => PB_FROZEN_AT + PB_FREEZE_TAKES * ofPlate(i, 141)), toX, toY };
  },
};
/** Makes the next of the tiles, which takes up to a tenth of a second. Whether all are there. */
function pbLayTiles() {
  const next = Object.keys(PB_FLOOD_TILES).find((name) => !pbFloodTiles[name]);
  if (next) pbFloodTiles[next] = PB_FLOOD_TILES[next]();
  return !next;
}
/** They are made while the page has nothing to do (Safari does not tell: one after the other there); what is not there at the first Surf is made then. */
const pbLayTilesAtRest = () => pbLayTiles() || pbAtRest(pbLayTilesAtRest),
  pbAtRest = (then) => (globalThis.requestIdleCallback || setTimeout)(then);
if (globalThis.window) pbAtRest(pbLayTilesAtRest);

/** The values between keys [tick, value], one a tick. */
const pbByTick = (keys) =>
  Int16Array.from({ length: PB_FLOOD_LASTS + 1 }, (_, t) => {
    const i = Math.max(
        1,
        keys.findIndex(([time]) => time >= t),
      ),
      [from, a] = keys[i - 1],
      [to, b] = keys[i];
    return a + ((b - a) * (t - from)) / (to - from);
  });
const PB_FLOOD_AT = Object.fromEntries(Object.entries(PB_FLOOD).map(([name, keys]) => [name, pbByTick(keys)]));
/** Which of those says how much water a cell has left: its `fate`. */
const PB_FATES = [PB_FLOOD_AT.share, PB_FLOOD_AT.ice];
const PB_FREEZES = 1;

/** The water on a stretch of floor, as a picture of square cells. */
class PbFlood {
  /**
   * @param {object} b the engine's battle
   * @param {{ x0: number, y0: number, w: number, h: number, cell?: number }} arena  the stretch the wave runs over (pbFieldRound); how large its cells are, battle units
   */
  constructor(b, arena) {
    const { x0, y0, w, h } = arena;
    Object.assign(this, {
      b,
      arena,
      cell: arena.cell || Math.max(2, Math.round(Math.hypot(w, h) / 400)),
      rings: [],
      drops: [],
      steps: new Map(),
      band: 0,
      wetAt: b.tick,
      clock: new PbDryClock(b, 'water'),
      sky: null, // what the weather is doing to it: { kind, at }
    });
    const { minX, minY, maxX, maxY } = b.bounds;
    this.floor = { x0: Math.max(x0, minX), y0: Math.max(y0, minY), x1: Math.min(x0 + w, maxX), y1: Math.min(y0 + h, maxY) }; // where puddles can lie
    this.x0 = x0 - w * PB_FLOOD_BEYOND;
    this.y0 = y0 - h * PB_FLOOD_BEYOND;
    this.wide = Math.ceil((w * (1 + 2 * PB_FLOOD_BEYOND)) / this.cell);
    this.high = Math.ceil((h * (1 + 2 * PB_FLOOD_BEYOND)) / this.cell);
    const cells = this.wide * this.high;
    this.since = new Int32Array(cells); // the tick the wave passed each cell; 0: dry
    this.dries = new Uint8Array(cells); // how fast its puddles dry, in sixteenths of soil's
    this.runs = new Uint8Array(cells); // how many times faster all of it goes
    this.fate = new Uint8Array(cells);
    this.boiled = new Int16Array(cells); // how much of its water Fire has taken
    this.age = new Int16Array(cells); // as last worked out (settle): in ticks, as on soil,
    this.depth = new Int16Array(cells); // and how much water stands there (0 or less: none)
    this.hollow = this.layFloor(pbFloodTiles.hollows);
    this.canvas = Object.assign(document.createElement('canvas'), { width: this.wide, height: this.high });
    this.context = this.canvas.getContext('2d');
    this.image = this.context.createImageData(this.wide, this.high);
    this.pixels = new Uint32Array(this.image.data.buffer);
  }

  /** How high each cell lies: the tile of hollows, laid at another place each time, and rising past the arena's sides. */
  layFloor({ wide: across, high: down, at }) {
    const { b, wide, high, cell, arena, floor, x0, y0 } = this,
      { sides, ends, sidesRise, endsRise } = PB_FLOOD_SHORE,
      hollow = new Int16Array(wide * high);
    const left = Math.floor(pbCellHash(b.tick, 0, 0) * across),
      top = Math.floor(pbCellHash(b.tick, 1, 0) * down);
    const past = (v, from, to) => Math.max(from - v, v - to);
    const shore = (v, from, size, starts, rise) => Math.max(0, past(v, from, from + size) - starts) * rise;
    const rim = (v, from, to) => Math.max(0, Math.min(1, 1 + past(v, from, to) / PB_FLOOD_RIM.near)) * PB_FLOOD_RIM.rise;
    for (let row = 0, i = 0; row < high; row++) {
      const line = ((row + top) & (down - 1)) * across,
        y = y0 + row * cell,
        before = shore(y, arena.y0, arena.h, ends, endsRise) + rim(y, floor.y0, floor.y1);
      for (let column = 0; column < wide; column++, i++) {
        const x = x0 + column * cell;
        hollow[i] =
          at[line + ((column + left) & (across - 1))] + before + shore(x, arena.x0, arena.w, sides, sidesRise) + rim(x, floor.x0, floor.x1);
      }
    }
    return hollow;
  }

  /** The wave has run from `from` to `s` along its way, which starts at (ox, oy) and goes (ux, uy): that stretch lies under water from now on. */
  flow({ ox, oy, ux, uy }, from, s) {
    const { b, cell, wide, high, x0, y0 } = this;
    this.wetAt = b.tick;
    this.onward = Math.sign(uy);
    for (let column = 0; column < wide; column++) {
      const x = x0 + column * cell,
        rowAt = (along) => (oy + (along - (x - ox) * ux) / uy - y0) / cell,
        ends = [rowAt(from), rowAt(s)];
      const last = Math.min(high - 1, Math.max(...ends));
      for (let row = Math.max(0, Math.ceil(Math.min(...ends))); row <= last; row++) {
        const y = y0 + row * cell,
          i = row * wide + column,
          floor = pbFloorAt(b, x, y);
        this.since[i] = floor ? b.tick : 0;
        this.boiled[i] = 0;
        if (!floor) continue;
        this.dries[i] = 16 * floor.dries;
        this.runs[i] = floor.runs;
        this.fate[i] = floor.freezes ? PB_FREEZES : 0;
        if (floor.boils && pbCellHash(column, row, 11) < 0.01) this.steam(x, y, column + row);
      }
    }
  }

  indexAt(x, y) {
    const column = Math.round((x - this.x0) / this.cell),
      row = Math.round((y - this.y0) / this.cell);
    return column < 0 || row < 0 || column >= this.wide || row >= this.high ? -1 : row * this.wide + column;
  }

  /** Whether this is the floor of that stretch. */
  isOf({ x0, y0, w, h }) {
    const { arena } = this;
    return arena.x0 === x0 && arena.y0 === y0 && arena.w === w && arena.h === h;
  }

  /** Whether the wave has left water at a spot, or wet ground. */
  covers(x, y) {
    const i = this.indexAt(x, y);
    this.settle(i);
    return this.since[i] > 0 && this.age[i] < PB_FLOOD_LASTS;
  }

  /** Works out the age and the depth of the cells from `from` to `to` now. */
  settle(from, to = from + 1) {
    const { since, dries, runs, fate, age, depth, hollow, boiled, clock } = this,
      now = this.b.tick,
      held = clock.read(),
      late = held[held.length - 1];
    for (let i = from; i < to; i++) {
      if (!since[i]) continue;
      let t = (now - since[i]) * runs[i];
      if (t >= PB_PUDDLES_LIE) {
        // (running off it heeds no weather, drying it does)
        if (clock.hasTurned) t -= (late - (held[since[i] + Math.floor(PB_PUDDLES_LIE / runs[i]) - clock.from] || 0)) * runs[i];
        t = Math.min(PB_FLOOD_LASTS, PB_PUDDLES_LIE + ((Math.max(0, t - PB_PUDDLES_LIE) * dries[i]) >> 4));
      }
      age[i] = t;
      depth[i] = t < PB_FLOOD_LASTS ? PB_FATES[fate[i]][t] - hollow[i] - boiled[i] : 0;
    }
  }

  /**
   * What Fire or Ice does to the water round a spot it touches (patch 57's pbReachGround calls it).
   * @param {number} radius how far it reaches, battle units
   * @param {'fire' | 'ice'} type
   * @param {number} [part] how much of a move this is: a stream comes as many small touches
   */
  touch(x, y, radius, type, part = 1) {
    const { b, cell, wide, since, fate, depth, hollow, boiled } = this,
      reach = Math.ceil((radius * 1.5) / cell);
    let steamed = 0,
      froze = false;
    const { wide: across, high: down, toX, toY } = pbFloodTiles.plates;
    for (let row = -reach; row <= reach; row++)
      for (let column = -reach; column <= reach; column++) {
        const i = this.indexAt(x + column * cell, y + row * cell);
        this.settle(i);
        if (i < 0 || !since[i] || depth[i] <= 0) continue;
        // how far out this is, of the radius: Ice goes by whole plates, Fire as the floor is uneven
        const plate = type === 'ice' ? (Math.floor(i / wide) & (down - 1)) * across + ((i % wide) & (across - 1)) : -1;
        const dx = column + (plate < 0 ? 0 : toX[plate]),
          dy = row + (plate < 0 ? 0 : toY[plate]);
        const out = (Math.hypot(dx, dy / 0.7) * cell) / radius - (plate < 0 ? 0.5 * (hollow[i] / 256) - 0.2 : 0);
        if (out > 1) continue;
        const isIce = fate[i] === PB_FREEZES;
        if (type === 'ice' ? !isIce : isIce) {
          this.turn(i, type === 'ice' ? 1.05 - out * 0.9 : 1); // (a sheet of ice is thinner towards its rim, and goes from there)
          froze ||= type === 'ice';
        }
        if (type === 'ice') continue;
        boiled[i] += PB_HEAT * radius * part * Math.max(0.2, 1 - out);
        if (steamed < 5 && pbCellHash(i, b.tick, 12) < 0.05) this.steam(x + column * cell, y + row * cell, i + steamed++);
      }
    const sound = froze ? 'freeze' : steamed && 'steam';
    if (!sound || b.tick - (this.soundedAt ?? -99) < PB_SOUND_GAP) return;
    this.soundedAt = b.tick;
    b.sfx(sound, 0.5, x);
  }

  /** The water of a cell freezes, or its ice thaws: it lies there as it is on the level part of its new way, no deeper than such a `share` of what that has. */
  turn(i, share) {
    const { b, since, runs, fate, depth, hollow, boiled } = this,
      [way, lies] = fate[i] === PB_FREEZES ? [0, PB_PUDDLES_LIE] : [PB_FREEZES, PB_ICE_LIES],
      most = PB_FATES[way][lies];
    boiled[i] = most - hollow[i] - Math.min(depth[i], Math.max(8, most * share));
    fate[i] = way;
    runs[i] = 1;
    since[i] = b.tick - lies;
    this.wetAt = Math.max(this.wetAt, since[i]);
  }

  /** Every tick: hail freezes the puddles plate by plate, the sun thaws ice (not on a floor of ice) and steams water off, rain falls on them. */
  weather() {
    const { b, wide, high, cell, x0, y0, since, fate, age, depth, floor, drops } = this,
      kind = pbWeatherOf(b),
      { bands, slower } = PB_SKY;
    while (drops.length && b.tick - drops[0].at > PB_DROPS.life) drops.shift();
    if (this.sky?.kind !== kind) this.sky = { kind, at: b.tick, isHeard: false };
    if (kind === 'rain' || (kind === 'sun' && b.tick % PB_SUN_STEAMS === 0)) {
      const [w, h] = [floor.x1 - floor.x0, floor.y1 - floor.y0],
        tries = Math.floor((PB_DROPS.many * w * h) / 1e4 + pbCellHash(b.tick, Math.round(x0), 20)); // (less than one a tick on a small puddle)
      for (let n = 0; n < tries; n++) {
        const [x, y] = [floor.x0 + w * pbCellHash(b.tick, n, 21), floor.y0 + h * pbCellHash(b.tick, n, 22)];
        if (!this.holds(x, y)) continue;
        if (kind === 'rain')
          this.holds(x - PB_DROPS.reach / 2, y) && this.holds(x + PB_DROPS.reach / 2, y) && drops.push({ x, y, at: b.tick });
        else {
          for (let k = 0; k < 4; k++) this.steam(x + 10 * pbCellHash(b.tick, k, 23), y, k, true);
          break;
        }
      }
    }
    if (kind !== 'hail' && kind !== 'sun') return;
    const { plates } = pbFloodTiles,
      band = b.tick % bands,
      from = Math.floor((high * band) / bands) * wide,
      to = Math.floor((high * (band + 1)) / bands) * wide;
    this.settle(from, to);
    for (let i = from; i < to; i++) {
      if (!since[i] || depth[i] <= 0 || (fate[i] === PB_FREEZES) === (kind === 'hail') || age[i] < PB_ICE_LIES) continue;
      const [column, row] = [i % wide, Math.floor(i / wide)],
        plate = (row & (plates.high - 1)) * plates.wide + (column & (plates.wide - 1)),
        [x, y] = [x0 + column * cell, y0 + row * cell];
      if (b.tick - this.sky.at < (plates.frozenAt[plate] - PB_FROZEN_AT) * slower) continue;
      if (kind === 'sun' && pbFloorAt(b, x, y)?.freezes) continue;
      this.turn(i, 1);
      if (this.sky.isHeard) continue;
      this.sky.isHeard = true;
      b.sfx(kind === 'hail' ? 'freeze' : 'steam', 0.4, x);
    }
  }

  /** A puff of steam, or in the sun one of the thin wisps that rise off warm water. */
  steam(x, y, seed, isThin = false) {
    const at = (n) => pbCellHash(seed, this.b.tick, n);
    this.b.fx.add({
      x,
      y,
      vx: (at(1) - 0.5) * (isThin ? 0.2 : 0.6),
      vy: -0.4 - 0.6 * at(2),
      drag: 0.02,
      life: 30 + 20 * at(3),
      size: isThin ? 2 : 4,
      size1: isThin ? 6 : 12,
      stops: PB_WATER_STOPS.steam,
      shape: 'fog',
      add: false,
    });
  }

  /** Whether open water lies at a spot, not ice. */
  holds(x, y) {
    const i = this.indexAt(x, y);
    this.settle(i);
    return this.since[i] > 0 && this.depth[i] > 0 && (this.fate[i] !== PB_FREEZES || this.age[i] < PB_FROZEN_AT);
  }

  /** Every tick: the Pokémon in the water stir it. Returns whether all of it is gone. */
  tick() {
    const { b, steps, rings, clock, wetAt } = this;
    this.weather();
    for (const f of b.fighters) {
      if (!f || f.hidden || f.fainted || f.z > 4) continue;
      const last = steps.get(f),
        i = this.indexAt(f.x, f.y),
        hasStepped = !last || Math.hypot(f.x - last.x, f.y - last.y) >= PB_RINGS.step;
      this.settle(i);
      const isDue = hasStepped || (b.tick - last.at >= PB_RINGS.standing && this.age[i] < PB_EDGE_FOAMS);
      if (!isDue || i < 0) continue;
      steps.set(f, { x: f.x, y: f.y, at: b.tick });
      if (this.depth[i] <= 0 || this.fate[i] === PB_FREEZES) continue;
      rings.push({ x: f.x, y: f.y, from: f.radius * 0.7, born: b.tick });
      for (let n = 0; hasStepped && n < 4; n++) {
        const at = (k) => pbCellHash(n, b.tick, k),
          angle = at(1) * Math.PI * 2;
        b.fx.add({
          x: f.x + Math.cos(angle) * f.radius * 0.6,
          y: f.y + Math.sin(angle) * f.radius * 0.35,
          z: 1,
          vx: Math.cos(angle) * 0.7,
          vy: Math.sin(angle) * 0.4,
          vz: 1 + at(2),
          grav: 0.14,
          life: 18 + 8 * at(3),
          size: 1.4,
          stops: PB_WATER_STOPS.drop,
          shape: 'px',
          add: false,
        });
      }
    }
    while (rings.length && b.tick - rings[0].born > PB_RINGS.life) rings.shift();
    return b.tick - wetAt - clock.since(wetAt + PB_PUDDLES_LIE) > PB_FLOOD_LASTS / PB_FLOORS.stone.dries;
  }

  /** Paints one of so many bands of rows. */
  paint(bands) {
    const { wide, high, b } = this,
      now = b.tick;
    this.band = (this.band + 1) % bands;
    const top = Math.floor((high * this.band) / bands),
      bottom = Math.floor((high * (this.band + 1)) / bands);
    this.settle(top * wide, bottom * wide);
    this.paintCells(top, bottom, now >> 4);
    for (const ring of this.rings) this.paintRing(ring, (now - ring.born) / PB_RINGS.life, top, bottom);
    this.context.putImageData(this.image, 0, 0, 0, top, wide, bottom - top);
  }

  paintCells(top, bottom, shimmer) {
    const { b, wide, onward, since, fate, age, depth, hollow, boiled, pixels } = this,
      { foam, glints, plates } = pbFloodTiles,
      C = PB_FLOOD_COLORS,
      isOnFloor = !!b.pbIs3DView;
    const { damp, foam: foamy } = PB_FLOOD_AT;
    for (let y = top, i = top * wide; y < bottom; y++)
      for (let x = 0; x < wide; x++, i++) {
        if (!since[i]) continue;
        const t = age[i];
        if (isOnFloor && t < hollow[i] >> 3) continue; // (its wave is not as wide as the water: that runs ahead in the hollows, not in one straight line)
        if (depth[i] <= 0) {
          const wet = fate[i] === PB_FREEZES ? 0 : damp[t] - hollow[i] - boiled[i];
          pixels[i] = wet > 0 ? C.damp[Math.min(C.damp.length - 1, wet >> 2)] : 0;
          if (t === PB_FLOOD_LASTS) since[i] = 0;
          continue;
        }
        const isBank = depth[i - wide] <= 0,
          isEdge = isBank || depth[i + wide] <= 0 || depth[i - 1] <= 0 || depth[i + 1] <= 0;
        const froth =
          foam.at[((y - onward * PB_FOAM_DRIFTS[t]) & (foam.high - 1)) * foam.wide + (x & (foam.wide - 1))] -
          (isEdge && t < PB_EDGE_FOAMS ? 90 : 0);
        const plate = (y & (plates.high - 1)) * plates.wide + (x & (plates.wide - 1));
        if (fate[i] === PB_FREEZES && t > plates.frozenAt[plate])
          pixels[i] = depth[i + wide] <= 0 ? C.iceSide : isEdge ? C.iceTop : C.ice[plates.at[plate]];
        else if (froth < foamy[t] - 10 - (t >> 2)) pixels[i] = C.foam;
        else if (froth < foamy[t]) pixels[i] = C.thinFoam;
        else if (isEdge) pixels[i] = isBank ? C.bank : C.brim;
        else if (glints.at[(y & (glints.high - 1)) * glints.wide + ((x + shimmer) & (glints.wide - 1))] < 5) pixels[i] = C.glint;
        else {
          const share = Math.min(256, depth[i] + hollow[i]);
          pixels[i] = PB_FLOOD_TONES[(t / PB_TONE_STEP) | 0][depth[i] < share * 0.16 ? 0 : depth[i] < share * 0.6 ? 1 : 2];
        }
      }
  }

  paintRing({ x, y, from }, k, top, bottom) {
    const radius = from + PB_RINGS.reach * k;
    for (let a = 0; a < Math.PI * 2; a += this.cell / radius) {
      const i = this.indexAt(x + Math.cos(a) * radius, y + Math.sin(a) * radius * 0.5),
        row = i / this.wide;
      if (row >= top && row < bottom && this.depth[i] > 0 && pbCellHash(Math.round(a * 9), 0, 13) > k * 0.8)
        this.pixels[i] = PB_FLOOD_COLORS.brim;
    }
  }

  draw(ctx) {
    const { b, cell, wide, high } = this,
      { running, still } = PB_FLOOD_BANDS;
    this.paint(b.tick - this.wetAt < PB_FLOOD_RUNS || this.rings.length ? running : still);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.canvas, this.x0, this.y0, wide * cell, high * cell);
    this.drawDrops(ctx);
    ctx.restore();
  }

  drawDrops(ctx) {
    const { b, drops } = this,
      { reach, life } = PB_DROPS,
      size = 2 * reach + 3;
    if (drops.length) pbDropRings ||= pbDrawDropRings(size, life);
    for (const { x, y, at } of drops)
      ctx.drawImage(pbDropRings, (b.tick - at) * size, 0, size, size, Math.round(x) - reach - 1, Math.round(y) - reach - 1, size, size);
  }
}

/** What a raindrop does on water, one picture for each tick: it splashes up, then a small ring runs out. */
let pbDropRings = null;
function pbDrawDropRings(size, life) {
  const sheet = Object.assign(document.createElement('canvas'), { width: size * (life + 1), height: size }),
    pen = sheet.getContext('2d'),
    middle = size >> 1;
  for (let t = 0; t <= life; t++) {
    const k = t / life,
      radius = 1 + PB_DROPS.reach * k,
      spots = new Set();
    for (let angle = 0; angle < Math.PI * 2; angle += 0.5 / radius)
      spots.add(`${Math.round(Math.cos(angle) * radius)} ${Math.round(Math.sin(angle) * radius * 0.5)}`);
    pen.fillStyle = `rgba(232, 246, 255, ${0.9 * (1 - k)})`;
    for (const spot of spots) {
      const [x, y] = spot.split(' ').map(Number);
      pen.fillRect(t * size + middle + x, middle + y, 1, 1);
    }
    if (t < 4) pen.fillRect(t * size + middle, middle - 3 + (t >> 1), 1, 3);
  }
  return sheet;
}

/** Whether any of a flood on that stretch would be in the picture: on the island one wave runs here, another far away. */
function pbIsFloodInView(ctx, { x0, y0, w, h }) {
  const { a, d, e, f } = ctx.getTransform(),
    beyond = PB_FLOOD_BEYOND;
  const isAcross = (from, size, scale, shift, seen) =>
    (from - size * beyond) * scale + shift < seen && (from + size * (1 + beyond)) * scale + shift > 0;
  return isAcross(x0, w, a, e, ctx.canvas.width) && isAcross(y0, h, d, f, ctx.canvas.height);
}

/**
 * Lets the water of a wave run over the floor behind it: it comes with the wave, runs on a little when that falls, and stays when it is gone.
 * The next wave there runs over the same floor and its puddles; the last to come draws it.
 * shortcut: on the island what other moves do reaches the water of the last wave only, a list of floods if that is ever missed.
 * @param {object} b the engine's battle
 * @param {object} user whose wave it is
 * @param {object} wave the wave's visual (dead at once when the move is cut short)
 * @param {{ s: number, h: number }} S how far the wave has run, and how high it is
 * @param {{ ox: number, oy: number, ux: number, uy: number }} way where that is measured from, and which way
 */
function pbFloodBehind(b, user, wave, S, way) {
  const arena = pbFieldRound(b, user),
    { W } = b,
    begun = S.s,
    ahead = way.uy < 0 ? PB_FLOOD_AHEAD : 0;
  let flood = null,
    reached = begun - PB_FLOOD_SPILLS.reach,
    fell = null;
  const flow = () => {
    if (!fell && (wave.dead || (S.h < 1 && S.s > begun))) fell = { at: b.tick, s: reached };
    const k = fell && Math.min(1, (b.tick - fell.at) / PB_FLOOD_SPILLS.ticks),
      s = fell ? fell.s + (S.ice ? 0 : PB_FLOOD_SPILLS.reach) * k * (2 - k) : S.s + ahead; // (a wave of ice does not run on)
    if (s > reached) flood.flow(way, reached, s);
    reached = Math.max(reached, s);
    return k === 1;
  };
  b.visual({
    layer: 'ground',
    owner: 'arena',
    draw(ctx) {
      if (b.pbIs3DView === true || flood?.drawnBy !== wave) return; // (the 2.5D view lays it on its floor)
      if (b.pbIs3DView || pbIsFloodInView(ctx, arena)) flood.draw(ctx);
    },
    update() {
      if (b.W !== W) {
        if (b.pbFlood === flood) b.pbFlood = null;
        return true; // (an arena that has turned has lost its water)
      }
      if (!flood) {
        if (wave.dead) return true;
        while (!pbLayTiles());
        flood = b.pbFlood = b.pbFlood?.isOf(arena) ? b.pbFlood : new PbFlood(b, arena);
        flood.drawnBy = wave;
      }
      const hasRunOut = flow();
      return flood.drawnBy === wave ? flood.tick() : hasRunOut;
    },
  });
}
