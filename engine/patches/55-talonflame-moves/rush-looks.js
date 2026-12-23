// Engine patch 55-talonflame-moves: the moves Talonflame strikes with by flying into the target (what each shows: prelude.js). Each
// keeps its move's own rules: the reach, the damage, the recoil, the burn, the stat that rises, and the clash of two who rush at each
// other.

/**
 * A rush: its power gathers, it shoots at the target, strikes, and comes away from it.
 * @param {{clash: Function}} helpers  clash: left out for a move that wins over another's rush
 * @param {object} look  what of it is this move's own; `state` is { power: 0..1 how strongly it burns, facing: the way it flies, isFlying,
 *   drawFire: what draws the pieces of its fire }
 * @param {number} look.gather  how many ticks its power gathers
 * @param {(i: number, state: object) => void} look.stand  each of those ticks
 * @param {{speed: number, ticks: number, turn: number, gap: number}} look.rush  pbLmChargeAt's
 * @param {(i: number, state: object) => void} look.fly  each tick of the rush
 * @param {boolean} [look.runs]  it runs over the ground: not up to the height of the target's body
 * @param {[string, string]} [look.sounds]  as it shoots off, and all the way
 * @param {number} [look.stagger]  how many ticks it staggers if it runs into nothing
 * @param {Function} [look.drawnWith]  what draws with the atlas of its effects (pbFxDrawnWith's visual), if they are not Talonflame's
 * @param {object} look.visual  what its drawing has besides: the fire it burns as (patch 34)
 * @param {(ctx, t: number, fx: object, state: object) => void} look.behind  what is drawn behind it
 * @param {(ctx, t: number, fx: object, state: object) => void} [look.over]  ... and over it
 * @param {object} look.blow  b.hit's options
 * @param {(state: object) => void} look.strike  what breaks out as the blow lands
 * @param {(i: number) => void} look.leave  each of the 12 ticks it comes away in
 * @param {{way: number, far: number}} [look.away]  which way it does, off the way it came, and how far
 * @param {(dealt: number) => void} look.after  once it has
 */
function* pbTfRush(b, user, target, move, { clash }, look) {
  const state = { power: 0, facing: pbLmAngle(user, target), isFlying: false, drawFire: pbFxPieceAt }, height = user.z, sound = `tf${user.side}`;
  const draw = (part) => (ctx, t, age, fx) => state.power > 0.02 && !user.hidden && part(ctx, t, fx, state);
  const { drawnWith = pbTfVisual, sounds = ['og11_jet', 'flame_loop'] } = look;
  const visuals = [drawnWith(b, { layer: 'depth', y: () => user.y - 0.6, ...look.visual, draw: draw(look.behind) })];
  if (look.over) visuals.push(drawnWith(b, { layer: 'top', ...look.visual, draw: draw(look.over) }));
  let dealt = 0;
  try {
    for (let i = 0; i < look.gather; i++) {
      state.facing = pbLmTurnTo(user, target, state.facing, 0.25);
      state.power = pbLmChargeGrowth(i, look.gather);
      look.stand(i, state);
      yield;
    }
    Object.assign(user, { scripted: true, ghost: true, melee: true });
    state.isFlying = true;
    b.threat(user, target, 'dash');
    b.sfx(sounds[0], 0.6, user.x, 0.9);
    b.loopStart?.(sound, sounds[1], 0.5, user.x);
    const hasReached = yield* pbLmChargeAt(b, user, target, state, {
      ...look.rush,
      onStep: (i) => {
        if (!look.runs) user.z = pbLmLerp(user.z, Math.max(5, target.bodyH * 0.4), 0.15);
        look.fly(i, state);
      },
    });
    b.loopStop?.(sound);
    if (clash && hasReached && target.melee && target.action) clash(b, user, target);
    else {
      dealt = (hasReached && b.hit(user, target, move, { frac: 1, kbAng: state.facing, ...look.blow })) || 0;
      if (dealt) look.strike(state);
      else if (!hasReached) {
        b.miss(target, move);
        user.stagger = look.stagger ?? user.stagger;
      }
    }
    user.melee = false;
    state.drawFire = pbFxFireAt; // (it burns out: faded, the sheet's yellow looks green)
    const { way, far } = look.away || { way: Math.PI, far: 26 };
    for (let i = 0, left = far; i < 12; i++) {
      const step = left * 0.22;
      left -= step;
      pbLmStep(b, user, state.facing + way, step);
      user.z = pbLmLerp(user.z, height + 4, 0.2);
      state.power = Math.max(0, 1 - i / 8);
      look.leave(i);
      yield;
    }
    look.after(dealt);
    for (let i = 0; i < 8; i++) {
      user.z = pbLmLerp(user.z, height, 0.3);
      yield;
    }
    pbTfRest(user);
  } finally {
    for (const visual of visuals) visual.dead = true;
    b.loopStop?.(sound);
    Object.assign(user, { scripted: false, ghost: false, melee: false, freezeFrame: null, tilt: 0 });
  }
}

