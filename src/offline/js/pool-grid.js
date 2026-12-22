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
/** The floes' middles: one in each square of a net this wide and deep, px, up to so much of a square away from the square's middle. */
const FLOE = { across: 46, down: 29, strewn: 0.36 };
/** The floor may be this much wider than the net's squares: a floe's middle on every side of any point. */
const BORDER = 2;

/**
 * @typedef {object} Floe  a piece of the water that freezes and thaws as one
 * @property {number} x, y   its middle, px
 * @property {number} kind   the GROUND it is now: WATER, ICE or CRUST
 * @property {[number, number][]} corners  round its middle, px (cornersOf)
 */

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
    this.netColumns = Math.floor(this.width / FLOE.across) + 1 + 2 * BORDER;
    this.floes = Array.from({ length: this.netColumns * (Math.floor(this.height / FLOE.down) + 1 + 2 * BORDER) }, (_, i) => {
      const column = (i % this.netColumns) - BORDER, row = Math.floor(i / this.netColumns) - BORDER, strewn = seed => 0.5 + (hash(column, row, seed) - 0.5) * 2 * FLOE.strewn;
      return { x: (column + strewn(81)) * FLOE.across, y: (row + strewn(82)) * FLOE.down, kind: GROUND.WATER, column, row };
    });
  }

  /** The floes round a point's square of the net, so many squares to every side. */
  floesRound(column, row, reach) {
    const near = [];
    for (let r = row - reach; r <= row + reach; r++)
      for (let c = column - reach; c <= column + reach; c++) { const floe = c >= -BORDER && c < this.netColumns - BORDER && this.floes[(r + BORDER) * this.netColumns + c + BORDER]; if (floe) near.push(floe); }
    return near;
  }

  /** The floe a point is in (its ice, if it were frozen): the one whose middle is nearest, the net's squares taken as square. */
  floeAt(x, y) {
    let best = null, least = Infinity;
    for (const floe of this.floesRound(Math.floor(x / FLOE.across), Math.floor(y / FLOE.down), 1)) {
      const distance = ((floe.x - x) / FLOE.across) ** 2 + ((floe.y - y) / FLOE.down) ** 2;
      if (distance < least) { least = distance; best = floe; }
    }
    return best;
  }

  /** A floe's corners round its middle: a box cut off half way to each of its neighbours. */
  cornersOf(floe) {
    if (floe.corners) return floe.corners;
    let corners = [[-1.5, -1.5], [1.5, -1.5], [1.5, 1.5], [-1.5, 1.5]];   // (in squares of the net)
    for (const other of this.floesRound(floe.column, floe.row, 2)) {
      if (other === floe) continue;
      const dx = (other.x - floe.x) / FLOE.across, dy = (other.y - floe.y) / FLOE.down, half = (dx * dx + dy * dy) / 2, past = ([x, y]) => x * dx + y * dy - half;
      corners = corners.flatMap((corner, i) => {
        const next = corners[(i + 1) % corners.length], a = past(corner), b = past(next), cut = a / (a - b);
        const crossing = a > 0 !== b > 0 ? [[corner[0] + (next[0] - corner[0]) * cut, corner[1] + (next[1] - corner[1]) * cut]] : [];
        return a > 0 ? crossing : [corner, ...crossing];
      });
    }
    return (floe.corners = corners.map(([x, y]) => [x * FLOE.across, y * FLOE.down]));
  }

  /** The cells of a floe that were laid as water. */
  cellsOf(floe) {
    if (floe.cells) return floe.cells;
    const found = [], xs = this.cornersOf(floe).map(([x]) => x), ys = floe.corners.map(([, y]) => y);
    this.forEachIn(floe.x + Math.min(...xs), floe.y + Math.min(...ys), floe.x + Math.max(...xs), floe.y + Math.max(...ys), (column, row, index) => {
      if (this.cells[index] !== GROUND.LAND && this.cells[index] !== GROUND.WALL && this.floeAt(column + 0.5, row + 0.5) === floe) found.push(index);
    });
    return (floe.cells = found);
  }

  /** What a move's element does to the water in a circle (FieldGrid.change), by whole floes: the one it lands on, and all whose middles it reaches. */
  change(x, y, radius, element) {
    if (this.gone) return null;
    const under = this.floeAt(x, y), box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity, count: 0 };
    for (const floe of this.floes) {
      const kind = changedBy(element, floe.kind);
      if (kind === undefined || (floe !== under && Math.hypot(floe.x - x, floe.y - y) > radius)) continue;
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
      if (kind !== GROUND.WATER) next.setFloe(floe, kind);
    }
    Object.assign(this, next);
  }
}
