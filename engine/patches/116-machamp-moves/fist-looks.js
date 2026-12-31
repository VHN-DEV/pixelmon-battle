// Engine patch 116-machamp-moves: the blows of Machamp's fists and hands (what each shows: prelude.js). Each keeps its move's own rules: the
// reach, the damage, how likely a critical hit, a burn, a freeze or a paralysis is, the confusion, and the clash of two who rush at each other.

const pbMhRuns = (f, i, ticks = 2) => pbZrHold(f, 'Sprints', Math.floor(i / ticks) % 6);

/* ---------------------------------------------------------------------------------------------------------- Karate Chop */

function* pbMhKarateChop(b, user, target, move, helpers) {
  const k = pbMhSize(user) * 1.1, cut = { age: -1, facing: 0 }; // prettier-ignore
  yield* pbMtCloseIn(b, user, target, move, helpers, {
    gather: 12,
    stand: (i) => {
      if (i === 0) b.sfx('blade', 0.4, user.x, 0.8);
      pbZrHold(user, 'HandChop', i < 5 ? 0 : 1);
    },
    rush: () => pbZrHold(user, 'ChopRun', 0),
    trail: [150, 210, 255],
    draw: (ctx, t, fx, { power }) => {
      if (cut.age < 0) {
        const { x, y } = pbMhFist(user);
        helpers.glow(ctx, x, y, 22 * k * power, [120, 200, 255], 0.6);
        return;
      }
      // (the crescent stands before it, as broad as it is tall, and dies away)
      const { flip, angle } = pbFxToward(cut.facing), piece = PB_MH_FX.punch?.chop[cut.age < 5 ? 0 : 1]; // prettier-ignore
      if (piece) pbFxPieceAt(ctx, piece, pbLmBody(user), k * (0.9 + 0.012 * cut.age), { flip, angle, alpha: (15 - cut.age) / 7 });
    },
    *strike(land, state) {
      cut.facing = state.facing;
      b.sfx('og11_chop', 0.8, user.x, 1.2);
      b.sfx('nm3inci_swish', 0.7, user.x, 1.2);
      for (let i = 0; i < 18; i++) {
        state.power = 1;
        cut.age = i;
        pbZrHold(user, 'ChopRun', i < 5 ? 1 : i < 11 ? 2 : 3);
        if (i === 2 && land({ frac: 1, kb: 2.2, hitstop: 12, shake: 0.8, punch: 0.2, fx: 'spark', impact: true, burst: false, light: 0.3, highCrit: true }) > 0) {
          const at = pbLmBody(target);
          b.sfx('hit_heavy', 0.8, target.x, 1.05);
          pbStrikeBurst(b, at.x, at.y, 26 * Math.max(user.scale, target.bodyH / 40), PB_STRIKE.ice);
          pbLmSparks(b, at, PB_MH_STOPS.blue, 14, [2, 5]);
        }
        yield;
      }
    },
  });
} // prettier-ignore

/* ----------------------------------------------------------------------------------------------------------- Cross Chop */

