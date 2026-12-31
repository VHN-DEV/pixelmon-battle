// Engine patch 89-gardevoir-moves: Gardevoir's looks of the moves out of its hands (what each shows: prelude.js). Each keeps its move's own
// rules: the reach, the shares of the damage and what else the engine's version does. (b.hit's fx is 'dark', the engine's lightest,
// where the sheet's own effects show the blow.)

/* ------------------------------------------------------------------------------------------------------------- Moonblast */

/** Two crescents of golden light either side of it, `open` (0..1) far apart. */
function pbGvDrawCrescents(ctx, at, r, open) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = `rgba(255,226,130,${0.8 * open})`;
  for (const side of [0, Math.PI]) {
    ctx.beginPath();
    ctx.ellipse(at.x, at.y, r * (0.5 + 0.5 * open), r, side, -1.2 * open, 1.2 * open);
    ctx.ellipse(at.x, at.y, r * (0.5 + 0.38 * open), r, side, 1.2 * open, -1.2 * open, true);
    ctx.fill();
  }
  ctx.restore();
}

function* pbGvMoonblast(b, user, target, move, { glow }) {
  const k = pbGvSize(user), radius = 10 * k, GATHER = 44, rng = b.vrng, moon = { up: 0 };
  let flown = 0;
  const night = pbGvVisual(b, {
    layer: 'top', // (behind it, the dark of the arena would lie over the moon)
    draw: (ctx, t, age, { moon: { full } }) => {
      if (user.hidden || moon.up <= 0.02) return;
      const { x, y } = pbLmBody(user), away = Math.cos(user.ang) < 0 ? 1 : -1, size = k * 1.2;
      const at = { x: x + away * 6 * k, y: user.pt('head').y - 9 * user.scale - (6 + 14 * pbLmEaseOut(moon.up)) * size };
      glow(ctx, at.x, at.y, 44 * k, [150, 200, 255], 0.7 * moon.up);
      pbFxPieceAt(ctx, full[0], at, size, { alpha: moon.up });
      glow(ctx, x, y, user.bodyH * 0.95, [255, 238, 180], 0.65 * moon.up);
      pbGvDrawCrescents(ctx, { x, y }, user.bodyH * 0.95, moon.up);
    },
  });
  try {
    yield* pbLmChargedOrb(b, user, target, move, glow, {
      from: (state) => {
        const hand = pbMtHand(user), ahead = radius * state.k; // (before its hands, so that it leaves its face free)
        return { x: hand.x + Math.cos(state.facing) * ahead, y: hand.y + Math.sin(state.facing) * ahead * 0.5 + 0.25 * ahead };
      },
      gather: GATHER,
      radius,
      speed: 6,
      stops: PB_GV_STOPS.moon,
      follow: 22,
      hit: { frac: 1, kb: 3, hitstop: 12, shake: 0.6, punch: 0.16, fx: 'dark' },
      gatherSfx: [['twinkle', 0.7, 0.9], ['psy_loop', 0.3, 1.4]],
      fireSfx: [['beam_charge', 0.5, 1.6], ['twinkle', 0.7, 1.2]],
      onGather: (i) => {
        moon.up = Math.min(1, i / (GATHER * 0.6));
        pbGgPlay(user, 'OrbThrow', i, 0, 1, 9);
        if (i % 6 < 3) pbMtRim(user, [255, 244, 206]);
      },
      hold: (f) => pbMtHold(f, 'OrbThrow', 2),
      onFly: (p) => {
        flown++;
        if (flown < 22) pbMtHold(user, 'OrbThrow', flown < 3 ? 2 : flown < 9 ? 3 : flown < 16 ? 4 : 5);
        moon.up = Math.max(0, 1 - flown / 26);
        b.fx.add({ x: p.x + rng.range(-0.6, 0.6) * radius, y: p.y + rng.range(-0.6, 0.6) * radius, life: rng.int(12, 22), size: rng.range(1.6, 3), size1: 0.3, stops: PB_GV_STOPS.moon, shape: 'star', rot: rng.range(0, 1.5), glow: 1 });
      },
      drawOrb: (ctx, p, r, t, state) => {
        if (!PB_GV_FX.ready) return;
        glow(ctx, p.x, p.y, r * 2.8, [255, 150, 215], 0.6);
        pbFxPieceAt(ctx, pbFxFrame(PB_GV_FX.moon.orb.slice(1), t, 4), p, r / 15);
      },
      onHit: () => {
        b.sfx('crit', 0.6, target.x, 1.4);
        b.sfx('hit_heavy', 0.8, target.x, 1.1);
        const size = pbGvCovers(user, target, 32);
        pbGvBurst(b, 'moon.ring', pbLmBody(target), { k: size * 0.8, ticks: 16, grow: 0.9 });
        pbGvBurst(b, 'moon.orb', pbLmBody(target), { from: 3, k: size * 0.8, ticks: 4, grow: 0.5 });
        pbLmBurst(b, target, { stops: PB_GV_STOPS.moon, count: 26, ring: 58, flash: [255, 206, 238] });
        if (target.hp > 0 && b.rng.chance(0.3)) pbLmStage(b, target, 'spa', -1, 'SP. ATK'); // (as the engine's)
      },
    });
  } finally {
    night.dead = true;
  }
}

