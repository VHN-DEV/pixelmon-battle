// Engine patch 92-legends-aura: the ways the power is drawn, for looks.js to choose from and to colour: flames, smoke or mist streaming off the
// sprite, bolts leaping over it, light in it, wind or water whirling round it or along it, small things coming off it.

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

/** Harsh sunlight on it: shafts slanting down out of the sky, each brightening and fading in its own time. */
function pbDrawAuraSun(ctx, f, { k }, rgb) {
  const { x, bodyH: h } = f,
    [top, foot] = [f.y - f.z - h * 1.75, f.y - f.z + h * 0.06],
    light = ctx.createLinearGradient(0, top, 0, foot);
  for (const [at, a] of [[0, 0], [0.35, 1], [0.7, 0.7], [1, 0]]) light.addColorStop(at, `rgba(${rgb},${a})`); // prettier-ignore
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = light;
  for (let n = 0; n < 5; n++) {
    const u = pbLmNoise(n * 5.3 + 2),
      bright = 0.55 + 0.45 * Math.sin(f.b.frame * (0.02 + 0.015 * u) + n * 2.4),
      at = x + ((n + u) / 5 - 0.5) * h * 1.3;
    for (const wide of [1, 0.6, 0.3]) {
      const half = h * (0.07 + 0.07 * u) * wide;
      ctx.globalAlpha = 0.17 * bright * k * (f.alpha ?? 1);
      ctx.beginPath();
      for (const [dx, y] of [[h * 0.62 - half * 0.5, top], [h * 0.62 + half * 0.5, top], [half, foot], [-half, foot]]) ctx.lineTo(at + dx, y); // prettier-ignore
      ctx.fill();
    }
  }
  ctx.restore();
}

/** Molten ground, `r` wide, that cools as `u` goes from 0 to 1: from its rim to its middle, a dark crust on it last. */
function pbDrawAuraMelt(ctx, x, y, r, u) {
  const CELL = 3,
    [w, h] = [r / CELL, (r * 0.46) / CELL],
    px = pbWaterPixels();
  for (let dy = -Math.ceil(h); dy <= h; dy++)
    for (let dx = -Math.ceil(w); dx <= w; dx++) {
      const heat = 1 - Math.hypot(dx / w, dy / h) + 0.4 * (pbLmNoise(dx * 5.1 + dy * 17.3 + x) - 0.5) - 0.7 * u;
      if (heat > -0.4 * u) px.add(heat > 0.55 ? 'white' : heat > 0.3 ? 'gold' : heat > 0.08 ? 'red' : 'crust', dx, dy);
    }
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(CELL, CELL);
  px.draw(ctx, { crust: [[38, 14, 12], 0.75], red: [[204, 52, 12], 0.9], gold: [[255, 146, 32], 0.95], white: [[255, 236, 150], 1] }, Math.min(1, 3 - 3 * u)); // prettier-ignore
  ctx.restore();
}

/** The cells pbDrawAuraGround draws are so large, px of the arena, unless a look has its own: round a small Pokémon they are finer. */
const PB_AURA_CELL = 4;

/**
 * The ground round its feet, changed by its power, in cells that keep to their places as it walks on.
 * @param {{ reach: number[], shadeAt: (x: number, y: number, near: number) => string | null, shades: object, cell?: number }} how reach: how far, times its height,
 *   at no power and at full; shadeAt: the shade of the cell (x, y), near: 1 under it, 0 at the rim; shades: pbWaterPixels'
 */
function pbDrawAuraGround(ctx, f, { k }, { reach, shadeAt, shades, cell: CELL = PB_AURA_CELL }) {
  if (!pbFloorAt(f.b, f.x, f.y)) return;
  const r = (f.bodyH * pbLmLerp(...reach, k)) / CELL,
    [midX, midY] = [Math.round(f.x / CELL), Math.round(f.y / CELL)],
    px = pbWaterPixels();
  for (let dy = -Math.ceil(r * 0.46); dy <= r * 0.46; dy++) {
    let run = null; // cells of one shade side by side are drawn as one
    const end = () => run && px.add(run.shade, run.x, run.y, run.w);
    for (let dx = -Math.ceil(r); dx <= r; dx++) {
      const [x, y] = [midX + dx, midY + dy],
        shade = shadeAt(x, y, 1 - Math.hypot(dx / r, dy / (r * 0.46)));
      if (shade && run?.shade === shade) run.w++;
      else {
        end();
        run = shade && { shade, x, y, w: 1 };
      }
    }
    end();
  }
  ctx.save();
  ctx.scale(CELL, CELL);
  px.draw(ctx, shades, (f.alpha ?? 1) * Math.min(1, 2 * k));
  ctx.restore();
}

