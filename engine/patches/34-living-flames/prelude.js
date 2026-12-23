// Engine patch 34-living-flames: the engine's Fire moves burn like fire.
//
// The engine drew a flame as outlined shapes one inside the other: pointed tongues, spiked stars, ribbons with crests, so its fire was
// hard and thorny. Their authors' drawing code is kept, but what it draws in fire colours is no longer shown: it is the fuel. It is
// painted as heat, out of sight, and the heat is what lives: every step it climbs, sways, cools unevenly and is lit again by the fuel,
// and is shown in the soft bands of Fire Blast's fire (patch 33). Thorns are too thin to hold heat, so only the body of a shape burns;
// shapes that touch melt into one fire, what flies leaves fire behind it, and what is gone burns out instead of vanishing.
//
// What a move draws in other colours (rocks, smoke), as an image (sprites, glows) or as a spark stays as it is. Drawing only: it takes
// no random numbers and no part in the battle. The 3D view shows the old drawing.
//
//   prelude.js  the heat: its fuel, how it burns, how it is shown      moves.js  which moves, and the colour of their fire
//   edits.js    marking what a move draws, and drawing it

/** Between two steps of the fire: battle frames. Redrawn every other frame, as a hand-drawn flame is. */
const PB_FLAME_STEP = 2;
const PB_FLAME_PAD = 40; // the fire's field reaches this far past the arena's edges
const PB_FLAME_WHOLE = 4e6; // an arena of more battle units² than this (Royale's island: a billion) has fire only in view...
const PB_FLAME_ROUND = 300; // ... and this far round it
const PB_FLAME_SOFTEN = 3; // how far the fuel's shape is smeared: thorns thinner than this go out
const PB_FLAME_SPARK = 1.7; // a particle no larger than this is a spark, shown as it is

/** The fire of the move whose code is running (a name in PB_FLAME_COLORS), or null: what it adds now is marked with it (edits.js). */
let pbFlameNow = null;

/**
 * How hot a colour of a move's drawing is, 0..1, or null if it is no part of its fire.
 * Fire is bright or deeply coloured; earth, rock and smoke of the same hue are neither. The ink its shapes are outlined in gives no heat.
 */
function pbFlameHeat(r, g, b, fire) {
  const { hues } = PB_FLAME_COLORS[fire],
    max = Math.max(r, g, b),
    range = max - Math.min(r, g, b);
  if (max < 45) return 0; // ink
  if (range < 5 || (max < 205 && range / max < 0.72)) return null; // white and grey, then earth
  const sector = max === r ? (g - b) / range : max === g ? 2 + (b - r) / range : 4 + (r - g) / range,
    hue = (sector * 60 - hues[0] + 360) % 360;
  return hue > hues[1] - hues[0] ? null : Math.max(0, ((r + g + b) / 765 - 0.1) / 0.9);
}

/** pbFlameHeat of a canvas's fillStyle: { heat, alpha }, or null. */
const pbFlameHeatOf = (() => {
  const known = new Map();
  return (style, fire) => {
    if (typeof style !== 'string') return null; // a gradient or a pattern
    const key = `${fire} ${style}`;
    if (!known.has(key)) {
      const [r, g, b, alpha = 1] =
          style[0] === '#' ? [1, 3, 5].map((i) => parseInt(style.slice(i, i + 2), 16)) : style.match(/[\d.]+/g).map(Number),
        heat = pbFlameHeat(r, g, b, fire);
      known.set(key, heat === null || (!heat && alpha < 0.7) ? null : { heat, alpha }); // (faint black is a shadow)
    }
    return known.get(key);
  };
})();

/**
 * A brush drawing code uses as the canvas it is given: what it paints in the fire's colours goes to the fuel, all else to the screen.
 * It keeps the box its fuel lies in (`box`, in the fuel's pixels), so that no more than that is read back.
 */
