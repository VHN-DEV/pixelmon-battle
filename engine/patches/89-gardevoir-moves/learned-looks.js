// Engine patch 89-gardevoir-moves: Gardevoir's looks of five moves its sheets draw and it had not (what each shows: prelude.js): the engine had them
// for others (Mewtwo's Disable and Teleport: patch 54, Lugia's Telekinesis: patch 21, Confusion and Disarming Voice of the Adventure's wild
// Pokémon). Each keeps its move's own rules.

/* ------------------------------------------------------------------------------------------------------------- Confusion */

/** What of Confusion is Gardevoir's (Hypno's: patch 125): the sheet with the flowers, and its poses, for tick i of gathering and of the flowers opening. */
const PB_GV_FLOWERS = {
  visual: pbGvVisual,
  gathers: (user, i) => pbGgPlay(user, 'CrossSweep', i, 0, 2, 7),
  opens: (user, i) => pbMtHold(user, 'CrossSweep', i < 4 ? 3 : i < 22 ? 4 : i < 28 ? 5 : 6),
};

/** It sweeps both arms, and flowers of its mind open on the target, one in the other, that turn it round. */
function* pbGvConfusion(b, user, target, move, { glow, confuse }, look = PB_GV_FLOWERS) {
  const k = pbGvSize(user), GATHER = 20, OPENS = 34, STRIKES = 20, flowers = [];
  let isHeld = false, facing = pbLmAngle(user, target), light = 0;
  const visual = look.visual(b, {
    layer: 'top',
    owner: 'arena',
    draw: (ctx, t, age, { wave }) => {
      if (light > 0.02 && !user.hidden) {
        const hand = pbMtHand(user);
        glow(ctx, hand.x, hand.y, 20 * k * light, PB_FK_VIOLET, 0.7);
        pbFxPieceAt(ctx, wave.flower[0], hand, k * 0.8 * light, { angle: t * 0.1 });
      }
      for (const { at, since, size, turn } of flowers) {
        const on = b.tick - since;
        if (on >= 28) continue;
        glow(ctx, at.x, at.y, 34 * size, PB_FK_VIOLET, 0.35 * (1 - on / 28));
        pbFxPieceAt(ctx, pbFxOnce(wave.flower, on / 28), at, size * (0.8 + 0.02 * on), { angle: turn * (1 + on * 0.04) });
      }
    },
  });
  try {
    pbMtEyes(b, user);
    b.sfx('psychic', 0.5, user.x, 1.3);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.25);
      look.gathers(user, i);
      light = pbLmChargeGrowth(i, GATHER);
      pbLmInflow(b, pbMtHand(user), PB_GV_STOPS.mind, { near: 10, far: 26, size: [1.2, 2.4] });
      yield;
    }
    b.threat(user, target, 'beam');
    b.sfx('m8b_psy_launch', 0.6, user.x, 1.2);
    isHeld = pbMtInReach(user, target, move.range);
    for (let i = 0; i < OPENS; i++) {
      look.opens(user, i);
      light = Math.max(0, 1 - i / 6);
      if (i % 8 === 0 && i < 24) {
        const at = isHeld ? pbLmBody(target) : { x: user.x + Math.cos(facing) * move.range[1], y: user.y + Math.sin(facing) * move.range[1] - 12 };
        flowers.push({ at, since: b.tick, size: isHeld ? pbGvCovers(user, target, 48, 2) : k, turn: i / 8 - 1 });
        b.sfx('m8b_psy_whoosh', 0.4, at.x, 1 + i * 0.02);
      }
      if (isHeld && pbLmCanHit(target) && i < STRIKES) {
        if (i % 2) pbMtRim(target, [240, 150, 250]);
        target.tilt = 0.14 * Math.sin(i * 0.7);
      }
      if (i === STRIKES) {
        target.tilt = 0;
        const dealt = isHeld && pbLmCanHit(target) && b.hit(user, target, move, { frac: 1, kb: 1, kbAng: facing, hitstop: 7, shake: 0.35, fx: 'dark' });
        if (dealt) {
          b.sfx('m8b_psy_hit', 0.9, target.x);
          pbLmBurst(b, target, { stops: PB_GV_STOPS.mind, count: 16, ring: 40, flash: [240, 180, 250] });
          if (b.rng.chance(0.1) && pbLmCanHit(target)) confuse(b, target); // (as the engine's)
        } else b.miss(target, move);
      }
      yield;
    }
    pbTfRest(user);
    for (let i = 0; i < 6; i++) yield;
  } finally {
    if (isHeld) target.tilt = 0;
    visual.dead = true;
    user.freezeFrame = null;
  }
} // prettier-ignore