/* -------------------------------------------------------------------------------------------------------------- Psyshock */

/** What of it is Gardevoir's own (Iron Valiant's: patch 98): `sends` holds it as it sends off orb `n`, `tick` ticks after (null: all are off). */
const PB_GV_SHOCK = {
  visual: pbGvVisual,
  burst: pbGvBurst,
  gathers: (user, i) => pbGgPlay(user, 'ArmsWide', i, 0, 3, 5),
  sends: (user, n, tick) => pbMtHold(user, 'BeamCast', n === null ? 4 : tick < 2 ? 2 : 3 + (n % 2)),
  rests: (user) => pbMtHold(user, 'BeamCast', 5),
};
function* pbGvPsyshock(b, user, target, move, { glow, defenseRatio }, look = PB_GV_SHOCK) {
  const k = pbGvSize(user), GATHER = 30, COUNT = 7, REST = 4, SPEED = 9, EACH = 0.08;
  const strength = defenseRatio(target); // (it strikes the target's Defense: the engine's rule)
  const orbs = Array.from({ length: COUNT }, (_, n) => ({ n, x: 0, y: 0, on: 0, turn: 0, way: null, gone: 0, isOver: false }));
  let facing = pbLmAngle(user, target), spin = 0, landed = 0, dealt = 0;
  const drawOrbs = (isFront) => (ctx, t, age, { shock }) => {
    for (const orb of orbs) {
      if (orb.isOver || orb.on <= 0.02 || (orb.way !== null || Math.sin(orb.turn) >= 0) !== isFront || (user.hidden && orb.way === null)) continue;
      glow(ctx, orb.x, orb.y, 16 * k * orb.on, PB_FK_VIOLET, 0.6);
      pbFxPieceAt(ctx, pbFxFrame(shock.orb, t + orb.n * 4, 3), orb, k * 0.62 * orb.on);
    }
  };
  const visuals = [look.visual(b, { layer: 'depth', y: () => user.y - 0.7, draw: drawOrbs(false) }), look.visual(b, { layer: 'top', owner: 'arena', draw: drawOrbs(true) })];
  /** A tick of the orbs: those round it, and those in the air. */
  const carry = () => {
    spin += 0.12;
    const { x, y } = pbLmBody(user), r = user.radius + 17 * k;
    for (const orb of orbs) {
      if (orb.isOver) continue;
      if (orb.way === null) {
        orb.turn = spin + (orb.n * Math.PI * 2) / COUNT;
        Object.assign(orb, { x: x + Math.cos(orb.turn) * r * orb.on, y: y - 3 * k + Math.sin(orb.turn) * r * 0.42 * orb.on });
        continue;
      }
      const to = pbLmBody(target);
      if (pbLmCanHit(target)) orb.way += pbLmWrap(pbLmAngle(orb, to) - orb.way) * 0.25;
      orb.x += Math.cos(orb.way) * SPEED;
      orb.y += Math.sin(orb.way) * SPEED;
      orb.gone += SPEED;
      b.fx.add({ x: orb.x, y: orb.y, life: 11, size: 2.6, size1: 0.3, stops: orb.gone % 16 ? PB_GV_STOPS.mind : PB_GV_STOPS.gold, shape: 'px', glow: 0.9 });
      const isThere = pbLmDistance(orb, to) < target.radius * 0.6 + SPEED;
      if (!isThere && orb.gone < move.range[1] + 60) continue;
      orb.isOver = true;
      if (!isThere || !pbLmCanHit(target)) continue;
      landed++;
      dealt += b.hit(user, target, move, { frac: EACH * strength, kb: 0.6, kbAng: orb.way, hitstop: 2, shake: 0.2, fx: 'dark', stream: true }) || 0;
      b.sfx('m8b_psy_hit', 0.5, target.x, 1.1 + landed * 0.05);
      look.burst(b, 'shock.ring', orb, { k: k * 0.6, ticks: 4, grow: 0.4 });
    }
  };
  try {
    // Its eyes shine, and orbs come up round it, one after another...
    pbMtEyes(b, user);
    b.sfx('m8b_psy_form', 0.7, user.x, 1.1);
    b.sfx('elec_charge', 0.35, user.x, 1.3);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.25);
      look.gathers(user, i);
      for (const orb of orbs) orb.on = Math.max(0, Math.min(1, (i - orb.n * 2.5) / 12));
      carry();
      pbLmInflow(b, pbLmBody(user), PB_GV_STOPS.mind, { near: 18, far: 40 });
      if (i % 2) pbMtRim(user, PB_FK_VIOLET);
      b.dimT = 0.3 * Math.min(1, i / 10);
      yield;
    }
    // ... and it sends them off, one after another.
    b.threat(user, target, 'proj', orbs[0]);
    for (let i = 0; orbs.some((orb) => !orb.isOver) && i < 150; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.1);
      if (i % REST === 0 && i < COUNT * REST) {
        // (the foremost of those left)
        const [next] = orbs.filter((orb) => orb.way === null).sort((p, q) => Math.cos(q.turn - facing) - Math.cos(p.turn - facing));
        Object.assign(next, { on: 1, way: pbLmAngle(next, pbLmBody(target)) });
        b.sfx('m8b_psy_launch', 0.55, user.x, 1.1 + i * 0.01);
      }
      look.sends(user, i < COUNT * REST ? Math.floor(i / REST) : null, i % REST);
      carry();
      if (i % 2) pbMtRim(user, PB_FK_VIOLET);
      b.dimT = 0.3;
      yield;
    }
    // What stuck in it goes off together.
    if (landed && pbLmCanHit(target)) {
      for (let i = 0; i < 5; i++) yield;
      dealt += b.hit(user, target, move, { frac: (1 - EACH * landed) * strength, kb: 2.6, kbAng: facing, hitstop: 11, shake: 0.8, punch: 0.16, fx: 'dark' }) || 0;
      b.sfx('m8b_psy_burst', 0.9, target.x);
      look.burst(b, 'shock.ring', pbLmBody(target), { k: pbGvCovers(user, target, 32), ticks: 6, grow: 0.5 });
      pbLmBurst(b, target, { stops: PB_GV_STOPS.mind, count: 22, ring: 46, flash: [240, 180, 250] });
      pbLmSparks(b, pbLmBody(target), PB_GV_STOPS.gold, 12);
    }
    if (!dealt) b.miss(target, move);
    look.rests(user);
    for (let i = 0; i < 12; i++) {
      if (i === 5) pbTfRest(user);
      yield;
    }
  } finally {
    for (const visual of visuals) visual.dead = true;
    user.freezeFrame = null;
  }
}

