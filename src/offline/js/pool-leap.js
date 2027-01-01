// How Lugia comes out on the water arena, after the second film (its way up out of the sea to Articuno, Zapdos and Moltres) and Pokémon
// Journeys (the twist of water it throws off), drawn anew here: its ball's light goes down into the water, its shape swims off under
// the surface, sweeps its wings back and rolls, rings of water winding round it; a funnel opens where it is coming up, and a twisted column
// of water breaks out of that; high up in it Lugia throws its wings open, and the column is torn to pieces.
// One of the entries of pool-entry.js: the engine steps it, and the battle stands still meanwhile (engine patches 37 and 48).
import { deepAt, roomBeside } from '/offline/js/pool-plan.js';
import { ballLight } from '/offline/js/pool-light.js';
import { PIXEL } from '/offline/js/pool-pixels.js';
import { WaterTwist } from '/offline/js/pool-twist.js';
import { PoolWhirl } from '/offline/js/pool-whirl.js';

/** The floor is seen at a slant: what lies in the water is this much shorter up and down; a body in it, which is round, a little less. */
const SLANT = 0.62;
const BODY_SLANT = 0.74;
/** Its times, ticks from the ball's opening on. */
const TIMES = {
  shape: [5, 18],     // its shape grows in the light
  own: [14, 28],      // the light leaves it
  off: 22,            // it swims off
  spins: [36, 54],    // it begins to roll, and the water round it with it
  whirls: [72, 92],   // the water turns where it is coming up: a funnel opens
  home: 86,           // it is back where it began,
  sinks: [84, 92],    // and goes down into the funnel's eye
  breaks: 94,         // the column breaks out of the water
  up: 110,            // and stands
  swells: 116,        // it swells where Lugia is
  opens: 130,         // Lugia throws its wings open
  falls: 156,         // the last of the column is down
  over: 174,          // Lugia flies as it does in the battle
};

/** Its way under the water: round the ball it came from, though that may be so much worse than another round; or one of so great a radius
 *  beside its height, tried in so many ways. How clear of the platforms it keeps, beside its height, and how far from the deep water's edge,
 *  px. It had better come home swimming away from you, by so much. */
const ROUND = { own: 0.4, radius: 0.82, ways: 16, clear: 0.34, margin: 46, looks: 24, upward: 3 };
/** Its shape down there: how big it is drawn, near the surface and deep down; its colours: the light's, then those of the water over it. */
const SHAPE = { near: 0.95, deep: 0.84, light: [226, 243, 255, 0.95], water: [20, 84, 168, 0.46] };
/** The water that turns round it there, beside its height: from so far before its middle, how long, and half how wide; how long its nose is,
 *  and how much of its width is left at its tail; behind its middle, streaks: from where on, and from which part of the length on they thin
 *  out; round it, rings: how many, over which part of the length, how flat they are seen, how wide, px. */
const DRILL = { ahead: 0.42, long: 2.1, half: 0.27, nose: 0.45, tail: 0.3, streaks: 0.66, thins: 0.24, rings: 8, ringed: 0.5, flat: 0.3, wide: 4, room: 1.5 };
/** It rolls about itself, turns a tick: its body, seen from above, narrows so far as it turns on its side; its wings are folded back, so narrow. */
const ROLL = { turns: 0.03, narrow: 0.36, folded: 0.8 };
/** Its wake on the water, as one of a radius so great beside its height leaves it. */
const WAKE = 0.24;
/** The funnel: its radius beside half the column's width, how far it opens, and how deep in it the column's foot stands. */
const FUNNEL = { radius: 1.9, open: 0.8, foot: 0.5 };
/** The column, beside its height: how high it is, half how wide at its foot; how much narrower it is at its top, how its tip is rounded, how its
 *  foot spreads. It breaks out as a dome, so much broader, and takes so many ticks to lose that shape. */
