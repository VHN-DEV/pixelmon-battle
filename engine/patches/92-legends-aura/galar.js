// Engine patch 92-legends-aura: Zacian, Zamazenta, Eternatus and Calyrex: the mist of the Slumbering Weald, the light of the sword and the
// shield, the storm of the Darkest Day, the harvests of the Crown Tundra and its ice. What is drawn for no one else, and their looks (looks.js has the others').

/** Fighter `f` as tall as it is drawn, for what is drawn round it: Zacian has the build of a small Pokémon (Tinkaton), whose bodyH ends at its chest. */
const pbAsDrawn = (f) => Object.create(f, { bodyH: { value: pbHeightPx(pbDrawnMetres(f.spec.dex)) * 0.75 } });

/** Mist on the ground round its feet, wider and higher in a move: the puffs behind it or, `isFront`, before it, one running into the other. It stays down when it leaps. */
function pbDrawAuraMist(ctx, f, { power: { k } }, rgb, isFront) {
  const px = pbWaterPixels(),
    t = f.b.frame,
    tall = f.bodyH / f.scale,
    [w, h] = [tall * pbLmLerp(0.8, 1.05, k), tall * 0.3],
    [across, down] = [Math.ceil(w + tall * 0.45), Math.ceil(h + tall * 0.6)],
    // how thick it is at each place, the puffs there added up
    thick = new Float32Array((2 * across + 2) * (2 * down + 1)),
    placeOf = (x, y) => (y + down) * (2 * across + 2) + x + across;
  for (let n = 0; n < 16; n++) {
    const [u1, u2] = [1, 2].map((i) => pbLmNoise(n * 5.7 + i * 23)),
      turn = n * 2.4 + t * 0.006,
      r = tall * pbLmLerp(0.2, 0.34, u2) * pbLmLerp(0.85, 1.25, k) * (1 + 0.15 * Math.sin(t * 0.04 + n * 1.7));
    if (Math.sin(turn) > 0 !== isFront) continue;
    const [atX, atY] = [Math.cos(turn) * w * pbLmLerp(0.35, 1, u1), Math.sin(turn) * h * 0.8 - r * 0.45];
    for (let y = Math.ceil(atY - r * 0.75); y <= atY + r * 0.75; y++)
      for (let x = Math.ceil(atX - r); x <= atX + r; x++)
        thick[placeOf(x, y)] += Math.max(0, 1 - ((x - atX) / r) ** 2 - ((y - atY) / (r * 0.75)) ** 2);
  }
  pbAddAuraCells(px, 1, across, down, (x, y) => {
    const here = thick[placeOf(x, y)];
    return here > 0.8 ? 'thick' : here > 0.35 ? 'mist' : here > 0.06 ? 'thin' : null;
  });
  ctx.save();
  ctx.translate(Math.round(f.x), Math.round(f.y));
  ctx.scale(f.scale, f.scale);
  px.draw(ctx, { thin: [rgb, 0.2], mist: [rgb, 0.36], thick: [[246, 250, 255], 0.46] }, (f.alpha ?? 1) * pbLmLerp(0.55, 1, k));
  ctx.restore();
}

/** A sheen slides over its gold, as over a blade that is turned in the light, faster in a move, when all of it shines. Turned on by pbAuraTurned. */
function pbDrawAuraSheen(ctx, f, now, shown, rgb) {
  const { bodyH: h, x } = f,
    y = f.y - f.z - h * 0.5,
    at = x + (((shown.power.turned * 0.6 + f.b.frame / 110) % 1) * 3.6 - 1.8) * h;
  ctx.save();
  ctx.beginPath();
  for (const [dx, dy] of [[0.35, -1.2], [0.65, -1.2], [-0.35, 1.2], [-0.65, 1.2]]) ctx.lineTo(at + dx * h, y + dy * h); // prettier-ignore
  ctx.clip();
  pbLightAura(ctx, f, now, shown, rgb, Math.min(1, shown.power.k * 1.6));
  ctx.restore();
  const surge = pbAuraSurge(shown.power.k);
  if (surge) pbLightAura(ctx, f, now, shown, rgb, 0.4 * surge);
}

