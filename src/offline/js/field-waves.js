// The surface of a battle field's water (or lava) in motion. Two things move it, as on a real lake:
// - waves that answer what happens on it: a wave simulation over the liquid cells (the wave equation on a grid). Whatever presses the
//   surface (a rock falling in, a swimmer, a drop) sends rings out, which cross each other and come back off the shores;
// - the wind's waves: rows of wavelets drifting across it, over a slow swell.
// Drawn as light and shade on the slopes of both, plus foam washing up and down the shores. No engine and no imports: WaveSurface and
// SurfaceShades are plain arithmetic (tested in tests/field), SurfaceView draws them. field-liquid.js keeps one of each per battle;
// field-waves-away.js has both on a thread of their own.

/** The simulation's cell, floor px. */
const SIM_CELL_PX = 2;
/** How strongly a cell pulls on its neighbours along x and y each tick. The floor is seen at a slant, so a ring is an ellipse half as
 *  high as it is wide: the pull along y is (1/2)² of the pull along x. Their sum must stay under 1 (stability). */
const PULL_X = 0.34;
const PULL_Y = 0.085;
/** Where something fell in, the water bobs up and down this often, ticks, dying away over so many ticks: that is what sends out ring
 *  after ring. The bobbing spot's radius beside the thing's, and its least, px. */
const BOB_PERIOD = 13;
const BOB_FADE = 15;
const BOB_LIFE = 44;
const BOB_SPOT = 0.35;
const MIN_BOB_SPOT = 4;
/** A surface with every slower and lower movement than this is still. */
const STILL = 0.004;
const FLAT = 1e-5;
/** Waves run so far beyond the picture's edges, px, so that they come in from there too; farther out the surface is still. The edges are
 *  taken in steps of so many px, not to begin anew with each movement of the camera. */
const BEYOND_PX = 64;
const WATCH_STEP_PX = 32;
/** The whole number of steps below a length, and above it, px. */
const stepBelow = px => Math.floor(px / WATCH_STEP_PX) * WATCH_STEP_PX;
const stepAbove = px => Math.ceil(px / WATCH_STEP_PX) * WATCH_STEP_PX;
/** How the waves made by what happens on the surface catch the light, beside the wind's: their crests all round a ring (thin lines),
 *  their sides turned to the light, and the brightest they get. */
const CREST_LIGHT = 2.2;
const SIDE_LIGHT = 0.35;
const MOST_LIGHT = 1.7;

export class WaveSurface {
  /**
   * @param {number} width the floor's width, px
   * @param {number} height px
   * @param {{ damping?: number, pull?: number, cell?: number }} [liquid] damping: the share of its speed a wave keeps a tick; pull: how fast
   *   waves run beside water's (lava: slower); cell: the simulation's, floor px (a big floor takes a bigger one)
   */
  constructor(width, height, { damping = 0.982, pull = 1, cell = SIM_CELL_PX } = {}) {
    this.cell = cell;
    this.columns = Math.ceil(width / cell) + 2;          // (a border of closed cells all round: no bounds to check)
    this.rows = Math.ceil(height / cell) + 2;
    this.damping = damping;
    this.pull = pull;
    const size = this.columns * this.rows;
    this.level = new Float32Array(size);
    this.speed = new Float32Array(size);
    this.open = new Uint8Array(size);                    // 1 where there is liquid
    this.moving = false;
    this.bobs = [];                                      // { x, y, radius, depth, age }: see drop
    this.above = new Float32Array(this.columns);
    this.seen = { c0: 1, r0: 1, c1: this.columns - 2, r1: this.rows - 2 };   // the cells where waves run, the last ones too: see watch
    this.first = new Int32Array(this.rows).fill(this.columns);               // the first and the last column of each row that is not still
    this.last = new Int32Array(this.rows).fill(-1);
  }

  indexOf(x, y) {
    const column = Math.min(this.columns - 2, Math.max(1, Math.floor(x / this.cell) + 1));
    const row = Math.min(this.rows - 2, Math.max(1, Math.floor(y / this.cell) + 1));
    return row * this.columns + column;
  }

