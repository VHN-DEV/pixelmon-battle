// Engine patch 92-legends-aura: Xerneas, Yveltal and Zygarde, whose power is life, its end and the balance of the land. What is drawn for
// no one else, and their looks (looks.js has the others').

/* ----------------------------------------------------------------------------------------------------------------------------- Xerneas */

/** The lights of its antlers, on every sheet. */
const PB_XERNEAS_LIGHTS = ['255,174,0', '246,89,82', '48,181,222', '123,105,180'];
/** What the flowers are like that spring up round it, and the lights that rise. */
const PB_LIFE_COLOURS = [[255, 92, 92], [255, 164, 54], [255, 226, 90], [255, 255, 255], [96, 200, 255], [150, 128, 255], [255, 134, 214]]; // prettier-ignore
const PB_LIFE_GLITTER = PB_LIFE_COLOURS.map(pbAuraGlitter);

/**
 * Grass and flowers spring up round its feet and go again as it walks on: those behind it or, `isFront`, before it.
 * @param {{ cell?: number, highest?: number, wide?: number, ears?: boolean, shades?: object }} [how] cell: their pixels, px of the arena;
 *   highest: how far over the ground it can be, px; wide: how far they spread, of the usual; ears: grain in place of flowers; shades: those
 *   that differ from the usual
 */
function pbDrawAuraMeadow(ctx, f, { power: { k } }, isFront, { cell: CELL = 3, highest = 4, wide = 1, ears, shades: others } = {}) {
  if (f.z > highest) return;
  const [WIDE, DEEP] = [6, 3], // one plant to so many cells of the ground
    [midX, midY] = [f.x / CELL, f.y / CELL],
    r = (f.bodyH * wide * pbLmLerp(0.45, 1.35, k)) / CELL,
    px = pbWaterPixels();
  for (let j = Math.floor((midY - r * 0.46) / DEEP); j <= (midY + r * 0.46) / DEEP; j++)
    for (let i = Math.floor((midX - r) / WIDE); i <= (midX + r) / WIDE; i++) {
      const [u1, u2, u3, u4] = [1, 2, 3, 4].map((n) => pbLmNoise(i * 12.7 + j * 31.1 + n * 17)),
        [x, y] = [Math.round((i + u1) * WIDE), Math.round((j + u2) * DEEP)],
        grown = Math.min(1, 2.5 * (1 - Math.hypot((x - midX) / r, (y - midY) / (r * 0.46)))),
        isFlower = u3 < (ears ? 0.7 : 0.4) && grown > 0.5;
      if (grown < 0.1 || u3 > 0.9 || y > midY !== isFront || !pbFloorAt(f.b, x * CELL, y * CELL)) continue;
      const sways = Math.round(1.2 * Math.sin(f.b.frame * 0.04 + x * 0.2)),
        high = Math.round((isFlower ? (ears ? 6 : 4) + 3 * u4 : 2 + 2 * u4) * grown);
      // a tuft: a blade in the middle, one to either side bent outwards
      for (let up = 0; up < high; up++) px.add(up < 2 ? 'root' : 'leaf', x + (up > high / 2 ? sways : 0), y - up);
      for (const [side, long] of [
        [-1, 0.7],
        [1, 0.5],
      ])
        // prettier-ignore
        for (let up = 0; up < high * long; up++) px.add(up ? 'blade' : 'root', x + side * (1 + (up > 1)), y - up);
      if (!isFlower) continue;
      const petal = `petal${Math.floor(u4 * PB_LIFE_COLOURS.length)}`,
        [flowerX, flowerY] = [x + sways, y - high];
      if (ears) {
        for (const [dx, dy] of [[0, -3], [-1, -2], [1, -1], [-1, 0], [1, 1]]) px.add('husk', flowerX + dx, flowerY + dy); // prettier-ignore
        px.add('ear', flowerX, flowerY - 2, 1);
        for (const dy of [-1, 0, 1]) px.add('ear', flowerX, flowerY + dy);
        continue;
      }
      px.add('edge', flowerX - 2, flowerY, 5);
      for (const dy of [-1, 1]) px.add('edge', flowerX - 1, flowerY + dy, 3);
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) px.add(petal, flowerX + dx, flowerY + dy); // prettier-ignore
      px.add('heart', flowerX, flowerY);
    }
  const shades = {
    ...{ root: [[30, 92, 46], 0.95], leaf: [[58, 150, 60], 1], blade: [[120, 208, 84], 1], edge: [[40, 60, 60], 0.45] },
    ...Object.fromEntries(PB_LIFE_COLOURS.map((rgb, i) => [`petal${i}`, [rgb, 1]])),
    heart: [[255, 214, 70], 1],
    ...others,
  };
  ctx.save();
  ctx.scale(CELL, CELL);
  px.draw(ctx, shades, f.alpha ?? 1);
  ctx.restore();
}

