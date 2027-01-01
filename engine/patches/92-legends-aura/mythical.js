// Engine patch 92-legends-aura: the Mythical ones of the films, and Mewtwo: Mew, Celebi, Jirachi, Deoxys, Diancie, Hoopa, Volcanion and
// Magearna. What is drawn for no one else, and their looks (looks.js has the others').

/* ----------------------------------------------------------------------------------------------------------------------- Mew and Mewtwo */

/** The power of the mind burns round all of its body, as the two fight in the first film: pink round Mew, blue round Mewtwo. */
const pbMindFire = (deep, mid, pale) => ({
  shades: pbAuraShades([[deep, 0.22], [deep, 0.4], [mid, 0.5], [mid, 0.6], [pale, 0.7], [[255, 255, 255], 0.8]]), // prettier-ignore
  embers: [[0, [255, 255, 255], 1], [0.35, pale, 1], [0.75, mid, 0.8], [1, deep, 0]], // prettier-ignore
  light: mid,
});
const PB_MIND_PINK = pbMindFire([255, 64, 168], [255, 128, 208], [255, 206, 238]),
  PB_MIND_SKY = pbMindFire([40, 150, 255], [96, 200, 255], [206, 240, 255]), // shiny Mew's, that is blue
  PB_MIND_BLUE = pbMindFire([24, 84, 255], [48, 156, 255], [170, 232, 255]);

const pbDrawMindFire = (ctx, f, now, shown, { shades, light }, glow) => {
  pbAuraLight(ctx, f, shown.power, glow, light, 0.45);
  pbDrawAuraStream(ctx, f, now, shown, shades, { up: -1, length: [8, 20], hot: [0.4, 0.92], pace: 0.8, sway: 1.6, seen: [-0.4, 1] });
};

/** The bubbles Mew plays in. */
const PB_MEW_BUBBLES = {
  pictures: [
    [' rrr ', 'rw  r', 'r   r', 'r  wr', ' rrr '],
    [' rr ', 'rw r', 'r  r', ' rr '],
    ['  rrr  ', ' rw  r ', 'rw    r', 'r     r', 'r    wr', ' r   r ', '  rrr  '],
  ],
  shades: { r: [[255, 132, 204], 0.8], w: [[255, 255, 255], 0.95] },
  ...{ many: [0, 5], wide: [0.7, 1], high: [-0.5, 0.35], fast: [0.008, 0.03] },
};
const PB_SKY_BUBBLES = { ...PB_MEW_BUBBLES, shades: { r: [[84, 176, 255], 0.8], w: [[255, 255, 255], 0.95] } };
const PB_MEW_POWER = {
  behind(ctx, f, now, shown, glow) {
    pbDrawMindFire(ctx, f, now, shown, f.rkShiny ? PB_MIND_SKY : PB_MIND_PINK, glow);
    pbDrawAuraPieces(ctx, f, shown, f.rkShiny ? PB_SKY_BUBBLES : PB_MEW_BUBBLES, false);
  },
  before: (ctx, f, now, shown) => pbDrawAuraPieces(ctx, f, shown, f.rkShiny ? PB_SKY_BUBBLES : PB_MEW_BUBBLES, true),
  sheds: (f, now, shown) =>
    pbAuraSheds(f, now, shown, 9, (at, u) => pbEmber((f.rkShiny ? PB_MIND_SKY : PB_MIND_PINK).embers, shown.power, at, u), 'outline'),
};

/** In a move it lifts what lies about, edged with its light, and lightning leaps over it. */
const pbMewtwoLook = (fire, more) => {
  const rubble = {
      ...PB_AURA_RUBBLE,
      shades: { ...PB_AURA_RUBBLE.shades, e: [fire.light, 0.7] },
      ...{ many: [-6, 6], wide: [0.75, 1.15], high: [-0.55, 0.5] },
    },
    zap = { ...pbAuraVolts(fire.light, [236, 246, 255]).zap, many: 3, often: [-0.8, 0.5], spans: [8, 18] };
  return {
    ...more,
    behind(ctx, f, now, shown, glow) {
      pbDrawMindFire(ctx, f, now, shown, fire, glow);
      pbDrawAuraPieces(ctx, f, shown, rubble, false);
    },
    before(ctx, f, now, shown, glow) {
      if (more) pbDrawAuraGleam(ctx, f, now, shown, [120, 70, 20]);
      pbDrawAuraBolts(ctx, f, now, { ...shown, frame: { ...shown.frame, spots: shown.frame.outline } }, glow, zap);
      pbDrawAuraPieces(ctx, f, shown, rubble, true);
    },
    sheds: (f, now, shown) => pbAuraSheds(f, now, shown, 10, (at, u) => pbEmber(fire.embers, shown.power, at, u), 'outline'),
  };
};
const PB_MEWTWO_POWER = pbMewtwoLook(PB_MIND_BLUE);
/** The crystals on Shadow Mewtwo gleam, and a violet darkness burns round it. */
const PB_SHADOW_MEWTWO_POWER = pbMewtwoLook(
  { shades: PB_AURA_SHADOW, embers: PB_AURA_GLOOM, light: [146, 74, 240] },
  { gleams: new Set(['255,216,96', '203,115,52', '253,162,66', '151,68,0']) },
);