const pbFlameBrush = (() => {
  const PAINTS = { fill: 'fillStyle', fillRect: 'fillStyle', stroke: 'strokeStyle', strokeRect: 'strokeStyle' };
  const LINE = ['lineWidth', 'lineCap', 'lineJoin', 'globalAlpha'];
  const corners = (x, y, w, h) => [x, y, x + w, y, x, y + h, x + w, y + h];
  /** The points a piece of a path lies between. */
  const PATHS = {
    moveTo: (x, y) => [x, y],
    lineTo: (x, y) => [x, y],
    quadraticCurveTo: (...points) => points,
    bezierCurveTo: (...points) => points,
    arcTo: (x1, y1, x2, y2) => [x1, y1, x2, y2],
    arc: (x, y, r) => corners(x - r, y - r, 2 * r, 2 * r),
    ellipse: (x, y, rx, ry, turn) => {
      const w = turn ? Math.max(rx, ry) : rx,
        h = turn ? w : ry;
      return corners(x - w, y - h, 2 * w, 2 * h);
    },
    rect: corners,
    roundRect: corners,
  };
  /** The canvas's moves as matrices [a, b, c, d, e, f]. */
  const MOVES = {
    translate: (x, y) => [1, 0, 0, 1, x, y],
    scale: (x, y) => [x, 0, 0, y, 0, 0],
    rotate: (angle) => [Math.cos(angle), Math.sin(angle), -Math.sin(angle), Math.cos(angle), 0, 0],
    transform: (...m) => m,
  };
  const times = ([a, b, c, d, e, f], [A, B, C, D, E, F]) => [
    a * A + c * B,
    b * A + d * B,
    a * C + c * D,
    b * C + d * D,
    a * E + c * F + e,
    b * E + d * F + f,
  ];
  const noBox = () => [Infinity, Infinity, -Infinity, -Infinity];
  /** Widens a box to hold the points (x, y, x, y, ...), as the matrix puts them, and `margin` round them. */
  function widen(box, [a, b, c, d, e, f], points, margin = 0) {
    for (let i = 0; i < points.length; i += 2) {
      const x = a * points[i] + c * points[i + 1] + e,
        y = b * points[i] + d * points[i + 1] + f;
      if (x - margin < box[0]) box[0] = x - margin;
      if (y - margin < box[1]) box[1] = y - margin;
      if (x + margin > box[2]) box[2] = x + margin;
      if (y + margin > box[3]) box[3] = y + margin;
    }
  }
  const IDENTITY = [1, 0, 0, 1, 0, 0];

  class FlameBrush {
    /** Starts a frame: `fuel` is blank and drawn in the units `screen` is. */
    begin(screen, fuelFromScreen) {
      const { a, b, c, d, e, f } = this.fuel.getTransform();
      Object.assign(this, { screen, fuelFromScreen, matrix: [a, b, c, d, e, f], saved: [], path: noBox(), box: noBox(), later: [] });
    }
    /** Keeps a drawing for when this frame's fire is shown, to go over it, drawn where the screen stands now. */
    over(draw) {
      const at = this.screen.getTransform();
      this.later.push((ctx) => {
        ctx.save();
        ctx.setTransform(at);
        draw(ctx);
        ctx.restore();
      });
    }
    save() {
      this.screen.save();
      this.fuel.save();
      this.saved.push(this.matrix);
    }
    restore() {
      this.screen.restore();
      this.fuel.restore();
      this.matrix = this.saved.pop() || this.matrix;
    }
    beginPath() {
      this.screen.beginPath();
      this.fuel.beginPath();
      this.path = noBox();
    }
    setTransform(...to) {
      this.screen.setTransform(...to);
      const m = this.fuelFromScreen.multiply(this.screen.getTransform());
      this.fuel.setTransform(m);
      this.matrix = [m.a, m.b, m.c, m.d, m.e, m.f];
    }
    resetTransform() {
      this.setTransform(1, 0, 0, 1, 0, 0);
    }
    /** An image of fuel, or the part of one from (fromX, fromY) on. */
    burn(image, w, h, x, y, fromX = 0, fromY = 0) {
      widen(this.box, this.matrix, corners(x, y, w, h));
      this.fuel.drawImage(image, fromX, fromY, w, h, x, y, w, h);
    }
  }
  /** The rest, from the browser's own list of what a canvas can do, so none is missing. */
  function complete(brush) {
    for (const name of Object.getOwnPropertyNames(CanvasRenderingContext2D.prototype)) {
      if (Object.hasOwn(brush, name)) continue;
      const { value } = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, name);
      if (typeof value !== 'function')
        Object.defineProperty(brush, name, {
          get() {
            return this.screen[name];
          },
          set(to) {
            this.screen[name] = to;
          },
        });
      else if (PATHS[name] || MOVES[name] || name === 'closePath' || name === 'clip' || name === 'setLineDash')
        brush[name] = function (...args) {
          this.screen[name](...args);
          this.fuel[name](...args);
          if (PATHS[name]) widen(this.path, this.matrix, PATHS[name](...args));
          else if (MOVES[name]) this.matrix = times(this.matrix, MOVES[name](...args));
        };
      else if (PAINTS[name])
        brush[name] = function (...args) {
          const { screen, fuel, matrix } = this,
            lights = screen.globalCompositeOperation === 'source-over' || screen.globalCompositeOperation === 'lighter',
            rect = name.endsWith('Rect'),
            wash = rect && args[2] > 200 && args[3] > 200, // light over the whole view
            lit = lights && !wash && pbFlameHeatOf(screen[PAINTS[name]], this.fire);
          if (!lit) return screen[name](...args);
          for (const property of LINE) fuel[property] = screen[property];
          fuel[PAINTS[name]] = `rgba(${Math.round(lit.heat * 255)},0,0,${lit.alpha})`;
          fuel[name](...args);
          const line = name.startsWith('stroke') ? screen.lineWidth * Math.hypot(matrix[0], matrix[1]) : 0;
          if (rect) widen(this.box, matrix, corners(...args), line);
          else if (this.path[0] <= this.path[2]) widen(this.box, IDENTITY, this.path, line);
        };
      else
        brush[name] = function (...args) {
          return this.screen[name](...args);
        };
    }
    return brush;
  }

  let ready = null;
  return (fuel, fire) => {
    ready ||= complete(FlameBrush.prototype);
    return Object.assign(new FlameBrush(), { fuel, fire });
  };
})();

