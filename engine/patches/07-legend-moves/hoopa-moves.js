// Patch 07-legend-moves: Hoopa's signature moves, both through its golden rings (hoopa-rings.js), as in the film "Hoopa and the Clash of
// Ages": what goes into a ring before it comes out of its twin by the target.
//
//   Hyperspace Fury  its rings fly off and open round the target, and others before its arms. The arms punch into those, one after another,
//                    and out of the others from every side; then all six at once meet in the target, and hyperspace bursts there. It lowers
//                    Hoopa's Defense.
//   Hyperspace Hole  one arm, larger, its fist full of psychic power, comes out of a ring behind the target.
//
// Hoopa Unbound strikes with its own arms; round Hoopa Confined, or another that has the move, large ones take shape first. Neither move
// misses (sureHit), and both break through Protect, as in the games. (Hoopa's summoning of legendaries through its rings is a battle
// mechanic of the game's own, on its own button: src/offline/js/hyperspace-hole.js.)

const PB_HOOPA_STOPS = {
  light: [[0, [255, 255, 255], 1], [0.35, [255, 150, 232], 1], [0.75, [224, 40, 170], 0.9], [1, [90, 10, 120], 0]], // prettier-ignore
  gold: [[0, [255, 255, 230], 1], [0.5, [255, 214, 70], 1], [1, [200, 110, 10], 0]], // prettier-ignore
  bolt: [[0, [255, 255, 255], 1], [0.4, [140, 206, 255], 1], [1, [60, 80, 220], 0]], // prettier-ignore
};
/** The burst of hyperspace, its middle last. */
const PB_HOOPA_BURST = { smoke: [[64, 12, 96], 0.55], violet: [[138, 22, 146], 0.8], magenta: [[222, 40, 168], 0.9], pink: [[255, 126, 214], 0.95], core: [[255, 244, 252], 1] }; // prettier-ignore
/** Ticks of a blow: the arm draws back, shoots through its rings into the target, stays in it, and goes back. */
const PB_ARM_BLOW = { back: 4, in: 5, stays: 2, home: 7 };

/** How far out an arm is, `since` ticks into a blow that reaches `reach`. */
function pbArmOut(since, reach, { back, in: shoots, stays, home } = PB_ARM_BLOW) {
  const drawn = PB_ARM_RESTS - 6;
  if (since < 0) return PB_ARM_RESTS;
  if (since < back) return pbLmLerp(PB_ARM_RESTS, drawn, pbLmEaseOut((since + 1) / back));
  if (since < back + shoots) return pbLmLerp(drawn, reach, ((since + 1 - back) / shoots) ** 1.6);
  if (since < back + shoots + stays) return reach;
  return pbLmLerp(reach, PB_ARM_RESTS, Math.min(1, (since + 1 - back - shoots - stays) / home) ** 0.8);
}

/** Breaks the target's Protect as a Hyperspace move does: the hit goes through and the shield ends at once (the engine's protectEnd12). */
function pbHfBreakProtect(b, target) {
  if (!target.protecting) return;
  target.protecting = false;
  target.protectEnd12 = true;
  pbLmSay(b, target, 'PROTECTION BROKEN!', '#ffd86a');
}

/** One of the arms lands: a star of light where its fist is, as large as the fist. */
function pbArmLands(b, at, cell, isLast) {
  const seed = b.vrng.range(0, 50);
  b.visual({
    layer: 'top',
    life: 9,
    draw(ctx, t, age) {
      const px = pbWaterPixels();
      pbAddStar(px, 0, 0, isLast ? 26 : 15, 9, (age + 2) / 11, seed);
      ctx.save();
      ctx.translate(Math.round(at.x), Math.round(at.y));
      ctx.scale(cell, cell);
      px.draw(ctx, { over: [[255, 90, 206], 0.5], under: [[126, 90, 255], 0.5], edge: [[255, 170, 236], 1], core: [[255, 255, 255], 1] }, 1 - age / 11); // prettier-ignore
      ctx.restore();
    },
  });
  pbLmSparks(b, at, PB_HOOPA_STOPS.light, isLast ? 26 : 9, [2, isLast ? 7 : 5]);
  pbLmSparks(b, at, PB_HOOPA_STOPS.bolt, isLast ? 14 : 4, [2, 6]);
}

