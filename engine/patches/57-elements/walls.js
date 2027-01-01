// Engine patch 57-elements: walls of stone and of ice, and what they stop.
//
// The moves that raise pillars out of the floor (PB_WALL_MOVES) broke them up again at once; now some of them stay for a while, between
// the user and the target. Nobody walks through them. Fire and jets of water that fly low enough strike the wall, whoever sent them
// (pbPastWalls; the move aims at it from the start: pbAimAt), and Surf's wave parts round it, so that who stands behind it stays dry
// (PbCargo asks pbMeetWalls; pbLeeOf). How much a wall takes decides: each move wears it by how strong it is beside the move that raised it, Fire
// melts ice twice as fast and hardly wears stone, and what is left of the move that breaks it goes on. The wave that Ice has frozen
// (patch 09, frozen-wave.js) stops them too, as long as it stands. The rules are the same in every view.
// The rocks, blocks of ice and trees of the arenas (82-arena-things, things.js) stop more: whatever flies straight at its target
// (pbFliesStraight), of any type, as the boulders of the Rock field do (field.js); only what never misses finds its way round them.

const PB_WALL_MOVES = { 'Stone Edge': 'rock', 'Rock Tomb': 'rock', Avalanche: 'ice', 'Icicle Crash': 'ice' };

const PB_WALL = {
  /** Half its length, its height, half its depth, battle units; it stands so far before the target, and no nearer to the user. */
  half: 28,
  high: 48,
  deep: 7,
  before: 14,
  /** Ticks: it comes up so long after the strike, as the move's own pillars break; in so many; it stands; it goes in so many. */
  waits: 24,
  rises: 12,
  stands: 600,
  sinks: 30,
  /** So many at a time: one more, and the oldest falls. */
  most: 2,
  /** A Pokémon thrown into it faster than this breaks it, as the Rock field's boulders (field.js). */
  breakSpeed: 3,
  /** Behind it a wave closes again after so many battle units; one so many times as strong as what is left of the wall runs it down. */
  lee: 200,
  overruns: 1.5,
  /** Less than this part of a move is not worth letting through. */
  least: 0.15,
  /** What a fire of radius 1 beside it melts off the ice. */
  melts: 0.012,
};
/** What the walls are of: how fast fire and water wear them, and how they look (from the outline to the lightest). */
const PB_WALL_KINDS = {
  rock: {
    name: 'ROCK',
    wears: { fire: 0.5, water: 1 },
    sound: 'rock',
    tones: [
      [58, 46, 40],
      [118, 100, 82],
      [150, 130, 104],
      [190, 170, 138],
      [222, 206, 176],
    ],
  },
  ice: {
    name: 'ICE',
    wears: { fire: 2, water: 1 },
    sound: 'shatter',
    tones: [
      [30, 70, 130],
      [86, 150, 214],
      [128, 190, 238],
      [186, 224, 250],
      [246, 252, 255],
    ],
  },
};
/** Its pillars: where along it (-1 to 1), how far before or behind, how wide and how high. */
const PB_WALL_PILLARS = [
  [-0.82, 0, 14, 0.72],
  [-0.42, -2, 16, 0.94],
  [0, 1, 18, 1],
  [0.44, -1, 16, 0.86],
  [0.84, 1, 13, 0.66],
  [-0.62, 7, 10, 0.4],
  [0.22, 8, 11, 0.46],
  [0.64, -8, 10, 0.42],
  [-0.2, -8, 11, 0.5],
];

/** Fire and Water moves that fly at their target through the air; the others fall on it, well up under it, or run along the floor. */
const PB_THROWN = new Set(['Sacred Fire', 'Pyro Ball']);
const PB_ROUND_WALLS = new Set([
  'Surf',
  'Eruption',
  'Water Spout',
  'Lava Plume',
  'Whirlpool',
  'Water Pledge',
  'Fire Pledge',
  'Blast Burn',
  'Burning Jealousy',
]);
const pbFliesLow = ({ name, type, cat, power }) =>
  power > 0 &&
  (type === 'fire' || type === 'water') &&
  (cat === 'spec' || PB_THROWN.has(name)) &&
  !PB_ROUND_WALLS.has(name) &&
  !/\bMax /.test(name);