/** Makes a canvas at least that large; it is never made smaller. */
function pbFlameFit(canvas, w, h) {
  if (canvas.width < w || canvas.height < h)
    Object.assign(canvas, { width: Math.max(canvas.width, w), height: Math.max(canvas.height, h) });
}

/**
 * Shows a painting some moves make out of sight first, its pixels snapped to a few colours: the burning ones go to the fuel.
 * @param {{ g: CanvasRenderingContext2D, w: number, h: number, box: number[], pbX?: number, pbY?: number }} painting
 *   box: the part painted, in battle units; pbX, pbY: where the arena's corner is on it, if not at its margin (patch 40)
 * @param {number} margin  the painting's, left of and above the arena
 */
const pbFlamePainting = (() => {
  let parts = null;
  return (brush, painting, margin) => {
    const { screen, fuel, fire } = brush,
      { g, w, h, box, pbX = margin, pbY = margin } = painting;
    const x = Math.max(0, Math.floor(box[0] + pbX) - 2),
      y = Math.max(0, Math.floor(box[1] + pbY) - 2),
      outW = Math.min(w, Math.ceil(box[2] + pbX) + 2) - x,
      outH = Math.min(h, Math.ceil(box[3] + pbY) + 2) - y;
    if (outW <= 0 || outH <= 0) return;
    const rest = g.getImageData(x, y, outW, outH),
      burning = g.createImageData(outW, outH),
      from = new Uint32Array(rest.data.buffer),
      to = new Uint32Array(burning.data.buffer),
      heats = new Map();
    let left = 0; // how many pixels are no fire
    for (let i = 0; i < from.length; i++) {
      const color = from[i];
      if (!color) continue;
      if (!heats.has(color)) heats.set(color, pbFlameHeat(color & 255, (color >> 8) & 255, (color >> 16) & 255, fire));
      const heat = heats.get(color);
      if (heat === null) {
        left++;
        continue;
      }
      to[i] = ((color & 0xff000000) | Math.round(heat * 255)) >>> 0;
      from[i] = 0;
    }
    parts ||= [false, true].map((willReadFrequently) => document.createElement('canvas').getContext('2d', { willReadFrequently }));
    const [plain, hot] = parts;
    for (const { canvas } of parts) pbFlameFit(canvas, outW, outH);
    if (left) {
      plain.putImageData(rest, 0, 0);
      screen.drawImage(plain.canvas, 0, 0, outW, outH, x - pbX, y - pbY, outW, outH);
    }
    hot.putImageData(burning, 0, 0);
    fuel.globalAlpha = screen.globalAlpha;
    brush.burn(hot.canvas, outW, outH, x - pbX, y - pbY);
  };
})();