/* ---------------------------------------------------------------------------------------------------------- Flame Charge */

function* pbTfFlameCharge(b, user, target, move, helpers) {
  const k = user.scale;
  yield* pbTfRush(b, user, target, move, helpers, {
    visual: { pbFlame: 'fire' },
    gather: 24,
    stand: (i) => {
      if (i === 0) {
        b.sfx('flame_start', 0.7, user.x, 0.85);
        b.sfx('fire_charge', 0.5, user.x, 0.8);
      }
      pbTfHold(user, ['BraveDive', i < 14 && i % 8 < 4 ? 3 : 0], ['FlameRush', Math.min(3, Math.floor(i / 6))]);
      pbLmInflow(b, pbTfMiddle(user), PB_FIRE_EMBERS, { near: 18, far: 36, size: [1, PB_FLAME_SPARK] });
    },
    rush: { speed: 6.5, ticks: 34, turn: 0.2, gap: 2 },
    fly: (i, { facing }) => {
      pbLsHold(user, 'FlameRush', 4 + (Math.floor(i / 3) % 3));
      const at = pbTfMiddle(user);
      pbTfPuffs(b, { x: at.x - Math.cos(facing) * 20 * k, y: at.y - Math.sin(facing) * 20 * k }, facing + Math.PI, 1, { layer: 'ground' });
      // what it flies over catches fire
      if (i % 2) return;
      b.decals.scorch(user.x, user.y + 1, 2.4);
      pbTfGroundFire(b, user.x, user.y, k * 0.8);
    },
    behind: (ctx, t, fx, { power, facing, isFlying, drawFire }) => {
      if (isFlying) return pbTfDrawCloak(ctx, fx, user, facing, t, { alpha: power, draw: drawFire });
      // balls of fire whirl in on it, run together, and it catches fire
      const step = power < 0.4 ? 0 : Math.min(3, Math.floor(power * 4)), apart = step ? 0 : 1 - power / 0.4;
      const { flip, angle } = pbFxToward(facing);
      pbFxFireAt(ctx, fx.gather.light[step], pbTfMiddle(user), k * (1.4 + 0.25 * step + 1.6 * apart), { flip, angle: angle + 3 * apart });
    },
    blow: { kb: 4.5, hitstop: 11, shake: 0.85, punch: 0.16, fx: 'fire' },
    strike: ({ facing }) => {
      const at = pbLmBody(target);
      // the blaze is thrown on past the target, the way it came
      pbTfFireBurst(b, { x: at.x, y: at.y + target.bodyH * 0.3 }, k * 1.3, facing);
      pbTfPuffs(b, at, facing, 12, { speed: 2, spread: 12, life: [16, 28] });
      helpers.slam(b, target.x, target.y, 0.95, { ang: facing, sfx: false, ringCol: '#ffd9a0' });
      b.decals.scorch(target.x, target.y, 9);
      b.sfx('hit_heavy', 0.6, target.x, 1.1);
      b.sfx('flame_start', 0.5, target.x, 1.1);
    },
    leave: (i) => pbTfHold(user, ['BraveDive', i < 6 ? 2 : 3], ['FlameRush', i < 6 ? 7 : 8]),
    after: () => {
      if (user.fainted) return;
      b.changeStage(user, 'spe', 1);
      pbLmSay(b, user, 'SPEED ROSE!', '#ffb36b');
      b.sfx('fire_charge', 0.5, user.x, 1.1);
      pbLmSparks(b, pbTfMiddle(user), PB_FIRE_EMBERS, 10, [1, 2.4]);
    },
  });
}

