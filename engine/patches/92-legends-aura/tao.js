// Engine patch 92-legends-aura: Reshiram, Zekrom and Kyurem, whose power is fire, lightning and cold, and the fused Kyurem, that has two of them.
// It starts where their turbines light them (patch 17-turbine-glow) and wakes with them, once the fight is on. What is drawn for no
// one else, and their looks (looks.js has the others').

/* ---------------------------------------------------------------------------------------------------------------------------- Reshiram */

/** Shiny Reshiram's fire: purple and pink, as its turbine. */
const PB_AURA_PURPLE_FIRE = pbAuraShades([[[84, 14, 128], 0.35], [[132, 22, 180], 0.8], [[181, 40, 222], 0.95], [[214, 92, 216], 1], [[238, 160, 214], 1], [[255, 226, 246], 1]]); // prettier-ignore
const PB_AURA_PURPLE_EMBERS = [
  [0, [255, 226, 246], 1],
  [0.35, [226, 120, 206], 1],
  [0.75, [150, 24, 196], 0.9],
  [1, [60, 8, 90], 0],
];
/** Fire that whirls round it in a move only. */
const pbFireRing = (tip, mid, deep) => ({
  ...PB_AURA_WIND,
  ...{ many: [-6, 2], long: [2.4, 3.4], thick: [4, 7], fast: [0.05, 0.13], wide: [0.46, 0.58], rows: [-0.1, 0.4], ripple: 0.8 },
  bands: [[-0.45, 'deep'], [0.1, 'mid'], [0.7, 'tip'], [1, 'mid']], // prettier-ignore
  shades: { deep: [deep, 0.8], mid: [mid, 0.9], tip: [tip, 0.95] },
});
const PB_RESHIRAM_FIRE = { shades: PB_AURA_FIRE, embers: PB_AURA_EMBERS, light: PB_FIRE_GLOW, ring: pbFireRing([255, 232, 140], [255, 150, 40], [226, 70, 18]) }, // prettier-ignore
  PB_SHINY_RESHIRAM_FIRE = { shades: PB_AURA_PURPLE_FIRE, embers: PB_AURA_PURPLE_EMBERS, light: [200, 70, 220], ring: pbFireRing([255, 214, 240], [222, 115, 189], [160, 30, 206]) }; // prettier-ignore
const pbReshiramFire = (f) => (f.rkShiny ? PB_SHINY_RESHIRAM_FIRE : PB_RESHIRAM_FIRE);

const PB_RESHIRAM_POWER = {
  isLit: true,
  behind(ctx, f, now, shown, glow) {
    const { shades, light, ring } = pbReshiramFire(f);
    pbAuraLight(ctx, f, shown.power, glow, light, 0.45);
    pbDrawAuraStream(ctx, f, now, shown, shades, { up: -1, wind: 0.7, length: [18, 30], hot: [0.6, 1.05], pace: 0.8, sway: 2 });
    pbDrawAuraWhirl(ctx, f, now, shown, ring, false);
  },
  before: (ctx, f, now, shown) => pbDrawAuraWhirl(ctx, f, now, shown, pbReshiramFire(f).ring, true),
  sheds: (f, now, shown) => pbAuraSheds(f, now, shown, 6, (at, u) => pbEmber(pbReshiramFire(f).embers, shown.power, at, u)),
};

/* ------------------------------------------------------------------------------------------------------------------------------ Zekrom */

/** Lightning of one colour, `edge`, white in its middle. */
const pbAuraVolts = (edge, core) => ({
  zap: { ...PB_ZAP, many: 5, often: [0.3, 0.7], spans: [14, 32], bows: 0.25, leg: 5, strays: 4, core: `rgb(${core})`, edge: `rgba(${edge},0.75)`, light: edge }, // prettier-ignore
  sparks: [[0, core, 1], [0.4, edge, 1], [1, edge, 0]], // prettier-ignore
});
const PB_ZEKROM_VOLTS = pbAuraVolts([60, 170, 250], [226, 248, 255]),
  PB_BLACK_KYUREM_VOLTS = pbAuraVolts([40, 140, 255], [210, 240, 255]),
  PB_GREEN_VOLTS = pbAuraVolts([60, 220, 110], [220, 255, 230]); // the shiny ones'

