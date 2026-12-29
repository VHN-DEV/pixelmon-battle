// Engine patch 92-birds-power: how each bird's power looks (prelude.js says what they are). A look: `from`, the colours of the sprite's
// pixels it starts at (all of the body if there are none); `behind` and `before`, what is drawn behind and before the sprite, each
// (ctx, f, now, { power, row, frame }, glow); `sheds`, what comes off it, once a tick.

/** The flames' and the mist's bands of colour, the coolest first: [[r, g, b], alpha]. */
const PB_BIRD_FIRE = pbBirdShades([[[190, 36, 12], 0.35], [[226, 62, 14], 0.8], [[255, 118, 24], 0.95], [[255, 170, 44], 1], [[255, 214, 92], 1], [[255, 240, 170], 1]]); // prettier-ignore
const PB_BIRD_WRATH = pbBirdShades([[[14, 2, 10], 0.45], [[40, 4, 22], 0.8], [[116, 6, 44], 0.9], [[196, 18, 78], 0.95], [[246, 70, 134], 1], [[255, 168, 206], 1]]); // prettier-ignore
const PB_BIRD_SHINY_WRATH = pbBirdShades([[[16, 4, 2], 0.45], [[48, 10, 4], 0.8], [[122, 30, 10], 0.9], [[206, 65, 22], 0.95], [[240, 136, 44], 1], [[255, 214, 136], 1]]); // prettier-ignore
const PB_BIRD_COLD = pbBirdShades([[[96, 176, 255], 0.12], [[124, 198, 255], 0.17], [[160, 220, 255], 0.2], [[196, 236, 255], 0.22], [[226, 248, 255], 0.24], [[255, 255, 255], 0.26]]); // prettier-ignore

const PB_BIRD_BOLT = { edge: 'rgba(255,196,0,0.6)', core: '#fffde0' };

/** What comes off them (the engine's fx stops: [age, [r, g, b], alpha]). */
const PB_BIRD_EMBERS = [
  [0, [255, 244, 190], 1],
  [0.35, [255, 176, 50], 1],
  [0.75, [232, 78, 18], 0.9],
  [1, [120, 20, 5], 0],
];
const PB_BIRD_CINDERS = [
  [0, [255, 176, 212], 1],
  [0.35, [240, 50, 116], 1],
  [0.75, [130, 8, 48], 0.9],
  [1, [20, 2, 12], 0],
];
const PB_BIRD_CRYSTALS = [
  [0, [255, 255, 255], 0],
  [0.12, [255, 255, 255], 1],
  [0.6, [190, 234, 255], 0.95],
  [1, [120, 190, 255], 0],
];

/** The arena spot of a pixel of the sprite's frame. */
function pbBirdSpot(now, row, [px, py]) {
  const { a } = now,
    c = a.shad?.[row]?.[now.i]?.centroid || { x: a.w / 2, y: a.h * 0.75 },
    dx = (px - c.x) * now.sx,
    dy = (py - c.y) * now.sy,
    cos = Math.cos(now.tilt || 0),
    sin = Math.sin(now.tilt || 0);
  return { x: now.x + dx * cos - dy * sin, y: now.y - now.z + dx * sin + dy * cos };
}

/** The row of the frame, PB_BIRD.pad above it counted in, that is as low as the ground under the bird: the 2.5D view's floor hides what is lower. */
const pbBirdGround = ({ a, i, z, sy }, row) => PB_BIRD.pad + (a.shad?.[row]?.[i]?.centroid?.y ?? a.h * 0.75) + z / Math.abs(sy);

/** The way flames or mist stream off the bird, in the frame's own directions: `up` (-1 up, 1 down) and back from where it flies. */
function pbBirdFlow(power, now, up) {
  const x = -power.vx * 0.45,
    y = up - power.vy * 0.45,
    turn = -(now.tilt || 0),
    flowX = (x * Math.cos(turn) - y * Math.sin(turn)) * Math.sign(now.sx || 1),
    flowY = (x * Math.sin(turn) + y * Math.cos(turn)) * Math.sign(now.sy || 1),
    long = Math.hypot(flowX, flowY) || 1;
  return { x: flowX / long, y: flowY / long };
}

/**
 * How warm the air is round the sprite: `heat` (pbBirdStarts), carried along `flow` and cooling to nothing `length` px on. Worked out in
 * one pass, each row (or column, when it flows more sideways) from the one before it.
 * @param {Float32Array} warm written to, as large as `heat`
 */
