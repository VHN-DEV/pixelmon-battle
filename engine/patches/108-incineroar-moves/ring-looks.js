// Engine patch 108-incineroar-moves: what Incineroar does as it would in the ring (what each shows: prelude.js). Each keeps its move's own
// rules: the reach, the damage, the recoil, the stats that rise, how long the taunt lasts, and the clash of two who rush at each other.

/* ------------------------------------------------------------------------------------------------------- Darkest Lariat */

const PB_INC_LARIAT = { winds: 20, spins: 60, slows: 12, ends: 40 };

/** The heat of the disc of fire at its arms, `r` wide and flat as the ground is, its licks trailing round as it turns. */
function pbIncDiscHeat(dx, dy, r, turn) {
  const across = dx / r, down = dy / (r * 0.3), far = across * across + down * down; // prettier-ignore
  if (far > 1.7) return -1;
  return Math.min(0.88, (1 - Math.sqrt(far)) * 2.2) + 0.16 * Math.sin(Math.atan2(down, across) * 3 - turn * 2 + Math.sqrt(far) * 4);
}

/** The red blur its body is, from its feet to its arms: a spinning top, streaks running round it. */
function pbIncDrawBlur(ctx, user, turn, alpha) {
  const k = user.scale, feet = user.y - user.z + 1, high = Math.round(user.bodyH * 0.8); // prettier-ignore
  ctx.save();
  ctx.globalAlpha = 0.9 * alpha;
  for (let h = 0; h < high; h++) {
    const u = h / high, wide = (3 + 11 * u ** 0.7 + 1.6 * Math.sin(turn * 2 + h * 0.5)) * k, line = Math.floor(h / 2); // prettier-ignore
    ctx.fillStyle = '#c8362f';
    ctx.fillRect(user.x - wide, feet - h, 2 * wide, 1.4);
    // (two streaks a line, darker and lighter, that run across as it turns and come again behind it)
    for (const [colour, seed, long] of [
      ['#8a1228', 3, 1.1],
      ['#ef6a52', 11, 0.7],
    ]) {
      // prettier-ignore
      const from = ((pbLmNoise(line + seed) * 3 + turn * 0.9) % 3) - 1.5;
      const x0 = Math.max(-1, from), x1 = Math.min(1, from + long * (0.5 + pbLmNoise(line * 3 + seed))); // prettier-ignore
      if (x1 <= x0) continue;
      ctx.fillStyle = colour;
      ctx.fillRect(user.x + x0 * wide, feet - h, (x1 - x0) * wide, 1.4);
    }
  }
  ctx.restore();
}