/** Shots (pbIsShot, 38-size-logic) that come down on their target, well up round it or take hold of it, whatever stands between. */
const PB_ROUND_THINGS = new Set([
  ...['Ancient Power', 'Eruption', 'Extrasensory', 'Fairy Wind', 'Icy Wind', 'Infernal Parade', 'Leaf Storm', 'Psychic', 'Psystrike'],
  ...['Seed Bomb', 'Thunder', 'Twister', 'Water Spout'],
]);
/** ... and balls and beams that are no such shots there. (A legend's own move is too great for a rock.) */
const PB_STRAIGHT_TOO = new Set(['Electro Ball', 'Electro Shot', 'Meteor Beam', 'Snipe Shot', 'Zap Cannon']);
/** Whether a move flies straight at its target, so that a rock in its way stops it. */
const pbFliesStraight = (move) =>
  move.power > 0 &&
  !move.sureHit &&
  (pbFliesLow(move) ||
    ((pbIsShot(move) || !!move.beam || PB_STRAIGHT_TOO.has(move.name)) && !PB_ROUND_THINGS.has(move.name) && !/\bMax /.test(move.name)));

/** What stands on the arena that one can hide behind: rocks, blocks of ice, trees. */
const pbShelters = (b) => (b.props?.crates || []).filter((thing) => thing.alive && thing.covers);

/** A name for this use of a move by a Pokémon. */
const pbUseOf = (b, user) => `${b.fighters.indexOf(user)} ${user.actionSerial}`;

/** The walls of a battle. */
class PbWalls {
  constructor(b) {
    Object.assign(this, { b, walls: [] });
    const { terrain } = b;
    b.terrain = (f) => {
      terrain?.(f);
      for (const wall of this.walls) wall.holdBack(f);
    };
    b.visual({ layer: 'top', owner: 'arena', draw() {}, update: () => void this.tick() });
  }

  tick() {
    for (const wall of this.walls) wall.tick();
    this.walls = this.walls.filter((wall) => !wall.isGone);
  }

  raise(kind, strength, spot, ang) {
    const standing = this.walls.filter((wall) => !wall.isEnding());
    if (standing.length >= PB_WALL.most) standing[0].fall(ang);
    this.walls.push(new PbWall(this.b, kind, strength, spot, ang));
  }

  /** A fire on the floor melts the ice it reaches. */
  warm(x, y, radius, part) {
    for (const wall of this.walls)
      if (wall.kind === 'ice' && wall.stands() && wall.farFrom(x, y) < radius) wall.wear(PB_WALL.melts * radius * part, 0);
  }

  /** A blow that breaks boulders strikes the floor there. */
  shake(x, y, radius) {
    for (const wall of this.walls) if (wall.stands() && wall.farFrom(x, y) < radius) wall.fall(Math.atan2(wall.y - y, wall.x - x));
  }
}

class PbWall {
  /**
   * @param {object} b the engine's battle
   * @param {'rock' | 'ice'} kind
   * @param {number} strength of the move that has raised it (pbStrength)
   * @param {{ x: number, y: number }} spot its middle
   * @param {number} ang the way the move came: the wall stands across it
   */
  constructor(b, kind, strength, { x, y }, ang) {
    const [nx, ny] = [-Math.sin(ang) * PB_WALL.half, Math.cos(ang) * PB_WALL.half];
    Object.assign(this, {
      b,
      kind,
      strength,
      at: b.tick,
      left: 1,
      heat: 0,
      endsAt: b.tick + PB_WALL.waits + PB_WALL.stands,
      told: new Set(),
    });
    /** Its two ends: the arena may turn (patch 28). */
    this.ends = [
      { x: x - nx, y: y - ny },
      { x: x + nx, y: y + ny },
    ];
    this.pillars = PB_WALL_PILLARS.map(([along, off, wide, high], n) => ({
      along,
      off,
      wide,
      high: Math.round(high * PB_WALL.high),
      seed: b.tick + 7 * n,
    }));
    for (const pillar of this.pillars)
      b.visual({
        layer: 'depth',
        owner: 'arena',
        mv: 'wall', // (not of the move: the 3D view does not draw those)
        y: () => this.placeOf(pillar).y,
        draw: (ctx) => this.draw(ctx, pillar),
        update: () => this.isGone,
      });
  }