/* ------------------------------------------------------------------------------------------------------------------------------- Celebi */

/** The voice of the forest: sunlight falls on it as through leaves, flowers open under it, and lights of the forest circle it. */
const pbForestLook = (rgb, pale) => {
  const lights = {
      pictures: [[' h ', 'hwh', ' h '], [' hh ', 'hwwh', 'hwwh', ' hh ']], // prettier-ignore
      shades: { h: [rgb, 0.75], w: [[255, 255, 255], 1] },
      ...{ many: [1, 9], wide: [0.6, 1.05], high: [-0.5, 0.3], fast: [0.012, 0.07] },
    },
    winds = { ...PB_AURA_LIFE, shades: { edge: [rgb, 0.55], core: [pale, 0.85] } },
    motes = pbAuraGlitter(rgb);
  return {
    behind(ctx, f, now, shown, glow) {
      pbAuraLight(ctx, f, shown.power, glow, rgb, 0.45);
      pbDrawAuraSun(ctx, f, shown.power, pale);
      pbDrawAuraMeadow(ctx, f, shown, false, PB_CALYREX_FIELD);
      pbDrawAuraWhirl(ctx, f, now, shown, winds, false);
      pbDrawAuraPieces(ctx, f, shown, lights, false);
    },
    before(ctx, f, now, shown) {
      pbDrawAuraMeadow(ctx, f, shown, true, PB_CALYREX_FIELD);
      pbDrawAuraWhirl(ctx, f, now, shown, winds, true);
      pbDrawAuraPieces(ctx, f, shown, lights, true);
    },
    sheds: (f, now, shown) =>
      pbAuraSheds(f, now, shown, 10, (at, u) => ({ ...pbCrystal(shown.power, at, u), vy: -0.2 - 0.25 * u, stops: motes }), 'outline'),
  };
};
const PB_CELEBI_GREEN = pbForestLook([110, 235, 120], [214, 255, 170]),
  PB_CELEBI_PINK = pbForestLook([255, 130, 200], [255, 220, 240]);

/* ------------------------------------------------------------------------------------------------------------------------------ Jirachi */

/** The wishing stars that circle it, and those that fall from the sky as it uses its power, off the comet it wakes under. */
const PB_WISHING_STARS = {
  pictures: [
    ['   g   ', '   g   ', 'gggwggg', ' ggwgg ', '  ggg  ', ' gg gg ', ' g   g '],
    ['  g  ', 'ggwgg', ' ggg ', ' g g '],
  ],
  shades: { g: [[255, 222, 84], 1], w: [[255, 255, 236], 1] },
  ...{ many: [0, 7], wide: [0.65, 1], high: [-0.5, 0.3], fast: [0.012, 0.06] },
};
const PB_COMET = [
  [0, [255, 255, 255], 1],
  [0.6, [190, 240, 255], 0.95],
  [1, [96, 196, 255], 0],
];
const PB_JIRACHI_POWER = {
  /** The wishes on its tags: normal, shiny, and the two Altcolors'. */
  from: new Set(['95,199,55', '143,255,103', '190,4,28', '220,96,71', '82,173,206', '99,214,222']),
  behind(ctx, f, now, shown, glow) {
    const surge = pbAuraSurge(shown.power.k);
    pbAuraLight(ctx, f, shown.power, glow, [255, 236, 150], 0.5);
    if (surge) pbDrawAuraRays(ctx, f, { power: { k: surge } }, [255, 244, 190]);
    pbDrawAuraPieces(ctx, f, shown, PB_WISHING_STARS, false);
  },
  before(ctx, f, now, shown) {
    pbDrawAuraGleam(ctx, f, now, shown, [90, 100, 90]);
    pbDrawAuraPieces(ctx, f, shown, PB_WISHING_STARS, true);
  },
  sheds(f, now, shown) {
    pbAuraSheds(f, now, shown, 7, (at, u) => ({ ...pbCrystal(shown.power, at, u), stops: PB_AURA_GOLD }), 'outline');
    if (pbAuraSurge(shown.power.k))
      pbAuraSheds(f, now, shown, 10, (at, u) => ({
        ...{ x: f.x + (pbLmNoise(f.b.tick * 3.7) + 0.2) * f.bodyH * 2, y: f.y - f.z - f.bodyH * (1.6 + u) },
        ...{ vx: -1.3, vy: 1.7, life: 26, size: 1.8, size1: 0.8, shape: 'streak', stretch: 3, stops: PB_COMET, glow: 2 },
      }));
  },
};

