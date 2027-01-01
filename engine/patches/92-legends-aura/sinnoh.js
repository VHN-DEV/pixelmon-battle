// Engine patch 92-legends-aura: Heatran, whose blood boils like magma, and the two of the moon: Cresselia, the crescent, and Darkrai, the new
// moon. What is drawn for no one else, and their looks (looks.js has the others').

/* ----------------------------------------------------------------------------------------------------------------------------- Heatran */

/**
 * The ground melts under its feet: glowing seams between plates of crust, and in a move a pool of magma in the middle. Looks only: lava that
 * hurts is Groudon's (lava.js). `cell`: px of the arena.
 */
function pbDrawAuraMagma(ctx, f, { power }, cell) {
  const heat = pbAuraSurge(power.k),
    t = f.b.frame,
    seams = (power.seams ||= new Map()); // (they stay where they are: worked out once for each cell)
  if (f.z > 4) return;
  if (seams.size > 20000) seams.clear();
  pbDrawAuraGround(ctx, f, power, {
    cell,
    reach: [0.9, 1.75],
    shadeAt(x, y, near) {
      const at = y * 4096 + x;
      if (!seams.has(at)) seams.set(at, pbFloorAt(f.b, x * cell, y * cell) ? [pbCrackAt(x, y), -0.4 * pbFireNoise(x / 5 + 400, y / 3 + 400)] : [0, -Infinity]); // prettier-ignore
      const [seam, uneven] = seams.get(at),
        far = near + uneven,
        flows = 0.3 * (pbFireNoise(x / 4 + 300 + t * 0.012, y / 2.5 + 300) - 0.5),
        melts = far + flows - pbLmLerp(0.7, 0.28, heat); // over 0: molten
      if (far < 0.06) return null;
      if (melts > 0) {
        const glows = pbFireNoise(x / 6 + 700 - t * 0.02, y / 2.2 + 700) + 0.6 * melts; // (streams of it, some hotter than others)
        return glows > 1 ? 'white' : glows > 0.68 ? 'gold' : glows > 0.38 ? 'hot' : 'red';
      }
      if (seam < 0.3 + 1.1 * far) return far + flows > 0.42 ? 'gold' : far + flows > 0.24 ? 'hot' : 'red';
      return far > 0.14 ? 'crust' : 'singed';
    },
    shades: {
      ...{ singed: [[60, 40, 36], 0.3], crust: [[46, 30, 30], 0.72], red: [[190, 44, 14], 0.85], hot: [[240, 104, 22], 0.95] },
      ...{ gold: [[255, 178, 52], 1], white: [[255, 238, 160], 1] },
    },
  });
}

/** `from`: where magma shows on its body, on every sheet. */
const pbMagmaLook = (from, cell, every) => ({
  from: new Set(from),
  behind(ctx, f, now, shown, glow) {
    pbDrawAuraMagma(ctx, f, shown, cell);
    pbAuraLight(ctx, f, shown.power, glow, PB_FIRE_GLOW, 0.4);
    pbDrawAuraStream(ctx, f, now, shown, PB_AURA_VOLCANO, { up: -1, wind: 0.3, length: [20, 30], hot: [0.05, 1], pace: 0.45, sway: 3 });
  },
  before: (ctx, f, now, shown) => pbDrawAuraGleam(ctx, f, now, shown, [170, 66, 10]),
  sheds(f, now, shown) {
    pbAuraSheds(f, now, shown, 2 * every, (at, u) => pbEmber(PB_AURA_EMBERS, shown.power, at, u));
    pbLavaSparks(every)(f, now, shown);
  },
});
/** The spots on it: normal, shiny, Altcolor. And Mega Heatran's mouth, feet and veins: normal, shiny. */
const PB_HEATRAN_MAGMA = ['231,143,39', '247,183,31', '239,151,36', '255,181,79', '211,136,74', '247,226,107'],
  PB_MEGA_HEATRAN_MAGMA = ['205,55,45', '253,83,53', '255,161,65', '255,219,76', '255,255,101', '212,62,37', '255,98,51'];

