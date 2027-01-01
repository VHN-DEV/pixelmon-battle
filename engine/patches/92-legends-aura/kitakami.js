// Engine patch 92-legends-aura: Ogerpon, whose masks each have a power of their own, and Pecharunt, which binds others with its toxic chains.
// What is drawn for no one else, and their looks (looks.js has the others').

/* ------------------------------------------------------------------------------------------------------------------------------ Ogerpon */

/** Leaves of its green cloak: `many` as in pbDrawAuraPieces. */
const pbOgreLeaves = (many) => ({ ...pbAuraLeaves([178, 244, 120], [70, 184, 84], [28, 112, 56]), many });
/** A cut stone `w` by `h` px: light on the left, dark on the right, a white edge down its middle (pbDrawAuraPieces). */
const pbJewel = (w, h) =>
  Array.from({ length: h }, (_, y) => {
    const half = (w / 2) * Math.min(1, (y + 1) / (h * 0.35), (h - y) / (h * 0.6));
    return Array.from({ length: w }, (_, x) => {
      const off = x - (w - 1) / 2;
      return Math.abs(off) > half ? ' ' : off < -0.5 ? 'l' : off < 0.5 ? 'w' : y > h / 2 ? 'd' : 'm';
    });
  });
/** The jewels of its Terastal form, whose sheets have twice as many pixels, in the light, the middle and the dark shade of its mask. */
const pbMaskJewels = (light, mid, dark) => ({
  ...PB_TERA_CRYSTALS,
  pictures: [pbJewel(7, 11), pbJewel(5, 8), pbJewel(5, 6)],
  shades: { w: [[255, 255, 255], 1], l: [light, 1], m: [mid, 1], d: [dark, 1] },
});
/**
 * The power of a mask: what it does (`behind`, `before`, `sheds`, as a look's), and when it is worn in the Terastal form, jewels.
 * @param {{ colours: number[][], leaves: number[] }} mask colours: a light, a middle and a dark one
 */
const pbMaskLook = ({ colours, leaves: many, behind, before, sheds, ...own }, isTera) => {
  const leaves = pbOgreLeaves(many),
    jewels = pbMaskJewels(...colours),
    glitter = pbAuraGlitter(colours[0]);
  return {
    ...own,
    behind(ctx, f, now, shown, glow) {
      const surge = pbAuraSurge(shown.power.k);
      behind(ctx, f, now, shown, glow);
      pbAuraLight(ctx, f, shown.power, glow, colours[1], isTera ? 0.5 : 0.35);
      if (isTera && surge) pbDrawAuraRays(ctx, f, { power: { k: 0.8 * surge } }, colours[0]);
      pbDrawAuraPieces(ctx, f, shown, leaves, false);
      if (isTera) pbDrawAuraPieces(ctx, f, shown, jewels, false);
    },
    before(ctx, f, now, shown, glow) {
      before(ctx, f, now, shown, glow);
      pbDrawAuraPieces(ctx, f, shown, leaves, true);
      if (isTera) pbDrawAuraPieces(ctx, f, shown, jewels, true);
    },
    sheds(f, now, shown) {
      sheds?.(f, now, shown);
      pbAuraSheds(
        f,
        now,
        shown,
        isTera ? 8 : 14,
        (at, u) => ({ ...pbCrystal(shown.power, at, u), size: 0.9 + u, stops: glitter }),
        'outline',
      );
    },
  };
};

const PB_TEAL_WIND = {
  ...PB_AURA_WIND,
  ...{ many: [-2, 5], wide: [0.55, 0.75], climbs: 12 },
  shades: { edge: [[70, 200, 150], 0.45], core: [[226, 255, 226], 0.75] },
};
const PB_WELLSPRING_WATER = { ...PB_AURA_WATER, many: [0, 5], thick: [2, 4], wide: [0.55, 0.72] };
const PB_HEARTH_RING = { ...PB_RESHIRAM_FIRE.ring, thick: [3, 5] };
const PB_CORNERSTONES = { ...PB_AURA_RUBBLE, many: [1, 9], wide: [0.7, 1.1], high: [-0.3, 0.5] };
const PB_MASKS = {
  teal: {
    ...{ colours: [[130, 240, 210], [43, 184, 160], [15, 106, 90]], leaves: [1, 11] }, // prettier-ignore
    behind: (ctx, f, now, shown) => pbDrawAuraWhirl(ctx, f, now, shown, PB_TEAL_WIND, false),
    before: (ctx, f, now, shown) => pbDrawAuraWhirl(ctx, f, now, shown, PB_TEAL_WIND, true),
  },
  wellspring: {
    ...{ colours: [[160, 226, 255], [52, 160, 240], [12, 65, 150]], leaves: [-2, 4] }, // prettier-ignore
    behind(ctx, f, now, shown) {
      const { k } = shown.power;
      if (f.z < 4 && pbFloorAt(f.b, f.x, f.y))
        pbWaterPool(ctx, f.x, f.y + 2, f.bodyH * pbLmLerp(0.3, 0.75, k), 0.8 * k * (f.alpha ?? 1), PB_BL_WATER, f.b.frame, 2);
      pbDrawAuraWhirl(ctx, f, now, shown, PB_WELLSPRING_WATER, false);
    },
    before: (ctx, f, now, shown) => pbDrawAuraWhirl(ctx, f, now, shown, PB_WELLSPRING_WATER, true),
    sheds: pbAuraSprays,
  },
  hearthflame: {
    ...{ colours: [[255, 226, 110], [255, 130, 40], [153, 23, 23]], leaves: [-2, 4] }, // prettier-ignore
    // the red of its cloak; the mane of fire it has in its Terastal form
    from: new Set(['159,0,0', '215,63,0', '102,3,1', '255,218,70', '209,154,24']),
    behind(ctx, f, now, shown) {
      pbDrawAuraStream(ctx, f, now, shown, PB_AURA_FIRE, {
        up: -1,
        length: [9, 20],
        hot: [0.35, 0.95],
        pace: 0.8,
        sway: 1.4,
        seen: [0.5, 1],
      });
      pbDrawAuraWhirl(ctx, f, now, shown, PB_HEARTH_RING, false);
    },
    before: (ctx, f, now, shown) => pbDrawAuraWhirl(ctx, f, now, shown, PB_HEARTH_RING, true),
    sheds: (f, now, shown) => pbAuraSheds(f, now, shown, 9, (at, u) => pbEmber(PB_AURA_EMBERS, shown.power, at, u), 'outline'),
  },
  cornerstone: {
    ...{ colours: [[206, 221, 255], [148, 152, 160], [70, 76, 88]], leaves: [-2, 4] }, // prettier-ignore
    behind(ctx, f, now, shown) {
      pbDrawAuraCracks(ctx, f, shown, [255, 206, 110], 1);
      pbDrawAuraPieces(ctx, f, shown, PB_CORNERSTONES, false);
    },
    before: (ctx, f, now, shown) => pbDrawAuraPieces(ctx, f, shown, PB_CORNERSTONES, true),
    sheds: (f, now, shown) => pbAuraDust(f, now, shown, 9),
  },
};