  /**
   * Where the liquid is, again, in a box (the floor changed there).
   * @param {{ x0: number, y0: number, x1: number, y1: number }} box floor px
   * @param {(x: number, y: number) => boolean} isLiquidAt
   */
  setBasin(box, isLiquidAt) {
    const { columns, rows, cell } = this;
    const c0 = Math.max(1, Math.floor(box.x0 / cell) + 1), c1 = Math.min(columns - 2, Math.ceil(box.x1 / cell) + 1);
    const r0 = Math.max(1, Math.floor(box.y0 / cell) + 1), r1 = Math.min(rows - 2, Math.ceil(box.y1 / cell) + 1);
    for (let row = r0; row <= r1; row++)
      for (let column = c0; column <= c1; column++) {
        const i = row * columns + column, liquid = isLiquidAt((column - 0.5) * cell, (row - 0.5) * cell);
        this.open[i] = liquid ? 1 : 0;
        if (!liquid) this.level[i] = this.speed[i] = 0;
      }
    this.basin = null;
  }

  /** The liquid as the loops over it take it, which saves most of their time: runs of its cells along the rows, [from, to) after [from, to),
   *  where the runs of each row begin in that list, and which cells have liquid on all four sides (nearly all: no neighbour needs asking). */
  survey() {
    const { open, columns, rows } = this, runs = [], rowAt = new Int32Array(rows + 1), inner = new Uint8Array(open.length);
    for (let row = 0; row < rows; row++) {
      rowAt[row] = runs.length;
      for (let i = row * columns, end = i + columns; i < end; i++) {
        if (!open[i]) continue;
        if (!open[i - 1]) runs.push(i);
        if (!open[i + 1]) runs.push(i + 1);
        inner[i] = open[i - 1] & open[i + 1] & open[i - columns] & open[i + columns];
      }
    }
    rowAt[rows] = runs.length;
    return { runs: Int32Array.from(runs), rowAt, inner };
  }

  /**
   * Which part of the floor the picture shows: waves run there and a little beyond, elsewhere the surface is still. Every cell of it is work in every
   * tick, and on a phone the camera shows half of a big floor or less.
   * @param {{ x0: number, y0: number, x1: number, y1: number }} box floor px (see shownOn)
   */
  watch({ x0, y0, x1, y1 }) {
    const { columns, rows, cell, seen: old, level, speed, ripple, first: starts, last: ends } = this;
    const cellAt = (px, cells) => Math.min(cells - 2, Math.max(1, Math.floor(px / cell) + 1));
    const now = {
      c0: cellAt(stepBelow(x0 - BEYOND_PX), columns), c1: cellAt(stepAbove(x1 + BEYOND_PX), columns),
      r0: cellAt(stepBelow(y0 - BEYOND_PX), rows), r1: cellAt(stepAbove(y1 + BEYOND_PX), rows),
    };
    if (now.c0 === old.c0 && now.c1 === old.c1 && now.r0 === old.r0 && now.r1 === old.r1) return;
    this.seen = now;
    // what goes out of it comes to rest
    for (let row = old.r0; row <= old.r1; row++) {
      const first = row * columns + old.c0, last = row * columns + old.c1, isOut = row < now.r0 || row > now.r1;
      const from = isOut ? last + 1 : Math.max(first, row * columns + now.c0), to = isOut ? last : Math.min(last, row * columns + now.c1);
      for (const numbers of [level, speed, ripple]) numbers?.fill(0, first, Math.min(from, last + 1)).fill(0, to + 1, last + 1);
      starts[row] = isOut ? columns : Math.max(starts[row], now.c0);
      ends[row] = isOut ? -1 : Math.min(ends[row], now.c1);
    }
  }