/** Swords of light that rise round it in a move, point upwards, and circle it: those behind it or, `isFront`, before it. */
function pbDrawAuraSwords(ctx, f, { power }, light, isFront) {
  const MANY = 6,
    BLADE = 13,
    turned = pbAuraTurned(power, [0.004, 0.05], isFront),
    surge = pbAuraSurge(power.k),
    px = pbWaterPixels();
  if (!surge) return;
  pbAtAuraMiddle(ctx, f, (tall) => {
    for (let n = 0; n < MANY; n++) {
      const turn = (n / MANY) * Math.PI * 2 + turned,
        depth = Math.sin(turn);
      if (depth > 0 !== isFront) continue;
      const x = Math.round(Math.cos(turn) * tall * 0.85),
        top = Math.round(depth * tall * 0.27 - BLADE * 0.7 + (1 - surge) * 14 + Math.sin(f.b.frame * 0.06 + n * 1.9) * 1.3);
      for (let row = 0; row < BLADE; row++) {
        const half = row < 2 ? 0 : 1;
        px.add('halo', x - half - 1, top + row, 2 * half + 3);
        for (const side of [-half, half]) if (side) px.add('edge', x + side, top + row);
        px.add('core', x, top + row);
      }
      px.add('gold', x - 3, top + BLADE, 7);
      for (const row of [1, 2, 3]) px.add('gold', x, top + BLADE + row);
    }
    const shades = { halo: [light, 0.35], edge: [light, 0.95], core: [[255, 255, 255], 1], gold: [[255, 212, 96], 1] };
    px.draw(ctx, shades, (f.alpha ?? 1) * surge);
  });
}

/** A great shield of light behind it, faint at rest; it swells and shines in a move. `shades`: from its rim inwards. */
function pbDrawAuraCrest(ctx, f, { power: { k } }, { rim, band, field, star }) {
  const px = pbWaterPixels();
  pbAtAuraMiddle(ctx, f, (tall) => {
    const h = tall * pbLmLerp(0.68, 0.9, k) * (1 + 0.015 * Math.sin(f.b.frame * 0.12)),
      w = h * 0.86,
      // its sides run straight down to its shoulders, then in two arcs to the point at its foot
      shoulders = -0.25 * h,
      drop = h - shoulders,
      r = (w * w + drop * drop) / (2 * w),
      /** How far (x, y) is inside its edge, px. */
      depthAt = (x, y) =>
        Math.min(y < shoulders ? w - x : r - Math.hypot(x + r - w, y - shoulders), y + h * (0.86 + 0.1 * Math.cos((x / w) * Math.PI))),
      isRay = (x, y, long, wide) => (x / (long * h)) ** 0.6 + (y / (wide * h)) ** 0.6 < 1,
      sheen = (((f.b.frame / 70) % 1) * 4 - 2) * w;
    pbAddAuraCells(px, 1, w, h, (x, y) => {
      const [side, high] = [Math.abs(x), Math.abs(y + 0.1 * h)],
        depth = depthAt(side, y);
      if (depth < 0) return null;
      if (depth < 1.6 || (depth > 5 && depth < 6.2)) return 'rim';
      if (depth <= 5) return 'band';
      if (isRay(side, high, 0.12, 0.55) || isRay(side, high, 0.46, 0.13)) return 'star';
      return Math.abs(x + y * 0.6 - sheen) < 0.14 * w ? 'sheen' : 'field';
    });
    px.draw(ctx, { field, sheen: [[255, 255, 255], 0.4], band, star, rim }, (f.alpha ?? 1) * pbLmLerp(-0.3, 0.95, k));
  });
}

/** The clouds of a storm 2.2 across before they are wound up: the shade of each cell of a square, SIDE cells a side. The same for all, made once. */
const PB_STORM = { SIDE: 256, REACH: 1.1, clouds: null };
function pbStormClouds() {
  const { SIDE, REACH } = PB_STORM,
    shadeAt = (x, y) => {
      const billow = pbFireNoise(x * 4 + 60, y * 4 + 60),
        puff = pbFireNoise(x * 10 + 90, y * 10 + 90),
        thick = 1.05 - Math.hypot(x, y) + 0.9 * (billow * 0.6 + puff * 0.4 - 0.5),
        cleft = Math.abs(billow - 0.5) + 0.12 * puff;
      if (thick < 0.28) return thick < 0.16 ? null : 'haze';
      return cleft < 0.075 ? 'glow' : cleft < 0.12 ? 'ember' : puff > 0.56 ? 'lit' : 'cloud';
    },
    at = (i) => (i / SIDE - 0.5) * 2 * REACH;
  return (PB_STORM.clouds ||= Array.from({ length: SIDE * SIDE }, (_, i) => shadeAt(at(i % SIDE), at(Math.floor(i / SIDE)))));
}

