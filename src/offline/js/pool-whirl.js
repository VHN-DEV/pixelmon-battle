// Whirlpool on the water arena, after the Pokémon Arena 2D trailer (Big Kid Nation), drawn anew here: dashes of light circle in the
// water by the foe, a funnel opens there, blue at its rim and nearly black at its foot, dotted lines winding down into it; it draws the
// foe in, off the platform it stands on too, and a waterspout rises out of it with the foe turning inside; then it falls, and the foe
// with it. Every species' Whirlpool is this one there (pool-moves.js); its damage, and how it holds the foe after, stay the engine's.
// PoolWhirl is the funnel: how deep the water lies anywhere (pool.js leans the platforms and lowers the Pokémon by it), its picture (the
// floor's pixels each lowered by the depth there, far to near: its far side shows, its near side hides behind the rim) and its spout.
import { hash } from '/offline/js/field-paint.js';
import { keyed, packed, PIXEL, pixelPicture } from '/offline/js/pool-pixels.js';
import { deepAt, roomBeside } from '/offline/js/pool-plan.js';

/** The floor is seen at a slant: what lies on the water is this much shorter up and down. */
const SLANT = 0.62;
/** The funnel: its radius, px, and more for each px of the foe's, at most; how deep beside its radius; how much steeper to its foot. */
const FUNNEL = { radius: 108, perRadius: 1.4, most: 172, deep: 0.46, steep: 1.8 };
/** Its times, ticks: the user draws it up, it finds the foe, opens, the spout rises, stands, falls. */
const TIMES = { windUp: 18, seek: 14, open: 18, rise: 22, stand: 24, fall: 20, after: 8 };
/** The engine's rule: a foe this far from it when it opens has got away, px. */
const REACH = 46;
/** The water it opens in has at least this much room beside the platforms, beside its radius; looked for this far from the foe, px. */
const ROOM = { least: 0.55, far: 300, step: 12, ways: 16 };
/** How fast it turns, turns a tick. */
const SPIN = 0.021;
/** Its colours from the rim (1) to the foot (0), each a flat band, set a little askew, by so much of the radius. */
const DEPTHS = [[0.94, packed(24, 84, 160)], [0.68, packed(36, 112, 197)], [0.57, packed(31, 100, 178)], [0.47, packed(26, 88, 156)], [0.37, packed(22, 74, 134)], [0.27, packed(13, 55, 104)], [0.16, packed(5, 37, 82)], [0, packed(2, 18, 46)]];
const ASKEW = 0.045;
const LINE = packed(232, 246, 255), LINE_THIN = packed(170, 212, 244), LINE_DEEP = packed(112, 160, 206);
/** Dotted lines winding down into it: how many, how far round each goes, turns, how thick, of the way to the next, and its dots, over its length and of the gap between two. */
const ARMS = { count: 6, wind: 0.95, width: 0.11, dots: 36, dot: 0.42 };
/** Its rim, broken into dashes: from here out, in rings so far apart, PIXELs, each of so many dashes, so long beside the way to the next. */
const RIM = { from: 0.74, apart: 3.2, dashes: 46, dash: 0.3, shown: 0.62 };
/** Dashes circling round it on the water: how many, how far out beside its radius. */
const DASHES = { count: 150, from: 1.02, to: 1.95, least: 5, most: 13 };

/** The spout: its height, px, and more for the funnel's radius; half its width beside that radius, at its foot and at its top; how flat its
 *  round is seen; how it winds: its bands climb by this much for each px they go round, how fast they do so, and a white thread every so many PIXELs. */
const SPOUT = { high: 60, perRadius: 1.45, foot: 0.24, top: 0.43, flat: 0.4, climb: 0.62, spin: 230, threads: 21 };
/** On its top the water stands a dome a little higher than its lip, beside half its width: so high up, so high itself; a line winds to its
 *  middle, so many times round; round its far edge it throws up points, so many, so high. */