const COLUMN = { high: 2.3, half: 0.5, narrows: 0.64, tip: 0.13, foot: 0.12, spreads: 0.4, sways: 0.14, broad: 0.3, forms: 8 };
/** Where in it Lugia is, of its height, how far it swells there, and how much of the water before it hides it at first. */
const INSIDE = { at: 0.62, swells: 0.7, over: 0.22, veil: 0.75 };
/** The spray it throws up as it breaks out: drops and clouds; then a cloud every so many ticks at its foot: how far out and how big, beside half its width; how long each lasts, ticks. */
const SPRAY = { drops: 90, clouds: 14, every: 4, out: 1.35, size: [0.28, 0.55], life: 40 };
/** The column's rings of water: how far apart beside half its width, px more; how far out; how wide; how far one climbs in a round; how far round one goes. */
const RINGS = { apart: 1.5, more: 14, out: 1.22, clear: 6, wide: 0.12, least: 6, climbs: 2.8, long: 0.95, turns: 0.41 };
/** How fast it turns, turns a tick, how fast its rings climb, rings a tick, and its streaks, px a tick. */
const SPIN = { turns: 0.042, climbs: 0.075, streaks: 6 };

/** Torn off, its water flies away in crescents: their colours; how far out they go beside the column's half width, how far round each goes, how wide it is, px, how fast they turn on. */
const TORN = { tones: ['white', 'navy', 'white', 'sky', 'azure', 'sky', 'azure', 'white', 'navy', 'white'], out: [1.5, 3.6], long: 0.44, wide: 30, turns: 0.02, ticks: 24 };
/** The light behind it as it throws its wings open, and round its outline: how long, ticks, how wide, px. */
const LIGHT = { burst: 12, reach: 1.5, aura: 44, wide: 9, colour: '92, 205, 255' };
/** Bubbles behind it in the water: how long each lasts, ticks, and how many come each tick. */
const BUBBLES = { life: 34, each: 3 };

/** Its poses. Each names a sheet of its own, and how far under the body's middle the sheet's anchor lies, sheet px.
 *  In the water, seen from above: with its wings spread, a few beats of them, then swept back: from its back, and from below as it rolls. */
const SPREAD = { name: 'Howl', under: 22, row: 4, frames: [1, 2, 3, 2], ticks: 5 }, SWEPT = { name: 'RiseSpin', under: 20, row: 4, back: 0, belly: 4 };
/** In the column it turns about itself with its wings folded round it, so many frames a tick, and faces its foe as they open. (The row's
 *  frames 1 to 8 are the eight ways it can face, in the order of the sheets' rows, the last towards you.) */
const TURNS = { name: 'RiseSpin', under: 33, row: 1, frames: 8, speed: 0.75 };
/** In the air, facing its foe, each until so many ticks after its wings open: thrown open with a roar, beating, and spread: the sheet's frame. */
const AIRS = [[15, 'Howl', 21, 1], [22, 'Howl', 21, 2], [29, 'Howl', 21, 3], [Infinity, 'Howl', 22, 4]];
/** It comes down again until its middle is so high, beside its height. */
const CRUISE = 0.95;

const TURN = Math.PI * 2;
const clamp01 = value => Math.min(1, Math.max(0, value));
/** How far along the way from one time to another it is, 0..1. */
const between = ([from, to], time) => clamp01((time - from) / (to - from));
const easeOut = part => 1 - (1 - part) ** 3;
/** The sheets' row for the way it faces, radians: 0 towards you, then on to your right. */
const rowOf = way => (Math.round((Math.PI / 2 - way) / (Math.PI / 4)) + 8) % 8;
const random = (from, to) => from + Math.random() * (to - from);

