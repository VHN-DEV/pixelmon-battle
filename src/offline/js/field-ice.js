// How the water of a battle field freezes under an Ice move, how thick, and how that ice gives way again. A beam lays a way of ice from
// its user to where it goes, a cold wind one that widens, as fast as the move goes, whether it strikes or misses; a blizzard freezes the
// whole lake (field-storm.js). The more power, the thicker, and thicker by the shore than over the deep; what is frozen twice is twice as
// thick. Thin ice cracks under a Pokémon heavier than it carries, sooner if that lands on it, and under a blow; then it breaks. It
// melts after a while, thin ice first, stretch by stretch. The ice a field was laid with (the ice field's) is none of this: only a heavy blow
// goes through it. Used by field.js.
import { GROUND } from '/offline/js/field-grid.js';
import { hash, noise } from '/offline/js/field-paint.js';

/** Moves that spread as a wind or a wave of cold does; any other goes straight. */
const SPREADS = new Set(['Blizzard', 'Frost Breath', 'Glaciate', 'Ice Breath', 'Icy Wind', 'Powder Snow', 'Sheer Cold', 'Subzero Slammer']);
/** A way of ice is wider by the move's power and its user's radius, and for one that spreads by so much for each px it has come; its edge
 *  goes in and out by this share. It grows this fast, px a tick, in such steps, px, from so far before its user. */
const WAY = { perPower: 0.08, perRadius: 0.2, spread: 0.32, uneven: 0.16, speed: 13, step: 12, from: 10 };

/** How thick a move's ice is, by its power; that much more over the shallows, less over the deep, px; at most. */
const THICK = { least: 0.35, perPower: 0.005, shallow: 1.4, deep: 0.8, deepPx: 48, most: 1.6 };
export const thickOf = ({ power }) => THICK.least + (power || 0) * THICK.perPower;
/** Ice 1 thick carries this many kg; four times as many when it is twice as thick, as real ice does. Under twice that it breaks in so many
 *  ticks, under little more than it carries slower, and landing on it is as long a stand as this. */
const BEARS = { kg: 190, ticks: 30, slowest: 0.2, fastest: 5, landing: 0.6 };
/** A blow's power, for each 100 of it, breaks ice this thick where it lands; at its rim half that. One that shakes the whole lake opens so many holes, such px wide. */
const BLOW = { breaks: 1.1, rim: 0.5, holes: 7, hole: 13 };
/** It melts after so many ticks if it is 1 thick, by squares so many px wide, whole stretches of it so many px long sooner than others: it opens
 *  there and draws back, rather than fall to pieces. Under whoever stands on it later. */
export const ICE_LASTS = { least: 1700, more: 900, stretch: 150 };
const SQUARE = 20;
const STOOD_ON_TICKS = 60;
/** What freezes may reach this far out of the circle, px: the pool's floes freeze whole. */
const SPILL = 45;
/** Cracks show in a square from this share of what breaks it: up to so many, so long, px. */
const CRACKS = { from: 0.15, most: 6, long: 15, dark: 'rgba(66, 120, 176, 0.85)', light: 'rgba(250, 254, 255, 0.9)' };

export class IceWays {
  /**
   * @param {object} b the engine's battle
   * @param {(x: number, y: number, radius: number, thick: number, source: object) => void} freeze the water in a circle freezes
   * @param {number} half how wide a way is to each side, px, at least
   */
  constructor(b, freeze, half) {
    Object.assign(this, { b, freeze, half, ways: [] });   // growing now: { user, action, x, y, dx, dy, at, far, half, spread, thick }
  }

