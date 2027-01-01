// Engine patch 92-legends-aura: the steeds of the Crown Tundra, Glastrier and Spectrier; Urshifu, in both of its styles; and Zarude of the
// jungle. What is drawn for no one else, and their looks (looks.js has the others').

/* --------------------------------------------------------------------------------------------------------------------------- Glastrier */

/** The cold it blows from its nostrils, which froze to the mask on its face: a cloud of it ahead of its muzzle every other second. */
function pbGlastrierBreath(f, now, { row, frame, power }) {
  const { tick } = f.b,
    side = Math.cos(f.ang) < 0 ? -1 : 1;
  if (f.fainted || f.hidden || power.k < 0.2 || tick % 110 > 12 || tick % 3 || !frame.outline.length) return;
  // its muzzle: the spot of its outline that is furthest ahead, in the upper half
  const ahead = side * Math.sign(now.sx || 1),
    rank = ([x, y]) => ahead * x - 0.7 * y;
  frame.muzzle ||= frame.outline.reduce((best, spot) => (rank(spot) > rank(best) ? spot : best));
  const { x, y } = pbAuraSpot(now, row, frame.muzzle),
    u = pbLmNoise(tick * 2.1);
  for (const n of [0, 1])
    f.b.fx.add({
      ...{ x, y: y + 2, vx: Math.cos(f.ang) * (0.9 + 0.5 * u) + (n - 0.5) * 0.3, vy: Math.sin(f.ang) * 0.5 + 0.1 * u },
      ...{ life: 24, size: 1.6, size1: 3.6, stops: PB_COLD_BREATH, shape: 'px', add: false },
    });
}
const PB_COLD_BREATH = [
  [0, [255, 255, 255], 0.75],
  [0.5, [214, 238, 255], 0.45],
  [1, [170, 214, 255], 0],
];
/** The cold off its hooves, its mane and its mask; in a move a blizzard, and ice shoots up round it. */
const PB_GLASTRIER_POWER = {
  from: new Set(['135,196,242', '93,159,233', '71,128,192', '161,223,255', '110,180,233']),
  reach: 5,
  behind(ctx, f, now, shown, glow) {
    pbDrawAuraFrost(ctx, f, shown, 1);
    pbAuraLight(ctx, f, shown.power, glow, [150, 214, 255], 0.35);
    pbDrawAuraSpikes(ctx, f, shown, false, 1);
    pbDrawAuraStream(ctx, f, now, shown, PB_AURA_COLD, { up: 1, length: [16, 26], hot: [0.55, 0.95], pace: 0.4, sway: 4, rough: 2 });
    pbDrawAuraWhirl(ctx, f, now, shown, PB_AURA_SNOW, false);
  },
  before(ctx, f, now, shown) {
    pbDrawAuraWhirl(ctx, f, now, shown, PB_AURA_SNOW, true);
    pbDrawAuraSpikes(ctx, f, shown, true, 1);
  },
  sheds(f, now, shown) {
    pbAuraSnow(f, now, shown, 7);
    pbGlastrierBreath(f, now, shown);
  },
};

/* --------------------------------------------------------------------------------------------------------------------------- Spectrier */

/** The souls it takes its strength from while others sleep: small flames that circle it in a move. */
const pbSoulFlames = (pale, mid, deep) => ({
  pictures: [
    ['  d  ', ' dm  ', ' dmd ', 'dmpmd', 'dpwpd', ' dmd '],
    [' d  ', ' dd ', 'dmpd', 'dpwd', ' dd '],
  ],
  shades: { d: [deep, 0.75], m: [mid, 0.9], p: [pale, 0.95], w: [[255, 255, 255], 1] },
  ...{ many: [-4, 7], wide: [0.75, 1.1], high: [-0.45, 0.35], fast: [0.012, 0.05] },
});
/** Dark flames blow back off its mane, its tail and its hooves, which are no part of its legs. */
const pbSpectrierLook = (shades, light, souls) => ({
  behind(ctx, f, now, shown, glow) {
    pbAuraLight(ctx, f, shown.power, glow, light, 0.45);
    pbDrawAuraStream(ctx, f, now, shown, shades, { up: -1, wind: 0.7, length: [8, 24], hot: [0.35, 1], pace: 0.8, sway: 3 });
    pbDrawAuraPieces(ctx, f, shown, souls, false);
  },
  before: (ctx, f, now, shown) => pbDrawAuraPieces(ctx, f, shown, souls, true),
  sheds(f, now, shown) {
    pbAuraSheds(f, now, shown, 7, (at, u) => ({ ...pbCrystal(shown.power, at, u), vy: -0.3 - 0.3 * u, stops: PB_AURA_GLOOM }));
    if (pbAuraSurge(shown.power.k)) pbAuraGathers(f, now, shown, 8, PB_AURA_GLOOM);
  },
});
const PB_SPECTRIER_POWER = {
  /** Its mane and tail: normal, shiny. */
  from: new Set(['133,103,184', '76,48,150', '175,151,217', '247,209,252', '155,65,87', '120,41,76', '196,157,191', '221,190,228']),
  ...pbByShine(
    pbSpectrierLook(PB_AURA_SHADOW, [130, 84, 236], pbSoulFlames([226, 188, 255], [150, 84, 240], [60, 22, 120])),
    pbSpectrierLook(PB_AURA_RED_SHADOW, [226, 84, 140], pbSoulFlames([255, 198, 218], [226, 84, 140], [92, 16, 52])),
  ),
};

