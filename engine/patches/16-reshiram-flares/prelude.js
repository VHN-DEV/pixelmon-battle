// Engine patch 16-reshiram-flares: Reshiram's own Blue Flare and Fusion Flare, after the anime, in place of the engine's (a pillar
// of blue fire rising from a rune circle under the target; a cartoon sun on a chain of beads, held over Reshiram's head).
//
//   Blue Flare    a ring of blue fire rises round it, the turbine on its tail and the marks on its body glow red (its Black
//                 and White sprite) and fire shoots out of the turbine (orange, as in the anime), as light-blue fire gathers in
//                 front of its mouth; the turbine flaring up, it breathes a powerful stream of it at the target (the anime),
//                 which is engulfed in beautiful blue flames. 20% burn.
//   Fusion Flare  a ring of orange fire rises round it and its turbine glows and fires the same as an orb of orange fire grows
//                 in front of its mouth (the anime); the turbine flaring up, it hurls the orb, which bursts in a great blast
//                 of fire.
//
// The rules are the engine's moves' (power, range, cooldown, Blue Flare's 20% burn, Fusion Flare's knock-back); they are drawn
// with patch 07's shapes (pbLmChargedBeam, pbLmChargedOrb). pbAddReshiramFlares puts them on the engine's Reshiram (edits.js).

/** Colours [r, g, b] and particle ramps of the two flares. */
const PB_RS = {
  blue: { halo: [80, 160, 255], rim: [140, 210, 255], core: [240, 250, 255] },
  /** The flame stream's layers, outside in: [radius as a share of its width, colour, alpha]. */
  blueLayers: [
    [1, [40, 100, 240], 0.45],
    [0.72, [110, 190, 255], 0.7],
    [0.38, [235, 248, 255], 0.95],
  ],
  blueStops: [
    [0, [255, 255, 255], 1],
    [0.2, [200, 240, 255], 1],
    [0.5, [90, 180, 255], 1],
    [0.8, [40, 90, 230], 0.8],
    [1, [20, 30, 120], 0],
  ],
  orange: [255, 140, 40],
  /** The fireball's layers, outside in: [radius as a share of its radius, colour, alpha (1 when left out)]. */
  fireLayers: [
    [1.3, '#ff5a10', 0.45], // a haze of flame licking out round it
    [1, '#d8360c'],
    [0.8, '#ff7a1a'],
    [0.55, '#ffc04a'],
    [0.3, '#fff4c8'],
  ],
  fireStops: [
    [0, [255, 255, 230], 1],
    [0.25, [255, 220, 120], 1],
    [0.55, [255, 140, 40], 1],
    [0.85, [220, 50, 10], 0.8],
    [1, [80, 10, 0], 0],
  ],
  /** The fire of the turbine's exhaust, white-hot as it leaves to dark red as it dies. */
  jetStops: [
    [0, [255, 255, 230], 1],
    [0.15, [255, 226, 120], 1],
    [0.4, [255, 150, 40], 1],
    [0.7, [215, 60, 25], 0.9],
    [1, [90, 25, 20], 0],
  ],
  /** The ring of fire's layers, outside in: a soft haze, then its body to its white-hot core (no dark rim: it reads as light). */
  blueTongue: ['rgba(40,110,255,0.3)', '#1f5ee8', '#3f9bff', '#a6e2ff', '#f4fcff'],
  fireTongue: ['rgba(255,90,20,0.3)', '#d23a0c', '#ff7a1a', '#ffc845', '#fff6d8'],
};

/** A point on Reshiram's tail, `back` of its sprite's pixels behind its centre the way it faces and a little below (its turbine
 *  26, the turbine's mouth 30): measured on its sprite facing right, up and up-left. */
const pbRsTail = (f, back) => {
  const c = f.pt('center'),
    s = f.scale * f.sx;
  return { x: c.x - Math.cos(f.ang) * back * s, y: c.y - Math.sin(f.ang) * back * 0.5 * s + 6 * s };
};

