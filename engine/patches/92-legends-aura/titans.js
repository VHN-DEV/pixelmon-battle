// Engine patch 92-legends-aura: the five titans Regigigas made: Regirock, Regice, Registeel, Regieleki and Regidrago, of stone, ice, steel,
// electricity and dragon energy. The dots they have for a face light up as they use their power. What is drawn for no one else, and their
// looks (looks.js has the others').

/** The dots of its face, 1 px each, glow in `rgb`, dimly at rest, and run white one after the other in a move. They are the look's `gleams`. */
function pbDrawTitanDots(ctx, f, now, shown, rgb) {
  const { frame, row, power } = shown,
    surge = pbAuraSurge(power.k),
    px = pbWaterPixels();
  frame.dots ||= [...frame.shine.keys()].filter((at) => frame.shine[at] === 1).map((at) => [(at % frame.w) - PB_AURA.pad, Math.floor(at / frame.w) - PB_AURA.pad]); // prettier-ignore
  pbLightAura(ctx, f, now, shown, rgb, pbLmLerp(0.5 * power.k, 0.5, surge) * (0.8 + 0.2 * Math.sin(f.b.frame * 0.07)));
  if (!surge) return;
  for (const [n, [x, y]] of frame.dots.entries()) if (Math.sin(f.b.frame * 0.16 - n * 0.9) > -0.3) px.add('dot', x, y);
  pbOnSprite(ctx, now, row, () => px.draw(ctx, { dot: [rgb.map((part) => pbLmLerp(part, 255, 0.4)), 1] }, surge * (f.alpha ?? 1)));
}

/** The same frame, to light up all of the body on it, not its `gleams`. */
const pbAuraWhole = (shown) => ({ ...shown, frame: (shown.frame.whole ||= { ...shown.frame, shine: undefined, lit: null }) });

/* ---------------------------------------------------------------------------------------------------------------------------- Regirock */

/** Stones like those its body is made of, grey (the shiny one's brown) and orange: it mends itself with such. `clay`: three shades. */
const pbTitanStones = ([light, mid, dark]) => ({
  ...PB_AURA_RUBBLE,
  pictures: PB_AURA_RUBBLE.pictures.flatMap((rows) => [rows, rows.map((row) => row.replace(/[lmd]/g, (part) => part.toUpperCase()))]),
  shades: {
    ...{ e: [[30, 24, 24], 0.9], l: [light, 1], m: [mid, 1], d: [dark, 1] },
    ...{ L: [[223, 175, 103], 1], M: [[223, 119, 31], 1], D: [[167, 95, 31], 1] },
  },
  ...{ many: [-1, 11], wide: [0.68, 1.05], high: [-0.35, 0.5], fast: [0.008, 0.05] },
});
const pbRegirockLook = (clay) => {
  const stones = pbTitanStones(clay);
  return {
    behind(ctx, f, now, shown, glow) {
      pbDrawAuraCracks(ctx, f, shown, [255, 150, 60], 2);
      pbAuraLight(ctx, f, shown.power, glow, [255, 170, 90], 0.35);
      pbDrawAuraPieces(ctx, f, shown, stones, false);
    },
    before(ctx, f, now, shown) {
      pbDrawTitanDots(ctx, f, now, shown, [255, 120, 40]);
      pbDrawAuraPieces(ctx, f, shown, stones, true);
    },
    sheds: (f, now, shown) => pbAuraDust(f, now, shown, 7),
  };
};
const PB_REGIROCK_POWER = {
  gleams: new Set(['255,135,95', '247,115,57', '255,151,71']), // normal, shiny, the Altcolor's
  ...pbByShine(
    pbRegirockLook([[215, 223, 223], [175, 183, 191], [127, 143, 151]]), // prettier-ignore
    pbRegirockLook([[189, 139, 98], [156, 106, 82], [106, 57, 24]]), // prettier-ignore
  ),
};

/* ------------------------------------------------------------------------------------------------------------------------------ Regice */

