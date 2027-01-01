// Engine patch 49-mega-evolution: the Primal Reversion of Kyogre and Groudon, as the games show it. No Key Stone and no trainer's wish
// has a part in it: the orb wakes the power nature had in the first days, and that changes them. The engine played its Mega Evolution
// here, words and all.
//
//   light   a ball of light swells out of the Pokémon until nothing else is seen of it
//   gem     the light sets into a gem as large as the Pokémon, blue for Kyogre, crimson for Groudon, its facets glittering
//   dark    the gem goes dark, light circles it, and the sign lights up in it, α for Kyogre, Ω for Groudon; meanwhile the gem grows
//           to the Primal form's size, and cracks of light run through it
//   reveal  it bursts, and the Primal form roars before its sign, Kyogre in blue mist, Groudon in fire
//
// Uses what prelude.js draws with, and pbDrawFire (patch 33).

/** Ticks of each part, as long in all as a Mega Evolution. `change`: when, in the dark, the form changes, hidden in the gem. */
const PB_PRIMAL_TICKS = { light: 70, gem: 58, dark: 118, reveal: 89, change: 72 };

/**
 * The signs, as pbDrawMegaSymbol draws them: `top` from the middle to the top, `strokes` of [x, y, half the thickness], `shapes`, the
 * parts that end in a point, and `mirror`, how the other half lies to this one.
 */
const PB_PRIMAL_ALPHA = {
  top: 235,
  mirror: [1, -1],
  strokes: [Array.from({ length: 19 }, (_, i) => [Math.cos((i / 18) * Math.PI) * 131 - 40, -Math.sin((i / 18) * Math.PI) * 131, 28])],
  shapes: [
    [
      [100, 10],
      [128, 10],
      [130, -35],
      [160, -82],
      [165, -132],
      [195, -179],
      [177, -212],
      [155, -235],
      [117, -222],
      [110, -197],
      [93, -172],
      [103, -147],
      [94, -100],
    ],
  ],
  shades: [null, [[6, 30, 84], 1], [[70, 226, 255], 1]],
};
const PB_PRIMAL_OMEGA = {
  top: 156,
  mirror: [-1, 1],
  strokes: [
    Array.from({ length: 16 }, (_, i) => {
      const angle = -Math.PI / 2 + (i / 15) * 2.27; // from the top round to the foot
      return [Math.cos(angle) * 118, Math.sin(angle) * 118 - 9, 28];
    }),
  ],
  shapes: [
    [
      [135, 45],
      [140, 71],
      [210, 96],
      [150, 104],
      [110, 121],
      [85, 156],
      [72, 130],
      [50, 106],
      [17, 78],
      [50, 61],
    ],
  ],
  shades: [null, [[84, 16, 4], 1], [[255, 148, 22], 1]],
};

/** Shades from one colour to the next, `count` of them, for bands of light: [colour, alpha], after the empty first one. */
const pbPrimalBands = (count, ...stops) => [
  null,
  ...Array.from({ length: count }, (_, i) => {
    const at = (i / (count - 1)) * (stops.length - 1),
      from = Math.min(stops.length - 2, Math.floor(at)),
      [r, g, b, a] = stops[from].map((value, c) => pbLmLerp(value, stops[from + 1][c], at - from));
    return [[Math.round(r), Math.round(g), Math.round(b)], a];
  }),
];

