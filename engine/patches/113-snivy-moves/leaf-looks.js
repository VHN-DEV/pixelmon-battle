// Engine patch 113-snivy-moves: what Snivy does with the leaf of its tail, and its airs (what each shows: prelude.js).

const PB_SV_LIGHT = [186, 255, 104];

/** The light the leaf of its tail leaves behind: `way` its last places, the newest last. */
function pbSvDrawTrail(ctx, way, k) {
  for (const [part, colour, alpha] of [[1, [112, 214, 60], 0.5], [0.62, [196, 255, 110], 0.8], [0.28, [255, 255, 236], 0.95]]) {
    ctx.strokeStyle = pbLmRgba(colour, alpha);
    ctx.lineCap = 'round';
    for (let i = 1; i < way.length; i++) {
      ctx.lineWidth = Math.max(0.5, 9 * k * part * (i / way.length));
      ctx.beginPath();
      ctx.moveTo(way[i - 1].x, way[i - 1].y);
      ctx.lineTo(way[i].x, way[i].y);
      ctx.stroke();
    }
  }
}

/* ------------------------------------------------------------------------------------------------------------ Leaf Blade */

/** The light its leaf leaves in the air as it cuts through the target: an arc from the angle `from`, `sweep` round. */
function pbSvCuts(b, target, size, from, sweep) {
  const LIFE = 18, CUT = 6, at = pbLmBody(target), radius = target.radius + 20 * size; // prettier-ignore
  const draw = (ctx, t, age) => {
    const cut = sweep * pbLmEaseOut(Math.min(1, (age + 1) / CUT)), worn = Math.max(0, (age - CUT) / (LIFE - CUT)); // prettier-ignore
    pbDrawBlade(ctx, at.x, at.y, { radius, lead: from + cut, sweep: cut, thick: radius * 0.5, squash: 0.8, worn }, PB_DC_BLADE);
  };
  b.visual({ layer: 'top', owner: 'arena', life: LIFE, draw });
}