  /**
   * An Ice move goes over the water: it freezes under it, from its user on. Once for a move, however often it strikes.
   * @param {object} user
   * @param {object} move
   * @param {number} angle
   * @param {number} far how far it goes, px
   */
  lay(user, move, angle, far) {
    const { action, x, y, radius } = user, known = this.ways.find(way => way.user === user && way.action === action);
    if (known) { known.far = Math.max(known.far, far); return; }
    const half = this.half + (move.power || 0) * WAY.perPower + radius * WAY.perRadius;
    this.ways.push({ user, action, x, y, dx: Math.cos(angle), dy: Math.sin(angle), at: radius + WAY.from, far, half, spread: SPREADS.has(move.name) ? WAY.spread : 0, thick: thickOf(move) });
  }

  /** Where an Ice move that has struck or missed its target went: thrown from afar, all the way there. */
  follow(user, target, move) {
    if (move.type !== 'ice' || move.cat !== 'spec' || !user || user === target) return;
    const dx = target.x - user.x, dy = target.y - user.y;
    this.lay(user, move, Math.atan2(dy, dx), Math.hypot(dx, dy));
  }

  tick() {
    for (const beam of this.b.beams || []) {
      const { owner, len } = beam, move = owner?.lastMove;
      if (beam.alive && move?.type === 'ice' && len > WAY.step) this.lay(owner, move, beam.ang, len);
    }
    for (const way of this.ways) {
      const to = Math.min(way.far, way.at + WAY.speed);
      for (; way.at < to; way.at += WAY.step) {
        const uneven = 1 + (hash(Math.round(way.at), Math.round(way.x + way.y), 71) - 0.5) * 2 * WAY.uneven;
        this.freeze(way.x + way.dx * way.at, way.y + way.dy * way.at, (way.half + way.at * way.spread) * uneven, way.thick, way.action);
      }
    }
    this.ways = this.ways.filter(({ user, action, at, far }) => at < far || (action && user.action === action));
  }
}

/** The ice that moves have made on a floor: how thick each square of it is, how worn, when it melts. */
export class IceSheet {
  /**
   * @param {import('/offline/js/field-grid.js').FieldGrid} grid
   * @param {boolean} melts whether it melts again; on a frozen lake it does not
   */
  constructor(grid, melts = true) {
    Object.assign(this, { grid, melts });
    this.layOut();
  }

  layOut() {
    this.columns = Math.ceil(this.grid.width / SQUARE);
    this.rows = Math.ceil(this.grid.height / SQUARE);
    const count = this.columns * this.rows;
    this.thick = new Float32Array(count);   // 0: none that a move made
    this.worn = new Float32Array(count);    // 0: whole, 1: broken
    this.meltsAt = new Float64Array(count);
    this.under = new Float32Array(count);   // how thick it was before the move that froze it last
    this.source = new Array(count);         // that move (its user's action)
  }

  /** The floor has turned, its ice with it: how thick that was is forgotten, it lasts anew. */
  turn(now) {
    this.layOut();
    if (this.melts) this.forSquares(0, 0, Infinity, (i, x, y) => this.isIce(x, y) && this.set(i, x, y, 1, null, now));
  }

  isIce(x, y) {
    return this.grid.at(x, y) === GROUND.ICE;
  }

  indexOf(x, y) {
    const { width, height } = this.grid;
    return Math.floor(Math.min(height - 1, Math.max(0, y)) / SQUARE) * this.columns + Math.floor(Math.min(width - 1, Math.max(0, x)) / SQUARE);
  }

  /** Calls visit(index, x, y) for each square whose middle a circle reaches, with that middle. */
  forSquares(x, y, radius, visit) {
    const last = (size, count) => Math.min(count - 1, Math.floor(size / SQUARE)), first = size => Math.max(0, Math.floor(size / SQUARE)) || 0;
    for (let row = first(y - radius); row <= last(y + radius, this.rows); row++)
      for (let column = first(x - radius); column <= last(x + radius, this.columns); column++) {
        const mx = (column + 0.5) * SQUARE, my = (row + 0.5) * SQUARE;
        if (radius === Infinity || Math.hypot(mx - x, my - y) <= radius) visit(row * this.columns + column, mx, my);
      }
  }

