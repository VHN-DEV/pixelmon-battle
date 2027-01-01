// Engine patch 92-legends-aura: Victini, Meloetta and the Swords of Justice: Cobalion, Terrakion, Virizion and Keldeo. What is drawn for no
// one else, and their looks (looks.js has the others').

/* ------------------------------------------------------------------------------------------------------------------------------ Victini */

/** In a move the V on its brow flares up over it, a great V of fire, as with V-create. */
function pbDrawAuraVictory(ctx, f, { power: { k } }) {
  const surge = pbAuraSurge(k),
    px = pbWaterPixels();
  if (!surge) return;
  pbAtAuraMiddle(ctx, f, (tall) => {
    const high = tall * 1.35 * surge;
    ctx.translate(0, Math.round(-tall * 0.2));
    pbAddAuraCells(px, 1, high * 0.95, high * 1.2, (x, y) => {
      const up = -y / high;
      if (up < -0.12) return null;
      // (each arm widens on its way up, and licks out at its end)
      const off = Math.abs(Math.abs(x) - Math.max(0, up) * high * 0.62) / (tall * (0.15 + 0.1 * up)),
        licks =
          pbFireNoise(x / 5 + 60, (y + 200 + f.b.frame * 1.5) / 7) * 0.6 + pbFireNoise(x / 2.4 + 90, (y + 200 + f.b.frame * 2.2) / 4) * 0.4,
        heat = 1.25 - off - 1.6 * Math.max(0, up - 0.75) + 0.9 * (licks - 0.5);
      return heat > 0.85 ? 'white' : heat > 0.5 ? 'gold' : heat > 0.22 ? 'orange' : heat > 0 ? 'red' : null;
    });
    const shades = { red: [[232, 70, 16], 0.75], orange: [[255, 136, 28], 0.9], gold: [[255, 206, 60], 0.95], white: [[255, 250, 190], 1] };
    px.draw(ctx, shades, (f.alpha ?? 1) * surge);
  });
}
const PB_VICTINI_POWER = {
  /** The V of its ears: normal, shiny. */
  from: new Set(['255,111,15', '255,151,47', '181,59,0', '246,55,11', '255,111,47', '167,34,2']),
  behind(ctx, f, now, shown, glow) {
    pbAuraLight(ctx, f, shown.power, glow, [255, 170, 60], 0.5);
    pbDrawAuraVictory(ctx, f, shown);
    pbDrawAuraStream(ctx, f, now, shown, PB_AURA_FIRE, { up: -1, length: [7, 16], hot: [0.4, 0.9], pace: 0.8, sway: 1.3, seen: [0.2, 1] });
  },
  before: (ctx, f, now, shown) => pbDrawAuraGleam(ctx, f, now, shown, [120, 90, 20]),
  // the energy without end that it makes and shares
  sheds: (f, now, shown) =>
    pbAuraSheds(f, now, shown, 6, (at, u) => ({ ...pbCrystal(shown.power, at, u), vy: -0.3 - 0.3 * u, stops: PB_AURA_GOLD }), 'outline'),
};

/* ----------------------------------------------------------------------------------------------------------------------------- Meloetta */