/* --------------------------------------------------------------------------------------------------------------------------- Cresselia */

/** A crescent moon behind it, its horns up to the right; brighter in a move. */
function pbDrawAuraCrescent(ctx, f, { power: { k } }, { light, seas }) {
  const px = pbWaterPixels();
  pbAtAuraMiddle(ctx, f, (tall) => {
    const r = tall * pbLmLerp(1, 1.2, k);
    pbAddAuraCells(px, 1, r, r, (x, y) => {
      const edge = r - Math.hypot(x, y),
        inner = Math.hypot(x - r * 0.3, y + r * 0.28) - r * 0.84; // how far outside the circle that is cut out of it
      if (edge < 0 || inner < 0) return null;
      return Math.min(edge, inner) < 1.2 ? 'rim' : pbFireNoise(x / 6 + 50, y / 5 + 50) > 0.6 ? 'seas' : 'light';
    });
    px.draw(ctx, { light: [light, 0.8], seas: [seas, 0.8], rim: [[255, 255, 255], 0.9] }, (f.alpha ?? 1) * pbLmLerp(0.05, 1, k));
  });
}

/** The veil off its wings, from its hem to the root; the crescent; the light round it and its glitter: its own and the shiny one's. */
const PB_CRESCENT = {
    veil: pbAuraShades([[[96, 130, 255], 0.14], [[130, 120, 255], 0.2], [[182, 120, 250], 0.24], [[232, 130, 228], 0.28], [[255, 166, 214], 0.32], [[255, 224, 190], 0.36]]), // prettier-ignore
    ...{ moon: { light: [255, 250, 222], seas: [242, 228, 184] }, light: [150, 190, 255], motes: pbAuraGlitter([255, 176, 226]) },
  },
  PB_SHINY_CRESCENT = {
    veil: pbAuraShades([[[120, 80, 220], 0.14], [[96, 110, 240], 0.2], [[70, 160, 236], 0.24], [[90, 206, 220], 0.28], [[140, 232, 214], 0.32], [[238, 240, 200], 0.36]]), // prettier-ignore
    ...{ moon: { light: [226, 246, 255], seas: [180, 214, 240] }, light: [120, 226, 230], motes: pbAuraGlitter([130, 236, 230]) },
  };
const pbCrescentOf = (f) => (f.rkShiny ? PB_SHINY_CRESCENT : PB_CRESCENT);
const PB_CRESSELIA_POWER = {
  // the rings of its wings: normal, shiny
  from: new Set(['207,103,167', '239,175,207', '167,87,119', '82,172,197', '139,213,205', '57,123,131']),
  behind(ctx, f, now, shown, glow) {
    const { veil, moon, light } = pbCrescentOf(f);
    pbDrawAuraCrescent(ctx, f, shown, moon);
    pbAuraLight(ctx, f, shown.power, glow, light, 0.4);
    pbDrawAuraStream(ctx, f, now, shown, veil, { up: 0.5, wind: 1.3, length: [22, 32], hot: [0.65, 1.05], pace: 0.3, sway: 3 });
  },
  sheds: (f, now, shown) =>
    pbAuraSheds(f, now, shown, 5, (at, u) => ({ ...pbCrystal(shown.power, at, u), size: 0.9 + u, stops: pbCrescentOf(f).motes })),
};

/* ----------------------------------------------------------------------------------------------------------------------------- Darkrai */

