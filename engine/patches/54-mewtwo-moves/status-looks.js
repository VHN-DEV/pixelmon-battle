// Engine patch 54-mewtwo-moves: Mewtwo's looks of its moves that strike no blow (what each shows: prelude.js). Each keeps what its move
// does and when a computer player uses it.

/* ----------------------------------------------------------------------------------------- Barrier, Reflect, Light Screen */

/**
 * Mewtwo calls up a shield of light with its outstretched hand.
 * @param {object} shield
 * @param {string} shield.part  the atlas's shield: its colour
 * @param {number[]} shield.rgb  its glow
 * @param {number} shield.size  how many times the sheet's
 * @param {() => {x: number, y: number}} shield.place  its middle
 * @param {() => void} shield.done  what it does, once it stands
 */
function* pbMtRaiseShield(b, user, target, { glow }, { part, rgb, size, place, done }) {
  const k = pbMtScale(user) * size, STANDS = 34, stops = [[0, [255, 255, 255], 1], [0.4, rgb, 1], [1, rgb, 0]];
  let since = null, power = 0, facing = pbLmAngle(user, target);
  const vis = pbMtVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, fx) => {
      if (user.hidden) return;
      const hand = pbMtHand(user);
      if (power > 0.02) glow(ctx, hand.x, hand.y, 18 * pbMtScale(user) * power, rgb, 0.6);
      if (since === null) return;
      // it opens in a flash, stands, and breaks up
      const on = b.tick - since, frames = fx.shield[part], at = place(facing);
      const frame = on < 6 ? Math.floor(on / 3) : on < STANDS ? 2 + (Math.floor(on / 6) % 2) : Math.min(5, 4 + Math.floor((on - STANDS) / 5));
      if (on >= STANDS + 10) return;
      glow(ctx, at.x, at.y, 26 * k, rgb, on < STANDS ? 0.3 : 0.1);
      pbFxPieceAt(ctx, frames[frame], at, k * (0.5 + 0.5 * pbLmEaseOut(Math.min(1, (on + 1) / 8))), { flip: Math.cos(facing) < 0 });
    },
  });
  try {
    b.sfx('psy_loop', 0.5, user.x, 1.1);
    for (let i = 0; i < 16; i++) {
      pbMtHold(user, 'PalmThrust', i < 12 ? 0 : 2);
      if (target !== user) facing = pbLmTurnTo(user, target, facing, 0.25);
      power = pbLmChargeGrowth(i, 16);
      pbLmInflow(b, pbMtHand(user), stops, { near: 10, far: 26 });
      yield;
    }
    since = b.tick;
    b.sfx('m8b_psy_form', 0.7, user.x, 1.1);
    b.sfx('shell_hit', 0.5, user.x, 1.2);
    for (let i = 0; i < STANDS + 10; i++) {
      pbMtHold(user, 'PalmThrust', i < 2 ? 3 : i < STANDS ? 4 + (Math.floor(i / 8) % 2) : 6);
      power = Math.max(0, 1 - i / 12);
      if (i === 8) {
        pbLmSparks(b, place(facing), stops, 14, [1.5, 3.5]);
        done();
      }
      yield;
    }
    pbLmReleaseShot(user);
    for (let i = 0; i < 6; i++) yield;
  } finally {
    vis.dead = true;
    user.freezeFrame = null;
  }
}

/** Barrier: the shield closes round Mewtwo. */
function* pbMtBarrier(b, user, target, move, helpers) {
  yield* pbMtRaiseShield(b, user, target, helpers, {
    part: 'violet',
    rgb: [180, 120, 255],
    size: 1.9,
    place: () => pbLmBody(user),
    done: () => {
      b.sfx('buff', 0.8, user.x);
      pbLmStage(b, user, 'def', 2, 'DEFENSE');
    },
  });
}

/** Reflect or Light Screen: the shield stands before its hand, then guards the whole side (`kind`: the engine's screen). */
function* pbMtRaiseScreen(b, user, target, helpers, kind, { part, rgb, text, color }) {
  yield* pbMtRaiseShield(b, user, target, helpers, {
    part,
    rgb,
    size: 1.6,
    place: (facing) => {
      const c = pbLmBody(user), ahead = user.radius + 14 * pbMtScale(user);
      return { x: c.x + Math.cos(facing) * ahead, y: c.y + Math.sin(facing) * ahead * 0.6 };
    },
    done: () => {
      const at = pbLmBody(user);
      helpers.screen(b, user, kind);
      b.text(at.x, at.y - 40, text, { kind: 'status', color, life: 70 });
      b.sfx('buff', 0.7, user.x);
    },
  });
}

function* pbMtReflect(b, user, target, move, helpers) {
  yield* pbMtRaiseScreen(b, user, target, helpers, 'reflect', { part: 'gold', rgb: [255, 200, 120], text: 'REFLECT RAISED PHYSICAL DEFENSE!', color: '#ffd9a0' });
}

function* pbMtLightScreen(b, user, target, move, helpers) {
  yield* pbMtRaiseScreen(b, user, target, helpers, 'light', { part: 'hexagons', rgb: [150, 220, 255], text: 'LIGHT SCREEN RAISED SP. DEF!', color: '#bfe8ff' });
}

/* --------------------------------------------------------------------------------------------------------------- Recover */

