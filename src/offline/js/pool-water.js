// The water arena's surface in motion (pool-plan.js, painted still by pool-paint.js): the web of light over the shallows and the foam
// along the pool's edge, small waves glinting on the deep water, and the rings and wakes that whatever happens on it sends out
// (field-waves.js), all drawn as broken lines of light a PIXEL thick, as in the Pokémon Arena 2D trailer. Used by pool.js;
// field-liquid.js draws it where another field has its SurfaceView.
import { hash } from '/offline/js/field-paint.js';
import { GROUND } from '/offline/js/field-grid.js';
import { packed, PIXEL, pixelPicture } from '/offline/js/pool-pixels.js';
import { deepAt, shoreAt } from '/offline/js/pool-plan.js';

/** The web of light: cells set loosely on a net of so many columns and rows, each so wide and deep, PIXELs, swaying a little; the whole a tile
 *  that repeats without a seam, in a loop of so many pictures, each shown this long, ticks. Along a line the light is this wide, PIXELs. */
const WEB = { columns: 8, rows: 8, across: 11, down: 6.5, loose: 0.38, sway: 0.11, frames: 18, ticks: 6, light: 0.5, knot: 1.1 };
const WEB_TILE = { width: WEB.columns * WEB.across, height: WEB.rows * WEB.down };
/** The floor is seen at a slant: what lies on the water is this much shorter up and down. */
const SLANT = 0.62;
const WEB_LIGHT = packed(126, 212, 252);
const FOAM = packed(246, 253, 255, 0.95);
const FOAM_THIN = packed(206, 240, 252, 0.5);
/** The foam along the pool's edge is this wide, and washes in and out by so much, px. */
const EDGE_FOAM = { width: 2.4, wash: 1, reach: 6 };

/** The rings' and wakes' lines by the light on the water (field-waves.js: WaveSurface.light): from this much on, and the shade in a trough. */
const RIPPLE = { crest: 0.62, glint: 0.3, trough: -0.5 };
const CREST = packed(244, 252, 255, 0.95);
const GLINT = packed(150, 204, 246, 0.7);
const TROUGH = packed(6, 30, 86, 0.4);

/** The small waves on the deep water: a tile this big, PIXELs, that repeats without a seam, in a loop of so many pictures, each shown this
 *  long, ticks. They lie in lines so far apart, each waving up and down by `waves.high` (its waves so wide, PIXELs, changing so often a
 *  loop), and light up here and there along them (`light`, likewise): blue from this much light on, pale and white in the middle of a dash,
 *  loose dots at its ends; now and then one is broken, or a pixel sits over or under it. Where there is least light, rows of dark dots. */
const WAVELETS = {
  width: 288, height: 180, frames: 32, ticks: 6, apart: 12,
  waves: { across: 16, turns: 5, high: 5 }, light: { across: 9, turns: 4 }, blue: 0.69, dots: 0.05, pale: 0.82, white: 0.9, dark: 0.07, gaps: 0.1, burrs: 0.08,
};
const WAVELET_COLOURS = { blue: packed(66, 133, 206), pale: packed(150, 206, 246), white: packed(230, 245, 253), dark: packed(9, 34, 94) };

/** The web's pictures: light gathers along the lines between moving cells, as through the ripples over a pool's floor. */
function webPictures() {
  const { columns, rows, across, down, loose, sway, frames } = WEB, { width, height } = WEB_TILE;
  const cellOf = (column, row) => ((row + rows) % rows) * columns + ((column + columns) % columns), part = (cell, n) => hash(cell * 8 + n, 3, 51);
  return Array.from({ length: frames }, (_, frame) => {
    const turn = (frame / frames) * Math.PI * 2, picture = new Uint32Array(width * height);
    // (where each cell's middle is from the corner of its place in the net)
    const points = Array.from({ length: columns * rows }, (_, cell) => [
      (0.5 + (part(cell, 0) - 0.5) * 2 * loose + Math.cos(turn + part(cell, 2) * 6.3) * sway) * across,
      (0.5 + (part(cell, 1) - 0.5) * 2 * loose + Math.sin(turn + part(cell, 3) * 6.3) * sway) * down,
    ]);
    for (let y = 0, i = 0; y < height; y++)
      for (let x = 0; x < width; x++, i++) {
        const column = Math.floor(x / across), row = Math.floor(y / down), found = [];
        for (let r = row - 1; r <= row + 1; r++)
          for (let c = column - 1; c <= column + 1; c++) {
            const cell = cellOf(c, r), dx = c * across + points[cell][0] - x - 0.5, dy = (r * down + points[cell][1] - y - 0.5) / SLANT;
            found.push([dx * dx + dy * dy, dx, dy, cell]);
          }
        found.sort((a, b) => a[0] - b[0]);
        // how far this pixel is from the line half way between the two nearest cells, and from a third one's: a knot of light
        const [a, b, c] = found, toLine = (one, other) => (other[0] - one[0]) / (2 * Math.sqrt((other[1] - one[1]) ** 2 + (other[2] - one[2]) ** 2));
        const line = toLine(a, b), bright = hash(Math.min(a[3], b[3]) * 64 + Math.max(a[3], b[3]), 5, 52);   // (each line its own strength)
        picture[i] = toLine(a, c) < WEB.knot * bright || (bright > 0.25 && line < WEB.light) ? WEB_LIGHT : 0;
      }
    return picture;
  });
}

