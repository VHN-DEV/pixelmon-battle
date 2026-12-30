// Engine patch 49-mega-evolution: Mega Evolution as the anime shows it, in ranked battles. The engine drew four thin rainbow lines
// from the trainer to the Pokémon, shut it in circles and changed it in a single frame, behind clouds of dust.
//
//   answer  the Key Stone in the trainer's hand flares, and the Mega Stone on the Pokémon answers
//   link    strands of light burst out of both stones, gold from the Key Stone, blue from the Mega Stone, curl through the air, meet
//           half-way and join; the joined strands twist together and are drawn into the Pokémon
//   light   it turns into a body of white light with a rainbow rim, the strands wound round it, and in that light its shape changes and
//           grows into the Mega form; the Mega symbol lights up on it
//   reveal  the light breaks off it in shards, the symbol bursts, and it roars
//
// The camera (patch 26) closes in on the two of them meanwhile, wherever the foe stands: the battle waits.
//
// Rayquaza holds no Mega Stone and needs no trainer: it evolves by itself, by the power of the meteorites in its body, and lights fall to it
// out of the sky (rayquaza.js: its answer and link). Primal Reversion, which no Key Stone calls either, is primal.js. Everything is painted
// pixel by pixel, one battle unit each.
// Uses pbWaterPixels (patch 09), pbLmNoise and pbLmLerp (patch 07).

/** Ticks of each part, the same as in the engine's sequence, which other code counts on (Falinks' troops, the 3D close-up).
 *  `shape`: when, in the light, the shape changes: Falinks' troops have come together by then. */
const PB_MEGA_TICKS = { answer: 40, link: 126, light: 123, reveal: 46, shape: 84 };
/** Within the link: the strands meet at `meet`, and are drawn into the Pokémon from `pull` on. */
const PB_MEGA_LINK = { meet: 42, pull: 82 };
const PB_MEGA_STRANDS = 5; // from each stone
const PB_MEGA_FAR = 420; // battle units between the stones from which on their strands are drawn in larger pixels

/** Whether a Mega Evolution has to wait for another trainer who is sending one out or evolving: the battle stops for each. In a Battle
 *  Royale it does not, and with sixteen trainers one of them is busy half the time. */
const pbMegaWaits = (b, team) => (!b.royale || b.royale.ffa) && b.teams.some((other) => other.ctl && other !== team);

// The shades of a strand of light, faintest first (index 0: none): [colour, alpha].
const PB_MEGA_GOLD = [
  null,
  [[255, 170, 40], 0.16],
  [[255, 150, 20], 0.55],
  [[255, 200, 40], 1],
  [[255, 236, 130], 1],
  [[255, 255, 240], 1],
];
const PB_MEGA_BLUE = [
  null,
  [[90, 170, 255], 0.16],
  [[60, 140, 255], 0.55],
  [[100, 200, 255], 1],
  [[190, 240, 255], 1],
  [[255, 255, 255], 1],
];
const PB_MEGA_RAINBOW = [
  [255, 84, 112],
  [255, 150, 60],
  [255, 222, 70],
  [96, 226, 110],
  [70, 214, 240],
  [90, 130, 255],
  [190, 100, 255],
];
/**
 * The Mega symbol, a ribbon twisted into an S with three bars across it: one of the ribbon's two edges and half the bars, as strokes
 * of [x, y, half their thickness] about its middle, `top` from there to its top. `mirror`: the other half is the same, turned half
 * round. `shades`: its dark outline, then its colours from its left to its right.
 */
const PB_MEGA_SYMBOL = {
  top: 37,
  mirror: [-1, -1],
  strokes: [
    [
      [6, -35.5, 1.2],
      [-1, -31.5, 3.2],
      [-10, -27.5, 4],
      [-18, -21, 4.2],
      [-22.8, -13, 4],
      [-23.6, -4.5, 3.8],
      [-19, 3.8, 3.8],
      [-10.5, 11, 3.8],
      [-3.5, 18, 3.8],
      [-1.6, 25, 3.6],
      [-2.6, 31, 2.8],
      [-6, 35.5, 1.2],
    ],
    [
      [-18, -18, 3],
      [-6, -13, 3],
      [8, -8.5, 3],
    ],
    [
      [-21, -7, 3.2],
      [0, 0, 3.2],
    ],
  ],
  shades: [
    null,
    [[38, 18, 66], 1],
    [[255, 140, 50], 1],
    [[250, 190, 60], 1],
    [[200, 222, 76], 1],
    [[116, 214, 140], 1],
    [[84, 190, 250], 1],
    [[150, 128, 240], 1],
    [[240, 72, 150], 1],
  ],
};

const PB_MEGA_EMERALD = [
  null,
  [[60, 230, 130], 0.16],
  [[20, 190, 100], 0.55],
  [[60, 236, 140], 1],
  [[186, 255, 200], 1],
  [[255, 255, 255], 1],
];
const PB_MEGA_STARLIGHT = [
  null,
  [[255, 236, 110], 0.16],
  [[255, 226, 80], 0.5],
  [[255, 243, 150], 1],
  [[255, 252, 214], 1],
  [[255, 255, 255], 1],
];
/** What differs from one Mega Evolution to another: the light of the stone's strands, the seven colours of the rim round the
 *  body, and the glow behind it. */