function* pbSvLeafBlade(b, user, target, move, helpers) {
  const GATHER = 23, ROLL = 11, k = user.scale, side = pbSvSide(user), { glow } = helpers; // prettier-ignore
  const leaf = { on: 0, at: null, way: [] };
  const visual = pbSvVisual(b, {
    layer: 'top',
    draw: (ctx) => {
      if (user.hidden || leaf.on <= 0.02) return;
      const { x, y } = leaf.at || pbSvTail(user);
      if (leaf.way.length > 1) pbSvDrawTrail(ctx, leaf.way, k);
      glow(ctx, x, y, 20 * k * leaf.on, PB_SV_LIGHT, 0.7);
      glow(ctx, x, y, 8 * k * leaf.on, [255, 255, 236], 0.8);
    },
  });
  try {
    yield* pbMtCloseIn(b, user, target, move, helpers, {
      gather: GATHER,
      // the leaf of its tail, held up, lights up,
      stand: (i) => {
        if (i === 0) b.sfx('nm3serp_blade_grow', 0.9, user.x, 1.15);
        if (i === GATHER - 3) {
          b.sfx('og11_clink', 0.4, user.x, 1.3);
          b.visual({ layer: 'top', owner: 'arena', life: 10, draw: (ctx, t, age) => pbDrawGlint(ctx, pbSvTail(user).x, pbSvTail(user).y, 15 * k * Math.sin((Math.PI * (age + 1)) / 11), PB_DC_BLADE) });
        }
        pbZrHold(user, 'BladeTail', i < 8 ? 5 : i % 6 < 3 ? 6 : 5);
        leaf.on = pbLmChargeGrowth(i, GATHER);
        pbLmInflow(b, pbSvTail(user), PB_DC_STOPS.leaf, { near: 12, far: 30, size: [1, 2] });
        b.dimT = Math.max(b.dimT || 0, (0.2 * i) / GATHER);
      },
      rush: (i) => {
        pbZrHold(user, 'Sprints', Math.floor(i / 2) % 8);
        leaf.way = [...leaf.way, pbSvTail(user)].slice(-6);
      },
      trail: [150, 236, 90],
      draw: () => {},
      *strike(land, { facing }) {
        // head over heels it goes, the leaf drawing a wheel of light,
        const { z } = user;
        b.sfx('nm3serp_whip', 0.8, user.x, 1.2);
        leaf.way = [];
        for (let i = 0; i < ROLL; i++) {
          const u = (i + 1) / ROLL, c = user.pt('center');
          user.z = z + 13 * k * Math.sin(Math.PI * u);
          user.vz = 0;
          pbZrHold(user, 'TailWheel', Math.min(4, Math.floor(u * 5)));
          const a = Math.PI * (0.9 + side * (0.1 + 1.9 * u) - (side < 0 ? 0.8 : 0));
          const at = (back) => ({ x: c.x + Math.cos(a - side * back) * 17 * k, y: c.y + Math.sin(a - side * back) * 17 * k });
          leaf.at = at(0);
          leaf.way = Array.from({ length: 14 }, (_, n) => at((13 - n) * 0.13 * Math.min(1, u * 2)));
          yield;
        }
        user.z = z;
        // and as it lands it cuts through the target with it.
        for (let i = 0; i < 39; i++) {
          pbZrHold(user, 'BladeTail', i < 3 ? 2 : i < 8 ? 3 : i < 12 ? 4 : i < 30 ? 5 : 6);
          leaf.at = i < 8 ? user.pt('rh') : null;
          leaf.way = i < 5 ? [...leaf.way, leaf.at].slice(-6) : leaf.way.slice(1);
          leaf.on = i < 14 ? 1 : Math.max(0, 1 - (i - 14) / 16);
          if (i === 1) {
            const size = Math.max(pbSvSize(user), target.bodyH / 40), dealt = land({ frac: 1, kb: 3.2, hitstop: 16, shake: 0.9, punch: 0.22, fx: 'leaf', burst: false, impact: true, light: 0.3, highCrit: true });
            pbSvCuts(b, target, size, side > 0 ? 2.3 : 0.85, -side * 3.6);
            if (dealt > 0) {
              b.sfx('nm3serp_blade_hit', 1, target.x, 1.1);
              b.sfx('hh39f_leaf_cut', 0.6, target.x, 1.1);
              pbLmSparks(b, pbLmBody(target), PB_DC_STOPS.leaf, 16);
              pbSvLeaves(b, pbLmBody(target), 9, size);
              b.flash([235, 255, 210], 0.1, 3);
            }
          }
          if (i > 30) pbTfRest(user);
          yield;
        }
      },
    });
    pbTfRest(user);
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}

/* ------------------------------------------------------------------------------------------------------------ Leaf Storm */

/**
 * Wind and leaves whirling along from `from` to `to`, `near` and `far` out from its middle at its two ends; its tail is `gone` so much of the way.
 */
function pbSvDrawStorm(ctx, from, to, { near, far, size, t, alpha, gone = 0 }) {
  const long = Math.hypot(to.x - from.x, to.y - from.y);
  if (long < 6 || alpha <= 0.02) return;
  const [ux, uy] = [(to.x - from.x) / long, (to.y - from.y) / long], way = Math.atan2(uy, ux), turns = Math.max(0.8, long / (115 * size));
  const across = (u) => (near + (far - near) * u ** 0.75) * Math.min(1, u * 9 + 0.25);
  const at = (u, off) => ({ x: from.x + ux * long * u - uy * off, y: from.y + uy * long * u + ux * off });
  const angle = (u) => u * turns * Math.PI * 2 - t * 0.36;
  ctx.save();
  ctx.globalAlpha *= alpha;
  // the air it carries along,
  const STEPS = 18;
  for (const [wide, colour, much] of [[1.08, [96, 200, 70], 0.28], [0.74, [150, 236, 96], 0.34], [0.36, [226, 255, 170], 0.5], [0.14, [255, 255, 240], 0.75]]) {
    ctx.fillStyle = pbLmRgba(colour, much);
    ctx.beginPath();
    for (const edge of [1, -1])
      for (let i = 0; i <= STEPS; i++) {
        const u = gone + (1 - gone) * (edge > 0 ? i / STEPS : 1 - i / STEPS), spot = at(u, edge * across(u) * wide * (1 + 0.14 * Math.sin(u * 13 - t * 0.7 + edge)));
        ctx.lineTo(spot.x, spot.y);
      }
    ctx.fill();
  }
  // two gusts of wind wound round it, the parts behind it first,
  ctx.lineCap = 'round';
  const BITS = Math.ceil(long / 3);
  for (const isFront of [false, true])
    for (const start of [0, Math.PI])
      for (const [wide, colour] of isFront ? [[5, [52, 160, 54]], [3.2, [168, 244, 96]], [1.2, [252, 255, 232]]] : [[3, [60, 160, 60]]])
        for (let i = 0; i < BITS; i++) {
          const u = i / BITS, v = (i + 1) / BITS, a = angle(u) + start, c = angle(v) + start, depth = Math.cos(a);
          if (u < gone || depth > 0 !== isFront) continue;
          const [p, q] = [at(u, Math.sin(a) * across(u) * 1.06), at(v, Math.sin(c) * across(v) * 1.06)];
          ctx.strokeStyle = pbLmRgba(colour, isFront ? 1 : 0.5);
          ctx.lineWidth = Math.max(0.5, wide * size * (0.45 + 0.75 * u) * (isFront ? Math.sqrt(depth) : 1));
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.stroke();
        }
  ctx.restore();
  // and leaves of light, all through it.
  const COUNT = Math.round(10 + long / (4.5 * size));
  for (let n = 0; n < COUNT; n++) {
    const u = (pbLmNoise(n) + t * (0.04 + 0.02 * pbLmNoise(n + 0.4))) % 1, a = angle(u) * 0.8 + pbLmNoise(n + 0.2) * Math.PI * 2;
    if (u >= gone) pbMcDrawSliver(ctx, at(u, Math.sin(a) * across(u) * (0.75 + 0.55 * pbLmNoise(n + 0.6))), way + 0.7 * Math.cos(a) + 0.3 * Math.sin(t * 0.3 + n), size * (7 + 7 * pbLmNoise(n + 0.9)) * (0.6 + 0.6 * u), PB_MC_LEAF, alpha * Math.min(1, u * 12));
  }
}

/**
 * Those who throw the storm in a pose of their own, their back to the target as Snivy: the pose, its frames for Snivy's 2 to 5, and where the
 * leaf of the tail is from its middle, in px, as it looks right, down right, down, ... `rises`: the frame of that pose in which it rears its
 * head, for the one whose Sp. Atk the storm raises.
 */
const PB_SV_STORM_TAILS = {
  '0496': { pose: 'Slice', frames: [4, 5, 6, 7], leaf: [[-13, 6], [-10, 0], [2, -16], [9, 0], [13, 6], [9, 8], [0, 10], [-9, 8]] }, // prettier-ignore
  '0497': { pose: 'Shoot', frames: [6, 8, 9, 10], leaf: [[-18, -7], [-16, -19], [6, -23], [17, -19], [20, -6], [13, 6], [-4, 8], [-15, 6]], rises: 1 }, // prettier-ignore
};
/** Holds it in frame `n` (2 to 5) of throwing the storm the way `way` points. @returns where the leaf of its tail is */
function pbSvThrowsStorm(f, n, way) {
  const own = !f.sp?.anims?.TailSweep && PB_SV_STORM_TAILS[f.spec.dex.slice(0, 4)];
  if (!own) return pbZrHold(f, 'TailSweep', n), f.pt('rh');
  f.face(way + Math.PI);
  f.ang = way; // (drawn from behind, but it looks at the target)
  pbLsHold(f, own.pose, own.frames[n - 2]);
  const { x, y } = f.pt('center'), [dx, dy] = own.leaf[(Math.round(way / (Math.PI / 4)) + 12) % 8]; // prettier-ignore
  return { x: x + dx * f.scale, y: y + dy * f.scale };
}

/** Tick `i` of the `ticks` in which it gets its breath back. */
function pbSvIsSpent(f, i, ticks) {
  if (f.sp?.anims?.Ducks) return pbZrHold(f, 'Ducks', i < 4 || i > ticks - 5 ? 0 : 1);
  const { pose, rises } = PB_SV_STORM_TAILS[f.spec.dex.slice(0, 4)] || {};
  f.face(f.ang);
  if (rises && i > 12 && i < 50) pbLsHold(f, pose, rises);
  else pbTfRest(f);
}

function* pbSvLeafStorm(b, user, target, move, { beams }) {
  const GATHER = 40, FIRE = 50, FADE = 10, SPENT = 70, BLOWS = [8, 16, 24, 32, 40], size = pbSvSize(user), big = Math.max(0.8, user.bodyH / 24);
  const whirl = { on: 0 }, storm = { on: 0, gone: 0 };
  let facing = pbLmAngle(user, target), beam = null, from = null, dealt = 0;
  const visuals = [true, false].map((isBehind) =>
    pbSvVisual(b, {
      layer: 'depth',
      y: () => user.y + (isBehind ? -2 : 2),
      draw: (ctx, t, age, { storm: { turns } }) => {
        if (user.hidden || whirl.on < 0.03) return;
        const at = { x: user.x, y: user.y - user.z + 2 }, tall = 46 * size * (0.4 + 0.6 * whirl.on);
        if (isBehind) pbFxPieceAt(ctx, pbFxFrame(turns, t, 2), at, size * (0.35 + 0.4 * whirl.on), { alpha: 0.55 * whirl.on });
        pbSvDrawLeaves(ctx, at, { tall, wide: 24 * size * (0.5 + 0.5 * whirl.on), long: 11 * size, count: 26, on: whirl.on }, t, isBehind);
      },
    }),
  );
  visuals.push(
    pbSvVisual(b, {
      layer: 'top',
      draw: (ctx, t) => {
        if (!beam || user.hidden) return;
        const long = beams.visible(beam), far = Math.min(30 * size, Math.max(17 * size, target.bodyH * 0.55));
        pbSvDrawStorm(ctx, from, { x: from.x + Math.cos(beam.ang) * long, y: from.y + Math.sin(beam.ang) * long }, { near: 4 * size, far: pbLmLerp(6 * size, far, Math.min(1, long / (90 * size))), size, t, alpha: storm.on, gone: storm.gone });
      },
    }),
  );
  const spins = (i) => pbZrHold(user, i < 12 ? 'TwirlsUp' : 'Pirouettes', i < 12 ? Math.floor(i / 2.5) : Math.floor(i / 2) % 4);
  try {
    // It spins, faster and faster, leaves of light rising round it;
    b.sfx('nm3serp_rustle', 0.9, user.x);
    b.threat(user, target, 'beam');
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.2);
      spins(i);
      whirl.on = pbLmChargeGrowth(i, GATHER);
      if (i % 12 === 5) b.sfx('leaf', 0.3 + 0.3 * whirl.on, user.x, 1 + 0.2 * whirl.on);
      b.dimT = Math.max(b.dimT || 0, 0.25 * whirl.on);
      b.shakeAdd(0.008 * whirl.on);
      yield;
    }
    if (!pbLmCanHit(target)) return;
    // then its tail throws the whole whirl at the target,
    beam = beams.make(b, user, 'leaf', move.power, 220 * big);
    b.sfx('nm3serp_storm', 1, user.x);
    b.sfx('leaf', 0.35, user.x, 0.75);
    b.flash([200, 255, 170], 0.08, 3);
    for (let i = 0; i < FIRE; i++) {
      from = pbSvThrowsStorm(user, i < 3 || BLOWS.some((tick) => i >= tick && i < tick + 4) ? 2 : 3, i ? beam.ang : facing);
      const aim = pbLmCanHit(target) ? pbLmAngle(from, pbLmBody(target)) : beam.ang;
      Object.assign(beam, { x0: from.x, y0: from.y, ang: i ? beam.ang + Math.max(-0.04, Math.min(0.04, pbLmWrap(aim - beam.ang))) : aim, len: Math.min(beam.maxLen, beam.len + 24 * big) });
      if (pbLmCanHit(target)) beams.block(beam, target);
      storm.on = Math.min(1, storm.on + 0.2);
      whirl.on = Math.max(0, whirl.on - 0.06);
      user.kvx -= Math.cos(beam.ang) * 0.12;
      user.kvy -= Math.sin(beam.ang) * 0.12;
      b.dimT = 0.25;
      if (i > 2 && pbLmCanHit(target) && beams.touches(beam, target)) {
        if (BLOWS.includes(i)) {
          const got = b.hit(user, target, move, { frac: 0.11, kb: 0.4, kbAng: beam.ang, hitstop: 4, shake: 0.25, fx: 'leaf', stream: true, burst: false, impact: false, tflash: 2 }) || 0;
          dealt += got;
          if (got) {
            b.sfx('nm3serp_storm_hit', 0.7, target.x, 0.95 + (0.03 * i) / 8);
            pbSvLeaves(b, pbLmBody(target), 5, Math.max(size, target.bodyH / 40), { way: beam.ang });
          }
        }
        target.kvx += Math.cos(beam.ang) * 0.3;
        target.kvy += Math.sin(beam.ang) * 0.3;
        target.tilt = Math.sin(i * 0.5) * 0.08;
      }
      yield;
    }
    // and the last of it bursts on it.
    if (pbLmCanHit(target) && beams.touches(beam, target)) {
      const got = b.hit(user, target, move, { frac: 0.45, kb: 2.6, kbAng: beam.ang, hitstop: 14, shake: 0.9, punch: 0.22, fx: 'leaf', burst: false, impact: true, impactDelay: 2, launch: 1.4 }) || 0;
      dealt += got;
      if (got) {
        const at = pbLmBody(target), much = Math.max(size, target.bodyH / 40);
        b.sfx('nm3serp_storm_last', 1, target.x);
        b.sfx('skull_impact', 0.3, target.x, 1.1);
        b.flash([220, 255, 180], 0.12, 4);
        pbSvBurst(b, 'burst.whirl', { x: target.x, y: target.y - target.z + 3 }, { k: much, ticks: 6, grow: 0.25 });
        pbSvLeaves(b, at, 24, much, { far: 62, life: 46 });
        pbLmSparks(b, at, PB_DC_STOPS.leaf, 18);
        target.stagger = Math.max(target.stagger || 0, 14);
      }
    }
    target.tilt = 0;
    if (!dealt && pbLmCanHit(target)) b.miss(target, move);
    beam.alive = false;
    for (let i = 0; i < FADE; i++) {
      pbSvThrowsStorm(user, i < 5 ? 4 : 5, beam.ang);
      Object.assign(storm, { gone: pbLmEaseOut((i + 1) / FADE), on: 1 - i / (FADE * 1.6) });
      yield;
    }
    beam = null;
    // It is spent: it crouches and gets its breath back.
    for (let i = 0; i < SPENT; i++) {
      pbSvIsSpent(user, i, SPENT);
      user.sy = 1 - 0.05 * (0.5 - 0.5 * Math.cos(i * 0.32));
      if (i === 16) {
        pbLmStage(b, user, 'spa', -2, 'SP. ATK');
        b.sfx('nm3x_deci_drop', 0.5, user.x, 1.2);
      }
      yield;
    }
    user.sy = 1;
    pbTfRest(user);
  } finally {
    if (beam) beam.alive = false;
    for (const visual of visuals) visual.dead = true;
    Object.assign(user, { freezeFrame: null, sy: 1 });
    target.tilt = 0;
  }
}
pbSvLeafStorm.pbEngineBeam = true;

