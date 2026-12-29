// Engine patch 92-legends-aura: Koraidon and Miraidon, as Pokémon Horizons shows them: the sun and the pulse of the one, the electric field
// and the engine of the other, and the wheel each of them charges as (Collision Course and Electro Drift). What is drawn for no one else, and
// their looks (looks.js has the others').

/**
 * The wheel it rolls as in its charge, spinning on the ground behind it, in a move only.
 * @param {{ r: number, shadeAt: (u: number, turn: number) => string | null, shades: object }} wheel r: half as wide, times its height; shadeAt: the shade at `u` of its width, 0 at the hub
 *   and 1 at the rim, `turn` round it; shades: pbWaterPixels'
 */
function pbDrawAuraWheel(ctx, f, { power: { k } }, { r: full, shadeAt, shades }) {
  const surge = pbAuraSurge(k),
    spun = f.b.frame * 0.2 * (Math.cos(f.ang) < 0 ? -1 : 1),
    px = pbWaterPixels();
  if (!surge) return;
  pbAtAuraMiddle(ctx, f, (tall) => {
    const r = tall * full * pbLmLerp(0.7, 1, surge),
      hub = r * 0.52;
    ctx.translate(0, Math.round(tall * 0.6 - r));
    pbAddAuraCells(px, 1, r, r, (x, y) => {
      const u = (Math.sqrt(x * x + y * y) - hub) / (r - hub);
      return u < 0 || u > 1 ? null : shadeAt(u, Math.atan2(y, x) - spun);
    });
    px.draw(ctx, shades, (f.alpha ?? 1) * surge);
  });
}

/* ------------------------------------------------------------------------------------------------------------------------------ Koraidon */

/** Fire, soft at both edges, drawn out along the way it spins. */
const PB_COLLISION_WHEEL = {
  r: 0.95,
  shadeAt(u, turn) {
    const at = turn + 0.9 * u,
      wide = pbFireNoise(60 + Math.cos(at) * 5, 60 + Math.sin(at) * 5),
      fine = pbFireNoise(90 + Math.cos(at) * 15, 90 + Math.sin(at) * 15),
      heat = 1.05 - 1.9 * Math.abs(u - 0.5) + 1.3 * (0.6 * wide + 0.4 * fine - 0.5);
    return heat > 0.98 ? 'white' : heat > 0.74 ? 'gold' : heat > 0.44 ? 'orange' : heat > 0.16 ? 'red' : null;
  },
  shades: { red: [[214, 54, 20], 0.7], orange: [[255, 122, 28], 0.88], gold: [[255, 206, 70], 0.95], white: [[255, 248, 206], 1] },
};

/** Its ancient pulse, two beats close together and a rest, so many frames in all; the ring of a beat runs so long. */
const PB_PULSE = { LASTS: 96, SECOND: 16, RUNS: 44 };
/** How long ago each of the two beats was, frames; less than 0: still to come. */
const pbPulseBeats = (frame) => [0, PB_PULSE.SECOND].map((from) => (frame % PB_PULSE.LASTS) - from);

/** Each beat runs out over the ground as a ring of light. */
function pbDrawAuraPulse(ctx, f, { power }) {
  const rings = pbPulseBeats(f.b.frame).map((ago) => ago / PB_PULSE.RUNS).filter((run) => run >= 0 && run < 1); // prettier-ignore
  if (!rings.length || f.z > 4) return;
  pbDrawAuraGround(ctx, f, power, {
    cell: 2,
    reach: [1.1, 1.25],
    shadeAt(x, y, near) {
      const run = rings.find((ring) => Math.abs(1 - near - ring) < 0.07 * (1.3 - ring));
      return run === undefined ? null : run < 0.4 ? 'bright' : run < 0.7 ? 'warm' : 'faint';
    },
    shades: { bright: [[255, 214, 110], 0.8], warm: [[255, 150, 60], 0.55], faint: [[240, 100, 50], 0.28] },
  });
}

const PB_KORAIDON_POWER = {
  from: new Set(['247,75,53', '196,48,50', '140,20,20']),
  behind(ctx, f, now, shown, glow) {
    pbDrawAuraPulse(ctx, f, shown);
    pbAuraLight(ctx, f, shown.power, glow, [255, 140, 60], 0.45);
    pbDrawAuraSun(ctx, f, shown.power, [255, 214, 130]);
    pbDrawAuraWheel(ctx, f, shown, PB_COLLISION_WHEEL);
  },
  // its red glows with each beat, and all through a move
  before(ctx, f, now, shown) {
    const { k } = shown.power,
      beat = Math.max(...pbPulseBeats(f.b.frame).map((ago) => (ago < 0 ? 0 : Math.exp(-ago / 10))));
    pbLightAura(ctx, f, now, shown, [130, 50, 10], Math.max(0.8 * beat * k, pbAuraSurge(k)));
  },
  sheds: (f, now, shown) => pbAuraSheds(f, now, shown, 10, (at, u) => pbEmber(PB_AURA_EMBERS, shown.power, at, u), 'outline'),
};

/* ------------------------------------------------------------------------------------------------------------------------------ Miraidon */

