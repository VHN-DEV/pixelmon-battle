// Engine patch 91-typhlosion-moves: the moves Typhlosion strikes with up close (what each shows: prelude.js). Each keeps its move's own
// rules: the reach, the damage, the recoil, the burn, the stat that rises, and the clash of two who rush at each other.

/** How many times the sheet's size a burst is on the target: a big one gets a bigger one. */
const pbTyBig = (target) => Math.max(1, Math.min(1.8, target.bodyH / 40));

/** Fire bursting out of the target as it is struck the way `way` points, `size` strong, of the kind `fire` (PB_TY_FIRE). */
function pbTyFireStrikes(b, target, way, k, size = 1, fire = PB_TY_FIRE) {
  const at = pbLmBody(target);
  pbTyBurst(b, `wheel.${fire.wheel}`, at, { from: 4, k: Math.min(1.3, target.bodyH / 40) * k * size, ticks: 4, grow: 0.3, flip: Math.cos(way) < 0 });
  pbTyGroundFire(b, 'pillar.up', target.x, target.y + 2, k * size, { ticks: 4, flame: fire.flame });
  pbTfPuffs(b, at, way, Math.round(9 * size), { speed: 2.6, spread: 12, size: [1.8, 3.4], life: [12, 22], fire: fire.flame, stops: fire.stops });
  b.decals.scorch(target.x, target.y, 9 * size);
  b.sfx('hit_heavy', 0.6, target.x, 1.1);
  b.sfx('flame_start', 0.6, target.x, 1);
}

/** The comet of fire it flies in, the way `way` points. */
const pbTyDrawComet = (ctx, { comet }, at, k, way, t, alpha, draw) => draw(ctx, pbFxFrame(comet.flying, t, 4), at, k, { ...pbFxToward(way), alpha });

/* ----------------------------------------------------------------------------------------------------------- Flame Wheel */

function* pbTyFlameWheel(b, user, target, move, helpers) {
  const k = user.scale, side = pbTySide(user), fire = pbTyIsHisui(user) ? PB_TY_GHOST_FIRE : PB_TY_FIRE;
  yield* pbTfRush(b, user, target, move, helpers, {
    drawnWith: pbTyVisual,
    visual: {},
    runs: true,
    gather: 18,
    // it curls up, and fire whirls up round it as it begins to turn
    stand: (i) => {
      if (i === 0) {
        b.sfx('flame_start', 0.7, user.x, 1.2);
        b.sfx('whirl', 0.5, user.x, 1.1);
      }
      pbLsHold(user, 'BallRoll', i < 4 ? 0 : i < 8 ? 1 : 2 + (Math.floor(i / 2) % 3));
      pbLmInflow(b, pbTfMiddle(user), fire.stops, { near: 16, far: 34, size: [1, PB_FLAME_SPARK] });
    },
    rush: { speed: 7, ticks: 26, turn: 0.2, gap: 2 },
    fly: (i, { facing }) => {
      pbLsHold(user, 'BallRoll', 2 + (Math.floor(i / 2) % 3));
      user.z = 3 * Math.abs(Math.sin(i * 0.45)); // (it bounces along)
      pbTfPuffs(b, { x: user.x, y: user.y - 4 * k }, facing + Math.PI, 2, { speed: 1.6, spread: 7 * k, layer: 'ground', fire: fire.flame, stops: fire.stops });
      if (i % 2) return;
      b.decals.scorch(user.x, user.y + 1, 3);
      pbTyGroundFire(b, 'pillar.up', user.x, user.y + 1, k * 0.55, { ticks: 4, flip: i % 4 > 0, flame: fire.flame });
    },
    // (the wheel is drawn behind it: its middle is the body's place)
    behind: (ctx, t, { wheel }, { power, isFlying }) => {
      const at = pbTfMiddle(user), piece = wheel[fire.wheel][isFlying ? 3 + (Math.floor(t / 3) % 2) : Math.min(3, Math.floor(power * 4))];
      pbFxPieceAt(ctx, piece, at, k * (isFlying ? 0.95 : 0.8), { angle: side * t * 0.38, flip: side < 0, alpha: isFlying ? Math.min(1, power * 1.5) : 1 });
    },
    blow: { kb: 3.6, hitstop: 8, shake: 0.7, punch: 0.12, fx: 'fire', status: { s: 'brn', p: 0.1 } },
    strike: ({ facing }) => {
      pbTyFireStrikes(b, target, facing, k, 1, fire);
      helpers.slam(b, target.x, target.y, 0.8, { ang: facing, sfx: false, ringCol: '#ffd9a0' });
    },
    // it springs back off the target and uncurls
    away: { way: Math.PI, far: 34 },
    leave: (i) => pbLsHold(user, 'BallRoll', i < 5 ? 3 : i < 9 ? 5 : 6),
    after: () => {},
  });
}

