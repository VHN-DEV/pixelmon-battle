// Engine patch 92-legends-aura: the legendary Paradox Pokémon: out of the past Walking Wake, Gouging Fire and Raging Bolt, with the sun and the
// pulse of Koraidon's world (paldea.js); out of the future Iron Leaves, Iron Boulder and Iron Crown, neon over a grid of light. What is drawn
// for no one else, and their looks (looks.js has the others').

/* ----------------------------------------------------------------------------------------------------------------------------- The past */

/** What they share: the ancient pulse runs out over the ground, `wide` times as far as Koraidon's, and in a move the sun shines harshly on them, whose power it wakes. */
const pbPastLook = ({ behind, before, wide = 1, ...own }) => ({
  ...own,
  behind(ctx, f, now, shown, glow) {
    const surge = pbAuraSurge(shown.power.k);
    pbDrawAuraPulse(ctx, Object.create(f, { bodyH: { value: f.bodyH * wide } }), shown);
    if (surge) pbDrawAuraSun(ctx, f, { k: surge }, [255, 214, 130]);
    behind(ctx, f, now, shown, glow);
  },
  before: (ctx, f, now, shown, glow) => before?.(ctx, f, now, shown, glow),
});

/** Walking Wake: a violet aurora blows off its crest, as off Suicune's mane; in a move water whirls round it, so hot that it steams. */
const PB_AURA_CREST = pbAuraShades([[[90, 226, 255], 0.16], [[90, 180, 255], 0.22], [[130, 130, 255], 0.27], [[176, 100, 244], 0.32], [[214, 96, 226], 0.37], [[255, 160, 240], 0.42]]); // prettier-ignore
const PB_AURA_SHINY_CREST = pbAuraShades([[[150, 255, 244], 0.16], [[100, 230, 255], 0.22], [[70, 180, 255], 0.27], [[60, 130, 255], 0.32], [[90, 120, 255], 0.37], [[170, 196, 255], 0.42]]); // prettier-ignore
const PB_WAKE_WATER = { ...PB_AURA_WATER, many: [-4, 4], thick: [3, 6], wide: [0.5, 0.66], rows: [-0.1, 0.42] };
const PB_WAKE_STEAM = { ...PB_STEAM_GUSTS, many: [-5, 4], rows: [-0.45, 0.2] };
const PB_WALKING_WAKE_POWER = pbPastLook({
  // its crest: normal, shiny
  from: new Set(['183,79,183', '135,63,135', '231,127,231', '0,95,207', '15,55,151', '7,39,87']),
  behind(ctx, f, now, shown, glow) {
    const shades = f.rkShiny ? PB_AURA_SHINY_CREST : PB_AURA_CREST;
    pbAuraLight(ctx, f, shown.power, glow, [120, 170, 255], 0.3);
    pbDrawAuraStream(ctx, f, now, shown, shades, { up: -1, wind: 1.3, length: [20, 30], hot: [0.65, 1.05], pace: 0.35, sway: 3 });
    pbDrawAuraWhirl(ctx, f, now, shown, PB_WAKE_STEAM, false);
    pbDrawAuraWhirl(ctx, f, now, shown, PB_WAKE_WATER, false);
  },
  before(ctx, f, now, shown) {
    pbDrawAuraWhirl(ctx, f, now, shown, PB_WAKE_WATER, true);
    pbDrawAuraWhirl(ctx, f, now, shown, PB_WAKE_STEAM, true);
  },
  sheds: pbAuraSprays,
});

