// Engine patch 92-legends-aura: the Forces of Nature: Tornadus the wind, Thundurus the thunderstorm, Landorus the fertile land, and Enamorus,
// who brings the spring. What is drawn for no one else, and their looks (looks.js has the others').

/* ---------------------------------------------------------------------------------------------------------------------------- Tornadus */

/** A whirlwind stands under it, from the ground to its cloud, and round it in a move: the half behind it or, `isFront`, before it. */
function pbDrawAuraWhirlwind(ctx, f, { power: { k } }, shades, isFront) {
  const surge = pbAuraSurge(k),
    high = (f.z + f.bodyH * pbLmLerp(0.3, 0.9, surge)) / f.scale;
  if (!pbFloorAt(f.b, f.x, f.y)) return;
  ctx.save();
  ctx.translate(Math.round(f.x), Math.round(f.y));
  ctx.scale(f.scale, f.scale);
  pbLsDrawStorm(
    ctx,
    { rise: 1, gusts: 28, alpha: (f.alpha ?? 1) * pbLmLerp(0.1, isFront ? 0.6 : 0.9, k) },
    high,
    (f.bodyH / f.scale) * pbLmLerp(0.4, 0.8, surge),
    f.b.frame,
    isFront,
    shades,
  );
  ctx.restore();
}

/** `tail`: the colour of its tail, whose strokes whip the winds up. */
const pbGaleLook = (air, tail) => {
  const gusts = { ...PB_AURA_WIND, many: [2, 7], shades: { edge: [air, 0.5], core: [[244, 255, 252], 0.8] } },
    storm = { air: [air, 0.16], haze: [[236, 250, 246], 0.07], 0: [[255, 255, 255], 0.9], 1: [[222, 244, 238], 0.7], 2: [tail, 0.5] },
    motes = pbAuraGlitter(air);
  return {
    behind(ctx, f, now, shown, glow) {
      pbDrawAuraWhirlwind(ctx, f, shown, storm, false);
      pbAuraLight(ctx, f, shown.power, glow, air, 0.3);
      pbDrawAuraWhirl(ctx, f, now, shown, gusts, false);
    },
    before(ctx, f, now, shown) {
      pbDrawAuraWhirl(ctx, f, now, shown, gusts, true);
      pbDrawAuraWhirlwind(ctx, f, shown, storm, true);
    },
    sheds: (f, now, shown) => pbAuraSheds(f, now, shown, 12, (at, u) => ({ ...pbCrystal(shown.power, at, u), stops: motes }), 'outline'),
  };
};

/* --------------------------------------------------------------------------------------------------------------------------- Thundurus */

/** The balls of its tail, which its bolts come from: normal, shiny, and its Therian Forme's. */
const PB_THUNDURUS_BALLS = ['56,56,56', '33,33,33', '99,35,139', '145,47,162', '96,19,125', '74,74,74', '90,65,172'];
/** A thundercloud over its head in a move: puffs, paler on top, that light up from inside. `over`: so far above its middle, of its height. */
function pbDrawAuraThundercloud(ctx, f, { power: { k } }, light, over) {
  const seen = pbAuraSurge(k),
    px = pbWaterPixels(),
    beat = Math.floor(f.b.frame / 5),
    disc = (shade, x, y, r) => {
      for (let dy = Math.ceil(-r * 0.85); dy <= r * 0.85; dy++) {
        const half = Math.round(Math.sqrt(r * r - (dy / 0.85) ** 2));
        px.add(shade, Math.round(x) - half, Math.round(y) + dy, 2 * half + 1);
      }
    };
  if (!seen) return;
  pbAtAuraMiddle(ctx, f, (tall) => {
    for (let n = 0; n < PB_THUNDER_PUFFS; n++) {
      const [u1, u2] = [1, 2].map((i) => pbLmNoise(n * 9.1 + i * 23)),
        side = ((n * 0.618) % 1) * 2 - 1,
        r = tall * pbLmLerp(0.17, 0.28, u1) * (1 - 0.45 * side * side) * seen,
        x = side * tall * 0.85 * seen + 2 * Math.sin(f.b.frame * 0.02 + n * 1.7),
        y = -tall * (over + 0.3 * u2 * (1 - side * side));
      disc('rim', x, y + 1, r + 1);
      disc('cloud', x, y, r);
      disc('puff', x - r * 0.12, y - r * 0.22, r * 0.72);
      disc('top', x - r * 0.2, y - r * 0.38, r * 0.4);
      if (pbLmNoise(beat * 3.3 + n * 17) < 0.16) disc('flash', x - r * 0.12, y - r * 0.1, r * 0.66);
    }
    const shades = {
      ...{ rim: [[24, 26, 46], 0.9], cloud: [[46, 50, 80], 1], puff: [[70, 76, 112], 1], top: [[104, 112, 150], 1] },
      flash: [light, 0.8],
    };
    px.draw(ctx, shades, (f.alpha ?? 1) * seen);
  });
}
const PB_THUNDER_PUFFS = 11;
const pbThunderLook = (edge, core, over) => {
  const volts = pbAuraVolts(edge, core);
  Object.assign(volts.zap, { many: 3, often: [0.2, 0.8], spans: [8, 18], leg: 3.5, strays: 2.5 });
  return {
    from: new Set(PB_THUNDURUS_BALLS),
    behind(ctx, f, now, shown, glow) {
      pbDrawAuraThundercloud(ctx, f, shown, [186, 176, 250], over);
      pbAuraLight(ctx, f, shown.power, glow, edge, 0.4);
      pbDrawAuraStrikes(ctx, f, now, shown, volts.zap, false);
    },
    before(ctx, f, now, shown, glow) {
      pbDrawAuraBolts(ctx, f, now, pbAuraCharged(shown), glow, volts.zap);
      pbDrawAuraStrikes(ctx, f, now, shown, volts.zap, true);
    },
    sheds: (f, now, shown) => pbAuraSparks(f, now, shown, 9, volts.sparks),
  };
};