/* ----------------------------------------------------------------------------------------------------------- Flare Blitz */

function* pbTyFlareBlitz(b, user, target, move, helpers) {
  const k = user.scale, GATHER = 30, LEAPS = 16, height = user.z;
  yield* pbTfRush(b, user, target, move, helpers, {
    drawnWith: pbTyVisual,
    visual: { pbFlame: 'fire' },
    gather: GATHER,
    // fire breaks out round it, and it leaps, turning over in a wheel of it
    stand: (i) => {
      if (i === 0) {
        b.sfx('fire_charge', 0.9, user.x, 0.95);
        b.sfx('st27pd2_flame_inhale', 0.6, user.x, 1.05);
      }
      if (i === LEAPS) {
        helpers.dust(b, user.x, user.y, 6, 1.2);
        b.sfx('st27pd2_flame_roar', 0.7, user.x, 1);
      }
      if (i < LEAPS) pbLsHold(user, 'CollarFlare', i < 5 ? 0 : 1 + (Math.floor(i / 4) % 2));
      else {
        pbLsHold(user, 'CurlFlip', [1, 2, 3, 2, 3][Math.min(4, Math.floor((i - LEAPS) / 3))]);
        user.scripted = true;
        user.z = height + 30 * k * pbLmEaseOut((i - LEAPS + 1) / (GATHER - LEAPS));
      }
      pbLmInflow(b, pbTfMiddle(user), PB_FIRE_EMBERS, { near: 18, far: 42, size: [1, PB_FLAME_SPARK] });
    },
    rush: { speed: 8.5, ticks: 40, turn: 0.22, gap: 4 },
    fly: (i, { facing }) => {
      pbLsHold(user, 'Pounce', 1 + (Math.floor(i / 4) % 2));
      pbTfPuffs(b, pbTfMiddle(user), facing + Math.PI, 2, { speed: 3, spread: 12 * k, size: [1.4, 3] });
      if (i % 2 === 0) b.decals.scorch(user.x, user.y + 1, 3);
    },
    behind: (ctx, t, fx, { power, isFlying, facing, drawFire }) => {
      const at = pbTfMiddle(user);
      if (isFlying) return pbTyDrawComet(ctx, fx, at, k * 1.15, facing, t, power, drawFire);
      if (power < LEAPS / GATHER) return pbTyDrawCrown(ctx, fx, user, power * 1.6, t);
      pbTfDrawFuel(ctx, at, k * 17 * power);
      pbFxPieceAt(ctx, fx.wheel.round[2 + (Math.floor(t / 3) % 3)], at, k * 0.85, { angle: pbTySide(user) * t * 0.35, flip: Math.cos(facing) < 0 });
    },
    blow: { kb: 6.8, hitstop: 17, shake: 1.35, punch: 0.34, fx: 'fire', launch: 3.4, burst: false, impact: true, status: { s: 'brn', p: 0.1 } },
    // the comet blows up on the target
    strike: ({ facing }) => {
      pbTyBurst(b, 'blast.round', pbLmBody(target), { from: 1, k: k * 1.25 * pbTyBig(target), ticks: 4, grow: 0.35 });
      pbTyFireStrikes(b, target, facing, k, 1.2);
      for (const side of [-1, 1]) pbTyGroundFire(b, 'pillar.up', target.x + side * (target.radius + 6), target.y + 1, k * 1.1, { ticks: 6, flip: side < 0 });
      helpers.slam(b, target.x, target.y, 1.5, { ang: facing, sfx: false, ringCol: '#ffd9a0' });
      pbLmBurst(b, target, { stops: PB_FIRE_EMBERS, count: 20, ring: 70, speed: [1.5, 5], size: [1.2, 1.6], shape: 'px' });
      b.flash([255, 200, 120], 0.26, 6);
      b.decals.scorch(target.x, target.y + 1, 18);
      b.sfx('explosion', 0.9, target.x);
      b.sfx('skull_impact', 1, target.x, 0.8);
    },
    away: { way: Math.PI, far: 30 },
    leave: (i) => pbLsHold(user, i < 7 ? 'CurlFlip' : 'UpLeap', i < 4 ? 2 : i < 7 ? 3 : 5),
    after(dealt) {
      pbTfRecoil(b, user, dealt);
      if (dealt) pbLsHold(user, 'Reeling', 0);
    },
  });
}