/* ----------------------------------------------------------------------------------------------------------- Energy Ball */

function* pbSvEnergyBall(b, user, target, move, { glow }) {
  const k = pbSvSize(user);
  const drawBall = (ctx, { x, y }, r, t) => {
    if (r < 0.5 || !PB_SV_FX.ready) return;
    const { grows, full } = PB_SV_FX.ball, piece = r < 2.5 * k ? grows[0] : r < 5.5 * k ? grows[1] : pbFxFrame(full, t, 3); // prettier-ignore
    glow(ctx, x, y, r * 2.6, [120, 240, 100], 0.55);
    pbFxPieceAt(ctx, piece, { x, y }, (2 * r) / piece.w);
  };
  yield* pbLmChargedOrb(b, user, target, move, glow, {
    from: () => {
      const { x, y } = user.pt('rh');
      return { x: x + pbSvSide(user) * 6 * k, y: y - k };
    },
    ...{ gather: 32, radius: 8.5 * k, speed: 4.6, stops: PB_DC_STOPS.leaf, follow: 18 },
    onGather: (i) => pbZrHold(user, 'HoldsOut', i < 4 ? 0 : 1 + (Math.floor(i / 6) % 5)),
    hold: () => pbZrHold(user, 'CrossesArms', 7),
    gatherSfx: [['ap28mb_eb_gather', 0.85, 1.15]],
    fireSfx: [['ap28mb_eb_fire', 0.9, 1.15], ['leaf', 0.5, 0.9]],
    drawOrb: (ctx, at, r, t, { flying }) => {
      if (flying) pbDrawStreak(ctx, at.x, at.y, pbLmAngle(user, flying), 30 * k, 13 * k, PB_DC_BLADE, t);
      drawBall(ctx, at, r, t);
    },
    onFly: (at, { flying }) => b.tick % 2 === 0 && pbLmInflow(b, flying, PB_DC_STOPS.leaf, { near: 2, far: 8, life: 9 }),
    hit: { frac: 1, kb: 2.2, hitstop: 12, shake: 0.8, punch: 0.17, fx: 'leaf', burst: false, impact: true },
    onHit: (dealt, at) => {
      // it bursts: its light opens over the target,
      const LIFE = 14, body = pbLmBody(target), spot = { x: (at.x + body.x) / 2, y: (at.y + body.y) / 2 }, r = Math.max(15 * k, target.bodyH * 0.45); // prettier-ignore
      b.sfx('ap28mb_eb_hit', 1, target.x, 1.1);
      const draw = (ctx, t, age) => {
        const u = pbLmEaseOut((age + 1) / LIFE); // prettier-ignore
        glow(ctx, spot.x, spot.y, r * (1.2 + u), [130, 244, 110], 0.9 * (1 - u));
        if (PB_SV_FX.ready) pbFxPieceAt(ctx, pbFxFrame(PB_SV_FX.ball.full, t, 2), spot, (r * (0.7 + 0.8 * u)) / 14, { alpha: 1.1 * (1 - u) });
        pbDrawGlint(ctx, spot.x, spot.y, r * 1.7 * (1 - u * u), PB_DC_BLADE);
      };
      b.visual({ layer: 'top', owner: 'arena', pbFlame: false, life: LIFE, draw });
      pbLmSparks(b, spot, PB_DC_STOPS.leaf, 18);
      pbSvLeaves(b, spot, 9, Math.max(k, target.bodyH / 40));
      target.stagger = Math.max(target.stagger || 0, 5);
      if (pbLmCanHit(target) && b.rng.chance(0.1)) pbLmStage(b, target, 'spd', -1, 'SP. DEF');
    },
  });
  for (let i = 0; i < 10; i++) yield;
  pbTfRest(user);
}