/* ---------------------------------------------------------------------------------------------------------------------------- Landorus */

/** The grain that springs up where it goes, `ripe` from the stalk to the ear. */
const PB_LANDORUS_GRAIN = {
  ...{ cell: 1, highest: Infinity, ears: true },
  shades: {
    root: [[84, 92, 34], 0.95],
    leaf: [[142, 140, 46], 1],
    blade: [[196, 176, 70], 1],
    ear: [[255, 214, 84], 1],
    husk: [[214, 150, 40], 1],
  },
};
const PB_LANDORUS_ROCKS = { ...PB_AURA_RUBBLE, many: [-5, 7], wide: [0.75, 1.15], high: [-0.1, 0.55] };
const PB_LANDORUS_SAND = { ...PB_AURA_WIND, many: [0, 7], shades: { edge: [[190, 142, 84], 0.55], core: [[255, 228, 172], 0.8] } };
const PB_LANDORUS_POWER = {
  behind(ctx, f, now, shown, glow) {
    pbDrawAuraMeadow(ctx, f, shown, false, PB_LANDORUS_GRAIN);
    pbAuraLight(ctx, f, shown.power, glow, [255, 190, 96], 0.4);
    pbDrawAuraWhirl(ctx, f, now, shown, PB_LANDORUS_SAND, false);
    pbDrawAuraPieces(ctx, f, shown, PB_LANDORUS_ROCKS, false);
  },
  before(ctx, f, now, shown) {
    pbDrawAuraMeadow(ctx, f, shown, true, PB_LANDORUS_GRAIN);
    pbDrawAuraWhirl(ctx, f, now, shown, PB_LANDORUS_SAND, true);
    pbDrawAuraPieces(ctx, f, shown, PB_LANDORUS_ROCKS, true);
  },
  sheds: (f, now, shown) =>
    pbAuraSheds(f, now, shown, 9, (at, u) => ({ ...pbCrystal(shown.power, at, u), stops: PB_AURA_GOLD }), 'outline'),
};

/* ---------------------------------------------------------------------------------------------------------------------------- Enamorus */

/** Hearts and petals on a spring wind, flowers in their colours under it: `rgb`, paler and darker. */
const pbSpringLook = (rgb, pale, dark) => {
  const petals = {
      pictures: [
        [' pp pp ', 'plppppp', 'pppppdp', ' pppdp ', '  pdp  ', '   p   '],
        ['  ll', ' lpp', 'lpp ', 'pd  '],
        [' ll ', 'lpp ', 'lppd', ' dd '],
        ['ll  ', 'ppl ', ' ppl', '  dp'],
      ],
      shades: { l: [pale, 1], p: [rgb, 1], d: [dark, 1] },
      ...{ many: [1, 12], wide: [0.6, 1.1], high: [-0.5, 0.5], fast: [0.01, 0.07] },
    },
    wind = { ...PB_AURA_WIND, many: [-1, 6], shades: { edge: [rgb, 0.45], core: [[255, 244, 250], 0.75] } },
    bloom = [rgb, pale, [255, 255, 255], rgb, [255, 236, 170], pale, dark],
    field = { ...PB_CALYREX_FIELD, shades: Object.fromEntries(bloom.map((petal, i) => [`petal${i}`, [petal, 1]])) },
    motes = pbAuraGlitter(pale);
  return {
    behind(ctx, f, now, shown, glow) {
      pbDrawAuraMeadow(ctx, f, shown, false, field);
      pbAuraLight(ctx, f, shown.power, glow, rgb, 0.4);
      pbDrawAuraWhirl(ctx, f, now, shown, wind, false);
      pbDrawAuraPieces(ctx, f, shown, petals, false);
    },
    before(ctx, f, now, shown) {
      pbDrawAuraMeadow(ctx, f, shown, true, field);
      pbDrawAuraWhirl(ctx, f, now, shown, wind, true);
      pbDrawAuraPieces(ctx, f, shown, petals, true);
    },
    sheds: (f, now, shown) => pbAuraSheds(f, now, shown, 9, (at, u) => ({ ...pbCrystal(shown.power, at, u), stops: motes }), 'outline'),
  };
};

const PB_TORNADUS_POWER = pbByShine(pbGaleLook([150, 226, 196], [176, 132, 206]), pbGaleLook([150, 206, 232], [132, 140, 200])),
  pbThundurusPower = (over) => pbThunderLook([140, 112, 255], [255, 250, 206], over),
  PB_ENAMORUS_POWER = pbByShine(
    pbSpringLook([255, 112, 170], [255, 196, 222], [206, 52, 116]),
    pbSpringLook([255, 130, 96], [255, 200, 176], [207, 71, 31]),
  );
Object.assign(PB_AURA_LOOKS, {
  '0641': PB_TORNADUS_POWER,
  '0641-0001': PB_TORNADUS_POWER,
  '0642': pbThundurusPower(0.92),
  '0642-0001': pbThundurusPower(0.55), // (its tail stands higher than its head)
  '0645': PB_LANDORUS_POWER,
  '0645-0001': PB_LANDORUS_POWER,
  '0905': PB_ENAMORUS_POWER,
  '0905-0001': PB_ENAMORUS_POWER,
});
