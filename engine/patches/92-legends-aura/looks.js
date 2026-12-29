// Engine patch 92-legends-aura: how each one's power looks (prelude.js says what they are). A look: `from`, the colours of the sprite's
// pixels it starts at (all of the body if there are none), and `reach`, how far round them it is warm (pbAuraFrame); `behind` and `before`,
// what is drawn behind and before the sprite, each (ctx, f, now, { power, row, frame }, glow); `sheds`, what comes off it, once a tick.

/** The flames' and the mist's bands of colour, the coolest first: [[r, g, b], alpha]. */
const PB_AURA_FIRE = pbAuraShades([[[190, 36, 12], 0.35], [[226, 62, 14], 0.8], [[255, 118, 24], 0.95], [[255, 170, 44], 1], [[255, 214, 92], 1], [[255, 240, 170], 1]]); // prettier-ignore
const PB_AURA_WRATH = pbAuraShades([[[14, 2, 10], 0.45], [[40, 4, 22], 0.8], [[116, 6, 44], 0.9], [[196, 18, 78], 0.95], [[246, 70, 134], 1], [[255, 168, 206], 1]]); // prettier-ignore
const PB_AURA_SHINY_WRATH = pbAuraShades([[[16, 4, 2], 0.45], [[48, 10, 4], 0.8], [[122, 30, 10], 0.9], [[206, 65, 22], 0.95], [[240, 136, 44], 1], [[255, 214, 136], 1]]); // prettier-ignore
const PB_AURA_COLD = pbAuraShades([[[96, 176, 255], 0.12], [[124, 198, 255], 0.17], [[160, 220, 255], 0.2], [[196, 236, 255], 0.22], [[226, 248, 255], 0.24], [[255, 255, 255], 0.26]]); // prettier-ignore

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
const PB_AURA_STARDUST = [
  [0, [255, 255, 255], 0],
  [0.12, [255, 255, 255], 1],
  [0.5, [150, 255, 196], 0.95],
  [1, [255, 214, 80], 0],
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

/** Kyogre's: ropes of sea water, foam on top and dark below. */
const PB_AURA_WATER = {
  ...{ many: [2, 5], long: [1.8, 3], thick: [4, 6], fast: [0.035, 0.075] },
  ...{ wide: [0.46, 0.6], rows: [0, 0.42], flat: 0.3, climbs: 10, lags: 4, ripple: 1 },
  bands: [[-0.55, 'foam'], [-0.05, 'light'], [0.55, 'mid'], [1, 'deep']], // prettier-ignore
  shades: { deep: [PB_WATER.deep, 0.85], mid: [PB_WATER.mid, 0.8], light: [PB_WATER.light, 0.8], foam: [PB_WATER.foam, 0.95] },
};
const PB_AURA_FLOOD = { ...PB_AURA_WATER, many: [3, 7], thick: [4, 7], rows: [-0.2, 0.42] };
/** Rayquaza's: the winds of the upper air, along its body. */
const PB_AURA_JET = {
  ...{ many: [1, 5], long: [44, 80], thick: [2, 4], fast: [1.6, 3.4], wide: 15, turns: 0.07 },
  bands: PB_AURA_WIND.bands,
  shades: { edge: [[70, 206, 150], 0.5], core: [[222, 255, 236], 0.8] },
};
const PB_AURA_DELTA = { ...PB_AURA_JET, many: [2, 8], wide: 19 };

/** Raikou's: it is half as large on its sheet. */
const PB_RAIKOU_ZAP = { ...PB_ZAP, many: 3, often: [0.3, 0.85], spans: [10, 22], bows: 0.2, leg: 4.5, strays: 3.5 };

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
    pbDrawAuraWhirl(ctx, f, now, shown, PB_AURA_WIND, false);
  },
  before: (ctx, f, now, shown) => pbDrawAuraWhirl(ctx, f, now, shown, PB_AURA_WIND, true),
  sheds: (f, now, shown) =>
    pbAuraSheds(f, now, shown, 6, (at, u) => ({ ...pbCrystal(shown.power, at, u), shape: 'px', stops: PB_AURA_SPRAY })),
};

