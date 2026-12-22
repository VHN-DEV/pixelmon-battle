// What lies on the water arena's surface for a while, after the Pokémon Arena 2D trailer (Big Kid Nation), drawn anew here: the wake a
// swimmer leaves (two rows of slanting strokes, short flat dashes between them) and the broken rings round one that floats; and what
// an Electric move does to the water, a jagged yellow ring running out from where it strikes, the water inside it shimmering.
// The wakes and rings are drawn by pool.js on the water, under its platforms.

import { PIXEL } from '/offline/js/pool-pixels.js';

/** The floor is seen at a slant: what lies on the water is this much shorter up and down. */
const SLANT = 0.62;
/** A wake's marks: one every so many px of the way, for each px of the body's radius and at least; how long they last, ticks; how far its rows
 *  stand from the way, beside the radius, and how fast they part, px a tick; the strokes' length, px, longer for each px of the radius, and how far they slant from the way, radians. */
const WAKE = { every: 0.28, least: 4, life: 84, rows: 0.75, parting: 0.09, stroke: [4, 7], perRadius: 0.16, slant: 0.5 };
/** Its colours, by age: each up to this part of its life. */
const FADING = [[0.35, 'rgba(240, 250, 255, 0.95)'], [0.65, 'rgba(158, 204, 246, 0.85)'], [1, 'rgba(92, 150, 220, 0.6)']];
/** The rings round one that floats: how far out beside its radius, how many bits each is broken into, and how much of it shows. */
const FLOAT_RINGS = [{ out: 1.12, bits: 26, shown: 0.62 }, { out: 1.42, bits: 30, shown: 0.4 }];
/** An Electric move on the water: how long, ticks; how far its ring runs, px, and more by its power; how often it is drawn anew, ticks. */
const SHOCK = { life: 46, reach: 88, perPower: 0.8, runs: 26, anew: 3, points: 72, dashes: 130, bits: 9, arcs: 7 };
const SPARK = { glow: 'rgb(226, 168, 24)', core: 'rgb(255, 246, 150)', arc: 'rgba(214, 200, 96, 0.42)', dash: ['rgba(250, 253, 255, 0.9)', 'rgba(255, 238, 130, 0.9)'] };

const random = (from, to) => from + Math.random() * (to - from);

export class PoolTraces {
  /**
   * @param {object} b the engine's battle; its visual() before field-marks.js hooks it
   * @param {(context: CanvasRenderingContext2D) => void} clipToWater cuts what is drawn next off where a platform stands
   */
  constructor(b, clipToWater) {
    this.b = b;
    this.visual = b.visual.bind(b);
    this.clipToWater = clipToWater;
    this.marks = [];
    this.last = new WeakMap();   // fighter → where its last mark lies
  }

  /** A swimmer goes on its way: called every tick that it does. */
  wake(fighter) {
    const { x, y, radius } = fighter, last = this.last.get(fighter), dx = last && x - last.x, dy = last && y - last.y, gone = last && Math.hypot(dx, dy), step = Math.max(WAKE.least, radius * WAKE.every);
    if (last && gone < step) return;
    this.last.set(fighter, { x, y });
    if (!last || gone > step * 4) return;   // (it was put there)
    const ux = dx / gone, uy = dy / gone, out = radius * WAKE.rows, strokes = [];
    for (const side of [-1, 1]) for (let i = 0; i < (Math.random() < 0.45 ? 2 : 1); i++) {
      const turn = WAKE.slant * random(0.7, 1.3), length = random(...WAKE.stroke) + radius * WAKE.perRadius;
      strokes.push({ side, out: out * random(0.8, 1.35), along: random(-0.5, 0.5) * step, dx: (-ux * Math.cos(turn) - uy * side * Math.sin(turn)) * length, dy: (-uy * Math.cos(turn) + ux * side * Math.sin(turn)) * length });
    }
    const dash = Math.random() < 0.5 ? { x: random(-0.5, 0.5) * out, y: random(-0.3, 0.3) * out, wide: Math.round(random(2, 6)) } : null;
    this.marks.push({ x, y, ux, uy, strokes, dash, bornAt: this.b.tick });
  }

  /**
   * An Electric move strikes the water.
   * @param {number} power the move's
   */
  shock(x, y, power) {
    const shock = { x, y, reach: SHOCK.reach + power * SHOCK.perPower, bornAt: this.b.tick, drawnAt: -1 };
    // (over everything: a move of its kind darkens the arena, and all that lies on the floor with it)
    this.visual({ layer: 'top', owner: 'arena', life: SHOCK.life, draw: context => { context.save(); this.clipToWater(context); this.drawShock(context, shock); context.restore(); } });
  }

  /**
   * @param {CanvasRenderingContext2D} context in floor px
   * @param {{ x: number, y: number, radius: number }[]} floating the Pokémon afloat now
   */
  draw(context, frame, floating) {
    this.drawWakes(context);
    this.drawRings(context, frame, floating);
  }