/** Its shadow spreads on the ground under it, also as it floats, its rim creeping; far round it in a move. `cell`: px of the arena. */
function pbDrawAuraShade(ctx, f, { power }, cell) {
  const t = f.b.frame * 0.02;
  pbDrawAuraGround(ctx, f, power, {
    cell,
    reach: [0.5, 1.9],
    shadeAt(x, y, near) {
      if (near < 0 || !pbFloorAt(f.b, x * cell, y * cell)) return null;
      const creeps =
          pbFireNoise((x * cell) / 22 + 300 + t, (y * cell) / 10 + 300 - t) * 0.6 +
          pbFireNoise((x * cell) / 8 + 300 - t, (y * cell) / 4 + 300) * 0.4,
        far = near - 0.8 * (1 - creeps); // (never as far as the rim of what is looked at: it would be cut off straight)
      if (far < -0.1) return null;
      if (far < -0.03) return 'rim';
      return Math.abs(creeps - 0.5) < 0.035 + 0.03 * near ? 'swirl' : 'void';
    },
    shades: { void: [[8, 5, 18], 0.78], swirl: [[40, 20, 78], 0.78], rim: [[92, 48, 158], 0.55] },
  });
}

/** The shadow it is made of: normal, shiny, Altcolor, Mega. */
const PB_DARKRAI_BODY = [
  '71,55,111',
  '39,31,71',
  '56,24,120',
  '40,16,72',
  '59,59,59',
  '30,30,30',
  '43,43,43',
  '26,26,26',
  '60,61,65',
  '74,75,79',
];
const PB_AURA_NEW_MOON = pbAuraShades([[[16, 10, 34], 0.3], [[14, 8, 30], 0.5], [[22, 12, 50], 0.62], [[34, 18, 76], 0.68], [[54, 28, 108], 0.72], [[84, 46, 150], 0.75]]); // prettier-ignore
/** The sun that Mega Darkrai's power covers. */
const PB_DARK_SUN = {
  ...{ rim: [[246, 214, 255], 1], inner: [[170, 84, 226], 0.75], outer: [[92, 40, 176], 0.6], tips: [[40, 18, 92], 0.5] },
  disc: [[8, 5, 18], 0.85],
  cell: 2,
};
/** `eye`: the light in it; `cell`: its shadow's; `eclipse`: what is behind it, if anything. */
const pbNewMoonLook = (eye, cell, eclipse) => ({
  from: new Set(PB_DARKRAI_BODY),
  gleams: new Set(['103,183,183', '79,143,143', '32,200,16', '0,128,0', '78,61,198', '196,91,196']),
  behind(ctx, f, now, shown, glow) {
    pbDrawAuraShade(ctx, f, shown, cell);
    if (eclipse) pbDrawAuraCorona(ctx, f, shown, eclipse);
    pbAuraLight(ctx, f, shown.power, glow, [104, 56, 190], 0.35);
    pbDrawAuraStream(ctx, f, now, shown, PB_AURA_NEW_MOON, { up: -1, wind: 1.1, length: [18, 30], hot: [0.55, 1.05], pace: 0.4, sway: 4 });
  },
  before: (ctx, f, now, shown) => pbDrawAuraGleam(ctx, f, now, shown, f.rkShiny ? [60, 220, 40] : eye),
  sheds: (f, now, shown) => pbAuraSheds(f, now, shown, 9, (at, u) => pbEmber(PB_AURA_GLOOM, shown.power, at, u)),
});
const PB_DARKRAI_POWER = pbNewMoonLook([60, 200, 200], 2);

Object.assign(PB_AURA_LOOKS, {
  '0485': pbMagmaLook(PB_HEATRAN_MAGMA, 2, 8),
  '0485-0001': pbMagmaLook(PB_MEGA_HEATRAN_MAGMA, 3, 4),
  '0485-0002': pbMagmaLook(PB_HEATRAN_MAGMA, 2, 8),
  '0488': PB_CRESSELIA_POWER,
  '0491': PB_DARKRAI_POWER,
  '0491-0002': pbNewMoonLook([150, 90, 255], 3, PB_DARK_SUN),
  '0491-0003': PB_DARKRAI_POWER,
  '0491-0004': PB_DARKRAI_POWER,
});