/** The frame with its lightning leaping from the lit parts, or from anywhere on it when they are out of sight behind it. */
const pbAuraCharged = (shown) =>
  shown.frame.spots.length < 8 ? { ...shown, frame: { ...shown.frame, spots: shown.frame.outline } } : shown;

/** In a move bolts leap off its body into the ground under them: those behind it or, `isFront`, before it. */
function pbDrawAuraStrikes(ctx, f, now, { power: { k }, row, frame }, { light }, isFront) {
  const calm = PB_AURA.rest + PB_AURA.flight,
    seen = (k - calm) / (PB_AURA.move - calm);
  if (seen <= 0) return;
  for (const n of isFront ? [0, 1] : [2, 3]) {
    const beat = Math.floor((f.b.tick + n * 3) / 8) * 5 + n * 37,
      [u1, u2, u3] = [1, 2, 3].map((i) => pbLmNoise(beat + i * 11));
    if (u1 > 0.6) continue;
    const from = pbAuraSpot(now, row, pbAuraPick(frame.outline, u2)),
      to = { x: from.x + (from.x - f.x) * 0.5 + (u3 - 0.5) * f.bodyH * 0.3, y: f.y + (isFront ? 1 : -1) * f.bodyH * (0.06 + 0.12 * u3) },
      legs = Math.max(4, Math.round(Math.hypot(to.x - from.x, to.y - from.y) / (f.bodyH * 0.09))),
      points = Array.from({ length: legs + 1 }, (_, i) => {
        const stray = i % legs ? (i % 2 ? 1 : -1) * (0.3 + pbLmNoise(beat + i * 7 + Math.floor(f.b.tick / 3) * 3)) * f.bodyH * 0.05 : 0;
        return { x: pbLmLerp(from.x, to.x, i / legs) + stray, y: pbLmLerp(from.y, to.y, i / legs) };
      });
    pbTbPixelBolt(ctx, f, points, light, seen * (f.alpha ?? 1));
  }
}

/** What sparks fly off one with lightning on it. */
const pbAuraSparks = (f, now, shown, every, stops) =>
  pbAuraSheds(f, now, shown, every, (at, u) => ({
    ...{ ...at, vx: (u - 0.5) * 2.4, vy: -0.4 - 0.8 * u, life: 10, size: 1.1, size1: 0.4 },
    ...{ stops, glow: 1.6 },
  }));

const pbZekromVolts = (f) => (f.rkShiny ? PB_GREEN_VOLTS : PB_ZEKROM_VOLTS);
const PB_ZEKROM_POWER = {
  isLit: true,
  behind(ctx, f, now, shown, glow) {
    const { zap } = pbZekromVolts(f);
    pbAuraLight(ctx, f, shown.power, glow, zap.light, 0.45);
    pbDrawAuraStrikes(ctx, f, now, shown, zap, false);
  },
  before(ctx, f, now, shown, glow) {
    const { zap } = pbZekromVolts(f);
    pbDrawAuraBolts(ctx, f, now, pbAuraCharged(shown), glow, zap);
    pbDrawAuraStrikes(ctx, f, now, shown, zap, true);
  },
  sheds: (f, now, shown) => pbAuraSparks(f, now, shown, 10, pbZekromVolts(f).sparks),
};

/* ------------------------------------------------------------------------------------------------------------------------------ Kyurem */

/** Its ice: on its sheets, the shiny's and the old ones. */
const PB_KYUREM_ICE = [
  ...['175,213,228', '130,175,193', '71,107,111', '213,242,240'],
  ...['192,177,218', '152,134,182', '80,75,103', '211,211,235'],
  ...['176,200,184', '208,224,208', '136,152,144'],
];