const DOME = { up: 0.2, high: 0.56, winds: 5, line: 0.2, points: 5, point: 0.34 };
const WATER = {
  white: packed(238, 246, 252, 0.92), pale: packed(202, 221, 240, 0.82), steel: packed(156, 192, 226, 0.7), blue: packed(96, 152, 214, 0.56), edge: packed(16, 42, 96, 0.9), lip: packed(248, 252, 255),
  light: packed(168, 216, 250), snow: packed(236, 246, 253), sky: packed(84, 158, 238), line: packed(44, 118, 198), hollow: packed(26, 84, 154, 0.96),
};

/** Frozen, it stands so long before it breaks, ticks; its facets, wide and high, px, their tones and the cracks between them. */
const FROZEN = { ticks: 66, wide: 13, high: 11, tones: [packed(250, 253, 255, 0.95), packed(230, 241, 253, 0.93), packed(204, 224, 246, 0.9), packed(174, 204, 238, 0.88), packed(142, 182, 226, 0.88)], crack: packed(100, 144, 198, 0.92) };
const ICE_CHIPS = [[0, [255, 255, 255], 1], [0.5, [196, 226, 250], 0.9], [1, [120, 178, 232], 0]];

const TURN = Math.PI * 2;
const fraction = value => value - Math.floor(value);
/** The sine of an angle in turns, from a table: asked for every pixel. */
const SWINGS = Float32Array.from({ length: 256 }, (_, i) => Math.sin((i / 256) * Math.PI * 2));
const swing = turns => SWINGS[(turns * 256) & 255];
const random = (from, to) => from + Math.random() * (to - from);
const easeOut = part => 1 - (1 - part) ** 3;

/** Puts a picture of PIXELs on the floor, its upper left corner there. */
const drawPixels = (context, { canvas, width, height }, x, y) => context.drawImage(canvas, Math.round(x), Math.round(y), width * PIXEL, height * PIXEL);

/** Loose soft patches, 0..255, on a tile of 128 px a side that repeats without a seam: the streaks in the spout. Made once. */
let patches = null;
function makePatches() {
  const size = 128, tile = new Uint8Array(size * size), layers = [[16, 0.6], [8, 0.4]].map(([cell, weight]) => ({ cell, weight, side: size / cell, points: Array.from({ length: (size / cell) ** 2 }, () => Math.random()) }));
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let value = 0;
      for (const { cell, weight, side, points } of layers) {
        const column = Math.floor(x / cell), row = Math.floor(y / cell), across = x / cell - column, down = y / cell - row, at = (c, r) => points[(r % side) * side + (c % side)];
        value += weight * ((at(column, row) * (1 - across) + at(column + 1, row) * across) * (1 - down) + (at(column, row + 1) * (1 - across) + at(column + 1, row + 1) * across) * down);
      }
      tile[y * size + x] = value * 255;
    }
  return tile;
}

/** The colour of the frozen spout at a place on it, px round it and up it: many-sided facets of ice, cracks between them. shade: 0 where the light falls, up to 2. */
function facetAt(round, up, shade) {
  const column = Math.floor(round / FROZEN.wide), row = Math.floor(up / FROZEN.high);
  let least = Infinity, next = Infinity, tone = 0;
  for (let r = row - 1; r <= row + 1; r++)
    for (let c = column - 1; c <= column + 1; c++) {
      const away = (c + 0.15 + hash(c, r, 121) * 0.7 - round / FROZEN.wide) ** 2 + (r + 0.15 + hash(c, r, 122) * 0.7 - up / FROZEN.high) ** 2;
      if (away < least) { next = least; least = away; tone = hash(c, r, 123); } else if (away < next) next = away;
    }
  return next - least < 0.09 ? FROZEN.crack : FROZEN.tones[Math.floor(tone * 3) + shade];
}

export class PoolWhirl {
  constructor(x, y, radius) {
    Object.assign(this, { x, y, radius });
    this.deep = radius * FUNNEL.deep;
    this.strength = 0;   // how far it is open, 0..1
    this.spout = 0;      // how much of the spout stands, 0..1
    this.turned = 0;     // how far it has turned, turns
    this.paintedAt = -9;
    this.dashes = Array.from({ length: DASHES.count }, () => ({ out: random(DASHES.from, DASHES.to), at: Math.random(), wide: random(DASHES.least, DASHES.most), late: Math.random() }));
    patches ??= makePatches();
  }