/** Its energy: yellow inside, violet outside, white bolts across it and blue light at the rim. */
const PB_DRIFT_WHEEL = {
  r: 0.85,
  shadeAt(u, turn) {
    const at = (turn / (Math.PI * 2)) * 7,
      spoke = Math.floor(at),
      zigzag = 0.5 + 0.9 * (Math.abs(((u * 1.6) % 1) - 0.5) - 0.25);
    if (u > 0.9) return 'rim';
    if (u > 0.24 && Math.abs(at - spoke - zigzag) < 0.09) return 'white';
    if (pbLmNoise(Math.floor(u * 9) * 7.1 + Math.floor(at * 9) * 3.3) > 0.96) return 'white'; // (specks of light in it)
    return u < 0.07 || u > 0.4 ? (u > 0.7 ? 'violet' : 'lilac') : u < 0.32 ? 'yellow' : 'pale';
  },
  shades: {
    ...{ violet: [[142, 108, 230], 0.8], lilac: [[176, 146, 246], 0.8], pale: [[236, 214, 232], 0.85] },
    ...{ yellow: [[255, 240, 104], 0.85], white: [[255, 255, 255], 0.95], rim: [[116, 218, 255], 0.75] },
  },
};
/** What its two engines leave behind it as it runs, the longer the faster: yellow inside, violet, blue at the edge. */
function pbDrawAuraJets(ctx, f, { power: { vx, vy } }) {
  const speed = Math.hypot(vx, vy),
    STEP = 0.7, // px: the widest that leaves no hole in one that leans
    px = pbWaterPixels();
  if (speed < 0.4) return;
  const [cos, sin] = [-vx / speed, -vy / speed];
  pbAtAuraMiddle(ctx, f, (tall) => {
    const long = tall * (0.3 + Math.min(0.8, 0.25 * speed)) * (1 + 0.08 * Math.sin(f.b.frame * 0.9)); // (from inside the body: its near end is not seen)
    for (const side of [-1, 1])
      for (let along = 0; along <= long; along += STEP) {
        const u = along / long,
          w = tall * 0.075 * Math.sqrt(1 - u);
        for (let across = -w; across <= w; across += STEP) {
          const off = Math.abs(across) / (tall * 0.075) + 0.6 * u;
          px.add(
            off > 0.72 ? 'blue' : off > 0.42 ? 'violet' : 'yellow',
            Math.round(cos * (tall * 0.15 + along) - sin * (across + side * tall * 0.1)),
            Math.round(tall * 0.14 + sin * (tall * 0.15 + along) + cos * (across + side * tall * 0.1)),
          );
        }
      }
    px.draw(ctx, { blue: [[116, 218, 255], 0.45], violet: [[166, 134, 246], 0.65], yellow: [[255, 244, 140], 0.85] }, f.alpha ?? 1);
  });
}

/** Lightning runs over the ground from under it, in a move only: that behind it or, `isFront`, before it. */
function pbDrawAuraField(ctx, f, { power: { k } }, light, isFront) {
  const seen = pbAuraSurge(k),
    LEGS = 6;
  if (!seen || !pbFloorAt(f.b, f.x, f.y)) return;
  for (const n of isFront ? [0, 1, 2] : [3, 4, 5]) {
    const beat = Math.floor((f.b.tick + n * 4) / 12) * 5 + n * 37,
      [u1, u2, u3] = [1, 2, 3].map((i) => pbLmNoise(beat + i * 11)),
      turn = (isFront ? 1 : -1) * Math.PI * (0.08 + 0.84 * u2),
      far = f.bodyH * pbLmLerp(0.9, 1.25, u3);
    if (u1 > 0.75) continue;
    const points = Array.from({ length: LEGS + 1 }, (_, i) => {
      const bent = turn + (i ? (i % 2 ? 1 : -1) * 0.24 * pbLmNoise(beat + i * 7 + Math.floor(f.b.tick / 3) * 3) : 0),
        d = (far * (0.2 + (0.8 * i) / LEGS)) | 0;
      return { x: f.x + Math.cos(bent) * d, y: f.y + Math.sin(bent) * d * 0.46 };
    });
    pbTbPixelBolt(ctx, f, points, light, seen * (f.alpha ?? 1));
  }
}

/** Hexagons of light, as rise in its Hadron Engine's field: [rim, middle]. */
const PB_HADRONS = [[[255, 222, 84], [255, 248, 196]], [[178, 148, 255], [236, 226, 255]]]; // prettier-ignore
const PB_HADRONS_RISE = { many: [-4, 10], hasCore: false };
const PB_DRIFT_VOLTS = pbAuraVolts([150, 120, 255], [240, 234, 255]);
const PB_DRIFT_ZAP = { ...PB_DRIFT_VOLTS.zap, many: 4, often: [-0.4, 0.6], spans: [7, 16] };
const PB_MIRAIDON_POWER = {
  from: new Set(['135,102,193', '152,157,202', '152,133,214', '164,164,173', '210,210,218']),
  behind(ctx, f, now, shown, glow) {
    pbAuraLight(ctx, f, shown.power, glow, [150, 130, 255], 0.45);
    pbDrawAuraJets(ctx, f, shown);
    pbDrawAuraWheel(ctx, f, shown, PB_DRIFT_WHEEL);
    pbDrawAuraField(ctx, f, shown, [255, 214, 60], false);
    pbDrawAuraCells(ctx, f, shown, PB_HADRONS, false, PB_HADRONS_RISE);
  },
  before(ctx, f, now, shown, glow) {
    pbDrawAuraGleam(ctx, f, now, shown, [90, 80, 60]);
    pbDrawAuraField(ctx, f, shown, [255, 214, 60], true);
    pbDrawAuraCells(ctx, f, shown, PB_HADRONS, true, PB_HADRONS_RISE);
    pbDrawAuraBolts(ctx, f, now, shown, glow, PB_DRIFT_ZAP);
  },
  sheds: (f, now, shown) => pbAuraSparks(f, now, shown, 22, PB_DRIFT_VOLTS.sparks),
};

Object.assign(PB_AURA_LOOKS, { 1007: PB_KORAIDON_POWER, '1008-0001': PB_MIRAIDON_POWER });
