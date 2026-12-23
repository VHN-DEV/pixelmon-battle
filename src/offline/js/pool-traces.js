// What lies on the water arena's surface for a while, after the Pokémon Arena 2D trailer (Big Kid Nation), drawn anew here: the wake a
// swimmer leaves (two rows of slanting strokes, short flat dashes between them) and the broken rings round one that floats; and what
// an Electric move does to the water: a ring of short jagged bolts runs out from where it strikes, the water behind it shimmering.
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
/** An Electric move on the water: how long, ticks; how far its ring runs, px, and more by its power, and in how many ticks; how often it is
 *  drawn anew, ticks; how many short bolts make the ring and a fainter one inside it, and how far those stray from it, as a share of its width; needles standing on the
 *  ring and how high, px; arcs out of its middle; dashes of light on the water; and the flash as it strikes, px wide and ticks long. */
const SHOCK = { life: 48, reach: 105, perPower: 1.05, runs: 34, anew: 3, bolts: 20, inner: 13, stray: 0.045, needles: 9, high: [9, 22], arcs: 8, dashes: 260, flash: 46, flashes: 12 };
const SPARK = { glow: 'rgb(232, 176, 28)', core: 'rgb(255, 240, 128)', inner: 'rgba(226, 204, 84, 0.72)', arc: ['rgba(255, 240, 120, 0.95)', 'rgba(214, 200, 96, 0.35)'], dash: ['rgba(240, 249, 255, 0.95)', 'rgba(240, 226, 110, 0.9)'], flash: ['rgba(255, 255, 240, 1)', 'rgba(255, 246, 170, 0.75)', 'rgba(120, 170, 255, 0)'] };

const random = (from, to) => from + Math.random() * (to - from);

export class PoolTraces {
  /**
   * @param {object} b the engine's battle; its visual() before field-marks.js hooks it
   * @param {(x: number, y: number) => boolean} isWater whether there is water at a point, under ice or not
   */
  constructor(b, isWater) {
    this.b = b;
    this.visual = b.visual.bind(b);
    this.isWater = isWater;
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
    this.visual({ layer: 'top', owner: 'arena', life: SHOCK.life, draw: context => this.drawShock(context, shock) });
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
    const { x, y, reach, bornAt } = shock, age = this.b.tick - bornAt, fade = Math.min(1, (SHOCK.life - age) / 14);
    if (Math.floor(age / SHOCK.anew) !== shock.drawnAt) { shock.drawnAt = Math.floor(age / SHOCK.anew); Object.assign(shock, sparksOf(x, y, reach * Math.min(1, 0.14 + (age / SHOCK.runs) ** 0.8), this.isWater)); }
    const stroke = (path, colour, wide) => { context.strokeStyle = colour; context.lineWidth = wide; context.stroke(path); };
    context.save();
    context.lineJoin = 'bevel';
    context.globalAlpha = fade;
    shock.dashes.forEach((dashes, i) => { context.fillStyle = SPARK.dash[i]; for (const [left, top, wide] of dashes) context.fillRect(left, top, wide, 1); });
    const faint = context.createRadialGradient(x, y, 0, x, y, shock.wide * 0.7);
    SPARK.arc.forEach((colour, i) => faint.addColorStop(i, colour));
    stroke(shock.arcs, faint, 1.2);
    stroke(shock.inner, SPARK.inner, 1.2);
    stroke(shock.ring, SPARK.glow, 2.6);
    stroke(shock.ring, SPARK.core, 1.1);
    if (age < SHOCK.flashes) this.drawFlash(context, x, y, SHOCK.flash * (0.75 + age * 0.06), 1 - age / SHOCK.flashes);
    context.restore();
  }

  /** Where it strikes the water lights up. */
  drawFlash(context, x, y, wide, strength) {
    const light = context.createRadialGradient(0, 0, 0, 0, 0, wide);
    SPARK.flash.forEach((colour, i) => light.addColorStop([0, 0.45, 1][i], colour));
    context.translate(x, y);
    context.scale(1, SLANT);
    context.globalAlpha = strength;
    context.fillStyle = light;
    context.fillRect(-wide, -wide, 2 * wide, 2 * wide);
  }
}

