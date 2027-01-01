// Engine patch 92-legends-aura: Solgaleo, Lunala and Necrozma, whose power is the light of the sun, that of the moon, and the light it takes
// from both. What is drawn for no one else, and their looks (looks.js has the others').

/** Fills so much round (0, 0) with cells of `size` px, each in the shade `shadeAt` gives its place, if any; those side by side are one run. */
function pbAddAuraCells(px, size, w, h, shadeAt) {
  const [across, down] = [Math.ceil(w / size), Math.ceil(h / size)];
  for (let y = -down; y <= down; y++) {
    let [shade, from] = [null, 0];
    for (let x = -across; x <= across + 1; x++) {
      const next = x > across ? null : shadeAt(x * size, y * size);
      if (next === shade) continue;
      if (shade) for (let row = 0; row < size; row++) px.add(shade, from * size, y * size + row, (x - from) * size);
      [shade, from] = [next, x];
    }
  }
}

/** The corona of a sun behind it, its tongues licking out all round; in an eclipse the sun itself is black. `shades`: from its rim outwards, and `disc`, what it is filled with; `cell`: px of
 *  its sprite, if not those its height gives it. */
function pbDrawAuraCorona(ctx, f, { power: { k } }, { rim, inner, outer, tips, disc, cell }) {
  const WAYS = 256,
    px = pbWaterPixels(),
    t = f.b.frame * 0.02;
  pbAtAuraMiddle(ctx, f, (tall) => {
    const r = tall * pbLmLerp(0.5, 0.62, k),
      // each way round: how long its tongues are, and how far they bend aside
      tongues = Array.from({ length: WAYS }, (_, i) => {
        const turn = (i / WAYS) * Math.PI * 2,
          [cos, sin] = [Math.cos(turn), Math.sin(turn)],
          // (broad tongues and narrow ones on them, that flow outwards)
          licks = pbFireNoise(cos * 2.4 + 60 + t, sin * 2.4 + 60) * 0.6 + pbFireNoise(cos * 6 + 90, sin * 6 + 90 + t * 2) * 0.4;
        return {
          long: tall * pbLmLerp(0.1, 0.4, k) * (0.25 + 1.1 * licks * licks),
          bend: 2 * (pbFireNoise(cos * 1.2 + 30, sin * 1.2 + 30 + t) - 0.5),
        };
      }),
      tongueAt = (turn) => tongues[Math.floor((turn / (Math.PI * 2) + 2) * WAYS) % WAYS],
      reach = r + Math.max(...tongues.map(({ long }) => long));
    // (the pixels of a tall sprite are small)
    pbAddAuraCells(px, cell ?? (tall > 60 ? 2 : 1), reach, reach, (x, y) => {
      const d = Math.hypot(x, y) - r;
      if (d < 0) return 'disc';
      if (d > reach - r) return null;
      const turn = Math.atan2(y, x),
        u = d / tongueAt(turn + (tongueAt(turn).bend * d) / r).long;
      return d < 1.8 ? 'rim' : u < 0.4 ? 'inner' : u < 0.75 ? 'outer' : u < 1 ? 'tips' : null;
    });
    px.draw(ctx, { disc, tips, outer, inner, rim }, (f.alpha ?? 1) * pbLmLerp(0.1, 1, k));
  });
}