/** `rains`: so many ticks between two drops of the rain it brings, at rest. */
const pbSeaLook = (water, rains, light) => ({
  behind(ctx, f, now, shown, glow) {
    const { k } = shown.power;
    pbAuraLight(ctx, f, shown.power, glow, light, 0.35);
    if (f.z < 4 && pbFloorAt(f.b, f.x, f.y))
      pbWaterPool(ctx, f.x, f.y + 2, f.bodyH * (0.45 + 0.25 * k), 0.8 * k * (f.alpha ?? 1), PB_BL_WATER, f.b.frame, 2);
    pbDrawAuraWhirl(ctx, f, now, shown, water, false);
  },
  before: (ctx, f, now, shown) => pbDrawAuraWhirl(ctx, f, now, shown, water, true),
  sheds(f, now, shown) {
    pbAuraSheds(f, now, shown, 7, (at, u) => ({
      ...pbCrystal(shown.power, at, u),
      size: 0.8 + 0.7 * u,
      shape: 'px',
      stops: PB_AURA_SPRAY,
    }));
    // the rain falls all round it, not off its body
    pbAuraSheds(f, now, shown, rains, (at, u) => ({
      ...{ x: f.x + (pbLmNoise(f.b.tick * 3.7) - 0.4) * f.bodyH * 2, y: f.y - f.z - f.bodyH * (1 + 0.5 * u) },
      ...{ vx: -0.7, vy: 4.5, life: Math.round((f.bodyH * 1.25) / 4.5 / pbAuraBig(f)), size: 1.1, shape: 'streak', stretch: 1.4 },
      stops: PB_WATER_STOPS.drop,
    }));
  },
});
const PB_KYOGRE_POWER = pbSeaLook(PB_AURA_WATER, 3, [70, 150, 255]);
const PB_PRIMAL_KYOGRE_POWER = pbSeaLook(PB_AURA_FLOOD, 1, [96, 170, 255]);

const PB_GROUDON_POWER = {
  behind(ctx, f, now, shown, glow) {
    pbAuraLight(ctx, f, shown.power, glow, [255, 170, 60], 0.45);
    pbDrawAuraSun(ctx, f, shown.power, [255, 206, 110]);
  },
  sheds: (f, now, shown) => pbAuraSheds(f, now, shown, 8, (at, u) => pbEmber(PB_AURA_EMBERS, shown.power, at, u), 'outline'),
};
const PB_PRIMAL_GROUDON_POWER = {
  from: new Set(PB_PRIMAL_GROUDON_LAVA),
  behind(ctx, f, now, shown, glow) {
    pbAuraLight(ctx, f, shown.power, glow, PB_FIRE_GLOW, 0.5);
    pbDrawAuraStream(ctx, f, now, shown, PB_AURA_VOLCANO, { up: -1, length: [24, 32], hot: [0.35, 1.15], pace: 0.6, sway: 2 });
  },
  sheds(f, now, shown) {
    const { power } = shown;
    pbAuraSheds(f, now, shown, 5, (at, u) => pbEmber(PB_AURA_EMBERS, power, at, u), 'outline');
    // where it walks, the ground melts
    if (f.z > 2 || f.b.tick % 12 || Math.hypot(power.vx, power.vy) < 0.6 || !pbFloorAt(f.b, f.x, f.y)) return;
    const [x, y, r] = [f.x + ((f.b.tick / 12) % 2 ? 0.45 : -0.45) * f.radius, f.y + 1, f.radius * 0.55],
      life = 170;
    f.b.visual({ layer: 'ground', owner: 'arena', life, draw: (ctx, frame, age) => pbDrawAuraMelt(ctx, x, y, r, age / life) });
  },
};

/** The winds along its body; where the artists' own picture of a pose stands in for the live body, round it. */
const pbSkyLook = (jet, light) => {
  const ring = { ...PB_AURA_WIND, shades: jet.shades },
    draw = (ctx, f, now, shown, isFront) =>
      now.a.body ? pbDrawAuraCoil(ctx, f, now, shown, jet, isFront) : pbDrawAuraWhirl(ctx, f, now, shown, ring, isFront);
  return {
    behind(ctx, f, now, shown, glow) {
      pbAuraLight(ctx, f, shown.power, glow, light, 0.35);
      draw(ctx, f, now, shown, false);
    },
    before: (ctx, f, now, shown) => draw(ctx, f, now, shown, true),
    sheds: (f, now, shown) => pbAuraSheds(f, now, shown, 6, (at, u) => ({ ...pbCrystal(shown.power, at, u), stops: PB_AURA_STARDUST })),
  };
};
const PB_RAYQUAZA_POWER = pbSkyLook(PB_AURA_JET, [90, 230, 150]);
const PB_MEGA_RAYQUAZA_POWER = pbSkyLook(PB_AURA_DELTA, [110, 240, 160]);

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
  '0382': PB_KYOGRE_POWER,
  '0382-0002': PB_KYOGRE_POWER,
  '0382-0001': PB_PRIMAL_KYOGRE_POWER,
  '0382p': PB_PRIMAL_KYOGRE_POWER, // (with a letter: the engine's own forms, which these species turn into)
  '0383': PB_GROUDON_POWER,
  '0383-0001': PB_PRIMAL_GROUDON_POWER,
  '0383p': PB_PRIMAL_GROUDON_POWER,
  '0384': PB_RAYQUAZA_POWER,
  '0384-0002': PB_RAYQUAZA_POWER,
  '0384-0001': PB_MEGA_RAYQUAZA_POWER,
  '0384m': PB_MEGA_RAYQUAZA_POWER,
};
