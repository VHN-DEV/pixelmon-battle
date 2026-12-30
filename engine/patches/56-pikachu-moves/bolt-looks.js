// Engine patch 56-pikachu-moves: the lightning Pikachu strikes with from afar (what each shows: prelude.js). Each keeps its move's own
// rules: the reach, the damage, the paralysis, how surely it strikes.

/* ----------------------------------------------------------------------------------------------------------- Thunderbolt */

/** What of Thunderbolt is Pikachu's (Gardevoir's: patch 89, Zoroark's: patch 93, Zeraora's: patch 95, Iron Valiant's: patch 98): its poses, for
 *  tick i of the `ticks` of gathering, of firing and of what comes after; and, if not before its chest, where the bolt starts (`from`),
 *  its electricity, if not yellow (`colours`), and how the bolt itself is drawn, if not as Pikachu's (`bolt`). */
const PB_PK_THRUST = {
  gathers: (user, i, ticks) => pbMtHold(user, 'SparkThrust', i > ticks - 8 ? 4 : i % 12 < 6 ? 2 : 3),
  fires: (user, i) => pbMtHold(user, 'SparkThrust', i < 3 ? 5 : i < 6 ? 6 : 7 + (Math.floor(i / 4) % 2)),
  rests: (user, i) => pbMtHold(user, 'SparkThrust', 9 + Math.min(3, Math.floor(i / 5))),
};

function* pbPkThunderbolt(b, user, target, move, { glow }, look = PB_PK_THRUST) {
  const k = user.scale, GATHER = 52, FIRES = 44, HITS = { 6: 0.3, 19: 0.3, 33: 0.4 };
  const { colours = PB_PK_YELLOW } = look, charge = { power: 0 }, bolt = { on: false, end: pbLmBody(target), reach: 0 };
  let dealt = 0;
  const visual = pbPkVisual(b, {
    layer: 'top',
    draw: (ctx, t) => {
      if (user.hidden || charge.power <= 0.02) return;
      pbPkDrawCharge(ctx, user, t, charge.power, glow, colours);
      if (!bolt.on) return;
      // one thick bolt, threads of it straying from its way, and the target alight at its end
      const from = { ...(look.from || pbTfMiddle)(user) }, end = { x: pbLmLerp(from.x, bolt.end.x, bolt.reach), y: pbLmLerp(from.y, bolt.end.y, bolt.reach) };
      if (!look.from) from.x += Math.cos(user.ang) * user.bodyH * 0.3;
      pbMtDrawBolt(ctx, from, end, t, k, 1, true, colours.thread);
      (look.bolt || pbPkDrawBolt)(ctx, from, end, t, k * (1.2 + 0.3 * (Math.floor(t / 3) % 2)), 0, colours);
      if (bolt.reach < 1) return;
      glow(ctx, end.x, end.y, target.bodyH, colours.light, 0.6);
      pbPkDrawThreads(ctx, end, target.bodyH * 0.15, target.bodyH * 0.9, 5, t, k * 0.8, colours);
    },
  });
  try {
    let facing = pbLmAngle(user, target);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.2);
      charge.power = pbLmChargeGrowth(i, GATHER);
      look.gathers(user, i, GATHER);
      pbPkGather(b, user, i, charge.power, colours);
      yield;
    }
    if (!pbLmCanHit(target)) return b.miss(target, move);
    b.threat(user, target, 'beam');
    b.sfx('thunder', 0.8, user.x, 1.3);
    b.loopStart?.(`pk${user.side}`, 'elec_loop', 0.5, user.x);
    b.flash(colours.flash, 0.2, 4);
    b.punch(0.16);
    b.shakeAdd(0.5);
    bolt.on = true;
    for (let i = 0; i < FIRES; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.1);
      if (pbLmCanHit(target)) bolt.end = pbLmBody(target);
      bolt.reach = Math.min(1, (i + 1) / 4);
      look.fires(user, i);
      if (i % 4 < 2) pbMtRim(user, colours.flash);
      if (pbLmCanHit(target) && bolt.reach === 1) {
        if (i % 4 < 2) pbMtRim(target, colours.rim);
        if (i % 2 === 0) pbLmSparks(b, bolt.end, colours.stops, 2);
        if (i in HITS) {
          const isLast = i === 33;
          const got = b.hit(user, target, move, { frac: HITS[i], kb: isLast ? 2 : 0.4, kbAng: facing, hitstop: isLast ? 10 : 3, shake: isLast ? 0.8 : 0.3, fx: colours.fx, stream: !isLast, burst: false, impact: isLast, ...(isLast && { status: { s: 'par', p: 0.1 } }) }) || 0;
          dealt += got;
          b.sfx('zap', 0.8, target.x, 0.9);
          if (isLast && got) {
            pbPkStrikes(b, target, 1.2, colours);
            b.sfx('thunder', 0.6, target.x, 1.2);
            b.decals.scorch(target.x, target.y, 7);
          }
        }
      }
      b.dimT = 0.38;
      b.shakeAdd(0.04);
      yield;
    }
    if (!dealt && pbLmCanHit(target)) b.miss(target, move);
    bolt.on = false;
    b.loopStop?.(`pk${user.side}`);
    for (let i = 0; i < 20; i++) {
      charge.power = Math.max(0, 0.7 - i / 14);
      look.rests(user, i);
      yield;
    }
    pbTfRest(user);
  } finally {
    visual.dead = true;
    b.loopStop?.(`pk${user.side}`);
    user.freezeFrame = null;
  }
}

