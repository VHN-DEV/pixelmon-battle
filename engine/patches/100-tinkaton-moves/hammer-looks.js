// Engine patch 100-tinkaton-moves: what Tinkaton does with its hammer (what each shows: prelude.js).

/* ------------------------------------------------------------------------------------------------------------ Smack Down */

function* pbTkSmackDown(b, user, target, move, { slam }) {
  const k = user.scale, size = pbTkSize(user) * 1.3, RISES = 26, SPEED = 7.5, HIGH = 34 * k, AHEAD = 21 * k; // prettier-ignore
  const rock = { x: user.x, y: user.y, h: 0, spin: 0, isOut: false, trail: [] };
  let facing = pbLmAngle(user, target);
  const visual = pbTkVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, { rock: { stone } }) => {
      if (!rock.isOut) return;
      ctx.fillStyle = 'rgba(20, 14, 8, 0.3)';
      ctx.beginPath();
      ctx.ellipse(rock.x, rock.y + 1, 11 * size, 4 * size, 0, 0, Math.PI * 2);
      ctx.fill();
      rock.trail.forEach((at, i) => pbFxPieceAt(ctx, stone[0], at, size, { angle: at.spin, alpha: 0.32 - 0.1 * i }));
      pbFxPieceAt(ctx, stone[0], { x: rock.x, y: rock.y - rock.h }, size, { angle: rock.spin });
    },
  });
  /** `count` bits of stone fly off it, as fast as `speed`. */
  const chips = (count, speed) => {
    const rng = b.vrng;
    for (let n = 0; n < count; n++) {
      const a = rng.range(0, Math.PI * 2),
        v = rng.range(0.3, 1) * speed;
      b.fx.add({
        x: rock.x,
        y: rock.y,
        z: rock.h,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v * 0.5,
        vz: rng.range(0, 0.8) * speed,
        grav: 0.18,
        life: rng.int(16, 30),
        size: rng.range(1.4, 3.2) * k,
        size1: 1,
        stops: PB_TK_STOPS.stone,
        shape: 'px',
        add: false,
      });
    }
  };
  try {
    // It stamps: a rock leaps out of the ground before it, and it swings back...
    for (let i = 0; i < RISES; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.25);
      pbZrHold(user, i < 5 ? 'LowKick' : 'RoundSwing', i < 5 ? 1 : i < 22 ? 0 : i < 24 ? 1 : 2);
      if (i === 5) {
        rock.isOut = true;
        b.sfx('nm3tink_stone_up', 0.9, user.x);
        chips(14, 2.4);
        b.shakeAdd(0.12);
      }
      const u = Math.max(0, i - 5) / (RISES - 5);
      Object.assign(rock, {
        x: user.x + Math.cos(facing) * AHEAD,
        y: user.y + Math.sin(facing) * AHEAD * 0.6,
        h: 12 * k * u + Math.sin(Math.PI * u) * HIGH,
        spin: 2.4 * u,
      });
      yield;
    }
    // ... and as it comes down again, strikes it at the target.
    b.sfx('nm3tink_bat', 1, user.x);
    b.sfx('nm3tink_golf', 0.6, user.x);
    b.threat(user, target, 'proj');
    pbZrHold(user, 'RoundSwing', 3);
    pbTkBurst(b, 'star.flash', { x: rock.x, y: rock.y - rock.h }, { k: size * 0.9, ticks: 3 });
    chips(8, 3);
    b.shakeAdd(0.25);
    const from = { h: rock.h, far: Math.max(20, pbLmDistance(rock, target)) };
    let way = pbLmAngle(rock, target),
      flown = 0,
      hasHit = false;
    for (let i = 0; i < 80 && !hasHit && flown < from.far * 1.5; i++) {
      if (i === 8) pbZrHold(user, 'RoundSwing', 4);
      if (i === 16) pbTfRest(user);
      const isThere = pbLmCanHit(target),
        u = Math.min(1, flown / from.far);
      if (isThere) way += pbLmWrap(pbLmAngle(rock, target) - way) * 0.08;
      rock.trail = [{ x: rock.x, y: rock.y - rock.h, spin: rock.spin }, ...rock.trail].slice(0, 3);
      flown += SPEED;
      rock.x += Math.cos(way) * SPEED;
      rock.y += Math.sin(way) * SPEED;
      rock.h = pbLmLerp(from.h, isThere ? target.z + target.bodyH * 0.5 : 6, u) + Math.sin(Math.PI * u) * 16 * k;
      rock.spin += 0.36 * (Math.cos(way) < 0 ? -1 : 1);
      if (i % 3 === 0) chips(1, 0.6);
      const { minX, maxX, minY, maxY } = b.bounds;
      if (rock.x < minX - 6 || rock.x > maxX + 6 || rock.y < minY - 6 || rock.y > maxY + 6) break;
      hasHit = isThere && pbLmDistance(rock, target) < target.radius + 6;
      yield;
    }
    // It breaks on it, and who is in the air falls straight down (the engine's rule).
    rock.isOut = false;
    chips(26, 3.6);
    b.sfx('nm3tink_rock_land', 0.9, rock.x);
    const isAloft = target.types.includes('flying') || target.spec?.levitate || target.z > 2 || target.flies;
    const dealt =
      hasHit &&
      b.hit(user, target, move, {
        frac: 1,
        kb: 1.4,
        kbAng: way,
        hitstop: 10,
        shake: 0.6,
        punch: 0.16,
        fx: 'spark',
        burst: false,
        impact: true,
        light: 0.3,
      });
    if (hasHit) slam(b, target.x, target.y + 1, 0.7, { ang: way, chunks: 3, hitstop: 8 });
    else b.miss(target, move);
    if (dealt && pbLmCanHit(target)) {
      target.rkSmacked = true;
      if (isAloft) yield* pbTkFalls(b, target);
    }
    if (user.anim === 'RoundSwing') pbTfRest(user);
    for (let i = 0; i < 12; i++) yield;
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}

