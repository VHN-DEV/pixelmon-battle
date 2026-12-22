// The ice on the water arena, as Ice Beam leaves it in the Pokémon Arena 2D trailer: the water freezes over in a pale sheet with a white
// rim, which soon cracks into floes, thick many-sided pieces that part a little, turn, ride the waves and give under whoever stands on
// them, and shrink away when they melt. Groudon's rock is made of the same pieces, glowing in its cracks while it is new.
// pool-grid.js says which pieces there are and what one stands on; this draws them. Used by pool.js.
import { hash } from '/offline/js/field-paint.js';
import { GROUND } from '/offline/js/field-grid.js';

/** A sheet lies whole this long, each piece of it a little longer or shorter, then its pieces part over so many ticks. */
const SHEET = { ticks: 34, uneven: 26, parting: 18 };
/** The sheet's white rim is ragged: a tooth every so many px along its edge, up to this much longer than the piece, and loose squares of frost round it. */
const FROST = { every: 7, teeth: 0.26, squares: 26, far: 0.5 };
/** A floe's size beside its place in the sheet, how far it drifts, px, and how far it turns, radians; how thick it is, px. */
const FLOE = { least: 0.84, most: 0.95, drift: 2.6, turn: 0.13, thick: 5 };
/** Growing over the water, and shrinking as it melts, ticks. */
const FREEZING_TICKS = 9;
const MELTING_TICKS = 26;
/** How far a wave lifts a floe beside the water, a Pokémon's weight presses it down, px for each px of its radius and at most, and how fast. */
const RIDE = { lift: 0.6, most: 4, weight: 0.05, mostWeight: 2.5, ease: 0.15 };
/** Groudon's rock glows in its cracks for so long, ticks. */
const GLOW_TICKS = 150;

const LOOKS = {
  [GROUND.ICE]: { sheet: 'rgb(194, 219, 241)', facet: 'rgb(217, 233, 250)', rim: 'rgb(246, 252, 255)', under: 'rgb(120, 166, 212)', top: 'rgb(216, 231, 251)', side: 'rgb(150, 190, 228)', sideDark: 'rgb(122, 166, 210)', line: 'rgb(52, 84, 120)', scratch: 'rgba(138, 170, 206, 0.75)', foam: 'rgba(226, 243, 255, 0.85)' },
  [GROUND.CRUST]: { sheet: 'rgb(74, 56, 50)', facet: 'rgb(92, 72, 62)', rim: 'rgb(124, 98, 84)', under: 'rgb(36, 26, 26)', top: 'rgb(96, 76, 66)', side: 'rgb(58, 43, 39)', sideDark: 'rgb(42, 31, 30)', line: 'rgb(28, 20, 20)', scratch: 'rgba(52, 38, 34, 0.8)', foam: 'rgba(214, 232, 246, 0.8)' },
};

/** The pool's water as a path to cut a drawing by, 'evenodd': the pool below its far wall, without the trainers' stands. */
export function waterPath({ pool, wall, corner, stands }) {
  const path = new Path2D(), y0 = pool.y0 + wall;
  path.moveTo(pool.x0 + corner, y0);
  path.arcTo(pool.x1, y0, pool.x1, pool.y1, corner);
  path.arcTo(pool.x1, pool.y1, pool.x0, pool.y1, corner);
  path.arcTo(pool.x0, pool.y1, pool.x0, y0, corner);
  path.arcTo(pool.x0, y0, pool.x1, y0, corner);
  path.closePath();
  for (const stand of stands) {
    const x0 = Math.max(stand.x0, pool.x0), top = Math.max(stand.y0, y0);
    path.rect(x0, top, Math.min(stand.x1, pool.x1) - x0, Math.min(stand.y1 + wall, pool.y1) - top);
  }
  return path;
}

const easeOut = t => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;

export class PoolIce {
  /** @param {import('/offline/js/pool-grid.js').PoolGrid} grid */
  constructor(grid, plan) {
    this.grid = grid;
    this.layOut(plan);
  }

  /** At the start, and when the arena has turned: what is frozen then is broken into floes already. */
  layOut(plan) {
    this.water = waterPath(plan);
    this.pieces = new Map();   // floe (pool-grid.js) → { floe, kind, bornAt, partsAt, meltsAt, lift, ... }
    for (const floe of this.grid.floes) if (floe.kind !== GROUND.WATER) this.freeze(floe, -1e4);
  }

  freeze(floe, now) {
    const { column, row } = floe, part = n => hash(column * 8 + n, row, 91);
    this.pieces.set(floe, {
      floe, kind: floe.kind, bornAt: now, partsAt: now + SHEET.ticks + part(0) * SHEET.uneven, meltsAt: Infinity, lift: 0, load: 0,
      size: FLOE.least + part(1) * (FLOE.most - FLOE.least), dx: (part(2) - 0.5) * 2 * FLOE.drift, dy: (part(3) - 0.5) * FLOE.drift, turn: (part(4) - 0.5) * 2 * FLOE.turn, phase: part(5) * 6.3,
    });
  }