/* ---------------------------------------------------------------------------------------------------------- Flame Charge */

function* pbTyFlameCharge(b, user, target, move, helpers) {
  const k = user.scale;
  yield* pbTfRush(b, user, target, move, helpers, {
    drawnWith: pbTyVisual,
    visual: { pbFlame: 'fire' },
    runs: true,
    gather: 24,
    // it goes down on all fours in fire breaking out of the ground
    stand: (i) => {
      if (i === 0) {
        b.sfx('flame_start', 0.7, user.x, 0.9);
        b.sfx('fire_charge', 0.5, user.x, 0.85);
      }
      if (i < 12) pbLsHold(user, 'CollarFlare', i < 4 ? 0 : 1 + (Math.floor(i / 4) % 2));
      else pbLsHold(user, 'FlareSpin', i < 16 ? 0 : 1);
      pbLmInflow(b, pbTfMiddle(user), PB_FIRE_EMBERS, { near: 18, far: 36, size: [1, PB_FLAME_SPARK] });
    },
    rush: { speed: 6.8, ticks: 34, turn: 0.2, gap: 2 },
    fly: (i, { facing }) => {
      pbLsHold(user, 'FourRun', Math.floor(i / 2) % 4);
      const at = pbTfMiddle(user);
      pbTfPuffs(b, { x: at.x - Math.cos(facing) * 24 * k, y: at.y - Math.sin(facing) * 24 * k }, facing + Math.PI, 2, { spread: 9 * k, layer: 'ground' });
      if (i % 2) return;
      b.decals.scorch(user.x, user.y + 1, 2.4);
      pbTyGroundFire(b, 'pillar.up', user.x, user.y + 1, k * 0.6, { ticks: 5, flip: i % 4 > 0 });
    },
    behind: (ctx, t, fx, { power, isFlying, facing, drawFire }) => {
      if (isFlying) pbTyDrawComet(ctx, fx, pbTfMiddle(user), k * 0.92, facing, t, power, drawFire);
      else pbTyDrawCrown(ctx, fx, user, power, t);
    },
    blow: { kb: 4.5, hitstop: 11, shake: 0.85, punch: 0.16, fx: 'fire' },
    strike: ({ facing }) => {
      pbTyFireStrikes(b, target, facing, k);
      helpers.slam(b, target.x, target.y, 0.95, { ang: facing, sfx: false, ringCol: '#ffd9a0' });
    },
    leave: (i) => pbLsHold(user, 'CurlFlip', i < 4 ? 2 : i < 8 ? 3 : 4),
    after: () => pbFkChargeSpeeds(b, user),
  });
}