/** Night falls round it, a patch of sky with so many `stars`, darker and wider in a move; its edge drifts like smoke. */
function pbDrawAuraNight(ctx, f, { power: { k } }, stars = 26) {
  const CELL = 2,
    BANDS = ['dusk', 'evening', 'night'],
    px = pbWaterPixels(),
    drift = f.b.frame / 40;
  pbAtAuraMiddle(ctx, f, (tall) => {
    const [w, h] = [tall * pbLmLerp(0.9, 1.45, k), tall * pbLmLerp(0.65, 1.05, k)];
    pbAddAuraCells(px, CELL, w, h, (x, y) => {
      const dark = 1 - Math.hypot(x / w, y / h) + 0.4 * (pbFireNoise(x / 12 + 60 + drift, y / 10 + 60) - 0.5),
        odd = ((x + y) / CELL) & 1; // (every other cell a little lighter: the bands run into each other)
      return BANDS[Math.min(2, Math.floor((dark - odd * 0.04) / 0.17) - 1)] ?? null;
    });
    for (let n = 0; n < stars; n++) {
      const [turn, far] = [pbLmNoise(n * 7.3 + 31) * Math.PI * 2, 0.75 * Math.sqrt(pbLmNoise(n * 7.3 + 62))],
        [x, y] = [Math.round(Math.cos(turn) * w * far), Math.round(Math.sin(turn) * h * far)],
        bright = Math.sin(f.b.frame * 0.05 + n * 2.4);
      if (bright < -0.4) continue;
      px.add('star', x, y);
      if (bright > 0.7 && n % 3 === 0) for (const d of [-1, 1]) (px.add('ray', x + d, y), px.add('ray', x, y + d));
    }
    const shades = {
      ...{ dusk: [[30, 22, 72], 0.2], evening: [[20, 16, 58], 0.42], night: [[12, 10, 42], 0.62] },
      ...{ ray: [[176, 196, 255], 0.7], star: [[255, 255, 255], 1] },
    };
    px.draw(ctx, shades, (f.alpha ?? 1) * pbLmLerp(0.3, 1, k));
  });
}

/** A moon behind it: a crescent at rest that waxes with its power, full in a move. `shades`: its light part, its seas and its dark side. */
function pbDrawAuraMoon(ctx, f, { power: { k } }, { light, seas, dark }) {
  const px = pbWaterPixels(),
    full = Math.max(0, Math.min(1, pbLmLerp(-0.55, 1.05, k)));
  pbAtAuraMiddle(ctx, f, (tall) => {
    const r = tall * 0.56,
      top = -tall * 0.22;
    for (let dy = -Math.floor(r); dy <= r; dy++) {
      const half = Math.sqrt(r * r - dy * dy),
        edge = Math.round(half * (1 - 2 * full)), // from here on to the right it is lit
        [left, right] = [Math.round(-half), Math.round(half)];
      px.add('dark', left, Math.round(top + dy), edge - left);
      for (let x = edge; x <= right; x++)
        px.add(pbFireNoise(x / 9 + 50, dy / 8 + 50) > 0.62 && right - x > 2 ? 'seas' : 'light', x, Math.round(top + dy));
    }
    px.draw(ctx, { dark: [dark, 0.35], light: [light, 0.9], seas: [seas, 0.9] }, (f.alpha ?? 1) * pbLmLerp(0.3, 1, k));
  });
}

/** The colours white light breaks into. */
const PB_SPECTRUM = [[255, 70, 70], [255, 160, 50], [255, 236, 80], [80, 225, 110], [70, 190, 255], [90, 110, 255], [190, 90, 255]]; // prettier-ignore

/** Light breaks in its crystals: fans of all the colours shine out of it, each swinging round a little before it dies; `many` at no power and at full. */
function pbDrawAuraSpectrum(ctx, f, { power: { k } }, many) {
  pbAtAuraMiddle(ctx, f, (tall) => {
    const reach = tall * pbLmLerp(0.8, 1.35, k),
      lights = PB_SPECTRUM.map((rgb) => {
        const light = ctx.createRadialGradient(0, 0, 0, 0, 0, reach);
        for (const [at, a] of [[0, 0.9], [0.5, 0.6], [1, 0]]) light.addColorStop(at, `rgba(${rgb},${a})`); // prettier-ignore
        return light;
      });
    for (let n = 0; n < pbLmLerp(...many, k); n++) {
      const beat = f.b.frame / 80 + n * 0.37,
        turn = (n * 0.382 + 0.3 * pbLmNoise(Math.floor(beat) * 3.1 + n * 17)) * Math.PI * 2 + (beat % 1) * 0.5,
        wide = 0.34 + 0.2 * pbLmNoise(Math.floor(beat) * 5.3 + n);
      ctx.globalAlpha = (f.alpha ?? 1) * pbLmLerp(0.4, 0.9, k) * Math.sin(Math.PI * (beat % 1));
      for (const [i, light] of lights.entries()) {
        ctx.fillStyle = light;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        for (const side of [i, i + 1]) {
          const a = turn + (side / lights.length - 0.5) * wide;
          ctx.lineTo(Math.cos(a) * reach, Math.sin(a) * reach);
        }
        ctx.fill();
      }
    }
  });
}

