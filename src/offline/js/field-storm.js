// A Blizzard over a battle field. Its wind drives a front of snow across the whole arena, from behind its user to the far side: behind it
// the water freezes over from shore to shore (field-ice.js: a thin sheet, thicker each time) and the land lies under snow, all but the
// tips of the grass. The snow stays a while, then melts in patches; fire and water clear it where they strike, and nothing of it lies on
// ice that has broken. Lava's heat melts it at once: no storm there. Used by field.js.
import { GROUND, isLiquid } from '/offline/js/field-grid.js';
import { hash, noise, smoothstep } from '/offline/js/field-paint.js';
import { packed } from '/offline/js/pool-pixels.js';

/** The front sets out so many ticks after the move began and crosses the arena in so many, a step every so many; its snow falls in so many bands across the arena, one a tick, by turns; it is uneven by so much, px.
 *  The water freezes along it in circles this wide, this far apart, px, so thick. */
const FRONT = { after: 34, crosses: 84, step: 3, bands: 6, uneven: 70, radius: 27, apart: 34, thick: 0.36 };
/** The land behind the front is white after so many px of its way; the snow lies for so many ticks and is gone so many later. It melts in so many
 *  bands across the arena, one a tick, by turns. */
const SNOW = { fills: 170, lies: 900, melts: 420, bands: 7 };
/** Of 255: at most this much of the snow has fallen when all has; higher, a spot never turns white (tips of grass); ice is dusted below this. */
const GRAIN = { most: 236, never: 255, onIce: 84 };
/** An island's near side falls off steeply this far down to the water, px (field-paint.js): it stays bare. */
const BANK = [2, 4, 6];
const LIES_LOW = new Set([GROUND.WATER, GROUND.ICE]);
const COLOURS = { light: packed(252, 254, 255), snow: packed(234, 243, 251), shade: packed(208, 224, 241), rim: packed(158, 184, 214) };
const HOLDS_SNOW = new Set([GROUND.LAND, GROUND.GRASS, GROUND.SCORCHED, GROUND.WOOD]);
/** The snow's near edge shows its thickness: how so many rows of it look depends on those under them. */
const EDGE_ROWS = 2;
/** The powder the front whirls up. */
const POWDER = [[0, [255, 255, 255], 0.85], [1, [214, 232, 250], 0]];

/** The drifts are worked out once for a square this wide, px, whose sides meet, and laid side by side. */
const TILE = 256;
let tile = null;
/** Smooth noise, as field-paint.js's, that begins anew after each TILE. size: a part of it. */
function tiledNoise(x, y, size, seed) {
  const cells = TILE / size, at = (column, row) => hash(column % cells, row % cells, seed), column = Math.floor(x / size), row = Math.floor(y / size), fx = smoothstep(x / size - column), fy = smoothstep(y / size - row);
  return (at(column, row) * (1 - fx) + at(column + 1, row) * fx) * (1 - fy) + (at(column, row + 1) * (1 - fx) + at(column + 1, row + 1) * fx) * fy;
}
/** The columns of the drifts: when each spot of them turns white, of 255. */
const makeDrifts = () => Array.from({ length: TILE }, (_, x) => Uint8Array.from({ length: TILE }, (__, y) => (tiledNoise(x, y, 32, 76) * 0.6 + tiledNoise(x, y, 8, 77) * 0.25 + hash(x, y, 78) * 0.15) * GRAIN.most));

/** The move that brings it. */
export const isStorm = move => move?.name === 'Blizzard';

export class FieldStorm {
  /**
   * @param {object} b the engine's battle
   * @param {import('/offline/js/field-grid.js').FieldGrid} grid
   * @param {(x: number, y: number, radius: number, thick: number, source: object) => void} freeze the water in a circle freezes
   * @param {boolean} dustsIce whether snow lies on ice too (not on floes, which drift)
   */
  constructor(b, grid, freeze, dustsIce) {
    Object.assign(this, { b, grid, freeze, dustsIce, front: null, meltsAt: Infinity, turns: 0 });
    this.canvas = document.createElement('canvas');
    tile ??= makeDrifts();   // (before the battle: a while's work, seen as a jolt in the storm)
    this.layOut();
  }