/** Reshiram's sprite colours that light up as its turbine flares (its sprite in Black and White): the rings of its turbine and
 *  the marks on its wings and body burn red, the inside of its turbine and its rim orange. [[its colours, normal and shiny],
 *  [cool, hot]] */
const PB_RS_GLOW_COLOURS = [
  [[[213, 228, 247], [212, 193, 81]], [[220, 50, 40], [255, 140, 40]]], // rings and marks
  [[[182, 149, 42]], [[190, 40, 35], [240, 110, 35]]], // the shiny's rings and marks, shaded
  [[[156, 103, 57]], [[150, 30, 30], [210, 80, 30]]],
  [[[232, 192, 168], [233, 162, 211]], [[255, 140, 40], [255, 240, 170]]], // inside the turbine
  [[[248, 128, 40], [206, 74, 206]], [[255, 110, 30], [255, 210, 90]]], // its rim
  [[[192, 56, 72], [181, 25, 222]], [[220, 40, 30], [255, 120, 40]]],
];
const pbRsGlowSheets = new WeakMap();

/** A sprite sheet's two glow sheets, cool and hot: its glowing colours recoloured (PB_RS_GLOW_COLOURS), all else clear; made
 *  once. */
function pbRsGlowSheet(sheet) {
  let sheets = pbRsGlowSheets.get(sheet);
  if (sheets) return sheets;
  const { width, height } = sheet,
    canvas = () => Object.assign(document.createElement('canvas'), { width, height }),
    source = canvas().getContext('2d'),
    glowing = new Map(PB_RS_GLOW_COLOURS.flatMap(([colours, lit]) => colours.map((rgb) => [rgb.join(), lit])));
  source.drawImage(sheet, 0, 0);
  const pixels = source.getImageData(0, 0, width, height).data;
  sheets = [0, 1].map((hot) => {
    const c = canvas(),
      g = c.getContext('2d'),
      out = g.createImageData(width, height);
    for (let i = 0; i < pixels.length; i += 4) {
      const lit = pixels[i + 3] > 200 && glowing.get(`${pixels[i]},${pixels[i + 1]},${pixels[i + 2]}`);
      if (lit) out.data.set([...lit[hot], 255], i);
    }
    g.putImageData(out, 0, 0);
    return c;
  });
  pbRsGlowSheets.set(sheet, sheets);
  return sheets;
}

/** Reshiram's turbine and marks glowing on its sprite, at k (0..1): red, pulsing orange-hot. `sprite`/`drawSprite` are the
 *  engine's (io, cn): its frame now, and that frame drawn where it stands. */
function pbRsDrawSpriteGlow(ctx, f, k, t, { sprite, drawSprite }) {
  const now = sprite(f),
    [cool, hot] = pbRsGlowSheet(now.a.sheet),
    drawn = (sheet) => ({ ...now, a: Object.assign(Object.create(now.a), { sheet }) });
  drawSprite(ctx, drawn(cool), null, 0, k);
  drawSprite(ctx, drawn(hot), null, 0, k * (0.45 + 0.55 * Math.sin(t * 0.35) ** 2));
}

/** Tongue `j` of Turboblaze's fire lives short lives over and over (each a little elsewhere): how far into the present one it
 *  is (0..1) and that life's number. */
const pbRsTongueLife = (j, t) => {
  const period = 14 + 10 * pbLmNoise(j * 3.7),
    at = t + period * pbLmNoise(j * 1.9 + 0.5);
  return { u: (at % period) / period, life: Math.floor(at / period) };
};

/** Shares of the ring of fire's height its layers reach, outside in (the tongue's colours): its white-hot core lies at its foot. */
const PB_RS_RING_LAYERS = [1.15, 1, 0.72, 0.45, 0.16];

/**
 * The ring of fire round Reshiram's feet: one wall of flame on the ground, its top a row of tips each springing up, swaying and
 * dying down on its own, drawn in the tongue's layers. `back` draws its far half (behind Reshiram), otherwise its near half.
 */
