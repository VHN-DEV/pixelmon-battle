// The ice on the water arena, as Ice Beam leaves it in the Pokémon Arena 2D trailer: the water freezes over in a pale sheet with a white
// rim. It lies whole and still until something breaks through it: a heavy blow breaks the pieces it strikes small and throws the parts over
// the water, and the ice round the hole comes loose in floes, thick sharp pieces, plates among splinters, that part, turn, ride the waves
// and give under whoever stands on them. All of it shrinks away when it melts.
// Groudon's rock is made of the same pieces, glowing in its cracks while it is new; it cracks into them by itself as it cools.
// pool-grid.js says which pieces there are and what one stands on; this draws them. Used by pool.js.
import { hash, noise } from '/offline/js/field-paint.js';
import { GROUND } from '/offline/js/field-grid.js';
import { cutOff } from '/offline/js/pool-grid.js';

/** Rock cools whole this long, stretches of it so many px long up to so much longer, each piece a little, before it cracks. The ice round a hole
 *  comes loose within so many ticks. Pieces that come apart do so over so many ticks. */
const SHEET = { ticks: 26, longer: 230, stretch: 130, uneven: 16, loosens: 14, parting: 18 };
/** The sheet's white rim is ragged: a tooth every so many px along its edge, up to this much longer than the piece, and loose squares of frost round it.
 *  Such shares of its pieces are paler, in a weave or all over. */
const FROST = { every: 7, teeth: 0.26, squares: 26, far: 0.5, woven: 0.45, pale: 0.2 };
/** A floe's size beside its place in the sheet, how far it drifts, px, and how far it turns, radians, and in how many ticks; how thick it is,
 *  px; how many corners it keeps, as long as cutting one off takes no more than such a share of it away. */
const FLOE = { least: 0.86, most: 1.02, drift: 5, turn: 0.24, drifting: 170, thick: 6.5, corners: [3, 5], cut: 0.2 };
/** A broken floe's parts: cut again above such an area, px², so many times at most, crumbs below the least left out; how fast they are thrown, px a tick (the most where the
 *  blow lands), what they keep of it each tick and down the slant; how fast they turn, radians a tick; how long they stay, ticks. */
const SHARD = { area: 380, crumb: 45, cuts: 2, least: 1.1, most: 3.4, keeps: 0.94, slant: 0.62, turn: 0.05, stays: [150, 280] };
/** What is drawn of a piece reaches this many times as far from its middle as its corners, and so many px more. */
const REACH = { times: 1.02 + FROST.far, more: 5 };
/** Growing over the water, and shrinking as it melts, ticks. */
const FREEZING_TICKS = 9;
const MELTING_TICKS = 26;
/** How far a wave lifts a floe beside the water, a Pokémon's weight presses it down, px for each px of its radius and at most, and how fast. */
const RIDE = { lift: 0.6, most: 4, weight: 0.05, mostWeight: 2.5, ease: 0.15 };
/** Groudon's rock glows in its cracks for so long, ticks. */
const GLOW_TICKS = 150;