/* ----------------------------------------------------------------------------------------------------------- Flare Blitz */

function* pbTfFlareBlitz(b, user, target, move, helpers) {
  const k = user.scale;
  /** It rolls over and over like a drill. */
  const roll = (i) => pbLsHold(user, 'BarrelRoll', 1 + (Math.floor(i / 2) % 4));
  const drawBird = (ctx, t, { bird }, { power, facing, drawFire }, alpha) =>
    drawFire(ctx, pbFxFrame(bird.fire, t, 3), pbTfMiddle(user), k * (0.8 + 0.4 * power), { ...pbFxToward(facing), alpha: alpha * power });
  yield* pbTfRush(b, user, target, move, helpers, {
    visual: { pbFlame: 'fire' },
    gather: 24,
    stand: (i) => {
      if (i === 0) {
        b.sfx('fire_charge', 0.9, user.x, 1);
        b.sfx('flame_start', 0.5, user.x, 1.3);
      }
      if (i < 14) pbLsHold(user, 'BarrelRoll', i < 5 ? 7 : i < 10 ? 6 : 0);
      else roll(i);
      pbLmInflow(b, pbTfMiddle(user), PB_FIRE_EMBERS, { near: 18, far: 40, size: [1, PB_FLAME_SPARK] });
    },
    rush: { speed: 8, ticks: 44, turn: 0.22, gap: 4 },
    fly: (i, { facing }) => {
      roll(i);
      pbTfPuffs(b, pbTfMiddle(user), facing + Math.PI, 2, { speed: 3, spread: 14, size: [1, PB_FLAME_SPARK] });
      if (i % 2 === 0) b.decals.scorch(user.x, user.y + 1, 3);
    },
    behind: (ctx, t, fx, state) => {
      // it catches fire, and the fire takes the shape of a bird
      if (!state.isFlying) pbTfDrawFuel(ctx, pbTfMiddle(user), k * (19 + 7 * state.power));
      if (state.power > 0.6 || state.isFlying) drawBird(ctx, t, fx, state, 1);
    },
    over: (ctx, t, fx, state) => state.isFlying && drawBird(ctx, t, fx, state, 0.45),
    blow: { kb: 6.5, hitstop: 16, shake: 1.1, punch: 0.25, fx: 'fire', launch: 3, status: { s: 'brn', p: 0.1 } },
    strike: ({ facing }) => {
      pbTfBurst(b, 'blast.fire', { x: target.x, y: target.y + 3 }, { from: 2, k: k * 0.9, ticks: 3 });
      helpers.slam(b, target.x, target.y, 1.5, { ang: facing, sfx: false, ringCol: '#ffd9a0' });
      pbLmBurst(b, target, { stops: PB_FIRE_EMBERS, count: 20, ring: 70, speed: [1.5, 5], size: [1.2, 1.6], shape: 'px' });
      b.flash([255, 180, 90], 0.3, 7);
      b.decals.scorch(target.x, target.y + 1, 18);
      b.sfx('explosion', 0.9, target.x);
      b.sfx('skull_impact', 0.9, target.x, 0.8);
    },
    leave: (i) => pbLsHold(user, 'BarrelRoll', 5 + Math.min(4, Math.floor(i / 3))),
    after: (dealt) => pbTfRecoil(b, user, dealt),
  });
}