/* --------------------------------------------------------------------------------------------------------------- Thunder */

/** What of Thunder is Pikachu's (Zeraora's: patch 95): its poses, for tick i of the storm gathering, striking and after that; where its bolt
 *  leaves it for the clouds, if not at its middle (`from`), whether in a column of light (`isLit`); its electricity, if not yellow
 *  (`colours`), and that of the storm (`storm`: `stops`, `flash`, `fx` and `shows` of pbMtThunder, patch 54). */
const PB_PK_CALL = {
  isLit: true,
  gathers: (user, i) => pbMtHold(user, 'ThunderCall', i < 26 ? Math.min(10, Math.floor(i / 2.4)) : i < 35 ? 11 + Math.floor((i - 26) / 3) : 14 + (Math.floor(i / 4) % 5)),
  strikes: (user, i) => pbMtHold(user, 'ThunderCall', 14 + (Math.floor(i / 4) % 5)),
  rests: (user, i) => pbMtHold(user, 'ThunderCall', 19 + Math.min(5, Math.floor(i / 3))),
};

function* pbPkThunder(b, user, target, move, helpers, look = PB_PK_CALL) {
  const { from = pbTfMiddle, colours = PB_PK_YELLOW } = look, k = user.scale, { glow } = helpers, light = { power: 0, bolt: 0 }; // (bolt: ticks its own still climbs into the clouds)
  /** From crouching up to its call, hanging in the air with its cheeks alight. */
  const gather = (i) => {
    light.power = pbLmChargeGrowth(i, 46);
    look.gathers(user, i);
    if (i % 6 < 3) pbMtRim(user, colours.rim);
    if (i !== 34) return;
    light.bolt = 14;
    b.sfx('zap', 1, user.x, 0.9);
    b.flash(colours.flash, 0.2, 4);
  };
  const act = {
    gather,
    strike: (i) => look.strikes(user, i),
    rest: (i) => {
      light.power = Math.max(0, 1 - i / 10);
      look.rests(user, i);
    },
    at: () => from(user),
    ...look.storm,
  };
  const visual = pbPkVisual(b, {
    layer: 'top',
    draw: (ctx, t) => {
      if (user.hidden || light.power <= 0.02) return;
      const at = from(user);
      if (light.bolt > 0) {
        // its bolt climbs into the clouds, out of a column of light round it
        const top = at.y - 220;
        if (look.isLit) {
          const wide = user.bodyH * 0.45 * Math.min(1, light.bolt / 6), bottom = at.y + user.bodyH * 0.6;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const column = ctx.createLinearGradient(0, top, 0, bottom);
          column.addColorStop(0, 'rgba(255,240,150,0)');
          column.addColorStop(1, 'rgba(255,240,150,0.55)');
          ctx.fillStyle = column;
          ctx.fillRect(at.x - wide, top, 2 * wide, bottom - top);
          ctx.restore();
        }
        pbPkDrawBolt(ctx, at, { x: at.x, y: top }, t, k * 1.3, 0, colours);
        light.bolt--;
      }
      pbPkDrawCharge(ctx, user, t, light.power, glow, colours);
    },
  });
  try {
    yield* pbMtThunder(b, user, target, move, helpers, act);
    pbTfRest(user);
  } finally {
    visual.dead = true;
  }
}

