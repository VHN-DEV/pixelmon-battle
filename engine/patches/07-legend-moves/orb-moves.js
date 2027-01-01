// Engine patch 07-legend-moves: signature moves that gather an orb and hurl it, after the anime and the games, in the battle's
// pixel style. Their rules are the games' in the engine's terms; pbAddLegendMoves (prelude.js) puts them on pbLegendMoves.
//
//   Mist Ball (Latias)          a ball of white mist and red-white down gathers before its mouth and flies at the target, which
//                               vanishes in a cloud of mist and drifting down. The target's Sp. Atk falls by 1.
//   Psycho Boost (Deoxys)       psychic power gathers in front of the crystal in its chest (Deoxys has no mouth: the crystal is
//                               its core) in rings that close in, into a swelling pink sphere; it hits in a great psychic blast,
//                               and the strain lowers Deoxys's own Sp. Atk by 2.
//   Freeze Shock (Kyurem)       two turns in the games: cloaked in a freezing light, Black Kyurem gathers a ball of ice crackling
//                               with lightning at its mouth, then hurls it; the target is caught in ice and shocked. 30%
//                               paralysis.
//   Ice Burn (Kyurem)           two turns in the games: cloaked in a freezing light, White Kyurem gathers ultracold blue fire at
//                               its mouth, then breathes it at the target, which is wrapped in blue flames and frost. 30% burn.

const PB_ORB = {
  mist: [
    [0, [255, 255, 255], 0.95],
    [0.5, [255, 226, 236], 0.8],
    [1, [240, 170, 200], 0],
  ],
  down: [
    [0, [255, 255, 255], 1],
    [0.6, [255, 190, 205], 1],
    [1, [230, 70, 100], 0],
  ],
  psychic: { halo: [255, 80, 200], rim: [255, 120, 220], core: [255, 235, 250] },
  psychicStops: [
    [0, [255, 255, 255], 1],
    [0.35, [255, 150, 230], 1],
    [0.8, [190, 40, 170], 0.8],
    [1, [90, 10, 90], 0],
  ],
  ice: { halo: [130, 210, 255], rim: [170, 230, 255], core: [240, 252, 255] },
  iceStops: [
    [0, [255, 255, 255], 1],
    [0.4, [190, 236, 255], 1],
    [1, [90, 170, 240], 0],
  ],
  sparkStops: [
    [0, [255, 255, 255], 1],
    [0.4, [255, 246, 150], 1],
    [1, [255, 200, 40], 0],
  ],
  coldFire: [
    [0, [255, 255, 255], 1],
    [0.15, [220, 248, 255], 1],
    [0.4, [120, 210, 255], 1],
    [0.75, [40, 110, 230], 0.85],
    [1, [20, 40, 120], 0],
  ],
  crystal: { dark: '#5fb2e6', light: '#c4f0ff', edge: '#24538e', shine: '#ffffff' },
};

/**
 * An orb gathered, then hurled: the shape the orb moves here share. The user turns to the target while the orb grows at `from`
 * (motes streaming in); it takes its firing pose and the orb flies at the target, following it a little; it strikes on reaching
 * it, or fizzles if the target got out of reach.
 * @param {object} o
 * @param {(state) => {x: number, y: number}} o.from  where the orb gathers (screen point)
 * @param {number} o.gather  ticks of gathering; o.radius the orb's full radius; o.speed its speed in screen units a tick
 * @param {(ctx, p, r, t, state) => void} o.drawOrb  draws the orb at p with radius r
 * @param {Array} o.stops  the gathering motes' colours
 * @param {object} o.hit  b.hit's options (kbAng is filled in)
 * @param {string[]} [o.pose]  gathering poses to try, in order
 * @param {Array<[string, number, number]>} [o.gatherSfx], [o.fireSfx]  [name, volume, pitch]
 * @param {(ctx, t, state) => void} [o.under]  drawn before the orb (auras)
 * @param {(i, state) => void} [o.onGather]; {(p, state) => void} [o.onFly]  per tick of each phase
 * @param {(user) => void} [o.hold]  puts the user in its firing pose (pbLmHoldShot when left out)
 * @param {boolean} [o.goesOn]  it is too heavy to turn round: once it is past the target it flies on
 * @param {number} [o.follow]  how many ticks after the shot it keeps that pose, even if the orb strikes sooner
 * @param {(dealt: number, at: {x, y}, state) => void} [o.onHit]
 * @returns {Generator<void, number>} the damage dealt
 */