const PB_MEGA_LOOK = { stone: PB_MEGA_BLUE, rim: PB_MEGA_RAINBOW, glow: [255, 240, 200] };
/** Rayquaza's: `meteors`, it evolves by itself (rayquaza.js), lights fall to it from the sky, and it comes out in a whirl of wind. */
const PB_MEGA_LOOK_RAYQUAZA = {
  stone: PB_MEGA_STARLIGHT,
  rim: [
    [40, 220, 120],
    [255, 214, 70],
    [120, 255, 170],
    [20, 180, 110],
    [255, 236, 140],
    [70, 240, 190],
    [255, 180, 40],
  ],
  glow: [150, 255, 180],
  meteors: true,
};

/** The shades of a ray of light, faintest first: gold where it fades, near white at the body. */
const PB_MEGA_RAY = [
  null,
  [[255, 176, 60], 0.05],
  [[255, 190, 80], 0.13],
  [[255, 206, 110], 0.28],
  [[255, 222, 150], 0.42],
  [[255, 236, 190], 0.58],
  [[255, 248, 226], 0.74],
];

const pbMegaEase = (u) => 1 - (1 - Math.min(1, Math.max(0, u))) ** 3; // fast, then settling
const pbMegaPart = (now, from, to) => Math.min(1, Math.max(0, (now - from) / (to - from))); // 0..1 through a span of ticks

/** How many times thicker the light is about a giant, so that it still shows with the camera far back. */
const pbMegaWeight = (height) => Math.min(2.2, Math.max(1, height / 75));

/** A sheet of pixels for one frame. Each pixel keeps the highest level stamped on it, so light crossing light stays clean. */
function pbLightSheet(left, top, right, bottom) {
  const x0 = Math.floor(left),
    y0 = Math.floor(top),
    width = Math.ceil(right) - x0 + 1,
    height = Math.ceil(bottom) - y0 + 1,
    levels = new Uint8Array(width * height),
    // the part of each row there is light on: a strand right across the arena is a thin line in a large sheet
    first = new Int32Array(height).fill(width),
    last = new Int32Array(height).fill(-1),
    light = (row, from, to, level) => {
      if (from > to) return;
      if (from < first[row]) first[row] = from;
      if (to > last[row]) last[row] = to;
      for (let at = row * width + from; at <= row * width + to; at++) if (levels[at] < level) levels[at] = level;
    };
  return {
    /** A disc of radius r about (x, y); what falls outside the sheet is left out. */
    stamp(x, y, r, level) {
      const cx = Math.round(x) - x0,
        cy = Math.round(y) - y0;
      for (let row = Math.max(0, Math.ceil(cy - r)); row <= Math.min(height - 1, cy + r); row++) {
        const half = Math.floor(Math.sqrt(r * r - (row - cy) ** 2));
        light(row, Math.max(0, cx - half), Math.min(width - 1, cx + half), level);
      }
    },
    /** A dot of a strand r thick: white-hot in the middle, out to a faint halo. */
    dot(x, y, r) {
      [r * 2.4 + 1, r * 1.45, r, r * 0.7, r * 0.4].forEach((radius, i) => this.stamp(x, y, radius, i + 1));
    },
    /** The inside of the polygon with these corners ([x, y]). Two that share an edge neither overlap nor leave a gap. */
    fill(corners, level) {
      const ys = corners.map((corner) => corner[1] - y0);
      for (let row = Math.max(0, Math.floor(Math.min(...ys))); row <= Math.min(height - 1, Math.max(...ys)); row++) {
        const y = row + 0.5,
          crossings = corners
            .map((from, i) => [from, corners[(i + 1) % corners.length]])
            .filter(([from, to]) => from[1] - y0 <= y !== to[1] - y0 <= y)
            .map(([from, to]) => from[0] - x0 + ((y - from[1] + y0) / (to[1] - from[1])) * (to[0] - from[0]))
            .sort((a, z) => a - z);
        for (let i = 0; i < crossings.length; i += 2)
          light(row, Math.max(0, Math.ceil(crossings[i] - 0.5)), Math.ceil(Math.min(width, crossings[i + 1] - 0.5)) - 1, level);
      }
    },
    /** A line from one point ([x, y]) to another, r to each side. */
    line(from, to, r, level) {
      const steps = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) * 1.2) || 1;
      for (let n = 0; n <= steps; n++) this.stamp(pbLmLerp(from[0], to[0], n / steps), pbLmLerp(from[1], to[1], n / steps), r, level);
    },
    /** @param {Array} shades  shade → [colour, alpha]  @param {Function} [shadeOf]  (level, x, y) → shade, when not the level itself */
    draw(ctx, shades, alpha = 1, shadeOf = (level) => level) {
      const pixels = pbWaterPixels();
      for (let row = 0; row < height; row++) {
        let shade = 0, // of the run of pixels from `start` on
          start = 0;
        for (let x = first[row]; x <= last[row] + 1; x++) {
          const level = x <= last[row] ? levels[row * width + x] : 0,
            next = level && shadeOf(level, x0 + x, y0 + row);
          if (next === shade) continue;
          if (shade) pixels.add(shade, x0 + start, y0 + row, x - start);
          shade = next;
          start = x;
        }
      }
      pixels.draw(ctx, shades, alpha);
    },
  };
}

