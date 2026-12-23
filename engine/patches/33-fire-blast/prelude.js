// Engine patch 33-fire-blast: the Fire Blast nearly every Pokémon borrows (moltresRG:Fire Blast) redrawn after the anime, where the
// user draws a deep breath and breathes out a blast of orange fire in the shape of 大 (its Japanese name is Daimonji, "the character
// 大"). The engine drew Moltres pouring ribbons of flame out of its wings into a spiked star, so a borrower's paws grew two loops of
// rope, and its fire was rings of pointed, dark-edged triangles.
//
//   gathering  embers are drawn in and a ball of fire grows in front of the mouth (Moltres still fans its wings, embers off their tips)
//   flight     the ball unfolds into a small 大 trailing fire
//   impact     the 大 bursts open over the target, burns, and breaks up into embers from its edges in
//
// Every flame is one thing: a heat field (hot along a ball's centre or the strokes of 大) with soft noise streaming through it, cut
// into bands of colour pixel by pixel. That gives round, swaying licks that tear off, never spikes or an outline.
// The move's rules and timing are the engine's own (edits.js). Uses pbWaterPixels (patch 09) and pbLmOrbAtMouth (patch 07).

/** The fire's bands, coolest first: [heat it starts at, colour, alpha]. The coolest is see-through, so the edge is soft. */
const PB_FIRE_BANDS = [
  [0, [190, 36, 12], 0.45],
  [0.1, [226, 62, 14], 0.95],
  [0.25, [255, 118, 24], 1],
  [0.46, [255, 184, 48], 1],
  [0.7, [255, 234, 138], 1],
  [0.95, [255, 253, 232], 1],
];
const PB_FIRE_STYLES = PB_FIRE_BANDS.map(([, color, alpha]) => [color, alpha]); // as pbWaterPixels draws them
const PB_FIRE_GLOW = [255, 120, 36];
const PB_FIRE_EMBERS = [
  [0, [255, 250, 210], 1],
  [0.35, [255, 190, 60], 1],
  [0.75, [240, 90, 20], 0.9],
  [1, [120, 20, 5], 0],
];

const PB_FIRE_BLAST = {
  ballRadius: 11, // the gathered ball's, in battle units (a sprite's pixels)
  /** 大 about its crossing point, at scale 1: [x, y of a stroke's end, radius at the crossing, radius at the end]. */
  strokes: [
    [0, -42, 16, 8],
    [-47, -2, 15, 8],
    [47, -2, 15, 8],
    [-34, 48, 16, 8],
    [34, 48, 16, 8],
  ],
  flightScale: 0.52, // of 大 as it arrives
  burstScale: 1.2,
  unfoldDistance: 60, // it flies this far as it turns from a ball into 大
  burst: { open: 9, burn: 26, life: 58 }, // ticks: open by, starts to burn out at, gone at
};

/** Smooth noise 0..1 over the plane: rounded bumps one unit apart, repeating every 32. Read from a table of 8 steps a unit: a burst asks
 *  for tens of thousands of values a frame. */
const pbFireNoise = (() => {
  const UNITS = 32,
    STEPS = 8,
    SIZE = UNITS * STEPS,
    bump = (x, y) => pbLmNoise((y % UNITS) * UNITS + (x % UNITS)),
    smooth = (u) => u * u * (3 - 2 * u);
  let table = null;
  return (x, y) => {
    table ||= Float32Array.from({ length: SIZE * SIZE }, (_, i) => {
      const x0 = Math.floor((i % SIZE) / STEPS),
        y0 = Math.floor(i / SIZE / STEPS),
        u = smooth((i % STEPS) / STEPS),
        top = pbLmLerp(bump(x0, y0), bump(x0 + 1, y0), u),
        low = pbLmLerp(bump(x0, y0 + 1), bump(x0 + 1, y0 + 1), u);
      return pbLmLerp(top, low, smooth((Math.floor(i / SIZE) % STEPS) / STEPS));
    });
    return table[(Math.floor(y * STEPS) & (SIZE - 1)) * SIZE + (Math.floor(x * STEPS) & (SIZE - 1))];
  };
})();

/** How hot (dx, dy) from the nearest point of a ball or stroke of radius r is: 1 on it, 0 at its edge. Fire reaches further the way it
 *  streams (`flow`, a unit vector), `lick` times as far: it licks up off a still flame and back off a flying one. */
function pbFireHeat(dx, dy, r, flow, lick = 2.2) {
  const along = dx * flow.x + dy * flow.y,
    across = dy * flow.x - dx * flow.y,
    far = along > 0 ? along / lick : along * 1.15;
  return 1 - Math.sqrt(far * far + across * across) / r; // not Math.hypot: many times slower, and this runs for every pixel
}

