// Engine patch 92-legends-aura: the guardian deities of Alola: Tapu Koko, Lele, Bulu and Fini. Each brings its own terrain, which spreads on
// the ground under it all the time, far round it in a move. What is drawn for no one else, and their looks (looks.js has the others').

/** The light of its terrain on the ground under it, waves running outwards: `deep`, `mid`, `pale`. */
const pbDrawAuraTerrain = (ctx, f, { power }, [deep, mid, pale]) =>
  pbDrawAuraGround(ctx, f, power, {
    cell: 2,
    reach: [0.35, 1.5],
    shadeAt(x, y, near) {
      const lit =
        near + 0.4 * (pbFireNoise(x / 9 + 40, y / 5 + 40 + f.b.frame * 0.012) - 0.5) + 0.12 * Math.sin(near * 13 + f.b.frame * 0.09);
      if (near <= 0 || lit < 0.1) return null;
      return lit > 0.72 ? 'pale' : lit > 0.45 ? 'mid' : lit > 0.24 ? 'deep' : 'rim';
    },
    shades: { rim: [deep, 0.14], deep: [deep, 0.28], mid: [mid, 0.38], pale: [pale, 0.5] },
  });

/* --------------------------------------------------------------------------------------------------------------------------- Tapu Koko */

const PB_KOKO_VOLTS = pbAuraVolts([255, 176, 20], [255, 252, 214]);
Object.assign(PB_KOKO_VOLTS.zap, { many: 3, spans: [8, 18], bows: 0.3, leg: 3.5, strays: 3 });
const PB_TAPU_KOKO_POWER = {
  behind(ctx, f, now, shown, glow) {
    pbDrawAuraTerrain(ctx, f, shown, [[255, 196, 32], [255, 222, 84], [255, 250, 190]]); // prettier-ignore
    pbDrawAuraField(ctx, f, shown, PB_KOKO_VOLTS.zap.light, false);
    pbAuraLight(ctx, f, shown.power, glow, [255, 206, 60], 0.4);
  },
  before(ctx, f, now, shown, glow) {
    pbDrawAuraField(ctx, f, shown, PB_KOKO_VOLTS.zap.light, true);
    pbDrawAuraBolts(ctx, f, now, pbAuraCharged(shown), glow, PB_KOKO_VOLTS.zap);
  },
  sheds: (f, now, shown) => pbAuraSparks(f, now, shown, 9, PB_KOKO_VOLTS.sparks),
};

/* --------------------------------------------------------------------------------------------------------------------------- Tapu Lele */

/** The glowing scales it scatters: stars of all colours that drift down, as in the anime. */
const PB_LELE_SCALES = [[255, 92, 140], [255, 128, 220], [120, 232, 150], [110, 160, 255], [190, 130, 255], [255, 224, 170]].map(pbAuraGlitter); // prettier-ignore
const pbScaleLook = (fire) => ({
  behind(ctx, f, now, shown, glow) {
    pbDrawAuraTerrain(ctx, f, shown, [[196, 84, 255], [255, 120, 220], [255, 220, 250]]); // prettier-ignore
    pbAuraLight(ctx, f, shown.power, glow, fire.light, 0.35);
    // (soft light, as round Latias)
    pbDrawAuraStream(ctx, f, now, shown, fire.shades, { up: -1, length: [5, 12], hot: [0.2, 0.85], pace: 0.5, sway: 1.5, rough: 0.35, seen: [-0.6, 1] }); // prettier-ignore
  },
  sheds: (f, now, shown) =>
    pbAuraSheds(f, now, shown, 3, (at, u) => ({
      ...{ x: at.x + (u - 0.5) * f.bodyH * 1.1, y: at.y, vx: (u - 0.5) * 0.5, vy: -0.25 - 0.2 * u, grav: 0.014 },
      ...{ life: 46, size: 1.6 + 1.2 * ((u * 7) % 1), shape: 'star', stops: PB_LELE_SCALES[Math.floor(u * 97) % PB_LELE_SCALES.length], glow: 1.5 },
    }), 'outline'), // prettier-ignore
});

/* --------------------------------------------------------------------------------------------------------------------------- Tapu Bulu */

const PB_BULU_LEAVES = { ...pbAuraLeaves([196, 255, 110], [104, 196, 62], [36, 116, 48]), many: [1, 11] },
  PB_BULU_FIELD = { ...PB_CALYREX_FIELD, wide: 1.15 },
  PB_BULU_MOTES = pbAuraGlitter([150, 240, 96]);
const PB_TAPU_BULU_POWER = {
  behind(ctx, f, now, shown, glow) {
    pbDrawAuraTerrain(ctx, f, shown, [[70, 190, 70], [120, 226, 90], [220, 255, 170]]); // prettier-ignore
    pbDrawAuraMeadow(ctx, f, shown, false, PB_BULU_FIELD);
    pbAuraLight(ctx, f, shown.power, glow, [130, 230, 90], 0.35);
    pbDrawAuraWhirl(ctx, f, now, shown, PB_AURA_LIFE, false);
    pbDrawAuraPieces(ctx, f, shown, PB_BULU_LEAVES, false);
  },
  before(ctx, f, now, shown) {
    pbDrawAuraMeadow(ctx, f, shown, true, PB_BULU_FIELD);
    pbDrawAuraWhirl(ctx, f, now, shown, PB_AURA_LIFE, true);
    pbDrawAuraPieces(ctx, f, shown, PB_BULU_LEAVES, true);
  },
  sheds: (f, now, shown) =>
    pbAuraSheds(f, now, shown, 10, (at, u) => ({ ...pbCrystal(shown.power, at, u), stops: PB_BULU_MOTES }), 'outline'),
};

/* --------------------------------------------------------------------------------------------------------------------------- Tapu Fini */

const PB_FINI_WATER = { ...PB_AURA_WATER, many: [-1, 5], thick: [2, 5], wide: [0.55, 0.75] };
const PB_FINI_MIST = [240, 190, 240]; // (pink, as its Misty Terrain)
/** Mist lies round it, which no one sees through, and the sea it lives in whirls about it. */
const PB_TAPU_FINI_POWER = {
  behind(ctx, f, now, shown, glow) {
    pbAuraLight(ctx, f, shown.power, glow, [150, 196, 255], 0.35);
    pbDrawAuraMist(ctx, f, shown, PB_FINI_MIST, false);
    pbDrawAuraWhirl(ctx, f, now, shown, PB_FINI_WATER, false);
    pbDrawAuraPieces(ctx, f, shown, PB_SKY_BUBBLES, false);
  },
  before(ctx, f, now, shown) {
    pbDrawAuraWhirl(ctx, f, now, shown, PB_FINI_WATER, true);
    pbDrawAuraPieces(ctx, f, shown, PB_SKY_BUBBLES, true);
    pbDrawAuraMist(ctx, f, shown, PB_FINI_MIST, true);
  },
  sheds: pbAuraSprays,
};

Object.assign(PB_AURA_LOOKS, {
  '0785': PB_TAPU_KOKO_POWER,
  '0786': pbScaleLook(PB_MIND_PINK),
  '0787': PB_TAPU_BULU_POWER,
  '0788': PB_TAPU_FINI_POWER,
});