  layOut() {
    const { width, height } = this.grid;
    Object.assign(this.canvas, { width, height });
    this.cover = new Uint8Array(width * height);   // 1: snow lies there
    this.grain = new Uint8Array(width * height);   // when it turns white, and bare again; worked out as the front first comes by
    this.grained = new Uint8Array(width);
    this.uneven = Float32Array.from({ length: height + 2 * FRONT.apart }, (_, y) => noise(y, 0, 60, 75) * FRONT.uneven);   // how far the front lags in each row, px
    this.front = null;
    this.isWhite = false;
  }

  /** Whether the storm is over the arena now. */
  get blows() {
    return !!this.front;
  }

  /** A fighter's move of so many ticks ago may be a Blizzard: its storm begins. */
  watch(f, ticks) {
    if (ticks < FRONT.after || !f.action || !f.actionIsMove || !isStorm(f.lastMove) || this.source === f.action) return;
    this.source = f.action;
    const { opp } = f, way = Math.sign(opp && !opp.fainted ? opp.x - f.x : Math.cos(f.ang)) || 1;
    this.front = { user: f, way, at: 0, frozen: 0, source: f.action };
    this.meltsAt = Infinity;
  }

  tick() {
    const { b, front, grid } = this;
    if (front) {
      const long = grid.width + FRONT.uneven + SNOW.fills + (FRONT.bands * grid.width) / FRONT.crosses;   // (then the last of it is white, in every band)
      front.at += grid.width / FRONT.crosses;
      if (b.tick % FRONT.step === 0) { this.freezeAlong(front); this.whirl(front); }
      this.fall(front, this.nextBand(FRONT.bands));
      if (front.at > long) { this.front = null; this.meltsAt = b.tick + SNOW.lies; }
    } else if (this.isWhite && b.tick > this.meltsAt) this.melt((b.tick - this.meltsAt) / SNOW.melts);
  }

  /** The rows of the arena whose turn it is, of so many bands: [first, end]. (Counted here: the battle's own ticks stand still for a moment at a heavy blow.) */
  nextBand(bands) {
    const { height } = this.grid, turn = this.turns++ % bands;
    return [Math.floor((height * turn) / bands), Math.floor((height * (turn + 1)) / bands)];
  }

  /** A column of the arena, so far from the side the wind comes from, px. */
  columnAt({ way }, along) {
    return way > 0 ? along : this.grid.width - along;
  }

  freezeAlong(front) {
    const { height, width } = this.grid;
    for (; front.frozen < Math.min(front.at, width + FRONT.uneven + FRONT.apart); front.frozen += FRONT.apart)
      for (let y = 0; y < height + FRONT.apart; y += FRONT.apart) {
        const along = front.frozen - this.uneven[y];
        if (along > -FRONT.apart && along < width + FRONT.apart) this.freeze(this.columnAt(front, along), y, FRONT.radius, FRONT.thick, front.source);
      }
  }

  /** Powder flies along the front, low over the floor. */
  whirl(front) {
    if (front.at > this.grid.width + FRONT.uneven) return;
    for (let i = 0; i < 7; i++) {
      const y = Math.random() * this.grid.height, x = this.columnAt(front, front.at - this.uneven[Math.floor(y)] - Math.random() * 40);
      this.b.fx?.add({ x, y, z: 2, vx: front.way * (2.5 + Math.random() * 3), vy: (Math.random() - 0.5) * 0.6, vz: Math.random() * 0.5, life: 22 + Math.floor(Math.random() * 16), size: 3, size1: 12, stops: POWDER, shape: 'pxpuff', add: false });
    }
  }

  /** When each spot of a column turns white: in drifts, finer grains between them, the tips of the grass never. */
  grainOf(column) {
    const { width, height } = this.grid, drifts = tile[column % TILE];
    this.grained[column] = 1;
    for (let y = 0; y < height; y++) {
      if (BANK.some(down => LIES_LOW.has(this.grid.at(column, y + down)) && this.grid.at(column, y) === GROUND.LAND)) { this.grain[y * width + column] = GRAIN.never; continue; }
      this.grain[y * width + column] = hash(column, y >> 1, 79) > 0.955 ? GRAIN.never : drifts[y % TILE];
    }
  }