  /**
   * Something presses the surface down: a ring of waves runs out from there.
   * @param {number} x
   * @param {number} y
   * @param {number} radius px along x (half along y)
   * @param {number} depth how far down its middle goes, px (negative: the surface heaves up)
   */
  press(x, y, radius, depth) {
    const reach = Math.max(1, radius / this.cell), reachY = Math.max(1, reach / 2), centre = this.indexOf(x, y);
    const column = centre % this.columns, row = (centre - column) / this.columns, { seen: { c0, c1, r0, r1 }, first, last } = this;
    for (let dr = -Math.ceil(reachY); dr <= reachY; dr++)
      for (let dc = -Math.ceil(reach); dc <= reach; dc++) {
        const distance = Math.hypot(dc / reach, dr / reachY), c = column + dc, r = row + dr;
        if (distance > 1 || c < c0 || r < r0 || c > c1 || r > r1) continue;
        const i = r * this.columns + c;
        if (!this.open[i]) continue;
        this.level[i] -= (depth * (1 + Math.cos(Math.PI * distance))) / 2;
        first[r] = Math.min(first[r], c);
        last[r] = Math.max(last[r], c);
      }
    this.moving = true;
  }

  /**
   * Something falls in: the surface goes down there, comes back up past flat and bobs till it is still, sending out ring after ring.
   * @param {number} x
   * @param {number} y
   * @param {number} radius the thing's, px
   * @param {number} depth how far the first dip goes, px
   */
  drop(x, y, radius, depth) {
    this.bobs.push({ x, y, radius: Math.max(MIN_BOB_SPOT, radius * BOB_SPOT), depth, age: 0 });
    this.moving = true;
  }

  /** The columns of a row that may move next: those that do, and the ones beside them, in the rows above and below too (the one above: as it was). */
  reachOf(row, aboveFirst = this.first[row - 1], aboveLast = this.last[row - 1]) {
    const { first, last, seen } = this;
    return [Math.max(seen.c0, Math.min(aboveFirst, first[row] - 1, first[row + 1])), Math.min(seen.c1, Math.max(aboveLast, last[row] + 1, last[row + 1]))];
  }

  /** One tick of the waves. Closed cells (the shore) send them back. Worked out only where the surface is not still: about a third of it in a battle. */
  step() {
    if (!this.moving) return;
    for (const bob of this.bobs) {
      this.press(bob.x, bob.y, bob.radius, bob.depth * 0.5 * Math.sin((bob.age / BOB_PERIOD) * Math.PI * 2 + 0.6) * Math.exp(-bob.age / BOB_FADE));
      bob.age++;
    }
    this.bobs = this.bobs.filter(bob => bob.age < BOB_LIFE);
    const { level, speed, open, above, columns, damping, seen, first, last } = this, pullX = PULL_X * this.pull, pullY = PULL_Y * this.pull;
    const { runs, rowAt, inner } = (this.basin ??= this.survey());
    let most = 0, aboveFirst = columns, aboveLast = -1, from0 = columns, to0 = -1;
    above.fill(0);   // (the row above as it was before this tick)
    for (let row = seen.r0; row <= seen.r1; row++) {
      const start = row * columns, [c0, c1] = this.reachOf(row, aboveFirst, aboveLast);
      [aboveFirst, aboveLast] = [first[row], last[row]];
      let newFirst = columns, newLast = -1;
      for (let n = rowAt[row]; n < rowAt[row + 1]; n += 2) {
        const from = Math.max(runs[n], start + c0), to = Math.min(runs[n + 1], start + c1 + 1);
        for (let i = from, left = level[from - 1]; i < to; i++) {
          const h = level[i], up = above[i - start], right = level[i + 1], down = level[i + columns];
          const pull = inner[i] ? pullX * (left - h + (right - h)) + pullY * (up - h + (down - h))
            : pullX * (open[i - 1] * (left - h) + open[i + 1] * (right - h)) + pullY * (open[i - columns] * (up - h) + open[i + columns] * (down - h));
          const pace = (speed[i] + pull) * damping, next = (h + pace) * 0.996;   // (settles back to flat: a press takes water out, and it would stay low)
          above[i - start] = left = h;
          const size = Math.abs(next) + Math.abs(pace);
          if (size < FLAT) { level[i] = speed[i] = 0; continue; }   // (numbers fading towards nothing are slow to compute with)
          speed[i] = pace;
          level[i] = next;
          newLast = i - start;
          if (newLast < newFirst) newFirst = newLast;
          if (size > most) most = size;
        }
      }
      [first[row], last[row]] = [newFirst, newLast];
      above.fill(0, from0, Math.min(c0, to0 + 1)).fill(0, Math.max(from0, c1 + 1), to0 + 1);   // (what this row has not written over is of the row before)
      [from0, to0] = [c0, c1];
    }
    if (most < STILL && !this.bobs.length) { level.fill(0); speed.fill(0); first.fill(columns); last.fill(-1); this.moving = false; }
  }