  /** An Ice move reached it: once its spout stands it freezes as it is. */
  freeze() {
    if (this.spout > 0.6) this.isFrozen = true;
  }

  /** How high the water stands at a point, px: below 0 in the funnel. */
  heightAt(x, y) {
    const out = Math.sqrt((x - this.x) ** 2 + ((y - this.y) / SLANT) ** 2) / this.radius;
    return out >= 1 ? 0 : -this.deep * this.strength * (1 - out) ** FUNNEL.steep;
  }

  /** How wide and how high the picture is, PIXELs, and for each of its pixels how far it lies from the middle (of the radius) and its angle, turns. */
  measure() {
    const radius = this.radius / PIXEL, deep = this.deep / PIXEL, middle = Math.ceil(radius) + 1, down = Math.ceil(radius * SLANT) + 1, width = 2 * middle, rows = 2 * down;
    this.picture = pixelPicture(width, rows + Math.ceil(deep) + 2);
    const outs = new Float32Array(width * rows), turns = new Float32Array(width * rows), falls = new Float32Array(width * rows);
    for (let row = 0, i = 0; row < rows; row++)
      for (let column = 0; column < width; column++, i++) {
        const dx = column + 0.5 - middle, dy = (row + 0.5 - down) / SLANT, out = Math.sqrt(dx * dx + dy * dy) / radius;
        outs[i] = out;
        turns[i] = Math.atan2(dy, dx) / TURN + 0.5;
        falls[i] = out >= 1 ? 0 : (1 - out) ** FUNNEL.steep;
      }
    Object.assign(this, { middle, down, rows, outs, turns, falls });
  }

  paint() {
    if (!this.picture) this.measure();
    const { picture: { pixels, width }, rows, outs, turns, falls, strength, turned } = this, deep = (this.deep / PIXEL) * strength, open = 0.25 + 0.75 * strength, rings = this.radius / PIXEL / RIM.apart;
    pixels.fill(0);
    for (let column = 0; column < width; column++) {
      let last = -1;
      for (let row = 0; row < rows; row++) {
        const i = row * width + column, lowered = (row + falls[i] * deep + 0.5) | 0;
        if (lowered > last) {
          const out = outs[i] / open;
          let colour = 0;   // (past the rim: the water in front of it hides what lies lower)
          if (out < 1) {
            const turn = turns[i] + turned, band = out + ASKEW * swing(turn);
            let depth = 0;
            while (band < DEPTHS[depth][0] && depth < DEPTHS.length - 1) depth++;
            colour = DEPTHS[depth][1];
            const ring = (out * rings) | 0, along = fraction(turn + hash(ring, 1, 131)) * RIM.dashes;
            if (out > RIM.from && out * rings - ring < 1 / RIM.apart && along - (along | 0) < RIM.dash && hash(along | 0, ring, 132) < RIM.shown) colour = LINE;
            else if (out > 0.12 && fraction((turn + out * ARMS.wind) * ARMS.count) < ARMS.width && fraction(out * ARMS.dots + turned * 2) < ARMS.dot) colour = out > 0.45 ? LINE : out > 0.28 ? LINE_THIN : LINE_DEEP;
          }
          for (let fill = last + 1; fill <= lowered; fill++) pixels[fill * width + column] = colour;
        }
        last = lowered;
      }
    }
    this.picture.show();
  }