/** The notes of its song circle it, and in a move the lines it is written on wind round it. `tones`: three colours. */
const pbSongLook = (tones, air, light) => {
  const NOTES = [
      ['  nn ', '  n n', '  n  ', '  n  ', 'nnn  ', 'nnn  '],
      ['  nnnn', '  n  n', '  n  n', '  n  n', 'nnnnnn', 'nn nn '],
    ],
    notes = {
      pictures: ['a', 'b', 'c'].flatMap((tone) => NOTES.map((rows) => rows.map((row) => row.replaceAll('n', tone)))),
      shades: { a: [tones[0], 1], b: [tones[1], 1], c: [tones[2], 1] },
      ...{ many: [-1, 8], wide: [0.65, 1.05], high: [-0.55, 0.35], fast: [0.012, 0.05] },
    },
    staff = {
      ...PB_AURA_WIND,
      ...{ many: [-2, 3], long: [2.6, 3.8], thick: [8, 9], fast: [0.03, 0.07], wide: [0.75, 1], rows: [-0.3, 0.35], climbs: 12 },
      bands: [[-0.8, 'line'], [-0.45, 'air'], [-0.1, 'line'], [0.3, 'air'], [0.6, 'line'], [0.85, 'air'], [1, 'line']], // prettier-ignore
      shades: { line: [[255, 252, 226], 0.95], air: [air, 0.45] },
    },
    motes = tones.map(pbAuraGlitter);
  return {
    behind(ctx, f, now, shown, glow) {
      pbAuraLight(ctx, f, shown.power, glow, light, 0.45);
      pbDrawAuraWhirl(ctx, f, now, shown, staff, false);
      pbDrawAuraPieces(ctx, f, shown, notes, false);
    },
    before(ctx, f, now, shown) {
      pbDrawAuraWhirl(ctx, f, now, shown, staff, true);
      pbDrawAuraPieces(ctx, f, shown, notes, true);
    },
    sheds: (f, now, shown) =>
      pbAuraSheds(
        f,
        now,
        shown,
        8,
        (at, u) => ({ ...pbCrystal(shown.power, at, u), vy: -0.2 - 0.2 * u, stops: motes[f.b.tick % 3] }),
        'outline',
      ),
  };
};

/* ------------------------------------------------------------------------------------------------------------------ The Swords of Justice */

/**
 * In a move a blade of light grows out of its horns, forwards and up: Sacred Sword's, and Keldeo's Secret Sword.
 * @param {{ rgb: number[], long?: number, curve?: number }} blade long: times its height; curve: how far it bends back, radians
 */
function pbDrawAuraBlade(ctx, f, now, { power: { k }, row, frame }, { rgb, long = 1.35, curve = 0 }) {
  const grown = pbAuraSurge(k),
    STEP = 0.7, // px: the widest that leaves no hole in one that leans
    px = pbWaterPixels(),
    ahead = Math.cos(f.ang),
    side = ahead * Math.sign(now.sx || 1),
    middle = frame.w / 2 - PB_AURA.pad,
    // its brow: the highest spot of its outline that is well forward, or in its middle as it looks towards us or away
    rank = ([x, y]) => 0.8 * side * x - y - 0.4 * (1 - Math.abs(side)) * Math.abs(x - middle);
  if (!grown || !frame.outline.length) return;
  frame.brow ||= frame.outline.reduce((best, spot) => (rank(spot) > rank(best) ? spot : best));
  const at = pbAuraSpot(now, row, frame.brow),
    tall = f.bodyH / f.scale,
    reach = tall * long * Math.min(1, grown * 1.3) * (f.pbBladeGrows ?? 1); // (patch 07, neon-blades.js)
  let [x, y] = [0, 1.5];
  for (let along = 0; along <= reach; along += STEP) {
    const u = along / reach,
      turn = -Math.PI / 2 + ahead * (0.5 - curve * u),
      [cos, sin] = [Math.cos(turn), Math.sin(turn)],
      w = tall * 0.085 * Math.min(1, 0.45 + 3 * u) * Math.min(1, (1 - u) / 0.45);
    for (let across = -w - 2; across <= w + 2; across += STEP) {
      const off = Math.abs(across);
      px.add(off > w + 0.8 ? 'halo' : off > 0.45 * w ? 'edge' : 'core', Math.round(x - sin * across), Math.round(y + cos * across));
    }
    [x, y] = [x + cos * STEP, y + sin * STEP];
  }
  ctx.save();
  ctx.translate(Math.round(at.x), Math.round(at.y));
  ctx.scale(f.scale, f.scale);
  px.draw(
    ctx,
    { halo: [rgb, 0.3], edge: [rgb, 0.95], core: [[255, 255, 255], 1] },
    (f.alpha ?? 1) * (0.92 + 0.08 * Math.sin(f.b.frame * 0.5)),
  );
  ctx.restore();
}