  /** Snow has fallen on what the front has passed, in some rows of the arena. */
  fall(front, [y0, y1]) {
    const { width, cells } = this.grid, { cover, grain, dustsIce } = this, from = Math.max(0, Math.floor(front.at - FRONT.uneven - SNOW.fills - (FRONT.bands * width) / FRONT.crosses)), to = Math.min(width, Math.ceil(front.at));
    if (to <= from) return;
    const [x0, x1] = front.way > 0 ? [from, to] : [width - to, width - from];
    for (let column = x0; column < x1; column++) if (!this.grained[column]) this.grainOf(column);
    for (let y = y0; y < y1; y++) {
      const reached = front.at - this.uneven[y];
      for (let column = x0, i = y * width + x0; column < x1; column++, i++) {
        const spot = grain[i];
        if (cover[i] || spot === GRAIN.never || spot > ((reached - (front.way > 0 ? column : width - 1 - column)) / SNOW.fills) * GRAIN.most) continue;
        if (HOLDS_SNOW.has(cells[i]) || (dustsIce && cells[i] === GROUND.ICE && spot < GRAIN.onIce)) cover[i] = 1;
      }
    }
    this.isWhite = true;
    this.paint({ x0, y0: y0 - EDGE_ROWS, x1, y1 });
  }

  /** The thinnest of it is bare first. share: of the time it takes to melt. */
  melt(share) {
    const { cover, grain, grid } = this, left = (1 - share) * GRAIN.most;
    if (share >= 1) {
      cover.fill(0);
      this.isWhite = false;
      this.paint({ x0: 0, y0: 0, x1: grid.width, y1: grid.height });
      return;
    }
    const [y0, y1] = this.nextBand(SNOW.bands);
    for (let i = y0 * grid.width; i < y1 * grid.width; i++) if (cover[i] && grain[i] > left) cover[i] = 0;
    this.paint({ x0: 0, y0: y0 - EDGE_ROWS, x1: grid.width, y1 });
  }

  /** Fire or water clears the snow in a circle, ragged at its edge. */
  clear(x, y, radius) {
    if (!this.isWhite) return;
    this.grid.forEachIn(x - radius, y - radius, x + radius, y + radius, (column, row, i) => { if (Math.hypot(column - x, (row - y) * 1.3) < radius * (0.75 + this.grain[i] / 1000)) this.cover[i] = 0; });
    this.paint({ x0: x - radius, y0: y - radius, x1: x + radius, y1: y + radius });
  }

  /** The floor has changed in a box: none lies on open water. */
  refresh(box) {
    if (!this.isWhite) return;
    const { cells } = this.grid;
    this.grid.forEachIn(box.x0, box.y0, box.x1, box.y1, (column, row, i) => { if (this.cover[i] && isLiquid(cells[i])) this.cover[i] = 0; });
    this.paint(box);
  }

  /** The snow in a box: white, a little blue in its hollows, its thickness in shadow at its near edge. */
  paint(box) {
    const { width, height } = this.grid, { cover, grain } = this;
    const x0 = Math.max(0, Math.floor(box.x0)), y0 = Math.max(0, Math.floor(box.y0)), x1 = Math.min(width, Math.ceil(box.x1)), y1 = Math.min(height, Math.ceil(box.y1));
    if (x1 <= x0 || y1 <= y0) return;
    const context = this.canvas.getContext('2d'), image = context.createImageData(x1 - x0, y1 - y0), pixels = new Uint32Array(image.data.buffer);
    for (let y = y0, n = 0; y < y1; y++)
      for (let x = x0, i = y * width + x0; x < x1; x++, i++, n++) {
        if (!cover[i]) continue;
        const isEdge = y + 1 < height && !cover[i + width];
        pixels[n] = isEdge ? COLOURS.rim : y + 2 < height && !cover[i + 2 * width] ? COLOURS.shade : grain[i] < 70 ? COLOURS.light : grain[i] > 150 ? COLOURS.shade : COLOURS.snow;
      }
    context.putImageData(image, x0, y0);
  }

  /** context: in floor px. */
  draw(context) {
    if (this.isWhite) context.drawImage(this.canvas, 0, 0);
  }
}