/* ------------------------------------------------------------------------------------------------------------------------------- Deoxys */

/** The curtain of an aurora hangs in folds in the air behind it, by which it speaks to its kind, faint at rest: green at the hem, then violet and red. */
function pbDrawAuraCurtain(ctx, f, { power: { k } }) {
  const LEVELS = 5,
    px = pbWaterPixels(),
    t = f.b.frame,
    shades = {};
  pbAtAuraMiddle(ctx, f, (tall) => {
    const w = tall * pbLmLerp(1.1, 1.4, k),
      steps = Math.ceil(w * 3);
    let last;
    for (let n = 0; n <= steps; n++) {
      const u = (n / steps) * 2 - 1,
        fold = u * 9.5 + 0.8 * Math.sin(u * 2.3 - t * 0.008) + t * 0.014,
        x = Math.round(w * (u + 0.15 * Math.sin(fold))), // (so far to and fro that it hangs over itself)
        // bright where it turns its edge to us, in fine rays, and dying away at both ends
        ray = Math.min(1, 2.2 * (1 - Math.abs(u))) * (0.75 - 0.35 * Math.cos(fold) + 0.4 * (pbFireNoise(n / 5, 20 + t * 0.03) - 0.5)),
        hem = Math.round(tall * (0.02 + 0.14 * Math.cos(fold) + 0.06 * Math.sin(u * 3 + t * 0.01))),
        high = tall * (1.25 + 0.5 * (pbFireNoise(n / 9, 50 + t * 0.02) - 0.5));
      if (x === last) continue;
      last = x;
      for (let up = 0; up < high; up++) {
        const part = up < 2 ? 'hem' : up < 0.42 * high ? 'silk' : 'tip',
          level = Math.round(LEVELS * Math.min(1, ray) * (1 - (up / high) ** 1.5));
        if (level > 0) px.add(part + level, x, hem - up);
      }
    }
    for (const [part, rgb, alpha] of [
      ['hem', [120, 255, 196], 0.85],
      ['silk', [140, 96, 255], 0.65],
      ['tip', [236, 64, 150], 0.55],
    ])
      // prettier-ignore
      for (let level = 1; level <= LEVELS; level++) shades[part + level] = [rgb, (alpha * level) / LEVELS];
    px.draw(ctx, shades, (f.alpha ?? 1) * pbLmLerp(0.1, 1, k));
  });
}
/** The crystal in the chest of Deoxys, its heart and mind: of the patches in its colours, some on its face and arms, the one in the middle. */
function pbDeoxysHeart(shown) {
  const { frame } = shown,
    middle = frame.w / 2 - PB_AURA.pad,
    rank = ([x, y]) => y - 1.5 * Math.abs(x - middle);
  return pbAuraGemsIn(
    { ...shown, frame: { ...frame, gems: [...frame.gems].sort((a, b) => rank(b) - rank(a)).slice(0, 1) } },
    [206, 84, 255],
  );
}
const PB_DEOXYS_POWER = {
  gems: { colours: new Set(['55,63,143', '75,67,140', '149,93,196', '95,79,183', '127,103,255', '130,70,176']), least: 2 },
  behind(ctx, f, now, shown, glow) {
    pbDrawAuraCurtain(ctx, f, shown);
    pbAuraLight(ctx, f, shown.power, glow, [170, 110, 255], 0.35);
  },
  before: (ctx, f, now, shown, glow) => pbDrawAuraLights(ctx, f, now, pbDeoxysHeart(shown), glow),
  sheds: (f, now, shown) =>
    pbAuraSheds(
      f,
      now,
      shown,
      7,
      (at, u) => ({ ...pbCrystal(shown.power, at, u), vy: -0.15 - 0.2 * u, stops: PB_AURA_GLITTER }),
      'outline',
    ),
};

