// Engine patch 111-snorlax-moves: what Snorlax does with the whole of its body (what each shows: prelude.js).

/** Where it comes down on `target`: a little ahead of it, the way it walks, but within the arena. */
const pbSxLanding = ({ bounds }, { x, y, mvx = 0, mvy = 0 }) => ({
  x: Math.min(bounds.maxX, Math.max(bounds.minX, x + mvx * 12)),
  y: Math.min(bounds.maxY, Math.max(bounds.minY, y + mvy * 12)),
});

/** Its shadow on the ground at spot(), growing and growing darker as it falls: near() goes from 0 to 1. */
const pbSxShadow = (b, r, spot, near) =>
  b.visual({
    layer: 'ground',
    draw: (ctx) => {
      const { x, y } = spot(), k = r * (0.4 + 0.6 * near()); // prettier-ignore
      ctx.fillStyle = `rgba(0,0,0,${0.12 + 0.28 * near()})`;
      ctx.beginPath();
      ctx.ellipse(x, y, k, k * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
    },
  });

/** (The engine's has it flop down on the foe, or shove it, whichever comes up; in the anime it always comes down on it.) */
function* pbSxBodySlam(b, user, target, move, { slam, clash, dust }) {
  const CROUCH = 10, AIR = 30, HIGH = 40, k = user.scale, from = { x: user.x, y: user.y }; // prettier-ignore
  let at = pbSxLanding(b, target), u = 0, shadow; // prettier-ignore
  user.melee = true;
  try {
    b.sfx('withdraw', 0.6, user.x, 0.7);
    for (let i = 0; i < CROUCH; i++) {
      user.face(pbLmAngle(user, target));
      pbZrHold(user, 'SitsDown', i < 4 ? 0 : 1);
      yield;
    }
    user.ghost = true;
    b.sfx('dash', 0.8, user.x, 0.6);
    dust(b, user.x, user.y, 8, 1.6);
    b.threat(user, target, 'dash');
    shadow = pbSxShadow(b, user.radius * 1.6, () => at, () => u); // prettier-ignore
    for (let i = 1; i <= AIR; i++) {
      u = i / AIR;
      if (u < 0.4 && pbLmCanHit(target)) at = pbSxLanding(b, target);
      Object.assign(user, { x: pbLmLerp(from.x, at.x, u), y: pbLmLerp(from.y, at.y, u), z: Math.sin(u * Math.PI) * HIGH, vz: 0 });
      user.face(pbLmAngle(from, at));
      if (u < 0.35) pbZrHold(user, 'LeapsHigh', u < 0.2 ? 0 : 1);
      else pbZrHold(user, 'BellyFlop', u < 0.55 ? 1 : u < 0.9 ? 2 : 3);
      if (i % 4 === 0) user.afterimage([230, 230, 240], 8);
      yield;
    }
    user.z = 0;
    user.ghost = false;
    pbZrHold(user, 'BellyFlop', 4);
    pbSxSplash(b, { x: user.x, y: user.y + 3 }, user.radius * 5.5);
    slam(b, user.x, user.y, 1.1 * k, { sfx: false, ringCol: '#f4e6c4' });
    b.sfx('skull_impact', 1, user.x, 0.85);
    if (!pbLmCanHit(target) || pbLmDistance(user, target) >= user.radius + target.radius + 10 || target.z >= 20) b.miss(target, move);
    else if (target.melee && target.action) clash(b, user, target);
    else {
      const how = { hitstop: 13, shake: 1, punch: 0.2, fx: 'spark', status: { s: 'par', p: 0.3 } };
      b.hit(user, target, move, { frac: 1, kb: 4.2, kbAng: pbLmAngle(user, target), ...how });
    }
    shadow.dead = true;
    for (let i = 0; i < 22; i++) {
      if (i < 14) pbZrHold(user, 'BellyFlop', i < 6 ? 4 : 5);
      else pbZrHold(user, 'GetsUp', i < 18 ? 0 : 1);
      if (i === 14) user.melee = false;
      yield;
    }
    pbTfRest(user);
  } finally {
    if (shadow) shadow.dead = true;
    user.melee = user.ghost = false;
  }
}

/** A ring of light with sparkles in it closes round it and fades as it falls asleep. */
function pbSxRingOfLight(b, user) {
  const LIFE = 48;
  pbSxVisual(b, {
    layer: 'top',
    life: LIFE,
    draw: (ctx, t, age, { bubble: { light } }) => {
      const u = age / LIFE, piece = pbFxFrame(light, t, 4); // prettier-ignore
      const alpha = Math.min(1, age / 8, (LIFE - age) / 14), k = (user.bodyH * pbLmLerp(2.3, 1.6, pbLmEaseOut(Math.min(1, u * 1.5)))) / piece.h; // prettier-ignore
      pbFxPieceAt(ctx, piece, pbLmBody(user), k, { angle: u * 2, alpha });
    },
  });
}

/** The engine's Swallow (it is told to stand there meanwhile), a berry in its paws that grows smaller with each bite. */
function* pbSxSwallow(b, user, target, move, { plain }) {
  const run = plain(), BITE = 4, SIZE = user.scale * 0.8; // prettier-ignore
  let i = 0;
  const berry = pbSxVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, { berry: { pink } }) => {
      const { x, y } = user.pt('head'), bites = Math.floor(i / BITE); // prettier-ignore
      if (bites < pink.length) pbFxPieceAt(ctx, pink[bites], { x: x + Math.cos(user.ang) * 5 * SIZE, y: y + 5 * SIZE }, SIZE);
    },
  });
  try {
    for (; !run.next().done; i++) {
      pbZrHold(user, 'Gulps', Math.floor(i / BITE) % 4);
      yield;
    }
    pbTfRest(user);
  } finally {
    run.return();
    berry.dead = true;
    user.freezeFrame = null;
  }
}
pbSxSwallow.pbOwnSize = false; // (the engine's playing)

