// Engine patch 07-legend-moves: signature moves fired as beams of light, after the anime and the games, in the battle's pixel
// style. Their rules are the games' in the engine's terms; pbAddLegendMoves (prelude.js) puts them on pbLegendMoves.
//
//   Moongeist Beam (Lunala)     a full moon rings it as its wings spread, its third eye opens; a violet beam leaves the tip of its
//                               head with crescents riding down it.
//   Dynamax Cannon (Eternatus)  red energy gathers in front of its mouth as red Dynamax clouds billow low round it, fired as a
//                               thick crimson beam from there (the anime: the energy leaves through its mouth).
//   Eternabeam (Eternatus)      the same, stronger: an Eternamax aura flares round it, a huge beam ringed with energy; it must
//                               then recharge.
//   Prismatic Laser (Necrozma)  the prisms on its body glow white in a red halo and fire lasers of every colour into the target
//                               (the anime); it must then recharge.
//   Photon Geyser (Necrozma)    it draws in the light round it, then a pillar of light erupts from the ground under the target.
//                               It hits with whichever of its Attack and Sp. Atk is higher.

/** Colours [r, g, b] and particle ramps of the beam moves. */
const PB_BEAM = {
  moon: { halo: [150, 90, 255], rim: [190, 160, 255], core: [250, 245, 255] },
  moonBands: [
    [2.4, [110, 50, 220], 0.4],
    [1.4, [175, 135, 255], 0.75],
    [0.5, [245, 240, 255], 1],
  ],
  moonStops: [
    [0, [255, 255, 255], 1],
    [0.35, [200, 170, 255], 1],
    [1, [90, 40, 200], 0],
  ],
  dynamax: { halo: [255, 30, 70], rim: [255, 70, 100], core: [255, 225, 230] },
  dynamaxBands: [
    [2.6, [150, 0, 40], 0.5],
    [1.6, [235, 30, 70], 0.8],
    [0.6, [255, 210, 220], 1],
  ],
  dynamaxStops: [
    [0, [255, 230, 235], 1],
    [0.35, [255, 60, 100], 1],
    [0.75, [170, 0, 40], 0.85],
    [1, [60, 0, 20], 0],
  ],
  cloudStops: [
    [0, [255, 120, 150], 0.9],
    [0.5, [200, 20, 60], 0.7],
    [1, [90, 0, 30], 0],
  ],
  lightStops: [
    [0, [255, 255, 255], 1],
    [0.4, [255, 246, 210], 1],
    [1, [255, 200, 120], 0],
  ],
  /** The colours of the light a prism splits, red to violet. */
  rainbow: [
    [255, 70, 70],
    [255, 160, 50],
    [255, 240, 80],
    [90, 255, 110],
    [80, 170, 255],
    [190, 100, 255],
  ],
};

/** How fast a beam's head races out from the user, in screen units a tick (the engine's own beams: 17). */
const PB_BEAM_SPEED = 16;
/** Ticks the beam's tail takes to leave the user and run down to the target when it ends, as beams end in the anime. */
const PB_BEAM_TAIL = 8;