/* ------------------------------------------------------------------------------------------------------------------------------ Diancie */

/** The pink diamonds it presses out of the air. */
const PB_PINK_DIAMONDS = {
  pictures: [
    ['  l  ', ' lwl ', 'lwmmd', 'lmmmd', ' mmd ', '  d  '],
    [' l ', 'lwd', 'lmd', ' d '],
    ['   l   ', '  lwm  ', ' lwwmd ', 'llwmmdd', ' lmmmd ', '  mmd  ', '   d   '],
  ],
  shades: { d: [[214, 56, 140], 1], m: [[255, 124, 196], 1], l: [[255, 190, 228], 1], w: [[255, 255, 255], 1] },
  ...{ many: [-2, 7], wide: [0.65, 1.05], high: [-0.5, 0.35], fast: [0.01, 0.06] },
};
const PB_MEGA_DIAMONDS = { ...PB_PINK_DIAMONDS, many: [0, 12] };
const PB_PINK_GLITTER = pbAuraGlitter([255, 130, 206]);
/** `every`: so many ticks between two sparks of diamond dust, at rest. */
const pbDiamondLook = (diamonds, every, bright) => ({
  behind(ctx, f, now, shown, glow) {
    const surge = pbAuraSurge(shown.power.k);
    pbAuraLight(ctx, f, shown.power, glow, [255, 120, 200], bright);
    if (surge) pbDrawAuraRays(ctx, f, { power: { k: surge * bright * 1.6 } }, [255, 176, 226]);
    pbDrawAuraPieces(ctx, f, shown, diamonds, false);
  },
  before: (ctx, f, now, shown) => pbDrawAuraPieces(ctx, f, shown, diamonds, true),
  sheds(f, now, shown) {
    pbAuraSheds(
      f,
      now,
      shown,
      every,
      (at, u) => ({ ...pbCrystal(shown.power, at, u), vy: -0.1 - 0.3 * u, stops: PB_PINK_GLITTER }),
      'outline',
    );
    // the dust it makes them of comes from all round it
    if (pbAuraSurge(shown.power.k)) pbAuraGathers(f, now, shown, every, PB_PINK_GLITTER);
  },
});

/* -------------------------------------------------------------------------------------------------------------------------------- Hoopa */