/* ------------------------------------------------------------------------------------------------------------ Steel Wing */

function* pbTfSteelWing(b, user, target, move, helpers) {
  const k = user.scale, GATHER = 24;
  const isChop = user.forceVariant ? user.forceVariant === 'chop' : b.rng.next() < 0.45; // it comes down from above, or cuts past level
  user.forceVariant = null;
  if (b.callouts?.[user.side]) b.callouts[user.side].variant = isChop ? 'chop' : 'pass';
  const height = user.z, steel = { gleam: 0 };
  /** Its white wing, drawn back. */
  const wing = () => {
    const { x, y } = pbTfMiddle(user);
    return { x: x - (Math.cos(user.ang) < 0 ? -1 : 1) * 11 * k, y: y - 5 * k };
  };
  yield* pbTfRush(b, user, target, move, helpers, {
    visual: {},
    gather: GATHER,
    stand: (i) => {
      if (i === 0) b.sfx('wing_flap', 0.6, user.x, 0.9);
      if (i === 6) {
        b.sfx('blade', 0.8, user.x, 0.9);
        b.sfx('shell_hit', 0.45, user.x, 1.2);
      }
      pbLsHold(user, i < 6 ? 'BraveDive' : 'SteelSpin', i < 6 ? 3 : 0);
      if (i >= 6) steel.gleam = Math.sin((Math.PI * (i - 6)) / (GATHER - 7));
      if (!isChop) return;
      user.scripted = true;
      user.z = height + 38 * pbLmEaseOut((i + 1) / GATHER);
    },
    rush: { speed: 7.5, ticks: 34, turn: isChop ? 0.12 : 0.05, gap: 2 },
    fly: () => {
      const near = pbLmDistance(user, target) - user.radius - target.radius;
      pbLsHold(user, 'SteelSpin', near > 26 ? 0 : near > 12 ? 1 : 2);
      user.afterimage([215, 225, 245], 7, { tintA: 0.5, alpha0: 0.35 });
    },
    behind: () => {},
    over: (ctx, t, fx, { isFlying, facing }) => {
      const { x, y } = wing();
      if (isFlying) pbDrawStreak(ctx, x, y, facing, 44 * k, 13 * k, PB_STRIKE.steel, t);
      else pbDrawGlint(ctx, x, y, 15 * k * steel.gleam, PB_STRIKE.steel);
    },
    blow: { kb: 4, hitstop: 13, shake: 0.8, punch: 0.18, fx: 'spark', launch: isChop ? 2.5 : 0 },
    strike: ({ facing }) => {
      const at = pbLmBody(target), side = Math.cos(facing) < 0 ? -1 : 1, radius = target.radius + 24 * k;
      pbLsHold(user, 'SteelSpin', 3);
      // chopped down from above, or swept round
      if (isChop) pbSteelSwing(b, at.x - side * 6, at.y, radius, facing - side * 2.3, side * 2.6);
      else pbSteelSwing(b, at.x, at.y, radius, facing - side * 2, side * 4, 0.5);
      pbSteelStrikes(b, at.x, at.y);
      if (isChop) helpers.slam(b, target.x, target.y, 0.8, { ang: facing, sfx: false });
      b.sfx('blade', 1, target.x, 1.1);
      b.sfx('shell_hit', 0.8, target.x);
      if (!b.rng.chance(0.1)) return;
      b.changeStage(user, 'def', 1);
      pbLmSay(b, user, 'DEFENSE ROSE!', '#bfe8ff');
      b.sfx('buff', 0.6, user.x);
    },
    // it flies on past it
    away: { way: 0, far: 60 },
    leave: (i) => pbLsHold(user, 'SteelSpin', i < 3 ? 3 : i < 6 ? 4 : i < 9 ? 5 : 6),
    after: () => {},
  });
}