/**
 * A strand of light between the stones, once joined: from the Key Stone (u = 0) to the Mega Stone (u = 1), its middle (u = 0.5) where
 * its two halves meet. It leaves each stone its own way, some of them backwards, and curls round.
 * @param {{x: number, y: number}} key @param {{x: number, y: number}} stone  the two stones
 * @param {number} i  which strand
 * @param {number} open  1: thrown wide, 0: drawn tight on the straight line
 * @param {number} t  the frame: the joined strands twist about one another
 * @returns {(u: number) => {x: number, y: number}}
 */
function pbMegaStrand(key, stone, i, open, t) {
  const dx = stone.x - key.x,
    dy = stone.y - key.y,
    distance = Math.hypot(dx, dy) || 1,
    along = { x: dx / distance, y: dy / distance },
    side = (i / (PB_MEGA_STRANDS - 1)) * 2 - 1, // -1..1 across the bundle
    /** The point `far` along the line from `from` and `off` to its side. */
    place = (from, far, off) => ({ x: from.x + along.x * far - along.y * off, y: from.y + along.y * far + along.x * off }),
    middle = place(key, distance * (0.5 + (pbLmNoise(i + 20) - 0.5) * 0.2 * open), side * 30 * open);
  // Half a strand, from a stone (sign 1: the Key Stone; v = 0) to the middle (v = 1): a curve that leaves at a wide angle and arrives
  // along the line, with a curl on the way. No two are alike.
  const half = (from, sign) => {
    const seed = i * 2 + (sign > 0 ? 0 : 31),
      angle = side * 2.1 + (pbLmNoise(seed) - 0.5) * 0.9,
      far = Math.min(100, 24 + distance * 0.45) * (0.65 + 0.6 * pbLmNoise(seed + 1)) * open,
      out = place(from, sign * Math.min(Math.cos(angle) * far, distance * 0.2), Math.sin(angle) * far),
      near = place(middle, -sign * distance * 0.17, 0),
      // Every other strand loops the loop once, outwards: half-way along (v = 0.5) the curl runs straight against the strand's way.
      widest = (i % 2 === (sign > 0 ? 1 : 0) ? Math.min(34, distance * 0.22) : 0) * open,
      spin = side < 0 ? -sign : sign;
    return (v) => {
      const w = 1 - v,
        at = (axis) => w * w * w * from[axis] + 3 * w * w * v * out[axis] + 3 * w * v * v * near[axis] + v * v * v * middle[axis],
        curl = widest && widest * Math.sin(Math.PI * v) ** 2,
        turn = (sign > 0 ? Math.PI : 0) + spin * (-Math.PI / 2 + (v - 0.5) * 7.5);
      return place({ x: at('x'), y: at('y') }, Math.cos(turn) * curl, Math.sin(turn) * curl);
    };
  };
  const fromKey = half(key, 1),
    fromStone = half(stone, -1);
  return (u) => {
    const point = u <= 0.5 ? fromKey(u * 2) : fromStone(2 - u * 2);
    // Drawn tight, they wind round one another as a double helix.
    return place(point, 0, Math.sin(Math.PI * u) ** 0.5 * (1 - open) * 8 * Math.sin(u * 15 - t * 0.2 + (i % 2) * Math.PI + i * 0.22));
  };
}

/** A strand's points, u = n / steps, each evened out with its neighbours: no sharp turn is left where a loop begins or two halves meet. */
function pbMegaStrandPoints(strand, steps) {
  const raw = Array.from({ length: steps + 1 }, (_, n) => strand(n / steps));
  return raw.map((_, n) => {
    const reach = Math.min(Math.round(steps * 0.03), n, steps - n); // none at the ends, which stay on their stones
    let x = 0,
      y = 0;
    for (let i = n - reach; i <= n + reach; i++) {
      x += raw[i].x;
      y += raw[i].y;
    }
    return { x: x / (2 * reach + 1), y: y / (2 * reach + 1) };
  });
}

/** Draws the strands `now` ticks into the link, `weight` times as thick as for a Pokémon of everyday size, the stone's in these shades. */
function pbDrawMegaLink(ctx, key, stone, now, t, weight, shades) {
  const { meet, pull } = PB_MEGA_LINK,
    reach = pbMegaEase(now / meet) / 2, // how far each half has grown out of its stone
    drawnIn = pbMegaPart(now, pull, PB_MEGA_TICKS.link) ** 2, // the end that has left the trainer
    open = 1 - 0.9 * pbMegaEase(pbMegaPart(now, meet + 4, pull + 16)),
    distance = Math.hypot(stone.x - key.x, stone.y - key.y),
    // Far apart, the camera is far back too: pixels twice as large do, and the long strands cost no more than short ones.
    grain = distance > PB_MEGA_FAR ? 2 : 1,
    thick = Math.max(weight / grain, 0.85), // in pixels of that size; thinner, its shades would not show
    room = 100,
    box = [
      Math.min(key.x, stone.x) - room,
      Math.min(key.y, stone.y) - room,
      Math.max(key.x, stone.x) + room,
      Math.max(key.y, stone.y) + room,
    ].map((edge) => edge / grain),
    gold = pbLightSheet(...box),
    cool = pbLightSheet(...box),
    steps = Math.min(260, Math.ceil(distance * 1.1) + 60);
  for (let i = 0; i < PB_MEGA_STRANDS; i++) {
    const points = pbMegaStrandPoints(pbMegaStrand(key, stone, i, open, t), steps);
    for (let n = 0; n <= steps; n++) {
      const u = n / steps;
      if (u < drawnIn || (u > reach && u < 1 - reach)) continue;
      const tip = Math.min(Math.abs(u - reach), Math.abs(1 - reach - u)), // thin at a growing end
        // beads of light run along it, to the Pokémon
        bead = now > meet ? Math.max(0, Math.cos((u * 5 - t * 0.075 + i * 0.37) * Math.PI * 2) - 0.72) * 4 : 0,
        { x, y } = points[n];
      (u <= 0.5 ? gold : cool).dot(x / grain, y / grain, ((now < meet ? 0.8 + Math.min(1, tip * 12) : 1.7) + bead) * thick);
    }
  }
  ctx.save();
  ctx.scale(grain, grain);
  cool.draw(ctx, shades);
  gold.draw(ctx, PB_MEGA_GOLD);
  ctx.restore();
}