function* pbLmChargedOrb(b, user, target, move, glow, o) {
  const state = { facing: pbLmAngle(user, target), k: 0, flying: null, user, target };
  const vis = b.visual({
    layer: 'top',
    draw: (ctx, t) => {
      o.under?.(ctx, t, state);
      if (state.flying) o.drawOrb(ctx, state.flying, o.radius, t, state);
      else if (state.k > 0.01 && !user.hidden) o.drawOrb(ctx, o.from(state), o.radius * state.k, t, state);
    },
  });
  let dealt = 0;
  try {
    // 1. gather
    user.play(pbLmPose(user, ...(o.pose || ['Charge'])), { loop: true, speed: 0.7 });
    for (const [name, vol, pitch] of o.gatherSfx || []) b.sfx(name, vol, user.x, pitch);
    for (let i = 0; i < o.gather; i++) {
      state.facing = pbLmTurnTo(user, target, state.facing, 0.2);
      state.k = pbLmChargeGrowth(i, o.gather);
      pbLmInflow(b, o.from(state), o.stops, { near: 16, far: 36 });
      o.onGather?.(i, state);
      b.dimT = 0.3 * Math.min(1, i / 10);
      yield;
    }
    // 2. hurl: the orb flies at the target, turning a little after it
    // The orb is reported to the battle as it flies (as the engine's projectiles are): fighters dodge it, and projectiles that
    // meet it cancel out (patch 10-orb-clash).
    const p = { ...o.from(state), r: o.radius };
    b.threat(user, target, 'proj', p);
    (o.hold || pbLmHoldShot)(user);
    for (const [name, vol, pitch] of o.fireSfx || []) b.sfx(name, vol, user.x, pitch);
    let heading = pbLmAngle(p, pbLmBody(target));
    state.flying = p;
    const maxTicks = Math.ceil((move.range[1] + 60) / o.speed);
    let flown = 0;
    for (let i = 0; i < maxTicks; i++, flown++) {
      if (pbLmCanHit(target)) {
        const to = pbLmBody(target);
        const off = pbLmWrap(pbLmAngle(p, to) - heading);
        if (!o.goesOn || Math.abs(off) < 1) heading += off * 0.12;
        if (pbLmDistance(p, to) <= target.radius + o.radius + o.speed) {
          dealt = b.hit(user, target, move, { ...o.hit, kbAng: heading }) || 0;
          if (dealt > 0) o.onHit?.(dealt, { ...p }, state);
          break;
        }
      }
      p.x += Math.cos(heading) * o.speed;
      p.y += Math.sin(heading) * o.speed;
      o.onFly?.(p, state);
      if (i === (o.follow ?? 4)) pbLmReleaseShot(user);
      b.dimT = 0.3;
      yield;
    }
    state.flying = null;
    state.k = 0; // it is spent: no orb at the mouth again
    if (!dealt) b.miss(target, move);
    for (let i = flown; i < (o.follow || 0); i++) yield;
    pbLmReleaseShot(user);
    for (let i = 0; i < 12; i++) yield;
  } finally {
    vis.dead = true;
    user.freezeFrame = null;
  }
  return dealt;
}

/* ---------------------------------------------------------------------------------------------------------------- Mist Ball */

/** A ball of mist: soft white puffs tumbling round each other, blushed pink, with flecks of red down in it. */
function pbMbDrawMist(ctx, p, r, t, glow) {
  if (r <= 0.5) return;
  glow(ctx, p.x, p.y, r * 2.4, [255, 200, 220], 0.45);
  ctx.save();
  for (let i = 0; i < 7; i++) {
    const a = t * 0.12 + i * 0.9,
      d = r * 0.45 * (0.6 + 0.4 * Math.sin(t * 0.2 + i * 2.1));
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,214,228,0.85)' : 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d * 0.8, r * (0.5 + 0.12 * Math.sin(t * 0.3 + i)), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#e0405e';
  for (let i = 0; i < 4; i++) {
    const a = -t * 0.18 + i * 1.6,
      d = r * 0.6;
    ctx.fillRect(Math.round(p.x + Math.cos(a) * d), Math.round(p.y + Math.sin(a) * d * 0.8), 2, 1);
  }
  ctx.restore();
}