/* ---------------------------------------------------------------------------------------------------------- Temper Flare */

function* pbTfTemperFlare(b, user, target, move, { slam }) {
  const k = user.scale, STAMP = 13, isFurious = !!(b.rk ? user.rkPrevFailed : user.gf55tuskMiss), stamps = isFurious ? 4 : 3, much = isFurious ? 1.35 : 1;
  let hasLanded = false;
  if (isFurious) pbLmSay(b, user, "IT'S FURIOUS! DOUBLE POWER!", '#ffa04a');
  try {
    yield* pbTfRush(b, user, target, move, {}, {
      visual: { pbFlame: 'fire' },
      gather: STAMP * stamps,
      // it alights and scrapes the ground with its talons, harder each time: fire shoots up behind it
      stand: (i) => {
        const now = i % STAMP, side = Math.cos(user.ang) < 0 ? -1 : 1;
        user.scripted = true;
        user.z = pbLmLerp(user.z, 0, 0.3);
        pbLsHold(user, 'TalonScrape', now < 4 ? 0 : now < 7 ? 1 : now < 10 ? 2 : 3);
        if (now !== 4) return;
        const n = Math.floor(i / STAMP), foot = { x: user.x - side * 4 * k, y: user.y - user.z };
        pbTfBurst(b, 'jet.up', foot, { k: k * much * (0.55 + 0.15 * n), ticks: 3, flip: side > 0 });
        pbTfPuffs(b, foot, side > 0 ? Math.PI : 0, 6, { speed: 2, spread: 3 });
        b.decals.scorch(user.x, user.y + 1, 4);
        b.shakeAdd(0.25 * much);
        b.sfx('gf55mf_t_fire_stomp', 0.9, user.x, 1.1 + n * 0.05);
        if (n === 0) b.sfx('gf55mf_t_ignite', 0.8, user.x, 0.9);
      },
      rush: { speed: 4.7, ticks: 36, turn: 0.16, gap: 4 },
      fly: (i, { facing }) => {
        pbLsHold(user, 'FlameRush', 4 + (Math.floor(i / 3) % 3));
        if (i === 0) b.sfx('gf55mf_t_rush', 0.9, user.x, 1.1);
        pbTfPuffs(b, pbTfMiddle(user), facing + Math.PI, 2, { spread: 7, life: [6, 11], layer: 'ground' });
        if (i % 2 === 0) b.decals.scorch(user.x, user.y + 1, 2);
      },
      behind: (ctx, t, fx, { power }) => {
        const { x, y } = pbTfMiddle(user);
        pbTfDrawFuel(ctx, { x, y: y + 3 * k }, user.bodyH * 0.55 * much * power);
      },
      blow: { frac: isFurious ? 2 : 1, kb: isFurious ? 4.6 : 4, hitstop: isFurious ? 20 : 15, shake: 1.2 * much, punch: 0.3, fx: 'fire', launch: 4.5 },
      // a pillar of fire breaks out of the ground under the target
      strike: ({ facing }) => {
        const { x, y } = target, TICKS = 5;
        hasLanded = true;
        pbLsHold(user, 'WingCross', 3);
        pbTfVisual(b, {
          layer: 'top',
          owner: 'arena',
          pbFlame: 'fire',
          life: 4 * TICKS,
          draw: (ctx, t, age, { geyser }) => pbFxFireAt(ctx, pbFxFrame(geyser.fire, age, TICKS), { x, y }, k * 1.5 * much),
        });
        pbTfPuffs(b, pbLmBody(target), -Math.PI / 2, 14, { speed: 2, spread: 12, life: [16, 28] });
        slam(b, x, y, 1.2 * much, { ang: facing, sfx: false, ringCol: '#ffd9a0' });
        b.flash([255, 180, 100], 0.25 * much, 6);
        b.decals.scorch(x, y + 1, 12);
        b.sfx('gf55mf_t_fire_hit', 1, x, isFurious ? 0.9 : 1);
      },
      leave: (i) => pbTfHold(user, ['BraveDive', i < 6 ? 2 : 3], ['FlameRush', i < 6 ? 7 : 8]),
      after: () => {},
    });
  } finally {
    user.gf55tuskMiss = !hasLanded; // (its next one is furious, outside ranked battles)
  }
}