function* pbIncDarkestLariat(b, user, target, move, { clash, dust }) {
  const k = user.scale, { winds, spins, slows, ends } = PB_INC_LARIAT, rng = b.vrng; // prettier-ignore
  const look = { ring: 0, turn: 0 }, reach = () => target.radius + 17 * k + 1; // prettier-ignore
  const arms = () => ({ x: user.x, y: user.y - user.z - user.bodyH * 0.78 });
  /** The disc, all of it behind its body, and the half that is nearer to us before it. */
  const disc = (isBefore) => (ctx, t) => {
    if (user.hidden || look.ring <= 0.03) return;
    const { x, y } = arms(), r = 36 * k * (0.35 + 0.65 * look.ring); // prettier-ignore
    if (isBefore) pbIncDrawBlur(ctx, user, look.turn, look.ring);
    ctx.save();
    if (isBefore) {
      ctx.beginPath();
      ctx.rect(x - r * 2, y - 2 * k, r * 4, r * 2);
      ctx.clip();
    }
    pbDrawFire(
      ctx,
      x,
      y,
      (dx, dy) => pbIncDiscHeat(dx, dy, r, look.turn),
      r * 1.3,
      t,
      { x: isBefore ? 1 : -1, y: 0 },
      1.5 * k,
      1 - look.ring,
    );
    ctx.restore();
  };
  const visuals = [false, true].map((isBefore) =>
    b.visual({ layer: 'depth', y: () => user.y + (isBefore ? 0.9 : -0.8), draw: disc(isBefore) }),
  );
  const spin = (by) => {
    look.turn += by;
    pbZrHold(user, 'LariatWhirl', Math.floor(look.turn / (Math.PI / 2.5)) % 5);
  };
  try {
    // It winds up, its arms catching fire...
    b.sfx('nm3inci_ignite', 0.9, user.x, 0.95);
    for (let i = 0; i < winds; i++) {
      if (pbLmCanHit(target)) user.face(pbLmAngle(user, target));
      pbZrHold(user, 'LariatWinds', i < 6 ? 0 : i < 13 ? 1 : 2);
      b.dimT = (0.12 * (i + 1)) / winds;
      for (const hand of ['lh', 'rh'])
        pbTfPuffs(b, user.pt(hand), -Math.PI / 2, i % 2, { speed: 0.5, spread: 3, size: [1.6, 2.6 + i * 0.08] });
      yield;
    }
    // ... whirls at the foe, faster and faster...
    b.threat(user, target, 'dash');
    user.melee = true;
    b.sfx('nm3inci_spin', 1, user.x, 1);
    let dealt = 0, isThere = false, pace = 0.6, turns = 0.32; // prettier-ignore
    for (let i = 1; i <= spins && pbLmCanHit(target); i++) {
      turns = Math.min(0.78, turns + 0.03);
      spin(turns);
      look.ring = Math.min(1, look.ring + 0.1);
      b.dimT = 0.12;
      if (i % 8 === 0) b.sfx('nm3inci_swish', 0.45, user.x, 1.1);
      if (i % 2 === 0) dust(b, user.x, user.y + 1, 1, 0.8);
      if (i % 4 === 0) b.decals.scorch(user.x + rng.range(-4, 4), user.y + 1, 3);
      if (i % 2 === 0) {
        const a = rng.range(0, Math.PI * 2), { x, y } = arms(), way = a + Math.PI / 2; // prettier-ignore
        pbTfPuffs(b, { x: x + Math.cos(a) * 33 * k, y: y + Math.sin(a) * 12 * k }, way, 1, { speed: 1.4, spread: 2, size: [1.8, 3.2] });
      }
      const far = pbLmDistance(user, target);
      if (i > 8 && far <= reach()) {
        isThere = true;
        break;
      }
      if (i > 6) {
        pace = Math.min(4.4, pace + 0.32);
        pbLmStep(b, user, pbLmAngle(user, target), Math.min(pace, Math.max(0, far - reach() + 1)));
      }
      yield;
    }
    // ... and its arms sweep the foe away, that spins too.
    const way = pbLmAngle(user, target) + 1;
    if (isThere && target.melee && target.action) return clash(b, user, target);
    const raised = target?.stages?.def || 0; // (the foe's Defense counts as if nothing had raised or lowered it: the move's own rule)
    if (isThere)
      dealt = b.hit(user, target, move, { frac: 1, kb: 3.6, kbAng: way, launch: 1.8, hitstop: 15, shake: 1.05, punch: 0.3, fx: 'dark', impact: true, burst: false, light: 0.3, mul14: raised >= 0 ? (2 + raised) / 2 : 2 / (2 - raised) }) || 0; // prettier-ignore
    if (dealt) {
      const at = pbLmBody(target);
      b.sfx('nm3inci_lariat', 1, target.x, 1);
      pbStrikeBurst(b, at.x, at.y, 34 * Math.max(k, target.bodyH / 40), PB_STRIKE.gold);
      pbTfPuffs(b, at, way, 12, { speed: 2.4, spread: 9, size: [3, 5.4], life: [14, 26] });
      pbLmSparks(b, at, PB_FIRE_EMBERS, 18, [2, 5.5]);
      dust(b, target.x, target.y, 8, 1.2);
      b.flash([255, 200, 120], 0.16, 4);
      const { ang } = target;
      b.visual({ layer: 'none', owner: 'arena', life: 20, update: (age) => !pbLmCanHit(target) || !!target.action || void target.face(ang + age * 0.9) }); // prettier-ignore
    } else if (target) b.miss(target, move);
    user.melee = false;
    for (let i = 0; i < slows; i++) {
      spin((turns = Math.max(0.15, turns * 0.85)));
      look.ring = Math.max(0, look.ring - 0.1);
      b.dimT = 0.12 * (1 - i / slows);
      yield;
    }
    // It stands, and throws up its arms for the crowd.
    if (pbLmCanHit(target)) user.face(pbLmAngle(user, target));
    for (let i = 0; i < ends; i++) {
      if (i < 14) pbZrHold(user, 'LariatEnd', 1 + Math.floor(i / 5));
      else pbZrHold(user, 'Win', i < 18 ? 1 : i < 23 ? 2 : 3 + (Math.floor((i - 23) / 6) % 2));
      if (i === 23) b.sfx('nm3inci_flare', 0.5, user.x, 1);
      yield;
    }
    pbTfRest(user);
  } finally {
    for (const visual of visuals) visual.dead = true;
    b.dimT = 0;
    Object.assign(user, { melee: false, freezeFrame: null, tilt: 0 });
  }
}

