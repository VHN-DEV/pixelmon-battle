// Engine patch 59-blastoise-moves: what Blastoise fires from its cannons and its mouth (what each shows: prelude.js). Each keeps its
// move's own rules: the reach, the damage and how often it strikes, the freezing, the trap, the rest it needs after.

/** What a jet glows with where it leaves and where it bites (pbLmDrawOrb's colours), and what is drawn in as it gathers. */
const PB_BL_ORB = { halo: PB_BL_LIGHT, rim: [170, 226, 255], core: [255, 255, 255] };

/**
 * A beam that goes on striking (pbLmChargedBeam, patch 07, strikes once): `o` as there, and besides
 * @param {{count: number, every: number, hit: object}} o.again  how many more blows, how many ticks apart, b.hit's options
 * @param {(state: object, isFirst: boolean) => void} o.strikes  at each blow
 * @returns {Generator<void, number>} how often it struck
 */
function* pbBlShoots(b, user, target, move, helpers, { again, strikes, onFire, ...o }) {
  let hits = 0, since = 0;
  yield* pbLmChargedBeam(b, user, target, move, helpers, {
    ...o,
    onHit(dealt, state) {
      hits = 1;
      strikes(state, true);
    },
    onFire(i, state) {
      onFire(i, state);
      const isOnIt = !state.tail && pbLmCanHit(target) && state.len >= state.reach - 6;
      if (!hits || hits > again.count || !isOnIt || ++since % again.every) return;
      hits++;
      b.hit(user, target, move, { kbAng: state.ang, stream: true, burst: false, impact: false, ...again.hit });
      strikes(state, false);
    },
  });
  return hits;
}

/**
 * Hyper Beam as the engine has it, in a look of the user's own (as for pbBlShoots; Chandelure, Eevee): the beam bites evenly, shoves the
 * target off and its user back, so one far away or light is out of it before the end and takes less; the last of it bursts on the target
 * (`bursts`). Afterwards the user must rest, whether it struck or not.
 */
function* pbBlHyperBeam(b, user, target, move, helpers, { onFire, bursts, ...look }) {
  const FIRES = 64, pulse = { frac: 0.13, kb: 1.6, stream: true, hitstop: 4, shake: 0.4, fx: 'spark' };
  yield* pbBlShoots(b, user, target, move, helpers, {
    gather: 86,
    fire: FIRES,
    hit: pulse,
    again: { count: 5, every: 9, hit: pulse },
    ...look,
    setsOut: pbLmDistance(user, look.from({ orb: 1, facing: pbLmAngle(user, target), fired: true })),
    onFire(i, state) {
      const { ang, tail, len, reach } = state;
      onFire(i, state);
      if (tail) return;
      user.kvx -= Math.cos(ang) * 0.11;
      user.kvy -= Math.sin(ang) * 0.11;
      if (!pbLmCanHit(target) || len < reach - 6) return;
      target.kvx += Math.cos(ang) * 0.5;
      target.kvy += Math.sin(ang) * 0.5;
      if (i !== FIRES - PB_BEAM_TAIL - 1) return;
      b.hit(user, target, move, { frac: 0.3, kb: 7, kbAng: ang, stream: true, hitstop: 13, shake: 1.2, punch: 0.28, fx: 'spark', launch: 3.8 });
      bursts(state);
    },
  });
  if (user.fainted) return;
  pbLmRecharge(b, user, 90);
  user.recoverUntil = b.tick + 90;
}

/** Its jets side by side, one from each cannon, `apart` from each other at their ends: [{from, to}], `tail` (0..1) of each run off. */
function pbBlJets(user, way, end, apart, tail) {
  const across = ({ x, y }) => y * Math.cos(way) - x * Math.sin(way), muzzles = pbBlMuzzles(user).sort((p, q) => across(p) - across(q));
  return muzzles.map((from, n) => {
    const off = (n - (muzzles.length - 1) / 2) * apart, to = { x: end.x - Math.sin(way) * off, y: end.y + Math.cos(way) * off };
    return { from: { x: pbLmLerp(from.x, to.x, tail), y: pbLmLerp(from.y, to.y, tail) }, to };
  });
}