/* ----------------------------------------------------------------------------------------------------------------------------- Urshifu */

/** Single Strike: its fighting spirit smoulders round it, darkness with a red heart, and blazes up as it puts everything in one blow. */
const PB_FURY = pbAuraShades([[[14, 2, 12], 0.4], [[34, 4, 20], 0.7], [[84, 6, 30], 0.85], [[160, 10, 40], 0.9], [[226, 34, 56], 0.95], [[255, 130, 120], 1]]); // prettier-ignore
const PB_FURY_SPARKS = [
  [0, [255, 190, 150], 1],
  [0.35, [240, 50, 50], 1],
  [0.75, [110, 8, 24], 0.9],
  [1, [20, 2, 8], 0],
];
const PB_SINGLE_STRIKE_POWER = {
  behind(ctx, f, now, shown, glow) {
    pbAuraLight(ctx, f, shown.power, glow, [220, 36, 44], 0.45);
    pbDrawAuraStream(ctx, f, now, shown, PB_FURY, { up: -1, length: [8, 24], hot: [0.3, 0.72], pace: 0.8, sway: 2, seen: [0, 1] });
  },
  sheds: (f, now, shown) => pbAuraSheds(f, now, shown, 11, (at, u) => pbEmber(PB_FURY_SPARKS, shown.power, at, u), 'outline'),
};
/** Rapid Strike: water runs round it without an end, one long bending stream, as its blows flow into each other. */
const PB_FLOWING_WATER = { ...PB_AURA_WATER, many: [0, 4], long: [3, 4.4], thick: [2, 4], fast: [0.04, 0.1], wide: [0.6, 0.8], rows: [-0.3, 0.4], climbs: 16, ripple: 0.7 }; // prettier-ignore
const PB_RAPID_STRIKE_POWER = {
  behind(ctx, f, now, shown, glow) {
    const surge = pbAuraSurge(shown.power.k);
    pbAuraLight(ctx, f, shown.power, glow, [80, 170, 255], 0.4);
    if (surge && f.z < 4 && pbFloorAt(f.b, f.x, f.y))
      pbWaterPool(ctx, f.x, f.y + 2, f.bodyH * 0.8, 0.8 * surge * (f.alpha ?? 1), PB_BL_WATER, f.b.frame, 2);
    pbDrawAuraWhirl(ctx, f, now, shown, PB_FLOWING_WATER, false);
  },
  before: (ctx, f, now, shown) => pbDrawAuraWhirl(ctx, f, now, shown, PB_FLOWING_WATER, true),
  sheds: pbAuraSprays,
};

/* ------------------------------------------------------------------------------------------------------------------------------ Zarude */

/** Vines grow out of it and the jungle comes with it: leaves on the air; in a move the vines wind round it, flowers open and it shines green. */
const PB_ZARUDE_VINES = {
  ...PB_AURA_WIND,
  ...{ many: [-4, 3], long: [3, 4.2], thick: [3.5, 5], fast: [0.02, 0.06], wide: [0.5, 0.72], rows: [-0.1, 0.42], climbs: 26, ripple: 0.9 },
  bands: [[-0.5, 'light'], [0.4, 'mid'], [1, 'dark']], // prettier-ignore
  shades: { light: [[150, 232, 96], 1], mid: [[89, 197, 73], 1], dark: [[34, 96, 44], 1] },
};
const PB_ZARUDE_LEAVES = { ...pbAuraLeaves([176, 244, 110], [89, 197, 73], [34, 100, 46]), many: [1, 12] },
  PB_ZARUDE_JUNGLE = { cell: 1, highest: Infinity, wide: 0.85 },
  PB_ZARUDE_MOTES = pbAuraGlitter([130, 255, 120]);
const PB_ZARUDE_POWER = {
  gleams: new Set(['89,197,73', '50,134,53', '113,218,78']), // the vines on its arms
  behind(ctx, f, now, shown, glow) {
    pbAuraLight(ctx, f, shown.power, glow, [110, 235, 110], 0.35);
    pbDrawAuraMeadow(ctx, f, shown, false, PB_ZARUDE_JUNGLE);
    pbDrawAuraWhirl(ctx, f, now, shown, PB_ZARUDE_VINES, false);
    pbDrawAuraPieces(ctx, f, shown, PB_ZARUDE_LEAVES, false);
  },
  before(ctx, f, now, shown) {
    pbDrawAuraGleam(ctx, f, now, shown, [60, 130, 50]);
    pbDrawAuraMeadow(ctx, f, shown, true, PB_ZARUDE_JUNGLE);
    pbDrawAuraWhirl(ctx, f, now, shown, PB_ZARUDE_VINES, true);
    pbDrawAuraPieces(ctx, f, shown, PB_ZARUDE_LEAVES, true);
  },
  sheds: (f, now, shown) =>
    pbAuraSheds(f, now, shown, 9, (at, u) => ({ ...pbCrystal(shown.power, at, u), vy: -0.2 - 0.25 * u, stops: PB_ZARUDE_MOTES }), 'outline'), // prettier-ignore
};

Object.assign(PB_AURA_LOOKS, {
  '0896': PB_GLASTRIER_POWER,
  '0897': PB_SPECTRIER_POWER,
  '0892': PB_SINGLE_STRIKE_POWER,
  '0892-0001': PB_RAPID_STRIKE_POWER,
  '0893': PB_ZARUDE_POWER,
  '0893-0001': PB_ZARUDE_POWER,
});