/**
 * A beam fired after gathering power, the shape every beam move here shares. The user turns to the target and gathers an orb at
 * `from` (motes streaming in); it takes its firing pose and the beam's head races out to the target and stops on its body; it holds,
 * then its tail leaves the user and runs down after it. The beam is one of the engine's own (helpers.beams.make), so beams that meet
 * clash in the engine's beam struggle (patch 04-beam-clash) and a beam held off at the clash point does not strike; the target is
 * struck the first time the beam reaches it.
 * @param {object} b  the battle
 * @param {object} user
 * @param {object} target
 * @param {object} move  passed to b.hit / b.miss
 * @param {{glow: Function, beams: {make, block, visible, touches}}} helpers  the engine's glow and beam functions (edits.js)
 * @param {object} o
 * @param {(state: object) => {x: number, y: number}} o.from  where the orb sits and the beam leaves
 * @param {number} [o.setsOut]  how far from its user that is, taken off the beam's length (else it reaches that much further)
 * @param {number} o.gather  ticks of gathering
 * @param {number} o.fire  ticks the beam is fired for, its tail's run included
 * @param {object} o.orb  {colors, radius}: pbLmDrawOrb's colours, its full radius
 * @param {Array} o.stops  the gathering motes' colour ramp
 * @param {Array} o.bands  pbLmDrawBeam's bands; o.width its width; o.ripple its ripples' colour
 * @param {object} o.hit  b.hit's options (kbAng is filled in)
 * @param {string[]} [o.pose]  gathering poses to try, in order
 * @param {Array<[string, number, number]>} [o.gatherSfx], [o.fireSfx]  [name, volume, pitch]
 * @param {(ctx, t, state) => void} [o.under]  drawn under the beam (auras, rings); [o.over] over it
 * @param {(ctx, p, end, t, state) => void} [o.drawBeam]  draws the beam from p to end, in place of the plain banded beam
 * @param {(ctx, p, r, t, state) => void} [o.drawOrb]  draws the orb at p, radius r, in place of the plain glowing one
 * @param {(user) => void} [o.hold]  puts the user in its firing pose (pbLmHoldShot when left out)
 * @param {(i: number, state) => void} [o.onGather], [o.onFire]  per tick of each phase
 * @param {(dealt: number, state) => void} [o.onHit]  once the target is struck
 * @returns {Generator<void, number>} the damage dealt
 */
function* pbLmChargedBeam(b, user, target, move, { glow, beams }, o) {
  // state.ang / state.len: the beam's way and its length as drawn (to a clash point or the target's body); state.tail: how far its
  // tail has run off the user (0..1 of that length); state.end: where it ends on screen.
  const state = {
    facing: pbLmAngle(user, target),
    orb: 0,
    beam: 0,
    ang: 0,
    len: 0,
    tail: 0,
    fired: false,
    end: pbLmBody(target),
    user,
    target,
  };
  let engineBeam = null;
  const vis = b.visual({
    layer: 'top',
    draw: (ctx, t) => {
      if (user.hidden) return;
      const p = o.from(state);
      // While its user is held in a struggle with a ball (patch 10-orb-clash), the beam reaches as far as the struggle lets it.
      if (engineBeam?.alive) state.len = beams.visible(engineBeam);
      o.under?.(ctx, t, state);
      if (state.beam > 0.01 && state.len > 1) {
        const ux = Math.cos(state.ang),
          uy = Math.sin(state.ang),
          tail = state.len * state.tail;
        const from = { x: p.x + ux * tail, y: p.y + uy * tail },
          end = { x: p.x + ux * state.len, y: p.y + uy * state.len };
        if (o.drawBeam) o.drawBeam(ctx, from, end, t, state);
        else pbLmDrawBeam(ctx, from, end, o.width * (0.9 + 0.1 * Math.sin(t * 0.7)), o.bands, t, state.beam, o.ripple);
        // A flare at the beam's head as it races out, and where it bites.
        glow(ctx, end.x, end.y, o.width * (state.len < state.reach ? 2.6 : 2), o.orb.colors.halo, 0.6 * state.beam);
      }
      o.over?.(ctx, t, state);
      if (o.drawOrb) o.drawOrb(ctx, p, o.orb.radius * state.orb, t, state);
      else pbLmDrawOrb(ctx, p, o.orb.radius * state.orb, o.orb.colors, t, glow, Math.min(1, state.orb * 1.5));
    },
  });
  let dealt = 0;
  try {
    // 1. gather
    user.play(pbLmPose(user, ...(o.pose || ['Charge'])), { loop: true, speed: 0.7 });
    for (const [name, vol, pitch] of o.gatherSfx || []) b.sfx(name, vol, user.x, pitch);
    for (let i = 0; i < o.gather; i++) {
      state.facing = pbLmTurnTo(user, target, state.facing, 0.2);
      state.orb = pbLmChargeGrowth(i, o.gather);
      pbLmInflow(b, o.from(state), o.stops, { near: 18, far: 40 });
      o.onGather?.(i, state);
      b.dimT = 0.35 * Math.min(1, i / 10);
      yield;
    }
    // 2. fire: the head races out to the target and stops on its body; at the end the tail runs down after it
    b.threat(user, target, 'beam');
    (o.hold || pbLmHoldShot)(user);
    state.fired = true;
    for (const [name, vol, pitch] of o.fireSfx || []) b.sfx(name, vol, user.x, pitch);
    engineBeam = beams.make(b, user, move.type, move.power, move.range[1] + 40 - (o.setsOut || 0));
    let struck = false;
    for (let i = 0; i < o.fire; i++) {
      const p = o.from(state),
        ending = i >= o.fire - PB_BEAM_TAIL;
      const aim = pbLmCanHit(target) ? pbLmAngle(p, pbLmBody(target)) : engineBeam.ang;
      engineBeam.x0 = p.x;
      engineBeam.y0 = p.y;
      engineBeam.ang = i ? engineBeam.ang + pbLmWrap(aim - engineBeam.ang) * 0.08 : aim;
      engineBeam.len = Math.min(engineBeam.maxLen, engineBeam.len + PB_BEAM_SPEED);
      if (pbLmCanHit(target)) beams.block(engineBeam, target);
      state.ang = engineBeam.ang;
      state.len = beams.visible(engineBeam);
      state.reach = pbLmCanHit(target) ? pbLmDistance(p, pbLmBody(target)) - target.radius * 0.4 : Infinity;
      state.end = { x: p.x + Math.cos(state.ang) * state.len, y: p.y + Math.sin(state.ang) * state.len };
      state.beam = Math.min(1, (i + 1) / 3);
      state.tail = ending ? pbLmEaseOut((i - (o.fire - PB_BEAM_TAIL) + 1) / PB_BEAM_TAIL) : 0;
      state.orb = ending ? 0 : 1;
      if (ending) engineBeam.alive = false; // its tail has left: it no longer holds a clash
      if (!struck && !ending && pbLmCanHit(target) && beams.touches(engineBeam, target)) {
        struck = true;
        dealt = b.hit(user, target, move, { ...o.hit, kbAng: state.ang }) || 0;
        if (dealt > 0) o.onHit?.(dealt, state);
      }
      o.onFire?.(i, state);
      b.dimT = 0.4;
      yield;
    }
    state.beam = 0;
    if (!dealt) b.miss(target, move);
    pbLmReleaseShot(user);
    for (let i = 0; i < 10; i++) yield;
  } finally {
    if (engineBeam) engineBeam.alive = false;
    vis.dead = true;
    user.freezeFrame = null;
  }
  return dealt;
}