  get x() {
    return (this.ends[0].x + this.ends[1].x) / 2;
  }

  get y() {
    return (this.ends[0].y + this.ends[1].y) / 2;
  }

  /** The way along it, a unit vector. */
  get way() {
    const [from, to] = this.ends,
      long = Math.hypot(to.x - from.x, to.y - from.y);
    return { x: (to.x - from.x) / long, y: (to.y - from.y) / long };
  }

  /** Where a spot is: how far along the wall from its middle, and how far off it (to one side: less than 0). */
  sideOf({ x, y }) {
    const { way } = this,
      [dx, dy] = [x - this.x, y - this.y];
    return { along: dx * way.x + dy * way.y, off: dy * way.x - dx * way.y };
  }

  farFrom(x, y) {
    const { along, off } = this.sideOf({ x, y });
    return Math.hypot(Math.max(0, Math.abs(along) - PB_WALL.half), off);
  }

  placeOf({ along, off }) {
    const { way } = this;
    return { x: this.x + along * PB_WALL.half * way.x - off * way.y, y: this.y + along * PB_WALL.half * way.y + off * way.x };
  }

  isEnding() {
    return this.isGone || this.b.tick >= this.endsAt;
  }

  /** How much of it is out of the floor, 0 to 1. */
  grown() {
    const { tick } = this.b,
      up = Math.min(1, (tick - this.at - PB_WALL.waits) / PB_WALL.rises),
      down = Math.min(1, 1 - (tick - this.endsAt) / PB_WALL.sinks);
    return Math.max(0, Math.min(1 - (1 - up) ** 2, down)) * (this.kind === 'ice' ? 0.6 + 0.4 * Math.max(0, this.left) : 1);
  }

  /** Whether it stops anything. */
  stands() {
    return !this.isEnding() && this.b.tick >= this.at + PB_WALL.waits + PB_WALL.rises / 2;
  }

  tick() {
    const { b, kind } = this,
      age = b.tick - this.at - PB_WALL.waits;
    if (this.isGone) return;
    this.heat = Math.max(0, this.heat - 0.008);
    if (age === 0) {
      b.sfx(kind === 'ice' ? 'freeze' : 'og11_rock_smash', 0.6, this.x, 0.8);
      for (const [n, pillar] of this.pillars.entries())
        pbCratePuff(b, this.placeOf(pillar), n, kind === 'ice' ? PB_WATER_STOPS.steam : PB_SMOKE, 2);
    }
    if (kind === 'ice' && pbWeatherNow(b).lights < 1) this.endsAt--; // (the sun)
    if (this.fallsAt <= b.tick) return this.fall(this.fallsTo);
    if (b.tick < this.endsAt + PB_WALL.sinks) return;
    this.isGone = true;
    if (kind === 'ice') b.wet(this.x, this.y, 12);
  }

  /** How far along the way from one spot to another it stands, 0 to 1, or null if it is not in the way. */
  crossedBy(one, other) {
    const [from, to] = [this.sideOf(one), this.sideOf(other)],
      k = from.off / (from.off - to.off);
    return from.off * to.off < 0 && Math.abs(from.along + (to.along - from.along) * k) <= PB_WALL.half + 4 ? k : null;
  }