/** Hyperspace bursts open in the target: a ball of its light that tears apart into clouds, over a floor that cracks. */
function pbHyperspaceBursts(b, target, glow) {
  const at = pbLmBody(target),
    R = Math.max(40, target.bodyH * 0.75, target.radius * 1.5),
    cell = Math.max(1.5, R / 34),
    LIFE = 30;
  if (target.z < 12) for (let n = 0; n < 3; n++) b.decals.crack(target.x, target.y, R * 0.9, (n * Math.PI * 2) / 3 + b.vrng.range(-0.4, 0.4)); // prettier-ignore
  b.visual({
    layer: 'top',
    life: LIFE,
    draw(ctx, t, age) {
      const k = (age + 1) / LIFE,
        size = (R * pbLmEaseOut(Math.min(1, k * 2.2))) / cell,
        px = pbWaterPixels(),
        reach = Math.ceil(size * 1.15);
      glow(ctx, at.x, at.y, R * 2.4, [255, 90, 200], 0.7 * (1 - k));
      for (let y = -reach; y <= reach; y++)
        for (let x = -reach; x <= reach; x++) {
          const far = Math.hypot(x, y * 1.12) / size,
            a = Math.atan2(y, x),
            cloud = Math.sin(a * 5 + far * 4 - age * 0.16) * 0.1 + Math.sin(a * 9 - far * 7 + age * 0.1) * 0.08 + (pbLmNoise(x * 3.1 + y * 17.7) - 0.5) * 0.1, // prettier-ignore
            // (it opens from its middle as it goes out)
            heat = 1.12 - far + cloud - Math.max(0, k - 0.25) * (2.1 - 1.5 * far);
          if (far > 1 + cloud * 1.6 || heat < 0.03) continue;
          px.add(heat > 0.72 ? 'core' : heat > 0.5 ? 'pink' : heat > 0.3 ? 'magenta' : heat > 0.15 ? 'violet' : 'smoke', x, y);
        }
      ctx.save();
      ctx.translate(Math.round(at.x), Math.round(at.y));
      ctx.scale(cell, cell);
      px.draw(ctx, PB_HOOPA_BURST, Math.min(1, 2.4 * (1 - k)));
      ctx.restore();
    },
  });
  pbLmBurst(b, target, { stops: PB_HOOPA_STOPS.light, count: 26, speed: [2, 7], ring: R * 1.7, flash: [255, 196, 240] });
  pbLmBurst(b, target, { stops: PB_HOOPA_STOPS.gold, count: 10, speed: [2, 5], ring: R * 1.1, shape: 'star' });
}

/** Golden dust and pink light run together into the arms that take shape round one that has none. */
function pbArmsTakeShape(b, rig) {
  for (const arm of rig.arms) {
    const at = rig.nearOf(arm);
    pbLmInflow(b, at, b.vrng.chance(0.5) ? PB_HOOPA_STOPS.gold : PB_HOOPA_STOPS.light, {
      near: 10 * rig.cell,
      far: 24 * rig.cell,
      life: 10,
    });
  }
}