  /** The funnel and the dashes round it. context: in floor px. */
  draw(context, tick) {
    if (this.strength < 0.02) return;
    if (Math.abs(tick - this.paintedAt) >= 2) { this.paintedAt = tick; this.paint(); }
    context.beginPath();
    for (const { out, at, wide, late } of this.dashes) {
      if (late > this.strength * 1.3) continue;
      const angle = (at - (this.turned * 1.7) / out) * TURN, far = this.radius * out, dx = Math.sin(angle), dy = -Math.cos(angle) * SLANT;
      const x = this.x + Math.cos(angle) * far, y = this.y + Math.sin(angle) * far * SLANT;
      for (let i = 0; i < wide; i++) context.rect(Math.round(x + dx * i), Math.round(y + dy * i), 1, 1);
    }
    context.fillStyle = 'rgba(232, 245, 255, 0.92)';
    context.fill();
    drawPixels(context, this.picture, this.x - this.middle * PIXEL, this.y - this.down * PIXEL);
  }

  /** The spout's height, px, and half its width so far up it (0..1), and how far it leans there. */
  get spoutHigh() { return (SPOUT.high + this.radius * SPOUT.perRadius) * this.spout; }
  spoutHalf(up) { return this.radius * (SPOUT.foot + (SPOUT.top - SPOUT.foot) * up ** 1.4); }
  spoutLean(up) { return Math.sin(up * 4.4 + this.turned * 9) * 7 * up; }

  paintSpout() {
    const most = (SPOUT.high + this.radius * SPOUT.perRadius) / PIXEL, rx = this.spoutHalf(1) / PIXEL, middle = Math.ceil(rx * (1 + DOME.point)) + 6;
    this.tower ??= pixelPicture(2 * middle, Math.ceil(most + rx * (DOME.up + DOME.high * (1 + DOME.point) + SPOUT.flat)) + 6);
    const { pixels, width, height } = this.tower, foot = height - 2 - Math.ceil(rx * SPOUT.flat), high = this.spoutHigh / PIXEL, spin = this.turned * SPOUT.spin, { isFrozen } = this;
    const tone = (across, down) => patches[((down | 0) & 127) * 128 + ((across | 0) & 127)], topX = middle + this.spoutLean(1) / PIXEL, topY = foot - high;
    pixels.fill(0);
    // its open top: hollow behind the lip, and the water in it, a line winding to its middle
    for (let row = Math.max(0, Math.floor(topY - rx * (DOME.up + DOME.high * (1 + DOME.point)))); row < Math.min(height, topY + rx * SPOUT.flat); row++)
      for (let column = Math.max(0, Math.floor(topX - rx * (1 + DOME.point))); column < Math.min(width, topX + rx * (1 + DOME.point)); column++) {
        const dx = (column + 0.5 - topX) / rx, low = (row + 0.5 - topY) / rx, dy = (low + DOME.up) / DOME.high, out = Math.sqrt(dx * dx + dy * dy);
        let colour = dx * dx + (low / SPOUT.flat) ** 2 < 1 ? WATER.hollow : 0;
        if (out < 1 + DOME.point) {
          const turn = Math.atan2(dy, dx) / TURN, point = Math.abs(fraction((turn + this.turned * 3) * DOME.points) - 0.5) * 2;
          if (out < 1 || (dy < 0.3 && out < 1 + DOME.point * (point * 1.9 - 0.9) * (0.5 + hash(Math.floor((turn + this.turned * 3) * DOME.points), 1, 133)))) {
            const patch = tone(dx * rx * 3 + spin, dy * rx * 3.4), other = tone(dx * rx * 3.6 + 40, dy * rx * 4 + spin * 0.7);
            colour = isFrozen ? facetAt(dx * rx * PIXEL + 400, dy * rx * PIXEL, 0) : patch > 158 ? WATER.sky : fraction(out * DOME.winds - turn - this.turned * 5) < DOME.line ? WATER.line : other > 122 ? WATER.snow : WATER.light;
          }
        }
        if (colour) pixels[row * width + column] = colour;
      }
    // its trunk: bands of white and blue climbing as they go round, threads of white, the lip on top, foam at its foot
    for (let row = Math.max(0, Math.floor(topY)); row < height; row++) {
      const part = Math.min(1, Math.max(0, (foot - row) / Math.max(1, high))), half = this.spoutHalf(part) / PIXEL + Math.sin(part * 11 + this.turned * 26) * 1.3 * part, lean = this.spoutLean(part) / PIXEL;
      for (let column = Math.max(0, Math.ceil(middle + lean - half)); column < Math.min(width, middle + lean + half); column++) {
        const across = (column + 0.5 - middle - lean) / half, nearer = Math.sqrt(Math.max(0, 1 - across * across)), up = foot - row + nearer * half * SPOUT.flat;
        if (up < 0 || up > high) continue;
        const round = across * (1 + 0.45 * across * across) * half, climbed = up - round * SPOUT.climb - spin, patch = tone(round * 1.1 + up * 0.5 - spin * 0.4, climbed * 3), grain = hash(column, row, 134);
        const isThread = fraction((climbed + patch * 0.03) / SPOUT.threads) < 0.075 && hash(column >> 3, row >> 2, 135) < 0.8, isEdge = Math.abs(across) > 1 - 1.4 / half && hash(row >> 3, across > 0 ? 1 : 0, 136) < 0.55;
        pixels[row * width + column] = isFrozen ? facetAt(round * PIXEL, up * PIXEL, across > 0.3 ? 2 : 1) : up > high - 1.8 ? WATER.lip : isEdge ? WATER.edge
          : isThread || (up < 5 && patch + grain * 90 > 150) || grain > 0.985 ? WATER.lip : patch > 158 ? WATER.white : patch > 136 ? WATER.pale : patch > 106 ? WATER.steel : WATER.blue;
      }
    }
    this.tower.show();
    Object.assign(this, { towerMiddle: middle, towerFoot: foot });
  }