/* ---------------------------------------------------------------------------------------------------------- Magical Leaf */

/** The leaves, most of them green, and the light round each kind. */
const PB_GV_LEAVES = ['green', 'green', 'blue', 'green', 'violet', 'green'];
const PB_GV_LEAF_LIGHT = { green: [130, 250, 130], violet: [190, 160, 255], blue: [130, 226, 255] };
/** How the sheet draws a leaf: it flies up right, its tip there. */
const PB_GV_LEAF_WAY = -0.87;

function* pbGvMagicalLeaf(b, user, target, move, { glow }) {
  const k = pbGvSize(user), GATHER = 34, REST = 4, SPEED = 8.5, COUNT = PB_GV_LEAVES.length;
  const leaves = PB_GV_LEAVES.map((kind, n) => ({ kind, n, x: 0, y: 0, on: 0, way: 0, flown: null, isOver: false, isBehind: false }));
  let facing = pbLmAngle(user, target), spin = 0, dealt = 0;
  const drawLeaves = (isFront) => (ctx, t, age, { leaf }) => {
    for (const { kind, x, y, on, way, flown, isOver, isBehind } of leaves) {
      if (isOver || on <= 0.02 || isBehind === isFront || (user.hidden && flown === null)) continue;
      glow(ctx, x, y, 16 * k * on, PB_GV_LEAF_LIGHT[kind], 0.55);
      pbFxPieceAt(ctx, leaf[kind][0], { x, y }, k * 0.72 * on, { angle: way - PB_GV_LEAF_WAY });
    }
  };
  const visuals = [pbGvVisual(b, { layer: 'depth', y: () => user.y - 0.7, draw: drawLeaves(false) }), pbGvVisual(b, { layer: 'top', owner: 'arena', draw: drawLeaves(true) })];
  const whirl = () => {
    spin += 0.2;
    const { x, y } = pbLmBody(user), r = user.radius + 18 * k;
    for (const leaf of leaves) {
      if (leaf.flown !== null) continue;
      const turn = spin + (leaf.n * Math.PI * 2) / COUNT;
      Object.assign(leaf, { x: x + Math.cos(turn) * r, y: y + Math.sin(turn) * r * 0.45, way: Math.atan2(Math.cos(turn) * 0.45, -Math.sin(turn)), isBehind: Math.sin(turn) < 0 });
    }
  };
  const fly = () => {
    for (const leaf of leaves) {
      if (leaf.flown === null || leaf.isOver) continue;
      leaf.flown++;
      const to = pbLmBody(target), isLast = leaves.every((other) => other === leaf || other.isOver);
      // (it never misses: it bends round to wherever the target is, harder and harder)
      if (pbLmCanHit(target)) leaf.way += pbLmWrap(pbLmAngle(leaf, to) - leaf.way) * Math.min(1, 0.06 + leaf.flown * 0.018);
      leaf.x += Math.cos(leaf.way) * SPEED;
      leaf.y += Math.sin(leaf.way) * SPEED;
      b.fx.add({ x: leaf.x, y: leaf.y, life: 13, size: 2.2, size1: 0.3, stops: PB_GV_STOPS.leaf, shape: 'px', glow: 0.8 });
      if (leaf.flown > 70 || !pbLmCanHit(target)) leaf.isOver = leaf.flown > 40;
      else if (pbLmDistance(leaf, to) < target.radius * 0.6 + SPEED) {
        leaf.isOver = true;
        dealt += b.hit(user, target, move, { frac: 1 / COUNT, kb: isLast ? 2.2 : 0.4, kbAng: leaf.way, hitstop: isLast ? 10 : 2, shake: isLast ? 0.7 : 0.15, punch: isLast ? 0.16 : 0, fx: 'leaf', stream: !isLast, burst: false, impact: isLast }) || 0;
        b.sfx('lg13r3c_petal_slice', 0.8, target.x, 1 + leaf.n * 0.05);
        pbGvBurst(b, 'leaf.small', leaf, { k: k * 1.2, ticks: 5, angle: leaf.way - PB_GV_LEAF_WAY });
        pbLmSparks(b, leaf, PB_GV_STOPS.leaf, isLast ? 16 : 6, [1, 3.4]);
      }
    }
  };
  try {
    // Leaves of light come out of the air and whirl round it...
    b.sfx('lg13r3c_petal_slice', 0.4, user.x, 1.3);
    b.sfx('twinkle', 0.6, user.x, 1.1);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.25);
      pbMtHold(user, 'LeafThrow', 0);
      for (const leaf of leaves) leaf.on = Math.max(0, Math.min(1, (i - leaf.n * 3) / 10));
      whirl();
      pbLmInflow(b, pbLmBody(user), PB_GV_STOPS.leaf, { near: 18, far: 40 });
      b.dimT = 0.2 * Math.min(1, i / 10);
      yield;
    }
    // ... and at a sweep of its arm dart off, outwards first.
    b.threat(user, target, 'proj', leaves[0]);
    b.sfx('og11_dark_whoosh', 0.5, user.x, 1.3);
    for (let i = 0; leaves.some((leaf) => !leaf.isOver) && i < 130; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.1);
      pbMtHold(user, 'LeafThrow', i < 3 ? 1 : 2);
      if (i > 32) pbTfRest(user);
      const leaf = i % REST === 0 && leaves[i / REST];
      if (leaf) {
        Object.assign(leaf, { flown: 0, isBehind: false, way: facing + (leaf.n % 2 ? 1 : -1) * (0.5 + 0.2 * Math.floor(leaf.n / 2)) });
        b.sfx('lg13r3c_petal_slice', 0.5, user.x, 1.2 + leaf.n * 0.04);
      }
      whirl();
      fly();
      yield;
    }
    if (!dealt) b.miss(target, move);
    pbTfRest(user);
    for (let i = 0; i < 10; i++) yield;
  } finally {
    for (const visual of visuals) visual.dead = true;
    user.freezeFrame = null;
  }
}