/** A round under the water that begins and ends at a place: round the ball beside it, or else the one with the most deep water, clear of the platforms. */
function roundFrom({ plan }, x, y, tall) {
  const away = ({ x: ballX, y: ballY }) => Math.hypot(ballX - x, (ballY - y) / SLANT), ball = plan.platforms.filter(({ kind }) => kind === 'ball').sort((a, b) => away(a) - away(b))[0], small = tall * ROUND.radius;
  const rounds = Array.from({ length: ROUND.ways }, (_, way) => (way / ROUND.ways) * TURN).map(from => ({ x: x - Math.cos(from) * small, y: y - Math.sin(from) * small * SLANT, radius: small, from, weight: 1 }));
  rounds.push({ x: ball.x, y: ball.y, radius: away(ball), from: Math.atan2((y - ball.y) / SLANT, x - ball.x), weight: ROUND.own });
  let best = null, most = -Infinity;
  for (const round of rounds)
    for (const turn of [1, -1]) {
      let worth = -ROUND.upward * turn * Math.cos(round.from);
      for (let i = 0; i < ROUND.looks; i++) {
        const angle = (i / ROUND.looks) * TURN, atX = round.x + Math.cos(angle) * round.radius, atY = round.y + Math.sin(angle) * round.radius * SLANT;
        worth += round.weight * (Math.min(0, -deepAt(plan, atX, atY) - ROUND.margin) + Math.min(0, ...plan.platforms.map(platform => roomBeside(platform, atX, atY) - tall * ROUND.clear)));
      }
      if (worth > most) { most = worth; best = { ...round, turn, long: TURN * round.radius }; }
    }
  return best;
}

export class LugiaLeap {
  /**
   * @param {import('/offline/js/pool.js').PoolArena} pool
   * @param {object} lugia
   * @param {{ x: number, y: number, z: number }} ball where it has opened, over the place
   */
  constructor(pool, lugia, ball) {
    const { x, y } = ball, tall = lugia.bodyH;
    Object.assign(this, { pool, b: pool.b, lugia, ball, x, y, tall, time: 0, turned: 0, climbed: 0, bubbles: [], torn: null });
    this.round = roundFrom(pool, x, y, tall);
    this.high = tall * COLUMN.high;
    this.half = tall * COLUMN.half;
    this.whirl = new PoolWhirl(x, y, this.half * FUNNEL.radius);
    const { radius } = this.round, room = tall * DRILL.half * DRILL.room + 12;
    this.drill = new WaterTwist(2 * (radius + room), 2 * (radius * SLANT + room));
    this.drillX = radius + room; this.drillY = radius * SLANT + room;   // (the round's middle, in its picture)
    const wide = this.half * TORN.out[1] * 1.15 + TORN.wide;
    this.column = new WaterTwist(2 * wide, this.high * 1.25 + this.half * 1.3);
    this.columnX = wide; this.columnY = this.high * 1.25;   // (the middle of its foot, in its picture)
    this.scratch = document.createElement('canvas');
    this.swimmer = { radius: tall * WAKE };   // (what leaves its wake)
  }

  /** Its whole way out, a step a tick. */
  *run() {
    const { b, pool, lugia, ball, x, y, tall } = this, { sunk, splashes } = pool;
    const drawSunk = context => { this.drawSunk(context); return this.time < TIMES.breaks && !this.isOver; };
    b.pbFieldHolds = true;
    pool.field.breakIce(x, y, this.half);
    ballLight(pool, ball, tall * 0.85, TIMES.own[1]);
    sunk.add(drawSunk);
    this.look(this.round.x, this.round.y, this.round.radius + tall * 0.1, this.round.radius * SLANT);
    while (this.time < TIMES.breaks) { this.swim(); yield; this.time++; }

    this.breakOut();
    const shown = [[-1, 'back'], [1, 'front']].map(([nearer, part]) => splashes.visual({ layer: 'depth', owner: 'arena', y: () => y + nearer, draw: context => this.drawColumn(context, part) }));
    while (this.time < TIMES.opens) { this.rise(); yield; this.time++; }

    yield 'out';
    const action = (function* (leap) { while (!leap.isOver) yield; })(this);   // (the engine leaves one that acts alone)
    Object.assign(lugia, { action, actionIsMove: true, actionSerial: (lugia.actionSerial || 0) + 1, scripted: true, ghost: true });
    shown.push(splashes.visual({ layer: 'depth', owner: 'arena', y: () => lugia.y - 0.4, draw: context => this.drawLight(context) }));
    this.open();
    for (; this.time < TIMES.over; this.time++) { this.fly(); yield; }
    this.isOver = true;
    for (const visual of shown) visual.dead = true;
    Object.assign(lugia, { scripted: false, ghost: false, freezeFrame: null, pbEntryView: null });
    if (b.pbSendOut?.stage === 'send') this.look(lugia.x, y - this.height, tall * 0.8, tall * 0.55);   // (the show's close-up, with room for its wings)
    if (lugia.flies) lugia.setFlying(true);
    b.pbFieldHolds = false;
  }