  /** @param {object[]} standing the fighters on the floor now */
  tick(now, waves, standing) {
    const { grid, pieces } = this;
    for (const floe of grid.floes) {
      const piece = pieces.get(floe);
      if (floe.kind !== GROUND.WATER && (!piece || piece.kind !== floe.kind || piece.meltsAt < Infinity)) this.freeze(floe, now);
      else if (piece && floe.kind === GROUND.WATER && piece.meltsAt === Infinity) piece.meltsAt = now + MELTING_TICKS;
      if (piece && now >= piece.meltsAt) pieces.delete(floe);
    }
    if (!pieces.size) return;
    for (const piece of pieces.values()) piece.load = 0;
    for (const { x, y, radius } of standing) {
      const kind = grid.at(x, y), piece = (kind === GROUND.ICE || kind === GROUND.CRUST) && pieces.get(grid.floeAt(x, y));
      if (piece) piece.load += radius * RIDE.weight;
    }
    for (const piece of pieces.values()) {
      const wave = waves?.moving ? Math.max(-RIDE.most, Math.min(RIDE.most, waves.levelAt(piece.floe.x, piece.floe.y) * RIDE.lift)) : 0;
      piece.lift += (wave - Math.min(RIDE.mostWeight, piece.load) - piece.lift) * RIDE.ease;
    }
  }

  /**
   * Ice melts after a while, a floe a tick at most, none that somebody stands on.
   * @param {{ least: number, more: number }} lasts ticks
   * @returns {object | null} what of the floor changed, as PoolGrid.change gives it
   */
  meltOld(now, { least, more }) {
    for (const piece of this.pieces.values()) {
      piece.goneAt ??= now + least + Math.random() * more;
      if (piece.kind === GROUND.ICE && now >= piece.goneAt && !piece.load && piece.meltsAt === Infinity) return this.grid.change(piece.floe.x, piece.floe.y, 0, 'thaw');
    }
    return null;
  }

  /** How far what stands at a point is lowered with its floe, px. */
  sinkAt(x, y) {
    const piece = this.pieces.get(this.grid.floeAt(x, y));
    return piece ? -piece.lift : 0;
  }

  /** context: in floor px. now: the battle's tick. */
  draw(context, now) {
    if (!this.pieces.size) return;
    context.save();
    context.clip(this.water, 'evenodd');
    context.lineJoin = 'round';
    const sheet = [], floes = [];
    for (const piece of [...this.pieces.values()].sort((a, b) => a.floe.y - b.floe.y)) (now < piece.partsAt ? sheet : floes).push(piece);
    this.drawSheet(context, sheet, now);
    for (const piece of floes) this.drawFloe(context, piece, now);
    context.restore();
  }

  /** A piece's outline as a path, at a size beside its place in the sheet. */
  outline(context, { floe, dx, dy, turn, phase, lift }, size, parted, now) {
    const angle = (turn + Math.sin(now * 0.021 + phase) * 0.018) * parted, cos = Math.cos(angle) * size, sin = Math.sin(angle) * size;
    const x = floe.x + dx * parted, y = floe.y + dy * parted - lift + Math.sin(now * 0.035 + phase) * 0.7 * parted;
    // (turned as it lies on the water, which is seen at a slant)
    const corners = this.grid.cornersOf(floe).map(([cx, cy]) => [x + cx * cos - cy * sin * 1.6, y + cy * cos + (cx * sin) / 1.6]);
    context.beginPath();
    corners.forEach(([px, py], i) => (i ? context.lineTo(px, py) : context.moveTo(px, py)));
    context.closePath();
    return corners;
  }

  sizeOf({ bornAt, meltsAt }, now) {
    return Math.min(easeOut((now - bornAt + 1) / FREEZING_TICKS), meltsAt === Infinity ? 1 : Math.max(0, (meltsAt - now) / MELTING_TICKS) ** 0.6);
  }

  /** Newly frozen: one pale sheet with a white rim, its thickness showing at its near edges. */
  drawSheet(context, pieces, now) {
    if (!pieces.length) return;
    context.save();
    context.translate(0, 2.4);
    for (const piece of pieces) { this.outline(context, piece, this.sizeOf(piece, now) * 1.03, 0, now); context.fillStyle = context.strokeStyle = LOOKS[piece.kind].under; context.lineWidth = 2.5; context.fill(); context.stroke(); }
    context.restore();
    for (const piece of pieces) { context.fillStyle = LOOKS[piece.kind].rim; this.drawFrost(context, piece, this.sizeOf(piece, now), now); }
    for (const piece of pieces) {
      this.outline(context, piece, this.sizeOf(piece, now) * 1.02, 0, now);
      context.fillStyle = LOOKS[piece.kind].sheet; context.fill();
      this.drawFacets(context, piece, now);
    }
  }