/**
 * A fire of one colour in one layer of the battle: the heat of every point of the arena, or of a part of it, a battle unit apart.
 * @typedef {object} PbFlameField
 * @property {Float32Array} heat  w x h, its corner at (x, y) of the arena
 * @property {number[] | null} hot  [left, top, right, bottom] of the part that burns
 * @property {{ x: number, y: number, w: number, h: number, frame: number }} view  the part on screen, which its fuel covers, and the
 *   frame that fuel was last drawn in
 * @property {CanvasRenderingContext2D} shown  what burns, as last painted
 */

/** @returns {PbFlameField} */
function pbFlameField(fire, { x, y, w, h }) {
  const fuel = document.createElement('canvas').getContext('2d', { alpha: false, willReadFrequently: true });
  return {
    fire,
    x,
    y,
    w,
    h,
    heat: new Float32Array(w * h),
    hot: null,
    step: -1,
    fuel,
    view: { frame: -1 },
    brush: pbFlameBrush(fuel, fire),
    shown: document.createElement('canvas').getContext('2d'),
  };
}

/** The part of the arena, { x, y, w, h }, a fire needs a field for when `seen` of it is in view; `field` itself if that will do. */
function pbFlameArea(battle, seen, field) {
  const w = battle.W + 2 * PB_FLAME_PAD,
    h = battle.H + 2 * PB_FLAME_PAD;
  // (the arena may have turned: patch 28)
  if (w * h <= PB_FLAME_WHOLE) return field?.w === w && field.h === h ? field : { x: -PB_FLAME_PAD, y: -PB_FLAME_PAD, w, h };
  const isInside =
    field && seen.x >= field.x && seen.y >= field.y && seen.x + seen.w <= field.x + field.w && seen.y + seen.h <= field.y + field.h;
  if (isInside) return field;
  const round = PB_FLAME_ROUND;
  return { x: seen.x - round, y: seen.y - round, w: seen.w + 2 * round, h: seen.h + 2 * round };
}

/** A field moved to another part of a large arena: what burns in both goes on burning. */
function pbFlameMove(field, area) {
  const moved = { ...field, ...area, heat: new Float32Array(area.w * area.h), hot: null, step: -1 };
  if (!field.hot) return moved;
  // (the points at the edges are never burnt, so heat brought there would stay: see pbFlameBurn)
  const dx = field.x - area.x,
    dy = field.y - area.y,
    left = Math.max(3, field.hot[0] + dx),
    top = Math.max(0, field.hot[1] + dy),
    right = Math.min(area.w - 4, field.hot[2] + dx),
    bottom = Math.min(area.h - 3, field.hot[3] + dy);
  if (left > right || top > bottom) return moved;
  for (let y = top; y <= bottom; y++) {
    const from = (y - dy) * field.w - dx;
    moved.heat.set(field.heat.subarray(from + left, from + right + 1), y * area.w + left);
  }
  moved.hot = [left, top, right, bottom];
  return moved;
}