  /** The camera shows a box of the arena: its middle, half its width and height. */
  look(x, y, aside, up) {
    this.lugia.pbEntryView = { x0: x - aside, x1: x + aside, y0: y - up, y1: y + up };
  }

  // ---------- under the water ----------

  /** How far round it has swum, px. */
  get swum() { return this.round.long * between([TIMES.off, TIMES.home], this.time) ** 1.5; }

  /** The place so far round it, and how far a picture of it with its head up is turned to look ahead there. */
  along(far) {
    const { round } = this, angle = round.from + (round.turn * far) / round.radius;
    return [round.x + Math.cos(angle) * round.radius, round.y + Math.sin(angle) * round.radius * SLANT, round.turn > 0 ? angle + Math.PI : angle];
  }

  swim() {
    const { b, pool, time, tall, x, y, whirl } = this, { traces, waves } = pool, [atX, atY] = this.along(this.swum), spinning = between(TIMES.spins, time);
    this.turned += SPIN.turns * spinning;
    this.climbed += SPIN.streaks * spinning;
    if (time === TIMES.off) b.sfx('water_charge', 0.6, x, 0.8);
    if (time === TIMES.spins[0]) b.loopStart?.('pool-twist', 'm8b_whirl_loop', 0.6);
    if (time === TIMES.home - 4) b.sfx('dbv4b_surf_heave', 0.8, x, 0.9);
    if (time > TIMES.off && time < TIMES.sinks[0]) {
      traces.wake(Object.assign(this.swimmer, { x: atX, y: atY }));
      if (time % 2 === 0) waves?.press(atX, atY, tall * 0.2, 1 + spinning);
      for (let i = 0; i < BUBBLES.each; i++) {
        const [backX, backY] = this.along(Math.max(0, this.swum - random(0.3, 1.2) * tall));
        this.bubbles.push({ x: backX + random(-0.2, 0.2) * tall, y: backY + random(-0.14, 0.14) * tall, size: Math.random() < 0.75 ? PIXEL : 2 * PIXEL, bornAt: time });
      }
    }
    if (time === TIMES.whirls[0]) pool.addWave(whirl, this.lugia);
    if (time >= TIMES.whirls[0]) this.turnWhirl(FUNNEL.open * between(TIMES.whirls, time));
    if (time >= TIMES.home) { this.lookUp(); b.shakeAdd(0.03); }   // (the camera is there before it)
    if (spinning > 0) this.windDrill();
  }

  /** The funnel turns, and opens so far. */
  turnWhirl(open) {
    const { whirl, pool: { b, waves }, x, y } = this;
    whirl.strength = open;
    whirl.turned += SPIN.turns * (0.3 + 0.4 * open);
    if (b.tick % 5 === 0) waves?.press(x + random(-1, 1) * whirl.radius, y + random(-1, 1) * whirl.radius * SLANT, 12, 1.6);
  }

  /** Half how wide the water round it is, so far from its tip, px. */
  drillHalf(far) {
    const { tall } = this, nose = Math.min(1, far / (tall * DRILL.nose)), tail = 1 - (1 - DRILL.tail) * between([DRILL.nose, DRILL.long], far / tall);
    return tall * DRILL.half * between(TIMES.spins, this.time) ** 0.7 * Math.sqrt(nose * (2 - nose)) * tail;
  }