/* ---------------------------------------------------------------------------------------------------------- Grass Pledge */

function* pbSvGrassPledge(b, user, target, move, helpers) {
  pbTkAtBlow(() => pbSvBurst(b, 'burst.whirl', { x: target.x, y: target.y + 3 }, { k: pbSvCovers(user, target, 84, 1), ticks: 7, grow: 0.2 }))[1](b, user, target);
  yield* pbDcGrassPledge(b, user, target, move, helpers, {
    gathers: (i) => pbZrHold(user, 'CallsUp', i < 5 ? 0 : i < 10 ? 1 : i < 14 ? 2 : 4 + (Math.floor(i / 4) % 4)),
    strikes: (i) => {
      if (i === 2) pbSvBurst(b, 'burst.whirl', { x: user.x, y: user.y + 2 }, { k: pbSvSize(user) * 0.75, ticks: 6 });
      pbZrHold(user, 'PlantsHands', i < 2 ? 1 : 2);
    },
    holds: () => pbZrHold(user, 'PlantsHands', 2),
  });
}

/* ---------------------------------------------------------------------------------------------------------------- Taunt */

function* pbSvTaunt(b, user, target, move, helpers) {
  const struts = function* () {
    for (let i = 0; i < 62; i++) {
      if (pbLmCanHit(target)) user.face(pbLmAngle(user, target));
      pbZrHold(user, i < 26 ? 'Struts' : 'Smirks', i < 26 ? Math.min(4, Math.floor(i / 5)) : Math.min(7, Math.floor((i - 26) / 4.5)));
      if (i === 8) b.sfx('twinkle', 0.3, user.x, 1.5);
      if (i === 30) b.sfx('splash', 0.3, user.x, 1.8);
      yield;
    }
  };
  yield* pbGgTaunt(b, user, target, move, helpers, struts, (_, i) => pbZrHold(user, 'Chuckles', Math.floor(i / 3) % 7));
  pbTfRest(user);
}
