// Surf on the water arena, after the Pokémon Arena 2D trailer (Big Kid Nation), drawn anew here: the water swells under the Pokémon,
// its far edge breaks into a wall of white foam, and the wave runs through the pool with the Pokémon riding behind the foam; platforms
// it passes under lean up its front and down its back, and the foe is thrown up turning. Here every species' Surf is this one
// (pool-moves.js), but for the damage and the range, which stay its own.
// SurfWave is a hill in the water: how high it stands anywhere (pool.js lifts the platforms and the Pokémon by it) and its picture, the
// floor's pixels each raised by the water's height there, far to near, so that its near side shows and its far side is hidden.
import { DROPS } from '/offline/js/field-swim.js';
import { packed, PIXEL, pixelPicture } from '/offline/js/pool-pixels.js';
import { deepAt } from '/offline/js/pool-plan.js';

/** The hill's outline along its way, px before (-) and behind its front: where it begins, where it is highest, where it ends; first as a
 *  swell round the Pokémon (at `gap` behind the front), then as a running wave. */
const RUNNING = { lead: 38, crest: 18, back: 340 };
/** It is level round its top for this part of the way down its back and to its sides. */
const LEVEL_TOP = 0.4;
const SWELL_REACH = 84;
/** The front's ends trail its middle by this much, px. */
const BOW = 46;
/** How far it reaches to each side, and how high it stands, px: more for each px of the Pokémon's radius, and at most; the swell is this part as wide. */
const SIZE = { half: 128, halfPerRadius: 2.2, mostHalf: 250, high: 40, highPerRadius: 0.5, mostHigh: 72, swell: 0.5 };
/** The Pokémon rides this far behind the front, px, and more for each px of its radius. */
const RIDES = { behind: 46, perRadius: 0.55 };
/** Its times, ticks: the swell, the wave's front breaking, its fall at the end; its speed, px a tick; how far past the foe it runs, px. */
const TIMES = { swell: 38, breaking: 24, fall: 30, speed: 5.2, past: 135 };
/** The foe is swept along: how long, ticks, how fast, px a tick, how high it is thrown, px (less the bigger it is); one with a radius over `heavy` only rocks. */
const SWEEP = { ticks: 46, speed: 3.6, high: 58, highFor: 18, heavy: 36, thrown: 3 };
/** Pikachu surfs on a board, as in the anime: half its length and width beside the body's height, seen at the floor's slant, its colours. */
const ON_A_BOARD = new Set(['pikachu']);
/** (its picture is taken away with the wave: longer than any runs) */
const BOARD_TICKS = 600;
const BOARD = { long: 0.95, half: 0.24, slant: 0.62, layers: [{ colour: 'rgb(58, 34, 20)', grow: 1 }, { colour: 'rgb(246, 176, 62)', grow: 0 }], stripe: 'rgb(216, 58, 44)' };
/** The white water where the wave strikes the foe, px wide. */
const STRUCK_BURST = 84;
/** Painted anew every tick; on a device that takes longer over it, once in more: a tick for so many ms, at most this many. */
const REPAINT = { least: 1, msPerTick: 2, most: 4 };

/** What the wave is of. bands: its colours by how high it stands beside the wave's height, from its foot to its light top, each with that
 *  of the dashes on it; foam and the loose specks of it; drops: of the spray torn off it (as DROPS). */
