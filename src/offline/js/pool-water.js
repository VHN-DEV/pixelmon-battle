// The water arena's surface in motion (pool-plan.js, painted still by pool-paint.js): the web of light over the shallows and the foam
// along the pool's edge, small waves glinting on the deep water, and the rings and wakes that whatever happens on it sends out
// (field-waves.js), all drawn as thin broken lines of light, as in the Pokémon Arena 2D trailer. Used by pool.js; field-liquid.js draws
// it where another field has its SurfaceView.
import { hash } from '/offline/js/field-paint.js';
import { GROUND } from '/offline/js/field-grid.js';
import { deepAt, shoreAt } from '/offline/js/pool-plan.js';

/** Little-endian RGBA, as an ImageData's bytes read as 32-bit numbers. */
const packed = (r, g, b, a = 1) => ((Math.round(a * 255) << 24) | (b << 16) | (g << 8) | r) >>> 0;

/** The web of light: cells set loosely on a net of so many columns and rows, each so wide and deep, px, swaying a little; the whole a tile
 *  that repeats without a seam, in a loop of so many pictures, each shown this long, ticks. Along a line the light is this wide, px. */
const WEB = { columns: 7, rows: 6, across: 20, down: 13, loose: 0.36, sway: 0.11, frames: 18, ticks: 6, light: 0.55, glow: 1.25, knot: 1.5 };
const WEB_TILE = { width: WEB.columns * WEB.across, height: WEB.rows * WEB.down };
/** The floor is seen at a slant: what lies on the water is this much shorter up and down. */
const SLANT = 0.62;
const WEB_LIGHT = packed(214, 248, 255, 0.9);
const WEB_GLOW = packed(142, 218, 246, 0.6);
const FOAM = packed(246, 253, 255, 0.95);
const FOAM_THIN = packed(206, 240, 252, 0.5);
/** The foam along the pool's edge is this wide, and washes in and out by so much, px. */
const EDGE_FOAM = { width: 1.4, wash: 1, reach: 4 };

/** The rings' and wakes' lines by the light on the water (field-waves.js: WaveSurface.light): from this much on, and the shade in a trough. */
const RIPPLE = { crest: 0.62, glint: 0.3, trough: -0.5 };
const CREST = packed(244, 252, 255, 0.95);
const GLINT = packed(150, 204, 246, 0.7);
const TROUGH = packed(6, 30, 86, 0.4);

/** The small waves on the deep water: one in each place of a net this wide and deep, px; how long one shows, ticks, and what part of that it
 *  grows and shrinks for; how fast it goes with the wind, px a tick. */
const WAVELET = { across: 42, down: 21, life: 190, turning: 0.14, drift: 0.04 };
/** Their shapes, a sign a floor pixel: # white, + pale, - blue, . dark. */
const WAVELETS = [
  ['     +##+       +#+    ', '--++#    ---++#    ++--'],
  ['   +#-        ', '-++  ##---  +-'],
  ['--+###+--  --'],
  ['+ + + -'],
  ['     --+##+--        ', ' --+         ----#+  '],
  ['-++-'],
  ['  -+#     +#+-  ', '-+    ##-+    --', '    .  . .  .   '],
  ['. . . . .'],
  ['+#+-      ', '    --+##-', ' . .  . . '],
  ['        ---+####+---      ', '--+#+---            --+#--'],
  ['  .. .. ..  ', ' .          '],
  ['+#'],
  ['     ++--', '  ##+    ', '--       '],
  ['--  -+##+-   +-', '  ..  . . ..   '],
];
const WAVELET_COLOURS = { '#': 'rgba(240, 250, 255, 0.95)', '+': 'rgba(158, 204, 246, 0.9)', '-': 'rgba(88, 146, 218, 0.85)', '.': 'rgba(7, 28, 82, 0.8)' };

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
        picture[i] = toLine(a, c) < WEB.knot * bright || (bright > 0.3 && line < WEB.light) ? WEB_LIGHT : line < WEB.glow * (0.35 + bright) ? WEB_GLOW : 0;
      }
    return picture;
  });
}