/** What Hydro Pump and Water Gun have in common: a jet of `half` its width out of each cannon, and the spray where they bite. */
const pbBlJetting = (b, user, half, winds) => ({
  from: () => pbBlAmong(pbBlMuzzles(user)),
  orb: { colors: PB_BL_ORB, radius: half * 1.5 },
  width: half * 3,
  stops: PB_BL_STOPS.water,
  pose: ['CannonFire', 'Shoot'],
  hold: () => {},
  onGather(i, { orb }) {
    pbMtHold(user, 'CannonFire', i < 3 ? 1 : 2);
    pbBlGather(b, user, i, orb);
  },
  drawOrb: (ctx, p, r, t, state) => {
    if (r > 0.5) for (const { x, y } of pbBlMuzzles(user)) pbWaterOrb(ctx, x, y, r * (state.fired ? 0.8 : 1), PB_BL_WATER, 1, t, 0.6);
  },
  drawBeam: (ctx, p, end, t, { ang, len, tail }) => {
    const at = pbBlAmong(pbBlMuzzles(user)), tip = { x: at.x + Math.cos(ang) * len, y: at.y + Math.sin(ang) * len };
    for (const { from, to } of pbBlJets(user, ang, tip, half * 2.3, tail)) pbBlDrawJet(ctx, from, to, half, t, winds);
  },
  onFire(i, { ang, end, tail, len }) {
    pbMtHold(user, 'CannonFire', tail ? 8 + Math.round(tail) : 3 + (Math.floor(i / 3) % 5));
    if (tail || len < 10) return;
    pbBlDrops(b, end, winds ? 2 : 1, { way: ang + Math.PI, speed: [1.4, 3.6], spread: 1.1 });
    if (i % 3 === 0) pbBlDrops(b, end, 1, { way: ang, speed: [1, 2.6], spread: 1.4, rise: 1.6 });
  },
});

/* ------------------------------------------------------------------------------------------------- Hydro Pump, Water Gun */

function* pbBlHydroPump(b, user, target, move, helpers) {
  const k = user.scale, half = 3.8 * k, jets = pbBlJetting(b, user, half, true);
  yield* pbBlShoots(b, user, target, move, helpers, {
    ...jets,
    gather: 22,
    fire: 54,
    fireSfx: [['m8_pump_burst', 1, 0.95], ['rb9_hydro_blast', 0.5, 1]],
    hit: { frac: 0.62, kb: 1.8, hitstop: 12, shake: 1.1, punch: 0.26, fx: 'water' },
    again: { count: 4, every: 7, hit: { frac: 0.1, kb: 1.8, hitstop: 2, shake: 0.25, fx: 'water' } },
    strikes(state, isFirst) {
      if (isFirst) return pbBlStrikes(b, target, 1.25);
      pbBlBurst(b, 'burst.foam', state.end, { from: 1, k: k * 0.6, ticks: 3, grow: 0.6 });
      b.sfx('splash', 0.4, target.x, 1.1);
    },
    onFire(i, state) {
      jets.onFire(i, state);
      // it is pushed back by them
      if (i < 24) pbLmStep(b, user, state.ang + Math.PI, 1.7 * 0.92 ** i);
      if (i % 2 === 0 && !state.tail) b.wet(user.x - Math.cos(state.ang) * 4, user.y + 1, 4 * k);
      b.shakeAdd(0.05);
      if (i === 46) b.sfx('m8_pump_end', 0.7, user.x);
    },
  });
}

function* pbBlWaterGun(b, user, target, move, helpers) {
  const k = user.scale, half = 2.4 * k;
  yield* pbBlShoots(b, user, target, move, helpers, {
    ...pbBlJetting(b, user, half, false),
    gather: 14,
    fire: 34,
    fireSfx: [['ap28ma_wg_fire', 0.95, 1], ['ap28ma_wg_jet', 0.7, 1]],
    hit: { frac: 0.56, kb: 1.4, hitstop: 8, shake: 0.5, punch: 0.12, fx: 'water' },
    again: { count: 2, every: 8, hit: { frac: 0.22, kb: 0.55, hitstop: 2, shake: 0.15, fx: 'water' } },
    strikes: (state, isFirst) => (isFirst ? pbBlStrikes(b, target, 0.75) : pbBlBurst(b, 'burst.foam', state.end, { from: 1, k: k * 0.4, ticks: 3, grow: 0.5 })),
  });
}
pbBlHydroPump.pbEngineBeam = pbBlWaterGun.pbEngineBeam = true;

/* ---------------------------------------------------------------------------------------------------------- Hydro Cannon */