/* ------------------------------------------------------------------------------- Focus Punch, Dynamic Punch, Fire Punch */

/** Where its fist is: held back behind it in PalmSwing's first frame, before it in the others. */
const pbTyFist = (f) => (f.anim === 'PalmSwing' && !f.freezeFrame ? { x: f.x - pbTySide(f) * 13 * f.scale, y: f.y - f.z - 21 * f.scale } : f.pt('rh'));

/**
 * A straight punch, light gathering in its fist first.
 * @param {{gather: number, isFocus?: boolean, blow: object, strike?: () => void}} how  isFocus: its light is white, and a blow that strikes it
 *   while it gathers breaks it off; else its fist burns. blow: b.hit's options of this move; strike: what else happens as it lands
 */
function* pbTyPunches(b, user, target, move, helpers, { gather: GATHER, isFocus = false, blow, strike = () => {} }) {
  const k = user.scale, stops = isFocus ? PB_TF_STOPS.wind : PB_FIRE_EMBERS, glowing = isFocus ? [255, 236, 200] : PB_FIRE_GLOW, began = b.tick;
  const fist = { power: 0 }, light = isFocus ? PB_STRIKE.steel : PB_STRIKE.gold;
  let swungAt = null, facing = pbLmAngle(user, target);
  const visual = pbTyVisual(b, {
    layer: 'top',
    pbFlame: isFocus ? false : 'fire',
    draw: (ctx, t, age, fx) => {
      if (user.hidden || fist.power <= 0.02) return;
      const at = pbTyFist(user);
      helpers.glow(ctx, at.x, at.y, 26 * k * fist.power, glowing, 0.8);
      if (!isFocus) pbTfDrawFuel(ctx, at, k * 8 * fist.power);
      else pbDrawGlint(ctx, at.x, at.y, (9 + 3 * Math.sin(t * 0.8)) * k * fist.power, light);
      // rings of light close in on it
      if (swungAt === null && !user.melee)
        for (const n of [0, 0.5]) {
          const u = (age / 14 + n) % 1;
          ctx.strokeStyle = pbLmRgba(isFocus ? [255, 255, 255] : [255, 214, 130], 0.9 * u);
          ctx.lineWidth = 2 * k;
          ctx.beginPath();
          ctx.arc(at.x, at.y, (4 + 16 * (1 - u)) * k, 0, Math.PI * 2);
          ctx.stroke();
        }
      const arc = swungAt !== null && fx.fist.arc[Math.floor((b.tick - swungAt) / 4)];
      if (arc) pbFxPieceAt(ctx, arc, { x: user.x + pbTySide(user) * 2 * k, y: user.y - user.z - 20 * k }, k, { flip: pbTySide(user) < 0 });
    },
  });
  try {
    b.sfx('skull_charge', 0.7, user.x, isFocus ? 0.7 : 0.55);
    b.sfx('fire_charge', isFocus ? 0.4 : 0.8, user.x, isFocus ? 1.3 : 0.9);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.2);
      if (isFocus && (user.lastHitAt ?? -1) >= began) {
        // (the engine's rule: struck, it loses its focus, and staggers)
        fist.power = 0;
        pbLmSay(b, user, `${user.name} LOST ITS FOCUS!`, '#ffb070');
        b.sfx('shatter', 0.5, user.x, 1.1);
        for (let n = 0; n < 22; n++) {
          pbLsHold(user, 'Reeling', n < 11 ? 0 : 1);
          yield;
        }
        user.stagger = 18;
        return;
      }
      pbLsHold(user, 'PalmSwing', 0);
      fist.power = pbLmChargeGrowth(i, GATHER);
      pbLmInflow(b, pbTyFist(user), stops, { near: 12, far: 32, size: [1, 2] });
      if (i === GATHER - 6) b.glint?.(user);
      b.dimT = 0.25 * fist.power;
      yield;
    }
    yield* pbTfRush(b, user, target, move, helpers, {
      drawnWith: pbTyVisual,
      visual: {},
      runs: true,
      sounds: ['og11_dark_whoosh', 'wind_loop'],
      gather: 1,
      stand: () => {},
      rush: { speed: 7.5, ticks: 24, turn: 0.3, gap: 5 },
      fly: (i, { facing: way }) => {
        pbLsHold(user, 'PalmSwing', 0);
        user.afterimage(isFocus ? [255, 240, 214] : [255, 150, 60], 7, { tintA: 0.7, alpha0: 0.35 });
        if (i % 2 === 0) helpers.dust(b, user.x, user.y, 1, 0.8);
        if (!isFocus) pbTfPuffs(b, pbTyFist(user), way + Math.PI, 2, { speed: 1.4, spread: 4 });
      },
      behind: () => {},
      blow: { frac: move.rkPerUse ?? 1, burst: false, impact: true, ...blow },
      strike: ({ facing: way }) => {
        const at = pbLmBody(target);
        pbStrikeBurst(b, at.x, at.y, 36 * k * pbTyBig(target), light);
        helpers.slam(b, target.x, target.y, 1.2, { ang: way, sfx: false, ringCol: isFocus ? '#ffffff' : '#ffd9a0' });
        b.sfx('skull_impact', 0.9, target.x, 0.8);
        if (!isFocus) pbTfPuffs(b, at, way, 12, { speed: 2.8, spread: 12, size: [1.8, 3.4], life: [12, 22] });
        strike(at);
      },
      away: { way: Math.PI, far: 6 },
      leave(i) {
        swungAt ??= b.tick;
        fist.power = Math.max(0, 1 - i / 9);
        pbLsHold(user, 'PalmSwing', i < 3 ? 1 : i < 9 ? 2 : 3);
      },
      after: () => {},
    });
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}