  drawSpout(context, tick) {
    if (this.spout < 0.03) return;
    if (!this.isSet && Math.abs(tick - (this.spoutAt ?? -9)) >= 2) { this.spoutAt = tick; this.paintSpout(); this.isSet = this.isFrozen; }
    drawPixels(context, this.tower, this.x - this.towerMiddle * PIXEL, this.y + this.deep * this.strength * 0.3 - this.towerFoot * PIXEL);
  }
}

/** The open water nearest a point, a certain way from it rather than another: clear of the platforms, over the deep. */
function openWaterNear({ plan }, x, y, room, toward) {
  for (let far = 0; far <= ROOM.far; far += ROOM.step)
    for (let way = 0; way < (far ? ROOM.ways : 1); way++) {
      const angle = toward + ((way % 2 ? 1 : -1) * Math.ceil(way / 2) * TURN) / ROOM.ways, atX = x + Math.cos(angle) * far, atY = y + Math.sin(angle) * far;
      if (deepAt(plan, atX, atY) < -room && plan.platforms.every(platform => roomBeside(platform, atX, atY) > room)) return { x: atX, y: atY };
    }
  return { x, y };
}

/** The low swirl that stays round a foe the engine holds (rkWhirlTrap): rings of dashes, wider the higher. part: 'floor' (behind it) or 'lip'. */
function drawCollar(context, x, y, radius, shown, frame, part) {
  if (shown <= 0.02) return;
  context.save();
  for (const [ring, colour] of ['rgba(92, 160, 236, 0.9)', 'rgba(176, 218, 252, 0.95)', 'rgba(250, 253, 255, 0.95)'].entries()) {
    const wide = radius * (0.8 + ring * 0.17) * shown, bits = 26 + ring * 4;
    context.beginPath();
    for (let i = 0; i < bits; i++) {
      const angle = ((i / bits) * TURN + frame * (0.09 + ring * 0.015)) % TURN, isNear = Math.sin(angle) >= 0;
      if (isNear === (part === 'lip') && (i * 7 + ring * 5) % 9 < 6) context.rect(Math.round(x + Math.cos(angle) * wide), Math.round(y - ring * 4 + Math.sin(angle) * wide * 0.42 + Math.sin(angle * 3 + frame * 0.1)), 3, 2);
    }
    context.fillStyle = colour;
    context.fill();
  }
  context.restore();
}

/** By how far up the spout the foe is, of its height, over the time from its rise to its fall. */
const CLIMB = [[0, 0], [0.45, 0.72], [1, 0.8]];