function* pbBlHydroCannon(b, user, target, move, helpers) {
  const k = user.scale, GATHER = 56, FIRES = 54, size = k * 0.78;
  const hits = yield* pbBlShoots(b, user, target, move, helpers, {
    from: () => pbBlAmong(pbBlMuzzles(user)),
    gather: GATHER,
    fire: FIRES,
    orb: { colors: PB_BL_ORB, radius: 10 * k },
    width: 14 * k,
    stops: PB_BL_STOPS.water,
    pose: ['BraceFire', 'Shoot'],
    hold: () => {},
    gatherSfx: [['m8_pump_charge', 0.8, 0.8], ['lg13r3a_brace_growl', 0.5, 0.9]],
    fireSfx: [['rb9_hydro_blast', 1, 0.8], ['explosion', 0.4, 1.2]],
    hit: { frac: 0.6, kb: 3.4, hitstop: 13, shake: 1.2, punch: 0.28, fx: 'water' },
    again: { count: 4, every: 7, hit: { frac: 0.1, kb: 2, hitstop: 2, shake: 0.35, fx: 'water' } },
    onGather(i, { orb }) {
      // it crouches lower and lower over its legs
      pbMtHold(user, 'BraceFire', Math.min(2, Math.floor((i * 3) / GATHER)));
      pbBlGather(b, user, i, orb);
      if (i % 14 === 6) b.decals.crack(user.x, user.y + 2, 9 * k, i);
      b.shakeAdd(0.015 * orb);
    },
    drawOrb: (ctx, p, r, t, { orb, fired }) => {
      if (r < 0.5 || fired || !PB_BL_FX.ready) return;
      // water packed into an orb in each cannon, turning
      for (const at of pbBlMuzzles(user)) {
        helpers.glow(ctx, at.x, at.y, r * 1.8, PB_BL_LIGHT, 0.6 * orb);
        pbWaterRing(ctx, at.x, at.y, t * 0.12, r * 1.1, 0.8 * orb, t, 3);
        pbFxPieceAt(ctx, PB_BL_FX.orb.water[2], at, (r * 2) / 20, { angle: t * 0.2 });
      }
    },
    drawBeam: (ctx, p, end, t, { ang, len, tail }) => {
      if (!PB_BL_FX.ready) return;
      const { muzzle, turns, head } = PB_BL_FX.beam, at = pbBlAmong(pbBlMuzzles(user)), tip = { x: at.x + Math.cos(ang) * len, y: at.y + Math.sin(ang) * len };
      // a jet from each cannon, and the sheet's great spiral that they wind themselves into
      const run = (u) => ({ x: pbLmLerp(at.x, tip.x, u), y: pbLmLerp(at.y, tip.y, u) });
      if (!tail) for (const from of pbBlMuzzles(user)) pbBlDrawJet(ctx, from, run(0.4), 3.4 * k, t, false);
      pbFxBeam(ctx, run(tail), tip, size, { start: tail ? null : muzzle[0], body: pbFxFrame(turns, t, 2), end: head[0], sy: 1 + 0.06 * Math.sin(t * 0.9) });
    },
    onFire(i, { ang, end, tail, len }) {
      pbMtHold(user, 'BraceFire', i % 6 < 4 ? 3 : 2);
      if (i === 0) {
        b.flash([215, 240, 255], 0.2, 5);
        b.punch(0.2);
        pbBlBurst(b, 'burst.foam', pbBlAmong(pbBlMuzzles(user)), { k: k * 0.4, ticks: 2, grow: 0.4 });
      }
      if (i < 26) pbLmStep(b, user, ang + Math.PI, 2.2 * 0.93 ** i);
      b.shakeAdd(0.09);
      if (tail || len < 10) return;
      pbBlDrops(b, end, 3, { way: ang + Math.PI, speed: [1.6, 4.4], spread: 1.2, size: [1.4, 3] });
      if (i % 3 === 0) b.wet(user.x, user.y + 1, 5 * k);
    },
    strikes(state, isFirst) {
      if (isFirst) {
        pbBlStrikes(b, target, 1.6);
        b.sfx('rb9_water_crash', 1, target.x, 0.8);
        return;
      }
      pbBlBurst(b, 'burst.foam', state.end, { from: 1, k: k * 0.8, ticks: 3, grow: 0.6 });
      b.sfx('splash', 0.5, target.x, 0.9);
    },
  });
  if (!hits || user.fainted) return;
  user.recoverUntil = b.tick + 80;
  pbLmRecharge(b, user, 100);
  for (let i = 0; i < 70; i++) yield;
}
pbBlHydroCannon.pbEngineBeam = true;

/* ----------------------------------------------------------------------------------------------------------- Water Pulse */