/* ---------------------------------------------------------------------------------------------------------------------------- Solgaleo */

const PB_BRIGHT_SUN = {
  ...{ rim: [[255, 240, 170], 0.7], inner: [[255, 224, 110], 0.7], outer: [[255, 172, 48], 0.6], tips: [[250, 112, 28], 0.4] },
  disc: [[255, 226, 130], 0.3],
};
const PB_SOLGALEO_POWER = {
  from: new Set(['186,114,14', '255,171,40', '254,222,112', '191,55,8']), // (the crystals of its mane, its paws and its tail)
  behind(ctx, f, now, shown, glow) {
    pbAuraLight(ctx, f, shown.power, glow, [255, 208, 96], 0.6);
    pbDrawAuraCorona(ctx, f, shown, PB_BRIGHT_SUN);
  },
  gems: { colours: new Set(['1,159,254', '126,185,231']), least: 2 },
  before(ctx, f, now, shown) {
    pbDrawAuraGleam(ctx, f, now, shown, [130, 84, 20]);
    pbDrawAuraGems(ctx, f, now, shown, [70, 180, 255]);
  },
  sheds: (f, now, shown) =>
    pbAuraSheds(f, now, shown, 5, (at, u) => ({ ...pbCrystal(shown.power, at, u), vy: -0.3 - 0.3 * u, stops: PB_AURA_GOLD }), 'outline'),
};

/* ------------------------------------------------------------------------------------------------------------------------------ Lunala */

/** Light, as it is taken. */
const PB_AURA_LIGHT_TAKEN = [
  [0, [255, 244, 200], 0],
  [0.2, [255, 250, 220], 1],
  [0.6, [190, 214, 255], 0.9],
  [1, [96, 90, 220], 0.2],
];
const PB_MOON = { light: [232, 240, 255], seas: [186, 204, 240], dark: [64, 70, 130] },
  PB_RED_MOON = { light: [255, 206, 214], seas: [236, 150, 170], dark: [96, 24, 52] }; // the shiny's
const PB_LUNALA_POWER = {
  // The inside of its wings; the lighter two of each are lit up, in the full moon phase it attacks in.
  from: new Set(['64,20,134', '99,29,157', '128,47,179', '124,216,237', '59,139,216', '161,18,55', '188,22,65', '218,26,75', '255,161,212', '237,99,175']), // prettier-ignore
  behind(ctx, f, now, shown, glow) {
    pbDrawAuraNight(ctx, f, shown);
    pbDrawAuraMoon(ctx, f, shown, f.rkShiny ? PB_RED_MOON : PB_MOON);
    pbAuraLight(ctx, f, shown.power, glow, f.rkShiny ? [255, 130, 170] : [150, 200, 255], 0.35);
  },
  before: (ctx, f, now, shown) => pbDrawAuraGleam(ctx, f, now, shown, f.rkShiny ? [90, 60, 80] : [44, 78, 78]),
  sheds: (f, now, shown) => pbAuraGathers(f, now, shown, 4, PB_AURA_LIGHT_TAKEN),
};

/* ---------------------------------------------------------------------------------------------------------------------------- Necrozma */

const PB_NECROZMA_POWER = {
  behind(ctx, f, now, shown) {
    pbDrawAuraNight(ctx, f, shown, 0);
    pbDrawAuraSpectrum(ctx, f, shown, [-1, 5]);
  },
  sheds: (f, now, shown) => pbAuraGathers(f, now, shown, 3, PB_AURA_LIGHT_TAKEN),
};