/** A stone's flare: a cross of light `size` long about (x, y), over a soft bloom. */
function pbDrawMegaFlare(ctx, x, y, size, shades, glow) {
  if (size < 1) return;
  glow(ctx, x, y, size * 1.3, shades[3][0], 0.55);
  const sheet = pbLightSheet(x - size - 4, y - size - 4, x + size + 4, y + size + 4);
  for (let d = 0; d <= size; d++) {
    const r = 2.1 * (1 - d / size) ** 1.4;
    for (const [sx, sy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ])
      sheet.dot(x + sx * d, y + sy * d, r);
    if (d < size * 0.45)
      for (const [sx, sy] of [
        [1, 1],
        [-1, 1],
        [1, -1],
        [-1, -1],
      ])
        sheet.dot(x + sx * d, y + sy * d, r * 0.5);
  }
  sheet.stamp(x, y, Math.min(4, size * 0.2), 5);
  sheet.draw(ctx, shades);
}

/** Strands wound round a body, gold ones and ones of these shades. `front`: the half before it, else the half behind. */
function pbDrawMegaCoil(ctx, foot, width, height, t, alpha, front, shades) {
  const box = [foot.x - width - 8, foot.y - height * 1.25 - 8, foot.x + width + 8, foot.y + width * 0.4 + 8],
    sheets = [pbLightSheet(...box), pbLightSheet(...box)],
    steps = Math.min(400, Math.ceil(width * 5)),
    count = height < 32 ? 2 : 4, // a small body would be hidden behind more
    thick = Math.min(1.9, 0.8 + height / 40) * pbMegaWeight(height);
  for (let i = 0; i < count; i++)
    for (let n = 0; n <= steps; n++) {
      const u = n / steps,
        angle = u * 5.5 + (i * Math.PI * 2) / count - t * 0.17,
        depth = Math.sin(angle);
      if (depth > 0 !== front) continue;
      const round = width * (0.75 + 0.25 * Math.sin(Math.PI * u));
      sheets[i % 2].dot(
        foot.x + Math.cos(angle) * round,
        foot.y - u * height * 1.15 + depth * round * 0.1, // (flatter, and the climb cancels it on one side: a sharp corner)
        thick * Math.sin(Math.PI * u) ** 0.5,
      );
    }
  sheets[1].draw(ctx, shades, alpha);
  sheets[0].draw(ctx, PB_MEGA_GOLD, alpha);
}

/** Rays of light about (x, y) out to `outer`: wedges that turn slowly, fainter the further they go, and drawn to a point. */
function pbDrawMegaRays(ctx, x, y, outer, t, alpha, shades = PB_MEGA_RAY) {
  if (outer < 2 || alpha <= 0.02) return;
  const count = 14,
    size = Math.ceil(outer) * 2 + 1,
    levels = new Uint8Array(size * size),
    pixels = pbWaterPixels();
  for (let i = 0; i < count; i++) {
    const angle = ((i + (pbLmNoise(i) - 0.5) * 0.5) / count) * Math.PI * 2 + t * 0.01,
      cos = Math.cos(angle),
      sin = Math.sin(angle),
      spread = 0.07 + 0.07 * pbLmNoise(i + 40),
      length = outer * (0.7 + 0.3 * Math.sin(t * 0.08 + i * 2.4));
    // Along the ray and across it, in half pixels: no pixel of it is missed.
    for (let d = 0; d < length; d += 0.5) {
      const gone = d / length,
        half = d * spread * (1 - gone ** 3),
        bright = 6 * (1 - gone) ** 1.2;
      for (let off = -half; off <= half; off += 0.5) {
        const at = Math.round(outer + sin * d + cos * off) * size + Math.round(outer + cos * d - sin * off),
          level = Math.ceil(bright * Math.min(1, 2 - (2 * Math.abs(off)) / half));
        if (levels[at] < level) levels[at] = level;
      }
    }
  }
  for (let row = 0; row < size; row++)
    for (let column = 0; column < size;) {
      const level = levels[row * size + column],
        start = column;
      while (column < size && levels[row * size + column] === level) column++;
      if (level) pixels.add(level, Math.round(x - outer) + start, Math.round(y - outer) + row, column - start);
    }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  pixels.draw(ctx, shades, alpha);
  ctx.restore();
}