/* --------------------------------------------------------------------------------------------------------------- Psybeam */

const PB_GV_BEAM = {
  from: pbMtHand,
  gathers: (user, i) => pbGgPlay(user, 'BeamCast', i, 0, 2, 10),
  fires: (user) => pbMtHold(user, 'BeamCast', 3 + (Math.floor(user.b.tick / 6) % 2)),
  beam: () => PB_GV_FX.ready && { ball: PB_GV_FX.beam.ball[0], body: PB_GV_FX.beam.body[0], size: 1.25 },
};
function* pbGvPsybeam(b, user, target, move, helpers) {
  yield* pbDxPsybeam(b, user, target, move, helpers, PB_GV_BEAM);
}

/* --------------------------------------------------------------------------------------------------------------- Punches */

/** Its poses of a punch (Reuniclus's: patch 117): for tick i of gathering its power and of rushing in; and the pose of the punch itself, the frame it
 *  starts from and the one it lands with. */
const PB_GV_SWINGS = {
  winds: (user, i) => pbGgPlay(user, 'HookPunch', i, 0, 1, 8),
  runs: (user, i) => pbGgPlay(user, 'GlideRun', i, 0, 1, 4, true),
  blow: ['HookPunch', 1, 3],
};

/** A punch with its fist alight: `fist` says what burns there, and what it leaves on the target. */
function* pbGvPunch(b, user, target, move, helpers, fist, { winds, runs, blow: [pose, from, lands] } = PB_GV_SWINGS) {
  const k = pbGvSize(user);
  yield* pbMtCloseIn(b, user, target, move, helpers, {
    gather: 20,
    stand: (i) => {
      if (i === 0) for (const [name, vol, pitch] of fist.gatherSfx) b.sfx(name, vol, user.x, pitch);
      winds(user, i);
      pbLmInflow(b, pbMtHand(user), fist.stops, { near: 9, far: 22, size: [1, 2] });
    },
    rush: (i) => runs(user, i),
    trail: fist.light,
    draw: (ctx, t, fx, { power, facing }) => {
      const hand = pbMtHand(user);
      helpers.glow(ctx, hand.x, hand.y, 18 * k * power, fist.light, 0.7);
      fist.draw(ctx, hand, k * power, t, user, facing);
    },
    *strike(land, { facing }) {
      b.sfx('whirl', 0.6, user.x, 1.1);
      yield* pbMtPlay(user, pose, { [lands]: () => land(fist.hit) > 0 && fist.lands(b, user, target, k, facing) }, { from });
    },
  });
}