function* pbBlWaterPulse(b, user, target, move, { glow }) {
  const k = user.scale, RADIUS = 9 * k;
  let flown = 0;
  yield* pbLmChargedOrb(b, user, target, move, glow, {
    from: () => pbBlAmong(pbBlMuzzles(user)),
    gather: 26,
    radius: RADIUS,
    speed: 4.6,
    stops: PB_BL_STOPS.water,
    pose: ['CannonFire', 'Shoot'],
    gatherSfx: [['rb9_water_charge', 0.8, 1]],
    fireSfx: [['rb9_water_whoomp', 1, 1]],
    follow: 14,
    onGather: (i, { k: power }) => {
      pbMtHold(user, 'CannonFire', i < 3 ? 1 : 2);
      pbBlGather(b, user, i, power);
    },
    hold: () => pbMtHold(user, 'CannonFire', 3),
    drawOrb: (ctx, p, r, t, { flying, facing }) => {
      if (!PB_BL_FX.ready || r < 1) return;
      const { turning, flying: flies } = PB_BL_FX.ball, size = (r * 2) / 22;
      if (!flying) {
        // one swells in the mouth of each cannon
        for (const at of pbBlMuzzles(user)) pbFxPieceAt(ctx, turning[0], at, size * 0.62, { angle: t * 0.25 });
        return;
      }
      // they fly round each other, rings of the pulse going out from between them
      const way = Math.atan2(p.y - (p.y0 ?? p.y), p.x - (p.x0 ?? p.x)) || facing, turn = t * 0.28;
      glow(ctx, p.x, p.y, r * 2, PB_BL_LIGHT, 0.45);
      for (const u of [0, 0.5]) {
        const age = (t / 16 + u) % 1;
        pbWaterRing(ctx, p.x - Math.cos(way) * r * 1.6 * age, p.y - Math.sin(way) * r * 1.6 * age, way, r * (0.8 + 0.9 * age), 1 - age, t, u * 10);
      }
      for (const side of Math.sin(turn) > 0 ? [-1, 1] : [1, -1]) {
        const off = side * Math.cos(turn) * r * 0.62;
        pbFxPieceAt(ctx, pbFxFrame(flies, t + side * 2, 4), { x: p.x - Math.sin(way) * off + Math.cos(way) * r, y: p.y + Math.cos(way) * off + Math.sin(way) * r }, size * 0.95, pbFxToward(way));
      }
    },
    onFly(p, { facing }) {
      if (!flown++) for (const at of pbBlMuzzles(user)) pbBlBurst(b, 'burst.foam', at, { k: k * 0.28, ticks: 2, grow: 0.4 });
      pbBlDrops(b, p, 1, { way: facing + Math.PI, speed: [0.5, 1.6] });
      if (flown < 14) pbMtHold(user, 'CannonFire', 3 + (Math.floor(flown / 3) % 5));
    },
    hit: { frac: 1, kb: 3, hitstop: 11, shake: 0.7, punch: 0.1, launch: 1.8, flinch: 0.2, fx: 'water' },
    onHit(dealt, at) {
      pbBlBurst(b, 'ball.burst', at, { k: k * 1.1, ticks: 4, grow: 0.8 });
      pbBlStrikes(b, target, 1.1);
      b.sfx('rb9_water_hit', 0.9, target.x);
    },
  });
}

/* -------------------------------------------------------------------------------------------------------------- Ice Beam */

/** Where Ice Beam leaves its user, the sheet's `ray` (a star, crackling lines), and its pose at tick `i` of gathering, and of firing. */
const PB_BL_FROST = {
  from: ({ user, facing, orb }) => pbLmOrbAtMouth(user, facing, 4 * user.scale * orb, false),
  k: (user) => user.scale,
  ray: () => PB_BL_FX.ready && PB_BL_FX.ray,
  gathers: (user, i) => pbMtHold(user, 'MouthFire', i < 12 ? 0 : 1),
  fires: (user, i, tail) => pbMtHold(user, 'MouthFire', tail ? 5 + Math.round(tail) : 2 + (Math.floor(i / 3) % 3)),
};