/** A sign about (x, y), `size` from its middle to its top: the Mega symbol, or one made like it, with `shapes` (polygons) for parts
 *  that end in a point. */
function pbDrawMegaSymbol(ctx, x, y, size, alpha, { top, mirror, strokes, shapes = [], shades } = PB_MEGA_SYMBOL) {
  if (alpha <= 0.02) return;
  const sheet = pbLightSheet(x - size * 1.5, y - size * 1.2, x + size * 1.5, y + size * 1.2),
    scale = size / top,
    colors = shades.length - 2;
  for (const [sx, sy] of [[1, 1], mirror]) {
    const place = ([px, py]) => [x + px * sx * scale, y + py * sy * scale];
    for (const stroke of strokes)
      for (let i = 1; i < stroke.length; i++) {
        const [from, to] = [stroke[i - 1], stroke[i]],
          pace = Math.max(1, Math.sqrt(from[2] * scale)), // a wide stroke's discs may lie further apart, and its edge stays smooth
          steps = Math.ceil((Math.hypot(to[0] - from[0], to[1] - from[1]) * scale * 1.5) / pace);
        for (let n = 0; n <= steps; n++) {
          const at = from.map((value, axis) => pbLmLerp(value, to[axis], n / steps));
          sheet.stamp(...place(at), at[2] * scale + 1.1, 1);
          sheet.stamp(...place(at), at[2] * scale, 2);
        }
      }
    for (const shape of shapes) {
      sheet.fill(shape.map(place), 2);
      shape.forEach((corner, i) => sheet.line(place(corner), place(shape[(i + 1) % shape.length]), 1.1, 1));
    }
  }
  // Its colours run from its left to its right, a little downwards.
  const colorAt = (px, py) => Math.min(colors - 1, Math.max(0, Math.floor(((px * 0.96 + py * 0.28) / size / 1.46 + 0.5) * colors)));
  sheet.draw(ctx, shades, alpha, (level, px, py) => (level === 1 ? 1 : 2 + colorAt(px - x, py - y)));
}

/** A ring of square pixels about (x, y), white outside, its seven colours running round it. */
function pbDrawMegaRing(ctx, x, y, r, thick, alpha, colors) {
  if (alpha <= 0.02) return;
  const pixels = pbWaterPixels(),
    count = Math.ceil(r * 5);
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2,
      color = Math.floor((i / count) * 14) % 7;
    for (let d = 0; d < thick; d++)
      pixels.add(d ? color : 7, Math.round(x + Math.cos(angle) * (r - d)), Math.round(y + Math.sin(angle) * (r - d)), 2);
  }
  pixels.draw(
    ctx,
    [...colors, [255, 255, 255]].map((color) => [color, 1]),
    alpha,
  );
}

/** How large the new form is drawn `now` ticks after the shape changed: from the old form's height (always some way below its own) up to
 *  its own, a little over it first. */
function pbMegaGrowth(oldHeight, newHeight, now) {
  const u = pbMegaPart(now, 0, PB_MEGA_TICKS.light - PB_MEGA_TICKS.shape - 6) - 1;
  return pbLmLerp(Math.min(0.88, oldHeight / newHeight), 1, 1 + 2.7 * u ** 3 + 1.7 * u ** 2);
}

/** Lights that fall out of the sky into the body at `at`, one after another. */
function pbDrawMeteorLights(ctx, at, reach, t, alpha) {
  if (alpha <= 0.02) return;
  const box = [at.x - reach, at.y - reach * 1.6, at.x + reach, at.y + 10],
    sheets = [pbLightSheet(...box), pbLightSheet(...box)];
  for (let i = 0; i < 9; i++) {
    const turn = t / 46 + pbLmNoise(i + 300),
      side = (pbLmNoise(i * 5 + Math.floor(turn) * 3 + 310) - 0.5) * 1.7,
      head = (turn % 1) * 1.3;
    // From high up to the body (u = 1), bending in to it on the way.
    for (let n = 0; n <= 40; n++) {
      const u = head - (n / 40) * 0.3;
      if (u < 0 || u > 1) continue;
      sheets[i % 2].dot(at.x + side * reach * (1 - u ** 2.2), at.y - reach * 1.55 * (1 - u), 2.3 * (1 - n / 41));
    }
  }
  sheets[0].draw(ctx, PB_MEGA_EMERALD, alpha);
  sheets[1].draw(ctx, PB_MEGA_GOLD, alpha);
}

const pbMegaName = (f) => f.name[0] + f.name.slice(1).toLowerCase();
const pbMegaFaceFoe = (f) => f.opp && f.face(Math.atan2(f.opp.y - f.y, f.opp.x - f.x));

/** Draws f's sprite again, over the dark: draw(its frame), leaning as it does in the air (patch 31), so that it lies right on the first. */
function pbMegaSprite(ctx, f, spriteNow, draw) {
  pbLeanInto(f, ctx);
  draw(spriteNow(f));
  pbLeanOut(f, ctx);
}