/** The lights of its antlers shine one after the other, each in its own colour; in a move they flash as stars. */
function pbDrawAuraLights(ctx, f, now, { power: { k }, row, frame }, glow) {
  const px = pbWaterPixels(),
    shades = {};
  for (const [n, [x, y, rgb]] of frame.gems.entries()) {
    const at = pbAuraSpot(now, row, [x + 0.5, y + 0.5]),
      lit = 0.6 + 0.4 * Math.sin(f.b.frame * 0.07 - n * 1.3),
      long = Math.round(5 * lit * Math.max(0, 2 * k - 1));
    glow(ctx, at.x, at.y, f.scale * pbLmLerp(5, 10, k), rgb, k * lit * (f.alpha ?? 1));
    shades[`ray${n}`] = [rgb, 0.9];
    shades.heart = [[255, 255, 255], 1];
    for (let d = 0; d <= long; d++)
      for (const [dx, dy] of [[d, 0], [-d, 0], [0, d], [0, -d]]) px.add(d < long / 2 ? 'heart' : `ray${n}`, Math.round(x) + dx, Math.round(y) + dy); // prettier-ignore
  }
  pbOnSprite(ctx, now, row, () => px.draw(ctx, shades, f.alpha ?? 1));
}

/** Ribbons of the green light of life round it, in a move only. */
const PB_AURA_LIFE = {
  ...PB_AURA_WIND,
  ...{ many: [-5, 4], long: [1.8, 3], thick: [2, 5], fast: [0.03, 0.08], wide: [0.6, 0.75], rows: [-0.1, 0.42], climbs: 24 },
  shades: { edge: [[64, 214, 120], 0.55], core: [[226, 255, 214], 0.85] },
};

/** Round Xerneas, that is tall for its feet. */
const PB_LIFE_FIELD = { wide: 0.48 };

/** `gleam`: the light of its antlers. */
const pbXerneasLook = (antlers, gleam) => ({
  from: new Set(antlers),
  gems: { colours: new Set(PB_XERNEAS_LIGHTS), least: 2 },
  behind(ctx, f, now, shown, glow) {
    pbAuraLight(ctx, f, shown.power, glow, [120, 240, 150], 0.4);
    pbDrawAuraMeadow(ctx, f, shown, false, PB_LIFE_FIELD);
    pbDrawAuraWhirl(ctx, f, now, shown, PB_AURA_LIFE, false);
  },
  before(ctx, f, now, shown, glow) {
    pbDrawAuraGleam(ctx, f, now, shown, gleam);
    pbDrawAuraLights(ctx, f, now, shown, glow);
    pbDrawAuraMeadow(ctx, f, shown, true, PB_LIFE_FIELD);
    pbDrawAuraWhirl(ctx, f, now, shown, PB_AURA_LIFE, true);
  },
  // lights rise from the ground all round it
  sheds: (f, now, shown) =>
    pbAuraSheds(f, now, shown, 5, (at, u) => {
      const [u1, u2] = [3.7, 5.9].map((n) => pbLmNoise(f.b.tick * n));
      return {
        ...{ x: f.x + (u1 - 0.5) * f.bodyH * 0.8, y: f.y - f.z + (u2 - 0.5) * f.bodyH * 0.24 - f.bodyH * 0.05 },
        ...{ vx: (u - 0.5) * 0.2, vy: -0.35 - 0.3 * u, life: 60, size: 0.8 + 0.8 * u, shape: u > 0.6 ? 'star' : 'px' },
        ...{ stops: PB_LIFE_GLITTER[Math.floor(u1 * 97) % PB_LIFE_GLITTER.length], glow: 1.6 },
      };
    }),
});

/* ----------------------------------------------------------------------------------------------------------------------------- Yveltal */

/** The red of its wings and its tail, and their backs, normal and shiny. */
const PB_YVELTAL_RED = ['158,23,23', '247,65,37', '255,132,66', '109,0,0'],
  PB_YVELTAL_BACK = ['58,67,76', '195,203,211'];