/* ---------------------------------------------------------------------------------------------------------------------------- Pecharunt */

/** A link of its toxic chain: a ring, as in the anime, light on top. */
const PB_CHAIN_LINK = [' www ', 'wlmml', 'lm dm', 'lmddm', ' mmm '];
/** The chain it winds round itself: a few links of it at rest, in a move two whole rings that cross. The half behind it or, `isFront`, before it. */
function pbDrawAuraChain(ctx, f, { power }, isFront) {
  const surge = pbAuraSurge(power.k),
    turned = pbAuraTurned(power, [0.02, 0.07], isFront),
    px = pbWaterPixels(),
    r = Math.max(17, f.bodyH) * pbLmLerp(0.9, 1.15, surge), // px of the arena, as its links: in its own they would be lines
    many = Math.round((2 * Math.PI * r * 0.72) / 4);
  for (const [way, lean] of surge
    ? [
        [1, 0.3],
        [-1, -0.42],
      ]
    : [[1, 0.3]])
    // prettier-ignore
    for (let n = 0; n < many * pbLmLerp(way > 0 ? 0.42 : 0, 1, surge); n++) {
      const turn = way * ((n / many) * Math.PI * 2 + turned) + (way < 0 ? 1.3 : 0),
        depth = Math.sin(turn);
      if (depth > 0 !== isFront) continue;
      const left = Math.round(Math.cos(turn) * r - 2),
        top = Math.round(depth * r * 0.34 + Math.cos(turn) * r * lean - 2);
      PB_CHAIN_LINK.forEach((row, y) => [...row].forEach((shade, x) => shade !== ' ' && px.add(shade, left + x, top + y)));
    }
  power.reach = r + 4; // (wider than its card in 2.5D)
  ctx.save();
  ctx.translate(Math.round(f.x), Math.round(f.y - f.z - f.bodyH * 0.5));
  px.draw(ctx, PB_CHAIN_SHADES, (f.alpha ?? 1) * Math.min(1, 1.8 * power.k));
  ctx.restore();
}
const PB_CHAIN_SHADES = {
  ...{ w: [[255, 214, 250], 1], l: [[255, 130, 232], 1], m: [[232, 62, 204], 1], d: [[140, 16, 150], 0.9] },
};
const PB_MIND_TOXIC = pbMindFire([170, 20, 190], [236, 70, 214], [255, 180, 240]);
const PB_PECHARUNT_POWER = {
  behind(ctx, f, now, shown, glow) {
    pbDrawMindFire(ctx, f, now, shown, PB_MIND_TOXIC, glow);
    pbDrawAuraChain(ctx, f, shown, false);
  },
  before: (ctx, f, now, shown) => pbDrawAuraChain(ctx, f, shown, true),
  sheds: (f, now, shown) => pbAuraSheds(f, now, shown, 10, (at, u) => pbEmber(PB_MIND_TOXIC.embers, shown.power, at, u), 'outline'),
};

Object.assign(PB_AURA_LOOKS, {
  // (the mask at its side, before its face, and grown in its Terastal form)
  ...Object.fromEntries(
    [
      ['teal', '1017', '1017-0004', '1017-0008'],
      ['wellspring', '1017-0001', '1017-0005', '1017-0009'],
      ['hearthflame', '1017-0002', '1017-0006', '1017-0010'],
      ['cornerstone', '1017-0003', '1017-0007', '1017-0011'],
    ].flatMap(([mask, atSide, worn, tera]) => {
      const look = pbMaskLook(PB_MASKS[mask], false);
      return [[atSide, look], [worn, look], [tera, pbMaskLook(PB_MASKS[mask], true)]]; // prettier-ignore
    }),
  ),
  1025: PB_PECHARUNT_POWER,
});
