// Engine patch 92-legends-aura: the four Treasures of Ruin: Wo-Chien, Chien-Pao, Ting-Lu and Chi-Yu, grudges, hatred, fear and envy that made
// themselves bodies of leaves, snow, earth and fire. What is drawn for no one else, and their looks (looks.js has the others').

/** As tall as what is drawn round it takes it to be, px of its sheet: round Chi-Yu and Pecharunt, a few pixels high, it would be too small to see. */
const pbAuraTall = (f) => Math.max(20, f.bodyH) / f.scale;

/**
 * Ruination's power round it, as in Scarlet and Violet and Pokémon Horizons: black tongues with a rim of crimson lick up in a ring, and sink
 * again elsewhere; low and few at rest, high in a move. Those behind it or, `isFront`, before it. `wide`: the ring, times its height.
 */
function pbDrawAuraRuin(ctx, f, { power }, wide, isFront) {
  const { k } = power,
    surge = pbAuraSurge(k),
    t = f.b.frame,
    tall = pbAuraTall(f),
    ring = tall * wide,
    px = pbWaterPixels(),
    many = Math.round(pbLmLerp(6, 20, surge));
  power.reach = f.scale * (ring + tall * 0.4); // (wider than Chi-Yu's card in 2.5D)
  for (let n = 0; n < many; n++) {
    const beat = t / pbLmLerp(70, 46, pbLmNoise(n * 3.1)) + n * 0.618,
      [u1, u2, u3] = [1, 2, 3].map((i) => pbLmNoise(Math.floor(beat) * 5.7 + n * 13 + i * 29)),
      turn = ((n + 0.8 * u1) / many) * Math.PI * 2,
      depth = Math.sin(turn);
    if (depth > 0 !== isFront) continue;
    const far = ring * pbLmLerp(0.5 + 0.2 * u2, 0.9 + 0.08 * u2, surge), // (in a move on the rim of the seal)
      [x, y] = [Math.cos(turn) * far, depth * far * 0.46],
      high = tall * pbLmLerp(0.14, 0.42, surge) * (0.5 + 0.9 * u3) * Math.sin(Math.PI * (beat % 1)) * (isFront ? 0.7 : 1),
      thick = Math.max(1.4, high * 0.3);
    for (let up = -1; up <= high; up++) {
      const u = Math.max(0, up) / high,
        // (round at the foot, thin at the tip, and swaying)
        half = up < 0 ? thick * 0.6 : thick * (1 - u) ** 0.8 * (1 + 0.25 * Math.sin(u * 7 - t * 0.16 + n)),
        at = Math.round(x + high * 0.3 * u * u * Math.cos(turn) + 1.5 * u * Math.sin(t * 0.09 + n * 2.1 + u * 3)),
        edge = Math.round(half);
      px.add('halo', at - edge - 1, Math.round(y) - up, 2 * edge + 3);
      px.add('rim', at - edge, Math.round(y) - up, 2 * edge + 1);
      if (edge > 0)
        px.add(pbFireNoise(at / 3 + 90, (up + t * 0.5) / 4 + 90) > 0.62 ? 'glow' : 'void', at - edge + 1, Math.round(y) - up, 2 * edge - 1);
    }
  }
  ctx.save();
  ctx.translate(Math.round(f.x), Math.round(f.y - f.z));
  ctx.scale(f.scale, f.scale);
  px.draw(ctx, PB_RUIN_SHADES, (f.alpha ?? 1) * Math.min(1, 2 * k));
  ctx.restore();
}
const PB_RUIN_SHADES = {
  halo: [[255, 20, 70], 0.16],
  rim: [[236, 22, 62], 0.95],
  void: [[14, 3, 12], 0.94],
  glow: [[176, 12, 96], 0.95],
};
/** Slivers of it that fly up. */
const PB_RUIN_SLIVERS = [
  [0, [255, 90, 140], 0],
  [0.15, [255, 60, 110], 1],
  [0.55, [190, 10, 84], 0.95],
  [1, [30, 2, 18], 0],
];
const pbRuinSlivers = (f, now, shown) =>
  pbAuraSheds(
    f,
    now,
    shown,
    13,
    (at, u) => ({
      ...{ ...at, vx: (u - 0.5) * 0.3, vy: -0.45 - 0.5 * u, life: 34 + Math.round(20 * u) },
      ...{ size: 1 + 0.9 * u, size1: 0.5, shape: 'streak', stretch: 1.5, stops: PB_RUIN_SLIVERS, glow: 1.5 },
    }),
    'outline',
  );