function* pbTyFocusPunch(b, user, target, move, helpers) {
  yield* pbTyPunches(b, user, target, move, helpers, {
    gather: 46,
    isFocus: true,
    blow: { kb: 6.5, launch: 3.2, hitstop: 16, shake: 1.4, punch: 0.32, fx: 'fight' },
    strike(at) {
      pbLmSparks(b, at, PB_TF_STOPS.wind, 22, [2, 6]);
      for (let n = 0; n < 4; n++) b.decals.crack(target.x, target.y + 2, b.vrng.range(8, 16), b.vrng.range(0, Math.PI * 2));
      b.flash([255, 244, 220], 0.2, 6);
      b.sfx('m8sc_focus_hit', 1, target.x, 0.9);
    },
  });
}

function* pbTyDynamicPunch(b, user, target, move, helpers) {
  yield* pbTyPunches(b, user, target, move, helpers, {
    gather: 34,
    blow: { kb: 3.8, hitstop: 16, shake: 1.3, punch: 0.32, fx: 'fight' },
    strike(at) {
      pbTyBurst(b, 'blast.round', at, { from: 1, k: user.scale * pbTyBig(target), ticks: 4, grow: 0.3 });
      b.flash([255, 210, 150], 0.18, 5);
      b.sfx('explosion', 0.9, target.x, 0.9);
      if (target.hp > 0) helpers.confuse(b, target);
    },
  });
}

function* pbTyFirePunch(b, user, target, move, helpers) {
  yield* pbTyPunches(b, user, target, move, helpers, {
    gather: 16,
    blow: { kb: 4, launch: 1.4, hitstop: 12, shake: 0.9, punch: 0.2, fx: 'fire', status: { s: 'brn', p: 0.1 } },
    strike() {
      for (const side of [-1, 1]) pbTyGroundFire(b, 'pillar.up', target.x + side * 7, target.y + 1, user.scale * 1.1, { ticks: 5, flip: side < 0 });
      b.decals.scorch(target.x, target.y, 8);
      b.sfx('flame_start', 0.7, target.x, 1);
    },
  });
}