/** The battle stops for f, which is about to take this form. */
function pbMegaBegin(b, team, f, form) {
  b.cinematic = true;
  b.camFocus = f;
  if (b.pbSmartCam) b.pbMegaShot = { f, leaving: false }; // the camera shows the Pokémon (and its trainer, when acting), not the foe
  f.megaing = true;
  b.abort(f);
  for (const visual of b.visuals) if (visual.draw?.toString().includes('drawBall')) visual.dead = true;
  if (f.flying) f.setFlying(false);
  // The Adventure's camera would come so near a giant that nothing of the light round it is seen. (After the abort, which drops it.)
  const h = f.bodyH;
  if (b.pbIs3DView === 'cards') b.camWide = { x: f.x, y: f.y - h / 2, l: h * 1.3, t: h * 1.3, b: h * 0.9, owner: f };
  (b.megaLog ||= []).push({ t: b.tick, side: team.side, name: form.name, hp: +(f.hp / f.maxHp).toFixed(2), form });
}

/** It breaks out in its new form: shards of these colours fly from `at`, its middle, and the ground feels it. */
function pbMegaBurst(b, f, at, colors) {
  const rng = b.vrng;
  b.sfx('explosion', 0.8, f.x, 1.2);
  b.sfx('shatter', 1, f.x, 0.8);
  b.sfx('roar', 1, f.x, 1.1);
  b.sfx('fight', 0.7, null, 0.9);
  b.shakeAdd(1);
  b.hitstopT = Math.max(b.hitstopT, 6);
  for (let i = 0; i < 44; i++) {
    const angle = rng.range(0, Math.PI * 2),
      speed = rng.range(1.8, 5.2),
      color = i % 3 ? [255, 244, 200] : rng.pick(colors);
    b.fx.add({
      x: at.x + Math.cos(angle) * f.bodyH * 0.25,
      y: at.y + Math.sin(angle) * f.bodyH * 0.3,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      drag: 0.05,
      life: rng.int(18, 34),
      size: rng.range(2.5, 5),
      size1: 1,
      stops: [
        [0, [255, 255, 255], 1],
        [0.3, color, 1],
        [1, color, 0],
      ],
      shape: 'shard',
      rot: angle,
      vrot: 0.3,
      glow: 1,
    });
  }
  // The dust is blown out along the ground, clear of the Pokémon.
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    b.fx.add({
      x: f.x + Math.cos(angle) * (f.radius + 6),
      y: f.y + Math.sin(angle) * (f.radius + 6) * 0.45,
      vx: Math.cos(angle) * 2.6,
      vy: Math.sin(angle) * 1.2,
      drag: 0.06,
      life: rng.int(20, 32),
      size: 3,
      size1: 7,
      stops: [
        [0, [214, 196, 160], 0.8],
        [1, [160, 140, 110], 0],
      ],
      shape: 'pxpuff',
      layer: 'ground',
      add: false,
    });
  }
  b.decals.crater(f.x, f.y + 2, 10);
  b.impactAt(f.x, f.y, 40);
}

/** The new form's name over it, and what has happened under it. */
function pbMegaWords(b, f, at, title, color, line) {
  b.text(at.x, at.y - f.bodyH * 0.6 - 24, title, {
    kind: 'clash',
    life: 75,
    color,
  });
  b.text(at.x, at.y + Math.max(30, f.bodyH * 0.55 + 8), line.toUpperCase(), {
    kind: 'status',
    color: '#ffffff',
    life: 90,
  });
}

/** The battle goes on. */
function pbMegaFinish(b, team, f, show, settle) {
  show.dead = true;
  f.megaGlow = 0;
  f.megaing = false;
  b.cinematic = false;
  b.camFocus = b.pbMegaShot = null;
  if (b.camWide?.owner === f) b.camWide = null;
  settle(b, f);
  f.play('Idle', { loop: true });
  team.enteredAt = Math.min(team.enteredAt, b.tick - 600);
  f.ai.nextAttack = b.tick + 20;
}

/**
 * A Pokémon's Mega Evolution, a tick a step; the battle waits (b.cinematic) until it is over.
 * @param {object} b  the battle
 * @param {object} team  its side, with the trainer (tr)
 * @param {object} f  the Pokémon
 * @param {object} form  the spec of the form it takes
 * @param {object} engine  the engine's own: glow, middle (of a Pokémon), callOut (the trainer's words), settle (what follows a Mega
 *   Evolution), drawSprite and spriteNow (a Pokémon's frame, in one colour)
 */