/**
 * Whirlpool, as a move of the engine's: a step a tick.
 * @param {import('/offline/js/pool.js').PoolArena} pool
 * @param {object} user
 * @param {object} foe
 * @param {object} move the Whirlpool it knows
 */
export function* whirlpool(pool, user, foe, move) {
  const { b, splashes, waves } = pool, { anims } = user.sp, isThere = () => !foe.fainted && !foe.hidden;
  user.face(Math.atan2(foe.y - user.y, foe.x - user.x));
  user.play(anims.RearUp ? 'RearUp' : 'Charge', { loop: true, speed: 0.6 });
  b.sfx('m8b_whirl_rear', 0.75, user.x, 1);
  for (let tick = 0; tick < TIMES.windUp; tick++) { user.face(Math.atan2(foe.y - user.y, foe.x - user.x)); yield; }

  const radius = Math.min(FUNNEL.most, FUNNEL.radius + foe.radius * FUNNEL.perRadius), aim = { x: foe.x, y: foe.y }, { x, y } = openWaterNear(pool, foe.x, foe.y, radius * ROOM.least, Math.atan2(foe.y - user.y, foe.x - user.x));
  const whirl = pool.addWave(new PoolWhirl(x, y, radius), user);
  const step = () => { whirl.turned += SPIN * (0.6 + 0.4 * whirl.strength); if (b.tick % 5 === 0) waves.press(x + random(-1, 1) * radius, y + random(-1, 1) * radius * SLANT, 12, 1.6); };
  const puff = () => { const angle = random(0, TURN); splashes.cloud(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius * SLANT, random(16, 30)); };
  user.play(anims.Strike ? 'Strike' : 'Attack', { speed: 1 });
  b.sfx('m8b_whirl_wave', 0.9, user.x, 1);
  b.sfx('splash', 0.55, x, 0.75);
  for (let tick = 1; tick <= TIMES.seek; tick++) { whirl.strength = (tick / TIMES.seek) * 0.35; step(); yield; }

  if (!isThere() || Math.hypot(foe.x - aim.x, foe.y - aim.y) > REACH + foe.radius) {
    b.miss(user, move);
    for (let tick = 0; tick < 16; tick++) { whirl.strength = Math.max(0, whirl.strength - 0.025); step(); yield; }
    return;
  }
  b.sfx('m8b_whirl_open', 1, x, 1);
  b.sfx('splash', 0.7, x, 0.85);
  const dealt = b.hit(user, foe, move, { frac: 1, kb: 0.3, kbAng: user.ang, hitstop: 8, shake: 0.5, punch: 0.12, fx: 'water', burst: false, impact: false });
  if (dealt != null && isThere()) globalThis.rkWhirlTrap?.(b, user, foe, drawCollar, Math.max(1, foe.radius / 16));
  b.loopStart('pool_whirl', 'm8b_whirl_loop', 0.7);
  user.play(anims.Sound ? 'Sound' : 'Charge', { loop: true, speed: 0.5 });

  // the foe is drawn in, circling, and then carried up the spout, circling
  const from = { x: foe.x, y: foe.y, z: foe.z, angle: Math.atan2((foe.y - y) / SLANT, foe.x - x), far: Math.hypot(foe.x - x, (foe.y - y) / SLANT) };
  let turn = from.angle;
  const carry = (far, z) => {
    if (!isThere()) return;
    turn += 0.16;
    Object.assign(foe, { x: x + Math.cos(turn) * far, y: y + Math.sin(turn) * far * SLANT, z, vz: 0, kvx: 0, kvy: 0 });
    foe.stagger = Math.max(foe.stagger, 10);
    foe.face(turn * 1.5);
  };
  for (let tick = 1; tick <= TIMES.open; tick++) {
    const part = tick / TIMES.open;
    whirl.strength = 0.35 + 0.65 * easeOut(part);
    carry(from.far + (radius * 0.45 - from.far) * part, from.z * (1 - part) + Math.sin(part * Math.PI) * 16 + 3);
    if (tick % 4 === 0) puff();
    step(); yield;
  }
  splashes.stand(TIMES.rise + TIMES.stand + TIMES.fall + TIMES.after + 60, y + radius * SLANT * 0.2, context => { if (pool.surfs.some(({ wave }) => wave === whirl)) whirl.drawSpout(context, b.tick); });
  b.sfx('m8b_whirl_wave', 1, x, 0.8);
  b.shakeAdd(0.3);
  const carried = TIMES.rise + TIMES.stand;
  for (let tick = 1; tick <= carried && !whirl.isFrozen; tick++) {
    whirl.spout = easeOut(Math.min(1, tick / TIMES.rise));
    const up = keyed(CLIMB, tick / carried);
    carry(radius * (0.45 - 0.27 * Math.min(1, tick / TIMES.rise)), whirl.spoutHigh * up + 4);
    if (tick % 6 === 0) { puff(); splashes.drops(x + whirl.spoutLean(1), y - whirl.spoutHigh, radius * 0.6, 5, 0.6); splashes.drops(x, y, radius * 0.5, 5, 0.9); }
    b.shakeAdd(0.02);
    step(); yield;
  }

  b.loopStop('pool_whirl');
  if (whirl.isFrozen) {   // it stands as a tower of ice with the foe in it, on a sheet of ice, then breaks
    const { x: heldX, y: heldY, z: heldZ } = foe;
    b.sfx('freeze', 1, x, 0.8);
    pool.field.freeze(x, y, radius * 0.9);
    for (let tick = 1; tick <= FROZEN.ticks; tick++) {
      whirl.strength = Math.max(0, whirl.strength - 0.12);
      if (isThere()) { Object.assign(foe, { x: heldX, y: heldY, z: heldZ, vz: 0, kvx: 0, kvy: 0 }); foe.stagger = Math.max(foe.stagger, 10); }
      yield;
    }
    b.sfx('m8b_whirl_close', 0.6, x, 1.5);
    b.sfx('freeze', 1, x, 1.3);
    b.shakeAdd(0.6);
    for (let i = 0; i < 70; i++) {
      const up = Math.random(), around = random(0, TURN), half = whirl.spoutHalf(up);
      b.fx.add({ x: x + Math.cos(around) * half, y: y + Math.sin(around) * half * 0.4, z: up * whirl.spoutHigh, vx: Math.cos(around) * random(0.6, 2.6), vy: Math.sin(around) * random(0.3, 1.2), vz: random(0, 2.4), grav: 0.17, life: 60, size: random(4, 9), rot: around, vrot: random(-0.2, 0.2), stops: ICE_CHIPS, shape: 'shard', add: false });
    }
    whirl.spout = 0;
  }
  b.sfx('m8b_whirl_close', 0.9, x, 1);
  b.sfx('splash', 0.8, x, 0.7);
  const out = Math.atan2(y - user.y, x - user.x), isIced = whirl.isFrozen;
  if (isThere()) Object.assign(foe, { kvx: Math.cos(out) * 2.4, kvy: Math.sin(out) * 2.4, vz: 0.6 });
  splashes.mist(x, y - whirl.spoutHigh * 0.5, radius * 0.7, 12);
  for (let tick = 1; tick <= TIMES.fall && whirl.spout; tick++) {
    const part = tick / TIMES.fall;
    whirl.spout = 1 - part * part;
    whirl.strength = 1 - part * 0.85;
    if (tick % 5 === 0) splashes.drops(x, y - whirl.spoutHigh * 0.6, radius * 0.6, 12, 1);
    step(); yield;
  }
  whirl.spout = 0;
  if (!isIced) { waves.drop(x, y, radius * 0.5, 6); splashes.drops(x, y, radius * 0.6, 24, 1.3); }
  user.play('Idle', { loop: true });
  for (let tick = 1; tick <= TIMES.after; tick++) { whirl.strength = isIced ? 0 : Math.max(0, 0.15 - tick * 0.02); step(); yield; }
}