  windDrill() {
    const { drill, drillX, drillY, round, swum, tall } = this, long = tall * DRILL.long, rings = [];
    drill.along(long, far => { const [x, y] = this.along(swum + tall * DRILL.ahead - far); return [x - round.x + drillX, y - round.y + drillY, this.drillHalf(far)]; });
    for (let i = 0; i < DRILL.rings; i++) {   // (each runs back along it, and begins at its nose again)
      const part = ((i + this.time * SPIN.climbs) % DRILL.rings) / DRILL.rings;
      rings.push({ at: part * long * DRILL.ringed, climb: tall * 0.06, radius: half => half, flat: DRILL.flat, from: (i * RINGS.turns + this.turned) % 1, long: RINGS.long, wide: DRILL.wide, seed: i + 1 });
    }
    drill.paint({ look: 'under', climbed: -this.climbed, rings, thins: DRILL.thins, gone: tall * DRILL.streaks });
  }

  /** What is seen of it in the water. context: in floor px. */
  drawSunk(context) {
    const { time, tall, round, drill, bubbles } = this, spinning = between(TIMES.spins, time), [x, y, turn] = this.along(this.swum), sinks = between(TIMES.sinks, time);
    const grown = easeOut(between(TIMES.shape, time)), deep = between([TIMES.off, TIMES.spins[1]], time), shown = grown * (1 - sinks);
    const drawDrill = ({ canvas, width, height }) => {
      if (!spinning || !drill.line) return;
      context.save();
      context.globalAlpha = Math.min(1, spinning * 1.4) * (1 - sinks);
      context.imageSmoothingEnabled = false;
      context.drawImage(canvas, round.x - this.drillX, round.y - this.drillY, width * PIXEL, height * PIXEL);
      context.restore();
    };
    drawDrill(drill.back);
    if (shown > 0.02) {
      const own = between(TIMES.own, time), tint = SHAPE.light.map((value, i) => value + (SHAPE.water[i] - value) * own);
      const isSpread = time < TIMES.off + 2, { name, under, row } = isSpread ? SPREAD : SWEPT, roll = Math.cos(Math.max(0, time - TIMES.spins[0]) * ROLL.turns * TURN);
      const frame = isSpread ? SPREAD.frames[Math.floor(time / SPREAD.ticks) % SPREAD.frames.length] : roll < 0 ? SWEPT.belly : SWEPT.back, narrow = isSpread ? 1 : (1 - (1 - ROLL.folded) * spinning) * (ROLL.narrow + (1 - ROLL.narrow) * Math.abs(roll));
      this.drawPose(context, name, frame, row, x, y, { under, turn, narrow, slant: BODY_SLANT, scale: (0.3 + 0.7 * grown) * (SHAPE.near + (SHAPE.deep - SHAPE.near) * deep) * (1 - 0.5 * sinks), tint, alpha: Math.min(1, shown * 1.3) });
    }
    drawDrill(drill.front);
    context.save();
    for (const { x: atX, y: atY, size, bornAt } of bubbles) {
      const part = (time - bornAt) / BUBBLES.life;
      if (part >= 1) continue;
      context.globalAlpha = 0.85 * (1 - part);
      context.fillStyle = size > PIXEL ? 'rgb(170, 220, 244)' : 'rgb(226, 244, 255)';
      context.fillRect(Math.round(atX), Math.round(atY - part * tall * 0.06), size, size);
    }
    context.restore();
  }

  // ---------- the column ----------

  breakOut() {
    const { b, pool, lugia: { opp }, x, y, half } = this, { splashes, waves } = pool;
    this.way = Math.atan2(opp.y - y, opp.x - x);   // (its foe, or where that will come out)
    splashes.flash(x, y, half);
    splashes.drops(x, y, half * 1.4, SPRAY.drops, 1.6);
    for (let i = 0; i < SPRAY.clouds; i++) this.puff();
    waves?.drop(x, y, half * 1.1, 8);
    b.sfx('rb9_water_crash', 1, x);
    b.sfx('m8_pump_burst', 0.8, x, 0.85);
    b.sfx('dbmb_wave_slam', 0.7, x);
    b.shakeAdd(0.6);
  }

  /** A cloud of spray somewhere round the column's foot. */
  puff() {
    const { pool: { splashes }, x, y, half } = this, angle = random(0, TURN);
    splashes.cloud(x + Math.cos(angle) * half * SPRAY.out, y + Math.sin(angle) * half * SPRAY.out * SLANT, random(...SPRAY.size) * half, SPRAY.life);
  }

