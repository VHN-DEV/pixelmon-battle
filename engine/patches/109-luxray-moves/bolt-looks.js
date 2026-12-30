// Engine patch 109-luxray-moves: the lightning Luxray strikes with from afar (what each shows: prelude.js). Each keeps its move's own
// rules: the reach, the damage, the paralysis, how surely it strikes.

/* ----------------------------------------------------------------------------- Thunderbolt, Thunder, Discharge, Thunder Wave */

/** What of Thunderbolt is its own (Pikachu's: patch 56): it leaps out of its mouth. */
const PB_LX_AIMS = {
  colours: PB_LX_YELLOW,
  from: pbLxMouth,
  gathers: (user, i, ticks) => (i < ticks - 14 ? pbLxCrouches(user, i) : pbZrHold(user, 'HeadDown', i < ticks - 6 ? 1 : 2)),
  fires: pbLxBraces,
  rests: (user, i) => pbZrHold(user, 'Braces', Math.min(2, Math.floor(i / 6))),
};
function* pbLxThunderbolt(b, user, target, move, helpers) {
  yield* pbPkThunderbolt(b, user, target, move, helpers, PB_LX_AIMS);
}

/** It roars at the sky: tick i of it, held as long as it calls. */
const pbLxRoars = (user, i) => pbZrHold(user, 'Howls', i < 6 ? 2 : 3 + (Math.floor(i / 6) % 2));

/** What of Thunder is its own (Pikachu's: patch 56): it roars, and the bolt climbs out of its mouth. */
const PB_LX_CALL = {
  colours: PB_LX_YELLOW,
  from: pbLxMouth,
  gathers: (user, i) => (i < 24 ? pbLxCrouches(user, i) : pbLxRoars(user, i - 24)),
  strikes: (user, i) => pbLxRoars(user, i + 6),
  rests: (user) => pbZrHold(user, 'Howls', 5),
};
function* pbLxThunder(b, user, target, move, helpers) {
  yield* pbPkThunder(b, user, target, move, helpers, PB_LX_CALL);
}

/** What of Discharge is its own (Pikachu's: patch 56): it stamps, and the sheet's burst of lightning stands round it. */
const PB_LX_RELEASE = {
  gathers: (user, i) => pbZrHold(user, 'RearStamp', i < 8 ? 0 : i < 34 ? 1 : 2),
  fires: (user, i) => pbZrHold(user, 'RearStamp', i < 2 ? 3 : i < 20 ? 4 + (Math.floor(i / 4) % 2) : 6),
  burst: (b, user, i) => {
    if (i) return;
    const LIFE = 24, at = pbTfMiddle(user), size = pbLxSize(user) * 1.25; // prettier-ignore
    pbLxVisual(b, {
      layer: 'depth',
      y: () => user.y - 1.5,
      life: LIFE,
      draw: (ctx, t, age, { burst: { gold } }) =>
        pbFxPieceAt(ctx, pbFxFrame(gold, t, 3), at, size * pbLmEaseOut(Math.min(1, (age + 2) / 6)), { alpha: (LIFE - age) / 8 }),
    });
  },
};
function* pbLxDischarge(b, user, target, move, helpers) {
  yield* pbPkDischarge(b, user, target, move, helpers, PB_LX_RELEASE);
}

/** What of Thunder Wave is its own (Zeraora's: patch 95): three yellow rings, one behind another, out of its mouth. */
const PB_LX_WAVE = {
  colours: PB_LX_YELLOW,
  drawnWith: pbLxVisual,
  ring: ({ ring: { wave } }) => wave,
  size: (user) => user.scale * 1.2,
  wide: 38,
  rings: 3,
  from: pbLxMouth,
  gathers: pbLxCrouches,
  sends: (user) => pbZrHold(user, 'Skids', 0),
};
function* pbLxThunderWave(b, user, target, move, helpers) {
  yield* pbZeThunderWave(b, user, target, move, helpers, PB_LX_WAVE);
}

/* ---------------------------------------------------------------------------------------------------------- Electro Ball */