/** Its golden rings circle it, those behind it or, `isFront`, before it; in a move they open, and in each is the way to somewhere else. `size`: half as wide, times its height. */
function pbDrawAuraHoops(ctx, f, { power }, { many, size, wide }, isFront) {
  if (f.pbHoopsAway) return; // (they are out round its target: patch 07, hoopa-rings.js)
  const { k } = power,
    turned = pbAuraTurned(power, [0.01, 0.045], isFront),
    open = pbAuraSurge(k);
  pbAtAuraMiddle(ctx, f, (tall) => {
    const r = tall * size * pbLmLerp(0.8, 1.1, open);
    for (let n = 0; n < pbLmLerp(...many, k); n++) {
      const turn = n * 2.4 + turned,
        depth = Math.sin(turn),
        slim = 0.4 + 0.6 * Math.abs(depth), // (it shows its edge at either side)
        px = pbWaterPixels();
      if (depth > 0 !== isFront) continue;
      ctx.save();
      ctx.translate(
        Math.round(Math.cos(turn) * tall * wide),
        Math.round(depth * tall * 0.26 + tall * pbLmLerp(-0.45, 0.2, (n * 0.618) % 1) + 1.5 * Math.sin(f.b.frame * 0.05 + n * 1.9)),
      );
      pbAddAuraCells(px, 1, r + 1, r + 1, (x, y) => {
        const far = Math.hypot(x / slim, y);
        if (far > r + 0.4) return null;
        if (far > r - 1.4) return y - x * 0.4 < -0.35 * r ? 'light' : y - x * 0.4 > 0.5 * r ? 'dark' : 'gold';
        if (far >= r * open) return null;
        if (pbLmNoise(x * 12.7 + y * 31.1) > 0.93) return 'star';
        return Math.sin(Math.atan2(y, x / slim) * 2 + (far / r) * 5 - f.b.frame * 0.13) > 0.3 ? 'arm' : 'void';
      });
      const shades = {
        ...{ void: [[44, 10, 84], 0.9], arm: [[150, 52, 206], 0.9], star: [[255, 214, 255], 1] },
        ...{ dark: [[178, 120, 12], 1], gold: [[249, 197, 26], 1], light: [[255, 244, 150], 1] },
      };
      px.draw(ctx, shades, (f.alpha ?? 1) * Math.min(1, 1.6 * k));
      ctx.restore();
    }
  });
}
const PB_HOOPA_HOOPS = { many: [1, 5], size: 0.36, wide: 1 };
const PB_HOOPA_POWER = {
  behind(ctx, f, now, shown, glow) {
    pbAuraLight(ctx, f, shown.power, glow, [220, 110, 230], 0.35);
    pbDrawAuraHoops(ctx, f, shown, PB_HOOPA_HOOPS, false);
  },
  before: (ctx, f, now, shown) => pbDrawAuraHoops(ctx, f, shown, PB_HOOPA_HOOPS, true),
  sheds: (f, now, shown) =>
    pbAuraSheds(f, now, shown, 9, (at, u) => ({ ...pbCrystal(shown.power, at, u), stops: PB_AURA_GOLD }), 'outline'),
};
/** Unbound: the dark violet power that was shut away in the bottle burns off all of it. */
const PB_UNBOUND_HOOPS = { many: [0, 5], size: 0.24, wide: 1.05 };
const PB_UNBOUND_FIRE = pbAuraShades([[[20, 4, 52], 0.35], [[44, 8, 104], 0.55], [[84, 20, 190], 0.65], [[132, 48, 240], 0.7], [[190, 112, 255], 0.75], [[240, 206, 255], 0.85]]); // prettier-ignore
const PB_UNBOUND_HOOPA_POWER = {
  behind(ctx, f, now, shown, glow) {
    pbAuraLight(ctx, f, shown.power, glow, [120, 40, 230], 0.5);
    pbDrawAuraStream(ctx, f, now, shown, PB_UNBOUND_FIRE, {
      up: -1,
      length: [12, 28],
      hot: [0.35, 0.85],
      pace: 0.6,
      sway: 2.5,
      seen: [-0.1, 1],
    });
    pbDrawAuraHoops(ctx, f, shown, PB_UNBOUND_HOOPS, false);
  },
  before: (ctx, f, now, shown) => pbDrawAuraHoops(ctx, f, shown, PB_UNBOUND_HOOPS, true),
  sheds: (f, now, shown) => pbAuraSheds(f, now, shown, 6, (at, u) => pbEmber(PB_AURA_GLOOM, shown.power, at, u), 'outline'),
};

/* ---------------------------------------------------------------------------------------------------------------------------- Volcanion */

/** Steam blows off the arms on its back, a hot cloud of it in a move; the water boils blue in them. */
const PB_STEAM = pbAuraShades([[[206, 218, 228], 0.16], [[216, 228, 236], 0.24], [[228, 238, 244], 0.32], [[238, 246, 250], 0.42], [[248, 252, 255], 0.55], [[255, 255, 255], 0.7]]); // prettier-ignore
const PB_STEAM_GUSTS = {
  ...PB_AURA_WIND,
  ...{ many: [-5, 5], long: [1.8, 3], thick: [4, 9], wide: [0.55, 0.75], rows: [-0.2, 0.45], climbs: 14, ripple: 0.8 },
  shades: { edge: [[214, 228, 238], 0.35], core: [[255, 255, 255], 0.6] },
};
const PB_VOLCANION_WATER = new Set(['82,178,255', '115,206,255']);
const PB_VOLCANION_POWER = {
  from: PB_VOLCANION_WATER,
  reach: 6,
  behind(ctx, f, now, shown, glow) {
    pbAuraLight(ctx, f, shown.power, glow, [190, 226, 255], 0.35);
    pbDrawAuraStream(ctx, f, now, shown, PB_STEAM, {
      up: -1,
      wind: 0.4,
      length: [24, 38],
      hot: [0.55, 1.05],
      pace: 0.6,
      sway: 4,
      rough: 1.3,
    });
    pbDrawAuraWhirl(ctx, f, now, shown, PB_STEAM_GUSTS, false);
  },
  before(ctx, f, now, shown) {
    pbDrawAuraGleam(ctx, f, now, shown, [70, 80, 60]);
    pbDrawAuraWhirl(ctx, f, now, shown, PB_STEAM_GUSTS, true);
  },
  sheds: (f, now, shown) => pbAuraSheds(f, now, shown, 8, (at, u) => ({ ...pbEmber(PB_AURA_SPRAY, shown.power, at, u), glow: 0 })),
};

