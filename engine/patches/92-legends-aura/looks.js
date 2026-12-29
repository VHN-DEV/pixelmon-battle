// Engine patch 92-legends-aura: how each one's power looks (prelude.js says what they are). A look: `from`, the colours of the sprite's
// pixels it starts at (all of the body if there are none), and `reach`, how far round them it is warm (pbAuraFrame); `behind` and `before`,
// what is drawn behind and before the sprite, each (ctx, f, now, { power, row, frame }, glow); `sheds`, what comes off it, once a tick.

/** The flames' and the mist's bands of colour, the coolest first: [[r, g, b], alpha]. */
const PB_AURA_FIRE = pbAuraShades([[[190, 36, 12], 0.35], [[226, 62, 14], 0.8], [[255, 118, 24], 0.95], [[255, 170, 44], 1], [[255, 214, 92], 1], [[255, 240, 170], 1]]); // prettier-ignore
const PB_AURA_WRATH = pbAuraShades([[[14, 2, 10], 0.45], [[40, 4, 22], 0.8], [[116, 6, 44], 0.9], [[196, 18, 78], 0.95], [[246, 70, 134], 1], [[255, 168, 206], 1]]); // prettier-ignore
const PB_AURA_SHINY_WRATH = pbAuraShades([[[16, 4, 2], 0.45], [[48, 10, 4], 0.8], [[122, 30, 10], 0.9], [[206, 65, 22], 0.95], [[240, 136, 44], 1], [[255, 214, 136], 1]]); // prettier-ignore
const PB_AURA_COLD = pbAuraShades([[[96, 176, 255], 0.12], [[124, 198, 255], 0.17], [[160, 220, 255], 0.2], [[196, 236, 255], 0.22], [[226, 248, 255], 0.24], [[255, 255, 255], 0.26]]); // prettier-ignore

const PB_AURA_BOLT = { edge: 'rgba(255,196,0,0.6)', core: '#fffde0' };

const PB_AURA_SHADOW = pbAuraShades([[[14, 6, 28], 0.4], [[40, 14, 74], 0.65], [[78, 28, 138], 0.75], [[124, 54, 206], 0.8], [[180, 110, 250], 0.85], [[226, 188, 255], 0.9]]); // prettier-ignore
/** Entei's: smoke, and fire where it is hot. */
const PB_AURA_VOLCANO = pbAuraShades([[[96, 88, 94], 0.24], [[136, 128, 134], 0.28], [[180, 172, 176], 0.32], [[190, 84, 58], 0.45], [[232, 84, 22], 0.7], [[255, 150, 40], 0.95], [[255, 224, 130], 1]], [-0.3, -0.05, 0.2, 0.48, 0.62, 0.78, 0.95]); // prettier-ignore
/** Suicune's aurora, from its tips to the mane. */
const PB_AURA_NORTHERN = pbAuraShades([[[110, 255, 190], 0.16], [[90, 240, 230], 0.2], [[100, 190, 255], 0.24], [[130, 140, 255], 0.28], [[180, 110, 255], 0.32], [[236, 150, 255], 0.36]]); // prettier-ignore
/** Ho-Oh's rainbow, violet outside: not one colour over the other, they would turn muddy, and each band as wide as the next. */
const PB_AURA_RAINBOW = [[150, 70, 255, 110, -0.08], [50, 120, 255, 150, 0.18], [50, 230, 110, 160, 0.4], [255, 240, 60, 170, 0.6], [255, 156, 30, 170, 0.77], [255, 70, 60, 160, 0.9]]; // prettier-ignore