const WATER = {
  bands: [
    { from: 0.02, plain: packed(20, 74, 172), dash: packed(13, 52, 138) },
    { from: 0.14, plain: packed(28, 96, 200), dash: packed(18, 68, 164) },
    { from: 0.28, plain: packed(44, 126, 228), dash: packed(26, 90, 194) },
    { from: 0.44, plain: packed(86, 168, 246), dash: packed(38, 112, 208) },
    { from: 0.6, plain: packed(134, 202, 255), dash: packed(66, 144, 222) },
  ],
  foam: packed(250, 253, 255), speck: packed(222, 240, 255), drops: DROPS.water,
};
const MUD = {
  bands: [
    { from: 0.02, plain: packed(66, 62, 70), dash: packed(46, 46, 62) },
    { from: 0.14, plain: packed(88, 68, 50), dash: packed(62, 48, 40) },
    { from: 0.28, plain: packed(118, 86, 54), dash: packed(84, 60, 40) },
    { from: 0.44, plain: packed(150, 112, 70), dash: packed(110, 78, 48) },
    { from: 0.6, plain: packed(182, 144, 96), dash: packed(138, 102, 64) },
  ],
  foam: packed(236, 220, 190), speck: packed(214, 190, 150), drops: [[0, [226, 204, 164], 1], [0.5, [160, 120, 76], 0.9], [1, [88, 64, 44], 0]],
};
/** The foam: how wide its wall is, and how far behind it loose white pixels reach, px. */
const FOAM_WALL = { from: -4, to: 25, loose: 84 };
/** A thin white line, broken by this many of 256 gaps, runs so far ahead of its foot, px. */
const AHEAD = { px: 7, gaps: 150 };
/** Down its back the water lies in steps, this many of them; their edges, this part of a step, are dark broken lines. */
const STEPS = 9;
const STEP_EDGE = 0.1;

/** Loose numbers 0..255 on a tile 128 px a side. */
const NOISE = Uint8Array.from({ length: 128 * 128 }, () => Math.random() * 256);

const smooth = part => part * part * (3 - 2 * part);
const dome = squared => (squared >= 1 ? 0 : smooth(Math.min(1, (1 - Math.sqrt(squared)) / (1 - LEVEL_TOP))));
/** How high the hill stands, 0 to 1: round, but a wave's front goes down straight. along: from its top down its back (+) or its front (-), 1
 *  at its foot; across: the same to its sides, squared; broken: how far it is a wave, 0..1. */
function levelAt(along, across, broken) {
  const round = dome(along * along + across);
  return along > 0 || !broken || along <= -1 ? round : round + (smooth(1 + along) * dome(across) - round) * broken;
}

export class SurfWave {
  /**
   * @param {object} from
   * @param {number} from.x where the Pokémon is, px
   * @param {number} from.y
   * @param {number} from.dx the wave's way, a unit
   * @param {number} from.dy
   * @param {number} from.radius the Pokémon's
   * @param {object} [from.of] what it is a wave of: WATER, MUD
   */
  constructor({ x, y, dx, dy, radius, of = WATER }) {
    Object.assign(this, { x, y, dx, dy, of });
    this.half = Math.min(SIZE.mostHalf, SIZE.half + radius * SIZE.halfPerRadius);
    this.high = Math.min(SIZE.mostHigh, SIZE.high + radius * SIZE.highPerRadius);
    this.gap = RIDES.behind + radius * RIDES.perRadius;   // (the rider's place behind the front)
    this.front = this.gap;    // how far its front is from where it began, px
    this.strength = 0;        // how much of its height stands, 0..1
    this.broken = 0;          // 0: a swell, 1: a wave with its wall of foam
    this.paintedAt = -9;
    this.repaintTicks = REPAINT.least;
    this.form();
  }

  /** Its outline for now: between the swell's and the running wave's. */
  form() {
    const mix = (a, b) => a + (b - a) * this.broken, { gap } = this;
    this.lead = mix(SWELL_REACH - gap, RUNNING.lead);
    this.crest = mix(gap, RUNNING.crest);
    this.back = mix(gap + SWELL_REACH, RUNNING.back);
    this.wide = this.half * mix(SIZE.swell, 1);
  }

  /** How high the water stands, 0 to 1. behind: px behind the front; aside: from its middle. */
  shape(behind, aside) {
    const { broken, lead, crest, back } = this, across = (aside / this.wide) ** 2, at = behind - BOW * broken * across - crest;
    return levelAt(at / (at > 0 ? back - crest : crest + lead), across, broken);
  }

  /** How far a point is behind its front and to the side of its way, px. */
  placeOf(x, y) {
    const fromX = x - this.x, fromY = y - this.y;
    return { behind: this.front - fromX * this.dx - fromY * this.dy, aside: fromY * this.dx - fromX * this.dy };
  }

  /** How high the water stands at a point, px. */
  heightAt(x, y) {
    const { behind, aside } = this.placeOf(x, y);
    return this.shape(behind, aside) * this.high * this.strength;
  }

  /** The place so far along its way and to the side of it. */
  spot(along, aside = 0) {
    return { x: this.x + this.dx * along - this.dy * aside, y: this.y + this.dy * along + this.dx * aside };
  }