/** How each of the two looks: its sign, the ball of light, the gem lit and dark, the light round it, the flames it comes out of. */
const PB_PRIMAL_LOOKS = {
  KYOGRE: {
    sign: PB_PRIMAL_ALPHA,
    glow: [40, 120, 255],
    ball: pbPrimalBands(14, [30, 70, 255, 0.05], [40, 130, 255, 0.5], [90, 215, 255, 0.95], [255, 255, 255, 1]),
    gem: pbPrimalBands(8, [22, 30, 150, 1], [64, 96, 232, 1], [140, 206, 255, 1], [255, 255, 255, 1]),
    dark: pbPrimalBands(8, [5, 9, 34, 1], [14, 26, 78, 1], [40, 62, 122, 1]),
    arcs: PB_MEGA_BLUE,
    rays: pbPrimalBands(6, [70, 120, 255, 0.06], [140, 190, 255, 0.3], [236, 246, 255, 0.7]),
    flames: [
      [[30, 60, 210], 0.4],
      [[36, 96, 240], 0.72],
      [[52, 150, 255], 0.84],
      [[96, 206, 255], 0.92],
      [[184, 242, 255], 1],
      [[255, 255, 255], 1],
    ],
    flash: [120, 236, 255],
    text: [40, 130, 255],
  },
  GROUDON: {
    sign: PB_PRIMAL_OMEGA,
    glow: [255, 50, 170],
    ball: pbPrimalBands(14, [200, 20, 160, 0.05], [235, 60, 190, 0.5], [255, 160, 225, 0.95], [255, 255, 255, 1]),
    gem: pbPrimalBands(8, [120, 4, 40, 1], [224, 40, 92, 1], [255, 156, 188, 1], [255, 255, 255, 1]),
    dark: pbPrimalBands(8, [22, 4, 10, 1], [60, 12, 24, 1], [112, 48, 58, 1]),
    arcs: [null, [[255, 60, 140], 0.16], [[240, 40, 120], 0.55], [[255, 100, 160], 1], [[255, 190, 215], 1], [[255, 255, 255], 1]],
    rays: pbPrimalBands(6, [255, 80, 160, 0.06], [255, 160, 200, 0.3], [255, 240, 248, 0.7]),
    flames: PB_FIRE_STYLES,
    flash: [255, 226, 130],
    text: [225, 60, 20],
  },
};

/** The facets of the gem, as triangles of [x, y] in a circle of radius 1: a fan in the middle and two rings of them round it. */
const PB_PRIMAL_FACETS = (() => {
  const SIDES = 10,
    corner = (ring, i) => {
      const n = i % SIDES,
        angle = ((n + ring / 2 + (pbLmNoise(60 + ring * SIDES + n) - 0.5) * 0.4) / SIDES) * Math.PI * 2,
        r = [0.32, 0.7, 1][ring] * (0.93 + 0.07 * pbLmNoise(90 + ring * SIDES + n));
      return [Math.cos(angle) * r, Math.sin(angle) * r];
    };
  return Array.from({ length: SIDES }, (_, i) => [
    [[0, 0], corner(0, i), corner(0, i + 1)],
    ...[0, 1].flatMap((ring) => [
      [corner(ring, i), corner(ring, i + 1), corner(ring + 1, i)],
      [corner(ring + 1, i), corner(ring + 1, i + 1), corner(ring, i + 1)],
    ]),
  ])
    .flat()
    .map((corners, i) => ({
      corners,
      x: (corners[0][0] + corners[1][0] + corners[2][0]) / 3,
      y: (corners[0][1] + corners[1][1] + corners[2][1]) / 3,
      tone: pbLmNoise(i + 130),
    }));
})();

/** The cracks that run through it: some of its facets' edges, each [from, to] outwards, and bent on its way. */
const PB_PRIMAL_CRACKS = (() => {
  const far = ([x, y]) => Math.hypot(x, y),
    edges = new Map();
  for (const { corners } of PB_PRIMAL_FACETS)
    corners.forEach((corner, i) => {
      const edge = [corner, corners[(i + 1) % 3]].sort((a, z) => far(a) - far(z));
      if (far(edge[1]) - far(edge[0]) > 0.15) edges.set(edge.join(), edge); // not those that run round
    });
  return [...edges.values()]
    .filter((_, i) => pbLmNoise(i + 400) > 0.42)
    .map(([from, to], i) => {
      const bend = (axis) => (from[axis] + to[axis]) / 2 + (pbLmNoise(i * 2 + axis + 440) - 0.5) * 0.12;
      return [from, [bend(0), bend(1)], to];
    });
})();
/** The light inside it, seen as it comes apart. */
const PB_PRIMAL_HEART = pbPrimalBands(12, [255, 170, 40, 0.04], [255, 214, 90, 0.5], [255, 246, 190, 0.95], [255, 255, 255, 1]);