/* ------------------------------------------------------------------------------------------------------------ Brave Bird */

function* pbTfBraveBird(b, user, target, move, { clash, slam, dust }) {
  const k = user.scale, height = user.z, CLIMB = 27, TURN = 8, BURN = 14, DIVE = 13;
  const fire = { on: 0, way: 0, dive: 0, trail: [] }; // how strongly it burns, the way it dives, how far through the dive it is
  const visual = (layer, more, draw) => pbTfVisual(b, { layer, ...more, draw: (ctx, t, age, fx) => fire.on > 0.02 && !user.hidden && draw(ctx, t, fx) });
  const visuals = [
    visual('depth', { y: () => user.y - 0.5 }, (ctx, t, fx) => {
      const how = pbFxToward(fire.way);
      fire.trail.forEach((at, i) => pbFxPieceAt(ctx, pbFxFrame(fx.cloak.blueTail, t + i * 3, 3), at, k * 1.2, { ...how, alpha: (0.6 * (i + 1)) / fire.trail.length }));
      pbTfDrawCloak(ctx, fx, user, fire.way, t, { isBlue: true, size: 0.75 + 0.4 * fire.on, alpha: fire.on });
    }),
    // the air it pushes before it
    visual('top', {}, (ctx, t, fx) => {
      if (fire.dive < 0.3) return;
      const at = pbTfMiddle(user), ahead = 34 * k;
      pbFxPieceAt(ctx, fx.bow.still[0], { x: at.x + Math.cos(fire.way) * ahead, y: at.y + Math.sin(fire.way) * ahead }, k * (0.6 + 0.6 * fire.dive), { ...pbFxToward(fire.way), alpha: fire.dive * fire.on });
    }),
  ];
  /** Its wings folded, beak first, down at the target from where it was at `from`. @returns {number} how high it ends */
  const point = (from, to) => {
    const down = Math.max(3, target.bodyH * 0.35);
    fire.way = Math.atan2(to.y - down - (from.y - from.z), to.x - from.x);
    pbLsHold(user, 'BraveDive', 1);
    user.face(pbLmAngle(from, to));
    pbTfLean(user, fire.way);
    return down;
  };
  let dealt = 0;
  try {
    // It climbs on heavy beats of its wings...
    user.scripted = true;
    let facing = pbLmAngle(user, target);
    const hovers = !!user.sp?.anims?.Hover; // (Decidueye beats its wings in its own pose for it: patch 58)
    if (hovers) user.play('Hover', { loop: true, speed: 2.2 });
    for (let i = 0; i < CLIMB; i++) {
      if (!hovers) pbLsHold(user, 'HoverBeat', Math.floor(i / 3) % 9);
      user.z = height + 46 * pbLmEaseOut(i / (CLIMB - 1));
      facing = pbLmTurnTo(user, target, facing, 0.2);
      if (i % 9 === 0) {
        b.sfx('wing_flap', 0.85, user.x, 0.9);
        dust(b, user.x, user.y, 8, 1.3);
        b.shakeAdd(0.06);
      }
      yield;
    }
    // ... turns over with its wings folded, and is wrapped in blue fire
    b.sfx('screech', 0.3, user.x, 0.7);
    for (let i = 0; i < TURN + BURN; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.25);
      if (i < TURN) pbLsHold(user, 'BraveDive', 0);
      else {
        point(user, target);
        fire.on = pbLmChargeGrowth(i - TURN, BURN - 4);
      }
      if (i === TURN) {
        b.sfx('fire_charge', 0.7, user.x, 0.8);
        b.sfx('og11_dark_whoosh', 0.8, user.x, 0.8);
        b.flash([150, 210, 255], 0.12, 6);
      }
      pbLmInflow(b, pbTfMiddle(user), PB_TF_STOPS.blue, { near: 16, far: 32, size: [1.2, 2] });
      yield;
    }
    // It dives.
    Object.assign(user, { melee: true, ghost: true });
    b.threat(user, target, 'dash');
    b.sfx('og11_jet', 0.7, user.x, 0.8);
    const from = { x: user.x, y: user.y, z: user.z }, to = { x: target.x, y: target.y }, isTarget = pbLmCanHit(target);
    let reached = false;
    for (let i = 1; i <= DIVE && !reached; i++) {
      const u = (i / DIVE) ** 2;
      if (pbLmCanHit(target)) Object.assign(to, { x: target.x, y: target.y });
      fire.dive = i / DIVE;
      const down = point(from, to);
      fire.trail.push(pbTfMiddle(user));
      if (fire.trail.length > 4) fire.trail.shift();
      Object.assign(user, { x: pbLmLerp(from.x, to.x, u), y: pbLmLerp(from.y, to.y, u), z: pbLmLerp(from.z, down, u), kvx: 0, kvy: 0 });
      user.afterimage([110, 190, 255], 7, { tintA: 0.6, alpha0: 0.35 });
      reached = i > 6 && pbLmCanHit(target) && pbLmDistance(user, target) < (user.radius + target.radius) * 0.8 + 6;
      if (!reached) yield;
    }
    user.melee = false;
    facing = pbLmAngle(from, to);
    if (reached && target.melee && target.action && !target.spec?.flies) clash(b, user, target);
    else if (reached) {
      dealt = b.hit(user, target, move, { frac: 1, kb: 6.5, kbAng: facing, hitstop: 16, shake: 1.2, punch: 0.28, fx: 'wind', launch: 3.4 }) || 0;
      const at = pbLmBody(target);
      pbTfBurst(b, 'bow.breaking', { x: at.x + Math.cos(fire.way) * 14 * k, y: at.y + Math.sin(fire.way) * 14 * k }, { k: k * 1.25, ticks: 4, grow: 0.2, ...pbFxToward(fire.way) });
      pbLmBurst(b, target, { stops: PB_TF_STOPS.blue, count: 26, ring: 60, speed: [1.5, 5], shape: 'px', flash: [180, 230, 255] });
      slam(b, target.x, target.y, 1.5, { ang: facing, sfx: false, chunks: 10 });
      b.decals.crater(target.x, target.y + 1, 10);
      b.decals.scorch(target.x, target.y, 11);
      b.sfx('mf4_crash', 0.9, target.x, 0.85);
      b.sfx('skull_impact', 0.6, target.x, 0.8);
    } else {
      b.miss(target, move);
      slam(b, user.x, user.y, 0.9);
    }
    // It is thrown back from it, and feels the blow itself.
    fire.on = 0;
    user.tilt = 0;
    const back = facing + Math.PI, struck = user.z;
    for (let i = 1, left = 24; i <= 16; i++) {
      const u = i / 16, step = left * 0.2;
      left -= step;
      pbLmStep(b, user, back, step);
      user.z = pbLmLerp(struck, Math.max(height, 6), u) + 10 * Math.sin(u * Math.PI);
      pbLsHold(user, 'BraveDive', i < 6 ? 2 : i < 12 ? 3 : 4);
      yield;
    }
    pbTfRecoil(b, user, dealt);
    user.freezeFrame = null;
    if (dealt) user.play('Hurt', { loop: true });
    for (let i = 0; i < 12; i++) {
      user.z = pbLmLerp(user.z, height, 0.3);
      yield;
    }
    pbTfRest(user);
  } finally {
    for (const one of visuals) one.dead = true;
    Object.assign(user, { scripted: false, ghost: false, melee: false, freezeFrame: null, tilt: 0 });
  }
}