function* pbMhCrossChop(b, user, target, move, helpers) {
  const k = user.scale, isTrue = b.demo || b.rng.chance(0.8); // (missing as often as the engine's: No Guard knows it by this throw)
  yield* pbMtCloseIn(b, user, target, move, helpers, {
    gather: 26,
    stand: (i) => {
      if (i === 0) b.sfx('nm3mach_ignite', 0.7, user.x, 1.1);
      pbZrHold(user, 'CrossesArms', i < 5 ? 0 : 1);
    },
    rush: (i) => {
      pbZrHold(user, 'CrossesArms', 2); // (its arms stay crossed as it leaps at the foe)
      user.z = Math.max(0, 7 * Math.sin(Math.min(1, i / 14) * Math.PI)) * k;
    },
    trail: [255, 214, 110],
    draw: (ctx, t, fx, { power, isDown }) => {
      if (isDown) return;
      const at = pbMhAt(user, 5, 46), flicker = 1 + 0.05 * Math.sin(t * 0.9); // prettier-ignore
      helpers.glow(ctx, at.x, at.y, 30 * k * power, [255, 200, 90], 0.6);
      pbMhDrawCross(ctx, at, 21 * k * power * flicker, 3.6 * k * power, Math.min(1, power * 1.6));
    },
    *strike(land, state) {
      user.z = 0;
      state.isDown = true;
      b.sfx('og11_chop', 0.9, user.x, 0.9);
      b.sfx('nm3mach_swish', 0.8, user.x, 0.8);
      for (let i = 0; i < 24; i++) {
        pbZrHold(user, 'CrossLeap', i < 7 ? 0 : 1);
        if (i >= 14) pbZrHold(user, 'HandChop', 4 + Math.min(1, Math.floor((i - 14) / 5)));
        if (i === 2 && !isTrue) b.miss(target, move);
        if (i === 2 && isTrue) {
          const at = pbLmBody(target), long = 50 * Math.max(k, target.bodyH / 40), life = 22; // prettier-ignore
          if (land({ frac: 1, kb: 2.8, hitstop: 16, shake: 1.1, punch: 0.3, fx: 'spark', impact: true, burst: false, light: 0.3, highCrit: true }) > 0) {
            b.visual({
              layer: 'top',
              owner: 'arena',
              life,
              draw: (ctx, t, age) => {
                const u = 1 - (1 - Math.min(1, (age + 2) / 6)) ** 2, alpha = (life - age) / 9; // prettier-ignore
                for (const way of [-1.05, -2.09]) pbIncDrawCrescent(ctx, at, way, long * u, long * 0.12 * Math.min(1, alpha), PB_INC_GOLD, alpha);
              },
            });
            b.sfx('nm3mach_cc_final', 0.8, target.x, 1.05);
            b.flash([255, 240, 190], 0.14, 4);
            pbStrikeBurst(b, at.x, at.y, long * 0.7, PB_STRIKE.gold);
            pbLmSparks(b, at, PB_MH_STOPS.gold, 20, [2, 6]);
          }
        }
        yield;
      }
    },
  });
} // prettier-ignore

/* -------------------------------------------------------------------------------------------------------- Dynamic Punch */

function* pbMhDynamicPunch(b, user, target, move, helpers) {
  const k = user.scale, size = pbMhSize(user) * 1.25, comet = { age: -1, facing: 0 }; // prettier-ignore
  yield* pbMtCloseIn(b, user, target, move, helpers, {
    gather: 34,
    stand: (i) => {
      if (i === 0) b.sfx('nm3mach_ignite', 0.8, user.x, 1);
      pbZrHold(user, 'FistsLit', i < 5 ? 0 : 1 + (Math.floor(i / 8) % 2));
      if (i % 2 === 0) pbLmInflow(b, pbMhAt(user, ...PB_MH_FISTS[(i / 2) % 4]), PB_MH_STOPS.gold, { near: 8, far: 20 });
      b.dimT = Math.min(0.22, i * 0.01);
    },
    rush: (i) => pbMhRuns(user, i),
    trail: [255, 200, 100],
    draw: (ctx, t, fx, { power }) => {
      if (comet.age >= 0) {
        // its fist at the comet's head
        const { flip, angle } = pbFxToward(comet.facing), front = 46 + Math.min(28, comet.age * 7), at = pbLmBody(user); // prettier-ignore
        const head = { x: at.x + Math.cos(comet.facing) * front * k, y: at.y + Math.sin(comet.facing) * front * k - 2 * k };
        const piece = PB_MH_FX.punch?.comet[Math.min(3, Math.floor(comet.age / 4))];
        helpers.glow(ctx, head.x, head.y, 34 * k, [255, 190, 80], 0.5 * Math.min(1, (18 - comet.age) / 8));
        if (piece) pbFxPieceAt(ctx, piece, head, size, { flip, angle, alpha: (18 - comet.age) / 7 });
        return;
      }
      const isRunning = user.anim === 'Sprints';
      for (const [across, up] of isRunning ? [[13, 32], [-13, 30]] : PB_MH_FISTS) {
        const at = pbMhAt(user, across, up); // prettier-ignore
        helpers.glow(ctx, at.x, at.y, 13 * k * power, [255, 180, 70], 0.5);
        pbMhDrawLight(ctx, at, (2.4 + 3.6 * power) * k, t + across, power);
      }
    },
    *strike(land, state) {
      comet.facing = state.facing;
      b.sfx('nm3mach_swish', 1, user.x, 0.75);
      b.sfx('flame_start', 0.5, user.x, 0.9);
      for (let i = 0; i < 26; i++) {
        state.power = 1;
        comet.age = i;
        b.dimT = 0.22 * Math.max(0, 1 - i / 14);
        pbZrHold(user, 'LitPunch', i < 2 ? 0 : i < 4 ? 1 : i < 19 ? 2 : 3);
        if (i === 4 && land({ frac: 1, kb: 3.8, hitstop: 16, shake: 1.3, punch: 0.32, fx: 'spark', impact: true, burst: false, light: 0.35 }) > 0) {
          const at = pbLmBody(target);
          b.sfx('nm3mach_dyn_hit', 1, target.x, 1);
          b.sfx('skull_impact', 0.8, target.x, 0.75);
          b.flash([255, 226, 160], 0.18, 5);
          pbStrikeBurst(b, at.x, at.y, 40 * Math.max(k, target.bodyH / 40), PB_STRIKE.gold, { life: 16, spikes: 9 });
          pbLmSparks(b, at, PB_MH_STOPS.gold, 26, [2.5, 7]);
          helpers.dust(b, target.x, target.y, 8, 1.4);
          if (target.hp > 0) helpers.confuse(b, target);
        }
        yield;
      }
    },
  });
  b.dimT = 0;
} // prettier-ignore