/* ------------------------------------------------------------------------------------------------------- Disarming Voice */

/** It sings, swaying, and notes in three colours ride the waves of its voice to the target; nobody can shut their ears to it. */
function* pbGvDisarmingVoice(b, user, target, move, { glow }) {
  const k = pbGvSize(user), SINGS = 58, STRIKES = 34, TRIP = 24, KINDS = ['blue', 'red', 'green'], PINK = [255, 150, 206], notes = [], waves = [];
  let facing = pbLmAngle(user, target);
  /** Where it is, `u` of the way from its mouth to the target, `off` to the side. */
  const along = (from, u, off) => {
    const to = pbLmBody(target), way = pbLmAngle(from, to);
    return { x: pbLmLerp(from.x, to.x, u) - Math.sin(way) * off, y: pbLmLerp(from.y, to.y, u) + Math.cos(way) * off };
  };
  const mouth = () => {
    const head = user.pt('head');
    return { x: head.x + Math.cos(facing) * 4 * k, y: head.y + 4 * k };
  };
  const visual = pbGvVisual(b, {
    layer: 'top',
    owner: 'arena',
    draw: (ctx, t, age, { note }) => {
      for (const { from, since } of waves) {
        const u = (b.tick - since) / TRIP;
        if (u >= 1) continue;
        // a wave of its voice, wider the further it goes
        const at = along(from, u, 0), way = pbLmAngle(from, pbLmBody(target)), r = (8 + 20 * u) * k;
        for (const [width, colour, alpha] of [[3.4, PINK, 0.6], [1.3, [255, 246, 252], 0.95]]) {
          ctx.strokeStyle = pbLmRgba(colour, alpha * Math.min(1, 2.4 * (1 - u)));
          ctx.lineWidth = width;
          ctx.beginPath();
          ctx.ellipse(at.x - Math.cos(way) * r * 0.6, at.y - Math.sin(way) * r * 0.6, r, r * 0.9, way, -0.95, 0.95);
          ctx.stroke();
        }
      }
      for (const { from, since, kind, off } of notes) {
        const on = b.tick - since, u = on / TRIP;
        if (u >= 1) continue;
        const at = along(from, u, off * Math.sin(u * Math.PI) + 4 * k * Math.sin(on * 0.5 + off));
        glow(ctx, at.x, at.y, 11 * k, PINK, 0.5);
        pbFxPieceAt(ctx, note[kind][0], at, k * 0.95, { angle: 0.25 * Math.sin(on * 0.4 + off) });
      }
    },
  });
  try {
    b.sfx('sing', 0.8, user.x, 1.25);
    for (let i = 0; i < SINGS; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.2);
      pbMtHold(user, 'Sings', Math.min(13, Math.floor(i / 4)));
      if (i === 6) b.threat(user, target, 'proj');
      if (i >= 8 && i < 40 && i % 8 === 0) waves.push({ from: mouth(), since: b.tick });
      if (i >= 8 && i < 40 && i % 4 === 0) {
        notes.push({ from: mouth(), since: b.tick, kind: KINDS[notes.length % 3], off: (notes.length % 2 ? 1 : -1) * (7 + (notes.length % 3) * 5) * k });
        b.sfx('twinkle', 0.25, user.x, 1 + (notes.length % 5) * 0.12);
      }
      if (i === STRIKES) {
        const isHeard = pbLmCanHit(target) && pbLmDistance(user, target) < move.range[1];
        if (isHeard && b.hit(user, target, move, { frac: 1, kb: 1, kbAng: facing, hitstop: 5, shake: 0.25, fx: 'dark', sureHit: true })) {
          b.sfx('twinkle', 0.8, target.x, 1.4);
          pbLmBurst(b, target, { stops: PB_GV_STOPS.moon, count: 18, ring: 44, flash: [255, 206, 230] });
          for (const [n, kind] of KINDS.entries()) pbGvBurst(b, `note.${kind}`, { x: pbLmBody(target).x + (n - 1) * 14 * k, y: pbLmBody(target).y - (n % 2 ? 16 : 6) * k }, { k: k * 1.3, ticks: 16, grow: 0.5 });
        } else if (!isHeard) b.miss(target, move);
      }
      yield;
    }
    pbTfRest(user);
    for (let i = 0; i < 6; i++) yield;
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
} // prettier-ignore

