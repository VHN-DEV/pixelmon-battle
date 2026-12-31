// Engine patch 119-shadow-lugia: Shadow Storm, the other move only Shadow Lugia has (what it shows: prelude.js).

/** The dark whirlwind's shades (pbLsDrawStorm). */
const PB_SL_STORM = { air: [[44, 14, 62], 0.5], haze: [[128, 66, 178], 0.16], 0: [[238, 210, 255], 0.95], 1: [[156, 92, 212], 0.9], 2: [[72, 30, 108], 0.85] }; // prettier-ignore
/** The sheet's blades of darkness that whirl in it: how high (of its height), how far round, how fast. */
const PB_SL_GALE = [[0.16, 0.2, 0.2], [0.34, 0.7, 0.17], [0.5, 0.1, 0.19], [0.66, 0.55, 0.15], [0.8, 0.9, 0.17], [0.94, 0.35, 0.14]]; // prettier-ignore

function* pbShadowStorm(b, user, target, move, { glow, dust }) {
  const rng = b.vrng, k = user.scale * 0.65, GATHER = 40, ROLLS = 44, CARRIES = 52, FADES = 20, loop = `sl${user.side}`; // prettier-ignore
  // (as high as Shadow Lugia itself, or a larger foe)
  const height = Math.max(user.bodyH, target.bodyH) * 1.25, half = Math.max(height / 2.1, target.radius * 1.8), storm = { x: user.x, y: user.y, rise: 0, wide: 1, alpha: 1 }; // prettier-ignore
  let way = pbLmAngle(user, target), dealt = 0, time = 0; // prettier-ignore
  const caught = new Map(); // the foes in it, and how high each was before
  const visuals = pbLsRaiseStorm(b, storm, height, half, k, PB_SL_STORM);
  visuals.push(
    b.visual({
      layer: 'ground',
      owner: 'arena',
      draw: (ctx) => {
        ctx.save();
        ctx.fillStyle = pbLmRgba(PB_SL_DARK, 0.45 * storm.alpha * storm.rise);
        ctx.beginPath();
        ctx.ellipse(storm.x, storm.y + 2, half * 0.8 * storm.wide, half * 0.3 * storm.wide, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        glow(ctx, storm.x, storm.y, half * 1.7 * storm.rise, PB_SL_LIGHT.colors.halo, 0.45 * storm.alpha);
      },
    }),
    ...[-1, 1].map((side) =>
      pbSlVisual(b, {
        layer: 'depth',
        owner: 'arena',
        y: () => storm.y + side * 1.6,
        draw: (ctx, t, age, { blast }) => {
          for (const [high, turn, speed] of PB_SL_GALE) {
            const a = turn * Math.PI * 2 + t * speed, r = half * storm.wide * (0.3 + 0.8 * high); // prettier-ignore
            if (Math.sin(a) > 0 !== side > 0 || high > storm.rise) continue;
            const pieces = Math.cos(a) < 0 ? blast.left : blast.right;
            pbFxPieceAt(ctx, pbFxFrame(pieces, t + turn * 20, 3), { x: storm.x + Math.cos(a) * r, y: storm.y - high * height + Math.sin(a) * r * 0.3 }, user.scale * 0.9, { alpha: storm.alpha }); // prettier-ignore
          }
        },
      }),
    ),
  );
  /** Darkness whirled round it, and what it tears off the ground. */
  const whirls = (count) => {
    for (let n = 0; n < count; n++) {
      const a = rng.range(0, Math.PI * 2), high = rng.range(0, storm.rise), r = half * (0.4 + 0.8 * high); // prettier-ignore
      b.fx.add({ x: storm.x + Math.cos(a) * r, y: storm.y + Math.sin(a) * r * 0.35, z: high * height, vx: -Math.sin(a) * 4, vy: Math.cos(a) * 1.4, vz: rng.range(0.5, 1.8), life: rng.int(10, 20), size: rng.range(1.6, 3), stops: high < 0.12 ? PB_CM_DUST : n % 3 ? PB_SL_STOPS.dark : PB_SL_STOPS.light, shape: 'streak', stretch: 3 }); // prettier-ignore
    }
  };
  /** It catches every foe it runs into, carries them round and round and tears at them. */
  const carries = () => {
    time++;
    for (const foe of pbLmFoesNear(b, user, target, storm, half * 0.55)) {
      if (caught.has(foe)) continue;
      caught.set(foe, { floor: foe.z, since: time });
      if (strikes(foe, 0.12, { hitstop: 5, shake: 0.6, punch: 0.1 })) pbLmSay(b, foe, 'CAUGHT IN THE STORM!', '#d9a8ff');
      else caught.set(foe, null); // (it guarded, or got away)
    }
    for (const [foe, held] of caught) {
      if (!held || !pbLmCanHit(foe)) continue;
      const now = time - held.since;
      foe.x = pbLmLerp(foe.x, storm.x, 0.2);
      foe.y = pbLmLerp(foe.y, storm.y, 0.2);
      foe.z = held.floor + Math.min(0.3 * height, now * 0.9) + 2.5 * Math.sin(now * 0.3);
      foe.vz = 0;
      foe.face(now * 0.45);
      if (now % 13 === 12 && now < 40) strikes(foe, 0.12, { hitstop: 2, shake: 0.3, stream: true });
    }
  };
  const strikes = (foe, frac, more) => {
    const hurt = b.hit(user, foe, move, { frac, kb: 0, fx: 'dark', burst: false, impact: false, ...more }) || 0;
    dealt += hurt;
    return hurt > 0;
  };
  b.camWide = { x: (user.x + target.x) / 2, y: Math.min(user.y, target.y) - 45, l: Math.abs(user.x - target.x) / 2 + 80, t: Math.abs(user.y - target.y) / 2 + 150, b: Math.abs(user.y - target.y) / 2 + 80, owner: user }; // prettier-ignore
  try {
    // 1. It beats its wings, faster and faster, and the darkness it draws in rises before it as a whirlwind.
    b.threat(user, target, 'proj');
    b.loopStart(loop, 'og11_wind_bed', 0.6, user.x);
    b.sfx('lg13r3a_dark_gather', 0.9, user.x, 0.8);
    for (let i = 0; i < GATHER; i++) {
      const u = (i + 1) / GATHER;
      way = pbLmTurnTo(user, target, way, 0.2);
      pbLsHold(user, 'FrontBeat', Math.floor(i * (0.4 + 0.3 * u)) % 10);
      if (i % 14 === 0) b.sfx('wing_flap', 0.9, user.x, 0.75);
      const ahead = user.radius * 0.9 + 14; // prettier-ignore
      Object.assign(storm, { x: user.x + Math.cos(way) * ahead, y: user.y + Math.sin(way) * ahead, rise: 0.55 * pbLmEaseOut(u), wide: 0.45 + 0.2 * u, alpha: Math.min(1, 3 * u) });
      pbLmInflow(b, { x: storm.x, y: storm.y - storm.rise * height * 0.5 }, PB_SL_STOPS.dark, { near: 50, far: 60 + user.bodyH, life: 14, size: [1.6, 3.2] });
      whirls(1 + Math.floor(3 * u));
      b.dimT = 0.38 * u;
      b.shakeAdd(0.02 * u);
      yield;
    }
    // 2. It flings its wings open and sends it off: it grows, and tears up the ground on its way, until it has the target in it.
    b.sfx('mf4_typhoon', 0.9, user.x, 0.85);
    b.sfx('og11_dark_whoosh', 0.9, user.x, 0.7);
    b.shakeAdd(0.4);
    let i = 0;
    for (; i < ROLLS && !caught.has(target); i++) {
      pbLsHold(user, 'WingsBurst', i < 12 ? 5 + Math.floor(i / 4) : 8);
      const left = pbLmDistance(storm, target); // prettier-ignore
      if (pbLmCanHit(target) && left > 6) way = pbLmAngle(storm, target);
      pbLmStep(b, storm, way, Math.min(left > 6 || !pbLmCanHit(target) ? 6.4 : left, 2 + i * 0.5));
      Object.assign(storm, { rise: Math.min(1, 0.55 + i * 0.03), wide: Math.min(1, 0.65 + i * 0.025) });
      whirls(5);
      if (i % 3 === 0) dust(b, storm.x + rng.range(-0.4, 0.4) * half, storm.y, 2, 1.4);
      if (i % 5 === 2) b.decals.crack(storm.x + rng.range(-10, 10), storm.y + rng.range(-3, 5), rng.range(12, 22), rng.range(0, Math.PI * 2));
      b.shakeAdd(0.03);
      b.dimT = 0.38;
      carries();
      yield;
    }
    // 3. It whirls whoever it caught round and round...
    const isCaught = [...caught.values()].some(Boolean);
    for (i = 1; i <= (isCaught ? CARRIES : 0); i++) {
      if (i < 6) pbLsHold(user, 'WingsBurst', 8);
      else pbLsHold(user, 'FrontBeat', Math.floor(i / 2) % 10);
      Object.assign(storm, { rise: Math.min(1, storm.rise + 0.04), wide: i < CARRIES - 10 ? Math.min(1, storm.wide + 0.03) : storm.wide - 0.045 });
      whirls(5);
      carries();
      b.shakeAdd(0.024);
      b.dimT = 0.38;
      yield;
    }
    // 4. ... and bursts, throwing them out.
    if (isCaught) {
      for (const [foe, held] of caught)
        if (held && pbLmCanHit(foe) && strikes(foe, 0.52, { kb: 6.5, kbAng: way + rng.range(-0.4, 0.4), hitstop: 13, shake: 1.2, punch: 0.26, launch: 2, impact: true }))
          pbLmBurst(b, foe, { stops: PB_SL_STOPS.light, count: 26, ring: 60 + half * 0.5, speed: [2, 6], size: [1.6, 3], shape: 'streak' });
      b.sfx('dbv4m_dark_impact', 1, storm.x);
      b.sfx('rg37md_hu_burst', 0.9, storm.x, 0.8);
      b.flash([214, 170, 255], 0.2, 5);
      pbBreakGround(b, storm.x, storm.y + 1, Math.min(36, half * 0.45));
    }
    if (!dealt) b.miss(target, move);
    for (i = 0; i < FADES; i++) {
      if (i === 6) pbTfRest(user);
      Object.assign(storm, { wide: storm.wide + 0.07, alpha: 1 - (i + 1) / FADES });
      b.dimT = 0.38 * (1 - i / FADES);
      yield;
    }
  } finally {
    for (const visual of visuals) visual.dead = true;
    b.loopStop(loop);
    if (b.camWide?.owner === user) b.camWide = null;
    user.freezeFrame = null;
  }
} // prettier-ignore