/** A ball of light of radius r about (x, y), white in its middle, fading out all round. */
function pbDrawPrimalBall(ctx, x, y, r, shades, alpha) {
  if (r < 2 || alpha <= 0.02) return;
  const sheet = pbLightSheet(x - r, y - r, x + r, y + r),
    bands = shades.length - 1;
  for (let i = 0; i < bands; i++) sheet.stamp(x, y, r * (1 - (i / bands) * 0.58), i + 1);
  sheet.draw(ctx, shades, alpha);
}

/** Thin streaks of light thrown off (x, y), from r out to about three times as far. */
function pbDrawPrimalStreaks(ctx, x, y, r, t, alpha) {
  if (alpha <= 0.02) return;
  const far = r * 3.2 + 30,
    sheet = pbLightSheet(x - far, y - far, x + far, y + far);
  for (let i = 0; i < 26; i++) {
    const turn = t / 22 + pbLmNoise(i + 200),
      gone = turn % 1,
      angle = (i / 26 + pbLmNoise(i * 7 + Math.floor(turn)) * 0.09) * Math.PI * 2,
      from = r * (0.9 + gone * 1.4),
      length = (r * 0.5 + 14) * Math.sin(Math.PI * gone);
    for (let d = 0; d < length; d++)
      sheet.stamp(x + Math.cos(angle) * (from + d), y + Math.sin(angle) * (from + d), 1.5 * Math.sin((Math.PI * d) / length), 1);
  }
  sheet.draw(ctx, [null, [[236, 244, 255], 0.75]], alpha);
}

/**
 * The gem, r from its middle to its rim.
 * @param {object} look  one of PB_PRIMAL_LOOKS
 * @param {number} lit  1: glittering, 0: dark
 * @param {number} white  0..1: still more light than gem
 * @param {number} apart  how far its facets have come apart, in radii
 * @param {number} left  1: its facets whole, 0: shrunk to nothing
 */
function pbDrawPrimalGem(ctx, x, y, r, t, look, { lit, white = 0, apart = 0, left = 1, alpha = 1 }) {
  const reach = r * (1 + apart) + 3,
    sheet = pbLightSheet(x - reach, y - reach, x + reach, y + reach),
    count = look.gem.length - 1,
    shades = look.gem.map((shade, i) => shade && [shade[0].map((value, c) => Math.round(pbLmLerp(look.dark[i][0][c], value, lit))), 1]);
  shades.push([look.arcs[4][0], 0.45 + 0.55 * lit]); // its rim
  for (const { corners, x: cx, y: cy, tone } of PB_PRIMAL_FACETS) {
    // Light from under it, and a gleam that wanders from facet to facet.
    const gleam = Math.max(0, Math.sin(t * 0.09 + cx * 2.6 - cy * 1.9 + tone * 2.4)),
      bright = 0.3 + 0.24 * cy + 0.55 * (tone - 0.3) + 0.4 * gleam * lit + white,
      shift = apart * (0.6 + 0.8 * tone),
      place = ([px, py]) => [x + (cx * (1 + shift) + (px - cx) * left) * r, y + (cy * (1 + shift) + (py - cy) * left) * r];
    sheet.fill(corners.map(place), Math.min(count, Math.max(1, 1 + Math.floor(bright * count))));
    if (!apart && Math.hypot(...corners[0]) > 0.85) sheet.line(place(corners[0]), place(corners[1]), 0.8, count + 1);
  }
  sheet.draw(ctx, shades, alpha);
}