/** The seal of ruin on the ground under it in a move, `wide` times its height: red light in a black rim, that the tongues stand on. */
function pbDrawAuraSeal(ctx, f, { power }, wide) {
  const surge = pbAuraSurge(power.k);
  if (!surge) return;
  pbDrawAuraGround(
    ctx,
    f,
    { k: surge },
    {
      cell: 2,
      reach: [0.5, 1].map((part) => (part * wide * pbAuraTall(f) * f.scale) / f.bodyH),
      shadeAt(x, y, near) {
        if (near < 0 || !pbFloorAt(f.b, x * 2, y * 2)) return null;
        const veins = pbFireNoise(x / 5 + 300, y / 2.5 + 300 + f.b.frame * 0.015),
          far = near + 0.16 * (pbFireNoise(x / 3 + 500, y / 1.6 + 500 - f.b.frame * 0.03) - 0.5);
        if (far < 0.17) return far < 0.03 ? 'rim' : 'void';
        return far < 0.21 ? 'rim' : Math.abs(veins - 0.5) < 0.05 ? 'vein' : 'stain';
      },
      shades: { rim: [[236, 22, 62], 0.8], void: [[14, 3, 12], 0.8], vein: [[255, 60, 120], 0.4], stain: [[190, 14, 64], 0.28] },
    },
  );
}

/**
 * One of the four: the ruin they share, `wide` times its height, and what its body is made of: { behind, before, sheds }, as a look's, and
 * `ground`, what that does to the ground.
 */
const pbRuinLook = ({ ground, behind, before, sheds, wide = 1 }) => ({
  behind(ctx, f, now, shown, glow) {
    ground?.(ctx, f, shown);
    pbDrawAuraSeal(ctx, f, shown, wide);
    behind?.(ctx, f, now, shown, glow);
    pbAuraLight(ctx, f, shown.power, glow, [226, 16, 62], 0.35);
    pbDrawAuraRuin(ctx, f, shown, wide, false);
  },
  before(ctx, f, now, shown, glow) {
    before?.(ctx, f, now, shown, glow);
    pbDrawAuraRuin(ctx, f, shown, wide, true);
  },
  sheds(f, now, shown) {
    sheds(f, now, shown);
    pbRuinSlivers(f, now, shown);
  },
});

/** Wo-Chien: the plants round it wither to bare stalks, and their life flows to it. */
const PB_WITHERED = {
  ...{ cell: 1, highest: Infinity, wide: 1.1 },
  shades: {
    ...{
      root: [[104, 82, 46], 0.95],
      leaf: [[126, 100, 52], 1],
      blade: [[176, 146, 82], 1],
      edge: [[44, 32, 26], 0],
      heart: [[74, 46, 34], 1],
    },
    ...Object.fromEntries([[128, 84, 54], [150, 110, 70], [112, 74, 58], [164, 128, 84], [120, 96, 80], [104, 70, 46], [140, 92, 72]].map((rgb, i) => [`petal${i}`, [rgb, 1]])), // prettier-ignore
  },
};
/** The life of the plants, as it is taken: green, then a grudge's red. */
const PB_AURA_GRUDGE = [
  [0, [150, 255, 120], 0],
  [0.15, [196, 255, 160], 1],
  [0.6, [130, 226, 90], 0.95],
  [1, [214, 20, 70], 0.3],
];
const PB_WOCHIEN_POWER = pbRuinLook({
  behind: (ctx, f, now, shown) => pbDrawAuraMeadow(ctx, f, shown, false, PB_WITHERED),
  before: (ctx, f, now, shown) => pbDrawAuraMeadow(ctx, f, shown, true, PB_WITHERED),
  sheds: (f, now, shown) => pbAuraGathers(f, now, shown, 5, PB_AURA_GRUDGE),
});