function* pbLxElectroBall(b, user, target, move, { glow }) {
  const k = user.scale, radius = 12 * k; // prettier-ignore
  yield* pbLmChargedOrb(b, user, target, move, glow, {
    // before its mouth
    from: ({ facing, k: grown }) => {
      const mouth = pbLxMouth(user), off = radius * grown + 1.5 * k; // prettier-ignore
      return { x: mouth.x + Math.cos(facing) * off, y: mouth.y + Math.sin(facing) * off };
    },
    gather: 34,
    radius,
    speed: 4.6,
    stops: PB_LX_YELLOW.stops,
    follow: 14,
    hit: { frac: 1, kb: 3.4, hitstop: 12, shake: 1, punch: 0.2, fx: 'elec', burst: false, launch: 2.2 },
    gatherSfx: [['elec_charge', 0.7, 0.9]],
    fireSfx: [['og11_jet', 0.45, 1.2], ['thunder', 0.4, 1.1]], // prettier-ignore
    onGather: (i) => {
      pbLxBraces(user, i);
      if (i % 10 === 9) b.sfx('zap', 0.35, user.x, 0.8 + i / 100);
    },
    hold: (f) => pbZrHold(f, 'JawBite', 2),
    onFly: (p, state) => {
      state.flown = (state.flown || 0) + 1;
      if (state.flown < 14) pbZrHold(user, 'JawBite', 2 + Math.min(3, Math.floor(state.flown / 4)));
      pbLmSparks(b, p, PB_LX_YELLOW.stops, 1, [0.4, 1.4]);
    },
    drawOrb: (ctx, p, r, t) => {
      if (r < 1 || !PB_LX_FX.ready) return;
      glow(ctx, p.x, p.y, r * 2.6, PB_LX_YELLOW.light, 0.7);
      pbFxPieceAt(ctx, pbFxFrame(PB_LX_FX.ball.orb, t, 3), p, r / 15);
      pbPkDrawThreads(ctx, p, r * 0.9, r * 1.8, 4, t, k * 0.7, PB_LX_YELLOW);
    },
    onHit: () => {
      pbPkStrikes(b, target, 1.4, PB_LX_YELLOW);
      b.flash(PB_LX_YELLOW.flash, 0.12, 4);
      b.decals.scorch(target.x, target.y, 8);
      b.sfx('thunder', 0.8, target.x, 0.9);
    },
  });
  pbTfRest(user);
}

/* ------------------------------------------------------------------------------------------------------------ Shock Wave */

function* pbLxShockWave(b, user, target, move, { glow }) {
  const k = user.scale, size = pbLxSize(user), GATHER = 14, SPEED = 26; // prettier-ignore
  const charge = { power: 0 }, bolt = { from: null, head: null, way: 0, alpha: 0 }; // prettier-ignore
  const visual = pbLxVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, { star }) => {
      if (charge.power > 0.02 && !user.hidden) pbPkDrawCharge(ctx, user, t, charge.power, glow, PB_LX_BLUE);
      const { from, head, way, alpha } = bolt;
      if (alpha <= 0) return;
      ctx.save();
      ctx.globalAlpha *= alpha;
      if (pbLmDistance(from, head) > 6 * k) pbPkDrawBolt(ctx, from, head, t, k * 1.5, 0, PB_LX_BLUE);
      glow(ctx, head.x, head.y, 22 * k, PB_LX_BLUE.light, 0.8);
      // the star, and no more of its tail than the bolt is long
      if (alpha === 1)
        pbFxPieceAt(ctx, pbFxFrame(star.blue, t, 2), head, size * Math.min(1.3, pbLmDistance(from, head) / (90 * size)), pbFxToward(way));
      ctx.restore();
    },
  });
  try {
    b.sfx('elec_charge', 0.7, user.x, 1.3);
    let facing = pbLmAngle(user, target);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.3);
      charge.power = pbLmChargeGrowth(i, GATHER);
      pbLxCrouches(user, i);
      pbLmInflow(b, pbTfMiddle(user), PB_LX_BLUE.stops, { near: 12, far: 30 });
      yield;
    }
    pbZrHold(user, 'Skids', 0);
    Object.assign(bolt, { from: pbLxMouth(user), head: pbLxMouth(user), alpha: 1 });
    b.sfx('zap', 1, user.x, 1.1);
    b.flash(PB_LX_BLUE.flash, 0.2, 4);
    // it finds the target, wherever that goes
    while (!target.hidden && !target.fainted) {
      const to = pbLmBody(target), left = pbLmDistance(bolt.head, to), step = Math.min(left, SPEED); // prettier-ignore
      if (left > 1) bolt.way = pbLmAngle(bolt.head, to);
      bolt.head = { x: bolt.head.x + Math.cos(bolt.way) * step, y: bolt.head.y + Math.sin(bolt.way) * step };
      charge.power *= 0.85;
      yield;
      if (left > SPEED) continue;
      b.sfx('thunder', 0.4, target.x, 1.6);
      b.hit(user, target, move, { frac: 1, kb: 2, kbAng: bolt.way, hitstop: 7, shake: 0.4, fx: 'blueelec' });
      pbPkStrikes(b, target, 1, PB_LX_BLUE);
      const { x, y } = pbLmBody(target);
      pbLxBurst(b, 'thread.blue', { x, y }, { k: Math.max(size, target.bodyH / 55), ticks: 4 });
      break;
    }
    for (let i = 0; i < 12; i++) {
      bolt.alpha = Math.max(0, 0.9 - i / 7);
      charge.power *= 0.8;
      if (i === 6) pbTfRest(user);
      yield;
    }
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}