/** One of the frame's outline spots, by a number 0 to 1. */
const pbAuraPick = (spots, u) => spots[Math.min(spots.length - 1, Math.floor(u * spots.length))];

/** How much larger what comes off it is than off a bird: its own pixels are, a Kyogre's three times; off a tiny Mew it is smaller. */
const pbAuraBig = (f) => Math.max(Math.min(1, f.scale), f.scale / 1.6);

/**
 * Something small comes off it every `every` ticks at rest, oftener with its power: `part(at, u)`, the particle, from a spot in the arena
 * where the power starts (or, `where`, of all the 'outline') and a number 0 to 1 that differs each time.
 */
function pbAuraSheds(f, now, { power, row, frame }, every, part, where = 'spots') {
  const { b } = f,
    spots = frame[where];
  if (f.fainted || f.hidden || power.k < 0.2 || !spots.length) return;
  if (b.tick % Math.max(1, Math.round((every * PB_AURA.rest) / power.k))) return;
  const at = pbAuraPick(spots, pbLmNoise(b.tick * 1.37 + f.side * 41)),
    big = pbAuraBig(f),
    { vx = 0, vy = 0, size, size1 = size, ...rest } = part(pbAuraSpot(now, row, at), pbLmNoise(b.tick * 2.11 + 7));
  b.fx.add({ add: false, shape: 'px', ...rest, vx: vx * big, vy: vy * big, size: size * big, size1: size1 * big });
}

/** Something flows to it from all round it, every `every` ticks at rest, oftener with its power: streaks of `stops`. */
const pbAuraGathers = (f, now, shown, every, stops) =>
  pbAuraSheds(f, now, shown, every, (at, u) => {
    const LASTS = 36,
      turn = pbLmNoise(f.b.tick * 3.7) * Math.PI * 2,
      far = f.bodyH * (1 + 0.7 * u),
      [x, y] = [f.x + Math.cos(turn) * far, f.y + Math.sin(turn) * far * 0.46],
      big = pbAuraBig(f);
    return {
      ...{ x, y, vx: (f.x - x) / LASTS / big, vy: (f.y - f.z - f.bodyH * 0.5 - y) / LASTS / big, life: LASTS },
      ...{ size: 1.2 + 0.7 * u, size1: 0.6, shape: 'streak', stretch: 1.6, stops, glow: 1.6 },
    };
  });

/** A look, and that of the shiny one, which has other colours. */
const pbByShine = (look, shiny) => {
  const own = (f) => (f.rkShiny ? shiny : look);
  return {
    behind: (ctx, f, ...more) => own(f).behind(ctx, f, ...more),
    before: (ctx, f, ...more) => own(f).before(ctx, f, ...more),
    sheds: (f, ...more) => own(f).sheds(f, ...more),
  };
};

/** Stones that are lifted off the ground. */
const PB_AURA_RUBBLE = {
  pictures: [
    [' eee  ', 'elmme ', 'emmmde', ' emdde', '  eee '],
    [' ee ', 'elme', 'emde', ' ee '],
    ['  eeee ', ' ellmme', 'elmmmde', 'emmmdde', ' eedde ', '   ee  '],
  ],
  shades: { l: [[188, 176, 164], 1], m: [[142, 128, 118], 1], d: [[92, 80, 76], 1], e: [[46, 38, 38], 0.8] },
  fast: [0.008, 0.045],
};