  /** Its picture, PIXEL floor px a pixel: the floor's pixels, column by column from the far side to the near one, each raised by the water's
   *  height there. Where the water slopes towards you they come apart, and the darker water shows between them in broken lines. */
  paint(tick) {
    const { dx, dy, lead, back, wide, crest, broken, front, high, x: startX, y: startY, of: { bands, foam: foamColour, speck } } = this, rise = (high * this.strength) / PIXEL, bow = BOW * broken;
    // (the picture is as big as the running wave: from its corners)
    const alongX = Math.abs(dx), alongY = Math.abs(dy), long = RUNNING.lead + RUNNING.back + BOW + 2 * AHEAD.px;
    this.picture ??= pixelPicture(Math.ceil((alongX * long + alongY * 2 * this.half) / PIXEL) + 4, Math.ceil((alongY * long + alongX * 2 * this.half + high) / PIXEL) + 6);
    const { pixels, width, height } = this.picture, middle = this.spot(front - (back + bow - lead) / 2);
    const left = Math.round(middle.x / PIXEL - width / 2), top = Math.round((middle.y - high / 2) / PIXEL - height / 2), drift = (tick >> 2) * 41;
    this.left = left * PIXEL;
    this.top = top * PIXEL;
    const foam = broken * Math.min(1, this.strength * 1.6), wall = FOAM_WALL.to * foam, loose = 176 / (FOAM_WALL.loose * foam + 0.01), last = bands.length - 1;
    pixels.fill(0);
    for (let column = 0; column < width; column++) {
      const tileX = (left + column) & 127, fromX = (left + column + 0.5) * PIXEL - startX;
      let filled = -1;   // (down to this row)
      for (let row = 0; row < height; row++) {
        const fromY = (top + row + 0.5) * PIXEL - startY, aside = fromY * dx - fromX * dy, off = aside / wide, across = off * off, at = front - fromX * dx - fromY * dy - bow * across;
        const along = (at - crest) / (at > crest ? back - crest : crest + lead), level = across < 1 && along > -1 && along < 1 ? levelAt(along, across, broken) : 0;
        if (level < bands[0].from) {
          filled = row;
          if (broken === 1 && Math.abs(at + lead + AHEAD.px) < PIXEL * 0.6 && NOISE[((aside + 512) >> 3) * 5] > AHEAD.gaps) pixels[row * width + column] = speck;
          continue;
        }
        const raised = (row - level * rise + 0.5) | 0;
        if (raised <= filled) continue;
        const tileY = (top + row) & 127, grain = NOISE[tileY * 128 + tileX], live = NOISE[((tileY + drift) & 127) * 128 + ((tileX + drift * 3) & 127)];
        let band = 0, colour = 0;
        const shaded = level + (grain - 128) * 0.0001;
        while (band < last && shaded > bands[band + 1].from) band++;
        const { plain, dash } = bands[band];
        if (foam > 0 && at >= FOAM_WALL.from) {
          const behind = at - wall - (live & 7) + 3;
          if (behind < 0) { if (level > 0.05) colour = foamColour; } else if (live > 70 + behind * loose) colour = live & 1 ? foamColour : speck;
        }
        if (!colour) {
          // (loose white specks on it, and down its back the steps' edges: long dark lines, broken here and there)
          const step = level * STEPS;
          if (live > 253 && band > 1) colour = speck;
          else if (level < 0.9 && along > Math.abs(off) && step - (step | 0) < STEP_EDGE && NOISE[((aside + 512) >> 5) * 7 + (step | 0) * 31] > 80) colour = bands[band ? band - 1 : 0].dash;
          else colour = plain;
        }
        for (let between = filled + 1; between < raised; between++) if (between >= 0) pixels[between * width + column] = colour === foamColour ? foamColour : dash;
        pixels[raised * width + column] = colour;
        filled = raised;
      }
    }
    this.picture.show();
  }