/** Draws a flat dash, a PIXEL high and so wide, px. (One by one: a path of hundreds of dashes takes the browser far longer.) */
const dashAt = (context, x, y, wide) => context.fillRect(Math.round(x / PIXEL) * PIXEL, Math.round(y / PIXEL) * PIXEL, Math.max(1, Math.round(wide / PIXEL)) * PIXEL, PIXEL);

/** Draws a line a PIXEL wide, from a point so far across and down. */
function pixelLine(context, x, y, dx, dy) {
  const steps = Math.max(1, Math.round(Math.max(Math.abs(dx), Math.abs(dy)) / PIXEL));
  for (let i = 0; i < steps; i++) dashAt(context, x + (dx * i) / steps, y + (dy * i) / steps, PIXEL);
}

/**
 * The sparks round a strike while its ring is so wide, px: only where there is water. (Left out here, not cut off by a clip as they are drawn:
 * a clip round the platforms makes every one of them slow.)
 * @returns {{ wide: number, ring: Path2D, inner: Path2D, arcs: Path2D, dashes: [number, number, number][][] }} the bolts of the ring, with needles
 *  standing on it, and of the fainter one inside it; arcs from the middle; and flat dashes of light by their colour: left, top, how wide
 */
function sparksOf(x, y, wide, isWater) {
  const ring = new Path2D(), inner = new Path2D(), arcs = new Path2D(), dashes = [[], []], pointAt = (angle, out) => [x + Math.cos(angle) * wide * out, y + Math.sin(angle) * wide * out * SLANT * 0.86];
  /** Adds a crooked line to a path, broken off where it leaves the water. */
  const crooked = (path, points) => { let isDown = false; for (const point of points) { const isIn = isWater(...point); if (isIn) path[isDown ? 'lineTo' : 'moveTo'](...point); isDown = isIn; } };
  /** Short bolts round the middle, each crooked to and fro along the ring, with gaps between them. */
  const boltsOn = (path, count, out) => {
    for (let i = 0; i < count; i++) {
      const from = ((i + random(0, 0.3)) / count) * Math.PI * 2, span = (random(0.55, 1) / count) * Math.PI * 2, bends = Math.round(random(4, 7)), far = out * random(0.96, 1.04);
      crooked(path, Array.from({ length: bends + 1 }, (_, n) => pointAt(from + (span * (n + random(-0.55, 0.55))) / bends, far + (n % 2 ? 1 : -1) * random(0.2, 1) * SHOCK.stray)));
    }
  };
  boltsOn(ring, SHOCK.bolts, 1);
  boltsOn(inner, SHOCK.inner, 0.7);
  for (let i = 0; i < SHOCK.needles; i++) {
    const [atX, atY] = pointAt(random(0, Math.PI * 2), 1);
    if (!isWater(atX, atY)) continue;
    ring.moveTo(atX - 1.3, atY); ring.lineTo(atX, atY - random(...SHOCK.high)); ring.lineTo(atX + 1.3, atY + 1);
  }
  for (let i = 0; i < SHOCK.arcs; i++) {
    let angle = ((i + random(0, 0.8)) / SHOCK.arcs) * Math.PI * 2;
    const points = [[x, y]];
    for (let out = 0.1; out < 0.68; out += 0.09) points.push(pointAt((angle += random(-0.32, 0.32)), out));
    crooked(arcs, points);
  }
  // (most of the light lies just behind the ring)
  for (let i = 0; i < SHOCK.dashes; i++) {
    const long = random(4, 18), [atX, atY] = pointAt(random(0, Math.PI * 2), i % 7 ? random(0.62, 1) : random(0.15, 0.62));
    if (isWater(atX, atY)) dashes[i % 6 ? 0 : 1].push([Math.round(atX - long / 2), Math.round(atY), Math.round(long)]);
  }
  return { wide, ring, inner, arcs, dashes };
}