/** The brush for what burns in that layer and colour this frame. `ctx` draws in the arena's own units. */
function pbFlameBrushFor(battle, ctx, layer, fire) {
  const fields = (battle.pbFlames ||= new Map()),
    key = `${layer} ${fire}`;
  let field = fields.get(key);
  if (field?.view.frame !== battle.frame) {
    const toScreen = ctx.getTransform(),
      toArena = toScreen.inverse(),
      corners = [0, ctx.canvas.width].flatMap((x) => [0, ctx.canvas.height].map((y) => toArena.transformPoint({ x, y }))),
      xs = corners.map((p) => p.x),
      ys = corners.map((p) => p.y),
      left = Math.max(-PB_FLAME_PAD, Math.floor(Math.min(...xs))),
      top = Math.max(-PB_FLAME_PAD, Math.floor(Math.min(...ys))),
      w = Math.max(1, Math.min(battle.W + PB_FLAME_PAD, Math.ceil(Math.max(...xs))) - left),
      h = Math.max(1, Math.min(battle.H + PB_FLAME_PAD, Math.ceil(Math.max(...ys))) - top),
      area = pbFlameArea(battle, { x: left, y: top, w, h }, field);
    if (area !== field) {
      const isPart = area.w * area.h < (battle.W + 2 * PB_FLAME_PAD) * (battle.H + 2 * PB_FLAME_PAD);
      fields.set(key, (field = field && isPart ? pbFlameMove(field, area) : pbFlameField(fire, area)));
    }
    const { view, fuel, brush } = field;
    Object.assign(view, { x: left - field.x, y: top - field.y, w, h, frame: battle.frame });
    pbFlameFit(fuel.canvas, w, h);
    fuel.setTransform(1, 0, 0, 1, 0, 0);
    Object.assign(fuel, { globalCompositeOperation: 'source-over', globalAlpha: 1, fillStyle: '#000' });
    fuel.fillRect(0, 0, w, h);
    fuel.globalCompositeOperation = 'lighten'; // the hottest of what overlaps
    fuel.translate(-left, -top);
    brush.begin(ctx, fuel.getTransform().multiply(toArena));
  }
  return field.brush;
}

/** The fuel drawn this frame as heat, smeared: { x, y, w, h, heat } in the field's units, or null if none was. */
function pbFlameReadFuel({ view: { x, y, w, h }, fuel, brush: { box } }) {
  const left = Math.max(0, Math.floor(box[0]) - 1),
    top = Math.max(0, Math.floor(box[1]) - 1),
    inW = Math.min(w, Math.ceil(box[2]) + 1) - left,
    inH = Math.min(h, Math.ceil(box[3]) + 1) - top;
  if (!(inW > 0 && inH > 0)) return null;
  const pixels = fuel.getImageData(left, top, inW, inH).data,
    pad = PB_FLAME_SOFTEN,
    side = 2 * pad + 1,
    outW = inW + 2 * pad,
    outH = inH + 2 * pad,
    along = new Float32Array(outW * inH),
    heat = new Float32Array(outW * outH),
    column = new Float32Array(outW);
  // Each point becomes the mean of those round it, along the rows and then down the columns: running sums.
  for (let row = 0; row < inH; row++)
    for (let col = 0, sum = 0; col < outW; col++) {
      if (col < inW) sum += pixels[(row * inW + col) * 4];
      if (col >= side) sum -= pixels[(row * inW + col - side) * 4];
      along[row * outW + col] = sum;
    }
  for (let row = 0; row < outH; row++)
    for (let col = 0; col < outW; col++) {
      if (row < inH) column[col] += along[row * outW + col];
      if (row >= side) column[col] -= along[(row - side) * outW + col];
      heat[row * outW + col] = column[col] / (255 * side * side);
    }
  return { x: x + left - pad, y: y + top - pad, w: outW, h: outH, heat };
}

/** pbFireNoise (patch 33) with bumps w points wide and h high, worked out once: it repeats every 32 of them.
 *  @returns {{ w: number, h: number, at: Float32Array }} */