/** All of its body shines in the colour of its blade as it swings it. */
const pbDrawSwordShine = (ctx, f, now, shown, rgb) => pbLightAura(ctx, f, now, shown, rgb, 0.7 * pbAuraSurge(shown.power.k));

/** Cobalion: a body and a will of steel, that a cold sheen slides over. */
const PB_COBALION_BLADE = { rgb: [84, 206, 255] };
const PB_COBALION_POWER = {
  reach: 0, // (a sheen that went past its outline would be a slab of light)
  behind(ctx, f, now, shown, glow) {
    pbAuraTurned(shown.power, [0.004, 0.05], false); // (for the sheen)
    pbAuraLight(ctx, f, shown.power, glow, [110, 206, 255], 0.45);
  },
  before(ctx, f, now, shown) {
    pbDrawAuraSheen(ctx, f, now, shown, [70, 104, 120]);
    pbDrawAuraBlade(ctx, f, now, shown, PB_COBALION_BLADE);
  },
  sheds: (f, now, shown) => pbAuraSheds(f, now, shown, 9, (at, u) => ({ ...pbCrystal(shown.power, at, u), shape: 'star' }), 'outline'),
};

/** Terrakion: the ground splits under its hooves, and what breaks off it flies about it in a move. */
const PB_TERRAKION_BLADE = { rgb: [255, 150, 44], long: 1.5 };
const PB_TERRAKION_ROCKS = { ...PB_AURA_RUBBLE, many: [-6, 7], wide: [0.8, 1.15], high: [-0.2, 0.5] };
const PB_AURA_DUST = [
  [0, [206, 176, 138], 0],
  [0.2, [206, 176, 138], 0.6],
  [1, [170, 142, 110], 0],
];
/** Dust rises round the feet of one so heavy. */
const pbAuraDust = (f, now, shown, every) =>
  pbAuraSheds(f, now, shown, every, (at, u) => {
    const turn = pbLmNoise(f.b.tick * 3.7) * Math.PI * 2;
    return {
      ...{
        x: f.x + Math.cos(turn) * f.bodyH * 0.55,
        y: f.y + Math.sin(turn) * f.bodyH * 0.22,
        vx: Math.cos(turn) * 0.25,
        vy: -0.12 - 0.15 * u,
      },
      ...{ life: 34, size: 1.6 + 1.2 * u, stops: PB_AURA_DUST },
    };
  });
const PB_TERRAKION_POWER = {
  behind(ctx, f, now, shown, glow) {
    pbDrawAuraCracks(ctx, f, shown, [255, 140, 44], 2);
    pbAuraLight(ctx, f, shown.power, glow, [255, 170, 90], 0.35);
    pbDrawAuraPieces(ctx, f, shown, PB_TERRAKION_ROCKS, false);
  },
  before(ctx, f, now, shown) {
    pbDrawSwordShine(ctx, f, now, shown, [120, 60, 14]);
    pbDrawAuraBlade(ctx, f, now, shown, PB_TERRAKION_BLADE);
    pbDrawAuraPieces(ctx, f, shown, PB_TERRAKION_ROCKS, true);
  },
  sheds: (f, now, shown) => pbAuraDust(f, now, shown, 5),
};