/** Chien-Pao: the snow it is made of sinks off it and freezes the ground; in a move it whirls. (It is longer than it is high.) */
const PB_RUIN_SNOW = { ...PB_AURA_WIND, many: [-3, 5], shades: { edge: [[176, 218, 246], 0.55], core: [[255, 255, 255], 0.85] } };
const PB_CHIENPAO_POWER = pbRuinLook({
  wide: 1.35,
  ground: (ctx, f, shown) => pbDrawAuraFrost(ctx, f, shown, 2),
  behind(ctx, f, now, shown) {
    pbDrawAuraStream(ctx, f, now, shown, PB_AURA_COLD, { up: 1, length: [16, 24], hot: [0.6, 0.95], pace: 0.3, sway: 2.5 });
    pbDrawAuraWhirl(ctx, f, now, shown, PB_RUIN_SNOW, false);
  },
  before: (ctx, f, now, shown) => pbDrawAuraWhirl(ctx, f, now, shown, PB_RUIN_SNOW, true),
  sheds: (f, now, shown) => pbAuraSheds(f, now, shown, 6, (at, u) => pbCrystal(shown.power, at, u), 'outline'),
});

/** Ting-Lu: the ground splits under its weight, as deep as it likes, and glows red in a move, when rocks rise. */
const PB_TINGLU_ROCKS = { ...PB_AURA_RUBBLE, many: [-5, 8], wide: [0.75, 1.1], high: [-0.1, 0.55] };
const PB_TINGLU_POWER = pbRuinLook({
  ground: (ctx, f, shown) => pbDrawAuraCracks(ctx, f, shown, [226, 24, 54], 2),
  behind: (ctx, f, now, shown) => pbDrawAuraPieces(ctx, f, shown, PB_TINGLU_ROCKS, false),
  before: (ctx, f, now, shown) => pbDrawAuraPieces(ctx, f, shown, PB_TINGLU_ROCKS, true),
  sheds: (f, now, shown) => pbAuraDust(f, now, shown, 6),
});

/** Chi-Yu: its body is fire, of 3,000 degrees, and it draws in all there is round it. The shiny one's is blue. */
const PB_AURA_BLUE_FIRE = pbAuraShades([[[12, 52, 150], 0.35], [[20, 96, 206], 0.8], [[52, 160, 240], 0.95], [[120, 212, 255], 1], [[188, 244, 255], 1], [[240, 255, 255], 1]]); // prettier-ignore
const PB_AURA_BLUE_EMBERS = [
  [0, [236, 255, 255], 1],
  [0.35, [130, 222, 255], 1],
  [0.75, [30, 120, 226], 0.9],
  [1, [8, 30, 90], 0],
];
const pbEnvyLook = (fire, embers, light) =>
  pbRuinLook({
    behind(ctx, f, now, shown, glow) {
      pbAuraLight(ctx, f, shown.power, glow, light, 0.5);
      pbDrawAuraStream(ctx, f, now, shown, fire, { up: -1, length: [9, 20], hot: [0.55, 1.05], pace: 0.8, sway: 1.3 });
    },
    sheds(f, now, shown) {
      pbAuraSheds(f, now, shown, 9, (at, u) => pbEmber(embers, shown.power, at, u));
      pbAuraGathers(f, now, shown, 12, embers);
    },
  });

Object.assign(PB_AURA_LOOKS, {
  1001: PB_WOCHIEN_POWER,
  1002: PB_CHIENPAO_POWER,
  1003: PB_TINGLU_POWER,
  '1003-0001': PB_TINGLU_POWER,
  1004: pbByShine(
    pbEnvyLook(PB_AURA_FIRE, PB_AURA_EMBERS, PB_FIRE_GLOW),
    pbEnvyLook(PB_AURA_BLUE_FIRE, PB_AURA_BLUE_EMBERS, [90, 190, 255]),
  ),
});