  /** A square freezes, or grows thicker by what the same move has not given it yet. had: how thick it was. */
  set(i, x, y, thick, source, now, had = 0) {
    if (this.source[i] !== source || !source || !had) this.under[i] = had;
    const shallow = 1 - Math.min(1, this.grid.depthAt(x, y) / THICK.deepPx), added = thick * (THICK.deep + (THICK.shallow - THICK.deep) * shallow);
    this.thick[i] = Math.max(had, this.under[i] + added * (1 - this.under[i] / THICK.most));   // (under ice it freezes ever slower)
    this.source[i] = source;
    this.worn[i] = 0;
    this.meltsAt[i] = now + (ICE_LASTS.least + noise(x, y, ICE_LASTS.stretch, 72) * ICE_LASTS.more) * this.thick[i];
  }

  /**
   * The water in a circle freezes; ice that a move has made there grows thicker, once for each move.
   * @param {number} thick
   * @param {object} source the move's use
   * @param {number} now
   * @returns {object | null} the box that looks another way now
   */
  freeze(x, y, radius, thick, source, now) {
    const reach = radius + SPILL, near = [];
    this.forSquares(x, y, reach, (i, mx, my) => near.push({ i, mx, my, wasIce: this.isIce(mx, my), had: this.thick[i] }));
    const box = this.grid.change(x, y, radius, 'ice');
    let grown = false;
    for (const { i, mx, my, wasIce, had } of near) {
      const isIn = Math.hypot(mx - x, my - y) <= radius + SQUARE / 2;
      if ((had && !isIn) || (wasIce && !had) || !this.touches(mx, my)) continue;   // (what was there as the floor was laid stays as it is)
      this.set(i, mx, my, thick, source, now, wasIce ? had : 0);
      grown ||= wasIce && this.thick[i] - had > 0.05;
    }
    return grown ? { x0: x - reach, y0: y - reach, x1: x + reach, y1: y + reach } : box;
  }

  /** Whether a square has ice in its middle or one of its corners. */
  touches(x, y) {
    const out = SQUARE / 2 - 1;
    return this.isIce(x, y) || this.isIce(x - out, y - out) || this.isIce(x + out, y - out) || this.isIce(x - out, y + out) || this.isIce(x + out, y + out);
  }

  /** How thick the ice is at a point, smooth from square to square; ice no move has made is as thick as can be. */
  thicknessAt(x, y) {
    if (!this.melts) return THICK.most;
    const gx = Math.min(this.columns - 1, Math.max(0, x / SQUARE - 0.5)), gy = Math.min(this.rows - 1, Math.max(0, y / SQUARE - 0.5));
    const x0 = Math.floor(gx), y0 = Math.floor(gy), right = x0 + 1 < this.columns ? 1 : 0, down = y0 + 1 < this.rows ? this.columns : 0, i = y0 * this.columns + x0, fx = gx - x0, fy = gy - y0, { thick } = this;
    return (thick[i] * (1 - fx) + thick[i + right] * fx) * (1 - fy) + (thick[i + down] * (1 - fx) + thick[i + down + right] * fx) * fy;
  }

  /** How near to breaking the ice at a point is: 0 whole, 1 broken. */
  wornAt(x, y) {
    return this.isIce(x, y) ? this.worn[this.indexOf(x, y)] : 0;
  }

  /** Whether the ice at a point carries so many kg for good (or is none a move has made). */
  carries(x, y, kg) {
    const thick = this.thick[this.indexOf(x, y)];
    return !thick || kg <= BEARS.kg * thick * thick;
  }