/**
 * Small things that circle it: those behind it or, `isFront`, before it.
 * @param {{ pictures: (string | string[])[][], shades: object, many: number[], wide: number[], high: number[], fast: number[] }} things pictures: the rows of each, a letter a px of the sprite; shades:
 *   pbWaterPixels', by those letters; many: at no power and at full, less than 0: only once it has more; wide: how far off it, and high:
 *   from where to where, -0.5 its top and 0.5 its feet, times its height; fast: radians a tick, at rest and at full power
 */
function pbDrawAuraPieces(ctx, f, { power }, { pictures, shades, many, wide, high, fast }, isFront) {
  const { k } = power,
    turned = pbAuraTurned(power, fast, isFront),
    px = pbWaterPixels();
  pbAtAuraMiddle(ctx, f, (tall) => {
    for (let n = 0; n < pbLmLerp(...many, k); n++) {
      const turn = n * 2.4 + turned,
        depth = Math.sin(turn),
        rows = pictures[n % pictures.length],
        r = tall * pbLmLerp(...wide, pbLmNoise(n * 7.3 + 31));
      if (depth > 0 !== isFront) continue;
      const left = Math.round(Math.cos(turn) * r - rows[0].length / 2),
        middle = tall * pbLmLerp(...high, (n * 0.618) % 1) + depth * r * 0.26 + 1.5 * Math.sin(f.b.frame * 0.05 + n * 1.9),
        top = Math.round(middle - rows.length / 2);
      for (let y = 0; y < rows.length; y++)
        for (let x = 0; x < rows[y].length; x++) if (rows[y][x] !== ' ') px.add(rows[y][x], left + x, top + y);
    }
    px.draw(ctx, shades, (f.alpha ?? 1) * Math.min(1, 1.8 * k));
  });
}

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
  /** A line of the one colour between two of the other, and its light. */
  core: '#fffde0',
  edge: 'rgba(255,196,0,0.6)',
  light: PB_PK_LIGHT,
};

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