/** Leaves on the wind round it (pbDrawAuraPieces). */
const pbAuraLeaves = (light, mid, dark) => ({
  pictures: [
    ['   ll', ' llm ', 'lmmd ', 'md   '],
    ['ll   ', ' mll ', ' dmml', '   dm'],
    [' l ', 'lmd', 'lmd', ' d '],
  ],
  shades: { l: [light, 1], m: [mid, 1], d: [dark, 1] },
  ...{ many: [0, 10], wide: [0.65, 1.1], high: [-0.45, 0.45], fast: [0.016, 0.08] },
});
/** Virizion: leaves dance round it on a light wind. */
const pbLeafLook = (light, mid, dark) => {
  const leaves = pbAuraLeaves(light, mid, dark),
    wind = {
      ...PB_AURA_WIND,
      ...{ many: [-2, 5], wide: [0.55, 0.75], climbs: 12 },
      shades: { edge: [mid, 0.45], core: [[240, 255, 226], 0.75] },
    },
    blade = { rgb: [130, 255, 196], curve: 0.9 },
    motes = pbAuraGlitter(mid);
  return {
    behind(ctx, f, now, shown, glow) {
      pbAuraLight(ctx, f, shown.power, glow, light, 0.35);
      pbDrawAuraWhirl(ctx, f, now, shown, wind, false);
      pbDrawAuraPieces(ctx, f, shown, leaves, false);
    },
    before(ctx, f, now, shown) {
      pbDrawSwordShine(ctx, f, now, shown, [70, 100, 60]);
      pbDrawAuraWhirl(ctx, f, now, shown, wind, true);
      pbDrawAuraBlade(ctx, f, now, shown, blade);
      pbDrawAuraPieces(ctx, f, shown, leaves, true);
    },
    sheds: (f, now, shown) => pbAuraSheds(f, now, shown, 10, (at, u) => ({ ...pbCrystal(shown.power, at, u), stops: motes }), 'outline'),
  };
};

/** Drops of water fly off it. */
const pbAuraSprays = (f, now, shown) =>
  pbAuraSheds(
    f,
    now,
    shown,
    5,
    (at, u) => ({ ...pbCrystal(shown.power, at, u), size: 1 + 0.8 * u, shape: 'px', stops: PB_AURA_SPRAY }),
    'outline',
  );
/** Keldeo: spray flies about it, in a move the water it runs on leaps up round it, and its blade is of gold. `strength`: how much water. */
const pbColtLook = (water) => ({
  behind(ctx, f, now, shown, glow) {
    const surge = pbAuraSurge(shown.power.k);
    pbAuraLight(ctx, f, shown.power, glow, [90, 190, 255], 0.35);
    if (surge && f.z < 4 && pbFloorAt(f.b, f.x, f.y))
      pbWaterPool(ctx, f.x, f.y + 2, f.bodyH * 0.75, 0.8 * surge * (f.alpha ?? 1), PB_BL_WATER, f.b.frame, 2);
    pbDrawAuraWhirl(ctx, f, now, shown, water, false);
  },
  before(ctx, f, now, shown) {
    pbDrawSwordShine(ctx, f, now, shown, [110, 84, 24]);
    pbDrawAuraWhirl(ctx, f, now, shown, water, true);
    pbDrawAuraBlade(ctx, f, now, shown, PB_KELDEO_BLADE);
  },
  sheds: pbAuraSprays,
});
const PB_KELDEO_BLADE = { rgb: [255, 206, 66], long: 1.6 };
const PB_COLT_WATER = { ...PB_AURA_WATER, many: [-1, 4], thick: [2, 5], wide: [0.55, 0.7] };

Object.assign(PB_AURA_LOOKS, {
  '0494': PB_VICTINI_POWER,
  '0638': PB_COBALION_POWER,
  '0639': PB_TERRAKION_POWER,
  '0640': pbByShine(
    pbLeafLook([196, 255, 110], [117, 200, 60], [44, 124, 52]),
    pbLeafLook([255, 214, 220], [244, 150, 168], [190, 84, 116]),
  ),
  '0647': pbColtLook(PB_COLT_WATER),
  '0647-0001': pbColtLook({ ...PB_COLT_WATER, many: [0, 6] }), // (Resolute: its power is awake)
  '0648': pbSongLook([[90, 226, 170], [96, 190, 255], [255, 236, 120]], [110, 232, 190], [140, 240, 190]), // prettier-ignore
  '0648-0001': pbSongLook([[255, 150, 60], [255, 88, 130], [255, 226, 110]], [255, 130, 90], [255, 170, 110]), // prettier-ignore
});