  /** How far to each side it stands in the way of a wave. */
  wideAcross({ nx, ny }) {
    return Math.abs(this.way.x * nx + this.way.y * ny) * PB_WALL.half + PB_WALL.deep;
  }

  /** How much of it a move, or part of one, wears away: 1 is a whole wall. */
  shareOf(user, move, part = 1) {
    return (part * pbStrength(user, move.power, move, t1s) * PB_WALL_KINDS[this.kind].wears[move.type]) / this.strength;
  }

  /** Where a shot from one Pokémon at another meets it, or null: past its ends, or over it. */
  between(user, target) {
    const k = this.crossedBy(user, target),
      [low, high] = [user.z + user.bodyH * 0.5, target.z + target.bodyH * 0.4],
      z = low + (high - low) * k;
    if (k == null || !this.stands() || z > PB_WALL.high * this.grown()) return null;
    const far = Math.hypot(target.x - user.x, target.y - user.y),
      near = k - PB_WALL.deep / far;
    return { wall: this, x: user.x + (target.x - user.x) * near, y: user.y + (target.y - user.y) * near, z };
  }

  /** Part of a move strikes it. @returns {number} what of that goes on behind it, 0 to 1 */
  take(user, move, part, spot) {
    const { b, kind } = this,
      { name } = PB_WALL_KINDS[kind],
      share = this.shareOf(user, move, part),
      rest = Math.max(0, 1 - Math.max(0, this.left) / share),
      isFire = move.type === 'fire';
    this.tellOnce(user, `THE ${name} TOOK THE HIT!`);
    this.lastTouch = { use: pbUseOf(b, user), share, at: b.tick };
    if (isFire && kind === 'rock') this.heat = Math.min(1, this.heat + 0.5 * part + 0.1);
    for (let n = 0; n < 5; n++) {
      const stops = isFire && kind === 'rock' ? PB_EMBER : PB_WATER_STOPS[isFire ? 'steam' : 'foam'];
      Object.assign(pbCratePuff(b, spot, n + 9 * (b.tick % 50), stops, spot.z) || {}, isFire ? {} : { life: 16 });
    }
    b.sfx(isFire && kind === 'ice' ? 'steam' : isFire ? 'flame_start' : 'splash', 0.4, spot.x);
    this.wear(share, Math.atan2(this.y - user.y, this.x - user.x));
    return rest;
  }

  wear(share, ang) {
    this.left -= share;
    if (this.left <= 0 && !this.isEnding()) this.fall(ang);
  }

  /** Says so once for each use of a move. */
  tellOnce(user, text) {
    const use = pbUseOf(this.b, user);
    if (this.told.has(use)) return;
    this.told.add(use);
    this.b.text(this.x, this.y - PB_WALL.high - 12, text, { kind: 'status', color: '#e8c890', life: 60 });
  }

  /** It comes down in pieces, thrown that way. */
  fall(ang, speed = 1) {
    const { b, kind } = this;
    if (this.isGone) return;
    if (this.grown() > 0) {
      new PbRubble(this, ang, speed);
      b.sfx(PB_WALL_KINDS[kind].sound, 0.8, this.x);
      b.shakeAdd(0.3);
      if (kind === 'ice') b.wet(this.x, this.y, 12);
    }
    this.isGone = true;
  }

  /** Nobody walks through it: it holds back who comes to it; one that is thrown at it hard, or dashes into it in a move, breaks it. */
  holdBack(f) {
    if (!this.stands() || f.z > PB_WALL.high * 0.5) return;
    const { along, off } = this.sideOf(f),
      past = Math.max(0, Math.abs(along) - PB_WALL.half) * Math.sign(along),
      reach = PB_WALL.deep + f.radius * 0.3,
      far = Math.hypot(past, off);
    if (far >= reach) return;
    const speed = Math.hypot(f.kvx || 0, f.kvy || 0);
    if (speed > PB_WALL.breakSpeed || (f.melee && f.action)) {
      this.fall(speed > PB_WALL.breakSpeed ? Math.atan2(f.kvy, f.kvx) : f.ang);
      f.kvx *= 0.5;
      f.kvy *= 0.5;
      return;
    }
    const { way } = this,
      push = (reach - far) / (far || 1),
      [outAlong, outOff] = far ? [past * push, off * push] : [0, reach];
    f.x += outAlong * way.x - outOff * way.y;
    f.y += outAlong * way.y + outOff * way.x;
  }