const PB_GV_FIRE_FIST = {
  light: [255, 140, 40],
  stops: PB_FIRE_EMBERS,
  gatherSfx: [['flame_start', 0.85, 1], ['fire_charge', 0.8, 0.95]],
  hit: { frac: 1, kb: 6.5, hitstop: 16, shake: 1.25, punch: 0.32, fx: 'fire', status: { s: 'brn', p: 0.1 } },
  draw(ctx, hand, k, t, user, facing) {
    // it licks up from the fist while it stands, and streams back as it glides in
    const r = 5 * k, flow = user.melee ? { x: -Math.cos(facing), y: -Math.sin(facing) } : PB_FIRE_UP;
    if (r > 0.5) pbDrawFire(ctx, hand.x, hand.y, (dx, dy) => pbFireBallHeat(dx, dy, r, flow), r * 3.5, t, flow, r * 0.2);
  },
  lands(b, user, target) {
    b.sfx('dbvc_fist_slam', 0.9, target.x);
    b.sfx('explosion', 0.6, target.x, 1.3);
    b.flash([255, 230, 180], 0.25, 6);
    b.decals.scorch(target.x, target.y, 7);
    pbLmBurst(b, target, { stops: PB_FIRE_EMBERS, count: 26, ring: 46, speed: [1.2, 4] });
    pbGvBurst(b, 'fist.fire', pbLmBody(target), { k: pbGvCovers(user, target, 24, 1.8), ticks: 5, grow: 0.5 });
  },
}; // prettier-ignore
function* pbGvFirePunch(b, user, target, move, helpers) {
  yield* pbGvPunch(b, user, target, move, helpers, PB_GV_FIRE_FIST);
}

