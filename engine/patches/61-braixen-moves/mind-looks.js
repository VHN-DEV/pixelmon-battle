// Engine patch 61-braixen-moves: Braixen's looks of moves of its mind, and the moves that stay as the engine plays them, acted out in the
// sheet's poses (what each shows: prelude.js).

/* -------------------------------------------------------------------------------------------------------------- Psyshock */

/** What of Psyshock is Braixen's (Delphox's: patch 64): its poses, for tick i of turning round, of a dart's REST (null: the last has left) and
 *  as it is over. */
const PB_BX_SHOCK = {
  turns: (user, i) => pbLsHold(user, 'RingCast', Math.min(5, Math.floor(i / 3))),
  pushes: (user, i) => pbLsHold(user, 'RingCast', i === null ? 8 : 6 + (Math.floor(i / 3) % 2)),
  rests: (user) => pbLsHold(user, 'RingCast', 9),
};

function* pbBxPsyshock(b, user, target, move, { glow, defenseRatio }, look = PB_BX_SHOCK) {
  const e = pbFkSize(user), GATHER = 26, COUNT = 5, REST = 7, SPEED = 8, EACH = 0.1, ring = { since: null, fades: null }, darts = [];
  const strength = defenseRatio(target); // (it strikes the target's Defense: the engine's rule)
  let facing = pbLmAngle(user, target), landed = 0, dealt = 0, leftAt = 0;
  /** Where the ring stands: before it, at the height of its hands. */
  const gate = () => {
    const { x, y } = pbLmBody(user), ahead = user.radius + 14 * e;
    return { x: x + Math.cos(facing) * ahead, y: y + Math.sin(facing) * ahead * 0.8 };
  };
  const visual = pbBxVisual(b, {
    layer: 'top',
    owner: 'arena',
    draw: (ctx, t, age, fx) => {
      if (ring.since !== null && !user.hidden) {
        const on = b.tick - ring.since, at = gate(), size = pbLmEaseOut(Math.min(1, (on + 1) / 9)), alpha = ring.fades === null ? 1 : 1 - (b.tick - ring.fades) / 10;
        const beat = Math.max(0, 1 - (b.tick - leftAt) / 5); // (each dart widens it)
        glow(ctx, at.x, at.y, 30 * e * size, PB_FK_VIOLET, 0.5 * Math.max(0, alpha));
        pbFxPieceAt(ctx, (on < 8 ? fx.ring.white : fx.ring.violet)[0], at, e * size * (0.9 + 0.12 * beat), { ...pbFxToward(facing), alpha });
      }
      for (const { at, way, gone } of darts) {
        const how = pbFxToward(way);
        for (const back of [2, 1]) pbFxPieceAt(ctx, fx.dart.light[0], { x: at.x - Math.cos(way) * back * 9 * e, y: at.y - Math.sin(way) * back * 9 * e }, e * 0.7, { ...how, alpha: gone > back * 9 ? 0.35 / back : 0 });
        glow(ctx, at.x, at.y, 14 * e, PB_FK_VIOLET, 0.6);
        pbFxPieceAt(ctx, fx.dart.light[0], at, e * 0.8, how);
      }
    },
  });
  /** A tick of the darts in the air. */
  const fly = () => {
    for (const dart of [...darts]) {
      const to = pbLmBody(target), { at } = dart;
      if (pbLmCanHit(target)) dart.way += pbLmWrap(pbLmAngle(at, to) - dart.way) * 0.2;
      at.x += Math.cos(dart.way) * SPEED;
      at.y += Math.sin(dart.way) * SPEED;
      dart.gone += SPEED;
      b.fx.add({ x: at.x, y: at.y, life: 10, size: 2.2, size1: 0.3, stops: PB_FK_STOPS.violet, shape: 'px', glow: 0.8 });
      const isThere = pbLmDistance(at, to) < target.radius * 0.6 + SPEED;
      if (!isThere && dart.gone < move.range[1] + 60) continue;
      darts.splice(darts.indexOf(dart), 1);
      if (!isThere || !pbLmCanHit(target)) continue;
      landed++;
      dealt += b.hit(user, target, move, { frac: EACH * strength, kb: 0.6, kbAng: dart.way, hitstop: 2, shake: 0.2, fx: 'psychic', stream: true }) || 0;
      b.sfx('m8b_psy_hit', 0.5, target.x, 1.1 + landed * 0.05);
      pbLmSparks(b, at, PB_FK_STOPS.violet, 6, [1, 3]);
    }
  };
  try {
    // It turns round with the stick, and where the stick has passed a ring opens, white...
    b.sfx('whirl', 0.4, user.x, 1.3);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.25);
      look.turns(user, i);
      if (i === 9) {
        ring.since = b.tick;
        b.sfx('m8b_psy_form', 0.7, user.x, 1.2);
      }
      if (i > 4) pbLmInflow(b, gate(), PB_FK_STOPS.violet, { near: 14, far: 34 });
      pbMtRim(user, PB_FK_VIOLET);
      b.dimT = 0.25 * Math.min(1, i / 10);
      yield;
    }
    // ... then violet, and darts of light shoot through it, one after another.
    b.threat(user, target, 'proj', gate());
    for (let i = 0; (i < COUNT * REST || darts.length) && i < 120; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.1);
      look.pushes(user, i < COUNT * REST ? i : null);
      if (i < COUNT * REST && i % REST === 0) {
        const n = i / REST;
        darts.push({ at: gate(), way: facing + [0, -0.16, 0.16, -0.08, 0.08][n], gone: 0 });
        leftAt = b.tick;
        b.sfx('m8b_psy_launch', 0.55, user.x, 1.1 + n * 0.05);
      }
      if (i === COUNT * REST) ring.fades = b.tick;
      fly();
      pbMtRim(user, PB_FK_VIOLET);
      b.dimT = 0.25;
      yield;
    }
    // What stuck in it goes off together.
    if (landed && pbLmCanHit(target)) {
      for (let i = 0; i < 5; i++) yield;
      const at = pbLmBody(target);
      dealt += b.hit(user, target, move, { frac: (1 - EACH * landed) * strength, kb: 2.6, kbAng: facing, hitstop: 11, shake: 0.8, punch: 0.16, fx: 'psychic' }) || 0;
      b.sfx('m8b_psy_burst', 0.9, target.x);
      pbMtRing(b, target, e * 1.3);
      pbLmBurst(b, target, { stops: PB_FK_STOPS.violet, count: 22, ring: 46, flash: [236, 190, 250] });
      pbLmSparks(b, at, PB_FK_STOPS.violet, 14);
    }
    if (!dealt) b.miss(target, move);
    look.rests(user);
    for (let i = 0; i < 12; i++) {
      if (i === 5) pbTfRest(user);
      yield;
    }
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}