  /** How high the surface stands at a point, px. */
  levelAt(x, y) {
    return this.level[this.indexOf(x, y)];
  }

  /** The light on the waves, for each of their cells (above 0: bright). */
  light() {
    const { level, open, columns, moving, seen } = this;
    this.ripple ??= new Float32Array(level.length);
    const { ripple } = this;
    if (!moving) { if (this.rippled) ripple.fill(0); this.rippled = false; return ripple; }
    this.rippled = true;
    const { runs, rowAt, inner } = (this.basin ??= this.survey());
    for (let row = seen.r0; row <= seen.r1; row++) {
      const start = row * columns, [c0, c1] = this.reachOf(row);
      ripple.fill(0, start + seen.c0, start + seen.c1 + 1);
      for (let n = rowAt[row]; n < rowAt[row + 1]; n += 2)
        for (let i = Math.max(runs[n], start + c0), to = Math.min(runs[n + 1], start + c1 + 1); i < to; i++) {
          const h = level[i], isInner = inner[i];
          const left = isInner || open[i - 1] ? level[i - 1] : h, right = isInner || open[i + 1] ? level[i + 1] : h;
          const up = isInner || open[i - columns] ? level[i - columns] : h, down = isInner || open[i + columns] ? level[i + columns] : h;
          // (rows are twice as far apart as columns, so a ring is steeper along y: that side counts for less)
          const light = (2 * h - left - right + (2 * h - up - down) * 0.4) * CREST_LIGHT + (down - up + (right - left) * 0.6) * SIDE_LIGHT;
          ripple[i] = light / (1 + Math.abs(light) / MOST_LIGHT);
        }
    }
    return ripple;
  }
}