function pbFlameNoise(w, h) {
  const at = new Float32Array(32 * w * 32 * h);
  for (let i = 0; i < at.length; i++) at[i] = pbFireNoise((i % (32 * w)) / w, Math.floor(i / (32 * w)) / h);
  return { w: 32 * w, h: 32 * h, at };
}

/** One step of the fire: its heat climbs, sways and cools, and the fuel lights it again. `t` counts the steps. */
const pbFlameBurn = (() => {
  let licks = null, // as wide as a paw, climbing with the heat
    embers = null; // smaller and faster: how unevenly the fuel burns
  return (field, fuel, t) => {
    licks ||= pbFlameNoise(5.5, 10);
    embers ||= pbFlameNoise(4, 7);
    const { heat, w, h, hot } = field,
      left = Math.max(3, Math.min(hot ? hot[0] - 2 : w, fuel ? fuel.x : w)),
      top = Math.max(0, Math.min(hot ? hot[1] - 2 : h, fuel ? fuel.y : h)),
      right = Math.min(w - 4, Math.max(hot ? hot[2] + 2 : 0, fuel ? fuel.x + fuel.w - 1 : 0)),
      bottom = Math.min(h - 3, Math.max(hot ? hot[3] : 0, fuel ? fuel.y + fuel.h - 1 : 0));
    let [minX, minY, maxX, maxY] = [w, h, -1, -1];
    // From the top down: each row takes the heat of one that has not been written yet.
    for (let y = top; y <= bottom; y++) {
      const lickRow = (Math.round(y + t * 2.1) % licks.h) * licks.w,
        emberRow = (Math.round(y + t * 2.8) % embers.h) * embers.w,
        fed = fuel && y >= fuel.y && y < fuel.y + fuel.h,
        fuelRow = fed ? (y - fuel.y) * fuel.w - fuel.x : 0,
        fuelFrom = fed ? fuel.x : w,
        fuelTo = fed ? fuel.x + fuel.w : 0;
      for (let x = left; x <= right; x++) {
        const at = y * w + x,
          lick = licks.at[lickRow + (x % licks.w)],
          below = at + 2 * w + (lick > 0.66 ? 1 : lick < 0.34 ? -1 : 0);
        let value = (heat[below - 1] + 2 * heat[below] + heat[below + 1]) / 4 - 0.2 * lick * lick - 0.012;
        if (x >= fuelFrom && x < fuelTo) {
          const lit = fuel.heat[fuelRow + x];
          if (lit > 0.02) value = Math.max(value, lit * 1.75 - 0.1 - 0.35 * embers.at[emberRow + (x % embers.w)]);
        }
        if (value <= 0) {
          heat[at] = 0;
          continue;
        }
        heat[at] = Math.min(1.1, value);
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        maxY = y;
      }
    }
    field.hot = maxY < 0 ? null : [minX, minY, maxX, maxY];
  };
})();

/** Paints the fire in its bands of colour on its own canvas. */
const pbFlamePaint = (() => {
  const SHADES = 128,
    HOTTEST = 1.1,
    palettes = {};
  const paletteOf = (fire) =>
    (palettes[fire] ||= Uint32Array.from({ length: SHADES }, (_, i) => {
      const band = PB_FLAME_COLORS[fire].bands.findLast(([from]) => (i / SHADES) * HOTTEST >= from);
      if (!i || !band) return 0;
      const [, [r, g, b], alpha] = band;
      return ((Math.round(alpha * 255) << 24) | (b << 16) | (g << 8) | r) >>> 0;
    }));
  return ({ heat, w, hot: [left, top, right, bottom], fire, shown }) => {
    const image = shown.createImageData(right - left + 1, bottom - top + 1),
      pixels = new Uint32Array(image.data.buffer),
      palette = paletteOf(fire);
    for (let y = top, i = 0; y <= bottom; y++)
      for (let x = left; x <= right; x++, i++) pixels[i] = palette[Math.min(SHADES - 1, (heat[y * w + x] * (SHADES / HOTTEST)) | 0)];
    pbFlameFit(shown.canvas, image.width, image.height);
    shown.putImageData(image, 0, 0);
  };
})();