  /** context: in floor px. */
  draw(context, tick) {
    if (this.strength < 0.02) return;
    if (Math.abs(tick - this.paintedAt) >= this.repaintTicks) {
      const from = performance.now();
      this.paintedAt = tick;
      this.paint(tick);
      this.repaintTicks = Math.max(REPAINT.least, Math.min(REPAINT.most, Math.round((performance.now() - from) / REPAINT.msPerTick)));
    }
    const { canvas, width, height } = this.picture;
    context.drawImage(canvas, this.left, this.top, width * PIXEL, height * PIXEL);
  }
}

const random = (from, to) => from + Math.random() * (to - from);
const easeOut = part => 1 - (1 - part) ** 3;

/**
 * Surf, as a move of the engine's: a step a tick.
 * @param {import('/offline/js/pool.js').PoolArena} pool
 * @param {object} user
 * @param {object} foe
 * @param {object} move the Surf it knows
 * @param {object} [of] what its wave is of: WATER, MUD
 */
export function* surf(pool, user, foe, move, of = WATER) {
  const { b, plan, waves } = pool, away = Math.hypot(foe.x - user.x, foe.y - user.y) || 1, dx = (foe.x - user.x) / away, dy = (foe.y - user.y) / away, angle = Math.atan2(dy, dx);
  const wave = pool.addWave(new SurfWave({ x: user.x, y: user.y, dx, dy, radius: user.radius, of }), user), { anims } = user.sp, loop = `surf${user.side}`;
  // (it ends out in the deep water; the wave itself runs on past the foe, to the pool's wall)
  let reach = away + TIMES.past - wave.gap;
  while (reach > 0 && deepAt(plan, wave.spot(reach).x, wave.spot(reach).y) > -user.radius * 0.6) reach -= 8;
  const ride = () => {
    const spot = wave.spot(Math.max(0, Math.min(reach, wave.front - wave.gap)));
    Object.assign(user, { x: spot.x, y: spot.y, z: Math.max(0, wave.heightAt(spot.x, spot.y) - 1), vz: 0 });
  };
  /** Spray torn off the foam, and the water behind it left in waves. */
  const spray = count => {
    for (let i = 0; i < count; i++) {
      const aside = random(-0.85, 0.85) * wave.wide, spot = wave.spot(wave.front - 4 - BOW * (aside / wave.wide) ** 2 * wave.broken, aside);
      if (pool.isAfloat(spot.x, spot.y)) b.fx.add({ ...spot, z: wave.heightAt(spot.x, spot.y) + 2, vx: dx * random(-1, 1.6), vy: dy * random(-1, 1.6), vz: random(1, 3.4), grav: 0.14, life: 34, size: random(1.2, 2.4), stops: of.drops, shape: 'px', add: false });
    }
  };
  const sweep = { left: 0, from: 0, high: SWEEP.high * Math.min(1, SWEEP.highFor / (foe.radius || SWEEP.highFor)), isHit: false };
  const sweepOn = () => {
    if (!sweep.left || foe.fainted || foe.hidden) return;
    const part = 1 - --sweep.left / SWEEP.ticks;
    foe.x = Math.max(b.bounds.minX, Math.min(b.bounds.maxX, foe.x + dx * SWEEP.speed));
    foe.y = Math.max(b.bounds.minY, Math.min(b.bounds.maxY, foe.y + dy * SWEEP.speed));
    foe.z = sweep.from * (1 - part) + Math.sin(Math.min(1, part * 1.12) * Math.PI * 0.9) * sweep.high + 6;
    foe.vz = 0;
    foe.stagger = Math.max(foe.stagger, 10);
    foe.tilt = foe.radius > SWEEP.heavy ? Math.sin(part * Math.PI * 3) * 0.35 : (dx < 0 ? -1 : 1) * part * Math.PI * 2;
    if (!sweep.left) Object.assign(foe, { tilt: 0, vz: -1, kvx: dx * SWEEP.thrown, kvy: dy * SWEEP.thrown });
  };

  user.face(angle);
  user.play(anims.Sound ? 'Sound' : anims.RearUp ? 'RearUp' : 'Charge', { holdFrom: 3, holdTo: 9 });
  b.sfx('wave', 0.8, user.x, 0.6);
  b.sfx('water_charge', 0.9, user.x, 0.5);
  for (let tick = 1; tick <= TIMES.swell; tick++) {
    wave.strength = easeOut(tick / TIMES.swell) * 0.8;
    ride();
    if (tick % 6 === 0) waves.press(user.x + random(-30, 30), user.y + random(-20, 20), 16, -2);
    b.shakeAdd(0.02);
    yield;
  }

  if (ON_A_BOARD.has(user.rkKey)) pool.splashes.stand(BOARD_TICKS, () => user.y - 0.5, context => { if (user.z > 1 && pool.surfs.some(surfed => surfed.wave === wave)) drawBoard(context, user, dx, dy); });
  user.ghost = true;
  user.play('Attack');
  user.freezeFrame = 5;
  b.loopStart(loop, 'water_loop', 0.9, user.x);
  b.sfx('wave', 1, user.x, 0.75);
  b.sfx('splash', 1, user.x, 0.6);
  b.threat(user, foe, 'beam');
  for (let tick = 1; wave.front < away + TIMES.past; tick++) {
    wave.broken = Math.min(1, tick / TIMES.breaking);
    wave.strength = 0.8 + 0.2 * wave.broken;
    wave.form();
    wave.front += TIMES.speed * Math.min(1, 0.35 + tick / 20);
    ride();
    spray(5);
    if (tick % 5 === 0) { const spot = wave.spot(wave.front - 60, random(-0.8, 0.8) * wave.wide); waves.press(spot.x, spot.y, 26, 3); }
    b.shakeAdd(0.05);
    const { behind, aside } = wave.placeOf(foe.x, foe.y), height = wave.heightAt(foe.x, foe.y);
    if (!sweep.isHit && !foe.hidden && !foe.underground && behind > -4 && behind < wave.back && Math.abs(aside) < wave.wide * 0.96 && foe.z < height + 8) {
      Object.assign(sweep, { isHit: true, left: SWEEP.ticks, from: height });
      b.hit(user, foe, move, { frac: 1, kb: 2, kbAng: angle, hitstop: 12, shake: 1, punch: 0.24, fx: 'water' });
      b.sfx('splash', 1, foe.x, 0.5);
      pool.splashes.burst(foe.x, foe.y - height, dx, dy, STRUCK_BURST);
      pool.splashes.drops(foe.x, foe.y - height * 0.5, foe.radius * 1.6, 26, 1.3);
    }
    sweepOn();
    yield;
  }

  b.loopStop(loop);
  b.sfx('explosion', 0.9, user.x, 0.6);
  b.sfx('splash', 1, user.x, 0.45);
  b.shakeAdd(0.8);
  for (const part of [-0.7, -0.35, 0, 0.35, 0.7]) {
    const spot = wave.spot(wave.front - 10 - BOW * part * part, part * wave.wide);
    if (!pool.isAfloat(spot.x, spot.y)) continue;
    pool.splashes.drops(spot.x, spot.y, 34, 14, 1.4);
    pool.splashes.mist(spot.x, spot.y - 10, 34, 5);
    waves.press(spot.x, spot.y, 34, 4);
  }
  for (let tick = 1; tick <= TIMES.fall; tick++) {
    wave.strength = 1 - easeOut(tick / TIMES.fall);
    wave.front += TIMES.speed * 0.5 * (1 - tick / TIMES.fall);
    ride();
    sweepOn();
    yield;
  }
  Object.assign(user, { ghost: false, freezeFrame: null, z: 0 });
  user.release();
  if (!sweep.isHit) b.miss(user, move);
  while (sweep.left) { sweepOn(); yield; }
  for (let tick = 0; tick < 12; tick++) yield;
}

/** Muddy Water: the same wave, of mud. */
export const muddyWater = (pool, user, foe, move) => surf(pool, user, foe, move, MUD);

/** A surfboard under a small rider's feet, pointing the wave's way. */
function drawBoard(context, { x, y, z, bodyH }, dx, dy) {
  const long = bodyH * BOARD.long, half = bodyH * BOARD.half;
  context.translate(x, y - z);
  context.rotate(Math.atan2(dy * BOARD.slant, dx));
  for (const { colour, grow } of BOARD.layers) {
    context.beginPath();
    context.ellipse(0, 0, long + grow, half + grow, 0, 0, Math.PI * 2);
    context.fillStyle = colour;
    context.fill();
  }
  context.fillStyle = BOARD.stripe;
  context.fillRect(-long * 0.92, -0.6, long * 1.84, 1.2);
}