/** The cloud of mist the target vanishes into: puffs that swell round it and thin away, red-white down drifting down. */
function pbMbEnvelop(b, target) {
  const rng = b.vrng,
    at = pbLmBody(target),
    puffs = [];
  for (let i = 0; i < 14; i++) {
    const a = rng.range(0, Math.PI * 2),
      d = rng.range(0, target.radius + 8);
    puffs.push({
      x: at.x + Math.cos(a) * d,
      y: at.y + Math.sin(a) * d * 0.7,
      r: rng.range(7, 13),
      vx: Math.cos(a) * 0.35,
      vy: Math.sin(a) * 0.25 - 0.1,
    });
  }
  b.visual({
    layer: 'top',
    owner: 'arena',
    life: 60,
    draw: (ctx, t, age) => {
      const k = age < 8 ? age / 8 : Math.max(0, 1 - (age - 8) / 52);
      ctx.save();
      for (const puff of puffs) {
        ctx.fillStyle = `rgba(255,246,250,${0.75 * k})`;
        ctx.beginPath();
        ctx.arc(puff.x + puff.vx * age, puff.y + puff.vy * age, puff.r * (0.7 + 0.5 * Math.min(1, age / 20)), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    },
  });
  for (let i = 0; i < 14; i++)
    b.fx.add({
      x: at.x + rng.range(-14, 14),
      y: at.y + rng.range(-10, 6),
      vx: rng.range(-0.5, 0.5),
      vy: rng.range(0.1, 0.4),
      life: rng.int(40, 60),
      size: rng.range(1.2, 2),
      size1: 0.6,
      stops: PB_ORB.down,
      shape: 'px',
      glow: 0.5,
    });
}

function* pbMistBall(b, user, target, move, { glow }) {
  const dealt = yield* pbLmChargedOrb(b, user, target, move, glow, {
    from: (state) => pbLmOrbAtMouth(user, state.facing, 9 * state.k, !state.flying),
    gather: 26,
    pose: ['RearUp', 'Charge'],
    radius: 9,
    speed: 7,
    stops: PB_ORB.mist,
    drawOrb: (ctx, p, r, t) => pbMbDrawMist(ctx, p, r, t, glow),
    hit: { frac: 1, kb: 2.5, hitstop: 12, shake: 0.6, punch: 0.18, fx: 'psychic' },
    gatherSfx: [
      ['og11m_star_gather', 0.6, 1.3],
      ['whirl', 0.5, 1.4],
    ],
    fireSfx: [
      ['dbj_wind_gust', 0.7, 1.5],
      ['psychic', 0.6, 1.2],
    ],
    onFly: (p) =>
      b.fx.add({
        x: p.x + b.vrng.range(-3, 3),
        y: p.y + b.vrng.range(-3, 3),
        life: 16,
        size: 3.5,
        size1: 7,
        stops: PB_ORB.mist,
        shape: 'glow',
      }),
    onHit: () => {
      b.sfx('dbj_wind_gust', 0.8, target.x, 1.1);
      b.flash([255, 235, 245], 0.18, 6);
      pbMbEnvelop(b, target);
    },
  });
  if (dealt > 0) pbLmStage(b, target, 'spa', -1, 'SP. ATK');
}

/* ------------------------------------------------------------------------------------------------------------- Psycho Boost */

/** Deoxys's crystal, the core in its chest, a little ahead the way it faces: where its psychic power gathers. */
const pbPbCrystal = (f, facing) => {
  const c = f.pt('center');
  return { x: c.x + Math.cos(facing) * f.radius * 0.6, y: c.y - f.bodyH * 0.08 };
};

/** The psychic sphere: a pink orb with a hot core, rings of power closing in on it while it gathers. */
function pbPbDrawSphere(ctx, p, r, t, state, glow) {
  pbLmDrawOrb(ctx, p, r, PB_ORB.psychic, t, glow);
  if (state.flying || r <= 0.5) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i++) {
    const u = (t * 0.035 + i / 3) % 1,
      rr = r + 26 * (1 - u);
    ctx.strokeStyle = `rgba(255,150,230,${0.7 * u})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rr, rr * 0.8, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function* pbPsychoBoost(b, user, target, move, { glow }) {
  const dealt = yield* pbLmChargedOrb(b, user, target, move, glow, {
    from: (state) => pbPbCrystal(user, state.facing),
    gather: 34,
    pose: ['Charge'],
    radius: 12,
    speed: 6,
    stops: PB_ORB.psychicStops,
    drawOrb: (ctx, p, r, t, state) => pbPbDrawSphere(ctx, p, r, t, state, glow),
    hit: { frac: 1, kb: 4, hitstop: 16, shake: 1.1, punch: 0.3, fx: 'psychic', launch: 1.5 },
    gatherSfx: [
      ['psychic', 0.9, 0.7],
      ['beam_charge', 0.6, 1.1],
    ],
    fireSfx: [
      ['og11_beam_roar', 0.8, 1.4],
      ['psychic', 0.8, 1],
    ],
    onGather: (i) => i === 20 && b.sfx('og11ma_glint', 0.7, user.x, 1.2),
    onFly: (p) => b.fx.add({ x: p.x, y: p.y, life: 14, size: 7, size1: 2, stops: PB_ORB.psychicStops, shape: 'glow' }),
    onHit: () => {
      b.sfx('explosion', 0.8, target.x, 1.2);
      const at = pbLmBody(target);
      // The blast: shock rings of psychic power racing out from the target.
      b.visual({
        layer: 'top',
        owner: 'arena',
        life: 30,
        draw: (ctx, t, age) => {
          const u = age / 30;
          glow(ctx, at.x, at.y, 50 * (1 - u * 0.5), [255, 120, 220], 0.7 * (1 - u));
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (let i = 0; i < 3; i++) {
            const k = Math.max(0, u * 1.4 - i * 0.18);
            if (k <= 0 || k >= 1) continue;
            ctx.strokeStyle = `rgba(255,170,235,${0.9 * (1 - k)})`;
            ctx.lineWidth = 3 * (1 - k) + 1;
            ctx.beginPath();
            ctx.ellipse(at.x, at.y, 10 + 60 * k, (10 + 60 * k) * 0.75, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();
        },
      });
      pbLmBurst(b, target, { stops: PB_ORB.psychicStops, count: 30, speed: [1.5, 4.5], ring: 70, flash: [255, 200, 245] });
    },
  });
  if (dealt > 0 && !user.fainted) pbLmStage(b, user, 'spa', -2, 'SP. ATK');
}

/* ------------------------------------------------------------------------------------------- Freeze Shock and Ice Burn */

/** Two-turn moves are one long charge in this real-time battle: the games' first-turn message, then the gathering. */
function pbKyCloak(b, user) {
  pbLmSay(b, user, `${user.name} IS CLOAKED IN A FREEZING LIGHT!`, '#bfeaff');
  b.sfx('lg13r3c_cold_inhale', 0.8, user.x, 0.9);
}

/** The freezing light round Kyurem while it charges: a pale aura and frost rising off it. */
function pbKyDrawCloak(ctx, f, k, t, glow) {
  if (k <= 0.01 || f.hidden) return;
  const c = pbLmBody(f);
  glow(ctx, c.x, c.y, f.bodyH * 0.95, [170, 225, 255], (0.35 + 0.1 * Math.sin(t * 0.3)) * k);
}

/** Lightning: a jagged bolt from p to q in a few segments, its zigzag changing every 2 ticks. */
function pbKyBolt(ctx, p, q, t, seed, alpha) {
  const frame = Math.floor(t / 2),
    d = pbLmDistance(p, q),
    nx = -(q.y - p.y) / (d || 1),
    ny = (q.x - p.x) / (d || 1);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [w, color] of [
    [3, `rgba(255,230,120,${0.5 * alpha})`],
    [1.2, `rgba(255,255,230,${alpha})`],
  ]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    for (let i = 1; i < 5; i++) {
      const u = i / 5,
        off = (pbLmNoise(seed * 31 + frame * 7 + i) - 0.5) * d * 0.35;
      ctx.lineTo(pbLmLerp(p.x, q.x, u) + nx * off, pbLmLerp(p.y, q.y, u) + ny * off);
    }
    ctx.lineTo(q.x, q.y);
    ctx.stroke();
  }
  ctx.restore();
}

/** Freeze Shock's ball: a faceted ball of ice, lightning crawling over it and leaping off it. */
function pbFsDrawBall(ctx, p, r, t, glow) {
  if (r <= 0.5) return;
  glow(ctx, p.x, p.y, r * 2.6, [150, 220, 255], 0.5);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(t * 0.05);
  const facets = [
    ['#5fb2e6', 0],
    ['#c4f0ff', 1],
    ['#8fd4f6', 2],
    ['#e6faff', 3],
    ['#6cbfe8', 4],
    ['#b0e6ff', 5],
  ];
  for (const [color, i] of facets) {
    const a0 = (i / 6) * Math.PI * 2,
      a1 = ((i + 1) / 6) * Math.PI * 2;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a0) * r, Math.sin(a0) * r);
    ctx.lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = '#24538e';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= 6; i++) ctx.lineTo(Math.cos((i / 6) * Math.PI * 2) * r, Math.sin((i / 6) * Math.PI * 2) * r);
  ctx.stroke();
  ctx.restore();
  for (let i = 0; i < 2; i++) {
    const a = pbLmNoise(Math.floor(t / 3) * 5 + i) * Math.PI * 2;
    pbKyBolt(ctx, p, { x: p.x + Math.cos(a) * r * 1.9, y: p.y + Math.sin(a) * r * 1.9 }, t, i + 1, 0.9);
  }
}

function* pbFreezeShock(b, user, target, move, { glow }) {
  const cloak = { k: 0 };
  pbKyCloak(b, user);
  const dealt = yield* pbLmChargedOrb(b, user, target, move, glow, {
    from: (state) => pbLmOrbAtMouth(user, state.facing, 10 * state.k, !state.flying),
    gather: 50,
    pose: ['RearUp', 'Charge'],
    radius: 10,
    speed: 7,
    stops: PB_ORB.iceStops,
    drawOrb: (ctx, p, r, t) => pbFsDrawBall(ctx, p, r, t, glow),
    under: (ctx, t, state) => {
      pbKyDrawCloak(ctx, user, cloak.k, t, glow);
      // Lightning crackling over its body while it charges.
      if (cloak.k > 0.3 && !state.flying && !user.hidden) {
        const c = pbLmBody(user),
          r = user.radius;
        for (let i = 0; i < 2; i++) {
          const a = pbLmNoise(Math.floor(t / 4) * 3 + i * 11) * Math.PI * 2;
          pbKyBolt(
            ctx,
            { x: c.x + Math.cos(a) * r * 0.3, y: c.y + Math.sin(a) * r * 0.3 },
            { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * user.bodyH * 0.5 },
            t,
            i + 4,
            cloak.k,
          );
        }
      }
    },
    hit: { frac: 1, kb: 4, hitstop: 16, shake: 1, punch: 0.28, fx: 'ice', status: { s: 'par', p: 0.3 } },
    gatherSfx: [
      ['ice_charge', 0.8, 0.8],
      ['elec_charge', 0.6, 1],
    ],
    fireSfx: [
      ['dbk_ice_form', 0.8, 1.2],
      ['gmxb_zap', 0.8, 1],
    ],
    onGather: (i) => {
      cloak.k = Math.min(1, i / 12);
      if (i % 12 === 6) b.sfx('gmxb_zap', 0.4, user.x, 1.4);
    },
    onFly: (p) => {
      const rng = b.vrng;
      b.fx.add({
        x: p.x,
        y: p.y,
        vx: rng.range(-1, 1),
        vy: rng.range(-1, 1),
        life: 14,
        size: 1.8,
        stops: PB_ORB.iceStops,
        shape: 'shard',
        rot: rng.range(0, 6),
        glow: 1,
      });
      if (rng.chance(0.4))
        b.fx.add({
          x: p.x,
          y: p.y,
          vx: rng.range(-2, 2),
          vy: rng.range(-2, 2),
          life: 8,
          size: 1.5,
          stops: PB_ORB.sparkStops,
          shape: 'streak',
          stretch: 3,
          glow: 1,
        });
    },
    onHit: () => {
      cloak.k = 0;
      b.sfx('og11_glass_break', 0.9, target.x, 0.8);
      b.sfx('dbk_elec_crash', 0.8, target.x, 1);
      b.flash([220, 245, 255], 0.25, 7);
      target.frost = Math.min(1, (target.frost || 0) + 0.7);
      pbLmCrystalRing(b, target, {
        count: 10,
        radius: target.radius + 4,
        height: 20 + target.bodyH * 0.6,
        colors: PB_ORB.crystal,
        stops: PB_ORB.iceStops,
      });
      pbLmBurst(b, target, { stops: PB_ORB.sparkStops, count: 20, speed: [2, 5], ring: 0, shape: 'streak' });
    },
  });
  return dealt;
}

function* pbIceBurn(b, user, target, move, helpers) {
  const { glow } = helpers;
  const rng = b.vrng,
    cloak = { k: 0 };
  const mouth = (state) => pbLmOrbAtMouth(user, state.facing, 2 + 7 * state.orb, !state.fired);
  pbKyCloak(b, user);
  yield* pbLmChargedBeam(b, user, target, move, helpers, {
    from: mouth,
    gather: 50,
    fire: 34,
    pose: ['RearUp', 'Charge'],
    orb: { colors: { halo: [90, 170, 255], rim: [130, 210, 255], core: [235, 250, 255] }, radius: 9 },
    stops: PB_ORB.coldFire,
    bands: [
      [2.6, [30, 90, 220], 0.35],
      [1.6, [90, 190, 255], 0.6],
      [0.6, [230, 250, 255], 0.95],
    ],
    width: 13,
    ripple: [200, 240, 255],
    hit: { frac: 1, kb: 3, hitstop: 14, shake: 0.9, punch: 0.24, fx: 'ice', status: { s: 'brn', p: 0.3 } },
    gatherSfx: [
      ['ice_charge', 0.8, 0.7],
      ['fire_charge', 0.6, 0.8],
    ],
    fireSfx: [
      ['gmxc_fire_breath', 1, 0.8],
      ['freeze', 0.7, 1],
    ],
    under: (ctx, t) => pbKyDrawCloak(ctx, user, cloak.k, t, glow),
    onGather: (i, state) => {
      cloak.k = Math.min(1, i / 12);
      // Blue flames licking up off its body.
      if (i % 2 === 0) {
        const c = pbLmBody(user),
          a = rng.range(0, Math.PI * 2);
        b.fx.add({
          x: c.x + Math.cos(a) * user.radius * 0.8,
          y: c.y + Math.sin(a) * user.bodyH * 0.3,
          vy: -rng.range(0.6, 1.4),
          life: rng.int(12, 20),
          size: rng.range(2.5, 4),
          size1: 0.5,
          stops: PB_ORB.coldFire,
          shape: 'glow',
        });
      }
    },
    onFire: (i, state) => {
      cloak.k = Math.max(0, cloak.k - 0.08);
      // Tongues of blue fire rolling down the stream.
      if (state.beam > 0.3 && state.len > 4) {
        const at = pbLmAlongBeam(mouth(state), state, rng.range(0.1, 1));
        b.fx.add({
          x: at.x,
          y: at.y,
          vx: Math.cos(state.ang) * 2,
          vy: Math.sin(state.ang) * 2 - 0.4,
          life: rng.int(10, 18),
          size: rng.range(3, 6),
          size1: 1,
          stops: PB_ORB.coldFire,
          shape: 'glow',
        });
      }
    },
    onHit: () => {
      b.sfx('dbk_ice_form', 1, target.x, 0.9);
      target.frost = Math.min(1, (target.frost || 0) + 0.6);
      pbLmCrystalRing(b, target, {
        count: 9,
        radius: target.radius + 6,
        height: 16 + target.bodyH * 0.5,
        colors: PB_ORB.crystal,
        stops: PB_ORB.iceStops,
      });
      pbLmBurst(b, target, { stops: PB_ORB.coldFire, count: 26, speed: [1, 3.5], ring: 54, flash: [200, 235, 255] });
    },
  });
}