/** The air round it is 200 degrees below zero: it lies round it as mist, the ground freezes, and pillars of ice grow in a move. */
const PB_REGICE_POWER = {
  gleams: new Set(['223,175,103', '255,231,159']),
  behind(ctx, f, now, shown, glow) {
    pbDrawAuraFrost(ctx, f, shown, 2);
    pbAuraLight(ctx, f, shown.power, glow, [150, 214, 255], 0.35);
    pbDrawAuraMist(ctx, f, shown, PB_REGICE_MIST, false);
    pbDrawAuraSpikes(ctx, f, shown, false, 2);
    pbDrawAuraWhirl(ctx, f, now, shown, PB_REGICE_SNOW, false);
  },
  before(ctx, f, now, shown) {
    pbDrawTitanDots(ctx, f, now, shown, [255, 206, 70]);
    pbDrawAuraWhirl(ctx, f, now, shown, PB_REGICE_SNOW, true);
    pbDrawAuraSpikes(ctx, f, shown, true, 2);
    pbDrawAuraMist(ctx, f, shown, PB_REGICE_MIST, true);
  },
  sheds: (f, now, shown) => pbAuraSnow(f, now, shown, 6),
};
const PB_REGICE_MIST = [206, 234, 255];
const PB_REGICE_SNOW = { ...PB_AURA_SNOW, thick: [1, 3], climbs: 7 };

/* --------------------------------------------------------------------------------------------------------------------------- Registeel */

/** Steel harder than any other, polished by the weight of the earth: a sheen slides over it, and in a move it draws light to it and flashes. */
const PB_STEEL_LIGHT = [[0, [255, 255, 255], 0], [0.3, [226, 238, 250], 1], [1, [255, 255, 255], 0.9]], // prettier-ignore
  PB_STEEL_GLITTER = pbAuraGlitter([190, 214, 236]);
const PB_REGISTEEL_POWER = {
  gleams: new Set(['255,135,95', '255,111,87']),
  reach: 0,
  behind(ctx, f, now, shown, glow) {
    const surge = pbAuraSurge(shown.power.k);
    pbAuraTurned(shown.power, [0.004, 0.05], false); // (for the sheen)
    pbAuraLight(ctx, f, shown.power, glow, [200, 222, 245], 0.45);
    if (surge) pbDrawAuraRays(ctx, f, { power: { k: surge } }, [214, 230, 250]);
  },
  before(ctx, f, now, shown) {
    pbDrawAuraSheen(ctx, f, now, pbAuraWhole(shown), [88, 100, 112]);
    pbDrawTitanDots(ctx, f, now, shown, [255, 84, 50]);
  },
  sheds(f, now, shown) {
    pbAuraSheds(f, now, shown, 11, (at, u) => ({ ...pbCrystal(shown.power, at, u), vy: 0.05, shape: 'star', stops: PB_STEEL_GLITTER }), 'outline'); // prettier-ignore
    if (pbAuraSurge(shown.power.k)) pbAuraGathers(f, now, shown, 6, PB_STEEL_LIGHT);
  },
};

/* --------------------------------------------------------------------------------------------------------------------------- Regieleki */