const PB_AURA_DOOM = pbAuraShades([[[12, 3, 10], 0.4], [[30, 4, 14], 0.6], [[66, 6, 20], 0.7], [[122, 10, 26], 0.8], [[196, 24, 32], 0.85], [[255, 96, 66], 0.9]]); // prettier-ignore
/** Life, as it is taken: green, then pale, then its own red. */
const PB_AURA_LIFE_TAKEN = [
  [0, [150, 255, 170], 0],
  [0.15, [190, 255, 190], 1],
  [0.5, [255, 214, 214], 0.95],
  [1, [214, 20, 40], 0.3],
];

/** How far the cell (x, y) of the ground is from the crack nearest to it: 0 on it. The plates lie round points spread unevenly. */
function pbCrackAt(x, y) {
  const [WIDE, DEEP] = [11, 6],
    points = [];
  for (let j = Math.floor(y / DEEP) - 1; j <= Math.floor(y / DEEP) + 1; j++)
    for (let i = Math.floor(x / WIDE) - 1; i <= Math.floor(x / WIDE) + 1; i++) {
      const [u1, u2] = [1, 2].map((n) => pbLmNoise(i * 12.7 + j * 31.1 + n * 17)),
        [dx, dy] = [(i + u1) * WIDE - x, ((j + u2) * DEEP - y) * 2];
      points.push({ dx, dy, far: Math.hypot(dx, dy) });
    }
  // the crack runs half way between the two nearest
  const [own, other] = points.sort((p, q) => p.far - q.far);
  return (other.far ** 2 - own.far ** 2) / (2 * Math.hypot(other.dx - own.dx, other.dy - own.dy) || 1);
}

/** The ground under it turns to stone and cracks, and the cracks glow in a move. */
function pbDrawAuraStone(ctx, f, { power }) {
  const heat = pbAuraSurge(power.k),
    seams = (power.seams ||= new Map()); // (they stay where they are: worked out once for each cell)
  if (seams.size > 20000) seams.clear();
  pbDrawAuraGround(ctx, f, power, {
    reach: [0.25, 0.95],
    shadeAt(x, y, near) {
      const at = y * 4096 + x;
      if (!seams.has(at)) {
        const uneven = pbFloorAt(f.b, x * PB_AURA_CELL, y * PB_AURA_CELL)
          ? 0.35 * (pbFireNoise(x / 5 + 400, y / 3 + 400) - 0.5)
          : -Infinity; // (no stone on water)
        seams.set(at, [pbCrackAt(x, y), uneven, pbLmNoise(x * 12.7 + y * 31.1)]);
      }
      const [seam, uneven, grain] = seams.get(at),
        far = near + uneven;
      if (far < 0.08) return null;
      if (seam < 0.75) return far > 0.2 ? 'crack' : 'dark';
      return far < 0.25 ? 'dust' : seam < 1.6 ? 'dark' : grain > 0.93 ? 'pale' : 'stone';
    },
    shades: {
      ...{ dust: [[126, 120, 126], 0.45], stone: [[134, 128, 134], 0.8], pale: [[172, 166, 172], 0.85], dark: [[98, 92, 100], 0.8] },
      crack: [[pbLmLerp(38, 226, heat), pbLmLerp(28, 30, heat), pbLmLerp(36, 38, heat)], 0.95],
    },
  });
}

const PB_YVELTAL_POWER = {
  from: new Set([...PB_YVELTAL_RED, ...PB_YVELTAL_BACK]),
  gleams: new Set(PB_YVELTAL_RED),
  behind(ctx, f, now, shown, glow) {
    pbDrawAuraStone(ctx, f, shown);
    pbAuraLight(ctx, f, shown.power, glow, [214, 20, 36], 0.45);
    pbDrawAuraStream(ctx, f, now, shown, PB_AURA_DOOM, {
      up: -1,
      wind: 0.4,
      length: [26, 31],
      hot: [0.05, 0.9],
      pace: 0.45,
      sway: 5,
      rough: 1.4,
    });
  },
  before: (ctx, f, now, shown) => pbDrawAuraGleam(ctx, f, now, shown, [130, 16, 10]),
  // the life of all that is round it flows to it
  sheds: (f, now, shown) => pbAuraGathers(f, now, shown, 3, PB_AURA_LIFE_TAKEN),
};

/* ----------------------------------------------------------------------------------------------------------------------------- Zygarde */

