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
const PB_FLAME_STRETCH = 16; // the heat is worked out in stretches of a row this long: a stretch that is cold costs nothing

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

/** pbFlameHeat of a canvas's fillStyle: { heat, alpha, fuel: the colour it is drawn in as fuel }, or null.
 *  @param {() => string} [spelled] the style as the canvas spells it, for one that is written another way ('white', '#fff') */
const pbFlameHeatOf = (() => {
  const known = {},
    PLAIN = /^(#[\da-f]{6}|rgba?\([\d., ]+\))$/i;
  return (style, fire, spelled) => {
    if (typeof style !== 'string') return null; // a gradient or a pattern
    const ofFire = (known[fire] ||= new Map());
    let lit = ofFire.get(style);
    if (lit === undefined) {
      const plain = PLAIN.test(style) ? style : spelled(),
        [r, g, b, alpha = 1] =
          plain[0] === '#' ? [1, 3, 5].map((i) => parseInt(plain.slice(i, i + 2), 16)) : plain.match(/[\d.]+/g).map(Number),
        heat = pbFlameHeat(r, g, b, fire);
      // (faint black is a shadow)
      lit = heat === null || (!heat && alpha < 0.7) ? null : { heat, alpha, fuel: `rgba(${Math.round(heat * 255)},0,0,${alpha})` };
      ofFire.set(style, lit);
    }
    return lit;
  };
})();

/**
 * A brush drawing code uses as the canvas it is given: what it paints in the fire's colours goes to the fuel, all else to the screen.
 * It keeps the box its fuel lies in (`box`, in the fuel's pixels), so that no more than that is read back; and what it is told of colours
 * and lines, which the screen hears of only when it is painted on: asking a canvas, and telling it, costs more than the painting. In a
 * frame between two steps of the fire (`isRead`) nobody looks at the fuel, and none is drawn.
 */
const pbFlameBrush = (() => {
  const PAINTS = { fill: 'fillStyle', fillRect: 'fillStyle', stroke: 'strokeStyle', strokeRect: 'strokeStyle' };
  const LINE = ['lineWidth', 'lineCap', 'lineJoin'];
  /** What it keeps, and which values a canvas takes: any other it ignores. */
  const isStyle = (to) => typeof to === 'string' || (typeof to === 'object' && to !== null);
  const KEPT = {
    fillStyle: isStyle,
    strokeStyle: isStyle,
    globalAlpha: (to) => to >= 0 && to <= 1,
    globalCompositeOperation: isStyle,
    lineWidth: (to) => to > 0 && to < Infinity,
    lineCap: isStyle,
    lineJoin: isStyle,
  };
  const KEPT_NAMES = Object.keys(KEPT);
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
    begin(screen, fuelFromScreen, isRead) {
      const { a, b, c, d, e, f } = this.fuel.getTransform();
      Object.assign(this, { screen, fuelFromScreen, isRead, now: {}, late: 0 });
      Object.assign(this, { matrix: [a, b, c, d, e, f], saved: [], path: noBox(), box: noBox(), later: [] });
      this.look();
    }
    /** Colours and lines as the screen has them, on which others have painted since. */
    look() {
      for (const name of KEPT_NAMES) this.now[name] = this.screen[name];
    }
    /** The screen, told of all that has changed. */
    tell() {
      const { screen, now, late } = this;
      if (late) KEPT_NAMES.forEach((name, i) => late & (1 << i) && (screen[name] = now[name]));
      this.late = 0;
      return screen;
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
      this.tell().save();
      if (this.isRead) this.fuel.save();
      this.saved.push({ matrix: this.matrix, now: { ...this.now } });
    }
    restore() {
      const last = this.saved.pop();
      if (!last) return;
      this.screen.restore();
      if (this.isRead) this.fuel.restore();
      Object.assign(this, last, { late: 0 });
    }
    beginPath() {
      this.screen.beginPath();
      if (!this.isRead) return;
      this.fuel.beginPath();
      this.path = noBox();
    }
    setTransform(...to) {
      this.screen.setTransform(...to);
      if (!this.isRead) return;
      const m = this.fuelFromScreen.multiply(this.screen.getTransform());
      this.fuel.setTransform(m);
      this.matrix = [m.a, m.b, m.c, m.d, m.e, m.f];
    }
    resetTransform() {
      this.setTransform(1, 0, 0, 1, 0, 0);
    }
    /** An image of fuel, or the part of one from (fromX, fromY) on. */
    burn(image, w, h, x, y, fromX = 0, fromY = 0) {
      if (!this.isRead) return;
      widen(this.box, this.matrix, corners(x, y, w, h));
      this.fuel.drawImage(image, fromX, fromY, w, h, x, y, w, h);
    }
  }
  /** The rest, from the browser's own list of what a canvas can do, so none is missing. */
  function complete(brush) {
    for (const name of Object.getOwnPropertyNames(CanvasRenderingContext2D.prototype)) {
      if (Object.hasOwn(brush, name)) continue;
      const { value } = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, name),
        bit = 1 << KEPT_NAMES.indexOf(name);
      if (typeof value !== 'function')
        Object.defineProperty(brush, name, {
          get() {
            return this.tell()[name];
          },
          set: KEPT[name]
            ? function (to) {
                if (!KEPT[name](to)) return;
                this.now[name] = to;
                this.late |= bit;
              }
            : function (to) {
                this.screen[name] = to;
              },
        });
      else if (PATHS[name] || MOVES[name] || name === 'closePath' || name === 'clip' || name === 'setLineDash')
        brush[name] = function (...args) {
          this.screen[name](...args);
          if (!this.isRead) return;
          this.fuel[name](...args);
          if (PATHS[name]) widen(this.path, this.matrix, PATHS[name](...args));
          else if (MOVES[name]) this.matrix = times(this.matrix, MOVES[name](...args));
        };
      else if (PAINTS[name]) {
        const style = PAINTS[name],
          rect = name.endsWith('Rect'),
          isLine = name.startsWith('stroke');
        brush[name] = function (...args) {
          const { now, fuel, matrix } = this,
            lights = now.globalCompositeOperation === 'source-over' || now.globalCompositeOperation === 'lighter',
            wash = rect && args[2] > 200 && args[3] > 200, // light over the whole view
            lit = lights && !wash && pbFlameHeatOf(now[style], this.fire, () => this.tell()[style]);
          if (!lit) return this.tell()[name](...args);
          if (!this.isRead || !lit.heat) return; // (ink lights nothing: only what is hotter than the rest shows)
          fuel.globalAlpha = now.globalAlpha;
          fuel[style] = lit.fuel;
          if (isLine) for (const property of LINE) fuel[property] = now[property];
          fuel[name](...args);
          const line = isLine ? now.lineWidth * Math.hypot(matrix[0], matrix[1]) : 0;
          if (rect) widen(this.box, matrix, corners(...args), line);
          else if (this.path[0] <= this.path[2]) widen(this.box, IDENTITY, this.path, line);
        };
      } else
        brush[name] = function (...args) {
          return this.tell()[name](...args);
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
    const { fuel, fire } = brush,
      screen = brush.tell(),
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
    if (!brush.isRead) return;
    hot.putImageData(burning, 0, 0);
    fuel.globalAlpha = brush.globalAlpha;
    brush.burn(hot.canvas, outW, outH, x - pbX, y - pbY);
  };
})();

/**
 * A fire of one colour in one layer of the battle: the heat of every point of the arena, or of a part of it, a battle unit apart.
 * @typedef {object} PbFlameField
 * @property {Float32Array} heat  w x h, its corner at (x, y) of the arena
 * @property {number[] | null} hot  [left, top, right, bottom] of the part that burns
 * @property {Uint8Array} [live]  which stretches of its rows have heat in them (pbFlameLive)
 * @property {number} phase  0 or 1: the fires of a battle take their steps by turns, one half of them in every frame
 * @property {{ x: number, y: number, w: number, h: number, frame: number }} view  the part on screen, which its fuel covers, and the
 *   frame that fuel was last drawn in
 * @property {CanvasRenderingContext2D} shown  what burns, as last painted
 */

/** @returns {PbFlameField} */
function pbFlameField(fire, { x, y, w, h }, phase) {
  const fuel = document.createElement('canvas').getContext('2d', { alpha: false, willReadFrequently: true });
  return {
    fire,
    x,
    y,
    w,
    h,
    heat: new Float32Array(w * h),
    hot: null,
    phase,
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
  const moved = { ...field, ...area, heat: new Float32Array(area.w * area.h), hot: null, live: null, step: -1 };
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

/** The step a fire is at. */
const pbFlameStepOf = ({ frame }, { phase }) => Math.floor((frame + phase) / PB_FLAME_STEP);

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
      fields.set(key, (field = field && isPart ? pbFlameMove(field, area) : pbFlameField(fire, area, fields.size % 2)));
    }
    const { view, fuel, brush } = field,
      isRead = field.step !== pbFlameStepOf(battle, field);
    Object.assign(view, { x: left - field.x, y: top - field.y, w, h, frame: battle.frame });
    pbFlameFit(fuel.canvas, w, h);
    fuel.setTransform(1, 0, 0, 1, 0, 0);
    if (isRead) {
      Object.assign(fuel, { globalCompositeOperation: 'source-over', globalAlpha: 1, fillStyle: '#000' });
      fuel.fillRect(0, 0, w, h);
      fuel.globalCompositeOperation = 'lighten'; // the hottest of what overlaps
    }
    fuel.translate(-left, -top);
    brush.begin(ctx, fuel.getTransform().multiply(toArena), isRead);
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
  const pixels = new Uint32Array(fuel.getImageData(left, top, inW, inH).data.buffer),
    pad = PB_FLAME_SOFTEN,
    side = 2 * pad + 1,
    outW = inW + 2 * pad,
    outH = inH + 2 * pad,
    along = new Uint16Array(outW * inH),
    lit = new Uint8Array(inH), // the rows with fuel in them
    heat = new Float32Array(outW * outH),
    column = new Uint16Array(outW),
    part = 1 / (255 * side * side),
    black = 0xff000000;
  // Each point becomes the mean of those round it, along the rows and then down the columns: running sums.
  for (let row = 0; row < inH; row++) {
    const from = row * inW,
      to = row * outW;
    let col = 0;
    while (col < inW && pixels[from + col] === black) col++;
    if (col === inW) continue;
    lit[row] = 1;
    for (let sum = 0; col < outW; col++) {
      if (col < inW) sum += pixels[from + col] & 255;
      if (col >= side) sum -= pixels[from + col - side] & 255;
      along[to + col] = sum;
    }
  }
  for (let row = 0, last = -side; row < outH; row++) {
    const to = row * outW;
    if (lit[row]) {
      last = row;
      for (let col = 0; col < outW; col++) column[col] += along[to + col];
    }
    if (lit[row - side]) for (let col = 0; col < outW; col++) column[col] -= along[to - side * outW + col];
    if (row - last < side) for (let col = 0; col < outW; col++) heat[to + col] = column[col] * part;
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

/** Which stretches of a field's rows have heat in them, taking all of the part that burns for hot. */
function pbFlameLive({ w, h, hot }) {
  const across = Math.ceil(w / PB_FLAME_STRETCH),
    live = new Uint8Array(across * h);
  if (hot)
    for (let y = hot[1]; y <= hot[3]; y++)
      live.fill(1, y * across + Math.floor(hot[0] / PB_FLAME_STRETCH), y * across + Math.floor(hot[2] / PB_FLAME_STRETCH) + 1);
  return live;
}

/** One step of the fire: its heat climbs, sways and cools, and the fuel lights it again. `t` counts the steps. */
const pbFlameBurn = (() => {
  let licks = null, // as wide as a paw, climbing with the heat
    embers = null; // smaller and faster: how unevenly the fuel burns
  return (field, fuel, t) => {
    licks ||= pbFlameNoise(5.5, 10);
    embers ||= pbFlameNoise(4, 7);
    const { heat, w, h, hot } = field,
      live = (field.live ||= pbFlameLive(field)),
      across = Math.ceil(w / PB_FLAME_STRETCH);
    let [minX, minY, maxX, maxY] = [w, h, -1, -1];
    if (hot) {
      const left = Math.max(3, hot[0] - 2),
        right = Math.min(w - 4, hot[2] + 2),
        bottom = Math.min(h - 3, hot[3]),
        firstStretch = Math.floor(left / PB_FLAME_STRETCH),
        lastStretch = Math.floor(right / PB_FLAME_STRETCH);
      // From the top down: each row takes the heat of one that has not been written yet.
      for (let y = Math.max(0, hot[1] - 2); y <= bottom; y++) {
        const lickRow = (Math.round(y + t * 2.1) % licks.h) * licks.w;
        for (let n = firstStretch; n <= lastStretch; n++) {
          const here = y * across + n,
            under = here + 2 * across;
          if (!(live[here] || live[under] || live[under - 1] || live[under + 1])) continue;
          const from = Math.max(left, n * PB_FLAME_STRETCH),
            to = Math.min(right, (n + 1) * PB_FLAME_STRETCH - 1);
          let first = -1,
            last = -1;
          for (let x = from, at = y * w + from, noise = from % licks.w; x <= to; x++, at++) {
            const lick = licks.at[lickRow + noise],
              below = at + 2 * w + (lick > 0.66 ? 1 : lick < 0.34 ? -1 : 0),
              value = (heat[below - 1] + 2 * heat[below] + heat[below + 1]) / 4 - 0.2 * lick * lick - 0.012;
            if (++noise === licks.w) noise = 0;
            if (value <= 0) {
              heat[at] = 0;
              continue;
            }
            heat[at] = value > 1.1 ? 1.1 : value;
            if (first < 0) first = x;
            last = x;
          }
          live[here] = first < 0 ? 0 : 1;
          if (first < 0) continue;
          minX = Math.min(minX, first);
          maxX = Math.max(maxX, last);
          minY = Math.min(minY, y);
          maxY = y;
        }
      }
    }
    if (fuel) {
      const left = Math.max(3, fuel.x),
        right = Math.min(w - 4, fuel.x + fuel.w - 1),
        bottom = Math.min(h - 3, fuel.y + fuel.h - 1);
      for (let y = Math.max(0, fuel.y); y <= bottom; y++) {
        const emberRow = (Math.round(y + t * 2.8) % embers.h) * embers.w,
          fuelRow = (y - fuel.y) * fuel.w - fuel.x;
        for (let x = left; x <= right; x++) {
          const lit = fuel.heat[fuelRow + x];
          if (lit <= 0.02) continue;
          const at = y * w + x,
            value = Math.min(1.1, lit * 1.75 - 0.1 - 0.35 * embers.at[emberRow + (x % embers.w)]);
          if (value <= heat[at]) continue;
          heat[at] = value;
          live[y * across + Math.floor(x / PB_FLAME_STRETCH)] = 1;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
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
  return ({ heat, live, w, hot: [left, top, right, bottom], fire, shown }) => {
    const image = shown.createImageData(right - left + 1, bottom - top + 1),
      pixels = new Uint32Array(image.data.buffer),
      palette = paletteOf(fire),
      across = Math.ceil(w / PB_FLAME_STRETCH);
    for (let y = top; y <= bottom; y++)
      for (let n = Math.floor(left / PB_FLAME_STRETCH); n * PB_FLAME_STRETCH <= right; n++) {
        if (!live[y * across + n]) continue;
        const row = (y - top) * image.width - left,
          to = Math.min(right, (n + 1) * PB_FLAME_STRETCH - 1);
        for (let x = Math.max(left, n * PB_FLAME_STRETCH); x <= to; x++)
          pixels[row + x] = palette[Math.min(SHADES - 1, (heat[y * w + x] * (SHADES / HOTTEST)) | 0)];
      }
    pbFlameFit(shown.canvas, image.width, image.height);
    shown.putImageData(image, 0, 0);
  };
})();

/** Burns and shows the fires of a layer, once all its fuel for this frame is drawn. */
function pbFlamesBurn(battle, ctx, layer) {
  for (const [key, field] of battle.pbFlames || []) {
    if (!key.startsWith(`${layer} `)) continue;
    const step = pbFlameStepOf(battle, field),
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
  const brush = visual.pbFlame ? pbFlameBrushFor(battle, ctx, layer, visual.pbFlame) : ctx;
  if (brush !== ctx) brush.look();
  const wiped = wipe(brush, visual, battle);
  visual.draw(brush, battle.frame, visual.age);
  if (wiped) brush.restore();
  if (brush !== ctx) brush.tell();
}

/** What burns of a particle's shapes that are drawn row by row: a disc, in one stroke. */
const PB_FLAME_DISCS = new Set(['px', 'pxball', 'pxpuff']);

/** Whether any of a particle may be in the picture (`seen`: pbInPicture). Many fly past its edges, and one alone is up to forty rectangles. */
function pbMayBeSeen({ left, top, right, bottom }, p) {
  const long = p.stretch ? Math.hypot(p.vx, p.vy - p.vz) * p.stretch : 0,
    reach = Math.max(p.size, p.size1) * 1.3 * Math.max(2, p.glow || 0) + long + 4,
    y = p.y - p.z;
  return !(p.x + reach < left || p.x - reach > right || y + reach < top || y - reach > bottom);
}

/** Draws a layer's particles: a Fire move's are fuel too, its sparks and glows aside. */
function pbFlameParticles(battle, ctx, layer, drawParticle) {
  const brushes = new Set(),
    seen = battle.pbIs3DView ? null : pbInPicture(ctx); // (patch 129)
  for (const p of battle.fx.list) {
    if (p.layer !== layer) continue;
    const size = p.size + (p.size1 - p.size) * (p.t / p.life),
      burns = p.pbFlame && PB_FLAME_COLORS[p.pbFlame] && p.shape !== 'glow' && (p.shape !== 'px' || size > PB_FLAME_SPARK);
    if (!burns) {
      if (!seen || pbMayBeSeen(seen, p)) drawParticle(ctx, p);
      continue;
    }
    const brush = pbFlameBrushFor(battle, ctx, layer, p.pbFlame);
    brushes.add(brush);
    drawParticle(brush, PB_FLAME_DISCS.has(p.shape) ? { ...p, shape: 'soft', size, size1: size } : p);
  }
  for (const brush of brushes) brush.tell();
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