/* ------------------------------------------------------------------------------------------------------------ Take Down */

/** A side of the ring behind it: two posts out of the ground (`up` of them), and three ropes, bent `bend` px back where it leans on them. */
function pbIncDrawRopes(ctx, { ring }, at, way, k, up, bend) {
  const back = way + Math.PI, isRight = Math.cos(way) >= 0 ? 1 : -1, high = 43 * k * up, half = 24 * k; // prettier-ignore
  // (it slants, as the sides of the sheet's ring do: seen from the end it would be one line)
  const ends = [-1, 1].map((side) => ({ x: at.x - side * half * 0.42 * isRight, y: at.y + side * half * 0.62 }));
  const post = ({ x, y }) => {
    const { img, x: fromX, y: fromY, w, h, px } = ring.post[0], shown = Math.max(1, Math.round(h * up)); // prettier-ignore
    ctx.drawImage(img, fromX, fromY, w, shown, x - px * k, y - shown * k, w * k, shown * k);
  };
  ctx.imageSmoothingEnabled = false;
  post(ends[0]);
  for (const level of [0.3, 0.52, 0.74]) {
    const path = () => {
      const [from, to] = ends, middle = { x: at.x + Math.cos(back) * bend * 2, y: at.y + Math.sin(back) * bend * 1.2 }; // prettier-ignore
      ctx.beginPath();
      ctx.moveTo(from.x, from.y - high * level);
      ctx.quadraticCurveTo(middle.x, middle.y - high * level, to.x, to.y - high * level);
      ctx.stroke();
    };
    for (const [wide, colour] of [
      [3, '#0a0a12'],
      [1.3, '#8c8cc8'],
    ]) {
      // prettier-ignore
      ctx.lineWidth = wide * k;
      ctx.strokeStyle = colour;
      path();
    }
  }
  post(ends[1]);
}