/* --------------------------------------------------------------------------------------------------------------- Disable */

/** Its eyes shine blue, and a line of light runs out of them to the target. */
const PB_GV_DISABLE = {
  visual: pbGvVisual,
  light: [90, 226, 255],
  stops: [[0, [255, 255, 255], 1], [0.35, [150, 244, 255], 1], [1, [0, 150, 210], 0]],
  glares: (user, i) => pbGgPlay(user, 'Glares', i, 0, 2, 8),
  holds: (user, i) => pbMtHold(user, 'Glares', i < 20 ? 3 : 4),
  drawBeam(ctx, { line }, from, to) {
    const [still] = line.still, long = pbLmDistance(from, to);
    ctx.save();
    ctx.translate(from.x, from.y);
    ctx.rotate(pbLmAngle(from, to));
    ctx.scale(long / still.w, 1);
    pbFxPieceAt(ctx, still, { x: 0, y: 0 }, 1);
    ctx.restore();
  },
  closes(b, target, k) {
    const at = pbLmBody(target);
    for (const [size, life] of [[46, 18], [34, 24]]) b.fx.add({ x: at.x, y: at.y, life, size: size * k, size1: 5, stops: PB_GV_DISABLE.stops, shape: 'ring', width: 2.5 });
  },
  says: '#9aecff',
}; // prettier-ignore
function* pbGvDisable(b, user, target, move, helpers) {
  yield* pbDisable(b, user, target, move, helpers, PB_GV_DISABLE);
}

/* ----------------------------------------------------------------------------------------------------------- Telekinesis */