/** What comes off them (the engine's fx stops: [age, [r, g, b], alpha]). */
const PB_AURA_EMBERS = [
  [0, [255, 244, 190], 1],
  [0.35, [255, 176, 50], 1],
  [0.75, [232, 78, 18], 0.9],
  [1, [120, 20, 5], 0],
];
const PB_AURA_CINDERS = [
  [0, [255, 176, 212], 1],
  [0.35, [240, 50, 116], 1],
  [0.75, [130, 8, 48], 0.9],
  [1, [20, 2, 12], 0],
];
const PB_AURA_GLOOM = [
  [0, [226, 188, 255], 1],
  [0.35, [158, 84, 255], 1],
  [0.75, [74, 26, 134], 0.9],
  [1, [14, 6, 28], 0],
];
const PB_AURA_SPRAY = [
  [0, [255, 255, 255], 0],
  [0.12, [255, 255, 255], 1],
  [0.6, [176, 220, 255], 0.9],
  [1, [96, 160, 235], 0],
];
const PB_AURA_CRYSTALS = [
  [0, [255, 255, 255], 0],
  [0.12, [255, 255, 255], 1],
  [0.6, [190, 234, 255], 0.95],
  [1, [120, 190, 255], 0],
];
const PB_AURA_GLITTER = [
  [0, [255, 255, 255], 0],
  [0.12, [255, 255, 255], 1],
  [0.4, [170, 240, 255], 0.95],
  [0.75, [190, 140, 255], 0.8],
  [1, [120, 255, 200], 0],
];
const PB_AURA_GOLD = [
  [0, [255, 255, 255], 0],
  [0.12, [255, 252, 220], 1],
  [0.6, [255, 214, 80], 0.95],
  [1, [255, 160, 30], 0],
];

/** The arena spot of a pixel of the sprite's frame. */
function pbAuraSpot(now, row, [px, py]) {
  const { a } = now,
    c = a.shad?.[row]?.[now.i]?.centroid || { x: a.w / 2, y: a.h * 0.75 },
    dx = (px - c.x) * now.sx,
    dy = (py - c.y) * now.sy,
    cos = Math.cos(now.tilt || 0),
    sin = Math.sin(now.tilt || 0);
  return { x: now.x + dx * cos - dy * sin, y: now.y - now.z + dx * sin + dy * cos };
}

/** The row of the frame, PB_AURA.pad above it counted in, that is as low as the ground under it: the 2.5D view's floor hides what is lower. */
const pbAuraGround = ({ a, i, z, sy }, row) => PB_AURA.pad + (a.shad?.[row]?.[i]?.centroid?.y ?? a.h * 0.75) + z / Math.abs(sy);

/** The way flames or mist stream off it, in the frame's own directions: `up` (-1 up, 1 down) and back from where it moves, or looks: `wind`. */
function pbAuraFlow(power, now, up, wind = 0) {
  const x = -power.vx * 0.45 - wind,
    y = up - power.vy * 0.45,
    turn = -(now.tilt || 0),
    flowX = (x * Math.cos(turn) - y * Math.sin(turn)) * Math.sign(now.sx || 1),
    flowY = (x * Math.sin(turn) + y * Math.cos(turn)) * Math.sign(now.sy || 1),
    long = Math.hypot(flowX, flowY) || 1;
  return { x: flowX / long, y: flowY / long };
}

/**
 * How warm the air is round the sprite: `heat` (pbAuraStarts), carried along `flow` and cooling to nothing `length` px on. Worked out in
 * one pass, each row (or column, when it flows more sideways) from the one before it.
 * @param {Float32Array} warm written to, as large as `heat`
 */
function pbAuraWarmth({ w, h, heat }, flow, length, warm) {
  const isSteep = Math.abs(flow.y) >= Math.abs(flow.x),
    [main, side] = isSteep ? [flow.y, flow.x] : [flow.x, flow.y],
    [lines, along] = isSteep ? [h, w] : [w, h],
    [nextLine, next] = isSteep ? [w, 1] : [1, w],
    slant = side / Math.abs(main), // px to the side from one line to the next
    cools = 1 / (Math.abs(main) * length);
  for (let n = 0; n < lines; n++) {
    const line = (main < 0 ? lines - 1 - n : n) * nextLine,
      before = line - Math.sign(main) * nextLine,
      shift = Math.round(slant * (n - 1)) - Math.round(slant * n); // (whole px: shared out between two, the flames would narrow to points)
    for (let i = 0; i < along; i++) {
      const at = line + i * next,
        from = i + shift;
      warm[at] = Math.max(heat[at], n && from >= 0 && from < along ? warm[before + from * next] - cools : 0, 0);
    }
  }
  return warm;
}