/** Its cells on the sheets, normal and shiny. */
const PB_ZYGARDE_CELLS = [
  ...['147,188,62', '82,129,59', '180,222,90', '123,157,65', '171,208,40', '101,139,45'],
  ...['55,224,179', '43,178,142', '29,122,97', '52,216,172', '32,142,112'],
];
/** A cell of light: [rim, middle]. */
const PB_CELL_GREEN = [[138, 214, 62], [222, 255, 160]], // prettier-ignore
  PB_CELL_TEAL = [[52, 216, 172], [206, 255, 236]], // prettier-ignore
  PB_CELL_BLUE = [[70, 150, 255], [206, 234, 255]], // prettier-ignore
  PB_CELL_RED = [[244, 70, 60], [255, 214, 196]]; // prettier-ignore

/** A hexagon's half width `dy` rows off its middle: `r` there, half as much at its top and bottom row, `h` off. */
const pbHexHalf = (r, h, dy) => r * (1 - Math.abs(dy) / (2 * h));

/** The land lights up round it in cells of a honeycomb that keep to their places, a few at rest; in a move waves of light run out through all of them and shoot up out of it. */
function pbDrawAuraComb(ctx, f, { power: { k } }, cells, isFront) {
  const CELL = f.scale < 2 ? 1 : 3, // (the small 10% would have a few bars for cells)
    r = Math.max(7, (f.bodyH * 0.16) / CELL),
    h = r * 0.866 * 0.6,
    reach = (f.bodyH * pbLmLerp(0.6, 1.1, k)) / CELL,
    [midX, midY] = [f.x / CELL, f.y / CELL],
    grown = pbAuraSurge(k),
    px = pbWaterPixels(),
    shades = {};
  for (let i = Math.floor((midX - reach) / (1.5 * r)); i <= (midX + reach) / (1.5 * r); i++)
    for (let j = Math.floor((midY - reach * 0.5) / (2 * h)) - 1; j <= (midY + reach * 0.5) / (2 * h); j++) {
      const [x, y] = [Math.round(i * 1.5 * r), Math.round((j + (i & 1) / 2) * 2 * h)],
        far = Math.hypot((x - midX) / reach, (y - midY) / (reach * 0.5));
      if (far > 1 || y > midY !== isFront || !pbFloorAt(f.b, x * CELL, y * CELL)) continue;
      const own = pbLmNoise(i * 12.7 + j * 31.1),
        beat = f.b.frame / 70 + own * 9,
        // at rest one here and one there, coming and going; in a move all of them, brighter as a wave passes
        flickers = pbLmNoise(Math.floor(beat) * 3.1 + own * 50) > 0.7 ? Math.sin(Math.PI * (beat % 1)) : 0,
        wave = grown * Math.max(0.25, Math.sin(far * 7 - f.b.frame * 0.16)),
        lit = Math.max(flickers, wave) * Math.min(1, 3 * (1 - far));
      if (lit < 0.1) continue;
      const tone = Math.floor(own * 97) % cells.length,
        level = Math.ceil(lit * 4),
        [rim, middle] = [`rim${tone}-${level}`, `middle${tone}-${level}`],
        ray = `ray${tone}-${level}`,
        [w, tall] = [r - 1, Math.round(h - 1)];
      shades[ray] = [cells[tone][0], 0.05 * level];
      shades[middle] = [cells[tone][0], 0.08 * level];
      shades[rim] = [cells[tone][level > 3 ? 1 : 0], 0.24 * level];
      for (let dy = -tall; dy <= tall; dy++) {
        const half = Math.round(pbHexHalf(w, tall + 0.5, dy));
        if (Math.abs(dy) === tall) px.add(rim, x - half, y + dy, 2 * half + 1);
        else {
          for (const side of [-half, half]) px.add(rim, x + side, y + dy);
          px.add(middle, x - half + 1, y + dy, 2 * half - 1);
        }
      }
      if (level > 2 && grown > 0) {
        const high = ((f.bodyH * 0.3) / CELL) * wave * (0.4 + own);
        for (let up = 1; up < high; up++) px.add(ray, x - Math.round(w * 0.7), y - up, Math.round(w * 1.4) + 1);
      }
    }
  ctx.save();
  ctx.scale(CELL, CELL);
  px.draw(ctx, shades, (f.alpha ?? 1) * Math.min(1, 2 * k) * Math.max(0, 1 - f.z / f.bodyH));
  ctx.restore();
}

/** Hexagons, a small one and a large one: half as wide as each row is. */
const PB_CELL_SHAPES = [
  [2, 2, 3, 2, 2],
  [2, 3, 3, 4, 3, 3, 2],
];