function pbBirdWarmth({ w, h, heat }, flow, length, warm) {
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

/** The bands as they are seen, each over the cooler ones: [r, g, b, a], 0 to 255. */
function pbBirdShades(bands) {
  let [r, g, b, a] = [0, 0, 0, 0];
  return bands.map(([colour, alpha]) => {
    const all = alpha + a * (1 - alpha);
    [r, g, b] = [r, g, b].map((under, i) => (colour[i] * alpha + under * a * (1 - alpha)) / all);
    a = all;
    return [r, g, b, a * 255];
  });
}

/**
 * Paints flames (or mist) into `px`, the pixels of an image as large as the frame: pbDrawFire's fire (patch 33-fire-blast), the same noise
 * streaming through the same bands, but from the warmth of a whole sprite, and pixel by pixel: it burns all the time, and pbDrawFire took
 * ten times as long over it.
 * @param {number} t the frame, in the flames' own time
 * @param {number} hottest how hot they are where they start: 1 is white
 * @param {number} ground the row they are gone by, thinning out over the last ones above it
 */
function pbPaintBirdStream(px, { w, h }, warm, flow, t, hottest, sway, shades, ground) {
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
      heat += (licks - 0.5) * (0.5 + 1.1 * (1 - heat));
      let band = shades.length - 1;
      while (band >= 0 && heat <= PB_FIRE_BANDS[band][0]) band--;
      if (band < 0) continue;
      const at = (y * w + x) * 4,
        shade = shades[band];
      for (let i = 0; i < 4; i++) px[at + i] = shade[i];
    }
  }
}

/**
 * Draws flames (or mist) streaming off the sprite, in its own pixels.
 * @param {number[][]} shades their colours (pbBirdShades)
 * @param {{ up: number, length: number[], hot: number[], pace: number, sway: number }} how up: -1 rising, 1 sinking; length: how far
 *   they reach, px of the sheet, and hot: how hot they are, at rest and at full power; pace: of time; sway: px from side to side
 */
function pbDrawBirdStream(ctx, f, now, { power, row, frame }, shades, { up, length, hot, pace, sway }) {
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
    const flow = pbBirdFlow(power, now, up),
      warm = pbBirdWarmth(frame, flow, pbLmLerp(...length, power.k), power.warm);
    pbPaintBirdStream(
      power.image.data,
      frame,
      warm,
      flow,
      f.b.frame * pace,
      pbLmLerp(...hot, power.k),
      sway,
      shades,
      up > 0 ? pbBirdGround(now, row) : Infinity,
    );
    canvas.getContext('2d').putImageData(power.image, 0, 0);
  }
  pbOnSprite(ctx, now, row, () => {
    ctx.globalAlpha = (f.alpha ?? 1) * Math.min(1, power.k * 3);
    ctx.drawImage(canvas, -PB_BIRD.pad, -PB_BIRD.pad);
  });
}

/** Soft light round the body, `alpha` strong at full power. */
const pbBirdLight = (ctx, f, power, glow, rgb, alpha) =>
  glow(ctx, f.x, f.y - f.z - f.bodyH * 0.5, f.bodyH * (0.8 + 0.4 * power.k), rgb, alpha * power.k * (f.alpha ?? 1));

/** One of the frame's outline spots, by a number 0 to 1. */
const pbBirdPick = (spots, u) => spots[Math.min(spots.length - 1, Math.floor(u * spots.length))];

/**
 * Something small comes off the bird every `every` ticks at rest, oftener with its power: `part(at, u)`, the particle, from a spot of its
 * outline in the arena and a number 0 to 1 that differs each time.
 */