function pbRsDrawFireRing(ctx, f, k, t, back, colours, unit) {
  const tips = 24,
    rx = f.radius * 1.25,
    ry = rx * 0.42,
    height = (6 + 16 * k) * unit,
    edge = [];
  // Round the half from side to side: a valley at every whole step, a tip between (the halves meet at valleys).
  for (let i = back ? tips / 2 : 0; i <= (back ? tips : tips / 2); i += 0.5) {
    const a = (i / tips) * Math.PI * 2;
    let h = height * (0.2 + 0.15 * pbLmNoise(i * 3.3 + Math.floor(t / 3))),
      sway = 0;
    if (i % 1) {
      const { u, life } = pbRsTongueLife(Math.floor(i), t);
      h = height * (0.4 + 0.6 * pbLmNoise(Math.floor(i) * 2.1 + life * 7) * Math.pow(Math.sin(Math.PI * u), 0.6));
      sway = (Math.cos(a) * 0.35 + 0.25 * Math.sin(t * 0.25 + i * 2.9)) * h; // leaning out, swaying
    }
    edge.push({ x: f.x + Math.cos(a) * rx, y: f.y + Math.sin(a) * ry, h, sway });
  }
  ctx.save();
  ctx.globalAlpha = Math.min(1, k * 1.5);
  PB_RS_RING_LAYERS.forEach((share, l) => {
    ctx.fillStyle = colours[l];
    ctx.beginPath();
    // Each layer's foot a little above the one round it: the fire's dark rim reaches the ground, its hot core floats in it.
    for (const p of edge) ctx.lineTo(p.x, p.y + unit * (share - 0.4));
    for (let n = edge.length - 1; n >= 0; n--) ctx.lineTo(edge[n].x + edge[n].sway * share, edge[n].y - edge[n].h * share);
    ctx.fill();
  });
  ctx.restore();
}

/** The light of Reshiram's turbine flaring, k 0..1 its strength and burst 0..1 its flare-up as the move is let loose: a red glow
 *  round it and a white-hot one at its mouth, where its exhaust (pbRsTailFlames) leaves. */
function pbRsDrawTailFire(ctx, f, k, burst, unit, glow) {
  const turbine = pbRsTail(f, 26),
    mouth = pbRsTail(f, 30);
  glow(ctx, turbine.x, turbine.y, 12 * unit * (1 + 0.5 * burst), [255, 80, 30], 0.3 * k);
  glow(ctx, mouth.x, mouth.y, 4 * unit * (1 + 0.8 * burst), [255, 220, 150], 0.5 * k);
}

/**
 * Turboblaze, Reshiram's fire while it uses a flare (k 0..1 its strength, burst its flare-up as the move is let loose): a ring of
 * fire round its feet, every tip springing up, swaying and dying down on its own so the fire never stands still, and its turbine
 * and marks glowing red on its sprite, the turbine alight. `back` draws what is behind Reshiram (the fire's light on the ground,
 * the far half of the ring, the turbine's light when it faces the viewer); otherwise the rest.
 */
function pbRsDrawBlaze(ctx, f, k, burst, t, back, tongue, rgb, helpers) {
  if (k <= 0.01 || f.hidden) return;
  const { glow } = helpers,
    unit = Math.max(1, f.bodyH / 40);
  if (back) {
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.scale(1, 0.42);
    glow(ctx, 0, 0, f.radius * 2.2, rgb, 0.45 * k);
    ctx.restore();
  } else pbRsDrawSpriteGlow(ctx, f, k, t, helpers);
  pbRsDrawFireRing(ctx, f, k, t, back, tongue, unit);
  // Its light is over its tail unless Reshiram faces the viewer (its tail hidden behind it).
  if (Math.sin(f.ang) > 0.45 === back) pbRsDrawTailFire(ctx, f, k, burst, unit, glow);
}

/** Turboblaze round a fighter for one flare: drawn just behind it and just in front of it, at blaze.k (0..1) of its strength
 *  and blaze.burst its flare-up (the move sets them); call blaze.end() when the move ends. */
function pbRsStartBlaze(b, f, tongue, rgb, helpers) {
  const blaze = { k: 0, burst: 0 },
    side = (back) =>
      b.visual({
        layer: 'depth',
        y: () => f.y + (back ? -1 : 1),
        draw: (ctx, t) => pbRsDrawBlaze(ctx, f, blaze.k, blaze.burst, t, back, tongue, rgb, helpers),
      }),
    layers = [side(true), side(false)];
  blaze.end = () => layers.forEach((v) => (v.dead = true));
  return blaze;
}