  /** How much of a dome it still is, 1 to 0; how high it stands now, px; and how far it swells round Lugia, 0..1. */
  get domed() { return 1 - between([TIMES.breaks, TIMES.breaks + COLUMN.forms], this.time); }
  get standing() { return this.high * easeOut(between([TIMES.breaks - 1, TIMES.up], this.time)); }
  get swelling() { return easeOut(between([TIMES.swells, TIMES.opens], this.time)); }

  /** Half how wide it is so far up it, of its height (0..1), px. */
  columnHalf(up) {
    const { half, domed } = this, rounded = COLUMN.tip + (1 - COLUMN.tip) * domed, tip = clamp01((up - 1 + rounded) / rounded), foot = Math.max(0, 1 - up / COLUMN.foot), swell = INSIDE.swells * this.swelling * Math.exp(-(((up - INSIDE.at) / INSIDE.over) ** 2));
    const splayed = this.torn ? 0.5 * between([TIMES.opens, TIMES.falls], this.time) * up : 0, straight = (1 - COLUMN.narrows * up * (1 - domed)) * (1 + COLUMN.broad * domed);
    return half * ((straight + swell) * (1 - tip ** 2.4) ** (1 / 2.4) + COLUMN.spreads * foot * foot * (1 - domed) + splayed);
  }

  /** Its line leans and sways: how far aside it is so far up, px. */
  leanAt(up) { return this.half * COLUMN.sways * 2 * Math.sin(up * 2.4 + this.time * 0.09) * up; }

  /** The camera shows all of the column but its foot, which is below the box, where the name will stand. */
  lookUp() { this.look(this.x, this.y - this.high * 0.6, this.half * 2.2, this.high * 0.44); }

  rise() {
    const { b, pool, time, x, y, half } = this, { splashes, waves } = pool, { standing } = this;
    this.turned += SPIN.turns;
    this.climbed += SPIN.streaks;
    this.turnWhirl(FUNNEL.open);
    this.lookUp();
    if (time % SPRAY.every === 0) this.puff();
    if (time % 3 === 0) splashes.drops(x, y, half * 1.3, 5, 1.1);
    if (time % 4 === 0) waves?.press(x + random(-1, 1) * half * 1.5, y + random(-1, 1) * half, half * 0.35, 2);
    b.shakeAdd(0.02);
    if (time === TIMES.swells) b.sfx('hh39a_water_rise', 0.8, x);
    this.wind(standing, this.ringsUp(standing));
  }

  /** Its rings now: each begins at its foot and climbs, closer together the narrower it gets. */
  ringsUp(standing) {
    const rings = [], climbing = (this.time - TIMES.breaks) * SPIN.climbs * 1.6 + 4;
    let up = 0, last = 0;
    for (let age = climbing % 1, which = Math.floor(climbing); up < standing && which >= 0; age += 1, which--) {
      for (; last < age; last += 0.25) up += (this.columnHalf(up / standing) * RINGS.apart + RINGS.more) * 0.25;
      const half = this.columnHalf(Math.min(0.9, up / standing)), left = standing - up;
      if (left < 6) break;
      rings.push({ at: left - half * RINGS.climbs * 0.5, climb: half * RINGS.climbs, radius: wide => wide * RINGS.out + RINGS.clear, from: (which * RINGS.turns + this.turned) % 1, long: RINGS.long, wide: (RINGS.least + half * RINGS.wide) * Math.min(1, left / 40), seed: (which % 97) + 1 });
    }
    return rings;
  }

  /** Paints it so high, with its rings. */
  wind(standing, rings, gone = 0, falling = 0) {
    const { column, columnX, columnY } = this;
    column.along(standing, far => { const up = 1 - far / standing; return [columnX + this.leanAt(up), columnY - up * standing, this.columnHalf(up)]; });
    column.paint({ look: 'over', climbed: this.climbed, rings, gone, falling });
  }