/** Black light, that has an edge of the light it was. */
const pbBlackLight = (edge, glow) => pbAuraShades([[edge, 0.3], [glow, 0.6], [[30, 26, 40], 0.75], [[14, 12, 22], 0.85], [[6, 5, 12], 0.9], [[44, 38, 60], 0.9]]); // prettier-ignore
/** Its black armour on the two, normal and shiny. */
const PB_NECROZMA_ARMOUR = new Set(['41,50,51', '67,75,81', '27,32,33', '25,28,76', '38,42,111', '10,11,36', '65,72,190']);
/** Necrozma on the one whose light it takes. `eclipse`: what is behind it; `black`: the light it burns with; `light`: the other's, on it and round it. */
const pbTakerLook = (eclipse, black, light) => ({
  from: PB_NECROZMA_ARMOUR,
  behind(ctx, f, now, shown, glow) {
    pbAuraLight(ctx, f, shown.power, glow, light, 0.45);
    pbDrawAuraCorona(ctx, f, shown, eclipse);
    pbDrawAuraStream(ctx, f, now, shown, black, { up: -1, wind: 0.5, length: [12, 19], hot: [0.3, 0.9], pace: 0.5, sway: 5 });
  },
  sheds: (f, now, shown) => pbAuraGathers(f, now, shown, 4, PB_AURA_LIGHT_TAKEN),
});
const PB_BLACK_SUN = { ...PB_BRIGHT_SUN, rim: [[255, 252, 224], 1], disc: [[14, 10, 18], 0.8] },
  PB_BLACK_MOON = {
    ...{ rim: [[236, 248, 255], 1], inner: [[150, 206, 255], 0.75], outer: [[84, 140, 246], 0.55], tips: [[70, 70, 210], 0.4] },
    disc: [[12, 12, 34], 0.8],
  };

/** Ultra Necrozma's light, and the shiny one's. */
const pbRadiance = (rgb, pale) => ({
  sun: { rim: [pale, 0.6], inner: [pale, 0.6], outer: [rgb, 0.45], tips: [rgb, 0.25], disc: [pale, 0.4] },
  glitter: pbAuraGlitter(rgb),
  rgb,
});
const PB_ULTRA_LIGHT = pbRadiance([255, 196, 64], [255, 236, 160]),
  PB_SHINY_ULTRA_LIGHT = pbRadiance([120, 200, 255], [214, 242, 255]);
const pbUltraLight = (f) => (f.rkShiny ? PB_SHINY_ULTRA_LIGHT : PB_ULTRA_LIGHT);
const PB_ULTRA_NECROZMA_POWER = {
  behind(ctx, f, now, shown, glow) {
    const { sun, rgb } = pbUltraLight(f);
    pbAuraLight(ctx, f, shown.power, glow, rgb, 0.65);
    pbDrawAuraCorona(ctx, f, shown, sun);
    pbDrawAuraSpectrum(ctx, f, shown, [0, 7]);
  },
  sheds: (f, now, shown) =>
    pbAuraSheds(
      f,
      now,
      shown,
      4,
      (at, u) => ({ ...pbCrystal(shown.power, at, u), vy: -0.3 - 0.3 * u, stops: pbUltraLight(f).glitter }),
      'outline',
    ),
};

Object.assign(PB_AURA_LOOKS, {
  '0791': PB_SOLGALEO_POWER,
  '0792': PB_LUNALA_POWER,
  '0800': PB_NECROZMA_POWER,
  '0800-0001': pbTakerLook(PB_BLACK_SUN, pbBlackLight([255, 196, 70], [226, 130, 30]), [255, 200, 90]),
  '0800-0002': pbTakerLook(PB_BLACK_MOON, pbBlackLight([130, 200, 255], [60, 110, 230]), [120, 180, 255]),
  '0800-0003': PB_ULTRA_NECROZMA_POWER,
});