/* --------------------------------------------------------------------------------------------------------------- Psybeam */

function* pbBxPsybeam(b, user, target, move, helpers) {
  const e = pbFkSize(user), { glow, confuse } = helpers, colors = { halo: PB_FK_VIOLET, rim: [240, 170, 250], core: [255, 255, 255] };
  yield* pbLmChargedBeam(b, user, target, move, helpers, {
    from: () => pbBxTip(user),
    gather: 32,
    fire: 44,
    orb: { colors, radius: 3.4 * e },
    stops: PB_FK_STOPS.violet,
    width: 8 * e,
    hit: { frac: 1, kb: 1.6, hitstop: 9, shake: 0.5, punch: 0.12, fx: 'psychic' },
    gatherSfx: [['whirl', 0.4, 1.3], ['psy_loop', 0.5, 1.2]],
    fireSfx: [['m8b_psy_launch', 0.8, 1], ['psy_loop', 0.6, 1.4]],
    onGather: (i) => {
      if (i < 24) pbBxTwirls(user, i);
      else pbLsHold(user, 'StickAim', 0);
      pbMtRim(user, PB_FK_VIOLET);
    },
    hold: () => pbLsHold(user, 'StickAim', 0),
    onFire: () => pbMtRim(user, PB_FK_VIOLET),
    drawBeam: (ctx, p, end, t, { beam }) => {
      if (!PB_BX_FX.ready) return;
      ctx.save();
      ctx.lineCap = 'round';
      for (const [width, alpha] of [[11, 0.22], [7, 0.3]]) {
        ctx.strokeStyle = pbLmRgba(PB_FK_VIOLET, alpha * beam);
        ctx.lineWidth = width * e * (0.9 + 0.1 * Math.sin(t * 0.7));
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(end.x, end.y);
        ctx.stroke();
      }
      ctx.restore();
      pbFxBeam(ctx, p, end, e * 0.9, { body: PB_BX_FX.ray.body[0], sy: 1.25, alpha: beam });
    },
    // rings run down it, wider and wider
    over: (ctx, t, state) => {
      if (state.beam < 0.01 || !PB_BX_FX.ready) return;
      const p = pbBxTip(user);
      pbLmBeamRiders(p, state, t, 24 * e, 4, (x, y) => {
        const u = Math.min(1, pbLmDistance(p, { x, y }) / 130);
        glow(ctx, x, y, (8 + 8 * u) * e, PB_FK_VIOLET, 0.35);
        pbFxPieceAt(ctx, PB_BX_FX.ring.violet[0], { x, y }, e * (0.35 + 0.35 * u), { ...pbFxToward(state.ang), alpha: 0.9 });
      });
    },
    onHit: () => {
      b.sfx('m8b_psy_hit', 0.8, target.x);
      pbLmBurst(b, target, { stops: PB_FK_STOPS.violet, count: 18, ring: 40 });
      if (b.rng.chance(0.1) && pbLmCanHit(target)) confuse(b, target); // (as the engine's)
    },
  });
}