/* ------------------------------------------------------------------------------------------------- Fire, Ice, Thunder Punch */

/** What each of the three hooks shows, and what it may do to the foe. */
const PB_MH_HOOKS = {
  fire: {
    glow: [255, 130, 40], stops: PB_FIRE_EMBERS, trail: [255, 130, 50], blow: { fx: 'fire', status: { s: 'brn', p: 0.1 } }, sounds: ['flame_start', 'flame_start'],
    lands(b, user, target, at, k) {
      pbTfPuffs(b, at, user.ang, 14, { speed: 1.6, spread: 7 * k, size: [3, 5.4], life: [14, 26] });
      b.decals.scorch(target.x, target.y, 8);
    },
  },
  ice: {
    glow: [150, 210, 255], stops: PB_MH_STOPS.blue, trail: [170, 220, 255], blow: { fx: 'ice' }, sounds: ['mf_b_whoosh', 'st27pc_ice_burst'],
    lands(b, user, target, at) {
      const rng = b.vrng;
      b.frost(target.x, target.y + 1, 14 * user.scale);
      for (let n = 0; n < 16; n++) {
        const a = rng.range(0, Math.PI * 2), v = rng.range(1.5, 4.5); // prettier-ignore
        b.fx.add({ x: at.x, y: at.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, grav: 0.12, life: rng.int(16, 28), size: rng.range(1.6, 3), stops: PB_MT_ICE, shape: 'shard', rot: a, glow: 0.6 });
      }
      if (target.hp > 0 && !b.over && b.rng.chance(0.1)) b.freeze(target);
    },
  },
  thunder: { // (as strong as the engine's two versions together, as Mewtwo's: patch 54)
    glow: [255, 230, 90], stops: PB_MT_STOPS.bolt, trail: [255, 236, 130], blow: { frac: 1.05, fx: 'elec', status: { s: 'par', p: 0.16 } }, sounds: ['elec_charge', 'thunder'],
    lands(b, user, target, at, k) {
      const life = 16;
      b.visual({ layer: 'top', owner: 'arena', life, draw: (ctx, t, age) => age % 5 < 4 && pbMtDrawCrackle(ctx, at, target.bodyH * (1 - age / (2 * life)), t, 1.5 * k, PB_MT_BOLTS.yellow) });
    },
  },
}; // prettier-ignore