/** A stream of flame from `from` to `end`: overlapping puffs of fire pouring out along it, widening as they go, flickering and
 *  wavering from side to side; each drawn in PB_RS.blueLayers. */
function pbRsDrawFlameStream(ctx, from, end, width, t, alpha) {
  const dx = end.x - from.x,
    dy = end.y - from.y,
    len = Math.hypot(dx, dy);
  if (len < 1 || alpha <= 0.01) return;
  const nx = -dy / len,
    ny = dx / len,
    step = 3;
  // Drawn over, not added: overlapping puffs of a layer keep its colour rather than burning to white.
  ctx.save();
  for (const [share, rgb, a] of PB_RS.blueLayers) {
    ctx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a * alpha})`;
    // A puff every `step` units, sliding out along the stream as time passes: the fire pours out of the mouth.
    for (let d = (t * 3) % step; d < len; d += step) {
      const u = d / len,
        k = Math.floor((d - t * 3) / step), // the puff's own number, kept as it slides out
        flicker = 0.85 + 0.3 * pbLmNoise(k * 7 + Math.floor(t / 2)),
        r = width * 0.5 * share * (0.6 + 0.5 * u) * flicker,
        sway = width * 0.18 * u * Math.sin(k * 0.7 + t * 0.4);
      ctx.beginPath();
      ctx.arc(Math.round(from.x + dx * u + nx * sway), Math.round(from.y + dy * u + ny * sway), Math.max(1, r), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** Blue flames licking up round a fighter's body, `count` of them. */
function pbRsLick(b, f, count, stops) {
  const rng = b.vrng,
    c = pbLmBody(f);
  for (let i = 0; i < count; i++) {
    const a = rng.range(0, Math.PI * 2);
    b.fx.add({
      x: c.x + Math.cos(a) * f.radius * rng.range(0.3, 1),
      y: c.y + f.bodyH * rng.range(0, 0.45),
      vx: rng.range(-0.3, 0.3),
      vy: -rng.range(0.8, 1.8),
      life: rng.int(14, 24),
      size: rng.range(3, 5.5),
      size1: 0.8,
      stops,
      shape: 'glow',
    });
  }
}

/** Embers rising off the ring of fire round a fighter while it burns at `k` (0..1). */
function pbRsEmbers(b, f, stops, k) {
  const rng = b.vrng;
  if (f.hidden || rng.range(0, 1) > k) return;
  const a = rng.range(0, Math.PI * 2),
    r = f.radius * 1.25;
  b.fx.add({
    x: f.x + Math.cos(a) * r + rng.range(-3, 3),
    y: f.y + Math.sin(a) * r * 0.42 - 4,
    vx: rng.range(-0.3, 0.3),
    vy: -rng.range(0.6, 1.4),
    life: rng.int(16, 28),
    size: rng.range(1, 2),
    size1: 0.3,
    stops,
    shape: 'glow',
  });
}

/** One tick of the exhaust of Reshiram's turbine while it burns at k (0..1), burst its flare-up: pixel balls of fire shot back
 *  out of its mouth, growing as they cool from white-hot to dark red, and a glow among them. Behind Reshiram when it faces the
 *  viewer. */
function pbRsTailFlames(b, f, k, burst) {
  const rng = b.vrng;
  if (f.hidden || k <= 0.01) return;
  const mouth = pbRsTail(f, 30),
    out = Math.atan2(-Math.sin(f.ang) * 0.5, -Math.cos(f.ang)), // back along the tail, on the screen
    layer = Math.sin(f.ang) > 0.45 ? 'ground' : 'top',
    count = Math.floor(k * (2 + 4 * burst) + rng.range(0, 1));
  for (let i = 0; i <= count; i++) {
    const a = out + rng.range(-0.3, 0.3),
      speed = (1.2 + rng.range(0, 0.8)) * (1 + 1.5 * burst),
      glow = i === count;
    b.fx.add({
      x: mouth.x + rng.range(-1.5, 1.5),
      y: mouth.y + rng.range(-1.5, 1.5),
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed - 0.25, // rising as fire does
      drag: 0.06,
      turb: 0.25,
      life: Math.round(rng.int(8, 14) * (1 + 0.5 * burst)),
      size: glow ? 3 : rng.range(1.4, 2.2),
      size1: glow ? 6 : rng.range(3, 4.2),
      stops: PB_RS.jetStops,
      shape: glow ? 'glow' : 'pxball',
      add: glow,
      layer,
    });
  }
}

function* pbBlueFlare(b, user, target, move, helpers) {
  const { glow } = helpers,
    rng = b.vrng,
    blaze = pbRsStartBlaze(b, user, PB_RS.blueTongue, PB_RS.blue.halo, helpers),
    burning = { on: false };
  const mouth = (state) => pbLmOrbAtMouth(user, state.facing, 2 + 5 * state.orb, !state.fired);
  try {
    return yield* pbLmChargedBeam(b, user, target, move, helpers, {
      from: mouth,
      gather: 40,
      fire: 36,
      orb: { colors: PB_RS.blue, radius: 7 },
      stops: PB_RS.blueStops,
      width: 16,
      hit: { frac: 1, kb: 4, hitstop: 14, shake: 1.1, punch: 0.25, fx: 'bluefire', launch: 4, status: { s: 'brn', p: 0.2 } },
      gatherSfx: [
        ['fire_charge', 0.9, 0.9],
        ['beam_charge', 0.4, 0.8],
      ],
      fireSfx: [['gmxc_fire_breath', 1, 0.9]],
      drawBeam: (ctx, from, end, t, state) => pbRsDrawFlameStream(ctx, from, end, 16, t, state.beam),
      onGather: (i) => {
        blaze.k = Math.min(1, i / 12);
        pbRsEmbers(b, user, PB_RS.blueStops, blaze.k);
        pbRsTailFlames(b, user, blaze.k, blaze.burst);
      },
      onFire: (i, state) => {
        blaze.k = i < 26 ? 1 : Math.max(0, blaze.k - 0.1);
        blaze.burst = i ? blaze.burst * 0.93 : 1; // the turbine flares up as it breathes
        pbRsEmbers(b, user, PB_RS.blueStops, blaze.k);
        pbRsTailFlames(b, user, blaze.k, blaze.burst);
        // Tongues of blue fire rolling off the stream.
        if (state.beam > 0.3 && state.len > 4) {
          const at = pbLmAlongBeam(mouth(state), state, rng.range(0.2, 1));
          b.fx.add({
            x: at.x,
            y: at.y,
            vx: Math.cos(state.ang) * 1.6,
            vy: Math.sin(state.ang) * 1.6 - 0.5,
            life: rng.int(10, 16),
            size: rng.range(3, 5),
            size1: 1,
            stops: PB_RS.blueStops,
            shape: 'glow',
          });
        }
        // Once struck, the target is engulfed in blue flames while the stream pours on.
        if (burning.on && pbLmCanHit(target)) pbRsLick(b, target, 2, PB_RS.blueStops);
      },
      onHit: () => {
        burning.on = true;
        b.sfx('fire_charge', 0.7, target.x, 1.2);
        pbLmBurst(b, target, { stops: PB_RS.blueStops, count: 22, ring: 56, flash: [170, 215, 255] });
        pbRsLick(b, target, 10, PB_RS.blueStops);
      },
    });
  } finally {
    blaze.end();
  }
}

/** Fusion Flare's orb: a ball of orange fire in a haze of flame, its edges licking out. */
function pbRsDrawFireball(ctx, p, r, t, glow) {
  if (r <= 0.5) return;
  glow(ctx, p.x, p.y, r * 2.8, PB_RS.orange, 0.55);
  ctx.save();
  for (const [share, color, alpha = 1] of PB_RS.fireLayers) {
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    // Its outline wavers: 16 points, each pushed out by the flicker of the flame there, the outer layers the most.
    for (let i = 0; i <= 16; i++) {
      const a = (i / 16) * Math.PI * 2,
        lick = 1 + 0.32 * share * pbLmNoise(i * 13 + Math.floor(t / 2) * 5 + share * 40);
      ctx.lineTo(p.x + Math.cos(a) * r * share * lick, p.y + Math.sin(a) * r * share * lick);
    }
    ctx.fill();
  }
  ctx.restore();
}

function* pbFusionFlare(b, user, target, move, helpers) {
  const { glow } = helpers,
    rng = b.vrng,
    blaze = pbRsStartBlaze(b, user, PB_RS.fireTongue, PB_RS.orange, helpers);
  let flown = 0;
  try {
    return yield* pbLmChargedOrb(b, user, target, move, glow, {
      from: (state) => pbLmOrbAtMouth(user, state.facing, 1 + 12 * state.k, !state.flying),
      gather: 36,
      radius: 12,
      speed: 7,
      drawOrb: (ctx, p, r, t) => pbRsDrawFireball(ctx, p, r, t, glow),
      stops: PB_RS.fireStops,
      hit: { frac: 1, kb: 5.5, hitstop: 16, shake: 1.2, punch: 0.25, fx: 'fire', launch: 3.5 },
      gatherSfx: [
        ['fire_charge', 1, 0.8],
        ['beam_charge', 0.4, 0.7],
      ],
      fireSfx: [['flame_start', 1, 0.8]],
      onGather: (i) => {
        blaze.k = Math.min(1, i / 12);
        pbRsEmbers(b, user, PB_RS.fireStops, blaze.k);
        pbRsTailFlames(b, user, blaze.k, blaze.burst);
      },
      onFly: (p) => {
        blaze.k = Math.max(0, blaze.k - 0.05);
        blaze.burst = flown++ ? blaze.burst * 0.93 : 1; // the turbine flares up as it hurls the orb
        pbRsEmbers(b, user, PB_RS.fireStops, blaze.k);
        pbRsTailFlames(b, user, blaze.k, blaze.burst);
        // Embers shed behind it.
        b.fx.add({
          x: p.x + rng.range(-4, 4),
          y: p.y + rng.range(-4, 4),
          vy: -rng.range(0.2, 0.8),
          life: rng.int(10, 18),
          size: rng.range(2, 4),
          size1: 0.5,
          stops: PB_RS.fireStops,
          shape: 'glow',
        });
      },
      onHit: () => {
        b.sfx('explosion', 1, target.x, 0.8);
        b.shakeAdd(0.6);
        pbLmBurst(b, target, { stops: PB_RS.fireStops, count: 40, speed: [1.5, 5], ring: 80, flash: [255, 170, 80] });
      },
    });
  } finally {
    blaze.end();
  }
}

/**
 * Puts these flares on the engine's Reshiram in place of its own, keeping their rules: every holder of reshiram:Blue Flare and
 * reshiram:Fusion Flare (the ranked Reshiram builds its moves from these ids) gets them.
 * @param {object} table  the engine's species table
 * @param {{ glow: Function, sprite: Function, drawSprite: Function, beams: object }} helpers  the engine's glow and beam
 *   functions, as patch 07's moves get them, and its sprite's frame (io) and its frame drawer (cn)
 */
function pbAddReshiramFlares(table, helpers) {
  // name -> [play, flags]: Blue Flare fires one of the engine's beams (it clashes), Fusion Flare hurls a projectile.
  const flares = {
    'Blue Flare': [pbBlueFlare, { beam: true, pbEngineBeam: true }],
    'Fusion Flare': [pbFusionFlare, { projectile: true }],
  };
  for (const move of table.reshiram?.moves || []) {
    const [play, flags] = flares[move.name] || [];
    if (!play) continue;
    Object.assign(move, flags);
    const run = function* (b, user, target) {
      yield* play(b, user, target, this, helpers);
    };
    // A move the engine has already wrapped (its rkOrig) keeps the wrapper and runs the new play inside it.
    if (move.rkOrig) move.rkOrig = run;
    else move.run = run;
  }
}