/** The bands as they are seen, each over the cooler ones and from the heat in `starts` on: [r, g, b, a, that heat], colours and a 0 to 255. */
function pbAuraShades(bands, starts = PB_FIRE_BANDS.map(([heat]) => heat)) {
  let [r, g, b, a] = [0, 0, 0, 0];
  return bands.map(([colour, alpha], band) => {
    const all = alpha + a * (1 - alpha);
    [r, g, b] = [r, g, b].map((under, i) => (colour[i] * alpha + under * a * (1 - alpha)) / all);
    a = all;
    return [r, g, b, a * 255, starts[band]];
  });
}

/**
 * Paints flames (or mist) into `px`, the pixels of an image as large as the frame: pbDrawFire's fire (patch 33-fire-blast), the same noise
 * streaming through the same bands, but from the warmth of a whole sprite, and pixel by pixel: it burns all the time, and pbDrawFire took
 * ten times as long over it.
 * @param {number} t the frame, in the flames' own time
 * @param {number} hottest how hot they are where they start: 1 is white
 * @param {number} rough 1: licking flames, 0: smooth bands of colour
 * @param {number} ground the row they are gone by, thinning out over the last ones above it
 */
function pbPaintAuraStream(px, { w, h }, warm, flow, t, hottest, sway, shades, ground, rough = 1) {
  const COLDEST = -0.7, // where no noise can light them: cut off any sooner, the flames end in straight edges
    step = Math.floor(t / 2) * 2,
    slide = (n, seed) => Math.round((pbFireNoise(n / 12 + seed, step / 14) - 0.5) * 2 * sway),
    slideY = Array.from({ length: w }, (_, x) => slide(x, 40));
  px.fill(0);
  for (let y = 0; y < h; y++) {
    const slideX = slide(y, 8),
      sunk = Math.max(0, (y - ground + 12) / 6);
    for (let x = 0; x < w; x++) {
      const fromX = x + slideX,
        fromY = y + slideY[x];
      if (fromX < 0 || fromY < 0 || fromX >= w || fromY >= h) continue;
      const warmth = warm[fromY * w + fromX];
      if (warmth <= 0) continue;
      let heat = COLDEST + (hottest - COLDEST) * warmth * (1.6 - 0.6 * warmth) - sunk; // (hot for long, then soon out: round tongues, no points)
      const along = x * flow.x + y * flow.y + 512, // (the noise takes no numbers below 0 as well)
        across = y * flow.x - x * flow.y + 512,
        licks = pbFireNoise(across / 7, (along - step * 1.1) / 9) * 0.65 + pbFireNoise(across / 3 + 20, (along - step * 1.7) / 6) * 0.35;
      heat += (licks - 0.5) * (0.5 + 1.1 * (1 - heat)) * rough;
      let band = shades.length - 1;
      while (band >= 0 && heat <= shades[band][4]) band--;
      if (band < 0) continue;
      const at = (y * w + x) * 4,
        shade = shades[band];
      for (let i = 0; i < 4; i++) px[at + i] = shade[i];
    }
  }
}

/**
 * Draws flames (or mist) streaming off the sprite, in its own pixels.
 * @param {number[][]} shades their colours (pbAuraShades)
 * @param {{ up: number, wind?: number, length: number[], hot: number[], pace: number, sway: number, rough?: number, seen?: number[] }} how up: -1 rising, 1 sinking; wind: leaning back from where it looks; length: how far
 *   they reach, px of the sheet, and hot: how hot they are, at rest and at full power; pace: of time; sway: px from side to side; rough:
 *   1 licking flames, 0 smooth bands of colour; seen: how much shows, at no power and at full
 */