/* ---------------------------------------------------------------------------------------------------------- Light Screen */

/** Fennekin's (patch 60), with a disc that breaks up in the end. */
const PB_BX_SCREEN = {
  braces: (user, i) => pbLsHold(user, 'MindGuard', Math.min(2, Math.floor(i / 6))),
  holds: (user, i) => pbLsHold(user, 'MindGuard', i > 38 ? 5 : 3 + (Math.floor(i / 6) % 2)),
  draw: (ctx, fx, at, k, u, flip) => {
    if (!PB_BX_FX.ready) return;
    const { whole: [disc], breaking } = PB_BX_FX.disc, size = k * 1.5, isWhole = u < 0.82;
    pbFxPieceAt(ctx, isWhole ? disc : breaking[0], at, isWhole ? size : size * (1 + (u - 0.82) * 2.5), { alpha: isWhole ? 0.62 : (1 - u) * 5, flip });
    if (!isWhole) return;
    // a gleam runs over it, within its edge
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(at.x, at.y, (disc.w / 2 - 1) * size, (disc.h / 2 - 1) * size, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    for (const [lag, width] of [[0, 5], [8, 2]]) {
      const x = at.x + (flip ? -1 : 1) * ((((u * 2.4) % 1) * 2 - 1) * 34 - lag) * size * 0.8;
      ctx.beginPath();
      ctx.moveTo(x + 8 * size, at.y - 20 * size);
      ctx.lineTo(x + (8 + width) * size, at.y - 20 * size);
      ctx.lineTo(x + (width - 8) * size, at.y + 20 * size);
      ctx.lineTo(x - 8 * size, at.y + 20 * size);
      ctx.fill();
    }
    ctx.restore();
  },
};

function* pbBxLightScreen(b, user, target, move, helpers) {
  yield* pbFkLightScreen(b, user, target, move, helpers, PB_BX_SCREEN);
}

/* ---------------------------------------------------------------------------------------------------------- Hidden Power */

/** The engine's (patch 11, pbHiddenPower), its orbs the sheet's bubbles. */
function* pbBxHiddenPower(b, user, target, move, { glow }) {
  const e = pbFkSize(user), COUNT = 6, GATHER = 30, RADIUS = 11 * e, spread = Math.max(20 * e, user.radius * 1.8);
  let gathered = 0, flown = 0;
  try {
    b.sfx('lc45i_psy_charge', 0.6, user.x, 1.2);
    // They circle it as it conducts them, then close in before it, and it pushes them off.
    yield* pbCmHurl(b, user, target, move, {
      from: (i) => {
        const { x, y } = pbLmBody(user), ahead = Math.min(1, Math.max(0, (i - 20) / 10));
        return { x: x + Math.cos(user.ang) * (user.radius + 6) * ahead, y: y - 2 * ahead };
      },
      gather: GATHER,
      radius: RADIUS,
      speed: 5.5,
      draw: (ctx, p, r, t, k) => {
        if (!PB_BX_FX.ready) return;
        const on = r / RADIUS, far = spread * on * (k > 0 ? 0.7 : Math.max(0.7, 1 - Math.max(0, gathered - 20) / 20));
        for (let n = 0; n < COUNT; n++) {
          const a = t * 0.18 + (n / COUNT) * Math.PI * 2, at = { x: p.x + Math.cos(a) * far, y: p.y + Math.sin(a) * far * 0.6 };
          glow(ctx, at.x, at.y, 13 * e * on, [255, 236, 170], 0.5);
          pbFxPieceAt(ctx, PB_BX_FX.orb.star[0], at, e * 0.5 * on);
        }
      },
      hit: { frac: 1, kb: 2, hitstop: 8, shake: 0.4, punch: 0.12 },
      onGather: (i) => {
        gathered = i;
        if (i < 25) pbLsHold(user, 'Conduct', Math.floor(i / 2));
        else pbLsHold(user, 'MindPush', 1);
        if (i === 27) b.sfx('m8b_psy_launch', 0.6, user.x, 1.2);
      },
      onFly: () => pbLsHold(user, 'MindPush', 2 + (Math.floor(flown++ / 4) % 5)),
      onHit: () => {
        const at = pbLmBody(target);
        b.sfx('lc45i_psy_hit', 0.8, target.x, 1.1);
        b.sfx('twinkle', 0.6, target.x, 1.2);
        pbBxBurst(b, 'orb.fireworks', at, { k: e, ticks: 5, grow: 0.25 });
        for (const side of [-1, 1]) pbBxBurst(b, 'orb.fireworks', { x: at.x + side * 20 * e, y: at.y - 14 * e }, { from: 1, k: e * 0.5, ticks: 6 });
      },
    });
    for (let i = 0; i < 12; i++) {
      if (i === 4) pbTfRest(user);
      yield;
    }
  } finally {
    user.freezeFrame = null;
  }
}

/* --------------------------------------------------------------------------------------------- acted out (PB_PK_ACTS, patch 56) */

/** What it does for each pose the engine's playing puts it in, as PB_PK_ACTS. */
const PB_BX_ACTS = {
  Flamethrower: [{ 0: ['FireTwirl', 0, 11, 2] }, null, null, { 0: ['StickAim', 0, 0] }],
  Psychic: [{ 0: ['ArmsWide', 0, 2, 3] }, null, { 0: ['ArmsWide', 3, 3], 8: ['ArmsWide', 4, 6, 5, true] }, { 0: ['MindPush', 1, 6, 4] }],
  'Solar Beam': [{ 0: ['TorchRaise', 0, 5, 4], 24: ['TorchRaise', 6, 7, 5, true] }, { 0: ['StickAim', 0, 0] }],
  'Sunny Day': [{ 0: ['Win', 4, 8, 5], 25: ['Win', 9, 10, 5, true] }], // (it turns to the viewer)
  'Grass Knot': [{ 0: ['StickPlant', 0, 0] }, null, { 0: ['StickPlant', 1, 2, 3], 6: ['StickPlant', 3, 5, 6, true] }],
  Agility: [{ 0: ['Pirouette', 0, 4, 3], 14: ['Sprint', 0, 5, 1, true] }],
  'Calm Mind': [{ 0: ['StickCalm', 0, 2, 5], 15: ['StickCalm', 3, 5, 8, true], 82: ['StickCalm', 6, 6] }],
}; // prettier-ignore

/** What the sheet adds to a move acted out so, at tick `i` of it. */
const PB_BX_ADDS = {
  Flamethrower: pbFkBreath('StickAim', pbBxTip),
  Psychic: (b, user, i) => {
    const e = pbFkSize(user), rng = b.vrng;
    if (i > 6 && i < 110) pbMtRim(user, PB_FK_VIOLET);
    // violet flames lick up round its feet, as it gathers its power
    if (i > 8 && i < 75) b.fx.add({ x: user.x + rng.range(-1, 1) * user.radius, y: user.y - user.z + rng.range(-1, 3), vx: 0, vy: -rng.range(0.4, 0.9), life: rng.int(10, 18), size: rng.range(2.4, 4) * e, size1: 0.6, stops: PB_FK_STOPS.violet, shape: 'px', pbFlame: 'purple', layer: 'ground' });
    if (user.anim !== 'MindPush' || user.animT) return; // (just put in it)
    // a wave of it leaves its hands
    const way = user.ang, { x, y } = pbLmBody(user);
    pbBxVisual(b, {
      layer: 'top',
      owner: 'arena',
      life: 14,
      draw: (ctx, t, age, { disc }) => {
        const far = user.radius + (6 + age * 7) * e;
        pbFxPieceAt(ctx, disc.wave[age < 4 ? 0 : 1], { x: x + Math.cos(way) * far, y: y + Math.sin(way) * far }, e * (0.6 + age * 0.04), { ...pbFxToward(way), alpha: (0.8 * (14 - age)) / 9 });
      },
    });
  },
};
pbFkActOut(PB_BX_LOOKS, PB_BX_ACTS, PB_BX_ADDS, 'StickAim');