/** The ground freezes round its feet: hoarfrost that keeps to its place as it walks on, thinning out at the rim. */
function pbDrawAuraFrost(ctx, f, { power: { k } }) {
  if (f.z > 4 || !pbFloorAt(f.b, f.x, f.y)) return;
  const CELL = 4,
    r = (f.bodyH * pbLmLerp(0.35, 0.95, k)) / CELL,
    [midX, midY] = [Math.round(f.x / CELL), Math.round(f.y / CELL)],
    px = pbWaterPixels();
  for (let dy = -Math.ceil(r * 0.46); dy <= r * 0.46; dy++) {
    let run = null; // cells of one shade side by side are drawn as one
    const end = () => run && px.add(run.shade, run.x, run.y, run.w);
    for (let dx = -Math.ceil(r); dx <= r; dx++) {
      const [x, y] = [midX + dx, midY + dy],
        speck = pbLmNoise(x * 12.7 + y * 31.1),
        rime = 1 - Math.hypot(dx / r, dy / (r * 0.46)) + 1.1 * (pbFireNoise(x / 4 + 400, y / 2.5 + 400) - 0.5) + 0.5 * (speck - 0.5);
      const isGlint = speck > 0.96 && pbLmNoise(x + y * 7 + Math.floor(f.b.frame / 16)) > 0.6,
        shade = rime < 0.2 ? null : isGlint ? 'glint' : rime > 0.72 ? 'white' : rime > 0.42 ? 'rime' : 'thin';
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
  px.draw(ctx, { thin: [[150, 200, 232], 0.3], rime: [[186, 224, 246], 0.5], white: [[226, 244, 255], 0.65], glint: [[255, 255, 255], 1] }, (f.alpha ?? 1) * Math.min(1, 2 * k)); // prettier-ignore
  ctx.restore();
}

/** In a move spikes of ice grow out of the ground round it: those behind it or, `isFront`, before it. */
function pbDrawAuraSpikes(ctx, f, { power: { k } }, isFront) {
  const calm = PB_AURA.rest + PB_AURA.flight,
    grown = (k - calm) / (PB_AURA.move - calm);
  if (grown <= 0 || f.z > 4 || !pbFloorAt(f.b, f.x, f.y)) return;
  const CELL = 3,
    px = pbWaterPixels();
  for (let n = 0; n < 22; n++) {
    const [u1, u2, u3] = [1, 2, 3].map((i) => pbLmNoise(n * 7.3 + i * 19)),
      turn = ((n + 0.9 * u1) / 22) * Math.PI * 2;
    if (Math.sin(turn) > 0 !== isFront) continue;
    const far = (f.bodyH * (0.54 + 0.22 * u2)) / CELL,
      [x, y] = [Math.cos(turn) * far, Math.sin(turn) * far * 0.46],
      // a few tall ones among many small; they shoot up one after the other
      high = ((f.bodyH * (0.07 + 0.27 * u3 ** 3)) / CELL) * Math.min(1, Math.max(0, grown * 1.8 - 0.8 * u1)),
      half = 0.8 + high * 0.13,
      lean = Math.cos(turn) * 0.5;
    if (high < 1) continue;
    for (let up = 0; up <= high; up++) {
      const w = Math.round(half * (1 - up / high)),
        [at, row] = [Math.round(x + lean * up), Math.round(y - up)];
      px.add('edge', at - w - 1, row, 2 * w + 3);
      px.add('dark', at, row, w + 1);
      px.add('mid', at - w, row, w + 1);
      if (w) px.add('light', at - w, row);
    }
  }
  ctx.save();
  ctx.translate(Math.round(f.x), Math.round(f.y));
  ctx.scale(CELL, CELL);
  px.draw(
    ctx,
    { edge: [[52, 96, 140], 0.9], dark: [[120, 182, 222], 1], mid: [[186, 228, 246], 1], light: [[255, 255, 255], 1] },
    f.alpha ?? 1,
  );
  ctx.restore();
}

/** Gusts of snow round it, in fast flight and in a move only. */
const PB_AURA_SNOW = {
  ...PB_AURA_WIND,
  ...{ many: [-7, 4], thick: [3, 6], fast: [0.04, 0.12], ripple: 1.8 },
  shades: { edge: [[142, 200, 240], 0.5], core: [[240, 250, 255], 0.8] },
};
const pbAuraSnow = (f, now, shown, every) => pbAuraSheds(f, now, shown, every, (at, u) => pbCrystal(shown.power, at, u), 'outline');

const PB_KYUREM_POWER = {
  from: new Set(PB_KYUREM_ICE),
  reach: 6, // (what sinks off it has no sharp sides)
  behind(ctx, f, now, shown, glow) {
    pbDrawAuraFrost(ctx, f, shown);
    pbAuraLight(ctx, f, shown.power, glow, [150, 214, 255], 0.3);
    pbDrawAuraSpikes(ctx, f, shown, false);
    pbDrawAuraStream(ctx, f, now, shown, PB_AURA_COLD, { up: 1, length: [24, 32], hot: [0.4, 0.8], pace: 0.4, sway: 5, rough: 2 });
    pbDrawAuraWhirl(ctx, f, now, shown, PB_AURA_SNOW, false);
  },
  before(ctx, f, now, shown) {
    pbDrawAuraWhirl(ctx, f, now, shown, PB_AURA_SNOW, true);
    pbDrawAuraSpikes(ctx, f, shown, true);
  },
  sheds: (f, now, shown) => pbAuraSnow(f, now, shown, 5),
};

/** Black Kyurem: the cold falls off it, lightning runs over it. */
const pbBlackKyuremVolts = (f) => (f.rkShiny ? PB_GREEN_VOLTS : PB_BLACK_KYUREM_VOLTS);
const PB_BLACK_KYUREM_POWER = {
  isLit: true,
  behind(ctx, f, now, shown, glow) {
    const { zap } = pbBlackKyuremVolts(f);
    pbDrawAuraFrost(ctx, f, shown);
    pbAuraLight(ctx, f, shown.power, glow, zap.light, 0.4);
    pbDrawAuraWhirl(ctx, f, now, shown, PB_AURA_SNOW, false);
    pbDrawAuraStrikes(ctx, f, now, shown, zap, false);
  },
  before(ctx, f, now, shown, glow) {
    const { zap } = pbBlackKyuremVolts(f);
    pbDrawAuraWhirl(ctx, f, now, shown, PB_AURA_SNOW, true);
    pbDrawAuraBolts(ctx, f, now, pbAuraCharged(shown), glow, zap);
    pbDrawAuraStrikes(ctx, f, now, shown, zap, true);
  },
  sheds(f, now, shown) {
    pbAuraSnow(f, now, shown, 6);
    pbAuraSparks(f, now, shown, 14, pbBlackKyuremVolts(f).sparks);
  },
};

/** White Kyurem: the cold round it, fire off the white of its wings, hair and tail (the shiny's is no other): what is lit on it is often out of sight. */
const PB_WHITE_KYUREM_POWER = {
  from: new Set(['232,232,248', '192,192,208']),
  among: 13, // (its claws are as white)
  behind(ctx, f, now, shown, glow) {
    pbDrawAuraFrost(ctx, f, shown);
    pbAuraLight(ctx, f, shown.power, glow, PB_FIRE_GLOW, 0.4);
    pbDrawAuraWhirl(ctx, f, now, shown, PB_AURA_SNOW, false);
    pbDrawAuraStream(ctx, f, now, shown, PB_AURA_FIRE, { up: -1, wind: 0.5, length: [16, 28], hot: [0.4, 0.95], pace: 0.8, sway: 2 });
  },
  before: (ctx, f, now, shown) => pbDrawAuraWhirl(ctx, f, now, shown, PB_AURA_SNOW, true),
  sheds(f, now, shown) {
    pbAuraSnow(f, now, shown, 6);
    pbAuraSheds(f, now, shown, 9, (at, u) => pbEmber(PB_AURA_EMBERS, shown.power, at, u));
  },
};

Object.assign(PB_AURA_LOOKS, {
  '0643': PB_RESHIRAM_POWER,
  '0643-0001': PB_RESHIRAM_POWER,
  '0644': PB_ZEKROM_POWER,
  '0646': PB_KYUREM_POWER,
  '0646-0101': PB_KYUREM_POWER,
  '0646-0001': PB_BLACK_KYUREM_POWER,
  '0646-0007': PB_BLACK_KYUREM_POWER,
  '0646-0002': PB_WHITE_KYUREM_POWER,
  '0646-0006': PB_WHITE_KYUREM_POWER,
  // the old sheets, on which their artist's light never goes out
  '0646-0103': { ...PB_BLACK_KYUREM_POWER, from: new Set(['0,181,255', '32,160,240', '40,112,176']) },
  '0646-0102': { ...PB_WHITE_KYUREM_POWER, from: new Set(['224,96,80']), among: 2 },
});