/** The storm of the Darkest Day over its head: black clouds that turn, red light in the clefts between them, wider and faster in a move. `over`: so far above its middle, of its height; `cell`: px. */
function pbDrawAuraStorm(ctx, f, { power }, { wide = 1, over = 0.5, cell = 1 } = {}) {
  const { k } = power,
    { SIDE, REACH } = PB_STORM,
    clouds = pbStormClouds(),
    px = pbWaterPixels(),
    turned = pbAuraTurned(power, [0.01, 0.04], false),
    // how far they have turned from its rim (last) to its middle, which is ahead
    turns = Array.from({ length: 257 }, (_, i) => turned + 1.2 * (1 - (i / 256) * REACH)).map((turn) => [Math.cos(turn), Math.sin(turn)]),
    cellOf = (at) => Math.floor((at / REACH / 2 + 0.5) * SIDE);
  power.reach = f.bodyH * 1.15 * wide * REACH; // how far it goes to each side at its widest: the 2.5D view cuts a card as wide
  pbAtAuraMiddle(ctx, f, (tall) => {
    const w = tall * pbLmLerp(0.8, 1.15, k) * wide,
      h = w * 0.36;
    ctx.translate(0, Math.round(-tall * over));
    pbAddAuraCells(px, cell, w * REACH, h * REACH, (dx, dy) => {
      const x = dx / w,
        y = dy / h,
        far = Math.sqrt(x * x + y * y); // (Math.hypot is many times slower)
      if (far >= REACH) return null;
      const [cos, sin] = turns[Math.floor((far / REACH) * 256)];
      return clouds[cellOf(x * sin + y * cos) * SIDE + cellOf(x * cos - y * sin)];
    });
    const shades = {
      ...{ haze: [[44, 12, 34], 0.4], cloud: [[24, 9, 24], 0.86], lit: [[58, 22, 48], 0.86] },
      ...{ ember: [[128, 14, 44], 0.88], glow: [[255, 64, 92], 0.92] },
    };
    px.draw(ctx, shades, (f.alpha ?? 1) * pbLmLerp(0.4, 1, k));
  });
}

/* ----------------------------------------------------------------------------------------------------------------- Zacian and Zamazenta */

/** What it is without the sword or the shield: the mist it came out of, which whirls up in a move, tinged with its colour. */
const pbWealdLook = (rgb, shinyRgb) => {
  const winds = [rgb, shinyRgb].map((edge) => ({
      ...PB_AURA_WIND,
      ...{ many: [-5, 5], long: [1.8, 3], thick: [2, 5], wide: [0.55, 0.72], rows: [-0.2, 0.45], climbs: 12 },
      shades: { edge: [edge, 0.45], core: [[240, 248, 255], 0.7] },
    })),
    mists = [rgb, shinyRgb].map((colour) => colour.map((part) => Math.round(pbLmLerp(part, 226, 0.75)))),
    motes = [rgb, shinyRgb].map(pbAuraGlitter),
    which = (f) => (f.rkShiny ? 1 : 0);
  return {
    behind(ctx, fighter, now, shown, glow) {
      const f = pbAsDrawn(fighter);
      pbAuraLight(ctx, f, shown.power, glow, [rgb, shinyRgb][which(f)], 0.35);
      pbDrawAuraMist(ctx, f, shown, mists[which(f)], false);
      pbDrawAuraWhirl(ctx, f, now, shown, winds[which(f)], false);
    },
    before(ctx, fighter, now, shown) {
      const f = pbAsDrawn(fighter);
      pbDrawAuraMist(ctx, f, shown, mists[which(f)], true);
      pbDrawAuraWhirl(ctx, f, now, shown, winds[which(f)], true);
    },
    sheds: (f, now, shown) =>
      pbAuraSheds(
        f,
        now,
        shown,
        9,
        (at, u) => ({ ...pbCrystal(shown.power, at, u), vy: -0.2 - 0.25 * u, stops: motes[which(f)] }),
        'outline',
      ),
  };
};

