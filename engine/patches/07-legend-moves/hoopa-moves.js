// Patch 07-legend-moves: Hoopa's signature moves, both through its golden rings. Hyperspace Fury (Unbound): its rings fly off and
// open round the target as portals; out of each, one after another, one of its fists strikes from every side, the last the hardest;
// it lowers Hoopa's Defense. Hyperspace Hole: Hoopa opens a ring before it and one behind the target, reaches into the first and
// its glowing fist comes out of the second to strike (in the movie Hoopa cannot pass through its own rings, only reach through
// them). Neither misses (the moves' sureHit), and both break through Protect, as in the games. (Hoopa's summoning of legendaries
// through its rings is a battle mechanic of the game's own, on its own button: src/offline/js/hyperspace-hole.js.)

const PB_HF = { gold: [255, 207, 58], goldDark: [168, 116, 26], hole: [70, 20, 110], arm: [92, 54, 140], armDark: [40, 18, 70] };
const PB_HF_STOPS = {
  spark: [
    [0, [255, 255, 255], 1],
    [0.5, [220, 140, 255], 1],
    [1, [110, 40, 180], 0],
  ],
};

/** One of Hoopa's golden rings seen from the front, open as a portal (a dark swirl inside) when `open` > 0; `k` its size (0..1). */
function pbHfDrawPortal(ctx, x, y, r, k, open, t, glow) {
  if (k <= 0.01) return;
  const rx = r * k,
    ry = r * k * 0.9;
  if (open > 0.01) {
    ctx.save();
    ctx.fillStyle = pbLmRgba(PB_HF.hole, 0.85 * open);
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    // the swirl of hyperspace turning inside
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = pbLmRgba([255, 140, 230], 0.35 * open);
    ctx.lineWidth = 1.5;
    for (let n = 0; n < 3; n++) {
      ctx.beginPath();
      ctx.ellipse(x, y, rx * (0.3 + n * 0.22), ry * (0.3 + n * 0.22), 0, t * 0.12 + n * 2, t * 0.12 + n * 2 + 2.2);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.save();
  ctx.lineWidth = Math.max(2, r * 0.22 * k);
  ctx.strokeStyle = pbLmRgba(PB_HF.goldDark, 1);
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = Math.max(1, r * 0.12 * k);
  ctx.strokeStyle = pbLmRgba(PB_HF.gold, 1);
  ctx.beginPath();
  ctx.ellipse(x, y - 0.5, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  glow(ctx, x, y, r * 1.3 * k, PB_HF.gold, 0.25 * k);
}

/** Hoopa's arm reaching out of a portal at `from` to its fist at `to`: a purple arm, a gold band at the wrist, a clenched fist. */
function pbHfDrawArm(ctx, from, to, s, glow) {
  const ang = pbLmAngle(from, to),
    length = pbLmDistance(from, to);
  if (length < 1) return;
  ctx.save();
  ctx.translate(from.x, from.y);
  ctx.rotate(ang);
  ctx.lineCap = 'round';
  for (const [w, color] of [
    [s * 0.85, PB_HF.armDark],
    [s * 0.6, PB_HF.arm],
  ]) {
    ctx.strokeStyle = pbLmRgba(color, 1);
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(length - s * 0.4, 0);
    ctx.stroke();
  }
  // the wrist's gold band
  ctx.fillStyle = pbLmRgba(PB_HF.gold, 1);
  ctx.fillRect(length - s * 0.75, -s * 0.48, s * 0.22, s * 0.96);
  // the fist: a rounded block with knuckles at its front
  ctx.fillStyle = pbLmRgba(PB_HF.armDark, 1);
  ctx.beginPath();
  ctx.ellipse(length, 0, s * 0.62, s * 0.58, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pbLmRgba(PB_HF.arm, 1);
  ctx.beginPath();
  ctx.ellipse(length, 0, s * 0.5, s * 0.46, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = pbLmRgba(PB_HF.armDark, 1);
  ctx.lineWidth = 1;
  for (const k of [-0.25, 0, 0.25]) {
    ctx.beginPath();
    ctx.moveTo(length + s * 0.2, k * s);
    ctx.lineTo(length + s * 0.48, k * s);
    ctx.stroke();
  }
  ctx.restore();
  glow(ctx, to.x, to.y, s * 1.2, [200, 120, 255], 0.35);
}

/** Breaks the target's Protect as a Hyperspace move does: the hit goes through and the shield ends at once (the engine's protectEnd12). */
function pbHfBreakProtect(b, target) {
  if (!target.protecting) return;
  target.protecting = false;
  target.protectEnd12 = true;
  pbLmSay(b, target, 'PROTECTION BROKEN!', '#ffd86a');
}

function* pbHyperspaceFury(b, user, target, move, { glow }) {
  const rng = b.vrng;
  const aim = { facing: pbLmAngle(user, target) },
    state = { rings: 0, portals: [] };
  // its six rings orbiting it as it raises its arms
  const own = b.visual({
    layer: 'top',
    draw: (ctx, t) => {
      if (user.hidden || state.rings <= 0.01) return;
      const at = pbLmBody(user);
      for (let i = 0; i < 6; i++) {
        const a = t * 0.08 + (i * Math.PI) / 3;
        pbHfDrawPortal(ctx, at.x + Math.cos(a) * user.radius * 1.4, at.y + Math.sin(a) * user.radius * 0.7, 6, state.rings, 0, t, glow);
      }
    },
  });
  // the portals round the target, each with the arm reaching out of it
  const round = b.visual({
    layer: 'top',
    draw: (ctx, t) => {
      if (target.hidden) return;
      const body = pbLmBody(target);
      for (const p of state.portals) {
        const at = { x: body.x + Math.cos(p.a) * p.r, y: body.y + Math.sin(p.a) * p.r * 0.6 };
        pbHfDrawPortal(ctx, at.x, at.y, 11, p.k, p.k, t, glow);
        if (p.reach > 0.01) pbHfDrawArm(ctx, at, { x: pbLmLerp(at.x, body.x, p.reach), y: pbLmLerp(at.y, body.y, p.reach) }, 11, glow);
      }
    },
  });
  let dealt = 0;
  try {
    // 1. It raises its arms; its six rings spin round it, then fly off.
    user.face(aim.facing);
    user.play(pbLmPose(user, 'Charge', 'Idle'), { loop: true, speed: 0.8 });
    b.sfx('dbmb_ring_surge', 0.9, user.x);
    for (let i = 0; i < 24; i++) {
      state.rings = i < 18 ? Math.min(1, (i + 1) / 8) : Math.max(0, 1 - (i - 17) / 6);
      b.dimT = 0.35 * Math.min(1, i / 10);
      yield;
    }
    if (!pbLmCanHit(target)) return b.miss(target, move);
    // 2. They open round the target as portals.
    b.sfx('dbvb_teleport', 0.9, target.x);
    b.sfx('eg53ma_it_ring', 0.8, target.x);
    const start = rng.range(0, Math.PI * 2);
    state.portals = Array.from({ length: 6 }, (_, i) => ({ a: start + (i * Math.PI) / 3, r: target.radius + 24, k: 0, reach: 0 }));
    for (let i = 0; i < 14; i++) {
      state.portals.forEach((p, n) => (p.k = Math.max(0, Math.min(1, (i - n * 1.5) / 5))));
      yield;
    }
    // 3. Out of each portal in turn, a fist strikes; the sixth the hardest.
    user.play(pbLmPose(user, 'Attack', 'Idle'), { loop: true });
    const order = [0, 3, 1, 4, 2, 5];
    for (let n = 0; n < 6; n++) {
      const p = state.portals[order[n]],
        last = n === 5;
      for (let i = 0; i < 4; i++) {
        p.reach = pbLmEaseOut((i + 1) / 4) * 0.8;
        yield;
      }
      if (pbLmCanHit(target)) {
        const body = pbLmBody(target),
          from = { x: body.x + Math.cos(p.a) * p.r, y: body.y + Math.sin(p.a) * p.r * 0.6 };
        pbHfBreakProtect(b, target);
        const hit =
          b.hit(user, target, move, {
            frac: 1 / 6,
            kb: last ? 5 : 0.6,
            kbAng: pbLmAngle(from, body),
            hitstop: last ? 14 : 4,
            shake: last ? 1.1 : 0.35,
            punch: last ? 0.25 : 0.06,
            fx: 'dark',
          }) || 0;
        dealt += hit;
        b.sfx(last ? 'hit_heavy' : 'hh39k_punch', last ? 1 : 0.7, target.x, last ? 0.85 : 1 + n * 0.05);
        pbLmSparks(b, body, PB_HF_STOPS.spark, last ? 22 : 8);
        if (last) b.flash([230, 200, 255], 0.3, 6);
      }
      for (let i = 0; i < 3; i++) {
        p.reach = Math.max(0, p.reach - 0.27);
        yield;
      }
      p.reach = 0;
    }
    if (!dealt) b.miss(target, move);
    // 4. The portals close; the fury leaves Hoopa's guard down.
    user.play('Idle', { loop: true });
    for (let i = 0; i < 12; i++) {
      for (const p of state.portals) p.k = Math.max(0, p.k - 0.09);
      yield;
    }
    if (dealt > 0) pbLmStage(b, user, 'def', -1, 'DEFENSE');
    for (let i = 0; i < 6; i++) yield;
  } finally {
    own.dead = true;
    round.dead = true;
  }
}

/* ------------------------------------------------------------------------------------------------------- Hyperspace Hole */

function* pbHyperspaceHole(b, user, target, move, { glow }) {
  const r = Math.max(9, user.bodyH * 0.5), // a ring its arm reaches through
    s = Math.max(6, user.bodyH * 0.3), // its arm's thickness
    state = { here: null, there: null, reach: 0, glow: 0 };
  const aim = () => pbLmAngle(user, target);
  const vis = b.visual({
    layer: 'top',
    draw: (ctx, t) => {
      const { here, there, reach } = state;
      // the near side: its arm going into the ring before it (drawn under the ring, so its hand is gone inside)
      if (here && reach > 0.01 && !user.hidden) pbHfDrawArm(ctx, pbLmBody(user), { x: here.x, y: here.y }, s, glow);
      if (here) pbHfDrawPortal(ctx, here.x, here.y, r, here.k, here.k, t, glow);
      if (!there) return;
      pbHfDrawPortal(ctx, there.x, there.y, r, there.k, there.k, t, glow);
      // the far side: its fist coming out of the ring behind the target, glowing with psychic power
      if (reach > 0.01 && !target.hidden) {
        const body = pbLmBody(target),
          fist = { x: pbLmLerp(there.x, body.x, reach), y: pbLmLerp(there.y, body.y, reach) };
        pbHfDrawArm(ctx, there, fist, s, glow);
        glow(ctx, fist.x, fist.y, s * 2.2, [255, 120, 220], 0.55 * state.glow);
      }
    },
  });
  let dealt = 0;
  try {
    // 1. Hoopa opens a ring before it.
    user.face(aim());
    user.play(pbLmPose(user, 'Charge', 'Idle'), { loop: true });
    b.sfx('eg53ma_it_ring', 0.9, user.x);
    const at = pbLmBody(user);
    state.here = { x: at.x + Math.cos(aim()) * (user.radius + r + 8), y: at.y, k: 0 };
    for (let i = 0; i < 14; i++) {
      state.here.k = pbLmEaseOut((i + 1) / 14);
      b.dimT = 0.25 * ((i + 1) / 14);
      yield;
    }
    if (!pbLmCanHit(target)) return b.miss(target, move);
    // 2. Another opens right behind the target.
    const body = pbLmBody(target),
      back = pbLmAngle(user, target);
    state.there = { x: body.x + Math.cos(back) * (target.radius + r + 6), y: body.y, k: 0 };
    b.threat(user, target, 'dash');
    b.sfx('dbvb_teleport', 0.8, target.x);
    for (let i = 0; i < 12; i++) {
      state.there.k = pbLmEaseOut((i + 1) / 12);
      yield;
    }
    // 3. It reaches into the near ring, and its fist comes out of the far one at the target's back.
    user.play(pbLmPose(user, 'Attack', 'Idle'), { loop: true });
    b.sfx('hh39k_whoosh', 0.8, target.x);
    for (let i = 0; i < 9; i++) {
      state.reach = pbLmEaseOut((i + 1) / 9) * 0.85;
      state.glow = Math.min(1, (i + 1) / 5);
      yield;
    }
    if (pbLmCanHit(target)) {
      const hitAt = pbLmBody(target);
      pbHfBreakProtect(b, target);
      dealt =
        b.hit(user, target, move, {
          frac: 1,
          kb: 4,
          kbAng: pbLmAngle(state.there, hitAt),
          hitstop: 12,
          shake: 0.8,
          punch: 0.2,
          fx: 'psychic',
        }) || 0;
      if (dealt) {
        b.sfx('hh39e_psy_slam', 1, target.x);
        pbLmSparks(b, hitAt, PB_HF_STOPS.spark, 18);
        b.flash([255, 200, 240], 0.22, 6);
      }
    }
    if (!dealt) b.miss(target, move);
    for (let i = 0; i < 8; i++) yield;
    // 4. It pulls its arm back and both rings close.
    user.play('Idle', { loop: true });
    for (let i = 0; i < 8; i++) {
      state.reach = Math.max(0, state.reach - 0.12);
      state.glow = Math.max(0, state.glow - 0.15);
      yield;
    }
    state.reach = 0;
    for (let i = 0; i < 10; i++) {
      state.here.k = state.there.k = 1 - (i + 1) / 10;
      b.dimT = 0.25 * (1 - (i + 1) / 10);
      yield;
    }
  } finally {
    vis.dead = true;
  }
}