function* pbIncTakeDown(b, user, target, move, { clash, dust }) {
  const k = pbIncSize(user), BACK = 10, LEANS = 12, RUNS = 48, aim = { facing: pbLmAngle(user, target) }; // prettier-ignore
  const ropes = { up: 0, bend: 0, way: aim.facing, x: user.x - Math.cos(aim.facing) * 26 * k, y: user.y - Math.sin(aim.facing) * 18 * k };
  const visual = pbIncVisual(b, {
    layer: 'depth',
    y: () => ropes.y - 1,
    draw: (ctx, t, age, fx) => ropes.up > 0.02 && pbIncDrawRopes(ctx, fx, ropes, ropes.way, k, ropes.up, ropes.bend),
  });
  try {
    // It runs back into the ropes...
    b.sfx('og11_stomp', 0.4, user.x, 1.2);
    for (let i = 0; i < BACK; i++) {
      ropes.up = Math.min(1, (i + 1) / 7);
      user.face(aim.facing + Math.PI);
      pbIncRuns(user, i);
      pbLmStep(b, user, aim.facing + Math.PI, 2 * k);
      yield;
    }
    // ... throws itself into them...
    b.sfx('nm3inci_rope', 0.9, user.x, 1);
    for (let i = 0; i < LEANS; i++) {
      aim.facing = pbLmTurnTo(user, target, aim.facing, 0.3);
      pbZrHold(user, 'RopeLean', 0);
      ropes.bend = 9 * k * Math.sin((Math.min(1, (i + 1) / 7) * Math.PI) / 2);
      if (i < 7) pbLmStep(b, user, ropes.way + Math.PI, 1.1 * k);
      yield;
    }
    // ... and they hurl it at the foe, an arm out before it.
    Object.assign(user, { melee: true, ghost: true });
    b.threat(user, target, 'dash');
    b.sfx('ag31ma_td_launch', 0.9, user.x, 1);
    dust(b, user.x, user.y, 6, 1.2);
    b.shakeAdd(0.25);
    const { bend } = ropes;
    const swings = (i) => {
      ropes.bend = bend * Math.cos(i * 0.85) * Math.max(0, 1 - i / 16);
      ropes.up = Math.min(1, Math.max(0, (30 - i) / 8));
    };
    let ran = 0;
    // (as the engine's: it gathers speed, and hardly turns any more)
    const hasReached = yield* pbIncHurls(b, user, target, aim, RUNS, (i, near) => {
      swings((ran = i));
      if (near) pbZrHold(user, 'LariatTurn', 1);
      else pbIncRuns(user, i * 1.5);
      if (i % 2 === 0) dust(b, user.x, user.y, 1, 0.9);
      if (i % 3 === 0) user.afterimage([255, 150, 120], 8, { tintA: 0.5, alpha0: 0.35 });
      if (i % 4 === 0) b.sfx('og11_stomp', 0.3, user.x, 1.1);
    });
    if (hasReached && target.melee && target.action) return clash(b, user, target);
    let dealt = 0;
    if (hasReached)
      dealt = b.hit(user, target, move, { frac: 1, kb: 6.2, kbAng: aim.facing, hitstop: 14, shake: 1.2, punch: 0.26, fx: 'spark', launch: 2.8, burst: false, impact: true, impactDelay: 2, hitSfx: [['ag31ma_td_crash', 1, 1], ['skull_impact', 0.55, 0.8]] }) || 0; // prettier-ignore
    else b.miss(target, move);
    if (dealt) {
      const { x, y } = pbLmBody(target);
      pbStrikeBurst(b, x, y, 36 * Math.max(k, target.bodyH / 40), PB_STRIKE.gold);
      pbLmSparks(b, { x, y }, PB_FIRE_EMBERS, 14, [2, 5]);
      dust(b, target.x, target.y, 10, 1.4);
      b.decals.crater((user.x + target.x) / 2, (user.y + target.y) / 2 + 1, 6 * k);
      b.sfx('crowd_gasp', 0.3);
    }
    user.melee = user.ghost = false;
    // its arm sweeps through; it staggers under the blow it dealt, or, missing, runs on
    for (let i = 0; i < 40; i++) {
      swings(++ran);
      if (i < 13) pbZrHold(user, 'LariatTurn', Math.min(5, 1 + Math.floor(i / 3)));
      else if (dealt) pbZrHold(user, 'Winces', i < 20 ? 0 : i < 28 ? 1 : 2);
      else pbZrHold(user, 'LariatTurn', i < 24 ? 6 : 7);
      if (!hasReached && i < 10) pbLmStep(b, user, aim.facing, 5 - i * 0.5);
      if (dealt && i === 6) pbTfRecoil(b, user, dealt, 4);
      if (dealt && i > 5 && i < 18) pbLmStep(b, user, aim.facing + Math.PI, 2.4 * (1 - (i - 5) / 13));
      yield;
    }
    if (!hasReached) user.stagger = 18;
    pbTfRest(user);
  } finally {
    visual.dead = true;
    Object.assign(user, { melee: false, ghost: false, freezeFrame: null, tilt: 0 });
  }
}

/** Runs at the foe, faster every tick (3 to 9.5 px), and turns after it but slowly: true once it reaches it. onStep(i, near) each tick. */
function* pbIncHurls(b, user, target, aim, ticks, onStep) {
  aim.facing = pbLmAngle(user, target);
  for (let i = 0; i < ticks; i++) {
    if (pbLmCanHit(target)) aim.facing += pbLmWrap(pbLmAngle(user, target) - aim.facing) * 0.12;
    user.face(aim.facing);
    pbLmStep(b, user, aim.facing, Math.min(9.5, 3 + i * 0.55));
    user.kvx = user.kvy = 0;
    const gap = pbLmDistance(user, target) - user.radius - target.radius;
    onStep(i, gap < 40);
    if (pbLmCanHit(target) && gap <= 10) return true;
    yield;
  }
  return false;
}

/* ---------------------------------------------------------------------------------------------------------- Throat Chop */

/** The bands of the magenta fire round its hand (pbDrawFire's `styles`), coolest first. */
const PB_INC_NIGHT_FIRE = [[[70, 6, 96], 0.45], [[140, 16, 170], 0.9], [[214, 44, 226], 1], [[244, 104, 250], 1], [[255, 178, 255], 1], [[255, 240, 255], 1]]; // prettier-ignore