const PB_CROWN_GOLD = [150, 130, 90];
/** The gold on Zacian's wings, its crown and the sword. */
const PB_ZACIAN_GOLD = ['232,147,56', '255,220,102'];
const pbSwordLight = (f) => (f.rkShiny ? [80, 220, 236] : [84, 160, 255]);
const PB_CROWNED_ZACIAN_POWER = {
  from: new Set(PB_ZACIAN_GOLD),
  behind(ctx, fighter, now, shown, glow) {
    const f = pbAsDrawn(fighter);
    pbAuraLight(ctx, f, shown.power, glow, pbSwordLight(f), 0.5);
    pbDrawAuraSwords(ctx, f, shown, pbSwordLight(f), false);
  },
  before(ctx, fighter, now, shown) {
    const f = pbAsDrawn(fighter);
    pbDrawAuraSheen(ctx, f, now, shown, PB_CROWN_GOLD);
    pbDrawAuraSwords(ctx, f, shown, pbSwordLight(f), true);
  },
  sheds: (f, now, shown) => pbAuraSheds(f, now, shown, 6, (at, u) => ({ ...pbCrystal(shown.power, at, u), stops: PB_AURA_GOLD })),
};

/** The gold of Zamazenta's shield, normal and shiny. */
const PB_ZAMAZENTA_GOLD = ['215,154,83', '255,215,78', '175,172,76', '210,208,106'];
const pbShieldLight = (gold, face) => ({ rim: [gold, 0.95], band: [face, 0.7], field: [face, 0.26], star: [gold, 0.7] });
const PB_SHIELD_LIGHT = pbShieldLight([255, 214, 96], [232, 60, 52]),
  PB_SHINY_SHIELD_LIGHT = pbShieldLight([226, 224, 122], [232, 104, 170]);
const PB_CROWNED_ZAMAZENTA_POWER = {
  from: new Set(PB_ZAMAZENTA_GOLD),
  behind(ctx, f, now, shown, glow) {
    pbAuraLight(ctx, f, shown.power, glow, f.rkShiny ? [240, 150, 196] : [255, 150, 70], 0.5);
    pbAuraTurned(shown.power, [0.004, 0.05], false); // (for the sheen)
    pbDrawAuraCrest(ctx, f, shown, f.rkShiny ? PB_SHINY_SHIELD_LIGHT : PB_SHIELD_LIGHT);
  },
  before: (ctx, f, now, shown) => pbDrawAuraSheen(ctx, f, now, shown, PB_CROWN_GOLD),
  sheds: PB_CROWNED_ZACIAN_POWER.sheds,
};

/* ----------------------------------------------------------------------------------------------------------------------------- Eternatus */

/** Galar particles, that flow into its core. */
const PB_AURA_GALAR_PARTICLES = [
  [0, [255, 70, 110], 0],
  [0.2, [255, 120, 150], 1],
  [0.7, [236, 30, 96], 0.95],
  [1, [120, 6, 60], 0.2],
];
const PB_RED_VOLTS = pbAuraVolts([255, 44, 84], [255, 224, 232]);
/** Its core and its eyes, in the red they shine in. */
const pbEternalCore = (shown) => pbAuraGemsIn(shown, [255, 48, 96]);
const PB_ETERNATUS_POWER = {
  from: new Set(['255,88,88', '207,41,52', '168,21,31']),
  gems: { colours: new Set(['250,182,219', '255,255,255']), least: 4 },
  behind(ctx, f, now, shown, glow) {
    pbDrawAuraStorm(ctx, f, shown);
    pbAuraLight(ctx, f, shown.power, glow, [255, 40, 84], 0.4);
    pbDrawAuraStrikes(ctx, f, now, shown, PB_RED_VOLTS.zap, false);
  },
  before(ctx, f, now, shown, glow) {
    pbDrawAuraGleam(ctx, f, now, shown, [110, 30, 44]);
    pbDrawAuraLights(ctx, f, now, pbEternalCore(shown), glow);
    pbDrawAuraStrikes(ctx, f, now, shown, PB_RED_VOLTS.zap, true);
  },
  sheds: (f, now, shown) => pbAuraGathers(f, now, shown, 3, PB_AURA_GALAR_PARTICLES),
};
/** Eternamax, its core overloaded: its energy tears space open round it. */
const PB_ETERNAMAX_POWER = {
  from: new Set(['255,125,180', '238,93,172', '180,0,123', '255,182,213', '255,72,164']),
  behind(ctx, f, now, shown, glow) {
    pbDrawAuraStorm(ctx, f, shown, { wide: 1.01, over: 0.485, cell: 2 });
    pbAuraLight(ctx, f, shown.power, glow, [255, 30, 90], 0.65);
    pbDrawAuraRifts(ctx, f, shown);
    pbDrawAuraStrikes(ctx, f, now, shown, PB_RED_VOLTS.zap, false);
  },
  before(ctx, f, now, shown, glow) {
    pbDrawAuraGleam(ctx, f, now, shown, [90, 34, 54]);
    pbDrawAuraBolts(ctx, f, now, shown, glow, PB_RED_VOLTS.zap);
    pbDrawAuraStrikes(ctx, f, now, shown, PB_RED_VOLTS.zap, true);
  },
  sheds: PB_ETERNATUS_POWER.sheds,
};

