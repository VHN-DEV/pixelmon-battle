// The water arena's floor as a battle field's grid (field-grid.js), from its plan (pool-plan.js): the deck and the platforms to stand on,
// the water, the walls nobody stands on; and what moves make of its water: floes, many-sided pieces of ice, or of the rock Groudon's heat
// makes of it, as Ice Beam leaves them in the Pokémon Arena 2D trailer. A move changes whole floes, so what one stands on is what
// pool-ice.js draws. Pure: no DOM, no engine, so it is testable.
import { changedBy, FieldGrid, GROUND } from '/offline/js/field-grid.js';
import { hash } from '/offline/js/field-paint.js';
import { deckAt, deepAt, partOfPlatform, shoreAt } from '/offline/js/pool-plan.js';

/** How deep the water is over the shallows (anything can wade there) and in the middle, px. */
const SHALLOW_PX = 6;
const DEEP_PX = 64;
/** The floes' middles: one in each square of a net this wide and deep, px, up to so much of a square away from the square's middle; each
 *  takes more or less room than its neighbours by up to `uneven` (in squares of the net's lengths): plates among shards. */
const FLOE = { across: 40, down: 26, strewn: 0.42, uneven: 0.35 };
/** The floor may be this much wider than the net's squares: a floe's middle on every side of any point. */
const BORDER = 2;

/**
 * @typedef {object} Floe  a piece of the water that freezes and thaws as one
 * @property {number} x, y   its middle, px
 * @property {number} kind   the GROUND it is now: WATER, ICE or CRUST
 * @property {[number, number][]} corners  round its middle, px (cornersOf)
 */

/**
 * What a straight cut leaves of a many-sided piece.
 * @param {[number, number][]} corners
 * @param {(corner: [number, number]) => number} past how far a point lies past the cut, on any scale: what is past it (above 0) goes
 * @returns {[number, number][]} in the same way round
 */
export function cutOff(corners, past) {
  return corners.flatMap((corner, i) => {
    const next = corners[(i + 1) % corners.length], a = past(corner), b = past(next), cut = a / (a - b);
    const crossing = a > 0 !== b > 0 ? [[corner[0] + (next[0] - corner[0]) * cut, corner[1] + (next[1] - corner[1]) * cut]] : [];
    return a > 0 ? crossing : [corner, ...crossing];
  });
}

export class PoolGrid extends FieldGrid {
  /** @param {import('/offline/js/pool-plan.js').PoolPlan} plan */
  constructor(plan) {
    super(plan.width, plan.height, GROUND.WATER);
    for (let row = 0; row < this.height; row++) {
      // (the deep water first, in one run: most of the row, and nothing else is there)
      const y = row + 0.5, start = row * this.width;
      let from = Math.floor(plan.deep.x0), to = Math.ceil(plan.deep.x1);
      while (from < to && deepAt(plan, from + 0.5, y) >= 0) from++;
      while (from < to && deepAt(plan, to - 0.5, y) >= 0) to--;
      this.depths.fill(DEEP_PX, start + from, start + to);
      for (let column = 0; column < this.width; column++) {
        if (column === from) column = to;
        const x = column + 0.5;
        if (deckAt(plan, x, y) >= 0) this.cells[start + column] = GROUND.LAND;
        else if (shoreAt(plan, x, y) >= 0) this.cells[start + column] = GROUND.WALL;
        else this.depths[start + column] = SHALLOW_PX;
      }
    }
    for (const platform of plan.platforms) {
      const { x, y, rx, ry, wall } = platform;
      this.forEachIn(x - rx, y - ry, x + rx, y + ry + wall, (column, row, index) => {
        const part = partOfPlatform(platform, column + 0.5, row + 0.5);
        if (!part) return;
        this.cells[index] = part === 'top' ? GROUND.LAND : GROUND.WALL;
        this.depths[index] = 0;
      });
    }
    this.prepared = 0;   // so many of the floes know their cells already
    this.netColumns = Math.floor(this.width / FLOE.across) + 1 + 2 * BORDER;
    this.floes = Array.from({ length: this.netColumns * (Math.floor(this.height / FLOE.down) + 1 + 2 * BORDER) }, (_, i) => {
      const column = (i % this.netColumns) - BORDER, row = Math.floor(i / this.netColumns) - BORDER, strewn = seed => 0.5 + (hash(column, row, seed) - 0.5) * 2 * FLOE.strewn;
      return { x: (column + strewn(81)) * FLOE.across, y: (row + strewn(82)) * FLOE.down, room: (hash(column, row, 83) - 0.5) * 2 * FLOE.uneven, kind: GROUND.WATER, column, row };
    });
  }

  /** The floes round a point's square of the net, so many squares to every side. */
  floesRound(column, row, reach) {
    const near = [];
    for (let r = row - reach; r <= row + reach; r++)
      for (let c = column - reach; c <= column + reach; c++) { const floe = c >= -BORDER && c < this.netColumns - BORDER && this.floes[(r + BORDER) * this.netColumns + c + BORDER]; if (floe) near.push(floe); }
    return near;
  }