/** Cracks of light in the gem, `far` (0..1) of the way from its middle to its rim. */
function pbDrawPrimalCracks(ctx, x, y, r, t, far) {
  const sheet = pbLightSheet(x - r - 8, y - r - 8, x + r + 8, y + r + 8),
    place = ([px, py]) => [x + px * r, y + py * r];
  PB_PRIMAL_CRACKS.forEach((crack, i) => {
    const flicker = 0.75 + 0.35 * Math.sin(t * 0.8 + i * 2.3);
    for (let part = 0; part < 2; part++) {
      const [from, to] = [crack[part], crack[part + 1]],
        run = Math.min(1, (far * 1.15 - Math.hypot(...from)) / 0.2);
      if (run <= 0) return;
      const end = place(from.map((value, axis) => pbLmLerp(value, to[axis], run))),
        thick = (0.5 + 1.3 * far) * (1.25 - Math.hypot(...to) * 0.6) * flicker; // finest at the rim
      sheet.line(place(from), end, thick * 3 + 1, 1);
      sheet.line(place(from), end, thick * 1.7, 2);
      sheet.line(place(from), end, thick, 5);
    }
  });
  sheet.draw(ctx, PB_MEGA_GOLD);
}

/** Arcs of light circling the gem on tilted rings, `lit` (0..1). */
function pbDrawPrimalArcs(ctx, x, y, r, t, shades, lit) {
  if (lit <= 0.02) return;
  const far = r * 1.75 + 8,
    sheet = pbLightSheet(x - far, y - far, x + far, y + far);
  for (let i = 0; i < 5; i++) {
    const tilt = i * 1.32 + 0.3,
      out = r * (1.22 + 0.11 * i) + 4,
      flat = 0.45 + 0.5 * pbLmNoise(i + 230),
      head = t * (0.11 + 0.012 * i) * (i % 2 ? -1 : 1) + i * 2.1,
      steps = Math.ceil(out * 2);
    for (let n = 0; n <= steps; n++) {
      const u = n / steps,
        angle = head + u * 2.1 * lit,
        px = Math.cos(angle) * out,
        py = Math.sin(angle) * out * flat;
      sheet.dot(
        x + px * Math.cos(tilt) - py * Math.sin(tilt),
        y + px * Math.sin(tilt) + py * Math.cos(tilt),
        (0.9 + r / 60) * Math.sin(Math.PI * u),
      );
    }
  }
  sheet.draw(ctx, shades, lit);
}

/** A bed of flame, `wide` to each side of (x, y) and `tall`, burning out as `out` goes from 0 to 1. Drawn small and enlarged as the
 *  sprite of a giant is, or its licks would be specks beside it. */
function pbDrawPrimalFlames(ctx, x, y, wide, tall, t, flames, out) {
  if (out >= 1) return;
  const scale = Math.max(1, Math.round(wide / 45)),
    half = wide / scale,
    r = tall / scale;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(scale, scale);
  pbDrawFire(
    ctx,
    0,
    0,
    (dx, dy) => pbFireStrokeHeat(dx + half, dy, 2 * half, 0, r, r, PB_FIRE_UP),
    half + r * 1.8,
    t,
    PB_FIRE_UP,
    4,
    out,
    flames,
  );
  ctx.restore();
}

/**
 * A Pokémon's Primal Reversion, a tick a step; the battle waits (b.cinematic) until it is over. The arguments are pbMegaEvolution's.
 */
