// Engine patch 84-rayquaza-flight: Rayquaza's Twister, as its Mega form uses it in the film "Hoopa and the Clash of Ages": it shoots up into
// black clouds that gather over the foe and flies round and round in them, seen here and gone there, its whiskers like golden lightning;
// what it stirs up comes down as a whirlwind of black cloud and golden lightning, which sucks the foe in. As strong as the engine's own.

/** Ticks of each part, what it does in them: it rises, circles in the clouds, the whirlwind comes down and after the foe, holds it, and it comes back. */
const PB_RQ_TWISTER = { rises: 24, circles: 28, falls: 14, hunts: 36, holds: 36, returns: 26 };
/** What share of its damage it does as it catches the foe, as it tears at it (four times while it holds it) and as the lightning strikes: 1 in all. */
const PB_RQ_TWISTER_HITS = { catches: 0.2, tears: 0.1, strikes: 0.4 };
/** How far round it flies a tick, radians. */
const PB_RQ_ROUNDS = 0.15;

function* pbRqTwister(b, user, target, move, { glow, plain }) {
  // (the 2.5D and 3D views have a whirlwind of their own for the engine's playing of it, and no storm to fly up into)
  if (b.pbIs3DView) return yield* plain();
  const T = PB_RQ_TWISTER, HITS = PB_RQ_TWISTER_HITS, { w: W, round: ROUND, body, flat, foot: FOOT, out: OUT } = PB_RQ_STORM, rng = b.vrng, k = user.scale, R = ROUND * k, home = { x: user.x, y: user.y, z: user.z };
  const sky = Math.round(Math.max(92, target.bodyH / k + 62)), art = pbRqStorm(sky), foot = Math.min(44, Math.max(27, Math.max(target.radius * 1.3, target.bodyH * 0.8) / k));
  // it goes round the way that takes it up to them from its own side
  const side = user.x <= target.x ? 1 : -1;
  const storm = { x: target.x, y: target.y, side, round: 0, turned: 0, gather: 0, scatter: 0, down: 0, thin: 0, whiskers: 0, strikes: 0, flash: 0, flashAt: { x: 0, d: 0 }, foot, head: Math.min(84, Math.max(70, foot * 2)) };
  let dealt = 0, at = side > 0 ? Math.PI * 0.6 : Math.PI * 0.4;
  /** Where it is on its round: as high over the clouds' floor as the storm has its body. */
  const onRound = () => ({ x: storm.x + Math.cos(at) * R, y: storm.y + Math.sin(at) * R * flat, z: (sky + body - PB_RQ_LIFT) * k });
  const layer = (name, of) => b.visual({ ...of, draw: (ctx, t) => {
    if (!storm.gather || storm.scatter >= 1) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(art.at(storm, t)[name].ctx.canvas, storm.x - (W / 2) * k, storm.y - (art.h - FOOT) * k, W * k, art.h * k);
    ctx.restore();
  } }); // prettier-ignore
  const visuals = [
    b.visual({ layer: 'ground', draw: (ctx) => {
      // its shadow, and its light on the ground
      const dark = storm.gather * (1 - storm.scatter), r = OUT * k;
      if (dark <= 0) return;
      ctx.save();
      ctx.translate(storm.x, storm.y);
      ctx.scale(1, 0.5);
      const shade = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.15);
      for (const [at, a] of [[0, 0.5], [0.6, 0.34], [1, 0]]) shade.addColorStop(at, `rgba(8, 8, 20, ${a * dark})`);
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2);
      ctx.fill();
      if (storm.down >= 1) glow(ctx, 0, 0, foot * k * 2.4, [255, 200, 70], (0.3 + 0.4 * storm.flash) * (1 - storm.thin));
      ctx.restore();
    } }),
    layer('clouds', { layer: 'depth', y: () => storm.y - R * flat - 4 }),
    layer('back', { layer: 'depth', y: () => storm.y - 2 }),
    layer('front', { layer: 'depth', y: () => storm.y + target.radius * 0.5 + 2 }),
    layer('over', { layer: 'depth', y: () => storm.y + R * flat + 6 }),
    layer('gold', { layer: 'top' }),
    b.visual({ layer: 'top', draw: (ctx) => {
      // the light round its whiskers
      if (!storm.whiskers) return;
      for (let i = 0; i < 5; i++) {
        const a = storm.round - side * i * 0.45;
        glow(ctx, storm.x + Math.cos(a) * R, storm.y - (sky + body) * k + Math.sin(a) * R * flat, (22 - i * 2) * k, [255, 190, 50], (0.42 - i * 0.07) * storm.whiskers);
      }
    } }),
  ]; // prettier-ignore
  const cam = { x: user.x, y: user.y - 60, l: 120, t: 120, b: 60 };
  let ticks = 0;
  /** What goes on through all of it: the sky darkens, lightning flashes in it, its round, the camera. joins: 0 at home, 1 on its round. */
  const tick = (joins) => {
    (at += side * PB_RQ_ROUNDS), (storm.turned += PB_RQ_ROUNDS), (storm.flash *= 0.8), ticks++;
    // (once the whirlwind is down it goes on by itself, as the engine has it, though its maker is struck out of the clouds)
    storm.whiskers = b.rkDetaching ? 0 : pbRqEase(storm.gather, 0.7, 1) * (1 - pbRqEase(storm.scatter, 0, 0.5));
    const to = onRound();
    user.x = pbLmLerp(home.x, to.x, joins), user.y = pbLmLerp(home.y, to.y, joins), user.z = pbLmLerp(home.z, to.z, joins), user.vz = 0;
    user.face(at + (side * Math.PI) / 2);
    user.pbRqTrack = flat;
    // (its whiskers start at its head, which is some way before its middle)
    const head = user.pt('head');
    storm.round = Math.atan2((head.y - storm.y + (sky + body) * k) / flat, head.x - storm.x);
    if (storm.strikes) storm.strikes--;
    b.dimT = 0.26 * storm.gather * (1 - storm.scatter);
    if (storm.gather > 0.8 && !storm.scatter && ticks % 13 === 0) {
      const a = pbLmNoise(ticks) * Math.PI * 2, far = OUT * (0.35 + 0.4 * pbLmNoise(ticks + 1));
      (storm.flash = 1), (storm.flashAt = { x: Math.cos(a) * far, d: Math.sin(a) * far });
      b.sfx(ticks % 26 ? 'thunder' : 'zap', 0.45, storm.x, 0.8 + 0.3 * pbLmNoise(ticks));
      b.addLight(storm.x, storm.y, 150, [255, 214, 110], 0.7, 8);
    }
    const xs = [home.x, storm.x - (OUT + 6) * k, storm.x + (OUT + 6) * k], view = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: storm.y - sky * k * 0.5, l: (Math.max(...xs) - Math.min(...xs)) / 2, t: (sky * 0.5 + OUT * flat + 20) * k, b: sky * k * 0.5 + 45 };
    for (const key of Object.keys(cam)) cam[key] = pbLmLerp(cam[key], view[key], 0.09);
    if (!b.rkDetaching) b.camWide = { ...cam, owner: user };
  };
  /** Wind round the foot of the whirlwind: dust, torn cloud, sparks. */
  const swirl = (count) => {
    for (let i = 0; i < count; i++) {
      const a = rng.range(0, Math.PI * 2), r = foot * k * rng.range(0.9, 1.9), isSpark = rng.chance(0.25);
      b.fx.add({ x: storm.x + Math.cos(a) * r, y: storm.y + Math.sin(a) * r * 0.45, z: rng.range(0, 30), vx: -Math.sin(a) * 4 * side, vy: Math.cos(a) * 1.6 * side, vz: rng.range(0.4, 1.8), life: rng.int(10, 20), size: isSpark ? 1.8 : rng.range(1.5, 3.2), size1: isSpark ? 0.6 : 1, stops: PB_RQ_STORM_STOPS[isSpark ? 'spark' : 'dust'], shape: 'px', add: false });
    }
  };
  const follow = (speed) => pbLmCanHit(target) && pbLmStep(b, storm, pbLmAngle(storm, target), Math.min(speed, pbLmDistance(storm, target)));
  const struck = (frac, more) => b.hit(user, target, move, { frac, kb: 0, fx: 'dragon', burst: false, impact: false, ...more }) || 0;
  user.scripted = true;
  user.play('Walk', { loop: true });
  try {
    // 1. It shoots up, round and round, and the clouds draw together over the foe.
    b.sfx('dragon_charge', 0.8, user.x, 0.8);
    b.sfx('whirl', 0.9, user.x, 0.8);
    for (let i = 0; i < T.rises; i++) {
      follow(5);
      storm.gather = (i + 1) / T.rises;
      tick(pbRqEase(i + 1, 0, T.rises));
      yield;
    }
    // 2. It circles in them, and stirs them up.
    b.sfx('og11_wind_bed', 0.8, storm.x);
    b.sfx('thunder', 0.8, storm.x, 0.7);
    storm.flash = 1;
    for (let i = 0; i < T.circles; i++) {
      follow(5);
      tick(1);
      b.shakeAdd(0.01);
      yield;
    }
    // 3. The whirlwind comes down, and goes after the foe.
    b.threat(user, target, 'proj', storm);
    b.sfx('yl49f_twister', 0.95, storm.x, 0.8);
    const isIn = () => pbLmCanHit(target) && pbLmDistance(storm, target) < target.radius + foot * k * 0.6;
    for (let i = 0; i < T.falls + T.hunts; i++) {
      storm.down = Math.min(1, (i + 1) / T.falls);
      follow(i < T.falls ? 3 : 4.2);
      tick(1);
      swirl(i < T.falls ? 2 : 4);
      b.shakeAdd(0.02);
      if (storm.down >= 1 && isIn()) break;
      yield;
    }
    // 4. It sucks the foe in and whirls it about, tears at it, and the lightning strikes.
    const isCaught = isIn(), floor = target.z;
    if (isCaught && struck(HITS.catches, { hitstop: 6, shake: 0.5, punch: 0.1 })) dealt++;
    b.sfx('yl49f_twister_hit', 0.8, storm.x);
    for (let i = 0; i < T.holds; i++) {
      const isLast = i === T.holds - 1;
      if (isCaught && pbLmCanHit(target)) {
        (storm.x = pbLmLerp(storm.x, target.x, 0.3)), (storm.y = pbLmLerp(storm.y, target.y, 0.3));
        target.z = floor + Math.min(34, (i + 1) * 1.4) + 3 * Math.sin(i * 0.35);
        target.vz = 0;
        target.face(side * i * 0.5);
        if (i % 9 === 7 && !isLast && dealt && struck(HITS.tears, { hitstop: 3, shake: 0.3, stream: true })) dealt++, (storm.flash = 1);
        if (isLast) {
          (storm.flash = 1.4), (storm.flashAt = { x: 0, d: 20 }), (storm.strikes = 14);
          b.sfx('lt36mb_thunder_strike', 1, target.x);
          b.flash([255, 236, 170], 0.22, 5);
          if (struck(HITS.strikes, { kb: 1.2, kbAng: pbLmAngle(home, target), hitstop: 10, shake: 0.8, punch: 0.15, launch: 2.4, flinch: 0.2, impact: true })) dealt++;
        }
      } else storm.thin = Math.min(1, storm.thin + 0.04);
      tick(1);
      swirl(4);
      b.shakeAdd(0.025);
      yield;
    }
    if (!dealt) b.miss(target, move);
    // 5. The clouds tear apart, and it comes back down to where it was.
    b.sfx('og11_hush', 0.6, storm.x);
    for (let i = 0; i < T.returns; i++) {
      (storm.thin = Math.min(1, storm.thin + 0.09)), (storm.scatter = Math.min(1, (i + 1) / 22));
      tick(1 - pbRqEase(i + 1, 0, T.returns));
      yield;
    }
    user.face(pbLmAngle(user, target));
    pbTfRest(user);
    for (let i = 0; i < 8; i++) yield;
  } finally {
    for (const visual of visuals) visual.dead = true;
    if (b.camWide?.owner === user) b.camWide = null;
    user.scripted = false;
  }
}
const PB_RQ_STORM_STOPS = { dust: [[0, [96, 100, 126], 0.8], [1, [36, 38, 56], 0]], spark: [[0, [255, 250, 220], 1], [0.4, [255, 200, 60], 1], [1, [180, 100, 10], 0]] }; // prettier-ignore

/** Looks of its moves (PB_OWN_LOOKS, patch 54), in every form that is drawn live. */
PB_OWN_LOOKS['0384'] = { Twister: pbRqTwister };
