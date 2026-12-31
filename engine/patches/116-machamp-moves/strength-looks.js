// Engine patch 116-machamp-moves: what Machamp does by its strength alone (what each shows: prelude.js). Each keeps its move's own rules: the
// reach, the damage, the stats that rise and fall, how much likelier a critical hit gets, and whom a boulder brings down out of the air.

/* --------------------------------------------------------------------------------------------------------- Focus Energy */

/** Blue light rising all round it, `power` of it (0..1): soft, higher than it is. Behind its body. */
function pbMhDrawAura(ctx, user, t, power) {
  if (power <= 0.02 || user.hidden) return;
  const high = user.bodyH, wide = 20 * user.scale; // prettier-ignore
  const heatAt = (dx, dy) =>
    1.5 * pbFireHeat(dx, dy > 0 ? Math.max(0, dy - high * 0.3) : Math.min(0, dy + high * 0.4), wide, PB_FIRE_UP, 1.8);
  pbDrawFire(ctx, user.x, user.y - user.z - high * 0.5, heatAt, high * 1.4, t, PB_FIRE_UP, 1.6 * user.scale, 1 - power, PB_MH_BLUE_LIGHT);
}

function* pbMhFocusEnergy(b, user, target) {
  const DRAWS = 38, FLEXES = 42, light = { power: 0 }, { x, y } = user, k = user.scale; // prettier-ignore
  const visual = b.visual({ layer: 'depth', y: () => user.y - 0.8, draw: (ctx, t) => pbMhDrawAura(ctx, user, t, light.power) });
  try {
    // It draws its breath, and the light rises round it...
    let way = user.ang;
    b.sfx('inhale', 0.5, x, 0.85);
    b.sfx('m8_focus_in', 0.5, x, 0.9);
    for (let i = 0; i < DRAWS; i++) {
      way = pbLmTurnTo(user, target, way, 0.2);
      pbZrHold(user, 'ReadyArms', Math.floor(i / 7) % 4);
      light.power = 0.7 * Math.min(1, (i + 1) / DRAWS);
      if (i % 2 === 0) pbLmInflow(b, pbLmBody(user), PB_MH_STOPS.blue, { near: 16 * k, far: 40 * k });
      b.dimT = 0.18 * light.power;
      yield;
    }
    // ... until it throws up its arms: from now on it strikes where it hurts (the engine's own rule).
    user.m8Focus = (user.m8Focus || 0) + 1;
    user.focusEnergy = (user.focusEnergy || 0) + 2;
    b.sfx('nm3mach_flex', 0.9, x, 1);
    b.sfx('buff', 0.4, x, 0.9);
    b.flash([210, 236, 255], 0.1, 3);
    b.shakeAdd(0.25);
    b.fx.add({ x, y, life: 30, size: 5, size1: 46 * k, stops: PB_MH_STOPS.blue, shape: 'ring', layer: 'ground', width: 2.2 });
    pbLmStage(b, user, 'spe', 1, 'FOCUS');
    for (let i = 0; i < FLEXES; i++) {
      pbZrHold(user, 'Flexes', i < 12 ? 0 : i < 24 ? 2 : 3);
      light.power = i < 6 ? 0.7 + (i + 1) * 0.05 : Math.min(1, (FLEXES - i) / 20);
      b.dimT = 0.18 * light.power;
      yield;
    }
    pbTfRest(user);
  } finally {
    visual.dead = true;
    b.dimT = 0;
    user.freezeFrame = null;
  }
}

/* ----------------------------------------------------------------------------------------------------------- Superpower */