/* ------------------------------------------------------------------------------------------------------------- Discharge */

/** What of Discharge is Pikachu's (Luxray's: patch 109): its poses, for tick i of gathering, of the lightning breaking out of it, and after
 *  that; and what of its sheet breaks out of it with the bolts, a tick at a time (`burst`). */
const PB_PK_RELEASE = {
  gathers: (user) => pbMtHold(user, 'SparkBurst', 0),
  fires: (user, i) => pbMtHold(user, 'SparkBurst', 1 + Math.min(7, Math.floor(i / 3.5))),
  // the ring, again and again
  burst: (b, user, i) => i % 9 === 0 && i < 20 && pbPkBurst(b, 'ring.electric', pbTfMiddle(user), { from: 1, k: user.scale * (1.1 + i * 0.03), ticks: 4, grow: 0.6 }),
};

function* pbPkDischarge(b, user, target, move, { glow }, look = PB_PK_RELEASE) {
  const k = user.scale, GATHER = 40, LASTS = 28, FAR = move.range[1] + 25;
  const charge = { power: 0, reach: 0, fade: 1 };
  let dealt = 0;
  const visual = pbPkVisual(b, {
    layer: 'top',
    draw: (ctx, t) => {
      if (user.hidden || charge.power <= 0.02) return;
      pbPkDrawCharge(ctx, user, t, charge.power, glow);
      if (charge.reach <= 0 || charge.fade <= 0) return;
      // bolts on all sides over the ground, as far as it reaches by now
      const at = pbTfMiddle(user), draw = Math.floor(t / 4) * 17, BOLTS = 9;
      ctx.save();
      ctx.globalAlpha *= charge.fade;
      for (let n = 0; n < BOLTS; n++) {
        const a = ((n + 0.7 * pbLmNoise(draw + n)) / BOLTS) * Math.PI * 2, r = charge.reach * (0.65 + 0.35 * pbLmNoise(draw + n + 40));
        const end = { x: at.x + Math.cos(a) * r, y: at.y + Math.sin(a) * r * 0.6 };
        if (n % 3) pbMtDrawBolt(ctx, at, end, t, k * 0.8, n, true, PB_PK_THREAD);
        else pbPkDrawBolt(ctx, at, end, t, k * 0.9, n);
      }
      ctx.restore();
    },
  });
  try {
    let facing = pbLmAngle(user, target);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.2);
      charge.power = pbLmChargeGrowth(i, GATHER);
      look.gathers(user, i);
      if (i === 26) b.threat(user, target, 'quake');
      pbPkGather(b, user, i, charge.power);
      yield;
    }
    b.sfx('thunder', 0.9, user.x, 1.2);
    b.sfx('zap', 1, user.x, 0.8);
    b.flash([255, 250, 200], 0.25, 5);
    b.punch(0.18);
    b.shakeAdd(0.6);
    b.decals.scorch(user.x, user.y + 1, 9);
    for (let i = 0; i < LASTS; i++) {
      look.burst(b, user, i);
      look.fires(user, i);
      charge.reach = FAR * pbLmEaseOut(Math.min(1, i / 9));
      charge.fade = Math.min(1, (LASTS - i) / 10);
      if (i % 4 < 2) pbMtRim(user, [255, 250, 200]);
      if (!dealt && i > 1 && pbLmCanHit(target) && pbLmDistance(user, target) <= charge.reach) {
        dealt = b.hit(user, target, move, { frac: 1, kb: 2.2, kbAng: pbLmAngle(user, target), hitstop: 10, shake: 0.75, punch: 0.16, fx: 'elec', status: { s: 'par', p: 0.3 } }) || 0.01; // (struck once, whatever it dealt)
        if (dealt >= 1) pbPkStrikes(b, target);
      }
      b.dimT = 0.32;
      b.shakeAdd(i < 8 ? 0.05 : 0.01);
      yield;
    }
    if (!dealt) b.miss(target, move);
    pbTfRest(user);
    for (let i = 0; i < 20; i++) {
      charge.power = Math.max(0, 0.6 - i / 16);
      yield;
    }
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}