/** A body that is electricity, held together by the rings on it: it crackles, and leaves a track of light, for no one is as fast. */
const PB_ELEKI_VOLTS = pbAuraVolts([255, 186, 20], [255, 253, 220]);
Object.assign(PB_ELEKI_VOLTS.zap, { many: 4, often: [0.35, 0.85], spans: [6, 15], bows: 0.45, leg: 3, strays: 3 });
const PB_ELEKI_TRACK = {
  colours: [[255, 170, 20], [255, 220, 60], [255, 255, 226], [255, 220, 60], [255, 170, 20]], // prettier-ignore
  trail: { ...PB_RAINBOW.trail, ticks: 40, long: 4.5, wide: [0.7, 0.12], strong: 0.75, coarse: 2 },
};
const PB_REGIELEKI_POWER = {
  gleams: new Set(['255,161,148']),
  behind(ctx, f, now, shown, glow) {
    shown.power.reach = f.bodyH * PB_ELEKI_TRACK.trail.long; // (its card in 2.5D is as wide)
    pbDrawRainbowTrail(ctx, f, shown.power, PB_ELEKI_TRACK);
    pbAuraLight(ctx, f, shown.power, glow, [255, 206, 50], 0.5);
    pbDrawAuraField(ctx, f, shown, PB_ELEKI_VOLTS.zap.light, false);
    pbDrawAuraStrikes(ctx, f, now, shown, PB_ELEKI_VOLTS.zap, false);
  },
  before(ctx, f, now, shown, glow) {
    pbDrawTitanDots(ctx, f, now, shown, [255, 70, 50]);
    pbDrawAuraField(ctx, f, shown, PB_ELEKI_VOLTS.zap.light, true);
    pbDrawAuraBolts(ctx, f, now, shown, glow, PB_ELEKI_VOLTS.zap);
  },
  sheds(f, now, shown) {
    pbRainbowStep(f, shown.power);
    pbAuraSparks(f, now, shown, 8, PB_ELEKI_VOLTS.sparks);
  },
};

/* --------------------------------------------------------------------------------------------------------------------------- Regidrago */

/** All of it is dragon energy turned to crystal: that energy burns off it, violet and crimson, and crystals of it circle it. */
const PB_DRAGON_ENERGY = pbAuraShades([[[54, 20, 150], 0.3], [[92, 28, 200], 0.5], [[150, 34, 200], 0.65], [[226, 40, 140], 0.75], [[255, 120, 170], 0.85], [[255, 226, 236], 1]]); // prettier-ignore
const PB_DRAGON_STREAKS = [[0, [150, 90, 255], 0], [0.3, [150, 90, 255], 0.95], [1, [255, 90, 150], 1]]; // prettier-ignore
const PB_DRAGON_MOTES = pbAuraGlitter([196, 70, 230]);
const PB_DRAGON_CRYSTALS = {
  ...PB_PINK_DIAMONDS,
  shades: { w: [[255, 210, 226], 1], l: [[255, 93, 131], 1], m: [[196, 34, 84], 1], d: [[96, 16, 84], 1] },
  ...{ many: [-2, 8], wide: [0.72, 1.1] },
};
const PB_REGIDRAGO_POWER = {
  gleams: new Set(['82,178,255']),
  behind(ctx, f, now, shown, glow) {
    pbAuraLight(ctx, f, shown.power, glow, [170, 60, 230], 0.5);
    pbDrawAuraStream(ctx, f, now, shown, PB_DRAGON_ENERGY, {
      up: -1,
      length: [8, 24],
      hot: [0.3, 0.85],
      pace: 0.7,
      sway: 2.5,
      seen: [0, 1],
    });
    pbDrawAuraPieces(ctx, f, shown, PB_DRAGON_CRYSTALS, false);
  },
  before(ctx, f, now, shown) {
    pbDrawTitanDots(ctx, f, now, shown, [40, 150, 255]);
    pbDrawAuraPieces(ctx, f, shown, PB_DRAGON_CRYSTALS, true);
  },
  sheds(f, now, shown) {
    pbAuraSheds(f, now, shown, 10, (at, u) => ({ ...pbCrystal(shown.power, at, u), vy: -0.25 - 0.3 * u, stops: PB_DRAGON_MOTES }), 'outline'); // prettier-ignore
    if (pbAuraSurge(shown.power.k)) pbAuraGathers(f, now, shown, 5, PB_DRAGON_STREAKS);
  },
};

Object.assign(PB_AURA_LOOKS, {
  '0377': PB_REGIROCK_POWER,
  '0377-0001': PB_REGIROCK_POWER,
  '0378': PB_REGICE_POWER,
  '0378-0001': PB_REGICE_POWER,
  '0379': PB_REGISTEEL_POWER,
  '0379-0001': PB_REGISTEEL_POWER,
  '0894': PB_REGIELEKI_POWER,
  '0895': PB_REGIDRAGO_POWER,
});