const PB_GV_ICE_FIST = {
  light: [130, 210, 255],
  stops: PB_MT_ICE,
  gatherSfx: [['st27pc_ice_charge', 0.7, 0.85], ['dbv4g_ice_form', 0.6, 0.9]],
  hit: { frac: 1, kb: 5.2, hitstop: 12, shake: 1.2, punch: 0.28, fx: 'ice' },
  draw(ctx, hand, k, t) {
    [-2.4, -1.5, -0.6, 0.5, 2.6].forEach((way, n) => pbDrawCrystal(ctx, hand.x + Math.cos(way) * 4 * k, hand.y + Math.sin(way) * 4 * k, (7 + (n % 2) * 3 + Math.sin(t * 0.3 + n)) * k, 2.2 * k, way, PB_STRIKE.ice));
  },
  lands(b, user, target, k, facing) {
    b.sfx('st27pa2_ice_hammer', 0.8, target.x, 0.8);
    b.flash([210, 240, 255], 0.16, 5);
    b.frost(target.x, target.y + 1, 14 * k);
    pbMtIceBurst(b, target, facing, k);
    if (target.hp > 0 && !b.over && b.rng.chance(0.1)) b.freeze(target);
  },
}; // prettier-ignore
function* pbGvIcePunch(b, user, target, move, helpers) {
  yield* pbGvPunch(b, user, target, move, helpers, PB_GV_ICE_FIST);
}

const PB_GV_THUNDER_FIST = {
  light: [255, 236, 110],
  stops: PB_GV_STOPS.gold,
  gatherSfx: [['elec_charge', 0.8, 1]],
  // (the engine plays one of two versions, 1 and 12% or 1.1 and 20%: this is as strong as they are together)
  hit: { frac: 1.05, kb: 4.4, hitstop: 11, shake: 0.85, punch: 0.18, fx: 'elec', status: { s: 'par', p: 0.16 } },
  draw: (ctx, hand, k, t) => pbMtDrawCrackle(ctx, hand, 14 * k, t, k, PB_MT_BOLTS.yellow),
  lands(b, user, target, k) {
    pbGvBurst(b, 'fist.thunder', pbLmBody(target), { k: pbGvCovers(user, target, 24, 1.8), ticks: 5, grow: 0.5 });
    b.sfx('zap', 1, target.x);
    b.sfx('thunder', 0.5, target.x, 1.4);
    pbGvStrikes(b, target, Math.max(k, (target.bodyH * 1.5) / 77));
    pbLmSparks(b, pbLmBody(target), PB_GV_STOPS.gold, 18);
  },
}; // prettier-ignore
function* pbGvThunderPunch(b, user, target, move, helpers) {
  yield* pbGvPunch(b, user, target, move, helpers, PB_GV_THUNDER_FIST);
}