function* pbBlIceBeam(b, user, target, move, helpers, frost = PB_BL_FROST) {
  const k = frost.k(user), size = k * 0.62, ice = { grown: 0, stage: 'growing', age: 0, at: null };
  // the crystals round the target's feet, that grow with every blow, whiten and break
  const crystals = pbBlVisual(b, {
    layer: 'depth',
    y: () => target.y + 2,
    draw: (ctx, t, age, fx) => {
      if (!ice.at || ice.grown <= 0) return;
      const { growing, whole, breaking } = fx.ice, big = (target.bodyH / 34) * 0.95;
      const piece = ice.stage === 'breaking' ? pbFxOnce(breaking, ice.age / 15) : ice.grown >= 1 ? pbFxFrame(whole, t, 5) : pbFxOnce(growing, ice.grown);
      pbFxPieceAt(ctx, piece, ice.at, big, { alpha: ice.stage === 'breaking' ? 2 - ice.age / 8 : 0.92 });
    },
  });
  try {
    const hits = yield* pbBlShoots(b, user, target, move, helpers, {
      from: frost.from,
      gather: 30,
      fire: 44,
      orb: { colors: { halo: [130, 215, 255], rim: [200, 244, 255], core: [255, 255, 255] }, radius: 5 * k },
      width: 7 * k,
      stops: PB_BL_STOPS.frost,
      pose: ['MouthFire', 'Shoot'],
      hold: () => {},
      gatherSfx: [['ice_charge', 0.8, 1]],
      fireSfx: [['ice_beam', 0.9, 1]],
      hit: { frac: 0.2, kb: 0.5, hitstop: 2, shake: 0.2, fx: 'ice', stream: true },
      again: { count: 4, every: 6, hit: { frac: 0.2, kb: 0.5, hitstop: 2, shake: 0.2, fx: 'ice' } },
      onGather: (i) => frost.gathers(user, i),
      drawOrb: (ctx, p, r, t, { orb }) => {
        const ray = frost.ray();
        if (r < 0.5 || !ray) return;
        helpers.glow(ctx, p.x, p.y, r * 3, [150, 225, 255], 0.6);
        pbFxPieceAt(ctx, pbFxFrame(ray.star, t, 3), p, (r * 2.6) / 26, { angle: t * 0.05, alpha: Math.min(1, orb * 1.5) });
      },
      drawBeam: (ctx, from, end, t) => {
        const ray = frost.ray();
        if (!ray) return;
        const way = pbLmAngle(from, end), long = pbLmDistance(from, end);
        if (long < 4) return;
        const shiver = (n) => (pbLmNoise(Math.floor(t / 2) * 7 + n) - 0.5) * 3 * k;
        // a steady ray, and the sheet's crackling ones over it, elsewhere every other tick
        pbLmDrawBeam(ctx, from, end, 5 * k, [[2.4, [70, 170, 240], 0.35], [1.3, [140, 222, 255], 0.75], [0.5, [255, 255, 255], 1]], t, 1);
        for (const n of [0, 1]) {
          const off = shiver(n), line = pbFxFrame(ray.line, t + n * 5, 2);
          pbFxBeam(ctx, { x: from.x - Math.sin(way) * off, y: from.y + Math.cos(way) * off }, end, size * Math.min(1, long / 30), { body: line, sy: n ? -1 : 1 });
        }
        pbFxPieceAt(ctx, pbFxFrame(ray.star, t + 2, 2), end, size * 1.1, { angle: t * 0.4 });
      },
      onFire(i, { tail, end }) {
        frost.fires(user, i, tail);
        if (ice.grown < ice.to) ice.grown = Math.min(ice.to, ice.grown + 0.06);
        if (ice.at) ice.at = { x: target.x, y: target.y + 3 };
        if (!tail && i % 2 === 0) pbLmSparks(b, end, PB_BL_STOPS.frost, 1, [1, 2.6]);
      },
      strikes(state, isFirst) {
        if (isFirst) ice.at = { x: target.x, y: target.y + 3 };
        ice.to = Math.min(1, (ice.to || 0) + 0.25);
        target.frost = Math.min(1, (target.frost || 0) + 0.25);
        b.sfx('ice_hit', 0.5, target.x, 0.9 + 0.1 * (ice.to || 0));
      },
    });
    if (!hits) return;
    if ((b.demo || b.rng.chance(0.15)) && target.hp > 0) b.freeze(target);
    ice.stage = 'breaking';
    b.sfx('ice_shatter', 0.6, target.x);
    pbLmSparks(b, pbLmBody(target), PB_BL_STOPS.frost, 10, [1.5, 4]);
    for (; ice.age < 16; ice.age++) yield;
  } finally {
    crystals.dead = true;
  }
}
pbBlIceBeam.pbEngineBeam = true;

/* ----------------------------------------------------------------------------------------------------------- Water Spout */