/* ------------------------------------------------------------------------------------------------------------------------------- Calyrex */

/** The green of its crown, the great bud on its head; its cape is as green. */
const PB_CALYREX_GREEN = new Set(['0,119,102', '0,88,75']);
/** Its crown shines bright green as it uses its power, dimly at rest. `share`: how much of its height the crown is, from the top. */
function pbDrawAuraBud(ctx, f, now, shown, glow, share) {
  const { k } = shown.power,
    high = pbHeightPx(pbDrawnMetres(f.spec.dex)),
    foot = f.y - f.z - high * (1 - share),
    lit = k ** 2.5 * (0.8 + 0.2 * Math.sin(f.b.frame * 0.08));
  ctx.save();
  ctx.beginPath();
  ctx.rect(f.x - high * 2, foot - high * 2, high * 4, high * 2);
  ctx.clip();
  pbLightAura(ctx, f, now, shown, [70, 150, 40], lit);
  ctx.restore();
  glow(ctx, f.x, foot - (high * share) / 2, high * share * pbLmLerp(0.8, 1.5, k), [120, 255, 130], 0.45 * lit * (f.alpha ?? 1));
}

/** Fields spring up under it wherever it goes, also as it floats over them. */
const PB_CALYREX_FIELD = { cell: 1, highest: Infinity };
const PB_CALYREX_LEAVES = pbAuraGlitter([130, 255, 120]);
const PB_CALYREX_POWER = {
  from: PB_CALYREX_GREEN,
  behind(ctx, f, now, shown, glow) {
    pbAuraLight(ctx, f, shown.power, glow, [120, 240, 150], 0.4);
    pbDrawAuraMeadow(ctx, f, shown, false, PB_CALYREX_FIELD);
    pbDrawAuraWhirl(ctx, f, now, shown, PB_AURA_LIFE, false);
  },
  before(ctx, f, now, shown, glow) {
    pbDrawAuraBud(ctx, f, now, shown, glow, 0.55);
    pbDrawAuraMeadow(ctx, f, shown, true, PB_CALYREX_FIELD);
    pbDrawAuraWhirl(ctx, f, now, shown, PB_AURA_LIFE, true);
  },
  sheds: (f, now, shown) =>
    pbAuraSheds(
      f,
      now,
      shown,
      9,
      (at, u) => ({ ...pbCrystal(shown.power, at, u), vy: -0.2 - 0.25 * u, stops: PB_CALYREX_LEAVES }),
      'outline',
    ),
};