/** The part of a floor in the picture that `context` draws, px of the floor. (A 2.5D or 3D view draws the whole floor on a canvas of its own.) */
export function shownOn(context, width, height) {
  const { canvas } = context, toFloor = context.getTransform().inverse();
  const corners = [[0, 0], [canvas.width, 0], [0, canvas.height], [canvas.width, canvas.height]].map(([x, y]) => toFloor.transformPoint({ x, y }));
  const xs = corners.map(({ x }) => Math.max(0, Math.min(width, x))), ys = corners.map(({ y }) => Math.max(0, Math.min(height, y)));
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

/** The wind's waves come from tiles of smooth noise that repeat without a seam, this many cells a side (shade() reads them by bits). */
const TILE = 256;
/** A sine over 256 steps. */
const SINES = Float32Array.from({ length: 256 }, (_, i) => Math.sin((i / 256) * Math.PI * 2));
/** On floors with more pixels than this the surface is drawn in 2 px cells. */
const FINE_PIXELS = 200000;
/** The surface is drawn again every 2 frames, or every 3 or 4 on a device that takes longer over it than these, ms: a part of it in each of them,
 *  as all of it at once held up every second, third or fourth picture. */
export const REDRAW_EVERY_FRAMES = 2;
const SLOW_MS = [5, 9];
/** Foam is looked for this far from a shore, px. */
const SHORE_REACH_PX = 14;

/** How each liquid looks: shades from dark to light as [r, g, b, alpha]; limits: the slopes where one shade passes to the next;
 *  wind: how steep the wind's waves are; drift: how fast they go, cells a frame; foam: the two tones of a shore's foam (null: none). */
export const LOOKS = {
  water: {
    shades: [[10, 48, 118, 0.34], [18, 72, 146, 0.2], [0, 0, 0, 0], [150, 214, 242, 0.24], [196, 236, 252, 0.5], [246, 253, 255, 0.88]],
    limits: [-0.95, -0.5, 0.48, 0.86, 1.22],
    wind: 1, drift: 0.16, foam: [[250, 254, 255, 0.92], [206, 240, 250, 0.42]], caustics: [222, 250, 250, 0.34],
  },
  // the sea in a hole of a deck: in its shade, no shore for the waves to wash up
  hole: {
    shades: [[8, 38, 96, 0.4], [14, 58, 124, 0.24], [0, 0, 0, 0], [120, 196, 232, 0.2], [170, 224, 248, 0.38], [232, 248, 255, 0.7]],
    limits: [-0.95, -0.5, 0.48, 0.86, 1.22],
    wind: 0.8, drift: 0.12, foam: null, caustics: null,
  },
  lava: {
    shades: [[96, 22, 10, 0.5], [150, 40, 12, 0.3], [0, 0, 0, 0], [255, 196, 84, 0.3], [255, 226, 130, 0.5], [255, 248, 208, 0.85]],
    limits: [-0.9, -0.5, 0.55, 0.95, 1.35],
    wind: 0.95, drift: 0.035, foam: null, caustics: null,
  },
};

/** Little-endian RGBA, as an ImageData's bytes read as 32-bit numbers. */
const packed = ([r, g, b, a]) => ((Math.round(a * 255) << 24) | (b << 16) | (g << 8) | r) >>> 0;

/** A tile of smooth noise around 0, features about `across` x `down` cells, that repeats without a seam. */
function noiseTile(across, down, seed) {
  const gridX = Math.round(TILE / across), gridY = Math.round(TILE / down), knots = new Float32Array(gridX * gridY), tile = new Float32Array(TILE * TILE);
  let state = seed;
  for (let i = 0; i < knots.length; i++) { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; knots[i] = (state / 4294967296) * 2 - 1; }
  const ease = t => t * t * t * (t * (t * 6 - 15) + 10);
  for (let y = 0; y < TILE; y++)
    for (let x = 0; x < TILE; x++) {
      const gx = (x / TILE) * gridX, gy = (y / TILE) * gridY, x0 = Math.floor(gx), y0 = Math.floor(gy), fx = ease(gx - x0), fy = ease(gy - y0);
      const knot = (c, r) => knots[(r % gridY) * gridX + (c % gridX)];
      const top = knot(x0, y0) + (knot(x0 + 1, y0) - knot(x0, y0)) * fx, bottom = knot(x0, y0 + 1) + (knot(x0 + 1, y0 + 1) - knot(x0, y0 + 1)) * fx;
      tile[y * TILE + x] = top + (bottom - top) * fy;
    }
  return tile;
}

/** The slopes of a tile towards the light (up and to the left): above 0 is lit. */
function litSlopes(tile, strength) {
  const slopes = new Float32Array(tile.length);
  for (let y = 0; y < TILE; y++)
    for (let x = 0; x < TILE; x++) {
      const down = tile[((y + 1) & (TILE - 1)) * TILE + x], right = tile[y * TILE + ((x + 1) & (TILE - 1))], here = tile[y * TILE + x];
      slopes[y * TILE + x] = ((down - here) * 1 + (right - here) * 0.6) * strength;
    }
  return slopes;
}

/** What the surface looks like, cell by cell, as numbers: `pixels` ([r, g, b, alpha] in one each), which its maker gives it. */
export class SurfaceShades {
  /**
   * @param {WaveSurface} waves
   * @param {number} width the floor's width, px
   * @param {number} height px
   * @param {'water'|'hole'|'lava'} look
   */
  constructor(waves, width, height, look) {
    this.waves = waves;
    this.look = LOOKS[look];
    this.cell = width * height > FINE_PIXELS ? 2 : 1;     // floor px a drawn cell
    this.columns = Math.ceil(width / this.cell);
    this.rows = Math.ceil(height / this.cell);
    this.pixels = null;
    this.shore = new Float32Array(this.columns * this.rows);   // px to the nearest shore, 0 on land, up to SHORE_REACH_PX
    const fine = this.cell === 1 ? 1.3 : 1;
    this.chop = litSlopes(noiseTile(17 * fine, 6.5 * fine, 11), 2.1 * fine * this.look.wind);
    this.cross = litSlopes(noiseTile(26 * fine, 9 * fine, 29), 2.5 * fine * this.look.wind);
    this.swell = noiseTile(64, 32, 47);
    this.web = [noiseTile(12 * fine, 8 * fine, 61), noiseTile(15 * fine, 7 * fine, 83)];
    this.shades = this.look.shades.map(packed);
    this.foam = this.look.foam?.map(packed);
    this.caustics = this.look.caustics && packed(this.look.caustics);
  }

  /** The distance of the drawn cells to the shore (two-pass chamfer), after the liquid changed in a box: farther from it than foam is looked for, nothing did. */
  measureShore(isLiquidAt, box) {
    const { shore, columns, rows, cell } = this, diagonal = cell * 1.41, reach = SHORE_REACH_PX + cell;
    const c0 = Math.max(0, Math.floor((box.x0 - reach) / cell)), c1 = Math.min(columns, Math.ceil((box.x1 + reach) / cell)), r0 = Math.max(0, Math.floor((box.y0 - reach) / cell)), r1 = Math.min(rows, Math.ceil((box.y1 + reach) / cell));
    for (let row = r0; row < r1; row++) for (let column = c0, i = row * columns + c0; column < c1; column++, i++) shore[i] = isLiquidAt((column + 0.5) * cell, (row + 0.5) * cell) ? SHORE_REACH_PX : 0;
    const relax = (i, j, step) => { if (shore[j] + step < shore[i]) shore[i] = shore[j] + step; }, first = Math.max(1, c0), last = Math.min(columns - 2, c1 - 1);
    for (let row = Math.max(1, r0); row < r1; row++)
      for (let i = row * columns + first, end = row * columns + last; i <= end; i++) { relax(i, i - 1, cell); relax(i, i - columns, cell); relax(i, i - columns - 1, diagonal); relax(i, i - columns + 1, diagonal); }
    for (let row = Math.min(rows - 2, r1 - 1); row >= r0; row--)
      for (let i = row * columns + last, end = row * columns + first; i >= end; i--) { relax(i, i + 1, cell); relax(i, i + columns, cell); relax(i, i + columns + 1, diagonal); relax(i, i + columns - 1, diagonal); }
  }

  /** The shade of every cell in these rows: the light on its slope, foam by the shore, the web of light over the shallows. */
  shadeRows({ frame, ripple, toSim, box: { left, right } }, from, to) {
    const { pixels, shore, columns, waves, chop, cross, swell, web, shades, foam, caustics } = this;
    const { level } = waves, time = frame * this.look.drift, [webA, webB] = web;
    const [limit0, limit1, limit2, limit3, limit4] = this.look.limits, [shade0, shade1, shade2, shade3, shade4, shade5] = shades;
    const chopX = Math.floor(time), chopPart = time - chopX, crossX = Math.floor(time * 0.62), crossY = Math.floor(time * 0.4);
    const swellX = Math.floor(time * 0.9), webX = Math.floor(time * 0.7);
    for (let row = from; row < to; row++) {
      const chopRow = (row & 255) << 8, crossRow = ((row + crossY) & 255) << 8, swellRow = ((row >> 1) & 255) << 8, simRow = ((row >> toSim) + 1) * waves.columns + 1;
      for (let column = left, i = row * columns + left; column < right; column++, i++) {
        const distance = shore[i];
        if (distance === 0) { pixels[i] = 0; continue; }
        const sim = simRow + (column >> toSim), rolling = swell[swellRow | (((column >> 1) - swellX) & 255)];
        const lit = chop[chopRow | ((column - chopX) & 255)], litNext = chop[chopRow | ((column - chopX - 1) & 255)];
        const slope = (lit + (litNext - lit) * chopPart + cross[crossRow | ((column + crossX) & 255)]) * (1.1 + rolling * 0.75) + rolling * 0.12 + ripple[sim];
        if (distance < SHORE_REACH_PX && foam) {
          // (the wash: its front runs up and back, each stretch of the shore in its own time, and higher with a wave coming in)
          const front = 3.1 + 1.9 * SINES[(frame * 1.43 + rolling * 367) & 255] + level[sim] * 1.4;
          if (distance < front) { pixels[i] = distance > front - 1.5 ? foam[0] : foam[1]; continue; }
          if (slope < limit3) {
            const between = webA[chopRow | ((column + webX) & 255)] - webB[crossRow | ((column - webX) & 255)];
            if (between < 0.07 && between > -0.07) { pixels[i] = caustics; continue; }
          }
        }
        pixels[i] = slope < limit2 ? (slope >= limit1 ? shade2 : slope >= limit0 ? shade1 : shade0) : slope < limit3 ? shade3 : slope < limit4 ? shade4 : shade5;
      }
    }
  }

  /** What there is to draw of the surface as it is in a frame (see shadeRows); `box`: where the waves run, in drawn cells (the simulation's are 1 farther on). */
  planOf(frame) {
    const { columns, rows, waves, waves: { seen: { c0, c1, r0, r1 } } } = this, toSim = this.cell === 1 ? 1 : 0;   // (cell >> toSim: its simulation cell)
    return { frame, ripple: waves.light(), toSim, box: { left: (c0 - 1) << toSim, top: (r0 - 1) << toSim, right: Math.min(columns, c1 << toSim), bottom: Math.min(rows, r1 << toSim) } };
  }
}

/** The surface on a canvas, over the floor. */
export class SurfaceView extends SurfaceShades {
  constructor(waves, width, height, look) {
    super(waves, width, height, look);
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.columns;
    this.canvas.height = this.rows;
    this.context = this.canvas.getContext('2d');
    this.image = this.context.createImageData(this.columns, this.rows);
    this.pixels = new Uint32Array(this.image.data.buffer);
    this.frame = 0;                                            // the last picture's
    this.drawn = { x0: 0, y0: 0, x1: 0, y1: 0 };                // the part of the floor that is on the canvas
    this.pass = null;                                          // the drawing under way: see start
    this.cost = 0;                                             // how long drawing it takes here, ms, smoothed
  }

  /** The surface as it is now, over the floor. context: in floor px; picture: the part of the floor it shows, which the waves watch. */
  draw(context, frame, picture) {
    const { drawn } = this, passed = frame - this.frame;
    const isOutside = picture.x0 < drawn.x0 || picture.y0 < drawn.y0 || picture.x1 > drawn.x1 || picture.y1 > drawn.y1;
    this.frame = frame;
    if (isOutside || passed < 0) { this.start(frame); this.shade(1); }
    else if (passed) { if (!this.pass) this.start(frame); this.shade(passed / this.pass.frames); }
    this.show(context);
  }

  /** What is on the canvas, over the floor. */
  show(context) {
    const smoothing = context.imageSmoothingEnabled;
    context.imageSmoothingEnabled = false;
    context.drawImage(this.canvas, 0, 0, this.columns * this.cell, this.rows * this.cell);
    context.imageSmoothingEnabled = smoothing;
  }

  /** Begins to draw the surface as it is in this frame: the next row, over how many frames, how long it has taken, ms. */
  start(frame) {
    const plan = this.planOf(frame);
    this.pass = { ...plan, row: plan.box.top, frames: REDRAW_EVERY_FRAMES + SLOW_MS.filter(ms => this.cost > ms).length, ms: 0 };
  }

  /** Draws this much more of it (1: all), from the top down; once all is done it is shown. */
  shade(part) {
    const { pass, pass: { box: { left, top, right, bottom } } } = this, from = pass.row, to = Math.min(bottom, from + Math.ceil((bottom - top) * part)), start = performance.now();
    this.shadeRows(pass, from, to);
    pass.row = to;
    pass.ms += performance.now() - start;
    if (to < bottom) return;
    this.context.putImageData(this.image, 0, 0, left, top, right - left, bottom - top);
    this.drawn = { x0: left * this.cell, y0: top * this.cell, x1: right * this.cell, y1: bottom * this.cell };
    this.cost += (pass.ms - this.cost) * 0.1;
    this.pass = null;
  }
}