function* pbMhSuperpower(b, user, target, move, helpers) {
  const k = user.scale, BLOWS = 5, EVERY = 7, storm = { i: -1, red: 0 }; // prettier-ignore
  // the red its skin turns (kd: the engine's, a fighter's shape in one colour)
  const flush = b.visual({ layer: 'depth', y: () => user.y + 0.6, draw: (ctx) => (kd(ctx, user, 0.95 * storm.red, [255, 104, 76], 'source-over'), kd(ctx, user, 0.25 * storm.red, [140, 24, 8])) });
  let dealt = 0;
  try {
    yield* pbMtCloseIn(b, user, target, move, helpers, {
      gather: 34,
      stand: (i) => {
        if (i === 0) b.sfx('nm3mach_charge', 0.8, user.x, 0.9);
        pbZrHold(user, i < 20 ? 'ReadyArms' : 'Flexes', i < 20 ? Math.floor(i / 3) % 4 : 3);
        storm.red = Math.min(1, i / 26);
        b.dimT = 0.25 * storm.red;
        if (i % 7 === 0) b.shakeAdd(0.1 + 0.1 * storm.red);
        if (i === 20) {
          b.sfx('nm3mach_swell', 0.9, user.x, 0.8);
          b.decals.crack(user.x, user.y + 1, 14 * k, 0.4);
          helpers.dust(b, user.x, user.y, 6, 1.2);
        }
      },
      rush: (i) => pbMhRuns(user, i),
      trail: [255, 90, 60],
      draw: (ctx, t, fx, { power }) => {
        const at = pbLmBody(user);
        if (storm.i < 0) return void helpers.glow(ctx, at.x, at.y, 40 * k * power, [255, 80, 50], 0.35);
        const all = PB_MH_FX.storm?.red;
        if (all) pbFxPieceAt(ctx, all[Math.floor(storm.i / 2) % 5], pbMhFeet(user), pbMhSize(user) * 1.12, pbFxToward(user.ang).flip ? { flip: true } : {});
      },
      *strike(land, state) {
        // Its fists fall on the foe, too fast to tell one from the other...
        for (let i = 0; i < BLOWS * EVERY; i++) {
          state.power = 1;
          storm.i = i;
          b.dimT = 0.25;
          pbMhStorms(user, i);
          if (i % EVERY === 3) {
            const got = land({ frac: 0.08, kb: 0.4, hitstop: 3, shake: 0.35, punch: 0.06, fx: 'spark', stream: true, burst: false, impact: false, merge: true });
            dealt += got;
            b.sfx('nm3mach_swish', 0.5, user.x, 0.9 + 0.05 * (i % 4));
            if (got) {
              const at = pbLmBody(target);
              b.sfx('nm3mach_jab', 0.9, target.x, 0.8);
              pbStrikeBurst(b, at.x + b.vrng.range(-0.5, 0.5) * target.radius, at.y + b.vrng.range(-0.3, 0.3) * target.bodyH, 15 * k, PB_MH_RED, { life: 8, spikes: 6 });
            }
          }
          const gap = pbLmDistance(user, target) - user.radius - target.radius;
          if (pbLmCanHit(target) && gap > 6) pbLmStep(b, user, pbLmAngle(user, target), Math.min(3, gap - 6));
          yield;
        }
        // ... and all four at once end it. It is spent.
        storm.i = -1;
        for (let i = 0; i < 8; i++) {
          state.power = 0;
          pbZrHold(user, 'HurlsRock', i < 4 ? 0 : 1);
          yield;
        }
        b.sfx('nm3mach_swish', 1, user.x, 0.7);
        for (let i = 0; i < 26; i++) {
          pbZrHold(user, 'HurlsRock', i < 3 ? 2 : i < 18 ? 3 : 4);
          storm.red = Math.max(0, 1 - i / 20);
          b.dimT = 0.25 * storm.red;
          if (i === 2) {
            const got = land({ frac: 1 - 0.08 * BLOWS, kb: 6, hitstop: 20, shake: 1.3, punch: 0.34, fx: 'spark', launch: 4.5, impact: true, burst: false, light: 0.35, merge: true });
            dealt += got;
            if (got) {
              const at = pbLmBody(target);
              b.sfx('nm3mach_slam', 1, target.x, 0.9);
              b.flash([255, 210, 180], 0.18, 5);
              pbStrikeBurst(b, at.x, at.y, 44 * Math.max(k, target.bodyH / 40), PB_MH_RED, { life: 16, spikes: 9 });
              pbLmSparks(b, at, PB_MH_STOPS.red, 24, [2.5, 7]);
              b.decals.crater((user.x + target.x) / 2, (user.y + target.y) / 2 + 1, 11 * k);
              helpers.dust(b, target.x, target.y, 10, 1.5);
            }
          }
          if (i === 18 && dealt && !user.fainted && !b.over) {
            b.changeStage(user, 'atk', -1);
            b.changeStage(user, 'def', -1);
            pbLmSay(b, user, `${user.name}'S ATTACK FELL!`, '#8ab0ff');
            pbLmSay(b, user, `${user.name}'S DEFENSE FELL!`, '#8ab0ff', 12);
          }
          yield;
        }
      },
    });
  } finally {
    flush.dead = true;
    b.dimT = 0;
  }
} // prettier-ignore
const PB_MH_RED = pbStrikeStyles([84, 12, 8], [186, 34, 20], [246, 88, 48], [255, 196, 150], [255, 250, 240]);

/* ----------------------------------------------------------------------------------------------------------- Smack Down */