  /** The ragged white rim round a piece: the pieces beside it cover it where the sheet goes on. */
  drawFrost(context, piece, size, now) {
    const { floe } = piece, corners = this.outline(context, piece, 1, 0, now), y0 = floe.y - piece.lift, part = n => hash(floe.column * 64 + n, floe.row, 107);
    context.beginPath();
    corners.forEach(([ax, ay], i) => {
      const [bx, by] = corners[(i + 1) % corners.length], teeth = Math.max(1, Math.round(Math.sqrt((bx - ax) ** 2 + (by - ay) ** 2) / FROST.every));
      for (let n = 0; n < teeth; n++) {
        const at = n / teeth, out = size * (1.04 + (n % 2 ? part(i * 9 + n) * FROST.teeth : 0.03)), x = floe.x + (ax + (bx - ax) * at - floe.x) * out, y = y0 + (ay + (by - ay) * at - y0) * out;
        if (i || n) context.lineTo(x, y); else context.moveTo(x, y);
      }
    });
    context.closePath();
    for (let n = 0; n < FROST.squares; n++) {
      const [x, y] = corners[Math.floor(part(80 + n) * corners.length)], [nextX, nextY] = corners[Math.floor(part(110 + n) * corners.length)], along = part(140 + n), out = size * (1.02 + part(170 + n) ** 2 * FROST.far);
      const px = floe.x + (x + (nextX - x) * along - floe.x) * out, py = y0 + (y + (nextY - y) * along - y0) * out;
      context.rect(Math.round(px / 2) * 2, Math.round(py / 2) * 2, 2, 2);
    }
    context.fill();
  }

  /** The sheet's frost: a paler facet or two in each piece, in a weave of small squares, as pixel art shades. */
  drawFacets(context, { floe, kind }) {
    const corners = this.grid.cornersOf(floe), at = Math.floor(hash(floe.column, floe.row, 97) * corners.length), [a, b] = [corners[at], corners[(at + 1) % corners.length]];
    context.fillStyle = LOOKS[kind].facet;
    for (let t = 0; t < 1; t += 0.09)
      for (let s = 0.1; s < 0.92; s += 0.11) {
        const x = (a[0] + (b[0] - a[0]) * t) * s, y = (a[1] + (b[1] - a[1]) * t) * s, px = Math.round((floe.x + x) / 2), py = Math.round((floe.y + y) / 2);
        if ((px + py) % 2 === 0) context.fillRect(px * 2, py * 2, 2, 2);
      }
  }

  /** A floe afloat: its side down to the water with a line of foam, its flat top, a dark line round both, a scratch or two. */
  drawFloe(context, piece, now) {
    const { floe, kind, bornAt, partsAt } = piece, look = LOOKS[kind], parted = easeOut((now - partsAt) / SHEET.parting), size = this.sizeOf(piece, now) * (1 + (piece.size - 1) * parted), thick = FLOE.thick * Math.min(1, size * 1.4);
    context.save();
    context.translate(0, thick + 1.2);
    this.outline(context, piece, size, parted, now);
    context.strokeStyle = look.foam; context.lineWidth = 2.4; context.stroke();
    context.restore();
    const corners = this.outline(context, piece, size, parted, now);
    // (its near sides: every edge that faces you, let down to the water)
    corners.forEach(([ax, ay], i) => {
      const [bx, by] = corners[(i + 1) % corners.length];
      if (bx >= ax) return;   // (the corners run clockwise: an edge that goes left is a near one)
      context.beginPath();
      context.moveTo(ax, ay); context.lineTo(bx, by); context.lineTo(bx, by + thick); context.lineTo(ax, ay + thick); context.closePath();
      context.fillStyle = by > ay ? look.sideDark : look.side; context.fill();
      context.strokeStyle = look.line; context.lineWidth = 0.9; context.stroke();
    });
    this.outline(context, piece, size, parted, now);
    context.fillStyle = look.top; context.fill();
    context.strokeStyle = look.line; context.lineWidth = 0.9; context.stroke();
    context.strokeStyle = look.scratch;
    for (let i = 0; i < 2; i++) {
      const angle = hash(floe.column, floe.row, 101 + i) * 6.3, x = floe.x + piece.dx * parted + Math.cos(angle) * 9 * size, y = floe.y + piece.dy * parted - piece.lift + Math.sin(angle) * 4.5 * size, lean = hash(floe.column, floe.row, 104 + i) - 0.5;
      context.beginPath(); context.moveTo(x - 3.5 * size, y - lean * 5 * size); context.lineTo(x + 3.5 * size, y + lean * 5 * size); context.stroke();
    }
    const glow = kind === GROUND.CRUST ? 1 - (now - bornAt) / GLOW_TICKS : 0;
    if (glow > 0) { this.outline(context, piece, size, parted, now); context.globalAlpha = glow; context.strokeStyle = 'rgb(255, 138, 48)'; context.lineWidth = 1.6; context.stroke(); context.globalAlpha = 1; }
  }
}