function* pbHyperspaceFury(b, user, target, move, { glow }) {
  const rig = pbArmsThroughRings(b, user, target, { many: 6 }, glow),
    { arms } = rig,
    GATHER = rig.isUnbound ? 16 : 28, // (the arms take shape first)
    FLY = 12,
    OPEN = 9,
    APART = 7, // ticks from one blow to the next
    JABS = 4,
    { back, in: shoots, stays, home } = PB_ARM_BLOW;
  let dealt = 0;
  const strike = (arm, share, isLast) => {
    if (!pbLmCanHit(target)) return;
    pbHfBreakProtect(b, target);
    dealt +=
      b.hit(user, target, move, {
        frac: share,
        kb: isLast ? 5 : 0.5,
        kbAng: isLast ? pbLmAngle(user, target) : rig.farOf(arm).push,
        hitstop: isLast ? 14 : 3,
        shake: isLast ? 1.3 : 0.35,
        punch: isLast ? 0.3 : 0.06,
        fx: 'spark',
      }) || 0;
    b.sfx(isLast ? 'hit_heavy' : 'hh39k_punch', isLast ? 1 : 0.75, target.x, isLast ? 0.8 : 1 + arm.n * 0.05);
    pbArmLands(b, isLast ? pbLmBody(target) : rig.fistOf(arm), rig.cell, isLast);
  };
  try {
    // 1. Its arms come to their places; then its rings fly off to the target.
    b.sfx('dbmb_ring_surge', 0.9, user.x);
    for (let i = 0; i < GATHER + FLY; i++) {
      rig.follow();
      if (!rig.isUnbound && i < GATHER) pbArmsTakeShape(b, rig);
      for (const arm of arms) {
        if (!rig.isUnbound) arm.form = Math.max(0, Math.min(1, (i - arm.n * 2) / 16));
        arm.hot = 0.5 * Math.min(1, i / GATHER);
        arm.fly = Math.max(0, Math.min(1, (i - GATHER + 3 - arm.n * 0.6) / (FLY - 4)));
      }
      if (i === GATHER) b.sfx('hh39k_whoosh', 0.8, user.x, 1.2);
      b.dimT = 0.4 * Math.min(1, i / 14);
      yield;
    }
    if (!pbLmCanHit(target)) return b.miss(target, move);
    // 2. They open round it, and others before the arms.
    b.sfx('dbvb_teleport', 0.9, target.x);
    b.sfx('eg53ma_it_ring', 0.8, user.x);
    for (let i = 0; i < OPEN; i++) {
      rig.follow();
      for (const arm of arms) arm.ring = Math.min(1, (i + 1) / (OPEN - 2));
      yield;
    }
    // 3. Blow upon blow, from one side and the other.
    const JABBED = (JABS - 1) * APART + back + shoots + stays + home;
    for (let i = 0; i < JABBED; i++) {
      rig.follow();
      b.dimT = 0.4;
      for (const arm of arms.slice(0, JABS)) {
        const since = i - arm.n * APART;
        arm.out = pbArmOut(since, rig.reach(arm));
        arm.hot = since >= 0 && since < back + shoots + stays ? 1 : 0.5;
        if (since === back) b.sfx('hh39k_whoosh', 0.6, user.x, 1.2 + arm.n * 0.08);
        if (since === back + shoots - 1) strike(arm, 0.11, false);
      }
      yield;
    }
    // 4. All of them at once, and hyperspace bursts where they meet.
    const LAST = { back: 9, in: 5, stays: 8, home: 8 };
    b.sfx('dbmb_ring_surge', 1, user.x, 1.3);
    for (let i = 0; i < LAST.back + LAST.in + LAST.stays + LAST.home; i++) {
      rig.follow();
      b.dimT = i < LAST.back + LAST.in ? 0.5 : 0.25;
      for (const arm of arms) {
        arm.out = pbArmOut(i, rig.reach(arm), LAST);
        arm.hot = i < LAST.back + LAST.in + LAST.stays ? 1 : 0.5;
        if (i < LAST.back) pbLmInflow(b, rig.nearOf(arm), PB_HOOPA_STOPS.light, { near: 6 * rig.cell, far: 18 * rig.cell, life: 8 });
      }
      if (i === LAST.back) b.sfx('hh39k_whoosh', 1, user.x, 0.9);
      if (i === LAST.back + LAST.in - 1 && pbLmCanHit(target)) {
        pbHyperspaceBursts(b, target, glow);
        strike(arms[0], 1 - 0.11 * JABS, true);
      }
      yield;
    }
    if (!dealt) b.miss(target, move);
    // 5. The rings close; the fury leaves Hoopa's guard down.
    for (let i = 0; i < 12; i++) {
      for (const arm of arms) {
        arm.ring = Math.max(0, 1 - (i + 1) / 9);
        arm.hot = 0;
        if (!rig.isUnbound) arm.form = Math.max(0, 1 - (i + 1) / 10);
      }
      yield;
    }
    if (dealt > 0) pbLmStage(b, user, 'def', -1, 'DEFENSE');
  } finally {
    rig.end();
  }
}