function* pbMhSmackDown(b, user, target, move, { slam }) {
  const k = user.scale, size = pbMhSize(user), STOOPS = 10, HEAVES = 14, HOLDS = 8, SPEED = 7.5; // prettier-ignore
  const rock = { x: user.x, y: user.y, h: 0, spin: 0, out: 0, trail: [] };
  let way = pbLmAngle(user, target);
  const visual = pbMhVisual(b, {
    layer: 'depth',
    y: () => (rock.isFlying ? rock.y : user.y + 1),
    draw: (ctx, t, age, { rock: { whole } }) => {
      if (rock.out <= 0) return;
      ctx.fillStyle = 'rgba(20, 14, 8, 0.3)';
      ctx.beginPath();
      ctx.ellipse(rock.x, rock.y + 1, 15 * size * rock.out, 5 * size * rock.out, 0, 0, Math.PI * 2);
      ctx.fill();
      rock.trail.forEach((at, i) => pbFxPieceAt(ctx, whole[0], at, size, { angle: at.spin, alpha: 0.3 - 0.1 * i }));
      pbFxPieceAt(ctx, whole[0], { x: rock.x, y: rock.y - rock.h }, size * rock.out, { angle: rock.spin });
    },
  });
  try {
    // It tears a boulder out of the ground...
    for (let i = 0; i < STOOPS; i++) {
      way = pbLmTurnTo(user, target, way, 0.3);
      pbZrHold(user, 'LiftsUp', 0);
      Object.assign(rock, { x: user.x + Math.cos(way) * 20 * k, y: user.y + Math.sin(way) * 12 * k + 1, h: 8 * k * (i / STOOPS), out: Math.min(1, (i + 1) / 6) });
      if (i === 1) {
        b.sfx('nm3mach_rip', 0.9, user.x, 1);
        b.shakeAdd(0.2);
        pbMhCrumbles(b, rock, 4, size * 0.7, 5, 1.6);
      }
      yield;
    }
    // ... heaves it over its head...
    for (let i = 0; i < HEAVES + HOLDS; i++) {
      way = pbLmTurnTo(user, target, way, 0.3);
      const u = pbNyEase(Math.min(1, (i + 1) / HEAVES)); // prettier-ignore
      pbZrHold(user, 'LiftsUp', i < 4 ? 1 : 2);
      Object.assign(rock, { x: user.x + Math.cos(way) * 20 * k * (1 - u), y: pbLmLerp(user.y + Math.sin(way) * 12 * k, user.y, u) + 1, h: pbLmLerp(8 * k, 90 * size, u) + (i > HEAVES ? 0.6 * Math.sin(i * 2) : 0) + user.z * u });
      yield;
    }
    // ... and hurls it at the foe.
    b.sfx('nm3mach_throw', 1, user.x, 1);
    b.threat(user, target, 'proj');
    b.shakeAdd(0.25);
    rock.isFlying = true;
    const from = { h: rock.h, far: Math.max(20, pbLmDistance(rock, target)) };
    let flown = 0, hasHit = false; // prettier-ignore
    for (let i = 0; i < 80 && !hasHit && flown < from.far * 1.5; i++) {
      if (i < 24) pbZrHold(user, 'HurlsRock', i < 3 ? 1 : i < 6 ? 2 : i < 16 ? 3 : 4);
      else if (i === 24) pbTfRest(user);
      const isThere = pbLmCanHit(target), u = Math.min(1, flown / from.far); // prettier-ignore
      if (isThere) way += pbLmWrap(pbLmAngle(rock, target) - way) * 0.08;
      rock.trail = [{ x: rock.x, y: rock.y - rock.h, spin: rock.spin }, ...rock.trail].slice(0, 3);
      flown += SPEED;
      rock.x += Math.cos(way) * SPEED;
      rock.y += Math.sin(way) * SPEED;
      rock.h = pbLmLerp(from.h, isThere ? target.z + target.bodyH * 0.5 : 6, u) + Math.sin(Math.PI * u) * 10 * k;
      rock.spin += 0.2 * (Math.cos(way) < 0 ? -1 : 1);
      const { minX, maxX, minY, maxY } = b.bounds;
      if (rock.x < minX - 6 || rock.x > maxX + 6 || rock.y < minY - 6 || rock.y > maxY + 6) break;
      hasHit = isThere && pbLmDistance(rock, target) < target.radius + 8;
      yield;
    }
    // It goes to pieces on it, and who is in the air falls straight down (the engine's rule).
    rock.out = 0;
    pbMhCrumbles(b, rock, rock.h, size * 0.9, 12, 2.4);
    b.sfx('d18th_boulder_hit', 0.9, rock.x, 0.9);
    b.sfx('rock', 0.7, rock.x, 1.1);
    const isAloft = target.types.includes('flying') || target.spec?.levitate || target.z > 2 || target.flies;
    const dealt = hasHit && b.hit(user, target, move, { frac: 1, kb: 1.4, kbAng: way, hitstop: 10, shake: 0.7, punch: 0.16, fx: 'spark', burst: false, impact: true, light: 0.3 });
    if (hasHit) slam(b, target.x, target.y + 1, 0.7, { ang: way, chunks: 3, hitstop: 8 });
    else b.miss(target, move);
    if (dealt && pbLmCanHit(target)) {
      target.rkSmacked = true;
      if (isAloft) yield* pbTkFalls(b, target);
    }
    for (let i = 0; i < 12; i++) yield;
    if (user.anim === 'HurlsRock') pbTfRest(user);
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
} // prettier-ignore