  /** @param {'back'|'front'} part of it: behind Lugia, or before it. */
  drawColumn(context, part) {
    const { x, column, columnX, columnY, whirl } = this, y = this.y + whirl.deep * whirl.strength * FUNNEL.foot, { canvas, width, height } = column[part];
    if (this.time >= TIMES.falls || !column.line) return;
    const draw = () => context.drawImage(canvas, Math.round(x - columnX), Math.round(y - columnY), width * PIXEL, height * PIXEL);
    draw();
    if (part === 'back' && this.swelling > 0 && !this.torn) {
      this.drawInside(context);
      context.globalAlpha = INSIDE.veil * (1 - this.swelling);   // (the water before it)
      draw();
      context.globalAlpha = 1;
    }
  }

  /** Where Lugia's middle is in the column, over the water, px. */
  get middle() { return this.high * INSIDE.at; }

  /** Lugia seen through the water, turning with its wings folded round it. */
  drawInside(context) {
    const { x, y, time, swelling } = this, { name, under, row, frames, speed } = TURNS, turned = Math.floor((time - TIMES.opens) * speed) + rowOf(this.way) - 1;
    this.drawPose(context, name, 1 + ((turned % frames) + frames) % frames, row, x + this.leanAt(INSIDE.at), y - this.middle, { under, tint: [52, 150, 212, 0.62 - 0.3 * swelling], alpha: Math.min(1, 1.4 * swelling) });
  }

  // ---------- Lugia ----------

  /**
   * One frame of its sheets, by its middle.
   * @param {CanvasRenderingContext2D} context
   * @param {string} name the pose
   * @param {{ under: number, turn?: number, narrow?: number, slant?: number, scale?: number, tint: number[], alpha: number }} how under: how far its
   *   middle is over the sheet's anchor, sheet px; turn: radians; narrow: how wide it is, beside the sheet's; tint: red, green, blue and how much of it
   */
  drawPose(context, name, frame, row, x, y, { under, turn = 0, narrow = 1, slant = 1, scale = 1, tint, alpha }) {
    const { scratch, lugia } = this, pose = lugia.sp.anims[name];
    if (!pose) return;
    const { sheet, w, h } = pose, anchor = pose.shad?.[row]?.[frame]?.centroid ?? { x: w / 2, y: h / 2 + under }, size = lugia.scale * scale;
    if (scratch.width < w || scratch.height < h) { scratch.width = Math.max(scratch.width, w); scratch.height = Math.max(scratch.height, h); }
    const inner = scratch.getContext('2d'), [r, g, b, much] = tint;
    inner.clearRect(0, 0, scratch.width, scratch.height);
    inner.drawImage(sheet, frame * w, row * h, w, h, 0, 0, w, h);
    inner.globalCompositeOperation = 'source-atop';
    inner.fillStyle = `rgba(${r}, ${g}, ${b}, ${much})`;
    inner.fillRect(0, 0, w, h);
    inner.globalCompositeOperation = 'source-over';
    context.save();
    context.imageSmoothingEnabled = false;
    context.globalAlpha = alpha;
    context.translate(x, y);
    context.scale(1, slant);
    if (turn) context.rotate(turn);
    context.scale(size * narrow, size);
    context.drawImage(scratch, 0, 0, w, h, -anchor.x, under - anchor.y, w, h);
    context.restore();
  }

  /** It throws its wings open: the column round it bursts. */
  open() {
    const { b, pool, lugia, x, y, high, half, middle } = this, { splashes, waves } = pool;
    this.torn = TORN.tones.map((tone, i) => ({
      tone, seed: i + 21, at: high * (0.02 + 0.72 * (i / TORN.tones.length)), climb: random(-0.9, 0.9) * half, from: (i * RINGS.turns + this.turned) % 1, out: random(...TORN.out), wide: TORN.wide * random(0.75, 1.15), long: TORN.long * random(0.7, 1.2),
    }));
    Object.assign(lugia, { sx: 1.16, sy: 1.16 });
    splashes.shower(x, y, half * 1.1, [middle - half, high], 70);
    waves?.drop(x, y, half * 1.5, 6);
    b.hitstopT = Math.max(b.hitstopT, 4);
    b.loopStop?.('pool-twist');
    b.sfx('mf_e_lugia', 1, x);
    b.sfx('wing_flap', 1, x, 0.7);
    b.sfx('og11m_whoosh', 0.9, x, 0.8);
    b.sfx('splash', 0.8, x, 0.7);
    b.shakeAdd(0.5);
  }