function pbDrawAuraStream(ctx, f, now, { power, row, frame }, shades, { up, wind = 0, length, hot, pace, sway, rough, seen = [1, 1] }) {
  const { w, h } = frame,
    step = Math.floor(f.b.frame / 2); // painted anew every other frame, as pbDrawFire's flames move
  let { canvas } = power;
  if (!canvas || canvas.width !== w || canvas.height !== h) {
    canvas = power.canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
    power.image = canvas.getContext('2d').createImageData(w, h);
    power.warm = new Float32Array(w * h);
    power.painted = null;
  }
  if (power.painted?.frame !== frame || power.painted.step !== step) {
    power.painted = { frame, step };
    const flow = pbAuraFlow(power, now, up, wind * Math.cos(f.ang)),
      warm = pbAuraWarmth(frame, flow, pbLmLerp(...length, power.k), power.warm);
    pbPaintAuraStream(
      power.image.data,
      frame,
      warm,
      flow,
      f.b.frame * pace,
      pbLmLerp(...hot, power.k),
      sway,
      shades,
      up > 0 ? pbAuraGround(now, row) : Infinity,
      rough,
    );
    canvas.getContext('2d').putImageData(power.image, 0, 0);
  }
  pbOnSprite(ctx, now, row, () => {
    ctx.globalAlpha = (f.alpha ?? 1) * Math.min(1, power.k * 3) * Math.max(0, pbLmLerp(...seen, power.k));
    ctx.drawImage(canvas, -PB_AURA.pad, -PB_AURA.pad);
  });
}

/** Soft light round the body, `alpha` strong at full power. */
const pbAuraLight = (ctx, f, power, glow, rgb, alpha) =>
  glow(ctx, f.x, f.y - f.z - f.bodyH * 0.5, f.bodyH * (0.8 + 0.4 * power.k), rgb, alpha * power.k * (f.alpha ?? 1));

/** One of the frame's outline spots, by a number 0 to 1. */
const pbAuraPick = (spots, u) => spots[Math.min(spots.length - 1, Math.floor(u * spots.length))];

/**
 * Something small comes off it every `every` ticks at rest, oftener with its power: `part(at, u)`, the particle, from a spot in the arena
 * where the power starts (or, `where`, of all the 'outline') and a number 0 to 1 that differs each time.
 */
function pbAuraSheds(f, now, { power, row, frame }, every, part, where = 'spots') {
  const { b } = f,
    spots = frame[where];
  if (f.fainted || f.hidden || power.k < 0.2 || !spots.length) return;
  if (b.tick % Math.max(1, Math.round((every * PB_AURA.rest) / power.k))) return;
  const at = pbAuraPick(spots, pbLmNoise(b.tick * 1.37 + f.side * 41));
  b.fx.add({ add: false, shape: 'px', ...part(pbAuraSpot(now, row, at), pbLmNoise(b.tick * 2.11 + 7)) });
}

const pbEmber = (stops, power, at, u) => ({
  ...at,
  vx: power.vx * 0.25 + (u - 0.5) * 0.5,
  vy: power.vy * 0.25 - 0.35 - 0.4 * u,
  life: 26 + Math.round(20 * u),
  size: 1.4 + 1.1 * u,
  size1: 0.5,
  stops,
  glow: 1.6,
});

const pbCrystal = (power, at, u) => ({
  ...at,
  vx: power.vx * 0.15 + (u - 0.5) * 0.3,
  vy: 0.18 + 0.2 * u,
  life: 50 + Math.round(26 * u),
  size: 1.7 + 1.5 * u,
  size1: 0.9,
  stops: PB_AURA_CRYSTALS,
  shape: u > 0.45 ? 'star' : 'px',
  glow: 1.8,
});