/** The small waves' shapes on one canvas, one under the other, each in the middle of its row. */
function waveletSheet() {
  const width = Math.max(...WAVELETS.flat().map(line => line.length)), height = Math.max(...WAVELETS.map(lines => lines.length));
  const canvas = document.createElement('canvas'), context = canvas.getContext('2d');
  canvas.width = width;
  canvas.height = height * WAVELETS.length;
  WAVELETS.forEach((lines, shape) => lines.forEach((line, row) => [...line].forEach((sign, column) => {
    if (sign === ' ') return;
    context.fillStyle = WAVELET_COLOURS[sign];
    context.fillRect(Math.floor((width - line.length) / 2) + column, shape * height + row, 1, 1);
  })));
  return { canvas, width, height };
}

let web = null, wavelets = null;   // (made once, for every battle)

export class PoolSurface {
  /**
   * @param {import('/offline/js/field-waves.js').WaveSurface} waves what happens on the water
   * @param {import('/offline/js/pool-plan.js').PoolPlan} plan
   * @param {import('/offline/js/field-grid.js').FieldGrid} grid
   */
  constructor(waves, plan, grid) {
    web ??= webPictures();
    wavelets ??= waveletSheet();
    Object.assign(this, { waves, plan, grid });
    this.shallows = this.layer();
    this.ripples = this.layer();
    this.webShown = -1;
    this.ripplesAt = -9;
    this.measure();
  }

  /** A picture as big as the floor, and its pixels as 32-bit numbers. */
  layer() {
    const canvas = document.createElement('canvas'), context = canvas.getContext('2d');
    canvas.width = this.grid.width;
    canvas.height = this.grid.height;
    const image = context.createImageData(canvas.width, canvas.height);
    return { canvas, context, image, pixels: new Uint32Array(image.data.buffer) };
  }

