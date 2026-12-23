// Engine patch 55-talonflame-moves: Talonflame's looks of its moves that strike no blow (what each shows: prelude.js).

/* ---------------------------------------------------------------------------------------------------- Tailwind and Defog */

/** A ring of the sheet's wind opening round it. */
function pbTfWindRing(b, f, size) {
  const LIFE = 18, at = pbTfMiddle(f);
  pbTfVisual(b, {
    layer: 'top',
    owner: 'arena',
    life: LIFE,
    draw: (ctx, t, age, { ring }) => pbFxPieceAt(ctx, pbFxFrame(ring.wind, t, 3), at, f.scale * size * (0.6 + 1.4 * pbLmEaseOut(age / LIFE)), { alpha: 1.5 * (1 - age / LIFE) }),
  });
}

function* pbTfTailwind(b, user, target, move, { plain }) {
  let gleam = 0;
  const visual = pbTfVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, { glow }) => !user.hidden && pbFxPieceAt(ctx, glow.body[0], { x: user.x, y: user.y - user.z }, user.scale, { alpha: gleam }),
  });
  try {
    yield* pbTfActed(user, plain, ({ pose, since, plays }) => {
      gleam = Math.max(0, gleam - 0.12);
      if (pose !== 'Shoot') return pbLsHold(user, 'SkyBeat', since < 5 ? 2 : 3);
      // three great beats of its wings, its body bright with the wind it calls
      pbLsHold(user, 'SkyBeat', since < 5 ? 1 : since < 8 ? 2 : 3);
      if (since) return;
      gleam = 0.8;
      pbTfWindRing(b, user, 0.7 + 0.25 * plays);
    });
  } finally {
    visual.dead = true;
  }
}
pbTfTailwind.pbOwnSize = false;

function* pbTfDefog(b, user, target, move, { plain }) {
  const BEATS = [22, 36, 50]; // (the engine's)
  yield* pbTfActed(user, plain, ({ i, pose }) => {
    if (pose === 'Hover') return;
    const beat = BEATS.findLast((at) => at <= i), since = i - beat;
    if (beat === undefined) return pbLsHold(user, 'SkyBeat', i % 14 < 7 ? 2 : 3);
    pbLsHold(user, 'SkyBeat', since < 5 ? 1 : since < 8 ? 2 : since < 16 ? 3 : 4);
    if (since) return;
    pbTfWindRing(b, user, beat === BEATS[2] ? 1.6 : 0.8);
    if (beat !== BEATS[2]) return;
    // the last clears the air: a pale disc of it opens over the ground
    const LIFE = 20, { x, y } = user;
    b.visual({
      layer: 'ground',
      owner: 'arena',
      life: LIFE,
      draw: (ctx, t, age) => {
        const u = age / LIFE, r = 130 * pbLmEaseOut(u);
        ctx.save();
        ctx.globalAlpha = 0.55 * (1 - u);
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * 0.6, 0, 0, Math.PI * 2);
        Object.assign(ctx, { fillStyle: 'rgb(150,208,247)', strokeStyle: '#fff', lineWidth: 2.5 });
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      },
    });
  });
}
pbTfDefog.pbOwnSize = false;

/* ----------------------------------------------------------------------------------------------------------------- Taunt */

function* pbTfTaunt(b, user, target, move, { anger }) {
  const k = user.scale, HOPS = 28, CRIES = 30, side = Math.cos(user.ang) < 0 ? -1 : 1, home = { x: user.x, y: user.y };
  const way = pbLmAngle(user, target) + Math.PI / 2, cries = [];
  /** Its cry, in arcs before its open beak. */
  const visual = b.visual({
    layer: 'top',
    pbFlame: false,
    draw: (ctx) => {
      ctx.save();
      ctx.lineCap = 'round';
      for (const cry of cries) {
        const u = (b.tick - cry.since) / 16, r = (4 + 40 * u) * k;
        if (u >= 1) continue;
        ctx.globalAlpha = Math.min(1, 2 - 2 * u);
        for (const [width, colour] of [[5.5, 'rgb(96,22,30)'], [2.8, '#fff']]) {
          Object.assign(ctx, { lineWidth: width * (1 - 0.5 * u), strokeStyle: colour });
          ctx.beginPath();
          ctx.arc(cry.x, cry.y, r, cry.way - 0.6, cry.way + 0.6);
          ctx.stroke();
        }
      }
      ctx.restore();
    },
  });
  try {
    // It flits about before the target, mocking it...
    for (let i = 0; i < HOPS; i++) {
      const swing = Math.sin((i / HOPS) * Math.PI * 2) * 22 * k;
      if (pbLmCanHit(target)) user.face(pbLmAngle(user, target));
      Object.assign(user, { x: home.x + Math.cos(way) * swing, y: home.y + Math.sin(way) * swing * 0.6, kvx: 0, kvy: 0 });
      pbLsHold(user, 'SideStep', [3, 4, 3, 2][Math.floor(i / 4) % 4]);
      if (i % 9 === 0) b.sfx('wing_flap', 0.5, user.x, 1.2);
      yield;
    }
    Object.assign(user, home);
    // ... and cries out at it.
    for (let i = 0; i < CRIES; i++) {
      pbLsHold(user, 'Screech', Math.floor(i / 4) % 6);
      if (i % 5 === 0) {
        const mouth = pbLmMouth(user, user.ang);
        cries.push({ ...mouth, way: pbLmAngle(mouth, pbLmBody(target)), since: b.tick });
        if (i % 10 === 0) b.sfx('screech', 0.35, user.x, 1.1 + 0.05 * (i / 10));
      }
      yield;
    }
    pbTfRest(user);
    for (let i = 0; i < 18; i++) {
      if (i === 8) {
        if (!pbLmCanHit(target)) b.miss(target, move);
        else {
          b.sfx('dbt_roar', 0.4, target.x, 1.3);
          b.sfx('og11_thud', 0.5, target.x, 1.2);
          target.tauntYT = b.tick + (b.rk ? 480 : 300);
          pbLmSay(b, target, `${target.name} FELL FOR THE TAUNT!`, '#ff6a5a');
          anger(b, target);
        }
      }
      yield;
    }
    for (let i = 0; i < 10; i++) yield;
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}

/* -------------------------------------------------------------------------------------------------- Swords Dance, Bulk Up */

function* pbTfSwordsDance(b, user, target, move, { plain }) {
  yield* pbTfActed(user, plain, ({ pose, since, plays }) => {
    // it spins with the swords round it, and throws its wings up as their edge goes over to it
    if (pose === 'Rotate') pbLsHold(user, 'Twirl', 2 + (Math.floor(since / 2) % 5));
    else if (plays < 3) pbLsHold(user, 'Twirl', 0);
    else pbLsHold(user, 'SkyBeat', since < 12 ? 2 : since < 40 ? 3 : 4);
  });
}
pbTfSwordsDance.pbOwnSize = false;

function* pbTfBulkUp(b, user, target, move, { plain }) {
  yield* pbTfActed(user, plain, ({ since, plays }) => {
    // it swells its breast three times, its wings wrapped round it (each even play) and thrown open (each odd one)
    if (plays < 2) pbLsHold(user, 'HeatBeat', 0);
    else if (plays % 2 === 0) pbLsHold(user, 'HeatBeat', since < 2 ? 3 : 4);
    else if (plays < 7) pbLsHold(user, 'HeatBeat', since < 3 ? 1 : 2);
    else pbLsHold(user, 'BlazeBurst', since < 4 ? 5 : since < 10 ? 6 : since < 22 ? 7 : 2);
  });
}
pbTfBulkUp.pbOwnSize = false;