/**
 * Its cells rise round it, hexagons with a core; in a move they gather to it. Those behind it or, `isFront`, before it.
 * @param {{ many?: number[], hasCore?: boolean }} [how] many: so many at no power and at full
 */
function pbDrawAuraCells(ctx, f, { power }, cells, isFront, { many = [0, 10], hasCore = true } = {}) {
  const { k } = power,
    turned = pbAuraTurned(power, [0.008, 0.05], isFront),
    px = pbWaterPixels(),
    shades = {};
  pbAtAuraMiddle(ctx, f, (tall) => {
    for (let n = 0; n < pbLmLerp(...many, k); n++) {
      const life = f.b.frame / 110 + n * 0.618,
        [u1, u2] = [1, 2].map((i) => pbLmNoise(Math.floor(life) * 7.7 + n * 71 + i * 13)),
        u = life % 1,
        turn = n * 2.4 + turned,
        depth = Math.sin(turn);
      if (depth > 0 !== isFront) continue;
      const wide = tall * (0.55 + 0.3 * u1) * (k > 0.8 ? 1 - 0.5 * u : 1),
        [x, y] = [Math.round(Math.cos(turn) * wide), Math.round(tall * (0.5 - (0.4 + 0.6 * u2) * u) + depth * wide * 0.25)],
        tone = Math.floor(u1 * 97) % cells.length,
        level = Math.ceil(3 * Math.sin(Math.PI * u)),
        [rim, middle] = [`rim${tone}-${level}`, `middle${tone}-${level}`],
        half = PB_CELL_SHAPES[u2 > 0.5 ? 1 : 0],
        top = y - (half.length >> 1),
        core = u2 > 0.5 ? 1 : 0;
      shades[rim] = [cells[tone][0], level / 3];
      shades[middle] = [cells[tone][1], (0.4 * level) / 3];
      for (const [i, w] of half.entries()) {
        const inside = Math.min(w - 1, half[i - 1] ?? -1, half[i + 1] ?? -1);
        px.add(rim, x - w, top + i, w - inside);
        px.add(rim, x + inside + 1, top + i, w - inside);
        px.add(middle, x - inside, top + i, 2 * inside + 1);
      }
      for (let dy = -core; hasCore && dy <= core; dy++) px.add(rim, x - core, y + dy, 2 * core + 1);
    }
    px.draw(ctx, shades, (f.alpha ?? 1) * Math.min(1, 2 * k));
  });
}

/** `more`: the colours its cells have besides its own green. */
const pbZygardeLook = (...more) => {
  const [cells, shinyCells] = [PB_CELL_GREEN, PB_CELL_TEAL].map((own) => [own, own, ...more]),
    cellsOf = (f) => (f.rkShiny ? shinyCells : cells);
  return {
    from: new Set(PB_ZYGARDE_CELLS),
    behind(ctx, f, now, shown, glow) {
      pbDrawAuraComb(ctx, f, shown, cellsOf(f), false);
      pbAuraLight(ctx, f, shown.power, glow, cellsOf(f)[0][0], 0.35);
      pbDrawAuraCells(ctx, f, shown, cellsOf(f), false);
    },
    before(ctx, f, now, shown) {
      pbDrawAuraGleam(ctx, f, now, shown, [40, 84, 30]);
      pbDrawAuraComb(ctx, f, shown, cellsOf(f), true);
      pbDrawAuraCells(ctx, f, shown, cellsOf(f), true);
    },
    sheds() {},
  };
};
const PB_ZYGARDE_POWER = pbZygardeLook(),
  // Complete, and what comes after it: one side of it has Xerneas's blue, the other Yveltal's red
  PB_WHOLE_ZYGARDE_POWER = pbZygardeLook(PB_CELL_BLUE, PB_CELL_RED);

Object.assign(PB_AURA_LOOKS, {
  '0716': pbXerneasLook(['246,230,148', '189,174,90', '138,112,41'], [120, 92, 30]),
  '0716-0001': pbXerneasLook(['148,226,246', '117,171,186', '32,98,190', '23,66,153'], [40, 90, 120]),
  '0717': PB_YVELTAL_POWER,
  '0718': PB_ZYGARDE_POWER,
  '0718-0001': PB_ZYGARDE_POWER,
  '0718-0002': PB_WHOLE_ZYGARDE_POWER,
  '0718-0005': PB_WHOLE_ZYGARDE_POWER,
  '0718-0006': PB_WHOLE_ZYGARDE_POWER,
  '0718-0007': PB_WHOLE_ZYGARDE_POWER,
});