const LOOKS = {
  [GROUND.ICE]: { sheet: 'rgb(188, 216, 240)', facet: 'rgb(214, 232, 250)', rim: 'rgb(246, 252, 255)', under: 'rgb(120, 166, 212)', top: 'rgb(214, 231, 252)', side: 'rgb(166, 202, 234)', sideDark: 'rgb(148, 188, 226)', line: 'rgb(52, 88, 116)', scratch: 'rgb(178, 200, 226)', foam: 'rgb(222, 246, 255)', shade: 'rgb(62, 98, 164)' },
  [GROUND.CRUST]: { sheet: 'rgb(74, 56, 50)', facet: 'rgb(92, 72, 62)', rim: 'rgb(124, 98, 84)', under: 'rgb(36, 26, 26)', top: 'rgb(96, 76, 66)', side: 'rgb(58, 43, 39)', sideDark: 'rgb(42, 31, 30)', line: 'rgb(28, 20, 20)', scratch: 'rgb(74, 57, 50)', foam: 'rgb(190, 212, 232)', shade: 'rgb(18, 40, 92)' },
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

/** Twice what a triangle covers. */
const triangle = ([ax, ay], [bx, by], [cx, cy]) => Math.abs((bx - ax) * (cy - ay) - (by - ay) * (cx - ax));
const areaOf = corners => corners.reduce((sum, corner, i) => sum + (i > 1 ? triangle(corners[0], corners[i - 1], corner) : 0), 0) / 2;
const between = (a, b, share) => a + (b - a) * share;

/** A piece's corners once it has parted from the sheet: the few that make most of its shape stay, each other one goes to the line between its neighbours. */
function sharpened(corners, most) {
  const kept = [...corners.keys()], whole = areaOf(corners), beside = (i, step) => corners[kept.at((i + step) % kept.length)];
  while (kept.length > most) {
    const cuts = kept.map((at, i) => triangle(beside(i, -1), corners[at], beside(i, 1)) / 2), least = Math.min(...cuts);
    if (least > whole * FLOE.cut) break;
    kept.splice(cuts.indexOf(least), 1);
  }
  return corners.map(([x, y], i) => {
    if (kept.includes(i)) return [x, y];
    const [ax, ay] = corners[kept.findLast(at => at < i) ?? kept.at(-1)], [bx, by] = corners[kept.find(at => at > i) ?? kept[0]], dx = bx - ax, dy = by - ay;
    const share = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    return [ax + dx * share, ay + dy * share];
  });
}

/** A many-sided piece made wider by so many px on every side (narrower below 0); its sharp corners go out no farther than twice that. */
function widened(corners, by) {
  const outward = corners.map(([ax, ay], i) => { const [bx, by] = corners[(i + 1) % corners.length], long = Math.sqrt((bx - ax) ** 2 + (by - ay) ** 2) || 1; return [(by - ay) / long, (ax - bx) / long]; });
  return corners.map(([x, y], i) => {
    const [ax, ay] = outward.at(i - 1), [bx, by1] = outward[i], out = by / Math.max(0.5, 1 + ax * bx + ay * by1);
    return [x + (ax + bx) * out, y + (ay + by1) * out];
  });
}

const middleOf = corners => [0, 1].map(n => corners.reduce((sum, corner) => sum + corner[n], 0) / corners.length);

/** A piece broken: cut through its middle this way and that, until its parts are small. */
function broken(corners, cuts = SHARD.cuts) {
  if (!cuts || areaOf(corners) < SHARD.area) return [corners];
  const [mx, my] = middleOf(corners), angle = Math.random() * Math.PI, dx = Math.cos(angle), dy = Math.sin(angle) * SHARD.slant, past = ([x, y]) => (x - mx) * dy - (y - my) * dx;
  return [cutOff(corners, past), cutOff(corners, corner => -past(corner))].flatMap(part => broken(part, cuts - 1)).filter(part => areaOf(part) > SHARD.crumb);
}

/** A weave of small squares, as pixel art shades: a paint for the sheet's frost. */
function weave(context, colour) {
  const tile = document.createElement('canvas'), paint = tile.getContext('2d');
  tile.width = tile.height = 4;
  paint.fillStyle = colour;
  paint.fillRect(0, 0, 2, 2); paint.fillRect(2, 2, 2, 2);
  return context.createPattern(tile, 'repeat');
}

/** Adds a many-sided piece to a path. */
function trace(path, corners, down = 0) {
  corners.forEach(([x, y], i) => (i ? path.lineTo(x, y + down) : path.moveTo(x, y + down)));
  path.closePath();
}

/** Fills one. (By itself and without a line round it: a graphics card takes hundreds of such simple shapes in one go, while each line drawn costs as much as many of them.) */
function fill(context, colour, corners, down = 0) {
  context.fillStyle = colour;
  context.beginPath();
  trace(context, corners, down);
  context.fill();
}

/** Fills many pieces (their corners) in one go, each made wider by so many px. */
function fillAll(context, colour, pieces, by, down = 0) {
  context.fillStyle = colour;
  context.beginPath();
  for (const { corners } of pieces) trace(context, widened(corners, by), down);
  context.fill();
}

/** The box all that is drawn of a piece of the sheet lies in, floor px. */
function boxOf({ x, y, corners }) {
  const [rx, ry] = [0, 1].map(n => Math.max(...corners.map(corner => Math.abs(corner[n]))) * REACH.times + REACH.more);
  return { x0: Math.floor(x - rx), y0: Math.floor(y - ry), x1: Math.ceil(x + rx), y1: Math.ceil(y + ry) };
}

/** Adds a box to a list of them, as one with those it overlaps. */
function joined(boxes, box) {
  const apart = boxes.filter(other => {
    if (other.x0 >= box.x1 || other.x1 <= box.x0 || other.y0 >= box.y1 || other.y1 <= box.y0) return true;
    box = { x0: Math.min(box.x0, other.x0), y0: Math.min(box.y0, other.y0), x1: Math.max(box.x1, other.x1), y1: Math.max(box.y1, other.y1) };
    return false;
  });
  return [...apart, box];
}

const easeOut = t => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;

export class PoolIce {
  /** @param {import('/offline/js/pool-grid.js').PoolGrid} grid */
  constructor(grid, plan) {
    this.grid = grid;
    this.layOut(plan);
  }

  /** At the start, and when the arena has turned. */
  layOut(plan) {
    this.plan = plan;
    this.pieces = new Map();   // floe (pool-grid.js) → { x, y, corners, sharp, kind, bornAt, partsAt (Infinity: whole until it is broken), meltsAt, lift, ... }
    this.shards = [];          // the parts of broken ones: such pieces with a speed, on nobody's grid
    this.still = null;         // the sheet where nothing moves in it, as pictures: { under, top (their contexts), pieces (what they show) }
    for (const floe of this.grid.floes) if (floe.kind !== GROUND.WATER) this.freeze(floe, -1e4);
  }

  freeze(floe, now) {
    const { column, row, x, y } = floe, part = n => hash(column * 8 + n, row, 91), corners = this.clearOfStands(floe), [fewest, most] = FLOE.corners;
    const drift = corners === floe.corners ? FLOE.drift : 0;
    this.pieces.set(floe, {
      x, y, corners, sharp: sharpened(corners, fewest + Math.floor(part(6) * (most - fewest + 1))), seed: column * 64 + row, kind: floe.kind, bornAt: now,
      partsAt: floe.kind === GROUND.ICE ? Infinity : now + SHEET.ticks + noise(x, y * 1.6, SHEET.stretch, 92) ** 2 * SHEET.longer + part(0) * SHEET.uneven, meltsAt: Infinity, lift: 0, load: 0,
      size: between(FLOE.least, FLOE.most, part(1)), dx: (part(2) - 0.5) * 2 * drift, dy: (part(3) - 0.5) * 2 * drift * SHARD.slant, turn: (part(4) - 0.5) * 2 * FLOE.turn, phase: part(5) * 6.3,
    });
  }

  /** A floe's corners, cut off along the side of a trainer's stand if it reaches under one. */
  clearOfStands(floe) {
    const { x, y } = floe, { stands, wall } = this.plan;
    return stands.reduce((corners, { x0, y0, x1, y1 }) => {
      const [dx, dy, away] = [[-1, 0, x0 - x], [1, 0, x - x1], [0, -1, y0 - y], [0, 1, y - y1 - wall]].reduce((a, b) => (b[2] > a[2] ? b : a)), past = ([cx, cy]) => -cx * dx - cy * dy - away;
      return corners.some(corner => past(corner) > 0) ? cutOff(corners, past) : corners;
    }, this.grid.cornersOf(floe));
  }

  /** A hole has opened where a floe was: the sheet round it comes loose. */
  loosen({ column, row }, now) {
    for (const beside of this.grid.floesRound(column, row, 1)) {
      const piece = this.pieces.get(beside);
      if (piece) piece.partsAt = Math.min(piece.partsAt, now + hash(piece.seed, 0, 98) * SHEET.loosens);
    }
  }

  /** A heavy blow has broken the ice: the floes that are water now fly apart, away from it. */
  strew(x, y, radius, now) {
    for (const [floe, piece] of this.pieces) {
      if (floe.kind !== GROUND.WATER || piece.meltsAt < Infinity) continue;
      this.pieces.delete(floe);
      this.loosen(floe, now);
      for (const corners of broken(piece.sharp)) {
        const [mx, my] = middleOf(corners), dx = piece.x + mx - x, dy = (piece.y + my - y) / SHARD.slant, away = Math.hypot(dx, dy) || 1;
        const speed = between(SHARD.most, SHARD.least, Math.min(1, away / (radius * 1.5))) * (0.7 + Math.random() * 0.6), shape = corners.map(([cx, cy]) => [cx - mx, cy - my]), reach = Math.max(...shape.map(([cx]) => Math.abs(cx)));
        this.shards.push({
          ...piece, x: piece.x + mx, y: piece.y + my, reach, corners: shape, sharp: shape, seed: Math.floor(Math.random() * 1e6), partsAt: -Infinity, meltsAt: now + between(...SHARD.stays, Math.random()),
          size: 0.92, dx: 0, dy: 0, turn: 0, load: 0, vx: (dx / away) * speed, vy: (dy / away) * speed * SHARD.slant, spin: (Math.random() - 0.5) * 2 * SHARD.turn,
        });
      }
    }
  }

  /** The thrown parts slide on over the water, slower and slower, as far as the platforms and the pool's side. */
  tickShards(now) {
    this.shards = this.shards.filter(({ meltsAt }) => now < meltsAt);
    for (const shard of this.shards) {
      const x = shard.x + shard.vx, y = shard.y + shard.vy, kind = this.grid.at(x + Math.sign(shard.vx) * shard.reach, y + Math.sign(shard.vy) * shard.reach * SHARD.slant);
      if (kind === GROUND.LAND || kind === GROUND.WALL) shard.vx = shard.vy = 0; else Object.assign(shard, { x, y });
      shard.turn += shard.spin;
      for (const name of ['vx', 'vy', 'spin']) shard[name] *= SHARD.keeps;
    }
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
    this.tickShards(now);
    if (!pieces.size && !this.shards.length) return;
    for (const piece of pieces.values()) piece.load = 0;
    for (const { x, y, radius } of standing) {
      const kind = grid.at(x, y), piece = (kind === GROUND.ICE || kind === GROUND.CRUST) && pieces.get(grid.floeAt(x, y));
      if (piece) piece.load += radius * RIDE.weight;
    }
    for (const piece of [...pieces.values(), ...this.shards]) {
      if (now < piece.partsAt) continue;   // (the sheet is stiff: the waves pass under it, and it carries whoever stands on it)
      const wave = waves?.moving ? Math.max(-RIDE.most, Math.min(RIDE.most, waves.levelAt(piece.x, piece.y) * RIDE.lift)) : 0;
      piece.lift += (wave - Math.min(RIDE.mostWeight, piece.load) - piece.lift) * RIDE.ease;
    }
  }

  /** How far what stands at a point is lowered with its floe, px. */
  sinkAt(x, y) {
    const piece = this.pieces.get(this.grid.floeAt(x, y));
    return piece ? -piece.lift : 0;
  }

  /** context: in floor px. now: the battle's tick. */
  draw(context, now) {
    if (!this.pieces.size && !this.shards.length) return;
    context.save();
    const { pool, wall, corner } = this.plan;
    context.beginPath();
    context.roundRect(pool.x0, pool.y0 + wall, pool.x1 - pool.x0, pool.y1 - pool.y0 - wall, corner);
    context.clip();   // (a box with round corners: a graphics card cuts by one itself, any other path makes each floe slow)
    const still = [], changing = [], floes = [...this.shards];
    for (const piece of this.pieces.values()) if (piece.corners.length) (now >= piece.partsAt ? floes : this.sizeOf(piece, now) === 1 ? still : changing).push(piece);
    this.drawSheet(context, still, changing, now);
    this.drawFloes(context, floes.sort((a, b) => a.y - b.y), now);
    context.restore();
  }

  /** A piece's corners as it lies now, at a size beside its place in the sheet. */
  cornersNow({ x, y, corners, sharp, dx, dy, turn, phase, lift, partsAt }, size, now) {
    const parted = easeOut((now - partsAt) / SHEET.parting), drifted = easeOut((now - partsAt) / FLOE.drifting);
    const angle = turn * drifted + Math.sin(now * 0.021 + phase) * 0.018 * parted, cos = Math.cos(angle) * size, sin = Math.sin(angle) * size;
    const left = x + dx * drifted, top = y + dy * drifted - lift + Math.sin(now * 0.035 + phase) * 0.7 * parted;
    // (turned as it lies on the water, which is seen at a slant)
    return corners.map((corner, i) => {
      const cx = between(corner[0], sharp[i][0], parted), cy = between(corner[1], sharp[i][1], parted);
      return [left + cx * cos - (cy * sin) / SHARD.slant, top + cy * cos + cx * sin * SHARD.slant];
    });
  }

  sizeOf({ bornAt, meltsAt }, now) {
    return Math.min(easeOut((now - bornAt + 1) / FREEZING_TICKS), meltsAt === Infinity ? 1 : Math.max(0, (meltsAt - now) / MELTING_TICKS) ** 0.6);
  }

  /** One pale sheet with a white rim, its thickness showing at its near edges: what lies still in it from its pictures, what grows or melts over them. */
  drawSheet(context, still, changing, now) {
    this.keepStill(still, now);
    const pictures = this.still?.pieces.size ? this.still : null, smoothing = context.imageSmoothingEnabled;
    context.imageSmoothingEnabled = false;
    if (pictures) context.drawImage(pictures.under.canvas, 0, 0);
    this.drawRims(context, changing, now, false);
    if (pictures) context.drawImage(pictures.top.canvas, 0, 0);
    this.drawTops(context, changing, now);
    context.imageSmoothingEnabled = smoothing;
  }

  /** Brings the pictures of the still sheet up to date: what has frozen is added; where a piece has broken or melts, those round it are drawn again. */
  keepStill(pieces, now) {
    if (!this.still) {
      if (!pieces.length) return;
      const [under, top] = [0, 1].map(() => Object.assign(document.createElement('canvas'), { width: this.grid.width, height: this.grid.height }).getContext('2d'));
      this.still = { under, top, pieces: new Set() };
    }
    const { under, top, pieces: shown } = this.still, wanted = new Set(pieces), added = pieces.filter(piece => !shown.has(piece)), gone = [...shown].filter(piece => !wanted.has(piece));
    this.still.pieces = wanted;
    this.drawRims(under, added, now);
    this.drawTops(top, added, now);
    for (const { x0, y0, x1, y1 } of gone.map(boxOf).reduce(joined, [])) {
      const near = pieces.filter(piece => { const box = (piece.box ??= boxOf(piece)); return box.x0 < x1 && box.x1 > x0 && box.y0 < y1 && box.y1 > y0; });
      for (const context of [under, top]) {
        context.save();
        context.beginPath();
        context.rect(x0, y0, x1 - x0, y1 - y0);
        context.clip();
        context.clearRect(x0, y0, x1 - x0, y1 - y0);
        if (context === under) this.drawRims(under, near, now); else this.drawTops(top, near, now);
        context.restore();
      }
    }
  }

  /** The pieces of a kind of ground among some of the sheet's, as they lie now. */
  lying(pieces, ground, now) {
    return pieces.filter(({ kind }) => kind === +ground).map(piece => { const size = this.sizeOf(piece, now); return { piece, size, corners: this.cornersNow(piece, size, now), tone: hash(piece.seed, 0, 97) }; });
  }

  /** What shows of the sheet round its pieces' tops: its near side, its ragged rim, the frost outside it (none round one that grows or melts). */
  drawRims(context, pieces, now, isFrosted = true) {
    for (const [ground, look] of Object.entries(LOOKS)) {
      const laid = this.lying(pieces, ground, now);
      if (!laid.length) continue;
      fillAll(context, look.under, laid, 1.8, 2.4);
      context.fillStyle = look.rim;
      context.beginPath();
      for (const { piece, corners } of laid) this.traceRim(context, piece, corners);
      context.fill();
      if (isFrosted) for (const { piece, corners } of laid) this.drawSquares(context, piece, corners);
    }
  }

  /** The tops of the sheet's pieces, over all their rims, and its frost: pieces of it paler, some in a weave of small squares. */
  drawTops(context, pieces, now) {
    for (const [ground, look] of Object.entries(LOOKS)) {
      const laid = this.lying(pieces, ground, now);
      if (!laid.length) continue;
      fillAll(context, look.sheet, laid, 0.4);
      fillAll(context, (look.weave ??= weave(context, look.facet)), laid.filter(({ tone }) => tone < FROST.woven), 0.4);
      fillAll(context, look.facet, laid.filter(({ tone }) => tone > 1 - FROST.pale), 0.4);
    }
  }

  /** The ragged white rim round a piece: the pieces beside it cover it where the sheet goes on. */
  traceRim(path, { x: left, y, lift, seed }, corners) {
    const top = y - lift, teeth = [];
    corners.forEach(([ax, ay], i) => {
      const [bx, by] = corners[(i + 1) % corners.length], count = Math.max(1, Math.round(Math.sqrt((bx - ax) ** 2 + (by - ay) ** 2) / FROST.every));
      for (let n = 0; n < count; n++) {
        const out = 1.04 + (n % 2 ? hash(seed, i * 9 + n, 107) * FROST.teeth : 0.03);
        teeth.push([left + (between(ax, bx, n / count) - left) * out, top + (between(ay, by, n / count) - top) * out]);
      }
    });
    trace(path, teeth);
  }

  /** The loose squares of frost round a piece. */
  drawSquares(context, { x: left, y, lift, seed }, corners) {
    const top = y - lift, part = n => hash(seed, n, 107);
    for (let n = 0; n < FROST.squares; n++) {
      const [ax, ay] = corners[Math.floor(part(80 + n) * corners.length)], [bx, by] = corners[Math.floor(part(110 + n) * corners.length)], along = part(140 + n), out = 1.02 + part(170 + n) ** 2 * FROST.far;
      context.fillRect(Math.round((left + (between(ax, bx, along) - left) * out) / 2) * 2, Math.round((top + (between(ay, by, along) - top) * out) / 2) * 2, 2, 2);
    }
  }

  /** Floes afloat, the far ones first: under each its shade in the water and a line of foam, its near sides, its flat top in a dark line, a scratch or two. */
  drawFloes(context, pieces, now) {
    const laid = pieces.map(piece => {
      const size = this.sizeOf(piece, now) * between(1, piece.size, easeOut((now - piece.partsAt) / SHEET.parting));
      return { piece, size, look: LOOKS[piece.kind], corners: this.cornersNow(piece, size, now), thick: FLOE.thick * Math.min(1, size * 1.4) };
    });
    for (const { look, corners, thick } of laid) fill(context, look.shade, widened(corners, 2), thick + 2.4);
    for (const { look, corners, thick } of laid) fill(context, look.foam, widened(corners, 1.1), thick + 0.8);
    for (const { piece, size, look, corners, thick } of laid) {
      // (its near sides: every edge that faces you, let down to the water; the corners run clockwise, so such an edge goes left)
      corners.forEach(([ax, ay], i) => {
        const [bx, by] = corners[(i + 1) % corners.length];
        if (bx < ax) fill(context, by > ay ? look.sideDark : look.side, [[ax, ay], [bx, by], [bx, by + thick], [ax, ay + thick]]);
      });
      fill(context, look.line, widened(corners, 0.5));
      const glow = piece.kind === GROUND.CRUST ? 1 - (now - piece.bornAt) / GLOW_TICKS : 0;
      if (glow > 0) { context.globalAlpha = glow; fill(context, 'rgb(255, 138, 48)', widened(corners, 0.8)); context.globalAlpha = 1; }
      fill(context, look.top, widened(corners, -0.45));
      this.drawScratches(context, look.scratch, corners, size, piece.seed);
    }
  }

  /** Two scratches in a floe's top, each between its middle and one of its corners. */
  drawScratches(context, colour, corners, size, seed) {
    const [mx, my] = middleOf(corners);
    for (let i = 0; i < 2; i++) {
      const [cx, cy] = corners[Math.floor(hash(seed, i, 101) * corners.length)], x = between(mx, cx, 0.45), y = between(my, cy, 0.45), lean = (hash(seed, i, 104) - 0.5) * 5 * size, half = 3 * size;
      fill(context, colour, [[x - half, y - lean], [x + half, y + lean], [x + half, y + lean + 0.9], [x - half, y - lean + 0.9]]);
    }
  }
}