/** The look of a wide hook, its fist trailing `kind`: flames, cold or lightning. */
function pbMhHooks(kind) {
  return function* (b, user, target, move, helpers) {
    const how = PB_MH_HOOKS[kind], k = user.scale, size = pbMhSize(user) * 1.3, streak = { age: -1 }; // prettier-ignore
    yield* pbMtCloseIn(b, user, target, move, helpers, {
      gather: 18,
      stand: (i) => {
        if (i === 0) b.sfx(how.sounds[0], 0.7, user.x, 1);
        pbZrHold(user, 'WideHook', i < 6 ? 0 : 1);
        if (i % 2 === 0) pbLmInflow(b, pbMhAt(user, -10, 52), how.stops, { near: 8, far: 20 });
      },
      rush: () => pbZrHold(user, 'WideHook', 2),
      trail: how.trail,
      draw: (ctx, t, fx, { power }) => {
        if (streak.age >= 0) {
          const { flip } = pbFxToward(user.ang), piece = PB_MH_FX.hook?.[kind][streak.age < 6 ? 0 : streak.age < 10 ? 1 : 2]; // prettier-ignore
          const at = pbMhAt(user, 38, 43); // (where the hook ends)
          helpers.glow(ctx, at.x, at.y, 26 * k, how.glow, 0.5 * Math.min(1, (15 - streak.age) / 8));
          if (piece) pbFxPieceAt(ctx, piece, at, size, { flip, alpha: (15 - streak.age) / 5 });
          return;
        }
        const at = pbMhAt(user, -10, 52), r = (2.6 + 3.8 * power) * k; // prettier-ignore
        helpers.glow(ctx, at.x, at.y, 20 * k * power, how.glow, 0.6);
        if (kind === 'thunder') pbMtDrawCrackle(ctx, at, 18 * k * power, t, 1.1 * k, PB_MT_BOLTS.yellow);
        else pbMhDrawLight(ctx, at, r, t, power, kind === 'ice' ? PB_MH_BLUE_LIGHT : PB_FIRE_STYLES);
      },
      *strike(land, state) {
        b.sfx('nm3mach_swish', 0.8, user.x, 0.9);
        for (let i = 0; i < 26; i++) {
          state.power = 1;
          streak.age = i - 2;
          pbZrHold(user, 'WideHook', i < 2 ? 3 : i < 8 ? 4 : i < 15 ? 5 : i < 21 ? 6 : 7);
          if (i === 4 && land({ frac: 1, kb: 3.4, hitstop: 12, shake: 0.9, punch: 0.2, burst: false, impact: true, ...how.blow }) > 0) {
            const at = pbLmBody(target);
            b.sfx(how.sounds[1], 0.8, target.x, 1);
            pbLmSparks(b, at, how.stops, 16, [2, 5]);
            how.lands(b, user, target, at, k);
          }
          yield;
        }
      },
    });
  }; // prettier-ignore
}

/* --------------------------------------------------------------------------------------------------------- Close Combat */

/** (Eight quick blows and a last one, each as strong as the engine's.) */
const PB_MH_FLURRY = { blows: 8, every: 6, share: 0.0875, last: 0.3 };

/** Its body as its fists are everywhere at once: frame after frame of the storm, `i` ticks into it. */
const pbMhStorms = (f, i) => pbZrHold(f, 'Stormy', Math.floor(i / 2) % 5);