/** The heat of a ball of fire: full nearly to its edge, so it stays round, under a crown of licks a ball's own width wide. */
const pbFireBallHeat = (dx, dy, r, flow) =>
  Math.max(1 - (1 - pbFireHeat(dx, dy, r, flow, 1)) ** 2, pbFireHeat(dx - flow.x * r * 0.5, dy - flow.y * r * 0.5, r * 0.95, flow, 1.9));

/** The heat of a stroke of fire from (0, 0) to (ex, ey), its radius r0 there narrowing to r1. */
function pbFireStrokeHeat(dx, dy, ex, ey, r0, r1, flow) {
  const u = Math.max(0, Math.min(1, (dx * ex + dy * ey) / (ex * ex + ey * ey || 1)));
  return pbFireHeat(dx - ex * u, dy - ey * u, pbLmLerp(r0, r1, u), flow);
}

const PB_FIRE_UP = { x: 0, y: -1 };

/** The heat of 大 of that scale at (dx, dy) from its crossing point, licking upwards. Read from a table made once at scale 1: worked
 *  out for every pixel of every frame, its five strokes took longer than the rest of the fire. */
const pbFireDaiHeat = (() => {
  const HALF = 96, // the table's half-width: further out there is no fire
    SIZE = 2 * HALF + 1;
  let table = null;
  return (dx, dy, scale) => {
    table ||= Float32Array.from({ length: SIZE * SIZE }, (_, i) => {
      const x = (i % SIZE) - HALF,
        y = Math.floor(i / SIZE) - HALF;
      return Math.max(...PB_FIRE_BLAST.strokes.map(([ex, ey, r0, r1]) => pbFireStrokeHeat(x, y, ex, ey, r0, r1, PB_FIRE_UP)));
    });
    const x = Math.round(dx / scale) + HALF,
      y = Math.round(dy / scale) + HALF;
    return x >= 0 && y >= 0 && x < SIZE && y < SIZE ? table[y * SIZE + x] : -9;
  };
})();

/**
 * Draws a flame: the heat field with noise streaming through it along `flow`, in bands of colour.
 * @param {(dx: number, dy: number) => number} heatAt  the still flame's heat round (x, y), 0 at its edge, 1 at its hottest
 * @param {number} reach  how far from (x, y) the flame can reach
 * @param {number} t  the frame
 * @param {{x: number, y: number}} flow  unit vector: the way the fire streams
 * @param {number} sway  how far it sways from side to side, in pixels
 * @param {number} [out]  0..1: burnt out, from its edges in, tearing into shreds
 * @param {Array} [styles]  its bands' [colour, alpha], coolest first, for a flame that is not fire's own colour
 */
function pbDrawFire(ctx, x, y, heatAt, reach, t, flow, sway, out = 0, styles = PB_FIRE_STYLES) {
  const pixels = pbWaterPixels(),
    cx = Math.round(x),
    cy = Math.round(y),
    size = Math.ceil(reach),
    coldest = Math.max(-0.7, (1.3 * out - 0.8) / 0.45), // below this no noise can light it
    step = Math.floor(t / 2) * 2, // redrawn every other tick, as a hand-drawn flame is
    row = new Float32Array(2 * size + 1),
    // The whole flame sways: every row and column of it slides a little, so no stroke stays a straight bar.
    slide = (n, seed) => (pbFireNoise(n / 12 + seed, step / 14) - 0.5) * 2 * sway,
    slideY = row.map((_, i) => slide(i, 40));
  for (let dy = -size; dy <= size; dy++) {
    const slideX = slide(dy, 8);
    let hottest = -1;
    for (let dx = -size; dx <= size; dx++) {
      let heat = heatAt(dx + slideX, dy + slideY[dx + size]);
      if (heat <= coldest) heat = -1;
      else {
        const along = dx * flow.x + dy * flow.y,
          across = dy * flow.x - dx * flow.y;
        // Long licks and the smaller ones riding on them, both streaming along the flow, the small ones faster.
        const licks =
          pbFireNoise(across / 6, (along - step * 1.1) / 11) * 0.65 + pbFireNoise(across / 3 + 20, (along - step * 1.7) / 6) * 0.35;
        // The cooler the fire the more the noise sways it: a steady heart, an edge that licks up and tears off.
        heat += (licks - 0.5) * (0.5 + 1.1 * (1 - heat) + out) - out * 1.8;
      }
      row[dx + size] = heat;
      hottest = Math.max(hottest, heat);
    }
    // Each band is drawn under the hotter ones, not beside them, so no seam shows between two.
    for (let band = 0; band < PB_FIRE_BANDS.length && hottest > PB_FIRE_BANDS[band][0]; band++)
      for (let i = 0, from = -1; i <= row.length; i++) {
        const lit = row[i] > PB_FIRE_BANDS[band][0];
        if (lit && from < 0) from = i;
        else if (!lit && from >= 0) {
          pixels.add(band, cx - size + from, cy + dy, i - from);
          from = -1;
        }
      }
  }
  pixels.draw(ctx, styles, 1);
}