function* pbBlWaterSpout(b, user, target, move) {
  const k = user.scale, GATHER = 34, SPOUTS = 36, FALLS = 30, HIGH = 230, blow = { ...move, power: move.powerFor(user) };
  const count = 5 + Math.round((6 * user.hp) / user.maxHp), spout = { power: 0, high: 0, wide: 1 }, balls = [];
  const jets = pbBlVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, fx) => {
      if (user.hidden) return;
      const muzzles = pbBlMuzzles(user);
      if (!spout.high) return spout.power > 0.02 && muzzles.forEach(({ x, y }) => pbWaterOrb(ctx, x, y, 5 * k * spout.power, PB_BL_WATER, 1, t, 0.6));
      muzzles.forEach((from, n) => {
        const lean = (n - (muzzles.length - 1) / 2) * 16 * k, top = { x: from.x + lean, y: from.y - spout.high };
        pbBlDrawJet(ctx, from, top, 5 * k * spout.wide, t, true);
        pbFxPieceAt(ctx, pbFxFrame(fx.jet.down.slice(1), t, 3), from, k * 0.6 * spout.wide, { angle: Math.PI });
      });
    },
  });
  const rain = pbBlVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, fx) => {
      for (const { x, y, fell } of balls) {
        if (fell < 0 || fell >= FALLS) continue;
        const u = fell / FALLS;
        ctx.fillStyle = `rgba(16,40,80,${0.15 + 0.3 * u})`;
        ctx.beginPath();
        ctx.ellipse(x, y, 9 * k * (0.4 + 0.6 * u), 4 * k * (0.4 + 0.6 * u), 0, 0, Math.PI * 2);
        ctx.fill();
        pbFxPieceAt(ctx, pbFxFrame(fx.ball.flying, t + x, 3), { x, y: y - HIGH * (1 - u * u) }, k * 0.8, { angle: Math.PI / 2 });
      }
    },
  });
  let hits = 0;
  try {
    b.sfx('water_charge', 1, user.x, 0.6);
    b.threat(user, target, 'proj', {});
    user.face(pbLmAngle(user, target));
    for (let i = 0; i < GATHER; i++) {
      spout.power = pbLmChargeGrowth(i, GATHER);
      pbMtHold(user, 'CannonsUp', i < 5 ? 0 : 1);
      pbBlGather(b, user, i + 1, spout.power);
      b.shakeAdd(0.01 + 0.02 * spout.power);
      yield;
    }
    b.sfx('wave', 1, user.x, 0.8);
    b.sfx('explosion', 0.5, user.x, 1.3);
    b.loopStart?.(`spout${user.side}`, 'water_loop', 0.7, user.x);
    b.punch(0.15);
    b.camWide = { x: (user.x + target.x) / 2, y: Math.min(user.y, target.y) - 80, l: 90, t: 40, b: 40 };
    for (let i = 0; i < SPOUTS; i++) {
      spout.high = Math.min(HIGH, spout.high + 18);
      pbMtHold(user, 'CannonsUp', 1 + (Math.floor(i / 3) % 2));
      for (const { x, y } of pbBlMuzzles(user)) pbBlDrops(b, { x, y: y - spout.high * b.vrng.range(0.3, 1) }, 1, { speed: [0.4, 1.8] });
      b.wet(user.x + b.vrng.range(-14, 14), user.y + 1, 5 * k);
      b.shakeAdd(0.03);
      yield;
    }
    // it comes down again round the target, the first two of them on it
    for (let n = 0; n < count; n++) {
      const a = b.rng.range(0, Math.PI * 2), off = n < 2 ? b.rng.range(0, 10) : b.rng.range(12, 52);
      balls.push({ x: target.x + target.mvx * 24 + Math.cos(a) * off, y: target.y + target.mvy * 24 + Math.sin(a) * off * 0.7, fell: -1 - n * 6 });
    }
    for (let i = 0; balls.some(({ fell }) => fell < FALLS); i++) {
      spout.high = Math.max(0, spout.high - 9);
      spout.wide = Math.max(0.3, spout.wide - 0.02);
      if (spout.high) pbMtHold(user, 'CannonsUp', 1 + (Math.floor(i / 3) % 2));
      else pbMtHold(user, 'Bellow', 4 + (Math.floor(i / 4) % 4)); // (it roars as they come down)
      spout.power = 0;
      for (const ball of balls) {
        if (++ball.fell !== FALLS) continue;
        const { x, y } = ball, crown = { x, y: y + 2 };
        pbBlBurst(b, 'geyser.crown', crown, { k: k * 0.42, ticks: 5 });
        pbBlDrops(b, { x, y: y - 4 }, 10, { speed: [1, 3], rise: 2 });
        b.wet(x, y + 1, 9 * k);
        b.sfx('splash', 0.7, x, b.vrng.range(0.8, 1.1));
        b.shakeAdd(0.25);
        b.splashCrowd?.(x, y, 0.6);
        for (const foe of pbLmFoesNear(b, user, target, ball, 6 * Math.sqrt(k) + 8)) {
          if (foe.z > 40) continue;
          hits++;
          b.hit(user, foe, blow, { frac: 1.45 / count, kb: 1.4, kbAng: pbLmAngle(ball, foe), hitstop: 3, shake: 0.35, fx: 'water' });
        }
      }
      yield;
    }
    if (!hits) b.miss(target, move);
    for (let i = 0; i < 14; i++) yield;
    pbTfRest(user);
  } finally {
    jets.dead = rain.dead = true;
    b.camWide = null;
    b.loopStop?.(`spout${user.side}`);
    user.freezeFrame = null;
  }
}

/* ------------------------------------------------------------------------------------------------------------- Whirlpool */