function pbBirdSheds(f, power, colours, every, part) {
  const { b } = f;
  if (f.fainted || f.hidden || power.k < 0.2 || b.tick % Math.max(1, Math.round((every * PB_BIRD.rest) / power.k))) return;
  const now = io(f),
    row = now.r >= now.a.rows ? 0 : now.r,
    { spots } = pbBirdFrame(now.a, row, now.i, colours),
    u = pbLmNoise(b.tick * 1.37 + f.side * 41);
  if (spots.length)
    b.fx.add({ add: false, shape: 'px', ...part(pbBirdSpot(now, row, pbBirdPick(spots, u)), pbLmNoise(b.tick * 2.11 + 7)) });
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
  stops: PB_BIRD_CRYSTALS,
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

/** Zapdos's bolts now: lists of [x, y], px of the frame. Each jumps from one spot of its outline to another, bowed out from the body. */
function pbZapdosBolts({ spots, w, h }, tick, k) {
  const { many, lasts, jumps, often, spans, bows, leg, strays } = PB_ZAP,
    middle = [w / 2 - PB_BIRD.pad, h / 2 - PB_BIRD.pad],
    bolts = [];
  for (let n = 0; n < many; n++) {
    const turn = Math.floor((tick + n * 4) / lasts);
    if (pbLmNoise(turn * 5.3 + n * 17) > pbLmLerp(...often, k)) continue;
    const from = pbBirdPick(spots, pbLmNoise(turn * 3.1 + n * 29)),
      ends = spots.filter(([x, y]) => {
        const far = Math.hypot(x - from[0], y - from[1]);
        return far >= spans[0] && far <= spans[1];
      });
    if (!ends.length) continue;
    const seed = Math.floor(tick / jumps) * 7 + n * 53,
      to = pbBirdPick(ends, pbLmNoise(seed)),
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
function pbDrawZapdosBolts(ctx, f, now, { power, row, frame }, glow) {
  const bolts = frame.spots.length ? pbZapdosBolts(frame, f.b.tick, power.k) : [];
  if (!bolts.length) return;
  for (const bolt of bolts) {
    const { x, y } = pbBirdSpot(now, row, bolt[bolt.length >> 1]);
    glow(ctx, x, y, 16 * Math.abs(now.sx), PB_PK_LIGHT, 0.14 * (f.alpha ?? 1));
  }
  pbOnSprite(ctx, now, row, () => {
    ctx.globalAlpha = f.alpha ?? 1;
    for (const [colour, wide] of [
      [PB_BIRD_BOLT.edge, 1],
      [PB_BIRD_BOLT.core, 0],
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

/** The look of one that burns: `from`, its flames' colours on the sheets; `fire` and `shinyFire`, how they burn: { shades, embers, light (round it) }. */
const pbFlameLook = (from, fire, shinyFire = fire) => ({
  from: new Set(from),
  behind(ctx, f, now, shown, glow) {
    const { shades, light } = f.rkShiny ? shinyFire : fire;
    if (light) pbBirdLight(ctx, f, shown.power, glow, light, 0.3);
    pbDrawBirdStream(ctx, f, now, shown, shades, { up: -1, length: [18, 26], hot: [0.48, 0.88], pace: 0.8, sway: 1.6 });
  },
  sheds(f, power) {
    const { embers } = f.rkShiny ? shinyFire : fire;
    pbBirdSheds(f, power, this.from, 9, (at, u) => pbEmber(embers, power, at, u));
  },
});

const PB_ARTICUNO_POWER = {
  behind(ctx, f, now, shown, glow) {
    pbBirdLight(ctx, f, shown.power, glow, [150, 214, 255], 0.22);
    pbDrawBirdStream(ctx, f, now, shown, PB_BIRD_COLD, { up: 1, length: [20, 26], hot: [0.6, 0.95], pace: 0.3, sway: 2.5 });
  },
  sheds: (f, power) => pbBirdSheds(f, power, undefined, 5, (at, u) => pbCrystal(power, at, u)),
};
const PB_ZAPDOS_POWER = {
  before: pbDrawZapdosBolts,
  sheds: (f, power) =>
    pbBirdSheds(f, power, undefined, 26, (at, u) => ({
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
const PB_MOLTRES_POWER = pbFlameLook(PB_MOLTRES_FLAMES, { shades: PB_BIRD_FIRE, embers: PB_BIRD_EMBERS, light: PB_FIRE_GLOW });

/** By the sprite's dex; the skins come under a number of their own. */
const PB_BIRD_LOOKS = {
  '0144': PB_ARTICUNO_POWER,
  '0144-0003': PB_ARTICUNO_POWER,
  '0145': PB_ZAPDOS_POWER,
  '0145-0003': PB_ZAPDOS_POWER,
  '0146': PB_MOLTRES_POWER,
  '0146-0003': PB_MOLTRES_POWER,
  '0146ga': pbFlameLook(
    PB_GALAR_MOLTRES_FLAMES,
    { shades: PB_BIRD_WRATH, embers: PB_BIRD_CINDERS },
    { shades: PB_BIRD_SHINY_WRATH, embers: PB_BIRD_EMBERS },
  ),
};