/* ------------------------------------------------------------------------------------------------------------ Electroweb */

/** How many times its size the net on the sheet covers fighter `f`. */
const pbLxNetOver = (f) => Math.max((f.bodyH * 1.25) / 55, (f.radius * 2.6) / 86);

function* pbLxElectroweb(b, user, target, move, { glow }) {
  const k = user.scale, GATHER = 26, HOLDS = 50, FADES = 18; // prettier-ignore
  const net = { power: 0, at: null, way: 0, r: 0, opened: 0, shut: 0, alpha: 1 };
  const visual = pbLxVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, { web }) => {
      if (net.shut > 0) {
        if (target.hidden) return;
        // it turns over, and stands over the target, down to the ground on all sides
        const middle = pbLmBody(target), foot = target.y - target.z + 3; // prettier-ignore
        glow(ctx, middle.x, middle.y, target.bodyH * 1.2, PB_LX_YELLOW.light, 0.45 * net.alpha);
        pbFxPieceAt(
          ctx,
          pbFxFrame(web.dome.slice(1), t, 4),
          { x: target.x, y: pbLmLerp(middle.y, foot, net.shut) },
          pbLmLerp(net.r / 43, pbLxNetOver(target), net.shut),
          {
            angle: (1 - net.shut) * pbLmWrap(net.way - Math.PI / 2),
            alpha: net.alpha,
          },
        );
        return pbPkDrawThreads(ctx, middle, target.bodyH * 0.3, target.bodyH * 0.75 * net.alpha, 4, t, k * 0.7, PB_LX_YELLOW);
      }
      if (net.power <= 0.02 || user.hidden) return;
      const at = net.at || pbLxMouth(user);
      glow(ctx, at.x, at.y, 6 * k + net.r, PB_LX_YELLOW.light, 0.6 * net.power);
      if (!net.at) return pbPkDrawThreads(ctx, at, 1.5 * k, 13 * k * net.power, 5, t, k * 0.6, PB_LX_YELLOW);
      // it opens, its rim first, its middle behind
      if (net.opened < 0.3) pbFxPieceAt(ctx, web.edge[0], at, net.r / 43, pbFxToward(net.way));
      else pbFxPieceAt(ctx, pbFxFrame(web.dome.slice(1), t, 4), at, net.r / 43, { angle: net.way - Math.PI / 2 });
    },
  });
  try {
    let facing = pbLmAngle(user, target);
    b.threat(user, target, 'proj', null);
    b.sfx('tmvb10d_ew_charge', 0.75, user.x);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.25);
      net.power = pbLmChargeGrowth(i, GATHER);
      pbLxCrouches(user, i);
      pbPkGather(b, user, i, net.power * 0.6, PB_LX_YELLOW);
      yield;
    }
    if (!pbLmCanHit(target)) return;
    b.sfx('tmvb10d_ew_fling', 0.9, user.x);
    pbZrHold(user, 'JawBite', 2);
    const from = pbLxMouth(user), full = Math.max(17 * k, pbLxNetOver(target) * 38), flies = Math.min(22, Math.max(10, Math.round(pbLmDistance(user, target) / 9))); // prettier-ignore
    for (let i = 1; i <= flies; i++) {
      const u = i / flies, to = pbLmBody(target), was = net.at || from; // prettier-ignore
      net.at = { x: pbLmLerp(from.x, to.x, u), y: pbLmLerp(from.y, to.y, u) - Math.sin(u * Math.PI) * 14 * k };
      net.way = pbLmAngle(was, net.at);
      net.opened = u;
      net.r = pbLmLerp(5 * k, full, pbLmEaseOut(u));
      if (i > 5) pbZrHold(user, 'JawBite', Math.min(5, 2 + Math.floor(i / 5)));
      if (i % 2) pbLmSparks(b, net.at, PB_LX_YELLOW.stops, 1, [0.4, 1.2]);
      yield;
    }
    const dealt = pbLmCanHit(target) && b.hit(user, target, move, { frac: 1, kb: 0.7, kbAng: facing, hitstop: 16, shake: 0.5, fx: 'elec' });
    if (!dealt) {
      net.power = 0;
      if (pbLmCanHit(target)) b.miss(target, move);
      pbTfRest(user);
      for (let i = 0; i < 8; i++) yield;
      return;
    }
    b.sfx('tmvb10d_ew_hit', 1, target.x);
    b.sfx('tmvb10d_ew_wrap', 0.8, target.x);
    b.flash(PB_LX_YELLOW.flash, 0.15, 4);
    if (pbLmCanHit(target)) pbLmStage(b, target, 'spe', -1, 'SPEED');
    for (let i = 0; i < HOLDS && pbLmCanHit(target); i++) {
      net.shut = Math.min(1, (i + 1) / 6);
      if (i === 10) pbTfRest(user);
      if (i % 8 === 4) {
        b.sfx('tmvb10d_ew_crackle', 0.6, target.x, 0.95 + 0.05 * (i % 3));
        b.shakeAdd(0.14);
        pbLmSparks(b, pbLmBody(target), PB_LX_YELLOW.stops, 4, [1, 2.4]);
      }
      yield;
    }
    b.decals.scorch(target.x, target.y + 1, 8);
    for (let i = 0; i < FADES; i++) {
      net.alpha = 1 - (i + 1) / FADES;
      yield;
    }
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}