function* pbBlWhirlpool(b, user, target, move) {
  const k = user.scale, n = user.radius / 10, GATHER = 24, FLIES = 16, HOLDS = 30, TALL = 50;
  const jets = { on: false }, funnel = { at: null, size: 0, alpha: 1 };
  /** Over its head, where its cannons shoot. */
  const above = () => {
    const { x, y } = pbBlAmong(pbBlMuzzles(user));
    return { x, y: y - 12 * k };
  };
  const drawFunnel = (alpha) => (ctx, t, age, fx) => {
    if (funnel.size > 0.03 && funnel.at) pbFxPieceAt(ctx, pbFxFrame(fx.twister.water, t, 3), funnel.at, funnel.size, { alpha: alpha * funnel.alpha });
  };
  const visuals = [
    pbBlVisual(b, { layer: 'depth', y: () => (funnel.at?.ground ?? user.y) - 1, draw: drawFunnel(1) }),
    pbBlVisual(b, { layer: 'top', draw: drawFunnel(0.4) }), // (the target shows through)
    pbBlVisual(b, {
      layer: 'top',
      draw: (ctx, t) => jets.on && !user.hidden && pbBlMuzzles(user).forEach((from) => pbBlDrawJet(ctx, from, { x: funnel.at.x + pbLmLerp(0, from.x - funnel.at.x, 0.4), y: funnel.at.y + 2 }, 2.6 * k, t, false)),
    }),
  ];
  try {
    b.sfx('m8b_whirl_rear', 0.75, user.x);
    b.sfx('splash', 0.4, user.x, 0.8);
    for (let i = 0; i < GATHER; i++) {
      user.face(pbLmAngle(user, target));
      pbMtHold(user, 'CannonsUp', i < 4 ? 0 : 1 + (Math.floor(i / 3) % 2));
      funnel.at = above();
      funnel.size = 0.85 * k * pbLmChargeGrowth(i, GATHER);
      jets.on = i >= 4;
      if (jets.on) pbBlDrops(b, funnel.at, 1, { speed: [0.8, 2.2] });
      yield;
    }
    // it comes over to the target, turning, and down on it
    jets.on = false;
    b.threat(user, target, 'proj', {});
    b.sfx('m8b_whirl_wave', 0.9, user.x);
    pbMtHold(user, 'CannonFire', 2);
    const from = funnel.at, aim = { x: target.x, y: target.y + 2 };
    for (let i = 1; i <= FLIES; i++) {
      const u = i / FLIES;
      if (pbLmCanHit(target)) Object.assign(aim, { x: pbLmLerp(aim.x, target.x, 0.3), y: pbLmLerp(aim.y, target.y + 2, 0.3) });
      funnel.at = { x: pbLmLerp(from.x, aim.x, u), y: pbLmLerp(from.y, aim.y, u) - Math.sin(Math.PI * u) * 16, ground: pbLmLerp(user.y, aim.y, u) + 1 };
      if (i % 2) pbBlDrops(b, { x: funnel.at.x, y: funnel.at.y - TALL * 0.4 }, 1);
      yield;
    }
    funnel.at = { ...aim, ground: aim.y + 1 };
    if (!pbLmCanHit(target) || pbLmDistance(target, aim) >= 30 * n) {
      pbTfRest(user);
      b.miss(target, move);
      for (let i = 0; i < 12; i++) {
        funnel.alpha = 1 - i / 12;
        yield;
      }
      return;
    }
    b.sfx('m8b_whirl_open', 1, target.x);
    const dealt = b.hit(user, target, move, { frac: 1, kb: 0.3, kbAng: user.ang, hitstop: 8, shake: 0.5, punch: 0.12, fx: 'water', burst: false, impact: false });
    if (b.rk && dealt != null && pbLmCanHit(target)) globalThis.rkWhirlTrap?.(b, user, target, pbWhirlCollar, n);
    pbBlDrops(b, pbLmBody(target), 14, { speed: [1.4, 3.6] });
    b.loopStart?.(`whirl${user.side}`, 'm8b_whirl_loop', 0.6, target.x);
    const full = Math.max(funnel.size, (target.bodyH * 1.5) / TALL);
    for (let i = 0; i < HOLDS && pbLmCanHit(target); i++) {
      funnel.size = pbLmLerp(funnel.size, full, 0.15);
      pbMtHold(user, 'Bellow', 4 + (Math.floor(i / 4) % 4)); // (it roars as the whirl holds the target)
      funnel.at = { x: target.x, y: target.y + 3, ground: target.y + 2 };
      if (i % 2) pbBlDrops(b, { x: target.x, y: target.y - target.bodyH * b.vrng.range(0, 1.2) }, 1, { speed: [1, 2.6] });
      yield;
    }
    pbTfRest(user);
    b.loopStop?.(`whirl${user.side}`);
    b.sfx('m8b_whirl_close', 0.9, target.x);
    pbWhirlBurst(b, funnel.at.x, funnel.at.y, funnel.size * 0.8);
    b.wet(funnel.at.x, funnel.at.y, 18 * n);
    funnel.size = 0;
    for (let i = 0; i < 12; i++) yield;
  } finally {
    for (const visual of visuals) visual.dead = true;
    b.loopStop?.(`whirl${user.side}`);
    user.freezeFrame = null;
  }
}