/** Gouging Fire: its white mane smokes as a volcano does, and burns in a move, when fire whirls round it too. */
const PB_GOUGING_FIRE_POWER = pbPastLook({
  from: new Set(['215,231,223', '143,175,183', '231,223,215', '255,255,255']),
  among: 6,
  behind(ctx, f, now, shown, glow) {
    pbAuraLight(ctx, f, shown.power, glow, PB_FIRE_GLOW, 0.35);
    pbDrawAuraStream(ctx, f, now, shown, PB_AURA_VOLCANO, { up: -1, wind: 0.6, length: [26, 32], hot: [0, 1.05], pace: 0.45, sway: 3 });
    pbDrawAuraWhirl(ctx, f, now, shown, PB_RESHIRAM_FIRE.ring, false);
  },
  before: (ctx, f, now, shown) => pbDrawAuraWhirl(ctx, f, now, shown, PB_RESHIRAM_FIRE.ring, true),
  sheds: (f, now, shown) => pbAuraSheds(f, now, shown, 10, (at, u) => pbEmber(PB_AURA_EMBERS, shown.power, at, u)),
});

/** Raging Bolt: the thundercloud round its head lights up, bolts leap from it over its body, and into the ground in a move. */
const PB_RAGING_VOLTS = pbAuraVolts([84, 190, 255], [236, 250, 255]);
Object.assign(PB_RAGING_VOLTS.zap, { many: 3, often: [0.25, 0.75], spans: [7, 14], bows: 0.3, leg: 3, strays: 2.2 });
const PB_RAGING_BOLT_POWER = pbPastLook({
  wide: 0.65, // (it is tall for its feet)
  // the cloud: normal, shiny
  from: new Set(['185,173,226', '134,111,191', '215,176,37', '181,122,12']),
  behind(ctx, f, now, shown, glow) {
    pbAuraLight(ctx, f, shown.power, glow, [110, 160, 255], 0.4);
    pbDrawAuraStrikes(ctx, f, now, shown, PB_RAGING_VOLTS.zap, false);
  },
  before(ctx, f, now, shown, glow) {
    pbDrawAuraFlash(ctx, f, now, shown, f.rkShiny ? [130, 120, 90] : [110, 110, 130]);
    pbDrawAuraBolts(ctx, f, now, shown, glow, PB_RAGING_VOLTS.zap);
    pbDrawAuraStrikes(ctx, f, now, shown, PB_RAGING_VOLTS.zap, true);
  },
  sheds: (f, now, shown) => pbAuraSparks(f, now, shown, 12, PB_RAGING_VOLTS.sparks),
});

/* --------------------------------------------------------------------------------------------------------------------------- The future */

/** A grid of light on the ground under it: at rest a ring of it runs out now and then, in a move all of it is lit. */
function pbDrawAuraGrid(ctx, f, { power }, [rgb, pale]) {
  const surge = pbAuraSurge(power.k),
    run = ((f.b.frame / pbLmLerp(80, 34, surge)) % 1) * 1.25;
  if (f.z > 4) return;
  pbDrawAuraGround(ctx, f, power, {
    cell: 2,
    reach: [1, 1.3],
    shadeAt(x, y, near) {
      if (near < 0.03 || (x % 7 && y % 4) || !pbFloorAt(f.b, x * 2, y * 2)) return null;
      const lit = 1 - Math.abs(1 - near - run) / 0.2;
      if (lit > 0.55) return x % 7 || y % 4 ? 'bright' : 'node';
      return lit > 0 ? 'line' : surge && near > 0.1 ? 'faint' : null;
    },
    shades: { node: [pale, 1], bright: [rgb, 0.85], line: [rgb, 0.45], faint: [rgb, 0.3 * surge] },
  });
}
/** Squares of light that rise off it. */
const pbAuraBits = (f, now, shown, every, stops) =>
  pbAuraSheds(
    f,
    now,
    shown,
    every,
    (at, u) => ({ ...pbCrystal(shown.power, at, u), vx: 0, vy: -0.25 - 0.35 * u, size: 1 + u, shape: 'px', stops }),
    'outline',
  );
/**
 * One of them: its lights shine and dim, and in a move its blade is drawn.
 * @param {{ neon: number[][], blades: object[], gleams: Set<string>, shine: number[] }} own neon: its light and a pale one; blades: pbDrawAuraBlade's; gleams: where the lights are on its sheets; shine: theirs
 */