/** Half of fighter `f`'s health is back. Returns the middle of its body. */
function pbMtHeal(b, f) {
  const healed = Math.min(f.maxHp - f.hp, Math.round(f.maxHp * 0.5)), at = f.pt('center');
  f.hp += healed;
  f.hpChip = f.hp;
  b.heals = (b.heals || 0) + 1;
  b.text(at.x, at.y - 20, `+${healed}`, { kind: 'dmg', big: true, life: 50, color: '#7aff8a' });
  b.text(at.x, at.y - 40, 'HP RESTORED!', { kind: 'status', color: '#9aff9a', life: 60 });
  b.sfx('heal', 0.9, f.x);
  return at;
}

const PB_MT_HEAL = { rgb: [130, 255, 190], stops: [[0, [255, 255, 255], 1], [0.4, [150, 255, 200], 1], [1, [40, 200, 140], 0]] };

function* pbMtRecover(b, user, target, move, { glow }) {
  const rng = b.vrng, k = pbMtScale(user), cocoon = { on: 0 };
  user.recoverUses9 = (user.recoverUses9 || 0) + 1; // (a computer player uses it once a battle: the engine's rule)
  const vis = pbMtVisual(b, {
    layer: 'depth',
    y: () => user.y - 0.7,
    draw: (ctx, t) => {
      const c = user.pt('center'); // (curled up, it is drawn higher than it stands)
      if (!user.hidden) glow(ctx, c.x, c.y, user.bodyH * (1.15 + 0.08 * Math.sin(t * 0.2)) * cocoon.on, PB_MT_HEAL.rgb, 0.75 * cocoon.on);
    },
  });
  try {
    // It curls up and floats, wrapped in light, its wounds closing...
    b.sfx('heal', 0.4, user.x, 0.6);
    b.sfx('psy_loop', 0.4, user.x, 1.2);
    for (let i = 0; i < 64; i++) {
      pbMtHold(user, 'CurlFloat', i < 5 ? 0 : i < 56 ? 1 + (Math.floor(i / 6) % 6) : 7);
      cocoon.on = Math.min(1, (i + 1) / 14, (64 - i) / 10);
      user.z = pbLmLerp(user.z, 7 + 2 * Math.sin(i * 0.15), 0.1);
      user.vz = 0;
      if (i > 5 && i < 58) pbMtRim(user, PB_MT_HEAL.rgb);
      if (i % 2 === 0) {
        const a = rng.range(0, Math.PI * 2);
        b.fx.add({ x: user.x + Math.cos(a) * user.radius * 1.4, y: user.y + Math.sin(a) * user.radius * 0.6, z: user.z, vz: rng.range(0.6, 1.4), life: rng.int(20, 32), size: rng.range(1.4, 2.4), size1: 0, stops: PB_MT_HEAL.stops, shape: 'px', glow: 0.8 });
      }
      if (i === 34) {
        // ...and half of its health is back.
        const at = pbMtHeal(b, user);
        pbMtBurst(b, 'star.eight', at, { k: k * 2, ticks: 5, grow: 0.3 });
        pbLmBurst(b, user, { stops: PB_MT_HEAL.stops, count: 18, ring: 46, speed: [0.8, 2.4] });
      }
      yield;
    }
    pbLmReleaseShot(user);
    for (let i = 0; i < 6; i++) yield;
  } finally {
    vis.dead = true;
    user.freezeFrame = null;
  }
}

/* ------------------------------------------------------------------------------------------------------------- Calm Mind */

function* pbMtCalmMind(b, user, target) {
  const k = pbMtScale(user), LASTS = 60;
  let on = -1;
  // the sheet's aura rises behind it off the ground, sways, and scatters
  const vis = pbMtVisual(b, {
    layer: 'depth',
    y: () => user.y - 0.7,
    draw: (ctx, t, age, fx) => {
      if (on < 0 || user.hidden) return;
      const frame = on < 8 ? Math.floor(on / 4) : on < LASTS - 14 ? 2 + (Math.floor(on / 6) % 2) : 4;
      pbFxPieceAt(ctx, fx.aura.pink[frame], { x: user.x, y: user.y - user.z + 3 * k }, k * 1.15, { alpha: Math.min(0.9, (LASTS - 6 - on) / 10) });
    },
  });
  try {
    // It shuts out everything round it...
    if (target !== user && pbLmCanHit(target)) user.face(pbLmAngle(user, target));
    b.sfx('psy_loop', 0.5, user.x, 0.8);
    for (let i = 0; i < LASTS; i++) {
      pbMtHold(user, 'PsyFlare', i < 8 ? 0 : i < LASTS - 8 ? 1 + (Math.floor(i / 5) % 4) : 5);
      on = i - 6;
      if (i === 6) b.sfx('dbk_psy_lift', 0.6, user.x, 1.1);
      if (i > 6 && i < 40) pbLmInflow(b, pbLmBody(user), PB_MT_STOPS.pink, { near: 26, far: 50 });
      // ...and its mind clears.
      if (i === 34) {
        pbMtEyes(b, user);
        b.sfx('buff', 0.8, user.x);
        pbMtRing(b, user, k * 1.2);
        pbLmStage(b, user, 'spa', 1, 'SP. ATK');
        pbLmStage(b, user, 'spd', 1, 'SP. DEF');
      }
      yield;
    }
    pbLmReleaseShot(user);
    for (let i = 0; i < 6; i++) yield;
  } finally {
    vis.dead = true;
    user.freezeFrame = null;
  }
}