/** In a move the cold of Glastrier freezes to lances behind it, a fan of them, points outwards, the middle one first. */
function pbDrawAuraLances(ctx, f, { power: { k } }) {
  const MANY = 5,
    STEP = 0.7, // px: the widest that leaves no hole in one that leans
    grown = pbAuraSurge(k),
    px = pbWaterPixels();
  if (!grown) return;
  pbAtAuraMiddle(ctx, f, (tall) => {
    for (let n = 0; n < MANY; n++) {
      const off = (2 * n) / (MANY - 1) - 1,
        turn = -Math.PI / 2 + off * 0.95,
        [cos, sin] = [Math.cos(turn), Math.sin(turn)],
        long = tall * pbLmLerp(0.84, 0.6, Math.abs(off)) * Math.min(1, Math.max(0, grown * 1.8 - 0.8 * Math.abs(off))),
        from = tall * (0.5 + 0.025 * Math.sin(f.b.frame * 0.08 + n * 1.9));
      for (let along = 0; along <= long; along += STEP) {
        const u = along / long,
          w = tall * 0.055 * (u < 0.15 ? u / 0.15 : (1 - u) / 0.85);
        for (let across = -w - 1; across <= w + 1; across += STEP)
          px.add(
            Math.abs(across) > w ? 'edge' : across < -0.3 * w ? 'light' : across < 0.4 * w ? 'mid' : 'dark',
            Math.round(cos * (from + along) - sin * across),
            Math.round(sin * (from + along) + cos * across),
          );
      }
    }
    const shades = { edge: [[70, 121, 183], 0.9], dark: [[140, 172, 221], 1], mid: [[196, 222, 255], 1], light: [[255, 255, 255], 1] };
    px.draw(ctx, shades, f.alpha ?? 1);
  });
}

/** On Glastrier: the cold off its mask, its mane and its hooves, and a blizzard in a move. */
const PB_ICE_RIDER_POWER = {
  from: new Set(['140,172,221', '187,210,255', '70,121,183']),
  gleams: PB_CALYREX_GREEN,
  behind(ctx, f, now, shown, glow) {
    pbDrawAuraFrost(ctx, f, shown, 1);
    pbAuraLight(ctx, f, shown.power, glow, [150, 214, 255], 0.3);
    pbDrawAuraLances(ctx, f, shown);
    pbDrawAuraStream(ctx, f, now, shown, PB_AURA_COLD, { up: 1, length: [24, 32], hot: [0.5, 0.9], pace: 0.4, sway: 4, rough: 2 });
    pbDrawAuraWhirl(ctx, f, now, shown, PB_AURA_SNOW, false);
  },
  before(ctx, f, now, shown, glow) {
    pbDrawAuraBud(ctx, f, now, shown, glow, 0.36);
    pbDrawAuraWhirl(ctx, f, now, shown, PB_AURA_SNOW, true);
  },
  sheds: (f, now, shown) => pbAuraSnow(f, now, shown, 6),
};

/** The shiny one's mane is red, and so it burns. */
const PB_AURA_RED_SHADOW = pbAuraShades([[[28, 6, 18], 0.4], [[74, 14, 44], 0.65], [[134, 34, 78], 0.75], [[200, 66, 116], 0.8], [[240, 122, 164], 0.85], [[255, 198, 218], 0.9]]); // prettier-ignore
/** On Spectrier: the dark flames of its mane, its tail and its hooves blow back over it, and burn high in a move. */
const PB_SHADOW_RIDER_POWER = {
  from: new Set(['124,91,207', '135,118,228', '217,164,227', '208,90,130', '184,98,179']),
  gleams: PB_CALYREX_GREEN,
  behind(ctx, f, now, shown, glow) {
    pbAuraLight(ctx, f, shown.power, glow, f.rkShiny ? [226, 84, 140] : [130, 84, 236], 0.45);
    const shades = f.rkShiny ? PB_AURA_RED_SHADOW : PB_AURA_SHADOW;
    pbDrawAuraStream(ctx, f, now, shown, shades, { up: -1, wind: 0.6, length: [14, 34], hot: [0.6, 1], pace: 0.8, sway: 5 });
  },
  before(ctx, f, now, shown, glow) {
    pbDrawAuraBud(ctx, f, now, shown, glow, 0.36);
  },
  sheds: (f, now, shown) =>
    pbAuraSheds(f, now, shown, 6, (at, u) => ({ ...pbCrystal(shown.power, at, u), vy: -0.3 - 0.3 * u, stops: PB_AURA_GLOOM })),
};

Object.assign(PB_AURA_LOOKS, {
  '0888': pbWealdLook([96, 164, 236], [96, 224, 236]),
  '0888-0001': PB_CROWNED_ZACIAN_POWER,
  '0889': pbWealdLook([236, 92, 84], [240, 128, 190]),
  '0889-0001': PB_CROWNED_ZAMAZENTA_POWER,
  '0890': PB_ETERNATUS_POWER,
  '0890-0001': PB_ETERNAMAX_POWER,
  '0898': PB_CALYREX_POWER,
  '0898-0001': PB_ICE_RIDER_POWER,
  '0898-0002': PB_SHADOW_RIDER_POWER,
});