/** Loose values along a line of the small waves, 0..1, that go round without a seam, along it and in time. part: of its loop. */
function looseLine(line, { across, turns }, part) {
  const { width } = WAVELETS, columns = Math.round(width / across), smooth = t => t * t * (3 - 2 * t);
  const time = part * turns, turn = Math.floor(time), between = smooth(time - turn), at = (column, moment) => hash(line * 64 + (column % columns), moment % turns, across);
  const points = Array.from({ length: columns + 1 }, (_, column) => at(column, turn) * (1 - between) + at(column, turn + 1) * between);
  return Array.from({ length: width }, (_, x) => { const along = (x / width) * columns, column = Math.floor(along), on = smooth(along - column); return points[column] * (1 - on) + points[column + 1] * on; });
}

/** One of the small waves' pictures. */
function waveletPicture(frame) {
  const { width, height, apart, waves, blue, dots, pale, white, dark, gaps, burrs } = WAVELETS, picture = pixelPicture(width, height), part = frame / WAVELETS.frames;
  const paint = (x, y, colour) => { picture.pixels[((y + height) % height) * width + x] = WAVELET_COLOURS[colour]; };
  for (let line = 0; line < height / apart; line++) {
    const lights = looseLine(line, WAVELETS.light, part), high = looseLine(line, waves, part), middle = (line + 0.25 + hash(line, 1, 72) * 0.5) * apart;
    lights.forEach((light, x) => {
      const y = Math.round(middle + (high[x] - 0.5) * waves.high), chance = hash(x >> 1, line, 71);
      if (light > blue ? chance > gaps : light > blue - dots && x % 2 === 0) paint(x, y, light > white ? 'white' : light > pale ? 'pale' : 'blue');
      if (light > blue && hash(x, line, 73) < burrs) paint(x, y + (chance > 0.5 ? 1 : -1), 'blue');
      if (light < dark && x % 2 === 0) paint(x, Math.round(middle) + 3, 'dark');
    });
  }
  picture.show();
  return picture.canvas;
}

let web = null;
const wavelets = [];   // (both made once, for every battle; the small waves one picture at a time, as they come up)

export class PoolSurface {
  /**
   * @param {import('/offline/js/field-waves.js').WaveSurface} waves what happens on the water
   * @param {import('/offline/js/pool-plan.js').PoolPlan} plan
   * @param {import('/offline/js/field-grid.js').FieldGrid} grid
   */
  constructor(waves, plan, grid) {
    web ??= webPictures();
    Object.assign(this, { waves, plan, grid });
    this.shallows = pixelPicture(Math.ceil(grid.width / PIXEL), Math.ceil(grid.height / PIXEL));
    this.ripples = pixelPicture(this.shallows.width, this.shallows.height);
    this.webShown = -1;
    this.ripplesAt = -9;
    this.measure();
  }

  /** The cells of the shallows, and those near the water's edge with how far from it they are. */
  measure() {
    const { plan, shallows: { width, height } } = this, shallow = [], edge = [];
    for (let row = 0, i = 0; row < height; row++)
      for (let column = 0; column < width; column++, i++) {
        const x = (column + 0.5) * PIXEL, y = (row + 0.5) * PIXEL;
        if (deepAt(plan, x, y) < 0) continue;
        const out = -shoreAt(plan, x, y);
        if (out <= 0) continue;
        shallow.push(i, (row % WEB_TILE.height) * WEB_TILE.width + (column % WEB_TILE.width));
        if (out < EDGE_FOAM.reach) edge.push([i, out, hash(column >> 2, row >> 2, 53) * 6.3 + (column + row) * 0.1]);
      }
    this.shallowCells = Int32Array.from(shallow);
    this.edgeCells = edge;
  }

  /** The liquid changed somewhere (ice, or thawed): nothing to measure again, the ice is drawn over the water. */
  measureShore() {}