/** Draws them in the sprite's own pixels: a pale line, its colour on both sides. */
function pbDrawAuraBolts(ctx, f, now, { power, row, frame }, glow, zap = PB_ZAP) {
  const bolts = frame.spots.length ? pbAuraBolts(frame, f.b.tick, power.k, zap) : [];
  if (!bolts.length) return;
  for (const bolt of bolts) {
    const { x, y } = pbAuraSpot(now, row, bolt[bolt.length >> 1]);
    glow(ctx, x, y, 16 * Math.abs(now.sx), zap.light, 0.14 * (f.alpha ?? 1));
  }
  pbOnSprite(ctx, now, row, () => {
    ctx.globalAlpha = f.alpha ?? 1;
    for (const [colour, wide] of [
      [zap.edge, 1],
      [zap.core, 0],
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

/** The pixels its power starts at, or those of `frame.shine`, lit in `rgb`, `alpha` strong. */
function pbLightAura(ctx, f, now, { row, frame }, rgb, alpha) {
  if (frame.lit?.rgb !== `${rgb}`) {
    const { w, h, heat, shine = heat } = frame,
      canvas = Object.assign(document.createElement('canvas'), { width: w, height: h, rgb: `${rgb}` }),
      image = new ImageData(w, h),
      px = image.data;
    for (let at = 0; at < shine.length; at++) {
      if (!shine[at]) continue;
      for (let i = 0; i < 3; i++) px[at * 4 + i] = rgb[i];
      px[at * 4 + 3] = 255 * shine[at] ** 1.5;
    }
    canvas.getContext('2d').putImageData(image, 0, 0);
    frame.lit = canvas;
  }
  pbOnSprite(ctx, now, row, () => {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = (f.alpha ?? 1) * alpha;
    ctx.drawImage(frame.lit, -PB_AURA.pad, -PB_AURA.pad);
  });
}

/** The thundercloud lights up from inside: a flash now and then, flickering, oftener as it gathers its power. */
function pbDrawAuraFlash(ctx, f, now, shown, rgb) {
  const LASTS = 14,
    { k } = shown.power,
    turn = Math.floor(f.b.tick / LASTS),
    age = (f.b.tick % LASTS) / LASTS;
  if (pbLmNoise(turn * 7.7 + f.side * 13) > pbLmLerp(0.3, 0.95, k)) return;
  pbLightAura(ctx, f, now, shown, rgb, (1 - age) * (age > 0.25 && age < 0.45 ? 0.25 : 1) * pbLmLerp(0.45, 0.8, k));
}

/** The lines on its body shine and dim, slowly at rest, and blaze as it gathers its power. */
const pbDrawAuraGleam = (ctx, f, now, shown, rgb) =>
  pbLightAura(ctx, f, now, shown, rgb, shown.power.k ** 1.5 * (0.75 + 0.25 * Math.sin(f.b.frame * 0.08)));

/**
 * What whirls round a body. many: so many gusts at no power and at full; long: each so long; thick: so thick in its middle, px of the sheet;
 * fast: how fast it goes, at rest and at full power; bands: across a gust, from its upper edge (-1) to its lower (1), [as far as, shade];
 * shades: pbWaterPixels'. Round a body in rings (pbDrawAuraWhirl) `long` is in radians and `fast` in radians a tick, and: wide, half as wide
 * as the body times this; rows, from where to where on its height the rings are, -0.5 its top and 0.5 its feet; flat, how flat they lie;
 * climbs, how far a gust rises from its tail to its head, px; lags, how far back flight blows it, px for each px a tick; ripple, how much
 * waves run through it, with drops flying off their crests. Along a body (pbDrawAuraCoil) they are in px, and: wide, so far off its middle; turns, radians a px.
 */
const PB_AURA_WIND = {
  ...{ many: [1, 6], long: [1.6, 2.6], thick: [2, 4], fast: [0.05, 0.11] },
  ...{ wide: [0.42, 0.56], rows: [-0.4, 0.4], flat: 0.26, climbs: 9, lags: 5, ripple: 0 },
  bands: [[-0.55, 'edge'], [0.55, 'core'], [1, 'edge']], // prettier-ignore
  shades: { edge: [[122, 178, 238], 0.5], core: [[236, 247, 255], 0.75] },
};

/** How much further it has whirled by now: the turns are added up, or a change of speed would throw it round. */
function pbAuraTurned(power, fast, isFront) {
  power.turned ??= 0;
  if (power.isNew && !isFront) power.turned += pbLmLerp(...fast, power.k);
  return power.turned;
}

/** How strongly it is seen: fainter before the body, whose face is to be seen. */
const pbAuraAirAlpha = (f, { k }, isFront) => (f.alpha ?? 1) * Math.min(1, k * 3) * pbLmLerp(0.5, 1, k) * (isFront ? 0.65 : 1);

/** Gusts whirling round the body, climbing: the half behind it or, `isFront`, before it. `whirl`: PB_AURA_WIND or its like. */
function pbDrawAuraWhirl(ctx, f, now, { power, row, frame }, whirl, isFront) {
  const { many, long, thick, wide, rows, flat, climbs, fast, lags, ripple, bands, shades } = whirl,
    { k } = power,
    turned = pbAuraTurned(power, fast, isFront),
    px = pbWaterPixels();
  if (!frame.box) {
    const [xs, ys] = [0, 1].map((i) => frame.outline.map((spot) => spot[i])),
      [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    frame.box = { x: (left + right) / 2, y: (top + bottom) / 2, w: right - left, h: bottom - top };
  }
  const { x, y, w, h } = frame.box,
    back = { x: (-power.vx / now.sx) * lags, y: (-power.vy / now.sy) * lags };
  for (let n = 0; n < pbLmLerp(...many, k); n++) {
    const [u1, u2] = [1, 2].map((i) => pbLmNoise(n * 7.3 + i * 31)),
      r = w * pbLmLerp(...wide, u1),
      high = pbLmLerp(...rows, (n * 0.618) % 1), // (0.618 and, for a turn, 2.4: spread out evenly, however many there are)
      head = n * 2.4 + turned,
      length = pbLmLerp(...long, u2),
      steps = Math.ceil(length * r);
    for (let i = 0; i <= steps; i++) {
      const u = i / steps,
        a = head - length * u;
      if (Math.sin(a) > 0 !== isFront) continue;
      const wave = ripple * Math.sin(i * 0.4 + n * 3 + f.b.frame * 0.2),
        half = (pbLmLerp(...thick, k) / 2) * Math.sin(Math.PI * Math.sqrt(u)) * Math.abs(Math.sin(a)) * (1 + 0.3 * wave), // (thickest near its head, edge on where it turns)
        gustX = Math.round(x + Math.cos(a) * r + back.x * u),
        gustY = y + high * h + Math.sin(a) * r * flat + climbs * (u - 0.5) + back.y * u;
      for (let dy = Math.round(gustY - half); dy <= Math.round(gustY + half); dy++) {
        const across = (half ? (dy - gustY) / half : 0) + 0.4 * wave;
        px.add((bands.find(([until]) => across <= until) || bands.at(-1))[1], gustX, dy);
      }
      if (half > 1 && pbLmNoise(i * 3.1 + n * 57 + Math.floor(f.b.frame / 5)) < 0.16 * ripple)
        px.add(bands[0][1], gustX, Math.round(gustY - half) - 1 - (i % 3));
    }
  }
  pbOnSprite(ctx, now, row, () => px.draw(ctx, shades, pbAuraAirAlpha(f, power, isFront)));
}

/**
 * Gusts winding round a long body from its head to its tail, along `now.a.body`, the curve it is drawn along this very moment
 * (patch 84-rayquaza-flight): the parts behind it or, `isFront`, before it. `jet`: PB_AURA_JET or its like.
 */
function pbDrawAuraCoil(ctx, f, now, { power, row }, jet, isFront) {
  const { many, long, thick, wide, turns, fast, shades } = jet,
    { body } = now.a,
    { k } = power,
    turned = pbAuraTurned(power, fast, isFront),
    count = Math.ceil(pbLmLerp(...many, k)),
    px = pbWaterPixels(),
    /** A round brush, so that a gust is as thick whichever way it runs. */
    dab = (shade, x, y, half) => {
      for (let dy = -Math.round(half); dy <= Math.round(half); dy++) {
        const across = Math.round(Math.sqrt(Math.max(0, (half + 0.4) ** 2 - dy * dy)));
        px.add(shade, Math.round(x) - across, Math.round(y) + dy, 2 * across + 1);
      }
    };
  for (const [shade, share] of Object.entries({ edge: 1, core: 0.45 }))
    for (let n = 0; n < count; n++) {
      const length = pbLmLerp(...long, pbLmNoise(n * 7.3 + 31)),
        front = (turned + (n / count) * (body.length + length)) % (body.length + length);
      let last = null;
      for (let i = 0; i < length; i++) {
        const s = Math.floor(front - i);
        if (s < 0 || s >= body.length) continue;
        const a = s * turns + n * 2.4;
        if (Math.cos(a) > 0 !== isFront) continue;
        const [p, q] = [body[Math.max(0, s - 3)], body[Math.min(body.length - 1, s + 3)]],
          far = Math.hypot(q.x - p.x, q.y - p.y) || 1,
          aside = Math.sin(a) * wide,
          half = (pbLmLerp(...thick, k) / 2) * Math.sin(Math.PI * Math.sqrt(i / length)) * Math.abs(Math.cos(a));
        const at = { s, x: body[s].x - ((q.y - p.y) / far) * aside, y: body[s].y + ((q.x - p.x) / far) * aside };
        // on the outside of a bend, and where the body comes towards us, its steps are longer than a pixel
        const gap = last?.s === s + 1 ? Math.max(1, Math.min(12, Math.round(Math.hypot(at.x - last.x, at.y - last.y)))) : 1;
        for (let j = 0; j < gap; j++)
          dab(shade, pbLmLerp(at.x, last?.x ?? at.x, j / gap), pbLmLerp(at.y, last?.y ?? at.y, j / gap), half * share);
        last = at;
      }
    }
  pbOnSprite(ctx, now, row, () => px.draw(ctx, shades, pbAuraAirAlpha(f, power, isFront)));
}