const PB_ZAP = {
  /** So many bolts can be there at once; each is there or not for so many ticks together, and jumps to another shape every few. */
  many: 6,
  lasts: 8,
  jumps: 3,
  /** How likely one is there, at rest and at full power. */
  often: [0.22, 0.85],
  /** From one spot of the outline to another so far off, px of the sheet; it bows out from the body by this share of that. */
  spans: [8, 20],
  bows: 0.4,
  /** A leg of its zigzag is so long, and strays so far to either side, px of the sheet. */
  leg: 3.5,
  strays: 5,
};
/** Raikou's: it is half as large on its sheet. */
const PB_RAIKOU_ZAP = { ...PB_ZAP, many: 3, often: [0.3, 0.85], spans: [10, 22], bows: 0.2, leg: 4.5, strays: 3.5 };

/** The bolts there are now: lists of [x, y], px of the frame. Each jumps from a spot where the power starts to another of the outline, bowed out from the body. */
function pbAuraBolts({ spots, outline, w, h }, tick, k, { many, lasts, jumps, often, spans, bows, leg, strays } = PB_ZAP) {
  const middle = [w / 2 - PB_AURA.pad, h / 2 - PB_AURA.pad],
    bolts = [];
  for (let n = 0; n < many; n++) {
    const turn = Math.floor((tick + n * 4) / lasts);
    if (pbLmNoise(turn * 5.3 + n * 17) > pbLmLerp(...often, k)) continue;
    const from = pbAuraPick(spots, pbLmNoise(turn * 3.1 + n * 29)),
      ends = outline.filter(([x, y]) => {
        const far = Math.hypot(x - from[0], y - from[1]);
        return far >= spans[0] && far <= spans[1];
      });
    if (!ends.length) continue;
    const seed = Math.floor(tick / jumps) * 7 + n * 53,
      to = pbAuraPick(ends, pbLmNoise(seed)),
      far = Math.hypot(to[0] - from[0], to[1] - from[1]),
      out = [(from[0] + to[0]) / 2 - middle[0], (from[1] + to[1]) / 2 - middle[1]],
      long = Math.hypot(...out) || 1,
      legs = Math.max(3, Math.round(far / leg)),
      side = pbLmNoise(seed + 5) < 0.5 ? 1 : -1;
    bolts.push(
      Array.from({ length: legs + 1 }, (_, i) => {
        const u = i / legs,
          zigzag = i % legs ? (i % 2 ? side : -side) * strays * (0.3 + 0.7 * pbLmNoise(seed + i * 11)) : 0,
          off = Math.sin(u * Math.PI) * far * bows + zigzag;
        return [pbLmLerp(from[0], to[0], u) + (out[0] / long) * off, pbLmLerp(from[1], to[1], u) + (out[1] / long) * off];
      }),
    );
  }
  return bolts;
}

/** Draws them in the sprite's own pixels: a white line, gold on both sides. */
function pbDrawAuraBolts(ctx, f, now, { power, row, frame }, glow, zap = PB_ZAP) {
  const bolts = frame.spots.length ? pbAuraBolts(frame, f.b.tick, power.k, zap) : [];
  if (!bolts.length) return;
  for (const bolt of bolts) {
    const { x, y } = pbAuraSpot(now, row, bolt[bolt.length >> 1]);
    glow(ctx, x, y, 16 * Math.abs(now.sx), PB_PK_LIGHT, 0.14 * (f.alpha ?? 1));
  }
  pbOnSprite(ctx, now, row, () => {
    ctx.globalAlpha = f.alpha ?? 1;
    for (const [colour, wide] of [
      [PB_AURA_BOLT.edge, 1],
      [PB_AURA_BOLT.core, 0],
    ]) {
      // prettier-ignore
      const seen = new Set();
      for (const bolt of bolts)
        for (let i = 1; i < bolt.length; i++) {
          const [p, q] = [bolt[i - 1], bolt[i]],
            steps = Math.ceil(Math.max(Math.abs(q[0] - p[0]), Math.abs(q[1] - p[1]))) || 1;
          for (let s = 0; s <= steps; s++) {
            const x = Math.round(pbLmLerp(p[0], q[0], s / steps)),
              y = Math.round(pbLmLerp(p[1], q[1], s / steps));
            for (const [dx, dy] of wide ? [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] : [[0, 0]]) seen.add((y + dy + 200) * 1000 + x + dx + 200); // prettier-ignore
          }
        }
      ctx.fillStyle = colour;
      for (const at of seen) ctx.fillRect((at % 1000) - 200, Math.floor(at / 1000) - 200, 1, 1);
    }
  });
}