/** `f`, struck out of the air, comes down on the ground. */
function* pbTkFalls(b, f) {
  pbLmSay(b, f, `${f.name} FELL STRAIGHT DOWN!`, '#f0d0a0');
  Object.assign(f, { vz: Math.min(f.vz || 0, -3), z: Math.max(0, (f.z || 0) * 0.5) });
  for (let i = 0; i < 6; i++) yield;
  b.decals.crater?.(f.x, f.y, 8);
  b.sfx('og11_rock_smash', 0.6, f.x);
  pbTkSmokes(b, f, { x: f.x, y: f.y + 1 }, 8);
  b.shakeAdd(0.3);
}

/* -------------------------------------------------------------------------------------------------------- Gigaton Hammer */

/** A puff of smoke on each side of `at`, `gap` off it. */
function pbTkSmokes(b, user, at, gap) {
  for (const side of [-1, 1])
    pbTkBurst(b, 'smoke.puff', { x: at.x + side * gap, y: at.y }, { k: pbTkSize(user) * 1.5, ticks: 4, flip: side > 0 });
}

function* pbTkGigatonHammer(b, user, target, move, { plain }) {
  const run = plain(),
    size = pbTkSize(user),
    wind = { since: null, alpha: 0 };
  const visual = pbTkVisual(b, {
    layer: 'depth',
    y: () => user.y + 0.7,
    draw: (ctx, t, age, { wind: { gather } }) => {
      if (wind.alpha <= 0 || user.hidden) return;
      const n = b.tick - wind.since;
      // (the first two of them as it rises, then the two wide ones round and round)
      pbFxPieceAt(ctx, n < 8 ? gather[Math.floor(n / 4)] : pbFxFrame(gather.slice(2), n, 4), { x: user.x, y: user.y + 1 }, size, {
        alpha: wind.alpha,
        flip: Math.floor(n / 8) % 2 > 0,
      });
    },
  });
  let hasStruck = false;
  try {
    while (!run.next().done) {
      // (the engine holds it in the frames of this anim by hand: 0 and 3 with its hammer up, 4 the blow)
      const isUp = user.anim === 'Attack' && !hasStruck && (user.freezeFrame === 0 || user.freezeFrame === 3) && user.z > 0;
      if (isUp) wind.since ??= b.tick;
      wind.alpha = Math.max(0, Math.min(1, wind.alpha + (isUp ? 0.12 : -0.2)));
      if (user.anim === 'Attack' && user.freezeFrame === 4 && !hasStruck) {
        hasStruck = true;
        pbTkSmokes(
          b,
          user,
          { x: user.x + Math.cos(user.ang) * 34 * user.scale, y: user.y + Math.sin(user.ang) * 18 * user.scale + 2 },
          20 * user.scale,
        );
      }
      yield;
    }
  } finally {
    run.return();
    visual.dead = true;
  }
}
pbTkGigatonHammer.pbOwnSize = false;