/* --------------------------------------------------------------------------------------------------------- Moongeist Beam */

/** The full moon behind Lunala as it gathers (its Full Moon phase, its wings' crescents closing into a ring): a ring of gold light
 *  round a lavender glow. */
function pbMgDrawMoon(ctx, at, r, alpha, glow) {
  if (alpha <= 0.01) return;
  glow(ctx, at.x, at.y, r * 1.5, [170, 120, 255], 0.5 * alpha);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = `rgba(150,110,240,${0.22 * alpha})`;
  ctx.beginPath();
  ctx.arc(at.x, at.y, r, 0, Math.PI * 2);
  ctx.fill();
  for (const [w, color, a] of [
    [5, [255, 200, 110], 0.3],
    [2, [255, 236, 170], 0.9],
    [1, [255, 255, 240], 1],
  ]) {
    ctx.strokeStyle = pbLmRgba(color, a * alpha);
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.arc(at.x, at.y, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Lunala's third eye on its forehead: a small red-pink eye that opens (k 0..1). */
function pbMgDrawEye(ctx, at, k, glow) {
  if (k <= 0.01) return;
  glow(ctx, at.x, at.y, 7, [255, 90, 150], 0.7 * k);
  ctx.save();
  ctx.fillStyle = `rgba(255,120,170,${k})`;
  ctx.beginPath();
  ctx.ellipse(at.x, at.y, 3, 1.8 * k, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(80,0,40,${k})`;
  ctx.fillRect(Math.round(at.x) - 0.5, Math.round(at.y) - 1, 1.2, 2 * k);
  ctx.restore();
}

function* pbMoongeistBeam(b, user, target, move, helpers) {
  const { glow } = helpers;
  const moon = { k: 0 };
  const headTip = (state) => pbLmOrbAtMouth(user, state.facing, 2 + 6 * state.orb, !state.fired);
  // The moon rises behind Lunala: drawn in depth order just behind it.
  const behind = b.visual({
    layer: 'depth',
    y: () => user.y - 1,
    draw: (ctx) => !user.hidden && pbMgDrawMoon(ctx, pbLmBody(user), Math.max(22, user.bodyH * 0.85), moon.k, glow),
  });
  try {
    yield* pbLmChargedBeam(b, user, target, move, helpers, {
      from: headTip,
      gather: 32,
      fire: 36,
      pose: ['Charge'],
      orb: { colors: PB_BEAM.moon, radius: 8 },
      stops: PB_BEAM.moonStops,
      bands: PB_BEAM.moonBands,
      width: 11,
      ripple: [255, 255, 255],
      hit: { frac: 1, kb: 2, hitstop: 12, shake: 0.7, punch: 0.2, fx: 'ghost' },
      gatherSfx: [
        ['lg13r3a_dark_gather', 0.9, 1.2],
        ['twinkle', 0.6, 0.8],
      ],
      fireSfx: [['og11_beam_roar', 1, 1.1]],
      over: (ctx, t, state) => {
        pbMgDrawEye(ctx, user.pt('head'), state.fired ? state.beam : moon.k, glow);
        if (!state.beam) return;
        // Crescents riding down the beam to the target.
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = `rgba(235,225,255,${0.8 * state.beam})`;
        ctx.lineWidth = 1.5;
        pbLmBeamRiders(headTip(state), state, t, 34, 4, (x, y) => {
          ctx.beginPath();
          ctx.arc(x, y, 7, state.ang - 1.1, state.ang + 1.1);
          ctx.stroke();
        });
        ctx.restore();
      },
      onGather: (i, state) => {
        moon.k = Math.min(1, i / 14);
        if (i === 16) b.sfx('og11ma_glint', 0.7, user.x, 0.8);
      },
      onFire: (i) => (moon.k = Math.max(0, moon.k - 0.05)),
    });
  } finally {
    behind.dead = true;
  }
}

/* ---------------------------------------------------------------------------------- Dynamax Cannon and Eternabeam (Eternatus) */

/** Eternatus's mouth, under the front of its skull, from its head point in its sprite's pixels: ahead the way it faces, and down. */
const PB_ET_MOUTH = { ahead: 5.5, down: 4.5 };

/** Where Eternatus's beams leave: an orb of radius r at its mouth, a little out of it the way it faces. */
const pbEtMouth = (f, facing, r) => {
  const head = f.pt('head'),
    ahead = PB_ET_MOUTH.ahead * f.scale + r * 0.4;
  return {
    x: head.x + Math.cos(facing) * ahead,
    y: head.y + Math.sin(facing) * ahead * 0.5 + PB_ET_MOUTH.down * f.scale * f.sy,
  };
};

/** Red Dynamax clouds billowing round the user: puffs that swell and drift up round its lower body, short of its head. */
function pbEtCloud(b, user, spread) {
  const rng = b.vrng,
    a = rng.range(0, Math.PI * 2),
    r = rng.range(0.6, 1) * spread;
  b.fx.add({
    x: user.x + Math.cos(a) * r,
    y: user.y + Math.sin(a) * r * 0.5,
    z: rng.range(0, user.bodyH * 0.35),
    vz: rng.range(0.15, 0.35),
    drag: 0.04,
    life: rng.int(26, 40),
    size: rng.range(4, 7),
    size1: 10,
    stops: PB_BEAM.cloudStops,
    shape: 'glow',
  });
}

/** The Eternamax aura: spikes of red light flaring out round Eternatus. */
function pbEtDrawAura(ctx, f, k, t, glow) {
  if (k <= 0.01) return;
  const c = pbLmBody(f),
    r = Math.max(24, f.bodyH * 0.8);
  glow(ctx, c.x, c.y, r * 1.8, [255, 30, 80], 0.45 * k);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = `rgba(255,60,110,${0.35 * k})`;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + t * 0.01,
      len = r * (1 + 0.35 * pbLmNoise(i + Math.floor(t / 4) * 3)) * k;
    ctx.beginPath();
    ctx.moveTo(c.x + Math.cos(a - 0.18) * r * 0.5, c.y + Math.sin(a - 0.18) * r * 0.4);
    ctx.lineTo(c.x + Math.cos(a) * len * 1.4, c.y + Math.sin(a) * len * 1.05);
    ctx.lineTo(c.x + Math.cos(a + 0.18) * r * 0.5, c.y + Math.sin(a + 0.18) * r * 0.4);
    ctx.fill();
  }
  ctx.restore();
}

function* pbDynamaxCannon(b, user, target, move, helpers) {
  const { glow } = helpers;
  yield* pbLmChargedBeam(b, user, target, move, helpers, {
    from: (state) => pbEtMouth(user, state.facing, 9),
    gather: 30,
    fire: 34,
    orb: { colors: PB_BEAM.dynamax, radius: 9 },
    stops: PB_BEAM.dynamaxStops,
    bands: PB_BEAM.dynamaxBands,
    width: 18,
    ripple: [255, 190, 200],
    hit: { frac: 1, kb: 3, hitstop: 14, shake: 0.9, punch: 0.24, fx: 'dragon' },
    gatherSfx: [
      ['dragon_charge', 0.9, 0.8],
      ['beam_charge', 0.6, 0.7],
    ],
    fireSfx: [['og11_beam_roar', 1, 0.75]],
    onGather: (i) => i % 2 === 0 && pbEtCloud(b, user, user.radius + 14),
    onFire: (i) => i % 3 === 0 && pbEtCloud(b, user, user.radius + 8),
    onHit: () => pbLmBurst(b, target, { stops: PB_BEAM.dynamaxStops, count: 26, ring: 56, flash: [255, 120, 140] }),
  });
}

function* pbEternabeam(b, user, target, move, helpers) {
  const { glow } = helpers;
  const aura = { k: 0 };
  const dealt = yield* pbLmChargedBeam(b, user, target, move, helpers, {
    from: (state) => pbEtMouth(user, state.facing, 13),
    gather: 44,
    fire: 44,
    orb: { colors: PB_BEAM.dynamax, radius: 13 },
    stops: PB_BEAM.dynamaxStops,
    bands: [[3, [130, 0, 40], 0.45], ...PB_BEAM.dynamaxBands],
    width: 20,
    ripple: [255, 200, 210],
    hit: { frac: 1, kb: 5, hitstop: 18, shake: 1.3, punch: 0.32, fx: 'dragon', launch: 1.5 },
    gatherSfx: [
      ['dragon_charge', 1, 0.6],
      ['lg13r3a_dark_gather', 0.8, 0.7],
    ],
    fireSfx: [
      ['og11_beam_roar', 1, 0.6],
      ['explosion', 0.5, 0.6],
    ],
    under: (ctx, t) => pbEtDrawAura(ctx, user, aura.k, t, glow),
    over: (ctx, t, state) => {
      if (!state.beam) return;
      // Rings of energy racing down the beam.
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(255,150,170,${0.7 * state.beam})`;
      ctx.lineWidth = 2;
      pbLmBeamRiders(pbEtMouth(user, state.facing, 13), state, t, 40, 6, (x, y) => {
        ctx.beginPath();
        ctx.ellipse(x, y, 4, 17, state.ang, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.restore();
    },
    onGather: (i) => {
      aura.k = Math.min(1, i / 20);
      if (i % 2 === 0) pbEtCloud(b, user, user.radius + 20);
      if (i === 20) b.sfx('hh39a_rumble', 0.7, user.x, 0.8);
      b.shakeAdd(0.04);
    },
    onFire: (i) => {
      aura.k = i > 34 ? Math.max(0, aura.k - 0.1) : 1;
      if (i % 2 === 0) pbEtCloud(b, user, user.radius + 10);
      b.shakeAdd(0.06);
    },
    onHit: () => {
      b.sfx('explosion', 0.9, target.x, 0.7);
      pbLmBurst(b, target, { stops: PB_BEAM.dynamaxStops, count: 40, speed: [1.5, 5], ring: 80, flash: [255, 110, 130] });
    },
  });
  if (dealt > 0) pbLmRecharge(b, user, 60);
}

/* ---------------------------------------------------------------------------------------------------- Prismatic Laser */

/** The prisms on Necrozma's body where lasers leave: its head and spots round its body, a little ahead the way it faces. */
function pbPlPrisms(f, facing) {
  const c = f.pt('center'),
    h = f.pt('head'),
    r = f.radius,
    ax = Math.cos(facing),
    ay = Math.sin(facing);
  return [
    h,
    { x: c.x + ax * r * 0.4, y: c.y - f.bodyH * 0.18 },
    { x: c.x + ax * r * 0.2 - ay * r * 0.5, y: c.y + f.bodyH * 0.05 },
    { x: c.x + ax * r * 0.2 + ay * r * 0.5, y: c.y - f.bodyH * 0.35 },
    { x: c.x + ax * r * 0.55, y: c.y + f.bodyH * 0.12 },
    { x: c.x - ax * r * 0.1, y: c.y - f.bodyH * 0.05 },
  ];
}

/** One prism's laser: a curve from p to q bowed `bow` to its side, drawn from `u0` to `u1` of its length; colour, light, white core. */
function pbPlDrawCurvedLaser(ctx, p, q, bow, color, u0, u1, alpha) {
  const d = pbLmDistance(p, q) || 1,
    nx = -(q.y - p.y) / d,
    ny = (q.x - p.x) / d;
  const c = { x: (p.x + q.x) / 2 + nx * bow, y: (p.y + q.y) / 2 + ny * bow };
  const at = (u) => ({
    x: (1 - u) ** 2 * p.x + 2 * (1 - u) * u * c.x + u * u * q.x,
    y: (1 - u) ** 2 * p.y + 2 * (1 - u) * u * c.y + u * u * q.y,
  });
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (const [w, rgb, a] of [
    [5, color, 0.4],
    [2.4, color, 0.9],
    [1, [255, 255, 255], 1],
  ]) {
    ctx.strokeStyle = pbLmRgba(rgb, a * alpha);
    ctx.lineWidth = w;
    ctx.beginPath();
    for (let n = 0; n <= 16; n++) {
      const pt = at(pbLmLerp(u0, u1, n / 16));
      n ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function* pbPrismaticLaser(b, user, target, move, helpers) {
  const { glow } = helpers,
    rng = b.vrng,
    prism = { k: 0 };
  const prisms = (state) => pbPlPrisms(user, state.facing);
  const dealt = yield* pbLmChargedBeam(b, user, target, move, helpers, {
    // The beam (the engine's, that clashes) is the white laser from the prism on its head; the coloured ones meet where it ends.
    from: (state) => prisms(state)[0],
    gather: 34,
    fire: 44,
    pose: ['Charge'],
    orb: { colors: { halo: [255, 70, 70], rim: [255, 225, 225], core: [255, 255, 255] }, radius: 5 },
    stops: PB_BEAM.lightStops,
    bands: [],
    width: 6,
    hit: { frac: 1, kb: 4, hitstop: 16, shake: 1.1, punch: 0.28, fx: 'psychic' },
    gatherSfx: [
      ['og11ma_glint', 0.9, 0.9],
      ['beam_charge', 0.7, 1.2],
    ],
    fireSfx: [
      ['og11_beam_roar', 1, 1.3],
      ['twinkle', 0.8, 0.7],
    ],
    // Each prism glows white in a red halo.
    under: (ctx, t, state) => {
      prisms(state).forEach((p, i) => {
        const k = prism.k * (0.8 + 0.2 * Math.sin(t * 0.5 + i));
        if (k <= 0.01) return;
        glow(ctx, p.x, p.y, 9 * k, [255, 60, 60], 0.55 * k);
        glow(ctx, p.x, p.y, 4 * k, [255, 255, 255], 0.9 * k);
      });
    },
    // A laser of each colour from each prism, bowing out in a fan and meeting where the white laser ends.
    drawBeam: (ctx, from, end, t, state) => {
      prisms(state).forEach((p, i, all) => {
        const color = PB_BEAM.rainbow[i % PB_BEAM.rainbow.length],
          bow = (i - (all.length - 1) / 2) * 24;
        pbPlDrawCurvedLaser(ctx, p, end, bow, color, state.tail, 1, state.beam);
      });
      pbLmDrawBeam(
        ctx,
        from,
        end,
        6,
        [
          [2, [255, 240, 255], 0.35],
          [0.6, [255, 255, 255], 1],
        ],
        t,
        state.beam,
        [255, 220, 255],
      );
      glow(ctx, end.x, end.y, 24, [255, 230, 255], 0.6 * state.beam);
    },
    onGather: (i, state) => {
      prism.k = pbLmEaseOut(Math.min(1, i / 22));
      const all = prisms(state);
      pbLmInflow(b, all[i % all.length], PB_BEAM.lightStops, { near: 14, far: 30 });
    },
    onFire: (i, state) => {
      if (state.tail > 0) prism.k = Math.max(0, prism.k - 0.15);
      if (i % 3 === 0 && state.len > 4 && state.len >= state.reach - 2) {
        const color = PB_BEAM.rainbow[rng.int(0, 5)];
        b.fx.add({
          x: state.end.x,
          y: state.end.y,
          vx: rng.range(-2, 2),
          vy: rng.range(-2, 1),
          life: 14,
          size: 2.5,
          size1: 0,
          stops: [
            [0, [255, 255, 255], 1],
            [1, color, 0],
          ],
          shape: 'star',
          glow: 1,
        });
      }
    },
    onHit: () => {
      b.flash([255, 235, 255], 0.3, 8);
      for (const color of PB_BEAM.rainbow)
        pbLmBurst(b, target, {
          stops: [
            [0, [255, 255, 255], 1],
            [0.4, color, 1],
            [1, color, 0],
          ],
          count: 6,
          ring: 0,
          shape: 'star',
          size: [2, 3.5],
        });
    },
  });
  if (dealt > 0) pbLmRecharge(b, user, 60);
}

/* ------------------------------------------------------------------------------------------------------- Photon Geyser */

/** The pillar of light that erupts under the target: a glowing spot on the ground, then a column of light up the screen,
 *  white at its heart, gold and rainbow at its edges, with rays shooting up it. */
function pbPgDrawPillar(ctx, at, pillar, t, glow) {
  if (pillar.spot > 0.01) {
    glow(ctx, at.x, at.y, 30 * pillar.spot, [255, 240, 180], 0.6 * pillar.spot);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(255,245,200,${0.8 * pillar.spot})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(at.x, at.y, 22 * pillar.spot, 9 * pillar.spot, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  if (pillar.k <= 0.01) return;
  const w = pillar.w * pillar.k,
    top = at.y - pillar.h;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const bands = [
    [1.7, [255, 190, 90], 0.3],
    [1.15, [255, 236, 160], 0.55],
    [0.6, [255, 255, 240], 0.95],
  ];
  for (const [k, color, a] of bands) {
    ctx.fillStyle = pbLmRgba(color, a * pillar.k);
    ctx.fillRect(at.x - (w * k) / 2, top, w * k, pillar.h);
  }
  // Rainbow fringes either side, and rays rushing up it.
  PB_BEAM.rainbow.forEach((color, i) => {
    ctx.fillStyle = pbLmRgba(color, 0.35 * pillar.k);
    const off = (w * 0.85) / 2 + i * 1.2;
    ctx.fillRect(at.x - off - 1, top, 1, pillar.h);
    ctx.fillRect(at.x + off, top, 1, pillar.h);
  });
  ctx.fillStyle = `rgba(255,255,255,${0.7 * pillar.k})`;
  for (let i = 0; i < 6; i++) {
    const x = at.x + (pbLmNoise(i * 7.3) - 0.5) * w * 0.8,
      y = at.y - ((t * 9 + i * 53) % pillar.h);
    ctx.fillRect(Math.round(x), Math.round(y) - 8, 1, 10);
  }
  ctx.restore();
  glow(ctx, at.x, at.y - 6, w * 1.4, [255, 245, 200], 0.7 * pillar.k);
}

function* pbPhotonGeyser(b, user, target, move, { glow }) {
  const rng = b.vrng;
  let facing = pbLmAngle(user, target),
    dealt = 0;
  const spot = { x: target.x, y: target.y },
    pillar = { spot: 0, k: 0, w: 26, h: 260 },
    body = { k: 0 };
  const vis = b.visual({
    layer: 'top',
    draw: (ctx, t) => {
      if (body.k > 0.01 && !user.hidden) {
        const c = pbLmBody(user);
        glow(ctx, c.x, c.y, user.bodyH * 0.9, [255, 245, 210], 0.55 * body.k);
      }
      pbPgDrawPillar(ctx, spot, pillar, t, glow);
    },
  });
  try {
    // 1. It draws the light round it into its body, which glows ever brighter; the ground under the target starts to shine.
    user.play(pbLmPose(user, 'Charge'), { loop: true, speed: 0.6 });
    b.sfx('beam_charge', 0.8, user.x, 1.3);
    b.sfx('og11ma_glint', 0.6, user.x, 1.1);
    for (let i = 0; i < 30; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.2);
      body.k = Math.min(1, i / 20);
      pbLmInflow(b, pbLmBody(user), PB_BEAM.lightStops, { near: 22, far: 46, life: 13 });
      if (pbLmCanHit(target)) ((spot.x = target.x), (spot.y = target.y));
      pillar.spot = Math.max(0, (i - 14) / 16);
      b.dimT = 0.4 * Math.min(1, i / 10);
      yield;
    }
    // 2. The pillar of light erupts from the ground under the target.
    b.threat(user, target, 'ground');
    pbLmHoldShot(user);
    b.sfx('og11_beam_roar', 1, spot.x, 1.4);
    b.sfx('explosion', 0.6, spot.x, 1.3);
    for (let i = 0; i < 40; i++) {
      pillar.k = Math.min(1, i / 4) * (i > 30 ? (40 - i) / 10 : 1);
      pillar.w = 26 + 6 * Math.sin(i * 0.6);
      pillar.spot = Math.max(0, pillar.spot - 0.05);
      body.k = Math.max(0, body.k - 0.04);
      if (i === 3) {
        if (pbLmCanHit(target) && pbLmDistance(target, spot) < pillar.w + target.radius) {
          dealt =
            b.hit(
              user,
              target,
              { ...move, cat: pbLmBestCategory(user) },
              { frac: 1, kb: 1, kbAng: -Math.PI / 2, hitstop: 14, shake: 1, punch: 0.26, fx: 'psychic', launch: 3 },
            ) || 0;
          if (dealt > 0) b.flash([255, 250, 225], 0.35, 8);
        }
      }
      if (i < 30)
        for (let n = 0; n < 2; n++)
          b.fx.add({
            x: spot.x + rng.range(-12, 12),
            y: spot.y,
            z: rng.range(0, 30),
            vz: rng.range(4, 8),
            life: rng.int(14, 24),
            size: rng.range(1.2, 2.2),
            stops: PB_BEAM.lightStops,
            shape: 'streak',
            stretch: 3,
            glow: 1,
          });
      b.dimT = 0.45;
      yield;
    }
    if (!dealt) b.miss(target, move);
    pbLmReleaseShot(user);
    for (let i = 0; i < 8; i++) yield;
  } finally {
    vis.dead = true;
    user.freezeFrame = null;
  }
}