  /** The floe a point is in (its ice, if it were frozen): the one whose middle is nearest, less its room, the net's squares taken as square. */
  floeAt(x, y) {
    let best = null, least = Infinity;
    for (const floe of this.floesRound(Math.floor(x / FLOE.across), Math.floor(y / FLOE.down), 2)) {
      const distance = ((floe.x - x) / FLOE.across) ** 2 + ((floe.y - y) / FLOE.down) ** 2 - floe.room;
      if (distance < least) { least = distance; best = floe; }
    }
    return best;
  }

  /** A floe's corners round its middle: a box cut off by each of its neighbours, half way to it or as their room has it; none if they leave it no room. */
  cornersOf(floe) {
    if (floe.corners) return floe.corners;
    let corners = [[-2, -2], [2, -2], [2, 2], [-2, 2]];   // (in squares of the net)
    for (const other of this.floesRound(floe.column, floe.row, 3)) {
      if (other === floe) continue;
      const dx = (other.x - floe.x) / FLOE.across, dy = (other.y - floe.y) / FLOE.down, half = (dx * dx + dy * dy + floe.room - other.room) / 2;
      corners = cutOff(corners, ([x, y]) => x * dx + y * dy - half);
    }
    return (floe.corners = corners.map(([x, y]) => [x * FLOE.across, y * FLOE.down]));
  }

  /** Works out where so many more of the floes lie, a few at a time: a Blizzard asks it of all of them at once. */
  prepare(count) {
    for (const floe of this.floes.slice(this.prepared, (this.prepared += count))) this.cellsOf(floe);
  }

  /** The cells of a floe that were laid as water. */
  cellsOf(floe) {
    if (floe.cells) return floe.cells;
    const found = [], corners = this.cornersOf(floe), ys = corners.map(([, y]) => y);
    for (let row = Math.max(0, Math.ceil(floe.y + Math.min(...ys) - 0.5)); row < Math.min(this.height, floe.y + Math.max(...ys) - 0.5); row++) {
      // (between the two of its edges that a row crosses: far quicker than asking floeAt of every cell)
      const y = row + 0.5 - floe.y, across = corners.flatMap(([ax, ay], i) => { const [bx, by] = corners[(i + 1) % corners.length]; return ay > y === by > y ? [] : [ax + ((bx - ax) * (y - ay)) / (by - ay)]; });
      for (let column = Math.max(0, Math.ceil(floe.x + Math.min(...across) - 0.5)); column < Math.min(this.width, floe.x + Math.max(...across) - 0.5); column++) {
        const index = row * this.width + column;
        if (this.cells[index] !== GROUND.LAND && this.cells[index] !== GROUND.WALL) found.push(index);
      }
    }
    return (floe.cells = found);
  }

  /** What a move's element does to the water in a circle (FieldGrid.change), by whole floes: the one it lands on, and all whose middles it reaches. */
  change(x, y, radius, element) {
    if (this.gone) return null;
    const under = this.floeAt(x, y), box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity, count: 0 };
    for (const floe of this.floes) {
      if (floe !== under && (Math.abs(floe.y - y) > radius || Math.hypot(floe.x - x, floe.y - y) > radius)) continue;
      const kind = changedBy(element, floe.kind);
      if (kind === undefined || !this.cornersOf(floe).length) continue;
      this.setFloe(floe, kind);
      box.count += floe.cells.length;
      for (const [cx, cy] of floe.corners) {
        box.x0 = Math.min(box.x0, floe.x + cx); box.y0 = Math.min(box.y0, floe.y + cy);
        box.x1 = Math.max(box.x1, floe.x + cx); box.y1 = Math.max(box.y1, floe.y + cy);
      }
    }
    return box.count ? box : null;
  }

  setFloe(floe, kind) {
    floe.kind = kind;
    for (const index of this.cellsOf(floe)) this.cells[index] = kind;
  }

  /**
   * The arena has turned: this grid becomes the pool of the new plan, its ice and rock where the old ones' places turned to. The platforms
   * are not turned but laid again: they are seen at the same slant whichever way the arena is held.
   * @param {import('/offline/js/pool-plan.js').PoolPlan} plan
   */
  turnTo(plan) {
    const next = new PoolGrid(plan), upright = next.height > next.width;
    for (const floe of next.floes) {
      const x = upright ? 1 - floe.y / next.height : floe.y / next.height, y = upright ? floe.x / next.width : 1 - floe.x / next.width;
      const { kind } = this.floeAt(x * this.width, y * this.height) || floe;
      if (kind !== GROUND.WATER && next.cornersOf(floe).length) next.setFloe(floe, kind);
    }
    Object.assign(this, next);
  }
}
