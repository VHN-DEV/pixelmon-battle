// Engine patch 58-decidueye-moves: Decidueye's ghostly moves (what each shows: prelude.js).

/* -------------------------------------------------------------------------------------------------------- Spirit Shackle */

/** A quill whose point is at `tip`, `flame` (0..1) of ghostly fire round its head. */
function pbDcDrawArrow(ctx, { quill, arrow }, tip, way, k, { flame = 0, alpha = 1 } = {}) {
  const how = pbFxToward(way);
  if (flame < 1) pbFxPieceAt(ctx, quill.level[0], tip, k, { ...how, alpha });
  if (flame > 0) pbFxPieceAt(ctx, arrow.head[0], { x: tip.x + Math.cos(way) * 5 * k * flame, y: tip.y + Math.sin(way) * 5 * k * flame }, k * flame, { ...how, alpha });
}

function* pbDcSpiritShackle(b, user, target, move, { glow }) {
  const k = user.scale, PLUCK = 22, DRAW = 22, FLY = 5, AFTER = 10;
  const bow = { quill: 0, flame: 0, drawn: 0 }; // how far its quill is out, how strongly it burns, how far it is drawn back
  let facing = pbLmAngle(user, target);
  /** Where the arrow's point is on the wing that is its bow, and the way it aims: at the target's shadow. */
  const aim = () => {
    const head = user.pt('head'), way = Math.atan2(target.y - head.y, target.x - head.x), out = (20 - 6 * bow.drawn) * k;
    return { x: head.x + Math.cos(way) * out, y: head.y + 5 * k + Math.sin(way) * out, way };
  };
  const visual = pbDcVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, fx) => {
      if (!bow.quill || user.hidden) return;
      const at = aim();
      // plucked from under its hood it whirls down onto the wing
      if (bow.quill < 1) {
        const head = user.pt('head'), u = pbDcEase(bow.quill), spot = { x: pbLmLerp(head.x, at.x, u), y: pbLmLerp(head.y - 14 * k, at.y, u) };
        return pbFxPieceAt(ctx, fx.quill.bent[u < 0.5 ? 0 : 1], spot, k, { ...pbFxToward(at.way), alpha: 4 * u });
      }
      glow(ctx, at.x, at.y, (12 + 12 * bow.flame) * k, PB_DC_GHOST, 0.75 * bow.flame);
      pbDcDrawArrow(ctx, fx, at, at.way, k, { flame: bow.flame * (0.8 + 0.08 * Math.sin(t * 1.3)) });
    },
  });
  try {
    // It takes a quill, spreads the wing that is its bow, and draws: ghostly fire gathers round the arrow's point.
    b.sfx('hh39f_quill', 0.7, user.x);
    for (let i = 0; i < PLUCK + DRAW; i++) {
      const u = (i - PLUCK + 1) / DRAW;
      facing = pbLmTurnTo(user, target, facing, 0.3);
      pbLsHold(user, 'BowAim', i < 8 ? 0 : i < 14 ? 1 : 2);
      bow.quill = Math.min(1, Math.max(0, (i - 7) / (PLUCK - 8)));
      bow.drawn = pbDcEase(Math.max(0, u));
      bow.flame = Math.max(0, u);
      b.dimT = Math.max(b.dimT || 0, 0.38 * bow.flame);
      if (i === PLUCK) b.sfx('hh39f_creak', 0.75, user.x);
      if (i === PLUCK + 6) b.sfx('hh39f_ghost_light', 0.7, user.x);
      if (u > 0.2) pbLmInflow(b, aim(), PB_DC_STOPS.ghost, { near: 12, far: 26, size: [1, 2] });
      yield;
    }
    // It looses it, at where the target's shadow is now.
    const from = aim(), spot = { x: target.x, y: target.y }, LIFE = FLY + AFTER;
    bow.quill = bow.flame = 0;
    b.threat(user, target, 'proj', { ...from });
    b.sfx('hh39f_loose', 0.95, user.x);
    b.sfx('og11_dark_whoosh', 0.55, user.x, 1.25);
    pbLmSparks(b, from, PB_DC_STOPS.ghost, 8, [1, 3]);
    pbDcVisual(b, {
      layer: 'top',
      owner: 'arena',
      life: LIFE,
      draw: (ctx, t, age, fx) => {
        const u = Math.min(1, (age + 1) / FLY), left = age < FLY ? 1 : (LIFE - age) / AFTER, back = Math.max(0, u - 0.9 * left);
        const on = (v) => ({ x: pbLmLerp(from.x, spot.x, v), y: pbLmLerp(from.y, spot.y, v) });
        if (age < 4) glow(ctx, from.x, from.y, 26 * k, [226, 232, 255], 0.9 - 0.2 * age);
        // (the trail runs on into the head)
        const neck = age < FLY ? Math.max(back, u - (15 * k) / pbLmDistance(from, spot)) : u;
        pbFxBeam(ctx, on(back), on(neck), k, { start: fx.arrow.tail[0], body: fx.arrow.trail[0], sy: left, alpha: left });
        if (age >= FLY) return;
        glow(ctx, on(u).x, on(u).y, 30 * k, PB_DC_GHOST, 0.6);
        pbDcDrawArrow(ctx, fx, on(u), from.way, k, { flame: 1 });
      },
    });
    for (let i = 0; i < FLY; i++) {
      pbLsHold(user, 'BowAim', i < 3 ? 3 : 4);
      yield;
    }
    // It is in the ground, and if the target still stands about there its shadow is nailed down.
    const { way } = from, stuck = { life: 84 };
    pbDcVisual(b, {
      layer: 'depth',
      y: () => spot.y + 0.5,
      owner: 'arena',
      life: stuck.life,
      draw: (ctx, t, age, fx) => {
        const steep = Math.PI / 2 - Math.sign(Math.cos(way) || 1) * (0.5 + 0.18 * Math.sin(age * 1.6) * Math.exp(-age / 9));
        pbDcDrawArrow(ctx, fx, spot, steep, k, { alpha: (stuck.life - age) / 18 });
      },
    });
    const isNear = pbLmCanHit(target) && pbLmDistance(spot, target) < target.radius + 20 * k;
    const dealt = (isNear && b.hit(user, target, move, { frac: 1, kb: 0.5, kbAng: facing, hitstop: 15, shake: 1, punch: 0.25, fx: 'dark', burst: false, impact: true, light: 0.3 })) || 0;
    b.sfx('hh39f_pin', dealt ? 1 : 0.5, spot.x, dealt ? 1 : 1.2);
    b.decals.crack(spot.x, spot.y, 9 * k, 0.3);
    b.decals.crack(spot.x, spot.y, 8 * k, Math.PI + 0.2);
    if (!dealt) b.miss(target, move);
    else pbDcPinShadow(b, user, target, k);
    for (let i = 0; i < 36; i++) {
      if (i < 20) pbLsHold(user, 'BowAim', 5);
      else if (i < 31) pbLsHold(user, 'CloakGuard', i < 26 ? 1 : 0);
      else if (i === 31) pbTfRest(user);
      b.dimT = Math.max(b.dimT || 0, 0.3 * (1 - i / 16));
      yield;
    }
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}