function* pbMhCloseCombat(b, user, target, move, helpers) {
  const k = user.scale, { blows, every, share, last } = PB_MH_FLURRY, storm = { i: -1, arc: -1 }; // prettier-ignore
  yield* pbMtCloseIn(b, user, target, move, helpers, {
    gather: 16,
    stand: (i) => {
      if (i === 0) b.sfx('nm3mach_ignite', 0.6, user.x, 1.1);
      pbZrHold(user, 'FistsLit', i < 4 ? 0 : 1);
    },
    rush: (i) => pbMhRuns(user, i),
    trail: [255, 206, 120],
    draw: (ctx, t, fx, { power }) => {
      const { flip } = pbFxToward(user.ang), { storm: all, punch } = PB_MH_FX; // prettier-ignore
      if (storm.arc >= 0) {
        const piece = punch?.orange[storm.arc < 5 ? 0 : 1];
        if (piece) pbFxPieceAt(ctx, piece, pbMhFeet(user), pbMhSize(user) * 1.15, { flip, alpha: (16 - storm.arc) / 7 });
      } else if (storm.i >= 0) {
        // (between it and the foe, a little elsewhere each time)
        if (!all) return;
        const n = Math.floor(storm.i / 3), at = pbLmBody(user), foe = pbLmBody(target), size = pbMhSize(user) * 0.95; // prettier-ignore
        const middle = { x: pbLmLerp(at.x, foe.x, 0.62), y: pbLmLerp(at.y, foe.y, 0.6) + (pbLmNoise(n) - 0.5) * 8 * k };
        pbFxPieceAt(ctx, all.fists[Math.floor(storm.i / 2) % 5], pbMhFeet(user), pbMhSize(user), { flip });
        pbFxPieceAt(ctx, all.golden[n % 4], middle, size, { flip, alpha: 0.92 });
      } else
        for (const [across, up] of user.anim === 'FistsLit' ? PB_MH_FISTS : []) {
          const at = pbMhAt(user, across, up);
          pbMhDrawLight(ctx, at, (2.2 + 2.6 * power) * k, t + across, power);
        }
    },
    *strike(land, state) {
      let dealt = 0;
      for (let i = 0; i < blows * every; i++) {
        state.power = 1;
        storm.i = i;
        pbMhStorms(user, i);
        if (i % every === 2) {
          const n = Math.floor(i / every), at = pbLmBody(target); // prettier-ignore
          b.sfx('nm3mach_swish', 0.45, user.x, 1.1 + 0.04 * n);
          const got = land({ frac: share, kb: 0.45, hitstop: n === blows - 1 ? 5 : 3, shake: 0.25, punch: 0.06, fx: 'spark', stream: true, burst: false, impact: false, merge: true });
          dealt += got;
          if (got) {
            const spot = { x: at.x + b.vrng.range(-0.5, 0.5) * target.radius, y: at.y + b.vrng.range(-0.3, 0.3) * target.bodyH };
            b.sfx('nm3mach_jab', 0.85, target.x, 0.95 + 0.05 * (n % 3));
            pbStrikeBurst(b, spot.x, spot.y, 13 * k, PB_STRIKE.gold, { life: 8, spikes: 6 });
          }
        }
        // (it stays at the foe, which its blows push away)
        const gap = pbLmDistance(user, target) - user.radius - target.radius;
        if (pbLmCanHit(target) && gap > 6) pbLmStep(b, user, pbLmAngle(user, target), Math.min(3, gap - 6));
        yield;
      }
      // It ducks, and its last fist comes up from below.
      storm.i = -1;
      b.sfx('nm3mach_swell', 0.7, user.x, 1.3);
      for (let i = 0; i < 9; i++) {
        state.power = 0;
        pbZrHold(user, 'LitUppercut', 0);
        yield;
      }
      b.sfx('nm3mach_swish', 0.9, user.x, 0.75);
      for (let i = 0; i < 30; i++) {
        state.power = 1;
        storm.arc = i;
        pbZrHold(user, 'LitUppercut', i < 4 ? 1 : i < 9 ? 2 : i < 18 ? 3 : i < 24 ? 4 : 5);
        if (i === 2) {
          const got = land({ frac: last, kb: 2.8, hitstop: 16, shake: 1.2, punch: 0.34, fx: 'spark', burst: false, impact: true, launch: 4.2, light: 0.35, merge: true }), at = pbLmBody(target); // prettier-ignore
          dealt += got;
          if (got) {
            b.sfx('nm3mach_cc_final', 1, target.x, 1);
            b.flash([255, 226, 200], 0.14, 4);
            pbStrikeBurst(b, at.x, at.y, 36 * Math.max(k, target.bodyH / 40), PB_STRIKE.gold);
            pbLmSparks(b, at, PB_MH_STOPS.gold, 20, [2, 6]);
            helpers.dust(b, target.x, target.y, 8, 1.2);
          }
        }
        if (i === 16 && dealt && !user.fainted && !b.over) {
          b.changeStage(user, 'def', -1);
          b.changeStage(user, 'spd', -1);
          pbLmSay(b, user, `${user.name}'S DEFENSE FELL!`, '#8ab0ff');
          pbLmSay(b, user, `${user.name}'S SP. DEF. FELL!`, '#8ab0ff', 12);
          b.sfx('not_eff', 0.45, user.x, 0.8);
        }
        yield;
      }
    },
  });
} // prettier-ignore