  /** In the air with its wings open, while the rest of the column falls. */
  fly() {
    const { b, pool, lugia, time, high, half, tall, x, y } = this, since = time - TIMES.opens, falling = between([TIMES.opens, TIMES.falls], time), [, name, under, frame] = AIRS.find(([until]) => since < until);
    if (lugia.sp.anims[name]) {
      if (lugia.anim !== name) lugia.play(name);
      lugia.freezeFrame = frame;
    }
    lugia.face(this.way);
    const down = between([TIMES.falls - 6, TIMES.over], time), sinks = down * down * (3 - 2 * down);
    this.height = this.middle + (tall * CRUISE - this.middle) * sinks + 6 * Math.sin(since * 0.16);
    Object.assign(lugia, { x: x + this.leanAt(INSIDE.at) * (1 - easeOut(falling)), z: this.height - under * lugia.scale, vz: 0 });
    this.look(lugia.x, y - this.height, tall * 1.1, tall * 0.95);
    if (time < TIMES.falls) {
      const flown = easeOut(clamp01(since / TORN.ticks)), left = 1 - clamp01(since / TORN.ticks);
      this.turned += TORN.turns * left;
      this.climbed -= 7;   // (what is left of it runs down)
      const rings = this.torn.map(({ out, wide, long, from, ...ring }) => ({ ...ring, from: from + this.turned - 0.3, radius: () => half * (0.9 + (out - 0.9) * flown), wide: wide * left ** 0.8, long: long * (0.5 + 0.5 * left) }));
      this.wind(high, rings.filter(ring => ring.wide > 2), high * (0.56 * Math.min(1, since / 3) + 0.46 * falling ** 1.7), falling);
      if (since % 4 === 0) pool.splashes.drops(x, y, half * 1.5, 8, 0.9);
    }
    if (time === TIMES.falls - 8) {
      b.sfx('dbmc_water_slam', 0.7, x, 0.9);
      for (let i = 0; i < 5; i++) this.puff();
      pool.splashes.drops(x, y, half * 1.5, 40, 1.1);
      pool.waves?.drop(x, y, half * 1.2, 7);
    }
    if (since > 10 && time % 3 === 0) pool.waves?.press(x + random(-2.4, 2.4) * half, y + random(-1.3, 1.3) * half, 5, 1.4);   // (it rains)
  }

  /** The light round Lugia as its wings open: a burst behind it, and along its outline. */
  drawLight(context) {
    const { b, lugia, tall, scratch } = this, since = this.time - TIMES.opens, { colour } = LIGHT, burst = 1 - clamp01(since / LIGHT.burst), aura = 1 - clamp01(since / LIGHT.aura);
    if (burst > 0) {
      const reach = tall * LIGHT.reach * (0.5 + 0.5 * easeOut(1 - burst)), x = lugia.x, y = lugia.y - this.height, light = context.createRadialGradient(x, y, 0, x, y, reach);
      light.addColorStop(0, `rgba(236, 252, 255, ${0.95 * burst})`);
      light.addColorStop(0.35, `rgba(${colour}, ${0.7 * burst})`);
      light.addColorStop(1, `rgba(${colour}, 0)`);
      context.fillStyle = light;
      context.fillRect(x - reach, y - reach, 2 * reach, 2 * reach);
    }
    if (aura <= 0) return;
    context.save();
    context.shadowColor = `rgba(${colour}, ${aura})`;
    context.shadowBlur = LIGHT.wide * (b.cam.z || 1);
    for (let i = 0; i < 2; i++) lugia.draw(context, scratch);
    context.restore();
  }
}