const pbFutureLook = ({ neon, blades, gleams, shine, behind, before }) => {
  const bits = pbAuraGlitter(neon[0]);
  return {
    gleams,
    behind(ctx, f, now, shown, glow) {
      pbDrawAuraGrid(ctx, f, shown, neon);
      pbAuraLight(ctx, f, shown.power, glow, neon[0], 0.4);
      behind?.(ctx, f, now, shown, glow);
    },
    before(ctx, f, now, shown, glow) {
      pbDrawAuraGleam(ctx, f, now, shown, shine);
      for (const blade of blades) pbDrawAuraBlade(ctx, f, now, shown, blade);
      before?.(ctx, f, now, shown, glow);
    },
    sheds: (f, now, shown) => pbAuraBits(f, now, shown, 10, bits),
  };
};

/** Iron Leaves: blades of grass that are of light circle it; its blade is of the power of its mind, pink (Psyblade). */
const PB_NEON_LEAVES = { ...pbAuraLeaves([214, 255, 190], [110, 255, 120], [30, 190, 90]), many: [0, 9] };
const PB_IRON_LEAVES_POWER = pbFutureLook({
  ...{ neon: [[255, 84, 190], [255, 214, 244]], blades: [{ rgb: [255, 70, 214], long: 1.6, curve: 0.7 }], shine: [90, 30, 60] }, // prettier-ignore
  gleams: new Set(['185,7,48', '255,50,99', '255,152,213', '125,20,20']),
  behind: (ctx, f, now, shown) => pbDrawAuraPieces(ctx, f, shown, PB_NEON_LEAVES, false),
  before: (ctx, f, now, shown) => pbDrawAuraPieces(ctx, f, shown, PB_NEON_LEAVES, true),
});
/** Iron Boulder: what it stands on breaks loose, lit from under; its blade is gold, and broad (Mighty Cleave). */
const PB_NEON_ROCKS = {
  ...{ ...PB_AURA_RUBBLE, many: [-5, 9], wide: [1.2, 1.7], high: [-0.4, 0.4] },
  shades: { ...PB_AURA_RUBBLE.shades, e: [[255, 176, 40], 0.85] },
};
const PB_IRON_BOULDER_POWER = pbFutureLook({
  ...{ neon: [[255, 176, 40], [255, 240, 190]], blades: [{ rgb: [255, 184, 40], long: 1.6 }], shine: [80, 50, 10] }, // prettier-ignore
  gleams: new Set(['223,169,57', '184,123,33', '251,128,40', '186,90,20']),
  behind: (ctx, f, now, shown) => pbDrawAuraPieces(ctx, f, shown, PB_NEON_ROCKS, false),
  before: (ctx, f, now, shown) => pbDrawAuraPieces(ctx, f, shown, PB_NEON_ROCKS, true),
});
/** Iron Crown: the lights run all over it; both its horns are blades, cyan (Tachyon Cutter). */
const PB_IRON_CROWN_POWER = pbFutureLook({
  ...{ neon: [[70, 240, 244], [226, 255, 255]], shine: [40, 90, 90] }, // prettier-ignore
  blades: [{ rgb: [70, 236, 244], long: 1.15, curve: 1.1 }, { rgb: [70, 236, 244], long: 1, curve: 0.3 }], // prettier-ignore
  gleams: new Set(['98,247,247', '69,203,200', '0,166,173', '249,255,255']),
});

Object.assign(PB_AURA_LOOKS, {
  1009: PB_WALKING_WAKE_POWER,
  1010: PB_IRON_LEAVES_POWER,
  1020: PB_GOUGING_FIRE_POWER,
  1021: PB_RAGING_BOLT_POWER,
  1022: PB_IRON_BOULDER_POWER,
  1023: PB_IRON_CROWN_POWER,
});