function* pbIncThroatChop(b, user, target, move, helpers) {
  const k = user.scale;
  yield* pbMtCloseIn(b, user, target, move, helpers, {
    gather: 20,
    stand: (i) => {
      if (i === 0) {
        b.sfx('blade', 0.35, user.x, 0.6);
        b.sfx('og11_dark_whoosh', 0.4, user.x, 0.8);
      }
      pbZrHold(user, 'PalmSlam', i < 6 ? 1 : 2);
      if (i > 5) pbLmInflow(b, pbIncFist(user), PB_INC_NIGHT_STOPS, { near: 8, far: 26 });
    },
    rush: (i) => {
      pbZrHold(user, 'PalmSlam', 2); // (its arm stays up as it leaps at the foe)
      user.z = Math.max(0, 5 * Math.sin(Math.min(1, i / 12) * Math.PI)) * k;
    },
    trail: [214, 60, 230],
    draw: (ctx, t, fx, { power }) => {
      const { x, y } = pbIncFist(user), r = (3 + 3.5 * power) * k; // prettier-ignore
      helpers.glow(ctx, x, y, 20 * k * power, [224, 60, 240], 0.55);
      pbDrawFire(
        ctx,
        x,
        y,
        (dx, dy) => pbFireBallHeat(dx, dy, r, PB_FIRE_UP),
        r * 2.6,
        t,
        PB_FIRE_UP,
        1,
        1 - Math.min(1, power * 3),
        PB_INC_NIGHT_FIRE,
      );
    },
    *strike(land, state) {
      const { facing } = state;
      user.z = 0;
      for (let i = 0; i < 20; i++) {
        state.power = Math.min(1, (14 - i) / 8);
        pbZrHold(user, 'PalmSlam', i < 2 ? 2 : i < 8 ? 3 : i < 13 ? 4 : i < 17 ? 5 : 6);
        if (i === 2) {
          b.sfx('og11_chop', 0.9, user.x, 1);
          const isLeft = Math.cos(facing) < 0, at = { x: target.x - Math.cos(facing) * target.radius * 0.5, y: target.y - target.z - target.bodyH * 0.6 }; // prettier-ignore
          const long = 34 * Math.max(k, target.bodyH / 36), life = 14; // prettier-ignore
          if (
            land({
              frac: 1,
              kb: 2.4,
              hitstop: 12,
              shake: 0.7,
              punch: 0.16,
              fx: 'dark',
              burst: false,
              hitSfx: [
                ['hit_heavy', 0.9, 0.85],
                ['og11_thud', 0.5, 1.1],
              ],
            }) > 0
          ) {
            // prettier-ignore
            // the mark of its hand across the foe's throat
            b.visual({ layer: 'top', owner: 'arena', life, draw: (ctx, t, age) => pbIncDrawCrescent(ctx, at, isLeft ? 1.9 : 1.2, long * (0.7 + 0.3 * Math.min(1, age / 3)), long * 0.2, PB_INC_NIGHT, (life - age) / 7) }); // prettier-ignore
            pbLmSparks(b, at, PB_INC_NIGHT_STOPS, 18, [1.6, 4.6]);
            b.flash([210, 70, 230], 0.12, 4);
            b.text(at.x, at.y - target.bodyH * 0.5, '...!', { kind: 'status', color: '#d8c8ff', life: 40 });
          }
        }
        yield;
      }
      pbTfRest(user);
    },
  });
}

/* -------------------------------------------------------------------------------------------------------------- Bulk Up */

/** The bands of the white light it stands in (pbDrawFire's `styles`), coolest first. */
const PB_INC_WHITE_FIRE = [[[120, 140, 190], 0.2], [[170, 190, 230], 0.4], [[206, 220, 246], 0.55], [[232, 240, 255], 0.65], [[246, 250, 255], 0.7], [[255, 255, 255], 0.75]]; // prettier-ignore