/** The arrow has struck the target's shadow: it lies there between two rails of ghostly light, and holds the target. */
function pbDcPinShadow(b, user, target, k) {
  const LIFE = 46, wide = 1.3 * target.radius + 7 * k;
  b.sfx('skull_impact', 0.55, target.x, 0.85);
  b.sfx('hh39f_shackle', 0.8, target.x);
  b.flash([220, 200, 255], 0.14, 4);
  pbLmBurst(b, target, { stops: PB_DC_STOPS.ghost, count: 18, ring: 34, shape: 'px', size: [1.2, 2.4] });
  pbDcVisual(b, {
    layer: 'ground',
    owner: 'arena',
    life: LIFE,
    draw: (ctx, t, age, { pinned }) => {
      if (target.hidden || target.fainted) return;
      const u = pbLmEaseOut(Math.min(1, (age + 1) / 6)), alpha = Math.min(1, (LIFE - age) / 12), size = wide * (1.35 - 0.35 * u);
      for (const [more, colour] of [[2, PB_DC_GHOST], [0, PB_DC_NIGHT]]) {
        ctx.fillStyle = pbLmRgba(colour, 0.9 * alpha);
        ctx.beginPath();
        ctx.ellipse(target.x, target.y + 1, size + more, size * 0.5 + more, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      const piece = pinned.shadow[0];
      pbFxPieceAt(ctx, piece, { x: target.x, y: target.y + 1 }, (1.5 * size) / piece.w, { flip: Math.cos(user.ang) > 0, alpha: alpha * (0.85 + 0.15 * Math.sin(t * 0.9)) });
    },
  });
  // the ghostly light lies over the target too
  b.visual({
    layer: 'none',
    owner: 'arena',
    life: LIFE,
    update(age) {
      const left = LIFE - 2 - age;
      Object.assign(target, { heatRgb: left > 0 ? [150, 100, 235] : null, heatTint: left > 0 ? 0.4 * Math.min(1, left / 8) : 0 });
      return false;
    },
  });
  if (target.fainted) return;
  target.stagger = Math.max(target.stagger || 0, 42);
  const { x, y } = pbLmBody(target);
  b.text(x, y - 40, 'SHADOW PINNED!', { kind: 'status', color: '#c8a8ff', life: 50 });
}

/* ---------------------------------------------------------------------------------------------------------- Shadow Sneak */

/** What of Shadow Sneak is Decidueye's (Gardevoir's: patch 89): its poses, for tick i of sinking into its shadow and of coming back out of it; what looks
 *  out of the shadow as it runs; how it rises over the target's, in frame `n`, `tall` (0..1) out of the ground (nothing: in its pose, its shape black in a
 *  rim of ghostly light); what bursts there; its sounds: sinking in, running off, rising, coming back. */
const PB_DC_SNEAK = {
  visual: pbDcVisual,
  sinks: (user, i) => pbLsHold(user, 'ShadowSink', Math.min(2, Math.floor(i / 5))),
  comesBack: (user, i) => pbLsHold(user, i < 12 ? 'ShadowSink' : 'CloakGuard', i < 12 ? 2 - Math.floor(i / 4) : 0),
  drawFace(ctx, fx, shade, k) {
    // the eyes under its hood
    ctx.fillStyle = '#ff4a30';
    for (const side of [-1, 1]) ctx.fillRect(Math.round(shade.x + side * 3 * k - 1), Math.round(shade.y - 1), 2, 1);
  },
  rises: null,
  bursts: (b, target, k) => pbDcBurst(b, 'dark.ring', pbLmBody(target), { k: k * PB_DC_FINE * 1.4, ticks: 2, grow: 0.4 }),
  sfx: ['nm3x_deci_hood', 'nm3x_deci_slip', 'nm3x_deci_creak', 'nm3x_deci_slip', 'nm3x_deci_spike'],
};

function* pbDcShadowSneak(b, user, target, move, helpers, look = PB_DC_SNEAK) {
  const k = user.scale, SPEED = 7.5 * k, shade = { x: user.x, y: user.y, on: 0, swell: 0, trail: [] }; // its shadow on the ground
  const visual = look.visual(b, {
    layer: 'ground',
    draw: (ctx, t, age, fx) => {
      if (shade.on < 0.03) return;
      const pool = (at, size, colour) => {
        ctx.fillStyle = colour;
        ctx.beginPath();
        ctx.ellipse(at.x, at.y, size, size * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
      };
      const size = (11 + 7 * shade.swell) * k * shade.on;
      shade.trail.forEach((at, i) => pool(at, size * (0.3 + (0.6 * i) / shade.trail.length), pbLmRgba(PB_DC_NIGHT, 0.5)));
      pool(shade, size + 1.5, 'rgba(136,76,224,0.9)');
      pool(shade, size, pbLmRgba(PB_DC_NIGHT, 0.96));
      look.drawFace(ctx, fx, shade, k);
    },
  });
  /** Its shadow runs towards `to` until it is there. */
  function* run(to, ticks, speed) {
    for (let i = 0; i < ticks && pbLmDistance(shade, to) > 5; i++) {
      const way = pbLmAngle(shade, to), step = Math.min(speed, pbLmDistance(shade, to));
      shade.trail.push({ x: shade.x, y: shade.y });
      if (shade.trail.length > 6) shade.trail.shift();
      shade.x += Math.cos(way) * step;
      shade.y += Math.sin(way) * step;
      yield;
    }
    shade.trail = [];
  }
  /** Its shape over its shadow, black in a rim of ghostly light: the frame `n` it rises in, `tall` (0..1) out of the ground. An after-image
   *  of the target's, not its own: those are drawn right behind the one they belong to. */
  const rises = (n, tall) => {
    Object.assign(shade, { x: target.x, y: target.y - 1 });
    if (look.rises) return look.rises(user, target, n, tall);
    pbLsHold(user, 'ShadowRise', n);
    const size = Math.max(1, (0.85 * target.bodyH) / user.bodyH) * 1.1 * k;
    const shape = { a: user.anim_('ShadowRise'), i: n, r: user.dir, x: target.x, y: target.y - 2, z: 0, sx: size, sy: size * tall, tilt: 0, hold: true, tintA: 1, alpha0: 1 };
    for (const dx of [-1.2, 1.2]) target.afterimage(PB_DC_GHOST, 2, { ...shape, x: shape.x + dx, y: shape.y - 1 });
    target.afterimage(PB_DC_NIGHT, 2, shape);
  };
  try {
    // It sinks into its shadow...
    user.face(pbLmAngle(user, target));
    b.sfx(look.sfx[0], 0.7, user.x, 0.95);
    for (let i = 0; i < 16; i++) {
      look.sinks(user, i);
      shade.on = pbLmChargeGrowth(i, 16);
      b.dimT = Math.max(b.dimT || 0, 0.22 * shade.on);
      if (i === 6) b.sfx(look.sfx[1], 0.8, user.x);
      yield;
    }
    Object.assign(user, { alpha: 0, underground: true, undergroundMissShown: 0 });
    // ... that runs across the ground to the target,
    b.threat(user, target, 'dash');
    yield* run(target, 30, SPEED);
    if (pbLmCanHit(target)) {
      // and strikes first, whatever the target was about to do.
      const isCut = !!target.action && !target.melee && target.actionIsMove !== false;
      if (isCut) b.abort(target);
      Object.assign(shade, { x: target.x, y: target.y - 1 });
      b.sfx(look.sfx[2], 0.5, target.x, 1.3);
      for (let i = 0; i < 8; i++) {
        shade.swell = (i + 1) / 8;
        if (i > 2) rises(i < 6 ? 0 : 1, (i - 1) / 7);
        yield;
      }
      const dealt = b.hit(user, target, move, { frac: 1, kb: 0.6, kbAng: -Math.PI / 2, hitstop: 13, shake: 0.8, punch: 0.2, fx: 'ghost', burst: false, impact: true, light: 0.3, launch: 2.8 }) || 0;
      if (!dealt) b.miss(target, move);
      else {
        b.sfx(look.sfx[4], 1, target.x);
        b.flash([200, 180, 255], 0.09, 3);
        pbLmBurst(b, target, { stops: PB_DC_STOPS.ghost, count: 20, ring: 36, shape: 'px', size: [1.2, 2.4] });
        look.bursts(b, target, k);
        if (isCut && !target.fainted) {
          pbLmSay(b, target, 'CUT OFF!', '#c8a8ff');
          target.stagger = Math.max(target.stagger || 0, 20);
        }
      }
      for (let i = 0; i < 16; i++) {
        rises(i < 11 ? 2 : 1, i < 11 ? 1 : 1 - (i - 10) / 6);
        shade.swell = Math.min(1, (16 - i) / 6);
        yield;
      }
    }
    // It runs back, and rises out of its shadow.
    yield* run(user, 30, SPEED * 1.2);
    Object.assign(shade, { x: user.x, y: user.y });
    Object.assign(user, { alpha: 1, underground: false });
    b.sfx(look.sfx[3], 0.35, user.x, 1.5);
    for (let i = 0; i < 18; i++) {
      look.comesBack(user, i);
      shade.on = Math.max(0, 1 - (i + 1) / 14);
      yield;
    }
    pbTfRest(user);
  } finally {
    visual.dead = true;
    Object.assign(user, { alpha: 1, underground: false, freezeFrame: null });
  }
}

/* --------------------------------------------------------------------------------------------------------- Phantom Force */

/** The haze it leaves where it goes into the dark: it rises, thinning out. */
function pbDcHaze(b, at, k, life = 26) {
  const { x, y } = at;
  pbDcVisual(b, {
    layer: 'top',
    owner: 'arena',
    life,
    draw: (ctx, t, age, { veil }) => pbFxPieceAt(ctx, veil.dust[0], { x, y: y - (12 * k * age) / life }, k * (1 + (0.25 * age) / life), { alpha: 0.6 * Math.min(1, age / 4) * (1 - age / life) }),
  });
}

function* pbDcPhantomForce(b, user, target, move, { clash }) {
  const k = user.scale, OUT = 44, hole = { x: user.x, y: user.y, on: 0 }, dive = { on: 0, way: 0 };
  const night = (much) => (b.dimT = Math.max(b.dimT || 0, much));
  const rift = pbDcVisual(b, {
    layer: 'depth',
    y: () => hole.y - 1,
    draw: (ctx, t, age, fx) => {
      if (hole.on < 0.03) return;
      const at = { x: hole.x, y: hole.y - user.bodyH * 0.6 };
      pbFxPieceAt(ctx, fx.rift.ball[0], at, k * 1.15 * hole.on * (1 + 0.04 * Math.sin(t * 0.8)), { flip: t % 8 < 4, angle: t % 16 < 8 ? 0 : Math.PI });
    },
  });
  const fire = pbDcVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, { bow }) => {
      if (dive.on < 0.03 || user.hidden) return;
      const at = pbTfMiddle(user), ahead = 15 * k;
      pbFxPieceAt(ctx, bow.ghost[t % 6 < 3 ? 1 : 2], { x: at.x + Math.cos(dive.way) * ahead, y: at.y + Math.sin(dive.way) * ahead }, k * 0.62, { ...pbFxToward(dive.way), alpha: 0.9 * dive.on });
    },
  });
  /** Where it comes out: `far` from the target's body, on the side it came from, inside the arena. */
  const beside = (way, far) => {
    const { minX, maxX, minY, maxY } = b.bounds, r = target.radius + far;
    return { x: Math.min(maxX, Math.max(minX, target.x + Math.cos(way) * r)), y: Math.min(maxY, Math.max(minY, target.y + Math.sin(way) * r)) };
  };
  /** Whether nothing of Royale's island (a rock, a tree) stands between there and the target: it would stop the dive. */
  const isOpen = (way) => {
    const from = beside(way, OUT);
    return ![0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9].some((t) => b.island?.blocked(pbLmLerp(from.x, target.x, t), pbLmLerp(from.y, target.y, t), false));
  };
  try {
    // A hole into the dark opens behind it...
    b.sfx('ghost', 0.8, user.x, 0.6);
    b.sfx('psy_loop', 0.4, user.x, 0.5);
    user.face(pbLmAngle(user, target));
    for (let i = 0; i < 20; i++) {
      pbLsHold(user, 'CloakGuard', i < 8 ? 0 : 1);
      hole.on = pbLmChargeGrowth(i, 20);
      pbLmInflow(b, pbTfMiddle(user), PB_DC_STOPS.ghost, { near: 18, far: 38 });
      night(0.3 * hole.on);
      yield;
    }
    // ... and it is drawn in, a haze of it left behind.
    b.sfx('whirl', 0.6, user.x, 0.5);
    b.sfx('ghost', 1, user.x, 0.45);
    pbDcHaze(b, user, k);
    for (let i = 0; i < 14; i++) {
      pbLsHold(user, 'FadeAway', Math.min(1, Math.floor(i / 4)));
      user.alpha = 1 - (i + 1) / 14;
      night(0.4);
      yield;
    }
    Object.assign(user, { underground: true, ghost: true, alpha: 0, undergroundMissShown: 0 });
    for (let i = 0; i < 8; i++) {
      hole.on = 1 - (i + 1) / 8;
      night(0.45);
      yield;
    }
    // Nothing is to be seen of it, but for a stir in the dark round the target.
    const near = pbLmAngle(target, user), way = [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, 3.1].map((turn) => near + turn).find(isOpen) ?? near;
    for (let i = 0; i < 30; i++) {
      Object.assign(user, beside(way, OUT), { kvx: 0, kvy: 0 });
      if (i % 12 === 4) {
        b.sfx('ghost', 0.5, target.x, 0.9 + 0.02 * i);
        pbDcBurst(b, 'dark.ring', beside(way + 2 + i, 22), { from: 4, k: k * PB_DC_FINE * 0.6, ticks: 4 });
      }
      night(0.48);
      yield;
    }
    // Another hole opens beside it,
    Object.assign(hole, beside(way, OUT));
    b.threat(user, target, 'dash');
    b.sfx('ghost', 0.9, hole.x, 0.7);
    b.sfx('whirl', 0.6, hole.x, 0.8);
    for (let i = 0; i < 12; i++) {
      Object.assign(user, { x: hole.x, y: hole.y });
      hole.on = pbLmChargeGrowth(i, 12);
      night(0.48);
      yield;
    }
    // and out it bursts.
    Object.assign(user, { underground: false, melee: true });
    b.sfx('dash', 0.8, user.x, 0.7);
    const z = user.z;
    let reached = false;
    for (let i = 0; i < 10 && !reached; i++) {
      dive.way = pbLmAngle(user, target);
      user.face(dive.way);
      pbLsHold(user, 'BraveDive', 1);
      user.alpha = Math.min(1, (i + 1) / 2);
      user.z = pbLmLerp(user.z, Math.max(4, target.bodyH * 0.35), 0.4);
      dive.on = Math.min(1, (i + 1) / 3);
      pbLmStep(b, user, dive.way, 7);
      user.afterimage([120, 60, 190], 8, { tintA: 0.9, alpha0: 0.5 });
      night(0.4);
      reached = pbLmCanHit(target) && pbLmDistance(user, target) < user.radius + target.radius * 0.6;
      yield;
    }
    user.melee = false;
    if (reached && target.melee && target.action) clash(b, user, target);
    else if (reached) {
      b.hit(user, target, move, { frac: 1, kb: 5, kbAng: dive.way, hitstop: 14, shake: 1, punch: 0.24, fx: 'ghost', launch: 2 });
      const at = pbLmBody(target);
      pbDcBurst(b, 'bow.ghost', { x: at.x + Math.cos(dive.way) * 8 * k, y: at.y + Math.sin(dive.way) * 8 * k }, { from: 1, k: k * 0.85, ticks: 4, grow: 0.3, ...pbFxToward(dive.way) });
      pbLmBurst(b, target, { stops: PB_DC_STOPS.ghost, count: 24, ring: 44, shape: 'px', size: [1.4, 3], flash: [120, 50, 180] });
      b.sfx('ghost', 1, target.x, 1.2);
      b.sfx('hit_heavy', 0.7, target.x, 0.9);
    } else b.miss(target, move);
    // It lands beyond, and the hole closes.
    dive.on = 0;
    for (let i = 0; i < 16; i++) {
      hole.on = Math.max(0, hole.on - 0.1);
      user.z = pbLmLerp(user.z, z, 0.25);
      pbLsHold(user, 'BraveDive', i < 5 ? 2 : i < 10 ? 3 : 4);
      night(0.4 * (1 - i / 16));
      yield;
    }
    pbTfRest(user);
  } finally {
    rift.dead = fire.dead = true;
    Object.assign(user, { underground: false, ghost: false, melee: false, alpha: 1, freezeFrame: null });
  }
}