/* -------------------------------------------------------------------------------------------------------- Rising Voltage */

/** A pillar of lightning shoots up out of the ground at `at`, `k` large, and is gone. */
function pbLxPillar(b, at, k, ticks = 4) {
  if (!PB_LX_FX.ready) return;
  const { gold } = PB_LX_FX.geyser, life = gold.length * ticks; // prettier-ignore
  pbLxVisual(b, {
    layer: 'depth',
    owner: 'arena',
    y: () => at.y,
    life,
    draw: (ctx, t, age) => pbFxPieceAt(ctx, pbFxOnce(gold, age / life), at, k),
  });
}

function* pbLxRisingVoltage(b, user, target, move, { glow }) {
  // (rkRising: the engine's word that the target stands on Electric Terrain, where the move is twice as strong)
  const k = user.scale, size = pbLxSize(user), GATHER = 18, large = move.rkRising ? 1.8 : 1; // prettier-ignore
  const charge = { power: 0 }, column = { at: null, high: 0, alpha: 0 }; // prettier-ignore
  const visual = pbLxVisual(b, {
    layer: 'top',
    draw: (ctx, t) => {
      if (charge.power > 0.02 && !user.hidden) pbPkDrawCharge(ctx, user, t, charge.power, glow, PB_LX_YELLOW);
      const { at, high, alpha } = column;
      if (alpha <= 0) return;
      ctx.save();
      ctx.globalAlpha *= alpha;
      glow(ctx, at.x, at.y - high * 0.35, high * 0.6, PB_LX_YELLOW.light, 0.55);
      pbPkDrawBolt(ctx, at, { x: at.x, y: at.y - high }, t, k * 1.2 * large ** 0.5, 1, PB_LX_YELLOW);
      ctx.restore();
    },
  });
  try {
    b.sfx('at32mc_tb_crackle', 0.6, user.x, 0.9);
    b.sfx('dbk_elec_surge', 0.35, user.x, 0.8);
    let facing = pbLmAngle(user, target);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.25);
      charge.power = pbLmChargeGrowth(i, GATHER);
      pbZrHold(user, 'RearStamp', Math.min(2, Math.floor(i / 6)));
      yield;
    }
    if (!pbLmCanHit(target)) return pbTfRest(user);
    b.sfx('dbt_elec_slam', 0.7, user.x, 0.9);
    b.sfx('zap', 0.6, user.x, 1.2);
    b.shakeAdd(0.3);
    b.threat(user, target, 'proj');
    // pillar after pillar, 7 px a tick nearer to where the target stands
    const at = { x: user.x, y: user.y };
    let hits = false;
    for (let i = 0; i < 50 && !hits; i++) {
      const way = pbLmCanHit(target) ? pbLmAngle(at, target) : facing;
      at.x += Math.cos(way) * 7;
      at.y += Math.sin(way) * 7 * 0.8;
      charge.power *= 0.9;
      pbZrHold(user, 'RearStamp', Math.min(5, 3 + Math.floor(i / 3)));
      if (i % 4 === 3) {
        pbLxPillar(b, { ...at }, size * (0.9 + 0.3 * pbLmNoise(i)) * large ** 0.5);
        b.decals.crack(at.x, at.y, 6 * large, way);
        b.sfx('zap', 0.35, at.x, 0.9 + i / 80);
      }
      hits = pbLmCanHit(target) && pbLmDistance(at, target) < (target.radius || 6) + 4;
      if (!hits) yield;
    }
    if (hits) Object.assign(at, { x: target.x, y: target.y });
    // the ground lights up, and the largest breaks out of it
    for (let i = 0; i < 6; i++) {
      pbLmSparks(b, at, PB_LX_YELLOW.stops, 2, [1, 2.4]);
      b.shakeAdd(0.06 * large);
      yield;
    }
    const high = 80 + 40 * large, full = Math.max(size * 2, target.bodyH / 36) * large ** 0.5; // prettier-ignore
    pbLxPillar(b, { x: at.x, y: at.y + 2 }, full, 5);
    Object.assign(column, { at: { ...at }, high, alpha: 1 });
    b.sfx('d18e_bolt_column', 0.8, at.x);
    b.sfx('dbj_thunder_crack', 0.7, at.x, 1.1);
    b.decals.scorch(at.x, at.y, 8 * large);
    if (move.rkRising) pbLmSay(b, hits ? target : user, 'RISING VOLTAGE!', '#fff27a');
    if (hits && pbLmCanHit(target)) {
      target.vz = Math.max(target.vz || 0, 2.2 + 0.8 * large);
      b.hit(user, target, move, {
        frac: 1,
        kb: 0.4,
        kbAng: -Math.PI / 2,
        hitstop: 8 + 3 * large,
        shake: 0.35 * large,
        punch: 0.14,
        fx: 'elec',
        burst: false,
        impact: true,
      });
      pbPkStrikes(b, target, 1.2, PB_LX_YELLOW);
    } else b.miss(target, move);
    for (let i = 0; i < 32; i++) {
      column.alpha = Math.max(0, Math.min(1, (24 - i) / 12));
      // smaller ones shoot up round it
      if (i % 4 === 2 && i < 15) pbLxPillar(b, { x: at.x + (i % 8 === 2 ? -1 : 1) * (12 + i) * k, y: at.y + (i < 7 ? 4 : -4) }, full * 0.6);
      if (i === 2) pbZrHold(user, 'RearStamp', 6);
      if (i === 8) pbTfRest(user);
      if (i < 10 && i % 3 === 0) b.shakeAdd(0.1 * large);
      yield;
    }
    for (let i = 0; i < 4; i++) yield;
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}