function* pbMegaEvolution(b, team, f, form, { glow, middle, callOut, settle, drawSprite, spriteNow }) {
  const { tr } = team,
    { answer, link, light, reveal, shape } = PB_MEGA_TICKS,
    rng = b.vrng,
    name = pbMegaName(f),
    look = /^RAYQUAZA/.test(form.name) ? PB_MEGA_LOOK_RAYQUAZA : PB_MEGA_LOOK,
    title = form.name.replace(/^(.+) \((MEGA)( \w+)?\)$/i, '$2 $1$3'), // the page's forms: RAYQUAZA (MEGA)
    facing = team.side ? -1 : 1,
    keyStone = () => ({ x: tr.x + 5 * facing * PB_TRAINER_SCALE, y: tr.y - 27 * PB_TRAINER_SCALE }); // in the raised hand
  let part = 'answer',
    now = 0; // ticks into the part

  pbMegaBegin(b, team, f, form);
  if (!look.meteors) {
    callOut(b, team, `${name}, Mega Evolve!`, 'mega', f);
    tr.anim = 'throw';
    tr.t = 10;
  }
  b.sfx('mega_xy_chime', 1, look.meteors ? f.x : tr.x);

  const show = b.visual({
    layer: 'top', // over the dimmed arena, so the light is bright
    owner: b,
    draw: (ctx, t) => {
      const key = keyStone(),
        at = middle(f),
        flicker = 1 + 0.12 * Math.sin(t * 0.9),
        stoneSize = Math.max(9, Math.min(f.bodyH * 0.4, 14 + f.bodyH * 0.14));
      if (look.meteors && part !== 'reveal') {
        const falling = part === 'answer' ? now / answer : part === 'link' ? 1 : 1 - now / 40;
        pbDrawMeteorLights(ctx, at, f.bodyH * 0.6 + 60, t, falling);
      }
      if (look.meteors && (part === 'answer' || part === 'link')) drawRisen(ctx, at, t);
      else if (part === 'answer') {
        pbDrawMegaFlare(ctx, key.x, key.y, 22 * pbMegaEase(now / 22) * flicker, PB_MEGA_GOLD, glow);
        pbDrawMegaFlare(ctx, at.x, at.y, stoneSize * pbMegaEase((now - 16) / 18) * flicker, look.stone, glow);
      } else if (part === 'link') {
        const { meet, pull } = PB_MEGA_LINK,
          leaving = 1 - pbMegaPart(now, pull, pull + 16),
          joined = pbMegaPart(now, meet - 2, meet + 4) * (1 - pbMegaPart(now, meet + 4, meet + 20));
        pbDrawMegaLink(ctx, key, at, now, t, pbMegaWeight(f.bodyH), look.stone);
        pbDrawMegaFlare(ctx, key.x, key.y, (20 + 12 * (1 - pbMegaEase(now / 14))) * leaving * flicker, PB_MEGA_GOLD, glow);
        pbDrawMegaFlare(ctx, at.x, at.y, stoneSize * (1 + pbMegaPart(now, pull, link)) * flicker, look.stone, glow);
        pbDrawMegaFlare(ctx, (key.x + at.x) / 2, (key.y + at.y) / 2, 40 * joined, PB_MEGA_GOLD, glow);
      } else {
        drawBody(ctx, at, t);
        if (part === 'light') pbDrawMegaSymbol(ctx, at.x, at.y, symbolSize() * (1.5 - 0.5 * symbolLit()), symbolLit());
        else {
          const weight = pbMegaWeight(f.bodyH);
          pbDrawMegaSymbol(ctx, at.x, at.y, symbolSize() * (1 + 0.7 * pbMegaEase(now / 10)), 1 - now / 10);
          pbDrawMegaRing(
            ctx,
            at.x,
            at.y,
            f.bodyH * 0.4 + 95 * weight * pbMegaEase(now / 26),
            Math.round((2 + 3 * (1 - now / 26)) * weight),
            1 - now / 26,
            look.rim,
          );
        }
      }
    },
  });
  /** Rayquaza as its power breaks out of it: it stands out of the dark, shines from within, and the streams sweep round it. */
  const drawRisen = (ctx, at, t) => {
    const shine = part === 'answer' ? now / answer : 1,
      stream = (isFront) => part === 'link' && pbDrawRayquazaStreams(ctx, at, f.bodyH, Math.max(1, Math.round(f.scale)), now, t, isFront);
    glow(ctx, at.x, at.y, f.bodyH * 0.8, PB_MEGA_STARLIGHT[2][0], 0.3 * shine);
    stream(false);
    if (b.pbIs3DView !== true) {
      pbMegaSprite(ctx, f, spriteNow, (sprite) => {
        drawSprite(ctx, sprite);
        drawSprite(ctx, sprite, PB_MEGA_STARLIGHT[3][0], 1, shine * (0.22 + 0.12 * Math.sin(t * 0.25)));
      });
    }
    stream(true);
  };
  /** The body of light: rays, the strands wound round it, a coloured rim that fits its shape, and the white of it. */
  const drawBody = (ctx, at, t) => {
    const lit = part === 'light' ? Math.min(1, now / 24) : Math.max(0, 1 - now / 20),
      whirl = part === 'reveal' && look.meteors ? 1 - now / 40 : 0, // it comes out in a whirl of wind that widens and dies down
      wound = part === 'light' ? 1 - pbMegaPart(now, 46, 78) : whirl,
      coil = (front) =>
        wound > 0 &&
        pbDrawMegaCoil(
          ctx,
          { x: f.x, y: f.y - f.z },
          whirl ? f.radius + f.bodyH * 0.55 * pbMegaEase(1 - whirl) : pbLmLerp(f.radius * 0.7, f.radius * 1.5 + 8, wound),
          f.bodyH,
          t,
          Math.min(1, wound * 2),
          front,
          look.stone,
        );
    if (lit > 0.02) {
      pbDrawMegaRays(ctx, at.x, at.y, f.bodyH * 0.6 + 45 * lit, t, lit);
      const change = part === 'light' ? Math.max(0, 1 - Math.abs(now - shape) / 10) : 0; // a surge of light as the shape changes
      glow(ctx, at.x, at.y, f.bodyH * 0.8 + 18 + 14 * change, look.glow, (0.5 + 0.5 * change) * lit);
    }
    coil(false);
    if (lit > 0.02 && b.pbIs3DView !== true) {
      // (a 3D model turns white by itself; 2.5D's flat cards are the sprites)
      const out = 1.6 + 0.5 * Math.sin(t * 0.25);
      pbMegaSprite(ctx, f, spriteNow, (sprite) => {
        for (let i = 0; i < 14; i++) {
          const angle = (i / 14) * Math.PI * 2 + t * 0.06;
          drawSprite(ctx, sprite, look.rim[i % 7], 1, lit, { dx: Math.cos(angle) * out, dy: Math.sin(angle) * out });
        }
        drawSprite(ctx, sprite); // itself, over the rim, and the white of it over that
        drawSprite(ctx, sprite, [255, 253, 244], 1, f.megaGlow);
      });
    }
    coil(true);
  };
  const symbolLit = () => pbMegaPart(now, shape + 12, shape + 24);
  const symbolSize = () => Math.min(70, Math.max(16, f.bodyH * 0.4));
  /** Specks of light drawn in to the Pokémon from all round. */
  const gather = (count) => {
    const at = middle(f);
    for (let i = 0; i < count; i++) {
      const angle = rng.range(0, Math.PI * 2),
        far = f.bodyH * 0.6 + rng.range(22, 48),
        [r, g, bl] = rng.pick(look.rim);
      b.fx.add({
        x: at.x + Math.cos(angle) * far,
        y: at.y + Math.sin(angle) * far,
        vx: (-Math.cos(angle) * far) / 16,
        vy: (-Math.sin(angle) * far) / 16,
        life: 14,
        size: 2,
        size1: 1,
        stops: [
          [0, [r, g, bl], 0],
          [0.3, [r, g, bl], 1],
          [1, [255, 255, 255], 1],
        ],
        shape: 'px',
        glow: 2,
      });
    }
  };

  for (now = 0; now < answer; now++) {
    b.dimT = 0.62 * (now / answer);
    if (now === 16) b.sfx('twinkle', 0.8, f.x, 1.1);
    // (one long roar at the sky, until it is all light)
    if (now === 16 && look.meteors && f.sp.anims.Roar) f.play('Roar', { speed: f.sp.anims.Roar.total / (answer - now + link) });
    yield;
  }
  part = 'link';
  b.sfx('mega_xy_charge', 1.1, f.x);
  if (look.meteors) b.sfx('roar', 1, f.x, 0.9);
  for (now = 0; now < link; now++) {
    b.dimT = 0.62;
    if (now === PB_MEGA_LINK.meet) {
      b.flash([255, 240, 190], 0.3, 8);
      b.shakeAdd(0.25);
      b.sfx('twinkle', 1, look.meteors ? f.x : (tr.x + f.x) / 2, 0.8);
    }
    if (now > PB_MEGA_LINK.pull) gather(1);
    yield;
  }
  part = 'light';
  f.play(f.sp.anims.Charge ? 'Charge' : 'Idle', { loop: true });
  b.flash([255, 246, 220], 0.45, 16);
  const oldHeight = f.bodyH;
  for (now = 0; now < light; now++) {
    if (now === shape) {
      // Its shape changes while it is all light: the new form at the old one's height, growing.
      f.megaEvolve(form);
      f.play(f.sp.anims.Charge ? 'Charge' : 'Idle', { loop: true });
      b.sfx('beam_charge', 0.6, f.x, 1.3);
      b.shakeAdd(0.3);
    }
    const swell = 0.05 * Math.sin(now * 0.8) * (now / light),
      size = now < shape ? 1 : pbMegaGrowth(oldHeight, f.bodyH, now - shape);
    f.megaGlow = Math.min(1, now / 24);
    f.sx = size * (1 + swell);
    f.sy = size * (1 - swell);
    b.dimT = 0.66;
    if (now === shape + 12) b.sfx('mega_xy_chime', 0.7, f.x, 1.2);
    if (now < light - 16) gather(2);
    b.shakeAdd(0.008 + (0.025 * now) / light);
    yield;
  }
  part = 'reveal';
  f.sx = f.sy = 1;
  const at = middle(f);
  pbMegaBurst(b, f, at, look.rim);
  b.flash([255, 255, 255], 0.6, 8);
  pbMegaWords(b, f, at, `${title}!`, form.flames === 'blue' ? [60, 150, 255] : [200, 30, 60], `${name} Mega Evolved!`);
  tr.anim = 'idle';
  for (now = 0; now < reveal; now++) {
    b.dimT = 0.62 * Math.max(0, 1 - now / 22);
    f.megaGlow = Math.max(0, 1 - now / 12);
    if (now === 14 && b.pbMegaShot) b.pbMegaShot.leaving = true; // it pulls back to everybody before the battle goes on
    if (now === 6) {
      f.play(f.sp.anims.Attack ? 'Attack' : 'Idle');
      pbMegaFaceFoe(f);
    }
    yield;
  }
  pbMegaFinish(b, team, f, show, settle);
}