/* ----------------------------------------------------------------------------------------------------------------------------- Magearna */

/** Flowers and petals, that it carries for others. */
const PB_MAGEARNA_FLOWERS = {
  pictures: [
    [' pp ', 'ppp ', 'ppd ', ' d  '],
    [' p p ', 'ppwpp', ' wyw ', 'ppwpp', ' p p '],
    ['  pp', ' ppp', 'dpp ', ' d  '],
  ],
  shades: { p: [[255, 150, 204], 1], d: [[222, 84, 156], 1], w: [[255, 220, 238], 1], y: [[255, 214, 84], 1] },
  ...{ many: [-1, 8], wide: [0.65, 1.05], high: [-0.5, 0.4], fast: [0.01, 0.06] },
};
/** The Soul-Heart in its chest shines pink, and blazes in a move as it fires off its Fleur Cannon. */
const PB_MAGEARNA_POWER = {
  gems: { colours: new Set(['106,183,201', '157,208,224', '20,146,203', '83,96,152']), least: 3 },
  behind(ctx, f, now, shown, glow) {
    const surge = pbAuraSurge(shown.power.k);
    pbAuraLight(ctx, f, shown.power, glow, [255, 120, 210], 0.4);
    if (surge) pbDrawAuraRays(ctx, f, { power: { k: 0.8 * surge } }, [255, 150, 220]);
    pbDrawAuraPieces(ctx, f, shown, PB_MAGEARNA_FLOWERS, false);
  },
  before(ctx, f, now, shown, glow) {
    const isTurnedAway = shown.row > 2 && shown.row < 6,
      // (the sheet has the blue of its collar, the heart is in the chest under it)
      gems = isTurnedAway ? [] : shown.frame.gems.map(([x, y]) => [x, y + 4, [255, 84, 196]]);
    pbDrawAuraLights(ctx, f, now, { ...shown, frame: { ...shown.frame, gems } }, glow);
    pbDrawAuraPieces(ctx, f, shown, PB_MAGEARNA_FLOWERS, true);
  },
  sheds: (f, now, shown) =>
    pbAuraSheds(
      f,
      now,
      shown,
      9,
      (at, u) => ({ ...pbCrystal(shown.power, at, u), vy: -0.15 - 0.2 * u, stops: PB_PINK_GLITTER }),
      'outline',
    ),
};

Object.assign(PB_AURA_LOOKS, {
  '0150': PB_MEWTWO_POWER,
  '0150-0001': PB_MEWTWO_POWER,
  '0150-0002': PB_MEWTWO_POWER,
  '0150-0003': PB_SHADOW_MEWTWO_POWER,
  '0150-0004': PB_SHADOW_MEWTWO_POWER,
  '0150-0006': PB_MEWTWO_POWER,
  '0150-0007': PB_MEWTWO_POWER,
  '0150-0008': PB_SHADOW_MEWTWO_POWER,
  '0151': PB_MEW_POWER,
  '0151-0001': PB_MEW_POWER,
  '0251': pbByShine(PB_CELEBI_GREEN, PB_CELEBI_PINK),
  '0385': PB_JIRACHI_POWER,
  '0385-0001': PB_JIRACHI_POWER,
  '0385-0003': PB_JIRACHI_POWER,
  '0386': PB_DEOXYS_POWER,
  '0386-0001': PB_DEOXYS_POWER,
  '0386-0002': PB_DEOXYS_POWER,
  '0386-0003': PB_DEOXYS_POWER,
  '0386-0004': PB_DEOXYS_POWER,
  '0386-0005': PB_DEOXYS_POWER,
  '0386-0006': PB_DEOXYS_POWER,
  '0386-0007': PB_DEOXYS_POWER,
  '0719': pbDiamondLook(PB_PINK_DIAMONDS, 8, 0.4),
  '0719-0001': pbDiamondLook(PB_MEGA_DIAMONDS, 4, 0.6),
  '0720': PB_HOOPA_POWER,
  '0720-0001': PB_UNBOUND_HOOPA_POWER,
  '0721': PB_VOLCANION_POWER,
  '0801': PB_MAGEARNA_POWER,
  '0801-0001': PB_MAGEARNA_POWER,
  '0801-0002': PB_MAGEARNA_POWER,
  '0801-0003': PB_MAGEARNA_POWER,
  '0801s': PB_MAGEARNA_POWER,
  '0801ms': PB_MAGEARNA_POWER,
});