function* pbPrimalReversion(b, team, f, form, { glow, callOut, settle, drawSprite, spriteNow }) {
  const { light, gem, dark, reveal, change } = PB_PRIMAL_TICKS,
    look = PB_PRIMAL_LOOKS[form.name.replace(/^PRIMAL /, '')],
    rng = b.vrng,
    name = pbCalledName(f),
    oldHeight = f.bodyH;
  let part = 'light',
    now = 0, // ticks into the part
    height = oldHeight; // of the form the gem is made for: it grows from the old one's to the new one's
  const spot = () => ({ x: f.x, y: f.y - f.z - height * 0.5 }),
    gemSize = () => Math.max(20, height * 0.44);

  pbMegaBegin(b, team, f, form);
  callOut(b, team, `${name}, Primal Reversion!`);

  const show = b.visual({
    layer: 'top',
    owner: b,
    draw: (ctx, t) => {
      const at = spot(),
        r = gemSize();
      glow(ctx, at.x, at.y, r * 2.6, look.glow, part === 'dark' ? 0.4 : 0.8 * (part === 'reveal' ? 1 - pbMegaPart(now, 20, 70) : 1));
      if (part === 'light') {
        const grown = pbMegaEase(now / 46) * (1 + 0.04 * Math.sin(t * 0.7));
        pbDrawMegaRays(ctx, at.x, at.y, r * 2.4 * grown, t, grown, look.rays);
        pbDrawPrimalStreaks(ctx, at.x, at.y, r * grown, t, grown);
        if (now > 48) pbDrawPrimalGem(ctx, at.x, at.y, r, t, look, { lit: 1, white: 0.6, alpha: pbMegaPart(now, 48, light) });
        pbDrawPrimalBall(ctx, at.x, at.y, r * 1.5 * grown, look.ball, 1);
      } else if (part === 'gem') {
        const lit = 1 - pbMegaPart(now, 30, gem);
        pbDrawMegaRays(ctx, at.x, at.y, r * 2.4, t, lit, look.rays);
        pbDrawPrimalStreaks(ctx, at.x, at.y, r, t, lit);
        pbDrawPrimalGem(ctx, at.x, at.y, r, t, look, { lit, white: 0.6 * (1 - pbMegaPart(now, 0, 26)) });
        pbDrawPrimalBall(ctx, at.x, at.y, r * 1.5 * (1 - 0.6 * pbMegaPart(now, 0, 20)), look.ball, 1 - pbMegaPart(now, 2, 20));
      } else if (part === 'dark') drawDark(ctx, at, r, t);
      else drawReveal(ctx, at, r, t);
    },
  });
  const drawDark = (ctx, at, r, t) => {
    const cracked = pbMegaPart(now, change + 6, dark - 6),
      apart = 0.16 * pbMegaPart(now, dark - 22, dark) ** 2,
      lit = pbMegaPart(now, 12, 26);
    pbDrawPrimalBall(ctx, at.x, at.y, r * (1 + 4 * apart), PB_PRIMAL_HEART, Math.min(1, apart * 20));
    pbDrawPrimalGem(ctx, at.x, at.y, r, t, look, { lit: 0, apart });
    pbDrawMegaSymbol(ctx, at.x, at.y, r * 0.56 * (1.4 - 0.4 * lit), lit * (0.88 + 0.12 * Math.sin(t * 0.3)), look.sign);
    if (cracked > 0) pbDrawPrimalCracks(ctx, at.x, at.y, r * (1 + apart), t, cracked);
    pbDrawPrimalArcs(ctx, at.x, at.y, r, t, look.arcs, Math.min(1, now / 16) * (1 - pbMegaPart(now, dark - 26, dark - 8)));
  };
  const drawReveal = (ctx, at, r, t) => {
    const shown = 1 - pbMegaPart(now, 48, 72),
      out = pbMegaPart(now, 34, 84),
      wide = f.bodyH * 0.55;
    pbDrawMegaRays(ctx, at.x, at.y, r * 2.4 * pbMegaEase(now / 10), t, 1 - pbMegaPart(now, 30, 60), look.rays);
    pbDrawPrimalFlames(ctx, f.x, f.y - f.z, wide, f.bodyH * 0.4, t, look.flames, out);
    // The sign breaks out with it, then stands over its back, larger than itself.
    const sign = (alpha) => pbDrawMegaSymbol(ctx, at.x, at.y - f.bodyH * 0.3, r * (0.7 + 0.5 * pbMegaEase(now / 14)), alpha, look.sign);
    sign(0.95 * shown);
    if (b.pbIs3DView !== true) {
      pbMegaSprite(ctx, f, spriteNow, (sprite) => {
        drawSprite(ctx, sprite);
        if (f.megaGlow > 0) drawSprite(ctx, sprite, [255, 255, 255], 1, f.megaGlow);
      });
    }
    sign(0.8 * (1 - pbMegaPart(now, 14, 34)));
    pbDrawPrimalFlames(ctx, f.x, f.y - f.z + f.bodyH * 0.2, wide * 0.8, f.bodyH * 0.12, t + 30, look.flames, out);
    if (now < 26) pbDrawPrimalGem(ctx, at.x, at.y, r, t, look, { lit: 0.7, apart: 0.2 + 1.9 * pbMegaEase(now / 26), left: 1 - now / 26 });
  };

  b.sfx('beam_charge', 0.9, f.x, 0.8);
  for (now = 0; now < light; now++) {
    b.dimT = 0.7 * Math.min(1, now / 30);
    f.megaGlow = Math.min(1, now / 18);
    f.alpha = 1 - pbMegaPart(now, 24, 40); // nothing is seen of it past the ball
    b.shakeAdd(0.01);
    yield;
  }
  part = 'gem';
  f.megaGlow = f.alpha = 0;
  b.sfx('mega_xy_chime', 1, f.x, 0.8);
  b.flash(look.flash, 0.25, 10);
  for (now = 0; now < gem; now++) {
    b.dimT = 0.7;
    if (now === 26) b.sfx('twinkle', 0.9, f.x, 0.9);
    yield;
  }
  part = 'dark';
  for (now = 0; now < dark; now++) {
    b.dimT = 0.7;
    if (now === 12) b.sfx('mega_xy_charge', 1, f.x, 0.8);
    if (now === change) {
      f.megaEvolve(form);
      f.play(f.sp.anims.Charge ? 'Charge' : 'Idle', { loop: true });
      b.sfx('shatter', 0.6, f.x, 1.3);
    }
    if (now >= change) {
      height = pbLmLerp(oldHeight, f.bodyH, pbMegaEase(pbMegaPart(now, change, dark - 6)));
      b.shakeAdd(0.03);
    }
    yield;
  }
  part = 'reveal';
  height = f.bodyH;
  f.alpha = 1;
  const at = spot();
  pbMegaBurst(
    b,
    f,
    at,
    look.gem.slice(3).map(([color]) => color),
  );
  b.flash(look.flash, 0.75, 14);
  pbMegaWords(b, f, at, `${form.name}!`, look.text, `${name}'s Primal Reversion!`);
  for (now = 0; now < reveal; now++) {
    b.dimT = 0.62 * (1 - pbMegaPart(now, 40, 70));
    f.megaGlow = Math.max(0, 1 - now / 16);
    if (now === 8) {
      f.play(f.sp.anims.Attack ? 'Attack' : 'Idle');
      pbMegaFaceFoe(f);
    }
    if (now === 50 && b.pbMegaShot) b.pbMegaShot.leaving = true; // it pulls back to everybody before the battle goes on
    if (now < 44 && now % 2) pbPrimalSparks(b, f, look);
    yield;
  }
  pbMegaFinish(b, team, f, show, settle);
}

/** Bits of its flame carried up off a Primal form: embers for Groudon, droplets for Kyogre. */
function pbPrimalSparks(b, f, look) {
  const rng = b.vrng;
  b.fx.add({
    x: f.x + rng.range(-0.6, 0.6) * f.bodyH,
    y: f.y - f.z - rng.range(0, 0.3) * f.bodyH,
    vx: rng.range(-0.5, 0.5),
    vy: -rng.range(1.2, 2.8),
    drag: 0.01,
    life: rng.int(24, 44),
    size: rng.range(2, 3.4),
    size1: 1,
    stops: [
      [0, look.flames[4][0], 1],
      [0.5, look.flames[3][0], 1],
      [1, look.flames[1][0], 0],
    ],
    shape: 'px',
    glow: 2,
  });
}