/** The thundercloud, `frame.heat`, lights up from inside: a flash now and then, flickering, oftener as it gathers its power. */
function pbDrawAuraFlash(ctx, f, now, { power, row, frame }, rgb) {
  const LASTS = 14,
    turn = Math.floor(f.b.tick / LASTS),
    age = (f.b.tick % LASTS) / LASTS;
  if (pbLmNoise(turn * 7.7 + f.side * 13) > pbLmLerp(0.3, 0.95, power.k)) return;
  if (!frame.lit) {
    const { w, h, heat } = frame,
      canvas = Object.assign(document.createElement('canvas'), { width: w, height: h }),
      image = new ImageData(w, h);
    heat.forEach((warmth, at) => image.data.set([...rgb, 255 * warmth ** 1.5], at * 4));
    canvas.getContext('2d').putImageData(image, 0, 0);
    frame.lit = canvas;
  }
  pbOnSprite(ctx, now, row, () => {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = (f.alpha ?? 1) * (1 - age) * (age > 0.25 && age < 0.45 ? 0.25 : 1) * pbLmLerp(0.45, 0.8, power.k);
    ctx.drawImage(frame.lit, -PB_AURA.pad, -PB_AURA.pad);
  });
}

const PB_AURA_WIND = {
  /** So many gusts at no power and at full (4 at rest), each so long, radians, and so thick in its middle, px of the sheet. */
  many: [1, 6],
  long: [1.6, 2.6],
  thick: [2, 4],
  /** Half as wide as the body times this; how flat its rings lie; how far a gust climbs from its tail to its head, px. */
  wide: [0.42, 0.56],
  flat: 0.26,
  climbs: 9,
  /** How fast it whirls, radians a tick, at rest and at full power; how far back flight blows it, px for each px a tick. */
  fast: [0.05, 0.11],
  lags: 5,
};
/** Its shades (pbWaterPixels): the air at a gust's edges and its bright middle. */
const PB_AURA_AIR = { edge: [[122, 178, 238], 0.5], core: [[236, 247, 255], 0.75] };