  draw(ctx, pillar) {
    const { kind, left, heat } = this,
      grown = this.grown();
    if (grown <= 0) return;
    const { x, y } = this.placeOf(pillar),
      worn = left > 0.7 ? 0 : left > 0.35 ? 1 : 2,
      picture = pbPillarPicture(kind, pillar, worn),
      { width } = picture,
      high = Math.max(1, Math.round(pillar.high * grown)),
      place = [0, 0, width, high, Math.round(x - width / 2), Math.round(y - high), width, high];
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = 'rgba(20,14,12,0.35)';
    ctx.beginPath();
    ctx.ellipse(Math.round(x), Math.round(y), width * 0.62, 4, 0, 0, 7);
    ctx.fill();
    ctx.drawImage(picture, ...place);
    if (heat > 0) {
      ctx.globalAlpha = 0.85 * heat;
      ctx.drawImage(pbPillarPicture(kind, pillar, worn, true), ...place);
    }
    ctx.restore();
  }
}

/** A pillar's picture, drawn when first needed: a crystal with a lit and a shaded face, cracked by how worn it is (0 to 2). */
const pbPillarPictures = new Map();
function pbPillarPicture(kind, { wide, high, seed }, worn, isHot = false) {
  const key = [kind, wide, high, seed % 5, worn, isHot].join();
  if (pbPillarPictures.has(key)) return pbPillarPictures.get(key);
  const { tones } = PB_WALL_KINDS[kind],
    canvas = Object.assign(document.createElement('canvas'), { width: wide + 2, height: high }),
    ctx = canvas.getContext('2d'),
    chance = (x, y, k) => pbCellHash(x + 31 * (seed % 5), y, k),
    tip = wide * (0.35 + 0.3 * chance(0, 0, 1)),
    ridge = (y) => tip + (y / high) * wide * 0.12 * (chance(0, 0, 2) - 0.3) * 4;
  /** Its left and right edge in a row: from the tip to its full width at two fifths of its height, then straight down. */
  const edges = (y) => {
    const out = Math.min(1, y / (high * 0.4)),
      ragged = kind === 'rock' ? Math.round(1.6 * (chance(0, y >> 2, 3) - 0.5)) : 0;
    return [Math.round(tip - tip * out) + 1 + ragged * (out === 1), Math.round(tip + (wide - tip) * out) + ragged * (out === 1)];
  };
  // cracks run down from a side, by turns to the left and to the right
  const cracks = new Set();
  for (let n = 0; n < 2 * worn; n++) {
    let x = Math.round(wide * (0.2 + 0.6 * chance(n, 1, 4)));
    const from = Math.round(high * (0.12 + 0.55 * chance(n, 2, 4)));
    for (let y = from; y < from + high * 0.35; y++) cracks.add(`${(x += Math.round(1.5 * (chance(n, y, 5) - 0.5)))},${y}`);
  }
  for (let y = 0; y < high; y++) {
    const [left, right] = edges(y),
      middle = ridge(y);
    for (let x = left; x <= right; x++) {
      const isEdge = x === left || x === right || y === 0,
        grain = chance(x >> 1, y >> (kind === 'rock' ? 0 : 2), 6);
      let tone = x < middle - 1 ? 3 : x < middle + 1 ? 4 : x < middle + (right - middle) * 0.55 ? 2 : 1;
      if (kind === 'rock' && grain > 0.78) tone = Math.max(1, tone - 1);
      if (kind === 'ice' && (x + y) % 11 < 2 && x < middle) tone = 4;
      if (isEdge || cracks.has(`${x},${y}`)) tone = 0;
      const hot = isHot ? Math.min(1, 0.45 + 0.6 * chance(x >> 2, y >> 2, 7)) : 0,
        rgb = tones[tone].map((part, i) => Math.round(part + ([255, 96 + 26 * tone, 24 + 14 * tone][i] - part) * hot));
      ctx.fillStyle = `rgba(${rgb},${kind === 'ice' && tone && tone < 4 ? 0.86 : 1})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  pbPillarPictures.set(key, canvas);
  return canvas;
}

/** The pieces of a wall that has come down: each pillar in three, tumbling, then lying there: ice melts away, stone stays. */
class PbRubble {
  constructor(wall, ang, speed) {
    const { b, kind } = wall,
      life = 70;
    this.pieces = wall.pillars.flatMap((pillar) => {
      const { x, y } = wall.placeOf(pillar),
        high = pillar.high * wall.grown(),
        third = Math.floor(high / 3);
      return [0, 1, 2].map((n) => {
        const chance = (k) => pbCellHash(pillar.seed, n, k),
          way = ang + 2 * (chance(1) - 0.5),
          fast = speed * (0.4 + 1.8 * chance(2));
        return {
          pillar,
          from: third * n,
          third: Math.max(2, third),
          x,
          y,
          z: high - third * (n + 0.5),
          vx: Math.cos(way) * fast,
          vy: Math.sin(way) * fast * 0.7,
          vz: 0.6 + 2 * chance(3),
          turn: 0,
          spin: 0.3 * (chance(4) - 0.5),
        };
      });
    });
    for (const [n, pillar] of wall.pillars.entries())
      pbCratePuff(b, wall.placeOf(pillar), n, kind === 'ice' ? PB_WATER_STOPS.steam : PB_SMOKE, 12);
    b.visual({
      layer: 'top',
      owner: 'arena',
      mv: 'wall',
      life,
      draw: (ctx, _, age) => this.draw(ctx, kind, kind === 'ice' ? 1 - (age - life + 20) / 20 : 1),
      update: (age) => {
        this.tick();
        if (age === life - 1 && kind !== 'ice') this.settle(b, kind);
      },
    });
  }

  tick() {
    for (const piece of this.pieces) {
      if (piece.z <= 0) continue;
      piece.vz -= 0.24;
      piece.x += piece.vx;
      piece.y += piece.vy;
      piece.z = Math.max(0, piece.z + piece.vz);
      piece.turn += piece.spin;
    }
  }

  /** They become part of the floor. */
  settle(b, kind) {
    for (const { pillar, from, third, x, y, turn } of this.pieces) {
      const picture = pbPillarPicture(kind, pillar, 2),
        high = Math.min(third, picture.height - from);
      if (high < 1) continue;
      const { data, width } = pbReadPixels(picture, 0, from, picture.width, high);
      pbLeaveOnFloor(b, new Uint32Array(data.buffer), width, high, x, y - third / 2, turn);
    }
  }

  draw(ctx, kind, shown) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = Math.max(0, Math.min(1, shown));
    for (const { pillar, from, third, x, y, z, turn } of this.pieces) {
      const picture = pbPillarPicture(kind, pillar, 2),
        { width } = picture;
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y - z - third / 2));
      ctx.rotate(turn);
      ctx.drawImage(picture, 0, from, width, third, -width / 2, -third / 2, width, third);
      ctx.restore();
    }
    ctx.restore();
  }
}

/** A move that raises pillars strikes, or goes past its target: some of them stay, between its user and the target. */
function pbRaiseWall(b, user, target, move) {
  const kind = PB_WALL_MOVES[move?.name];
  if (!kind || !user || user.pbRaised === user.actionSerial) return;
  user.pbRaised = user.actionSerial;
  const ang = Math.atan2(target.y - user.y, target.x - user.x),
    far = Math.hypot(target.x - user.x, target.y - user.y),
    off = target.radius + PB_WALL.before;
  if (far - off < user.radius + PB_WALL.before) return; // (no room between them)
  const spot = { x: target.x - Math.cos(ang) * off, y: target.y - Math.sin(ang) * off };
  (b.pbWalls ||= new PbWalls(b)).raise(kind, pbStrength(user, 100, move, t1s), spot, ang);
}

/** What stops a move on its way: the nearest wall, rock or tree, or a wave that stands frozen; null if nothing does. */
function pbCoverOf(b, user, target, move) {
  const isStopped = pbFliesLow(move) || move.name === 'Surf',
    things = [...(isStopped ? b.pbWalls?.walls || [] : []), ...(pbFliesStraight(move) ? pbShelters(b) : [])],
    covers = things.map((thing) => thing.between(user, target)).filter(Boolean);
  for (const frost of (isStopped && b.pbWaves) || []) {
    if (!frost.S.ice || frost.wave.dead) continue;
    const [from, to] = [frost.placeOf(user.x, user.y).ahead, frost.placeOf(target.x, target.y).ahead],
      k = from / (from - to),
      z = user.z + user.bodyH * 0.5;
    if (from * to < 0 && Math.min(Math.abs(from), Math.abs(to)) > 14 && z < frost.S.h)
      covers.push({ wall: PB_ICE_WAVE_WALL, x: user.x + (target.x - user.x) * k, y: user.y + (target.y - user.y) * k, z });
  }
  const farTo = ({ x, y }) => Math.hypot(x - user.x, y - user.y);
  return covers.sort((one, other) => farTo(one) - farTo(other))[0] || null;
}
/** What the engine calls the sparks of a type where a move strikes (et), if not by the type's own name. */
const PB_SPARKS_OF = { electric: 'elec', flying: 'wind', grass: 'leaf' };
/** Sparks where a shot bursts on a rock: many a move shows nothing by itself where it strikes nobody. A tick later, as it may take back those of
 *  its blow. */
function pbSparksAt(b, { x, y, z }, { type }, part) {
  const update = () => {
    et(b, PB_SPARKS_OF[type] || type, x, y - z, 0.6 + 0.5 * part);
    return true;
  };
  b.visual({ layer: 'none', owner: 'arena', update });
}
/** (It breaks by itself soon: nothing wears it.) */
const PB_ICE_WAVE_WALL = { take: () => 0 };

/**
 * A move is about to hit (the engine's hit): what of it comes past the walls.
 * @returns {[object, object] | null} the target and the hit's options, or null if a wall has taken all of it
 */
function pbPastWalls(b, user, target, move, opts) {
  const real = target.pbReal ?? target,
    cover = !opts?.dry14 && !user.melee && move.name !== 'Surf' ? pbCoverOf(b, user, real, move) : null;
  if (!cover) return [real, opts];
  user.pbWalled = user.actionSerial;
  const part = opts?.frac ?? 1,
    rest = cover.wall.take(user, move, part, cover);
  if (cover.wall.covers && !opts?.stream) pbSparksAt(b, cover, move, part);
  return rest > PB_WALL.least ? [real, { ...opts, frac: part * rest }] : null;
}

/** A move has struck a wall and nobody else: to the engine it goes past its target, but it has not missed. */
function pbIsWalled(b, target) {
  const user = pbWhoMissed(b, target);
  return !!user && user.pbWalled === user.actionSerial;
}

/**
 * Whom a move aims at. With a wall between them that stops it, a stand-in for the target: as long as the wall stands between, it is where
 * the shot meets the wall, and nothing the move does to it reaches the target.
 */
function pbAimAt(b, user, target, move) {
  if (move.name === 'Surf' || !pbCoverOf(b, user, target, move)) return target;
  let at = -1,
    wall = null;
  const covered = () => {
    if (at === b.tick) return wall;
    at = b.tick;
    const cover = pbInSpace(b, 1, () => pbCoverOf(b, user, target, move), true);
    wall = cover && {
      x: cover.x,
      y: cover.y,
      z: 0,
      bodyH: 2 * cover.z,
      radius: 8,
      ...{ mvx: 0, mvy: 0, kvx: 0, kvy: 0 },
      status: 'covered', // (so that it gets none)
      sub: null,
      guarding: false,
    };
    return wall;
  };
  return new Proxy(target, {
    get(real, key, standIn) {
      if (key === 'pbReal') return real;
      if (!covered() || !(key in wall)) return Reflect.get(real, key, standIn);
      return PB_BODY_LENGTHS.includes(key) ? wall[key] / pbSpace : wall[key]; // (a move measures in its user's size: patch 39)
    },
    set(real, key, value) {
      if (!covered()) real[key] = value;
      return true;
    },
  });
}

/** The front of a wave comes to the walls (PbCargo): it parts round one, or runs it down. */
function pbMeetWalls({ b, S, wave }, acrossAt) {
  const { f: user, ux, uy } = wave.wave14,
    surf = pbOrbMove(user);
  for (const wall of b.pbWalls?.walls || []) {
    if (!wall.stands() || wall.wave === wave) continue;
    const across = acrossAt(wall);
    if (across == null) continue;
    wall.wave = wave;
    const share = wall.shareOf(user, surf),
      isOverrun = share > PB_WALL.overruns * wall.left,
      { name } = PB_WALL_KINDS[wall.kind];
    wall.tellOnce(user, isOverrun ? `THE WAVE SMASHED THE ${name}!` : `THE WAVE BROKE ON THE ${name}!`);
    for (let n = 0; n < 24; n++)
      Object.assign(pbCratePuff(b, wall.placeOf(wall.pillars[n % 9]), n, PB_WATER_STOPS.foam, 2 * n) || {}, { life: 24 });
    b.sfx('splash', 1, wall.x, 0.7);
    if (isOverrun) {
      wall.fall(Math.atan2(uy, ux), 2.4);
      continue;
    }
    user.pbWalled = user.actionSerial;
    wall.left -= share;
    if (wall.left <= 0) Object.assign(wall, { fallsAt: b.tick + 40, fallsTo: Math.atan2(uy, ux) });
    (S.lees ||= []).push({ at: S.s, across, half: wall.wideAcross(wave.wave14) });
    S.openAt = (x, y) => pbLeeOf(S, (x - wave.wave14.ox) * wave.wave14.nx + (y - wave.wave14.oy) * wave.wave14.ny); // (for the 3D view's wave)
  }
}

/** How high a wave (its state) is there across it, of its own height: behind a wall it is open, and closes again. */
function pbLeeOf({ s, lees }, across) {
  let open = 1;
  for (const lee of lees || []) {
    const past = (s - lee.at) / PB_WALL.lee;
    if (past < 0 || past > 1) continue;
    const beside = Math.max(0, Math.min(1, (Math.abs(across - lee.across) - lee.half * (1 - past)) / 34));
    const closes = Math.max(0, past - 0.6) / 0.4;
    open = Math.min(open, closes + (1 - closes) * Math.sqrt(beside)); // (its sides are round, as water that heaps up, and come together)
  }
  return open;
}

/** Whether a spot, so far along a wave's way and across it, lies behind a wall. */
const pbIsInLee = ({ lees }, along, across) =>
  (lees || []).some((lee) => {
    const past = (along - lee.at) / PB_WALL.lee;
    return past > 0 && past < 1 && Math.abs(across - lee.across) < lee.half * (1 - past) + 4;
  });

/** How many times as much the computer likes a move for the walls in its way. (Surf's wave runs up or down the floor, whoever it is for.) */
function pbWallTempts(user, target, move) {
  const { b, y, z, bodyH } = user,
    from = move.name === 'Surf' ? { x: target.x, y, z, bodyH } : user;
  return pbCoverOf(b, from, target, move) ? 0.4 : 1;
}