  /**
   * A tick with a Pokémon on the ice.
   * @param {boolean} landed it has just come down on it
   * @returns {boolean} the ice breaks under it
   */
  bear(x, y, kg, landed) {
    const i = this.indexOf(x, y);
    if (!this.isIce(x, y) || this.carries(x, y, kg)) return false;
    const over = kg / (BEARS.kg * this.thick[i] ** 2) - 1;
    this.worn[i] += Math.min(BEARS.fastest, over + BEARS.slowest) / BEARS.ticks + (landed ? BEARS.landing : 0);
    return this.worn[i] >= 1;
  }

  /**
   * A blow on the ice in a circle.
   * @param {number} power
   * @returns {{ x: number, y: number, radius: number }[]} the holes it opens
   */
  strike(x, y, radius, power) {
    const holes = [], here = this.indexOf(x, y);
    this.forSquares(x, y, radius + SQUARE / 2, (i, mx, my) => {
      if (!this.thick[i] || !this.isIce(mx, my)) return;
      const out = i === here ? 0 : Math.min(1, Math.hypot(mx - x, my - y) / radius);
      this.worn[i] += ((power / 100) * BLOW.breaks * (1 - BLOW.rim * out)) / this.thick[i];
      if (this.worn[i] < 1) return;
      if (i === here) holes.unshift({ x, y, radius: Math.min(radius, 40) * 0.75 }); else if (radius > 40) holes.push({ x: mx, y: my, radius: BLOW.hole });
      this.worn[i] = 0.95;
    });
    return holes.slice(0, BLOW.holes);
  }

  /**
   * @param {number} now
   * @param {object[]} standing the fighters on the floor
   * @param {(x: number, y: number, radius: number) => void} thaw the ice in a circle melts
   */
  tick(now, standing, thaw) {
    for (let i = 0; i < this.thick.length; i++) {
      if (!this.thick[i] || now < this.meltsAt[i]) continue;
      const x = ((i % this.columns) + 0.5) * SQUARE, y = (Math.floor(i / this.columns) + 0.5) * SQUARE;
      if (this.melts && standing.some(f => Math.hypot(f.x - x, f.y - y) < f.radius + SQUARE)) { this.meltsAt[i] = now + STOOD_ON_TICKS; continue; }
      this.thick[i] = 0;
      this.source[i] = null;
      if (this.melts) thaw(x, y, SQUARE * 0.75);   // (on a frozen lake it is as the rest of it by now)
    }
  }

  /** The cracks in what is worn, over the ice. context: in floor px. */
  draw(context) {
    const paths = { dark: new Path2D(), light: new Path2D() };
    let any = false;
    for (let i = 0; i < this.worn.length; i++) {
      const worn = this.thick[i] && Math.min(1, this.worn[i]);
      if (!worn || worn < CRACKS.from) continue;
      const x = ((i % this.columns) + 0.5) * SQUARE, y = (Math.floor(i / this.columns) + 0.5) * SQUARE, count = Math.ceil(worn * CRACKS.most);
      if (!this.isIce(x, y)) continue;
      any = true;
      for (let n = 0; n < count; n++) {
        let angle = ((n + hash(i, n, 73) * 0.7) / CRACKS.most) * Math.PI * 2, px = x, py = y;
        for (const path of Object.values(paths)) path.moveTo(px, py);
        for (let part = 0; part < 3; part++) {
          angle += (hash(i * 7 + part, n, 74) - 0.5) * 1.3;
          px += (Math.cos(angle) * CRACKS.long * worn) / 2; py += (Math.sin(angle) * CRACKS.long * worn) / 2.8;
          if (!this.isIce(px, py)) break;
          paths.dark.lineTo(Math.round(px), Math.round(py));
          paths.light.lineTo(Math.round(px), Math.round(py));
        }
      }
    }
    if (!any) return;
    context.save();
    context.lineWidth = 1;
    context.translate(0, 1);
    context.strokeStyle = CRACKS.light;
    context.stroke(paths.light);
    context.translate(0, -1);
    context.strokeStyle = CRACKS.dark;
    context.stroke(paths.dark);
    context.restore();
  }
}