/** Its yawn: the engine's, sounds, times and rules; but what goes over to the target is bubbles. */
const pbSxYawnActs = pbZrActing([{ 0: ['Nods', 0, 0] }, { 0: ['Nods', 0, 1, 4], 8: ['Cheers', 0, 0], 13: ['Cheers', 1, 4, 11] }]);
function* pbSxYawn(b, user, target, move, helpers) {
  const run = pbSxYawnActs(b, user, target, move, helpers), { visual } = b, LEAVES = 36, FLIES = 44, EACH = 10; // prettier-ignore
  let i = -1, from = null, to = null, isFirst = true; // prettier-ignore
  const drawBubbles = (ctx, t) => {
    if (!PB_SX_FX.ready) return;
    const { breath } = PB_SX_FX.bubble, k = user.scale; // prettier-ignore
    for (let n = 0; n < 4; n++) {
      const u = (i - LEAVES - n * EACH) / FLIES;
      if (!from || u <= 0 || u >= 1) continue;
      const sway = Math.sin(u * 7 + n * 2) * 7 * k * Math.sin(u * Math.PI);
      const at = { x: pbLmLerp(from.x, to.x, u), y: pbLmLerp(from.y, to.y, u) + sway - Math.sin(u * Math.PI) * 8 * k };
      pbFxPieceAt(ctx, pbFxFrame(breath, t + n * 3, 4), at, k * pbLmLerp(0.1, 0.42, Math.min(1, u * 1.6)), {
        alpha: 0.95 * Math.min(1, (1 - u) * 6),
      });
    }
    // one grows at its mouth as it draws its breath
    const grows = (i - 16) / (LEAVES - 16);
    if (grows > 0 && grows < 1) pbFxPieceAt(ctx, pbFxFrame(breath, t, 4), user.pt('head'), k * 0.12 * grows, { alpha: 0.9 });
  };
  try {
    for (;;) {
      // the first thing that it shows is its breath: the bubbles are drawn in its place
      b.visual = (effect) => {
        if (isFirst && effect.draw) effect.draw = drawBubbles;
        isFirst &&= !effect.draw;
        return visual.call(b, effect);
      };
      let done;
      try {
        ({ done } = run.next());
      } finally {
        b.visual = visual;
      }
      if (done) return;
      if (++i === LEAVES) {
        from = user.pt('head');
        to = pbLmCanHit(target) ? pbLmBody(target) : { x: from.x + Math.cos(user.ang) * 90, y: from.y + Math.sin(user.ang) * 90 };
      }
      yield;
    }
  } finally {
    run.return();
  }
}
pbSxYawn.pbOwnSize = false; // (the engine's playing)