function* pbHyperspaceHole(b, user, target, move, { glow }) {
  const rig = pbArmsThroughRings(b, user, target, { many: 1, grows: 1.35, behind: true }, glow),
    [arm] = rig.arms,
    GATHER = rig.isUnbound ? 12 : 20,
    OPEN = 12,
    BLOW = { back: 8, in: 5, stays: 9, home: 9 };
  let dealt = 0;
  try {
    // 1. A ring opens before it, and its twin behind the target.
    b.sfx('eg53ma_it_ring', 0.9, user.x);
    for (let i = 0; i < GATHER; i++) {
      rig.follow();
      if (!rig.isUnbound) {
        pbArmsTakeShape(b, rig);
        arm.form = Math.min(1, i / 14);
      }
      arm.hot = 0.5 * Math.min(1, i / GATHER);
      b.dimT = 0.25 * Math.min(1, i / 10);
      yield;
    }
    if (!pbLmCanHit(target)) return b.miss(target, move);
    arm.fly = 1;
    b.threat(user, target, 'dash');
    b.sfx('dbvb_teleport', 0.8, target.x);
    for (let i = 0; i < OPEN; i++) {
      rig.follow();
      arm.ring = Math.min(1, (i + 1) / (OPEN - 2));
      yield;
    }
    // 2. The fist goes into the one, and out of the other into the target's back.
    for (let i = 0; i < BLOW.back + BLOW.in + BLOW.stays + BLOW.home; i++) {
      rig.follow();
      b.dimT = 0.25;
      arm.out = pbArmOut(i, rig.reach(arm), BLOW);
      arm.hot = i < BLOW.back + BLOW.in + BLOW.stays ? 1 : 0.4;
      if (i < BLOW.back) pbLmInflow(b, rig.nearOf(arm), PB_HOOPA_STOPS.light, { near: 6 * rig.cell, far: 20 * rig.cell, life: 8 });
      if (i === BLOW.back) b.sfx('hh39k_whoosh', 0.9, user.x);
      if (i === BLOW.back + BLOW.in - 1 && pbLmCanHit(target)) {
        pbHfBreakProtect(b, target);
        dealt = b.hit(user, target, move, { frac: 1, kb: 4, kbAng: rig.farOf(arm).push, hitstop: 12, shake: 0.9, punch: 0.2, fx: 'spark' }) || 0; // prettier-ignore
        if (dealt) {
          b.sfx('hh39e_psy_slam', 1, target.x);
          pbArmLands(b, rig.fistOf(arm), rig.cell, true);
          pbLmBurst(b, target, { stops: PB_HOOPA_STOPS.light, count: 14, ring: target.radius + 40, flash: [255, 200, 240] });
        }
      }
      yield;
    }
    if (!dealt) b.miss(target, move);
    // 3. Both rings close.
    for (let i = 0; i < 10; i++) {
      arm.ring = Math.max(0, 1 - (i + 1) / 9);
      arm.hot = 0;
      if (!rig.isUnbound) arm.form = Math.max(0, 1 - (i + 1) / 9);
      yield;
    }
  } finally {
    rig.end();
  }
}