/** What holds the target up is rings of its mind, that run up round it, and the light round its body. */
const PB_GV_LIFTS = {
  visual: pbGvVisual,
  draw(ctx, fx, target, k, t, alpha) {
    const at = pbLmBody(target), wide = target.radius + 8 * k;
    for (let n = 0; n < 3; n++) {
      const up = ((t * 0.02 + n / 3) % 1) * 2 - 1, shown = alpha * (1 - Math.abs(up));
      for (const [width, colour] of [[3, [214, 84, 222]], [1.2, [255, 226, 255]]]) {
        ctx.strokeStyle = pbLmRgba(colour, 0.9 * shown);
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.ellipse(at.x, at.y - up * target.bodyH * 0.6, wide, wide * 0.34, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    if (Math.floor(t / 2) % 2) pbMtRim(target, [240, 150, 250]);
  },
};

/** What of Telekinesis is Gardevoir's (Hypno's: patch 125): its poses, for tick i of reaching out and of holding the target up, and the light in its hand,
 *  `on` 0..1 there. */
const PB_GV_HOLDS_UP = {
  visual: pbGvVisual,
  reaches: (user, i) => pbGgPlay(user, 'MindHold', i, 0, 2, 10),
  holds: (user, i) => pbMtHold(user, 'MindHold', i < 16 ? 3 + (Math.floor(i / 4) % 3) : 6),
  drawLight: (ctx, { disc }, hand, k, t, on) => pbFxPieceAt(ctx, pbFxFrame(disc.mind.slice(0, 7), t, 3), hand, k * 0.34 * on),
};

/** It reaches out, its eyes shining, takes hold of the target from where it stands, and lifts its arm. */
function* pbGvTelekinesis(b, user, target, move, { glow }, look = PB_GV_HOLDS_UP) {
  const k = pbGvSize(user), GATHER = 30, light = { on: 0 };
  let facing = pbLmAngle(user, target);
  const visual = look.visual(b, {
    layer: 'top',
    draw: (ctx, t, age, fx) => {
      if (user.hidden || light.on < 0.03) return;
      const hand = pbMtHand(user);
      glow(ctx, hand.x, hand.y, 22 * k * light.on, PB_FK_VIOLET, 0.8);
      look.drawLight(ctx, fx, hand, k, t, light.on);
    },
  });
  try {
    pbMtEyes(b, user);
    b.sfx('psy_loop', 0.6, user.x);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.2);
      look.reaches(user, i);
      light.on = pbLmChargeGrowth(i, GATHER);
      pbLmInflow(b, pbMtHand(user), PB_GV_STOPS.mind, { near: 10, far: 28, size: [1.2, 2.4] });
      if (i > 12 && i % 3 === 0 && pbLmCanHit(target)) pbMtRim(target, [240, 150, 250]);
      b.dimT = 0.25 * Math.min(1, i / 10);
      yield;
    }
    b.sfx('m8b_psy_launch', 0.8, user.x);
    look.holds(user, 0);
    for (let i = 0; i < 4; i++) yield;
    if (!pbLmCanHit(target) || target.protecting || target.sub) b.miss(target, move);
    else {
      b.sfx('m8b_psy_whoosh', 0.9, target.x);
      pbLmBurst(b, target, { stops: PB_GV_STOPS.mind, count: 18, ring: 40 });
      pbLsLift(b, user, target, PB_GV_LIFTS);
    }
    for (let i = 0; i < 22; i++) {
      look.holds(user, i);
      light.on = Math.max(0, 1 - i / 20);
      yield;
    }
    pbTfRest(user);
    for (let i = 0; i < 4; i++) yield;
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}

/* -------------------------------------------------------------------------------------------------------------- Teleport */

/** It goes as a white shape that thins to a line, and comes back so (the sheet's: its dodge is the same). */
function pbGvBlink(b, f, opening) {
  const { x, y, z, dir, scale } = f, pose = ['FadeIn', 'FadeOut'].map((name) => f.sp?.anims?.[name] && f.anim_(name))[opening ? 0 : 1];
  if (!pose) return pbMtBlink(b, f, opening);
  const TICKS = 2, life = pose.durations.length * TICKS;
  b.sfx('psychic', 0.5, x, opening ? 2 : 1.7);
  b.visual({
    layer: 'top',
    owner: 'arena',
    life,
    update: (age) => {
      const i = Math.min(pose.durations.length - 1, Math.floor(age / TICKS));
      f.afterimage([255, 255, 255], 2, { a: pose, i, r: dir, x, y, z, sx: scale, sy: scale, tilt: 0, hold: true, tintA: 0.35, alpha0: 1 });
    },
    draw() {},
  });
  pbLmSparks(b, { x, y: y - z - f.bodyH * 0.5 }, PB_GV_STOPS.mind, 12, [1, 3]);
}
function* pbGvTeleport(b, user, target, move, helpers) {
  yield* pbTeleport(b, user, target, move, helpers, pbGvBlink);
}