function* pbIncBulkUp(b, user, target) {
  const k = user.scale, BEATS = 28, ROARS = 34, glow = { power: 0 }; // prettier-ignore
  const visual = b.visual({
    layer: 'depth',
    y: () => user.y - 0.8,
    draw: (ctx, t) => {
      if (glow.power <= 0.02 || user.hidden) return;
      const high = user.bodyH,
        wide = 17 * k; // (a cloak as tall as it is, wider than its shoulders)
      const heatAt = (dx, dy) =>
        1.5 * pbFireHeat(dx, dy > 0 ? Math.max(0, dy - high * 0.2) : Math.min(0, dy + high * 0.35), wide, PB_FIRE_UP, 1.7);
      pbDrawFire(ctx, user.x, user.y - user.z - high * 0.6, heatAt, high * 1.3, t, PB_FIRE_UP, 1.5 * k, 1 - glow.power, PB_INC_WHITE_FIRE);
    },
  });
  try {
    if (pbLmCanHit(target)) user.face(pbLmAngle(user, target));
    // It beats its chest, one fist after the other...
    for (let i = 0; i < BEATS; i++) {
      pbZrHold(user, 'ChestThump', i < 24 ? Math.floor(i / 4) % 4 : 5);
      if (i % 8 === 4 && i < 24) {
        b.sfx('og11_thud', 0.45, user.x, 1.1 - i * 0.006);
        b.shakeAdd(0.1);
        pbLmSparks(b, { x: user.x, y: user.y - user.z - user.bodyH * 0.55 }, PB_FIRE_EMBERS, 5, [1, 2.4]);
      }
      glow.power = Math.min(0.5, i / 50);
      yield;
    }
    // ... and roars, twice its size in white light.
    b.sfx('dbt_roar', 0.45, user.x, 0.9);
    b.sfx('lg13r3f_power_surge', 0.5, user.x, 0.95);
    b.shakeAdd(0.35);
    b.decals.crack(user.x, user.y + 1, 12 * k, 0.3);
    b.flash([230, 238, 255], 0.12, 4);
    const { x, y } = pbLmBody(user);
    for (const [stat, says, color, up] of [
      ['atk', 'ATTACK ROSE!', '#ff9a6a', 46],
      ['def', 'DEFENSE ROSE!', '#ffc27a', 34],
    ]) {
      // prettier-ignore
      b.changeStage(user, stat, 1);
      b.text(x, y - up, says, { kind: 'status', color, life: 50 });
    }
    for (let i = 0; i < ROARS; i++) {
      pbZrHold(user, 'ChestThump', i < 26 ? 7 + (Math.floor(i / 5) % 2) : 6);
      glow.power = i < 5 ? 0.5 + (i + 1) * 0.1 : Math.min(1, (ROARS - i) / 12);
      yield;
    }
    pbTfRest(user);
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}

/* ---------------------------------------------------------------------------------------------------------------- Taunt */

/** It points at the foe, round whom a red target closes, and beckons. */
function* pbIncMocks(b, user, target) {
  const POINTS = 34, k = Math.min(2, Math.max(pbIncSize(user), (target.bodyH * 0.9) / 31)); // prettier-ignore
  b.sfx('og11_bellow', 0.35, user.x, 1.3);
  pbIncVisual(b, {
    layer: 'top',
    life: POINTS + 26,
    draw: (ctx, t, age, { mark }) => {
      if (age < 8 || !pbLmCanHit(target)) return;
      const u = Math.min(1, (age - 8) / 9), size = k * (2.1 - 1.1 * (1 - (1 - u) ** 2)); // prettier-ignore
      pbFxPieceAt(ctx, mark.target[0], pbLmBody(target), size, {
        angle: (1 - u) * 1.6,
        alpha: Math.min(u + 0.2, (POINTS + 26 - age) / 10),
      });
    },
  });
  for (let i = 0; i < POINTS; i++) {
    if (pbLmCanHit(target)) user.face(pbLmAngle(user, target));
    pbZrHold(user, 'PointsAt', i < 6 ? 0 : i < 26 ? 1 : 2);
    if (i === 17) b.sfx('og11_clap', 0.5, target.x, 1.5);
    yield;
  }
  for (let i = 0; i < 34; i++) {
    pbZrHold(user, 'Beckons', [0, 1, 2, 3][Math.floor(i / 5) % 4]);
    if (i % 20 === 8) b.sfx('og11_bellow', 0.3, user.x, 1.6);
    yield;
  }
}

function* pbIncTaunt(b, user, target, move, helpers) {
  yield* pbGgTaunt(b, user, target, move, helpers, pbIncMocks);
}