  /** The surface as it is now, over the painted floor. context: in floor px. */
  draw(context, frame) {
    const shown = Math.floor(frame / WEB.ticks) % WEB.frames;
    if (shown !== this.webShown) { this.webShown = shown; this.lightShallows(web[shown], frame); }
    const smoothing = context.imageSmoothingEnabled;
    context.imageSmoothingEnabled = false;
    this.drawWavelets(context, frame);
    const { canvas, width, height } = this.shallows;
    context.drawImage(canvas, 0, 0, width * PIXEL, height * PIXEL);
    if (this.waves.moving) {
      if (frame - this.ripplesAt >= 2 || frame < this.ripplesAt) { this.ripplesAt = frame; this.lineRipples(); }
      context.drawImage(this.ripples.canvas, 0, 0, width * PIXEL, height * PIXEL);
    }
    context.imageSmoothingEnabled = smoothing;
  }

  lightShallows(picture, frame) {
    const { pixels } = this.shallows, { shallowCells, edgeCells } = this;
    for (let n = 0; n < shallowCells.length; n += 2) pixels[shallowCells[n]] = picture[shallowCells[n + 1]];
    for (const [i, out, phase] of edgeCells) {
      const front = EDGE_FOAM.width + EDGE_FOAM.wash * Math.sin(phase + frame * 0.05);
      if (out < front) pixels[i] = FOAM; else if (out < front + PIXEL) pixels[i] = FOAM_THIN;
    }
    this.shallows.show();
  }

  /** The waves as lines: broken strokes of white along their crests, blue beside them, dark in their troughs. Drawn again only where they
   *  are, and were the last time: the floor is big. */
  lineRipples() {
    const { waves, grid } = this, { pixels, context, image } = this.ripples, { columns, cell, seen } = waves, light = waves.light(), { width, height } = this.ripples;
    const last = this.rippled, box = { x0: width, y0: height, x1: 0, y1: 0 };
    if (last) for (let y = last.y0; y < last.y1; y++) pixels.fill(0, y * width + last.x0, y * width + last.x1);
    for (let row = seen.r0; row < seen.r1; row++)
      for (let column = seen.c0, i = row * columns + column; column < seen.c1; column++, i++) {
        const a = light[i], b = light[i + 1], c = light[i + columns], d = light[i + columns + 1];
        const most = Math.max(a, b, c, d);
        if (most < RIPPLE.glint && Math.min(a, b, c, d) > RIPPLE.trough) continue;
        // (between the middles of four of the simulation's cells: the line is as fine as a pixel)
        const left = (column - 0.5) * cell, top = (row - 0.5) * cell, x0 = Math.ceil(left / PIXEL - 0.5), y0 = Math.ceil(top / PIXEL - 0.5), x1 = Math.ceil((left + cell) / PIXEL - 0.5), y1 = Math.ceil((top + cell) / PIXEL - 0.5);
        box.x0 = Math.min(box.x0, x0); box.y0 = Math.min(box.y0, y0);
        box.x1 = Math.max(box.x1, x1); box.y1 = Math.max(box.y1, y1);
        for (let y = y0; y < y1; y++)
          for (let x = x0; x < x1; x++) {
            const floorX = (x + 0.5) * PIXEL, floorY = (y + 0.5) * PIXEL, s = (floorX - left) / cell, t = (floorY - top) / cell;
            if (x >= width || y >= height || grid.at(floorX, floorY) !== GROUND.WATER) continue;
            const value = (a + (b - a) * s) * (1 - t) + (c + (d - c) * s) * t, stroke = (x + y * 3) & 7;
            if (value > RIPPLE.crest) { if (stroke < 5) pixels[y * width + x] = CREST; }
            else if (value > RIPPLE.glint) { if (stroke < 3) pixels[y * width + x] = GLINT; }
            else if (value < RIPPLE.trough) pixels[y * width + x] = TROUGH;
          }
      }
    this.rippled = box.x1 > box.x0 ? { ...box, x1: Math.min(width, box.x1), y1: Math.min(height, box.y1) } : null;
    for (const { x0, y0, x1, y1 } of [last, this.rippled].filter(Boolean)) context.putImageData(image, 0, 0, x0, y0, x1 - x0, y1 - y0);
  }

  /** Small waves come and go all over the deep water. */
  drawWavelets(context, frame) {
    const { deep: { x0, y0, x1, y1 }, deepCorner } = this.plan, shown = Math.floor(frame / WAVELETS.ticks) % WAVELETS.frames;
    wavelets[shown] ??= waveletPicture(shown);
    const pattern = context.createPattern(wavelets[shown], 'repeat');
    pattern.setTransform(new DOMMatrix().scale(PIXEL));
    context.beginPath();
    context.roundRect(x0, y0, x1 - x0, y1 - y0, deepCorner);
    context.fillStyle = pattern;
    context.fill();
  }
}