  /** The cells of the shallows, and those near the water's edge with how far from it they are. */
  measure() {
    const { plan, grid } = this, shallow = [], edge = [];
    for (let row = 0, i = 0; row < grid.height; row++)
      for (let column = 0; column < grid.width; column++, i++) {
        const x = column + 0.5, y = row + 0.5;
        if (deepAt(plan, x, y) < 0) continue;
        const out = -shoreAt(plan, x, y);
        if (out <= 0) continue;
        shallow.push(i, (row % WEB_TILE.height) * WEB_TILE.width + (column % WEB_TILE.width));
        if (out < EDGE_FOAM.reach) edge.push([i, out, hash(column >> 3, row >> 3, 53) * 6.3 + (column + row) * 0.05]);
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
    context.drawImage(this.shallows.canvas, 0, 0);
    if (this.waves.moving) {
      if (frame - this.ripplesAt >= 2 || frame < this.ripplesAt) { this.ripplesAt = frame; this.lineRipples(); }
      context.drawImage(this.ripples.canvas, 0, 0);
    }
    this.drawWavelets(context, frame);
    context.imageSmoothingEnabled = smoothing;
  }

  lightShallows(picture, frame) {
    const { pixels, context, image } = this.shallows, { shallowCells, edgeCells } = this;
    for (let n = 0; n < shallowCells.length; n += 2) pixels[shallowCells[n]] = picture[shallowCells[n + 1]];
    for (const [i, out, phase] of edgeCells) {
      const front = EDGE_FOAM.width + EDGE_FOAM.wash * Math.sin(phase + frame * 0.05);
      if (out < front) pixels[i] = FOAM; else if (out < front + 1) pixels[i] = FOAM_THIN;
    }
    context.putImageData(image, 0, 0);
  }

  /** The waves as lines: broken strokes of white along their crests, blue beside them, dark in their troughs. Drawn again only where they
   *  are, and were the last time: the floor is big. */
  lineRipples() {
    const { waves, grid } = this, { pixels, context, image } = this.ripples, { columns, rows, cell } = waves, light = waves.light(), { width, height, cells } = grid;
    const last = this.rippled, box = { x0: width, y0: height, x1: 0, y1: 0 };
    if (last) for (let y = last.y0; y < last.y1; y++) pixels.fill(0, y * width + last.x0, y * width + last.x1);
    for (let row = 1; row < rows - 2; row++)
      for (let column = 1, i = row * columns + 1; column < columns - 2; column++, i++) {
        const a = light[i], b = light[i + 1], c = light[i + columns], d = light[i + columns + 1];
        const most = Math.max(a, b, c, d);
        if (most < RIPPLE.glint && Math.min(a, b, c, d) > RIPPLE.trough) continue;
        // (between the middles of four of the simulation's cells: the line is as fine as the floor's own pixels)
        const left = Math.round((column - 0.5) * cell), top = Math.round((row - 0.5) * cell);
        box.x0 = Math.min(box.x0, left); box.y0 = Math.min(box.y0, top);
        box.x1 = Math.max(box.x1, left + cell); box.y1 = Math.max(box.y1, top + cell);
        for (let down = 0; down < cell; down++)
          for (let across = 0; across < cell; across++) {
            const x = left + across, y = top + down, s = across / cell, t = down / cell;
            if (x >= width || y >= height || cells[y * width + x] !== GROUND.WATER) continue;
            const value = (a + (b - a) * s) * (1 - t) + (c + (d - c) * s) * t, stroke = (x + y * 3) & 7;
            if (value > RIPPLE.crest) { if (stroke < 5) pixels[y * width + x] = CREST; }
            else if (value > RIPPLE.glint) { if (stroke < 3) pixels[y * width + x] = GLINT; }
            else if (value < RIPPLE.trough) pixels[y * width + x] = TROUGH;
          }
      }
    this.rippled = box.x1 > box.x0 ? { ...box, x1: Math.min(width, box.x1), y1: Math.min(height, box.y1) } : null;
    for (const { x0, y0, x1, y1 } of [last, this.rippled].filter(Boolean)) context.putImageData(image, 0, 0, x0, y0, x1 - x0, y1 - y0);
  }

  /** Small waves come and go all over the deep water, drifting with the wind: each a life long in one place of the net, then another there. */
  drawWavelets(context, frame) {
    const { grid, plan } = this, { deep } = plan, { across, down, life, turning, drift } = WAVELET, { canvas, width, height } = wavelets;
    const shown = seenBox(context), columns = Math.floor((deep.x1 - deep.x0) / across), rows = Math.floor((deep.y1 - deep.y0) / down);
    for (let row = 0; row < rows; row++)
      for (let column = 0; column < columns; column++) {
        const place = row * columns + column, time = frame + hash(place, 1, 71) * life, turn = Math.floor(time / life), age = time / life - turn, part = n => hash(place, turn * 8 + n, 72);
        const x = Math.round(deep.x0 + (column + 0.1 + part(0) * 0.8) * across + age * life * drift), y = Math.round(deep.y0 + (row + 0.15 + part(1) * 0.7) * down);
        if (x < shown.x0 - width || x > shown.x1 + width || y < shown.y0 - height || y > shown.y1 + height) continue;
        if (grid.at(x - width / 3, y) !== GROUND.WATER || grid.at(x + width / 3, y) !== GROUND.WATER || deepAt(plan, x, y) > -5) continue;
        // (it spreads from its middle, and draws in to it again)
        const half = Math.ceil((width / 2) * Math.min(1, Math.min(age, 1 - age) / turning)), shape = Math.floor(part(2) * WAVELETS.length);
        context.drawImage(canvas, width / 2 - half, shape * height, 2 * half, height, x - half, y, 2 * half, height);
      }
  }
}

/** What of the floor a drawing shows, px. */
function seenBox(context) {
  const { width, height } = context.canvas, back = context.getTransform().inverse(), from = back.transformPoint({ x: 0, y: 0 }), to = back.transformPoint({ x: width, y: height });
  return { x0: from.x, y0: from.y, x1: to.x, y1: to.y };
}