/** Burns and shows the fires of a layer, once all its fuel for this frame is drawn. */
function pbFlamesBurn(battle, ctx, layer) {
  for (const [key, field] of battle.pbFlames || []) {
    if (!key.startsWith(`${layer} `)) continue;
    const step = Math.floor(battle.frame / PB_FLAME_STEP),
      fed = field.view.frame === battle.frame;
    if (!fed && !field.hot) continue;
    if (field.step !== step) {
      field.step = step;
      pbFlameBurn(field, fed ? pbFlameReadFuel(field) : null, step);
      if (field.hot) pbFlamePaint(field);
    }
    if (field.hot) {
      const [left, top, right, bottom] = field.hot,
        w = right - left + 1,
        h = bottom - top + 1;
      ctx.globalAlpha = 1;
      ctx.drawImage(field.shown.canvas, 0, 0, w, h, field.x + left, field.y + top, w, h);
    }
    for (const draw of field.brush.later.splice(0)) draw(ctx);
  }
}

/** Draws over the living fire when `ctx` is a flame brush, else now: what a Fire move shows in front of its flames. */
const pbFlameOver = (ctx, draw) => (ctx.fuel ? ctx.over(draw) : draw(ctx));

/** Draws one of the battle's visuals: as fuel if it is a Fire move's, else as it is. `wipe` is the engine's own clipping of it. */
function pbFlameVisual(battle, ctx, layer, visual, wipe) {
  if (visual.pbFlame === 'water' || visual.pbFlame === 'mud') return pbWaterVisual(battle, ctx, visual, wipe);
  const brush = visual.pbFlame ? pbFlameBrushFor(battle, ctx, layer, visual.pbFlame) : ctx,
    wiped = wipe(brush, visual, battle);
  visual.draw(brush, battle.frame, visual.age);
  if (wiped) brush.restore();
}

/** Draws a layer's particles: a Fire move's are fuel too, its sparks and glows aside. */
function pbFlameParticles(battle, ctx, layer, drawParticle) {
  for (const p of battle.fx.list) {
    if (p.layer !== layer) continue;
    const size = p.size + (p.size1 - p.size) * (p.t / p.life),
      burns = p.pbFlame && PB_FLAME_COLORS[p.pbFlame] && p.shape !== 'glow' && (p.shape !== 'px' || size > PB_FLAME_SPARK);
    if (!burns) drawParticle(ctx, p);
    // A square of fire is a puff of it: rounder, and wide enough to hold its heat.
    else if (p.shape === 'px') drawParticle(pbFlameBrushFor(battle, ctx, layer, p.pbFlame), { ...p, shape: 'pxball', size, size1: size });
    else drawParticle(pbFlameBrushFor(battle, ctx, layer, p.pbFlame), p);
  }
}

/** The layer of what stands among the Pokémon: those drawn between the same two of them burn together. */
const pbFlameAmong = (battle) => `among${battle.pbFlameSlot || 0}`;

/** Before each Pokémon is drawn: the fires behind it are shown, and what is drawn next burns in front of it. */
function pbFlamesBehind(battle, ctx) {
  pbFlamesBurn(battle, ctx, pbFlameAmong(battle));
  battle.pbFlameSlot = (battle.pbFlameSlot || 0) + 1;
}

/** After all that stands among the Pokémon is drawn: the fires in front of the last one. One trapped in a ring of fire (Fire Spin) for
 *  seconds is seen through it. */
function pbFlamesInFront(battle, ctx) {
  pbFlamesBurn(battle, ctx, pbFlameAmong(battle));
  battle.pbFlameSlot = 0;
  for (const fighter of battle.fighters) {
    if (fighter.hidden || !(fighter.trap31 || fighter.trapYTB)) continue;
    const { alpha } = fighter;
    fighter.alpha = alpha * 0.55;
    fighter.draw(ctx, battle.scratch);
    fighter.alpha = alpha;
  }
}