/** Where the ball gathers, grown k (0..1): just in front of the mouth, whoever uses the move; its licks stay off the head. */
const pbFireBlastSpot = (user, k, raised) => pbLmOrbAtMouth(user, user.ang, PB_FIRE_BLAST.ballRadius * k + 1, raised);

/** Draws the move until it lands. `state` is the engine's: orb (0..1) at (ox, oy) as it gathers; then ball { x, y, ang, gone (the
 *  distance flown) } and tr, the points it came through, oldest first. `facing` is the user's. */
function pbDrawFireBlast(ctx, t, state, facing, glow) {
  const { ball, orb, tr } = state,
    R = PB_FIRE_BLAST.ballRadius;
  if (!ball) {
    if (orb <= 0.02) return;
    const r = R * orb,
      // It licks up and away from the user: straight up, the flames of one facing the viewer would cover its head.
      lean = { x: Math.cos(facing) * 0.4, y: Math.sin(facing) * 0.9 - 0.6 },
      length = Math.hypot(lean.x, lean.y),
      flow = { x: lean.x / length, y: lean.y / length };
    glow(ctx, state.ox, state.oy, r * 4, PB_FIRE_GLOW, 0.5);
    pbDrawFire(ctx, state.ox, state.oy, (dx, dy) => pbFireBallHeat(dx, dy, r, flow), r * 3.5, t, flow, r * 0.2);
    return;
  }
  const unfold = Math.min(1, ball.gone / PB_FIRE_BLAST.unfoldDistance),
    scale = PB_FIRE_BLAST.flightScale * (0.2 + 0.8 * unfold), // at first small enough to be lost in the ball
    back = { x: -Math.cos(ball.ang), y: -Math.sin(ball.ang) },
    r = R * (1 - 0.25 * unfold),
    tail = tr[0] || ball; // the fire it trails reaches back to here
  glow(ctx, ball.x, ball.y, R * 5, PB_FIRE_GLOW, 0.6);
  const heatAt = (dx, dy) =>
    Math.max(
      pbFireBallHeat(dx, dy, r, back),
      // Small, its strokes are drawn fuller and no hotter than yellow: thin white-hot ones made it a starfish.
      Math.min(0.72, pbFireDaiHeat(dx, dy, scale) + 0.4),
      pbFireStrokeHeat(dx, dy, tail.x - ball.x, tail.y - ball.y, r, 2, back) * 0.75,
    );
  pbDrawFire(ctx, ball.x, ball.y, heatAt, Math.max(60 * scale, pbLmDistance(ball, tail) + r * 2) + 10, t, back, 3);
}

/** The 大 bursting open where the blast landed: it springs open, burns, then burns out into embers.
 *  @param {{x: number, y: number}} at  its crossing point on screen
 *  @param {number} groundY  the ground under it
 *  @param {object} [colours]  of a fire that is not orange: its glow, its embers' and its flames' (pbDrawFire's styles) */
function pbFireBlastBurst(b, { x, y: cy }, groundY, glow, { glowing = PB_FIRE_GLOW, embers = PB_FIRE_EMBERS, styles } = {}) {
  const rng = b.vrng,
    { open, burn, life } = PB_FIRE_BLAST.burst,
    full = PB_FIRE_BLAST.burstScale;
  const opened = (age) => {
    const u = Math.min(1, (age + 1) / open) - 1;
    return full * (1 + 2.2 * u * u * u + 1.2 * u * u); // a little past its size, then settling
  };
  b.visual({
    layer: 'top',
    owner: 'arena',
    life,
    update: (age) => {
      if (age > life - 14) return;
      for (let i = 0; i < 2; i++) {
        const [ex, ey] = rng.pick(PB_FIRE_BLAST.strokes),
          u = rng.range(0.1, 1.05) * opened(age);
        b.fx.add({
          x: x + ex * u + rng.range(-6, 6),
          y: cy + ey * u + rng.range(-6, 6),
          vx: rng.range(-0.4, 0.4),
          vy: -rng.range(0.6, 1.7),
          turb: 0.2,
          life: rng.int(18, 34),
          size: rng.range(1.2, 2.6),
          size1: 0.6,
          stops: embers,
          shape: 'px',
        });
      }
    },
    draw: (ctx, t, age) => {
      const scale = opened(age),
        out = Math.max(0, (age - burn) / (life - burn));
      glow(ctx, x, cy, 130 * (scale / full), glowing, 0.5 * (1 - out));
      pbDrawFire(ctx, x, cy, (dx, dy) => pbFireDaiHeat(dx, dy, scale), 74 * scale, t, PB_FIRE_UP, 6 * scale, out, styles);
    },
  });
  b.fx.add({
    x,
    y: groundY,
    life: 20,
    size: 8,
    size1: 78,
    stops: embers,
    shape: 'ring',
    layer: 'ground',
    width: 3,
    add: true,
    squash: 0.5,
  });
}