/* ---------------------------------------------------------------------------------------------------------- Electro Ball */

/** A ball of lightning of radius `r`: gold, lit from above, threads of lightning crawling out of it. */
function pbPkDrawBall(ctx, p, r, t, k, glow) {
  if (r < 1) return;
  glow(ctx, p.x, p.y, r * 2.8, PB_PK_LIGHT, 0.6);
  const shadeAt = (dx, dy) => {
    if (dx * dx + dy * dy > r * r) return -1;
    const lit = Math.sqrt((dx + r * 0.25) ** 2 + (dy + r * 0.3) ** 2) / r;
    return lit < 0.35 ? 4 : lit < 0.7 ? 3 : lit < 1.02 ? 2 : 1;
  };
  pbDrawShape(ctx, p.x, p.y, pbBoxOf(r + 1), shadeAt, PB_STRIKE.gold);
  pbPkDrawThreads(ctx, p, r * 0.7, r * 1.9, 5, t, k * 0.75);
}

function* pbPkElectroBall(b, user, target, move, { glow }) {
  const k = user.scale, radius = 12 * k, GATHER = 34, LEAPS = 20; // (its last ticks on the ground)
  /** At the end of its tail, held up; where no pose of the sheet shows it, over its back. */
  const from = (state) => {
    if (!pbPkHasPoses(user)) return { x: user.x - Math.cos(state.facing) * user.radius, y: user.y - user.z - user.bodyH - radius * state.k };
    const tail = user.pt('tail'), way = pbLmAngle(pbTfMiddle(user), tail);
    return { x: tail.x + Math.cos(way) * radius * state.k * 0.6, y: tail.y + Math.sin(way) * radius * state.k * 0.6 };
  };
  try {
    yield* pbLmChargedOrb(b, user, target, move, glow, {
      from,
      gather: GATHER,
      radius,
      speed: 4.6,
      stops: PB_PK_STOPS,
      follow: 16,
      hit: { frac: 1, kb: 3.4, hitstop: 12, shake: 1, punch: 0.2, fx: 'elec', burst: false, launch: 2.2 },
      gatherSfx: [['elec_charge', 0.7, 0.9]],
      fireSfx: [['og11_jet', 0.45, 1.2], ['thunder', 0.4, 1.1]],
      onGather: (i) => {
        // it leaps with the ball on its tail, turning over to fling it
        const up = Math.max(0, i - LEAPS) / (GATHER - LEAPS);
        pbMtHold(user, 'TailFlip', up < 0.05 ? 0 : up < 0.5 ? 1 : up < 0.8 ? 2 : 3);
        Object.assign(user, { scripted: up > 0, vz: 0, z: 16 * Math.sin((Math.PI / 2) * up) });
        if (i % 10 === 9) b.sfx('zap', 0.35, user.x, 0.8 + i / 100);
      },
      hold: (f) => {
        pbMtHold(f, 'TailFlip', 4);
        f.scripted = false; // (it comes down)
      },
      onFly: (p, state) => {
        state.flown = (state.flown || 0) + 1;
        if (state.flown < 16) pbMtHold(user, 'TailFlip', 4 + Math.min(4, Math.floor(state.flown / 3)));
        pbLmSparks(b, p, PB_PK_STOPS, 1, [0.4, 1.4]);
      },
      drawOrb: (ctx, p, r, t) => pbPkDrawBall(ctx, p, r, t, k, glow),
      onHit: () => {
        pbPkStrikes(b, target, 1.3);
        b.flash([255, 250, 200], 0.12, 4);
        b.decals.scorch(target.x, target.y, 8);
        b.sfx('thunder', 0.8, target.x, 0.9);
      },
    });
    pbTfRest(user);
  } finally {
    user.scripted = false;
  }
}