/* ---------------------------------------------------------------------------------------------------------- Water Pledge */

/** Water breaking out of the ground at `at`, `size` times as large as the sheet draws it against Blastoise, and falling back; `visual`: what
 *  draws with the atlas of its geyser (pbFxDrawnWith), if it is not Blastoise's (Gecqua, patch 121). */
function pbBlGeyser(b, at, size, visual = pbBlVisual) {
  const RISES = 14, LIFE = 26;
  visual(b, {
    layer: 'depth',
    owner: 'arena',
    life: LIFE,
    y: () => at.y,
    draw: (ctx, t, age, { geyser }) =>
      age < RISES ? pbFxPieceAt(ctx, pbFxOnce(geyser.up, age / RISES), at, size) : pbFxPieceAt(ctx, pbFxOnce(geyser.crown, (age - RISES) / (LIFE - RISES)), at, size, { alpha: (2 * (LIFE - age)) / (LIFE - RISES) }),
  });
  pbBlDrops(b, { x: at.x, y: at.y - 4 }, Math.round(12 * size), { speed: [0.8, 2.6], rise: 2.4 });
  b.wet(at.x, at.y + 1, 12 * size);
}

/** `size`: how large its effects are; `holds(n)` puts it in the pose of its fist's way down (0 to 5); `visual`: as pbBlGeyser's. */
function* pbBlWaterPledge(b, user, target, move, helpers, { size: k = user.scale, holds = (n) => pbMtHold(user, 'SlamDown', n), visual } = {}) {
  const STEPS = 6;
  try {
    let facing = pbLmAngle(user, target);
    b.sfx('water_charge', 0.8, user.x, 0.8);
    for (let i = 0; i < 26; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.25);
      holds(i < 10 ? 0 : i < 20 ? 1 : 2 + Math.floor((i - 20) / 3));
      pbLmInflow(b, pbTfMiddle(user), PB_BL_STOPS.water, { near: 14, far: 34 });
      yield;
    }
    if (!pbLmCanHit(target)) return b.miss(target, move);
    b.threat(user, target, 'proj', {});
    b.sfx('st27pc_heavy_slam', 0.8, user.x);
    b.shakeAdd(0.5);
    const from = { x: user.x + Math.cos(facing) * user.radius, y: user.y + Math.sin(facing) * user.radius * 0.6 };
    b.decals.crack(from.x, from.y + 1, 12 * k, 3);
    pbBlGeyser(b, from, k * 0.3, visual);
    // they run over to where it stands by now, each a little larger
    let at = from;
    for (let n = 1; n <= STEPS; n++) {
      const u = n / (STEPS + 1);
      for (let i = 0; i < 5; i++) {
        holds(n < 3 ? 4 : 5);
        yield;
      }
      const to = pbLmCanHit(target) ? target : at;
      at = { x: pbLmLerp(from.x, to.x, u) + (n % 2 ? 3 : -3), y: pbLmLerp(from.y, to.y, u) + 2 };
      pbBlGeyser(b, at, k * (0.3 + 0.03 * n), visual);
      b.sfx('splash', 0.4, at.x, 0.8 + 0.05 * n);
      b.shakeAdd(0.12);
    }
    for (let i = 0; i < 6; i++) yield;
    const isUnder = pbLmCanHit(target) && pbLmDistance(target, at) < 60;
    if (!isUnder) b.miss(target, move);
    else {
      // the greatest is as high as the target; round a large one there are three, or their pixels would show
      const high = Math.max(k * 0.8, (target.bodyH * 1.7) / 63);
      for (const [side, size] of high > 1.1 ? [[-0.8, 0.95], [0.8, 0.95], [0, 1.2]] : [[0, high]]) pbBlGeyser(b, { x: target.x + side * target.radius, y: target.y + 3 }, size, visual); // prettier-ignore
      b.sfx('rb9_water_whoomp', 1, target.x, 0.8);
      const dealt = b.hit(user, target, move, { frac: 1, kb: 0.6, kbAng: facing, hitstop: 12, shake: 0.9, punch: 0.2, fx: 'water' });
      if (dealt > 0) {
        pbBlBurst(b, 'burst.foam', pbLmBody(target), { from: 1, k: k * 0.8, ticks: 4, grow: 0.5 });
        if (!target.flies && !(target.frozen > 0)) Object.assign(target, { vz: 5.2, z: Math.max(target.z, 1) });
      }
    }
    for (let i = 0; i < 22; i++) {
      if (i === 10) pbTfRest(user);
      yield;
    }
  } finally {
    user.freezeFrame = null;
  }
}