  drawWakes(context) {
    const { tick } = this.b;
    this.marks = this.marks.filter(({ bornAt }) => tick - bornAt < WAKE.life);
    let from = 0;
    for (const [until, colour] of FADING) {
      context.fillStyle = colour;
      for (const { x, y, ux, uy, strokes, dash, bornAt } of this.marks) {
        const age = tick - bornAt, part = age / WAKE.life;
        if (part < from || part >= until) continue;
        const parted = age * WAKE.parting;
        for (const { side, out, along, dx, dy } of strokes) pixelLine(context, x + ux * along - uy * side * (out + parted), y + (uy * along + ux * side * (out + parted)) * SLANT, dx * (1 - part * 0.5), dy * (1 - part * 0.5) * SLANT);
        if (dash) dashAt(context, x + dash.x, y + dash.y, dash.wide * (1 - part * 0.6));
      }
      from = until;
    }
  }

  drawRings(context, frame, floating) {
    context.fillStyle = 'rgba(214, 236, 255, 0.8)';
    for (const { x, y, radius } of floating)
      FLOAT_RINGS.forEach(({ out, bits, shown }, ring) => {
        const wide = radius * (out + 0.05 * Math.sin(frame * 0.05 + ring * 2 + x)), turn = Math.floor(frame / 9);
        for (let i = 0; i < bits; i++) {
          if (((i * 7 + turn * 3 + ring * 5) * 37) % 100 >= shown * 100) continue;
          const angle = (i / bits) * Math.PI * 2;
          dashAt(context, x + Math.cos(angle) * wide, y + 1 + Math.sin(angle) * wide * 0.46, Math.abs(Math.sin(angle)) > 0.6 ? 2 * PIXEL : PIXEL);
        }
      });
  }

  drawShock(context, shock) {
    const { x, y, reach, bornAt } = shock, age = this.b.tick - bornAt, fade = Math.min(1, (SHOCK.life - age) / 12);
    if (Math.floor(age / SHOCK.anew) !== shock.drawnAt) { shock.drawnAt = Math.floor(age / SHOCK.anew); Object.assign(shock, sparksOf(x, y, reach * Math.min(1, 0.16 + (age / SHOCK.runs) ** 0.8))); }
    context.save();
    context.lineJoin = 'miter';
    context.globalAlpha = fade;
    shock.dashes.forEach((dashes, i) => { context.fillStyle = SPARK.dash[i]; for (const dash of dashes) dashAt(context, ...dash); });
    context.lineWidth = 1.2; context.strokeStyle = SPARK.arc; context.stroke(shock.arcs);
    context.lineWidth = 2.6; context.strokeStyle = SPARK.glow; context.stroke(shock.ring);
    context.lineWidth = 1.1; context.strokeStyle = SPARK.core; context.stroke(shock.ring);
    context.restore();
  }
}

/** Draws a flat dash, a PIXEL high and so wide, px. (One by one: a path of hundreds of dashes takes the browser far longer.) */
const dashAt = (context, x, y, wide) => context.fillRect(Math.round(x / PIXEL) * PIXEL, Math.round(y / PIXEL) * PIXEL, Math.max(1, Math.round(wide / PIXEL)) * PIXEL, PIXEL);

/** Draws a line a PIXEL wide, from a point so far across and down. */
function pixelLine(context, x, y, dx, dy) {
  const steps = Math.max(1, Math.round(Math.max(Math.abs(dx), Math.abs(dy)) / PIXEL));
  for (let i = 0; i < steps; i++) dashAt(context, x + (dx * i) / steps, y + (dy * i) / steps, PIXEL);
}

/** The sparks round a strike while its ring is so wide: the broken jagged ring with bits standing on it and faint arcs from its middle, as paths, and flat dashes of light inside, for dashAt, by their colour. */
function sparksOf(x, y, wide) {
  const ring = new Path2D(), arcs = new Path2D(), dashes = [[], []], pointAt = (angle, out) => [x + Math.cos(angle) * wide * out, y + Math.sin(angle) * wide * out * SLANT * 0.8];
  let isDown = false;
  for (let i = 0; i <= SHOCK.points; i++) {
    const at = pointAt((i / SHOCK.points) * Math.PI * 2, random(0.93, 1.05));
    if (isDown) ring.lineTo(...at); else ring.moveTo(...at);
    isDown = Math.random() < 0.84;
  }
  for (let i = 0; i < SHOCK.bits; i++) {   // (standing on it: up, down, up)
    const [atX, atY] = pointAt(random(0, Math.PI * 2), 1), high = random(6, 15), step = random(1.6, 3);
    ring.moveTo(atX - step, atY); ring.lineTo(atX, atY - high); ring.lineTo(atX + step, atY + 1);
  }
  for (let i = 0; i < SHOCK.arcs; i++) {
    let angle = ((i + random(0, 0.8)) / SHOCK.arcs) * Math.PI * 2;
    arcs.moveTo(x, y);
    for (let out = 0.12; out < 0.96; out += 0.12) { angle += random(-0.28, 0.28); arcs.lineTo(...pointAt(angle, out)); }
  }
  for (let i = 0; i < SHOCK.dashes; i++) {
    const [atX, atY] = pointAt(random(0, Math.PI * 2), Math.sqrt(Math.random()) * 0.97);
    dashes[i % 3 ? 0 : 1].push([atX, atY, random(3, 12)]);
  }
  return { ring, arcs, dashes };
}
