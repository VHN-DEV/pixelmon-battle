// Engine patch 114-eevee-moves: what Eevee does with its tail (what each shows: prelude.js). Each keeps its move's own rules: five stars that
// cannot miss, the last the strongest; and which conditions Refresh cures.

/* ----------------------------------------------------------------------------------------------------------------- Swift */

/** What of Swift is Eevee's (Gardevoir's: patch 89): where the stars come from, its poses, for tick i of winding up and of throwing them (the last leaves
 *  at tick `last`); a star's face, half turned and its edge, and how it is drawn as it flies. */
const PB_EV_SWIFT = {
  visual: pbEvVisual,
  from: pbEvTail,
  winds: (user, i) => pbZrHold(user, 'TailSwing', Math.min(4, Math.floor(i / 3))),
  throws(user, i, last) {
    if (i <= last + 10) pbZrHold(user, 'TailRound', 2 + (Math.floor(i / 2) % 12));
    else if (i === last + 11) pbTfRest(user);
  },
  sides: ({ star }) => [star.spin[0], ...star.fly],
  flies: (star) => pbFxToward(star.way),
};

function* pbEvSwift(b, user, target, move, { glow }, look = PB_EV_SWIFT) {
  const WINDS = 14, COUNT = 5, GAP = 3, OUT = 150, rng = b.vrng, k = pbEvShotSize(user), stars = [], tail = { light: 0 }; // prettier-ignore
  const TUMBLES = [0, 1, 2, 1]; // the star's face, half turned, its edge, half turned
  const visual = look.visual(b, {
    layer: 'top',
    owner: 'arena',
    draw: (ctx, t, age, fx) => {
      const sides = look.sides(fx);
      if (tail.light > 0.05 && !user.hidden) {
        const at = look.from(user);
        glow(ctx, at.x, at.y, 13 * k * tail.light, PB_EV_GOLD, 0.7 * tail.light);
      }
      for (const it of stars) {
        if (it.isDone) continue;
        it.trail.forEach((p, n) => {
          const left = 1 - n / 9;
          glow(ctx, p.x, p.y, 13 * k * left, PB_EV_GOLD, 0.4 * left);
          // (smaller and smaller stars behind it)
          if (n % 2) pbFxPieceAt(ctx, sides[0], p, k * it.size * 0.6 * left, { angle: n + it.n, alpha: 0.75 * left });
        });
        glow(ctx, it.x, it.y, 26 * k, PB_EV_GOLD, 0.6);
        pbFxPieceAt(ctx, sides[TUMBLES[Math.floor(it.age / 3) % 4]], it, k * it.size, look.flies(it));
      }
    },
  });
  try {
    b.sfx('twinkle', 0.7, user.x);
    for (let i = 0; i < WINDS; i++) {
      user.face(pbLmAngle(user, target));
      look.winds(user, i);
      tail.light = pbLmChargeGrowth(i, WINDS);
      pbLmInflow(b, look.from(user), PB_EV_STOPS.gold, { near: 8, far: 18, size: [1, 2], shape: i % 3 ? 'px' : 'star' });
      yield;
    }
    b.threat(user, target, 'shot');
    b.sfx('ag31pb_sw_fling', 0.7, user.x);
    b.sfx('whirl', 0.4, user.x, 1.4);
    const last = 3 + (COUNT - 1) * GAP;
    for (let i = 0; i < OUT && (i <= last || stars.some((it) => !it.isDone)); i++) {
      look.throws(user, i, last);
      tail.light = Math.max(0, 1 - i / last);
      const n = (i - 3) / GAP;
      if (n >= 0 && n < COUNT && n % 1 === 0) {
        const way = pbLmAngle(user, target) + (n - (COUNT - 1) / 2) * 0.45;
        stars.push({ n, ...look.from(user), way, speed: 4.4, age: 0, size: n === COUNT - 1 ? 1.3 : 1, trail: [], isDone: false });
        b.sfx('blade', 0.35, user.x, 1.6 + n * 0.05);
      }
      for (const it of stars) {
        if (it.isDone) continue;
        const body = pbLmBody(target);
        it.age++;
        it.trail.unshift({ x: it.x, y: it.y });
        it.trail.length = Math.min(it.trail.length, 9);
        it.speed = Math.min(7, it.speed + 0.12);
        it.way += pbLmWrap(Math.atan2(body.y - it.y, body.x - it.x) - it.way) * Math.min(1, 0.07 + it.age * 0.008);
        it.x += Math.cos(it.way) * it.speed;
        it.y += Math.sin(it.way) * it.speed;
        if (it.age % 3 === 0) b.fx.add({ x: it.x, y: it.y, vx: rng.range(-0.4, 0.4), vy: rng.range(-0.2, 0.5), life: rng.int(14, 24), size: rng.range(1.4, 2.6) * k, size1: 0.4, stops: PB_EV_STOPS.gold, shape: 'star', glow: 1 }); // prettier-ignore
        if (Math.hypot(body.x - it.x, body.y - it.y) > target.radius * 0.7 + 5 && it.age < 120) continue;
        it.isDone = true;
        if (!pbLmCanHit(target)) continue;
        const isLast = it.n === COUNT - 1;
        b.hit(user, target, move, { frac: isLast ? 0.28 : 0.18, kb: isLast ? 2.2 : 0.8, kbAng: it.way, hitstop: isLast ? 6 : 2, shake: isLast ? 0.4 : 0.18, fx: 'spark', sureHit: true, stream: !isLast }); // prettier-ignore
        pbLmSparks(b, it, PB_EV_STOPS.gold, isLast ? 14 : 7, [1.2, 3.4]);
        b.fx.add({ x: it.x, y: it.y, life: 14, size: 4, size1: (isLast ? 34 : 20) * k, stops: PB_EV_STOPS.gold, shape: 'ring', width: 2 });
        b.sfx('ag31pb_sw_hit', isLast ? 1 : 0.6, it.x, 1 + it.n * 0.03);
      }
      yield;
    }
    pbTfRest(user);
    for (let i = 0; i < 6; i++) yield;
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}

/* --------------------------------------------------------------------------------------------------------------- Refresh */

/** What a condition looks like as it flakes off. */
const PB_EV_AILS = {
  brn: [[0, [255, 214, 130], 1], [0.4, [240, 122, 42], 1], [1, [120, 40, 10], 0]],
  psn: [[0, [240, 190, 255], 1], [0.4, [176, 84, 214], 1], [1, [80, 24, 110], 0]],
  par: [[0, [255, 255, 220], 1], [0.4, [250, 220, 60], 1], [1, [150, 110, 10], 0]],
}; // prettier-ignore

function* pbEvRefresh(b, user, target, move, { glow }) {
  const SHINES = 44, rng = b.vrng, ail = PB_EV_AILS[user.status], light = { power: 0, line: -1 }; // prettier-ignore
  const visual = pbEvVisual(b, {
    layer: 'depth',
    y: () => user.y + 0.5,
    draw: (ctx) => {
      if (user.hidden || light.power < 0.02) return;
      const at = pbEvTail(user), body = pbLmBody(user), wide = Math.max(user.radius, user.bodyH * 0.5) * 1.5; // prettier-ignore
      glow(ctx, at.x, at.y, user.bodyH * 0.6 * light.power, [214, 255, 250], 0.8 * light.power);
      glow(ctx, body.x, body.y, user.bodyH * 1.1, [150, 240, 230], 0.35 * light.power);
      // a ring of light runs up it
      if (light.line < 0 || light.line > 1) return;
      ctx.strokeStyle = pbLmRgba([226, 255, 250], 0.9 * Math.sin(light.line * Math.PI));
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(user.x, user.y - user.z - user.bodyH * 1.1 * light.line, wide, wide * 0.36, 0, 0, Math.PI * 2);
      ctx.stroke();
    },
  });
  try {
    b.sfx('twinkle', 0.6, user.x, 1.1);
    for (let i = 0; i < SHINES; i++) {
      pbZrHold(user, 'TailShines', Math.min(10, Math.floor(i / 4)));
      light.power = Math.min(1, (i + 1) / 14);
      const at = pbEvTail(user), body = pbLmBody(user); // prettier-ignore
      if (i % 4 === 0) b.fx.add({ x: at.x + rng.range(-6, 6), y: at.y + rng.range(-6, 6), vy: -0.3, life: 16, size: 2.6, size1: 0.4, stops: PB_EV_STOPS.clear, shape: 'star', glow: 1 }); // prettier-ignore
      if (!ail && i === 18) break;
      if (ail) {
        light.line = (i - 16) / 24;
        if (i >= 16 && i < 40) b.fx.add({ x: body.x + rng.range(-1, 1) * user.radius, y: user.y - user.z - user.bodyH * light.line, vx: rng.range(-0.9, 0.9), vy: rng.range(-1.4, -0.5), drag: 0.04, life: rng.int(16, 26), size: rng.range(1.4, 2.8), size1: 0.6, stops: ail, shape: 'px' }); // prettier-ignore
        if (i === 16) b.sfx('m8b_synth_heal', 0.6, user.x, 1.1);
      }
      yield;
    }
    if (ail) {
      Object.assign(user, { status: null, statusT: 0, toxic: false, toxicN: 0 });
      pbLmSay(b, user, `${user.name}'S STATUS RETURNED TO NORMAL!`, '#bff8ee');
      pbLmSparks(b, pbLmBody(user), PB_EV_STOPS.clear, 18, [1, 3]);
      b.sfx('heal', 0.6, user.x);
    } else pbLmSay(b, user, 'BUT IT FAILED!', '#c8c8c8');
    for (let i = 0; i < 14; i++) {
      if (i === 4) pbTfRest(user);
      light.power = Math.max(0, light.power - 0.09);
      yield;
    }
    pbTfRest(user);
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}