/** The wind that whirls round the body, climbing: the half behind it or, `isFront`, before it. */
function pbDrawAuraWind(ctx, f, now, { power, row, frame }, isFront) {
  const { many, long, thick, wide, flat, climbs, fast, lags } = PB_AURA_WIND,
    { k } = power,
    px = pbWaterPixels();
  if (!frame.box) {
    const [xs, ys] = [0, 1].map((i) => frame.outline.map((spot) => spot[i])),
      [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    frame.box = { x: (left + right) / 2, y: (top + bottom) / 2, w: right - left, h: bottom - top };
  }
  const { x, y, w, h } = frame.box,
    back = { x: (-power.vx / now.sx) * lags, y: (-power.vy / now.sy) * lags };
  // It whirls faster as the power rises: the turns are added up, or a change of speed would throw it round.
  if (power.isNew && !isFront) power.turned = (power.turned ?? 0) + pbLmLerp(...fast, k);
  for (let n = 0; n < pbLmLerp(...many, k); n++) {
    const [u1, u2] = [1, 2].map((i) => pbLmNoise(n * 7.3 + i * 31)),
      r = w * pbLmLerp(...wide, u1),
      high = ((n * 0.618) % 1) - 0.5, // (0.618 and, for a turn, 2.4: spread out evenly, however many there are)
      head = n * 2.4 + (power.turned ?? 0),
      length = pbLmLerp(...long, u2),
      steps = Math.ceil(length * r);
    for (let i = 0; i <= steps; i++) {
      const u = i / steps,
        a = head - length * u;
      if (Math.sin(a) > 0 !== isFront) continue;
      const half = (pbLmLerp(...thick, k) / 2) * Math.sin(Math.PI * Math.sqrt(u)) * Math.abs(Math.sin(a)), // (thickest near its head, edge on where it turns)
        gustX = Math.round(x + Math.cos(a) * r + back.x * u),
        gustY = y + high * h * 0.8 + Math.sin(a) * r * flat + climbs * (u - 0.5) + back.y * u;
      for (let dy = Math.round(gustY - half); dy <= Math.round(gustY + half); dy++)
        px.add(Math.abs(dy - gustY) < half * 0.55 ? 'core' : 'edge', gustX, dy);
    }
  }
  const alpha = (f.alpha ?? 1) * Math.min(1, k * 3) * pbLmLerp(0.5, 1, k) * (isFront ? 0.65 : 1); // (before it, its face is to be seen)
  pbOnSprite(ctx, now, row, () => px.draw(ctx, PB_AURA_AIR, alpha));
}

/** The look of one that burns: `from`, its flames' colours on the sheets; `fire` and `shinyFire`, how they burn: { shades, embers, light (round it) }. */
const pbFlameLook = (from, fire, shinyFire = fire) => ({
  from: new Set(from),
  behind(ctx, f, now, shown, glow) {
    const { shades, light } = f.rkShiny ? shinyFire : fire;
    if (light) pbAuraLight(ctx, f, shown.power, glow, light, 0.3);
    pbDrawAuraStream(ctx, f, now, shown, shades, { up: -1, length: [18, 26], hot: [0.48, 0.88], pace: 0.8, sway: 1.6 });
  },
  sheds(f, now, shown) {
    const { embers } = f.rkShiny ? shinyFire : fire;
    pbAuraSheds(f, now, shown, 9, (at, u) => pbEmber(embers, shown.power, at, u));
  },
});

const PB_ARTICUNO_POWER = {
  behind(ctx, f, now, shown, glow) {
    pbAuraLight(ctx, f, shown.power, glow, [150, 214, 255], 0.22);
    pbDrawAuraStream(ctx, f, now, shown, PB_AURA_COLD, { up: 1, length: [20, 26], hot: [0.6, 0.95], pace: 0.3, sway: 2.5 });
  },
  sheds: (f, now, shown) => pbAuraSheds(f, now, shown, 5, (at, u) => pbCrystal(shown.power, at, u)),
};
const PB_ZAPDOS_POWER = {
  before: pbDrawAuraBolts,
  sheds: (f, now, shown) =>
    pbAuraSheds(f, now, shown, 26, (at, u) => ({
      ...at,
      vx: (u - 0.5) * 2.4,
      vy: -0.4 - 0.8 * u,
      life: 9,
      size: 1.6,
      size1: 0.5,
      stops: PB_PK_STOPS,
      glow: 1.6,
    })),
};
const PB_RAIKOU_POWER = {
  ...PB_ZAPDOS_POWER,
  from: new Set(PB_RAIKOU_CLOUD),
  before(ctx, f, now, shown, glow) {
    pbDrawAuraFlash(ctx, f, now, shown, [150, 140, 90]);
    pbDrawAuraBolts(ctx, f, now, shown, glow, PB_RAIKOU_ZAP);
  },
};
const PB_ENTEI_POWER = {
  from: new Set(PB_ENTEI_PLUME),
  behind(ctx, f, now, shown, glow) {
    pbAuraLight(ctx, f, shown.power, glow, PB_FIRE_GLOW, 0.3);
    pbDrawAuraStream(ctx, f, now, shown, PB_AURA_VOLCANO, { up: -1, wind: 0.6, length: [28, 32], hot: [0, 1.05], pace: 0.45, sway: 3 });
  },
  sheds(f, now, shown) {
    pbAuraSheds(f, now, shown, 12, (at, u) => pbEmber(PB_AURA_EMBERS, shown.power, at, u));
  },
};
const PB_SUICUNE_POWER = {
  from: new Set(PB_SUICUNE_MANE),
  behind(ctx, f, now, shown, glow) {
    pbAuraLight(ctx, f, shown.power, glow, [130, 190, 255], 0.22);
    pbDrawAuraStream(ctx, f, now, shown, PB_AURA_NORTHERN, { up: -1, wind: 1.6, length: [22, 30], hot: [0.7, 1.05], pace: 0.35, sway: 3 });
  },
  sheds(f, now, shown) {
    pbAuraSheds(
      f,
      now,
      shown,
      7,
      (at, u) => ({ ...pbCrystal(shown.power, at, u), vy: -0.15 - 0.2 * u, stops: PB_AURA_GLITTER }),
      'outline',
    );
  },
};
const PB_HOOH_POWER = {
  reach: 0, // the rainbow only trails it, and is not all round it
  behind(ctx, f, now, shown, glow) {
    pbAuraLight(ctx, f, shown.power, glow, [255, 206, 84], 0.4);
    pbDrawAuraStream(ctx, f, now, shown, PB_AURA_RAINBOW, {
      ...{ up: 0.5, length: [12, 32], hot: [1, 1], pace: 0.4, sway: 3, rough: 0.35 },
      seen: [0, 0.75], // faint at rest, plain in flight
    });
  },
  sheds: (f, now, shown) => pbAuraSheds(f, now, shown, 4, (at, u) => ({ ...pbCrystal(shown.power, at, u), stops: PB_AURA_GOLD })),
};
const PB_MOLTRES_POWER = pbFlameLook(PB_MOLTRES_FLAMES, { shades: PB_AURA_FIRE, embers: PB_AURA_EMBERS, light: PB_FIRE_GLOW });

const PB_LUGIA_POWER = {
  behind(ctx, f, now, shown, glow) {
    pbAuraLight(ctx, f, shown.power, glow, [176, 212, 255], 0.4);
    pbDrawAuraWind(ctx, f, now, shown, false);
  },
  before: (ctx, f, now, shown) => pbDrawAuraWind(ctx, f, now, shown, true),
  sheds: (f, now, shown) =>
    pbAuraSheds(f, now, shown, 6, (at, u) => ({ ...pbCrystal(shown.power, at, u), shape: 'px', stops: PB_AURA_SPRAY })),
};

/** By the sprite's dex; the skins come under a number of their own. */
const PB_AURA_LOOKS = {
  '0144': PB_ARTICUNO_POWER,
  '0144-0003': PB_ARTICUNO_POWER,
  '0145': PB_ZAPDOS_POWER,
  '0145-0003': PB_ZAPDOS_POWER,
  '0146': PB_MOLTRES_POWER,
  '0146-0003': PB_MOLTRES_POWER,
  '0146ga': pbFlameLook(
    PB_GALAR_MOLTRES_FLAMES,
    { shades: PB_AURA_WRATH, embers: PB_AURA_CINDERS },
    { shades: PB_AURA_SHINY_WRATH, embers: PB_AURA_EMBERS },
  ),
  '0243': PB_RAIKOU_POWER,
  '0244': PB_ENTEI_POWER,
  '0244-0002': PB_ENTEI_POWER,
  '0245': PB_SUICUNE_POWER,
  '0245-0002': PB_SUICUNE_POWER,
  '0249': PB_LUGIA_POWER,
  '0249-0001': pbFlameLook(PB_SHADOW_LUGIA_BODY, { shades: PB_AURA_SHADOW, embers: PB_AURA_GLOOM, light: [120, 54, 206] }),
  '0250': PB_HOOH_POWER,
  '0250-0001': PB_HOOH_POWER,
};
