// Engine patch 63-chandelure-moves: Chandelure's fire, and Hyper Beam (what each shows: prelude.js). Each keeps its move's own rules.

/** Tick `i` of tipping its flame forward (12 ticks), and of holding it there, burning. */
const pbChTips = (f, i) => pbLsHold(f, 'HeadFire', i < 12 ? Math.floor(i / 4) : 3 + (Math.floor(i / 5) % 2));

/* ------------------------------------------------------------------------------------------------------------ Fire Blast */

function* pbChFireBlast(b, user, target, move, { glow }) {
  const e = pbFkSize(user), TIP = 12, GATHER = 50, SPEED = 4.4, REACH = 200, radius = 11 * e, fire = pbChFire(user);
  const ball = { grow: 0, at: null, way: pbLmAngle(user, target), gone: 0 };
  const flame = (raised) => pbLmOrbAtMouth(user, ball.way, radius * ball.grow, raised);
  const packed = fire.visual(b, {
    layer: 'top',
    draw: (ctx, t, age, { blast }) => {
      if (ball.at || ball.grow <= 0.02 || user.hidden) return;
      const at = flame(true);
      glow(ctx, at.x, at.y, radius * 3 * ball.grow, fire.glow, 0.7);
      pbFxPieceAt(ctx, pbFxFrame(blast.ball, t, 4), at, (radius / 16) * ball.grow * (1 + 0.05 * Math.sin(t * 0.6)), { flip: Math.cos(ball.way) < 0 });
    },
  });
  const star = fire.visual(b, {
    layer: 'top',
    owner: 'arena',
    // (as the sheet draws it: burning, it would lose its shape; the fire is what it trails)
    draw: (ctx, t, age, { blast }) => {
      if (!ball.at) return;
      const size = e * Math.min(1.15, 0.5 + ball.gone / 45);
      glow(ctx, ball.at.x, ball.at.y, 46 * size, fire.glow, 0.6);
      pbFxPieceAt(ctx, pbFxFrame(blast.star, t, 3), ball.at, size, pbFxToward(ball.way));
    },
  });
  try {
    // It tips its flame forward, and a ball of white-hot fire packs itself before it...
    b.sfx('lt36mc_fb_charge', 1.1, user.x);
    b.threat(user, target, 'proj');
    for (let i = 0; i < GATHER; i++) {
      ball.way = pbLmTurnTo(user, target, ball.way, 0.3);
      pbChTips(user, i);
      if (i >= TIP) {
        ball.grow = pbLmChargeGrowth(i - TIP, GATHER - TIP);
        pbLmInflow(b, flame(true), fire.stops, { near: 18, far: 40, size: [1, PB_FLAME_SPARK] });
      }
      b.dimT = 0.42 * ball.grow;
      b.shakeAdd(0.005 + 0.02 * ball.grow);
      yield;
    }
    // ... that it throws: it opens into a star of fire.
    const from = flame(false), to = pbLmBody(target);
    ball.way = Math.atan2(to.y + (target.mvy || 0) * 10 - from.y, to.x + (target.mvx || 0) * 10 - from.x);
    ball.at = from;
    b.sfx('lt36mc_fb_throw', 1.1, user.x);
    b.punch(0.12);
    b.shakeAdd(0.4);
    b.threat(user, target, 'proj', ball.at);
    let hasReached = false;
    for (let i = 0; i < 70 && !hasReached && ball.gone < REACH; i++) {
      pbLsHold(user, 'HeadFire', i < 8 ? 4 : i < 12 ? 5 : 6);
      ball.at.x += Math.cos(ball.way) * SPEED;
      ball.at.y += Math.sin(ball.way) * SPEED;
      ball.gone += SPEED;
      hasReached = pbLmCanHit(target) && pbLmDistance(ball.at, pbLmBody(target)) < target.radius + 10;
      pbChPuffs(b, fire, ball.at, ball.way + Math.PI, 4, { speed: 1.8, spread: 18 * e, size: [1.8, 3.6], layer: 'ground' });
      b.dimT = 0.15; // (the dark would dull it)
      yield;
    }
    // Where it lands the great 大 burns, in a plume of fire.
    const at = hasReached ? pbLmBody(target) : { ...ball.at }, ground = hasReached ? target.y : at.y + 10;
    star.dead = true;
    b.sfx('lt36mc_fb_blast', 1.2, at.x);
    b.flash(fire.light, 0.34, 8);
    b.punch(0.32);
    b.shakeAdd(1.6);
    const isStruck = hasReached && b.hit(user, target, move, { frac: 1, kb: 3.6, kbAng: ball.way, hitstop: 18, shake: 1.4, punch: 0.3, fx: 'fire', impact: true, burst: false, light: 0.3, launch: 2.8, status: { s: 'brn', p: 0.1 } });
    fire.burst(b, 'blast.breaking', at, { k: e, ticks: 4, grow: 0.5, ...pbFxToward(ball.way) });
    pbFireBlastBurst(b, at, ground, glow, { glowing: fire.glow, embers: fire.stops, styles: fire.styles });
    pbChPlume(b, fire, at.x, ground, e * PB_CH_FINE);
    b.decals.scorch(at.x, ground, 22);
    b.decals.crater(at.x, ground, 10);
    b.fireAt(at.x, ground, 36);
    for (let i = 0; i < 56; i++) {
      if (i === 10) pbTfRest(user);
      b.dimT = 0.42 * (1 - i / 56);
      yield;
    }
    if (!isStruck) b.miss(target, move);
    for (let i = 0; i < 6; i++) yield;
  } finally {
    packed.dead = star.dead = true;
    user.freezeFrame = null;
  }
}

/* ------------------------------------------------------------------------------------------------------------- Fire Spin */

/** The ring of fire that holds its target (the engine's), burning as its own fire: without its orange glow. */
function pbChTrap(b, user, target, trap) {
  const from = b.visuals.length, was = pbFlameNow;
  pbFlameNow = 'ghostly';
  trap(b, user, target);
  pbFlameNow = was;
  for (const visual of b.visuals.slice(from)) {
    const { draw } = visual;
    if (!draw) continue;
    visual.draw = (ctx, ...rest) => {
      ctx.drawImage = () => {}; // (all it draws as an image is the glow)
      try {
        draw(ctx, ...rest);
      } finally {
        delete ctx.drawImage;
      }
    };
  }
}

function* pbChFireSpin(b, user, target, move, { trap }) {
  const e = pbFkSize(user) * PB_CH_FINE, GATHER = 22, RUN = 16, whirl = { frame: null, at: null, size: 1, alpha: 1 }, fire = pbChFire(user);
  let facing = pbLmAngle(user, target);
  const drawWhirl = (draw, alpha) => (ctx, t, age, fx) =>
    whirl.frame !== null && draw(ctx, fx.whirl.fire[whirl.frame], whirl.at || { x: user.x, y: user.y - user.z + 3 * e }, e * whirl.size, { alpha: alpha * whirl.alpha });
  const visuals = [
    fire.visual(b, { layer: 'top', pbFlame: fire.flame, draw: drawWhirl(pbFxFireAt, 1) }),
    fire.visual(b, { layer: 'top', draw: drawWhirl(pbFxPieceAt, 0.5) }),
  ];
  try {
    // It tips upside down and whirls like a rotor, and fire whirls up round it...
    b.sfx('ag31mc_fs_inhale', 0.8, user.x);
    b.sfx('whirl', 0.5, user.x, 0.9);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.3);
      pbLsHold(user, 'RotorSpin', i < 6 ? Math.floor(i / 3) : 2 + (Math.floor(i / 2) % 6));
      if (i >= 6) whirl.frame = Math.min(2, Math.floor((i - 6) / 5));
      pbLmInflow(b, pbTfMiddle(user), fire.stops, { near: 16, far: 30, size: [1, PB_FLAME_SPARK] });
      yield;
    }
    // ... and runs across to the target.
    b.sfx('ag31mc_fs_breath', 0.95, user.x);
    b.shakeAdd(0.15);
    const from = { x: user.x, y: user.y - user.z + 3 * e }, to = { x: target.x, y: target.y }, size = Math.max(1, (target.radius * 2.8) / (62 * e));
    for (let i = 1; i <= RUN; i++) {
      const u = i / RUN;
      if (pbLmCanHit(target)) Object.assign(to, { x: target.x, y: target.y - target.z + 3 });
      pbLsHold(user, 'RotorSpin', i < 10 ? 2 + (Math.floor(i / 2) % 6) : i < 13 ? 8 : 9);
      Object.assign(whirl, { at: { x: pbLmLerp(from.x, to.x, u), y: pbLmLerp(from.y, to.y, u) }, frame: 2 + (Math.floor(i / 3) % 2), size: pbLmLerp(1, size, u) });
      pbChPuffs(b, fire, whirl.at, facing + Math.PI, 2, { speed: 1.6, spread: 14 * e, rise: 0.8 });
      yield;
    }
    if (!pbLmCanHit(target) || pbLmDistance(user, target) > move.range[1] * 1.25) b.miss(target, move);
    else if (b.hit(user, target, move, { frac: 1, kb: 0.2, kbAng: facing, hitstop: 6, shake: 0.35, punch: 0.08, fx: 'fire', burst: false }) && pbLmCanHit(target)) {
      const isHeld = target.trap31 || (b.rk && (target.trapYTB || target.rkTrap?.kind === 'whirl' || b.tick < (target.rkFsFree || 0)));
      if (!isHeld) {
        b.sfx('ag31mc_fs_wrap', 0.9, target.x);
        (user.rkShiny ? trap : pbChTrap)(b, user, target, trap);
        pbLmSay(b, target, `${target.name} IS TRAPPED IN THE FIRE!`, fire.word);
      }
    }
    // it closes round it and goes over into the fire that holds it
    for (let i = 0; i < 16; i++) {
      whirl.frame = i < 8 ? 3 + (Math.floor(i / 4) % 2) : 5;
      whirl.alpha = Math.min(1, (16 - i) / 8);
      if (i === 6) pbTfRest(user);
      yield;
    }
  } finally {
    for (const visual of visuals) visual.dead = true;
    user.freezeFrame = null;
  }
}

/* ------------------------------------------------------------------------------------------------------------- Heat Wave */

/** The walls of fire it sends out: when, how fast, how wide an arc of them, how high. */
const PB_CH_WAVES = [
  { at: 0, speed: 6, span: 1.5, high: 0.8, blow: { frac: 0.25, kb: 1.4, hitstop: 6, shake: 0.4 } },
  { at: 22, speed: 6, span: 1.5, high: 0.95, blow: { frac: 0.25, kb: 1.4, hitstop: 6, shake: 0.4 } },
  { at: 46, speed: 5.2, span: 1.9, high: 1.35, blow: { frac: 0.5, kb: 3.6, hitstop: 13, shake: 0.9, punch: 0.2, launch: 2.4 } },
];

function* pbChHeatWave(b, user, target, move) {
  const e = pbFkSize(user), GATHER = 30, FAR = 240, walls = [], fire = pbChFire(user);
  let facing = pbLmAngle(user, target), landed = 0;
  /** A wall of fire leaves it. */
  const send = (wave) => {
    const wall = { ...wave, r: user.radius + 6, from: { x: user.x, y: user.y }, way: facing, hasPassed: false };
    walls.push(wall);
    wall.visual = fire.visual(b, {
      layer: 'depth',
      y: () => wall.from.y + Math.sin(wall.way) * wall.r + 1,
      owner: 'arena',
      pbFlame: fire.flame,
      draw(ctx, t, age, { wave: { ground } }) {
        if (wall.r >= FAR) return;
        // tongue beside tongue along its arc, the middle ones the highest; it burns down as it runs out
        const size = e * wall.high * Math.min(1, 0.5 + age / 14) * Math.min(1, (FAR - wall.r) / 70), wide = ctx.fuel ? 5 * size : 22 * size;
        const tongues = Math.max(3, Math.ceil((wall.r * wall.span) / Math.max(2, wide)));
        for (let n = 0; n <= tongues; n++) {
          const u = n / tongues - 0.5, way = wall.way + u * wall.span, r = size * (1.15 - Math.abs(u)) * (0.75 + 0.5 * pbLmNoise(n + Math.floor(t / 5) * 7));
          const at = { x: wall.from.x + Math.cos(way) * wall.r, y: wall.from.y + Math.sin(way) * wall.r * 0.85 + 2 };
          if (ctx.fuel) pbChDrawFuel(ctx, fire, { x: at.x, y: at.y - 9 * r }, 6.5 * r, -Math.PI / 2, 1.9);
          else pbFxPieceAt(ctx, ground[2], at, 0.4 * r); // (no living flames in the 3D view)
        }
      },
    });
    fire.visual(b, { layer: 'depth', y: () => wall.from.y + 1, owner: 'arena', pbFlame: fire.flame, life: 16, draw: (ctx, t, age, fx) => pbFxFireAt(ctx, pbFxFrame(fx.wave.ground, age, 4), wall.from, e * PB_CH_FINE * wave.high) });
    pbChRing(b, user, fire, 'ring.heat');
    b.sfx('flame_start', 0.8, user.x, 1.2 - wave.high * 0.4);
    b.sfx('wave', 0.5, user.x, 1.2 - wave.high * 0.3);
    b.decals.scorch(user.x, user.y + 1, 9 * wave.high);
    b.shakeAdd(0.35 * wave.high);
  };
  try {
    // Its flames draw in as it heats up...
    b.sfx('fire_charge', 0.8, user.x, 0.8);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.25);
      pbLsHold(user, 'PulseOpen', i < 8 ? 0 : 1);
      pbLmInflow(b, pbTfMiddle(user), fire.stops, { near: 18, far: 42, size: [1, PB_FLAME_SPARK] });
      b.dimT = 0.25 * (i / GATHER);
      yield;
    }
    b.threat(user, target, 'aoe');
    // ... and thrown open, three times, it sends a wall of fire out over the ground.
    const last = PB_CH_WAVES.at(-1).at;
    for (let i = 0; i <= last || walls.some((wall) => wall.r < FAR && !wall.hasPassed); i++) {
      const wave = PB_CH_WAVES.find(({ at }) => at === i), since = i - (PB_CH_WAVES.findLast(({ at }) => at <= i)?.at ?? 0);
      if (wave) {
        facing = pbLmTurnTo(user, target, facing, 0.6);
        send(wave);
      }
      if (i > last + 20) pbTfRest(user);
      else pbLsHold(user, 'PulseOpen', since < 3 ? 2 : since < 7 ? 3 : since < 11 ? 4 : since < 15 || i > last ? 5 : 1);
      for (const wall of walls) {
        wall.r += wall.speed *= 0.995;
        const far = pbLmDistance(wall.from, target), off = Math.abs(pbLmWrap(pbLmAngle(wall.from, target) - wall.way));
        if (wall.hasPassed || wall.r < far - target.radius) continue;
        wall.hasPassed = true;
        if (!pbLmCanHit(target) || off > wall.span * 0.55 || wall.r > FAR) continue;
        const dealt = b.hit(user, target, move, { kbAng: wall.way, fx: 'fire', burst: false, status: { s: 'brn', p: 0.1 }, ...wall.blow });
        if (!dealt) continue;
        landed++;
        pbChSpikes(b, fire, target.x, target.y, e * wall.high, { flip: Math.cos(wall.way) < 0 });
        pbChPuffs(b, fire, pbLmBody(target), wall.way, 8 * wall.high, { speed: 1.8, spread: 9 });
      }
      yield;
    }
    if (!landed) b.miss(target, move);
    // (the last of them roll on, and out)
    for (const wall of walls) wall.visual.update = () => (wall.r += wall.speed) > FAR;
    pbTfRest(user);
    for (let i = 0; i < 8; i++) yield;
  } finally {
    for (const { visual } of walls) if (!visual.update) visual.dead = true;
    user.freezeFrame = null;
  }
}

/* --------------------------------------------------------------------------------------------------------- Mystical Fire */

function* pbChMysticalFire(b, user, target, move, { glow }) {
  const e = pbFkSize(user), GATHER = 28, COUNT = 10, EVERY = 3, CLOSES = 56, STRIKES = 68;
  const swirls = Array.from({ length: COUNT }, (_, n) => ({ n, at: null, size: 0, turn: (n / COUNT) * Math.PI * 2, from: null, u: 0, is: 'round it' }));
  let facing = pbLmAngle(user, target);
  /** Those before the fighter they circle, or those behind it. */
  const draw = (isBefore) => (ctx, t, age, { mystic }) => {
    for (const { at, size, n, turn, is } of swirls) {
      if (!at || size <= 0.02 || (is === 'flying' || Math.sin(turn) >= 0) !== isBefore) continue;
      glow(ctx, at.x, at.y, 14 * e * size, PB_CH_ROSE, 0.5);
      pbFxPieceAt(ctx, pbFxFrame(mystic.swirl, t + n * 2, 4), at, e * 0.72 * size, { angle: t * 0.16 + n });
    }
  };
  const visuals = [
    pbChVisual(b, { layer: 'depth', y: () => (swirls[0].is === 'round it' ? user : target).y - 1, owner: 'arena', draw: draw(false) }),
    pbChVisual(b, { layer: 'top', owner: 'arena', draw: draw(true) }),
  ];
  const trail = ({ x, y }) => pbTfPuffs(b, { x, y }, -Math.PI / 2, 1, { speed: 0.3, spread: 2, size: [1.8, 3], life: [8, 14], layer: 'ground', fire: 'pink', stops: PB_CH_STOPS.rose });
  const circle = (swirl, round, r) => {
    swirl.turn += 0.13;
    const { x, y } = pbLmBody(round);
    swirl.at = { x: x + Math.cos(swirl.turn) * r, y: y + Math.sin(swirl.turn) * r * 0.5 };
  };
  let isStruck = false;
  try {
    // It turns round and round, and swirls of rosy fire light up about it...
    b.sfx('st27pb_mane_ignite', 0.8, user.x);
    b.sfx('og11_warm_hum', 0.3, user.x, 0.85);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmAngle(user, target);
      user.face(facing);
      pbLsHold(user, 'TurnRound', Math.floor(i / 4) % 6);
      for (const swirl of swirls) {
        circle(swirl, user, 21 * e);
        swirl.size = pbLmChargeGrowth(i, GATHER);
        if (i % 4 === swirl.n % 4) trail(swirl.at);
      }
      b.dimT = 0.36 * (i / GATHER);
      yield;
    }
    // ... fly off one after another, circle the target, close in...
    b.sfx('st27pb_mystic_roar', 0.95, user.x);
    b.shakeAdd(0.26);
    b.threat(user, target, 'proj');
    b.loopStart?.(`ch${user.side}`, 'flame_loop', 0.35, user.x);
    for (let i = 0; i < STRIKES; i++) {
      const to = pbLmBody(target), near = target.radius * 0.95 + 10, closing = Math.max(0, (i - CLOSES) / (STRIKES - CLOSES));
      if (i < COUNT * EVERY) pbLsHold(user, 'WideSpin', Math.floor(i / 3) % 8);
      else if (i === COUNT * EVERY) pbTfRest(user);
      for (const swirl of swirls) {
        if (swirl.is === 'round it') {
          circle(swirl, user, 21 * e);
          if (i < swirl.n * EVERY) continue;
          Object.assign(swirl, { is: 'flying', from: swirl.at });
          b.sfx('st27pb_wisp_off', 0.3, swirl.at.x, 1.15 + swirl.n * 0.04);
        }
        if (swirl.is === 'flying') {
          const u = (swirl.u += 0.07), across = pbLmAngle(swirl.from, to) + Math.PI / 2, off = Math.sin(Math.PI * u) * pbLmDistance(swirl.from, to) * 0.25 * (swirl.n % 2 ? 1 : -1);
          swirl.at = { x: pbLmLerp(swirl.from.x, to.x, u) + Math.cos(across) * off, y: pbLmLerp(swirl.from.y, to.y, u) + Math.sin(across) * off * 0.7 };
          if (u >= 1 || pbLmDistance(swirl.at, to) < near) Object.assign(swirl, { is: 'round the target', turn: Math.atan2((swirl.at.y - to.y) / 0.5, swirl.at.x - to.x) });
        } else circle(swirl, target, near * (1 - 0.7 * closing));
        if (i % 3 === swirl.n % 3) trail(swirl.at);
      }
      b.dimT = 0.36;
      yield;
    }
    // ... and burst.
    for (const { at } of swirls) pbChBurst(b, 'mystic.bursting', at, { k: e, ticks: 4, grow: 0.6 });
    for (const visual of visuals) visual.dead = true;
    if (pbLmCanHit(target)) isStruck = !!b.hit(user, target, move, { frac: 1, kb: 0.9, kbAng: facing, hitstop: 13, shake: 0.75, fx: 'fire', burst: false, launch: 2.6, impact: true });
    if (isStruck) {
      const at = pbLmBody(target);
      b.flash([250, 150, 220], 0.26, 6);
      b.sfx('st27pb_mystic_flare', 1, target.x);
      b.decals.scorch(target.x, target.y + 1, 9 * e);
      pbChPlume(b, PB_CH_FIRES.rosy, target.x, target.y, e * 0.62, 7);
      for (let n = 0; n < 6; n++) pbTfPuffs(b, at, (n / 6) * Math.PI * 2, 3, { speed: 1.6, spread: 5, size: [3, 5], life: [16, 26], fire: 'pink', stops: PB_CH_STOPS.rose });
      pbLmSparks(b, at, PB_CH_STOPS.rose, 14);
      if (!target.fainted) pbLmStage(b, target, 'spa', -1, 'SP. ATK');
    } else b.miss(target, move);
    b.loopStop?.(`ch${user.side}`);
    for (let i = 0; i < 26; i++) {
      b.dimT = 0.36 * Math.max(0, 1 - i / 14);
      yield;
    }
  } finally {
    for (const visual of visuals) visual.dead = true;
    b.loopStop?.(`ch${user.side}`);
    user.freezeFrame = null;
  }
}

/* ------------------------------------------------------------------------------------------------------------ Hyper Beam */

function* pbChHyperBeam(b, user, target, move, helpers) {
  const e = pbFkSize(user), radius = 13 * e, size = e * 1.5, fire = pbChFire(user), lit = fire.beam;
  yield* pbBlShoots(b, user, target, move, helpers, {
    from: ({ orb, facing, fired }) => pbLmOrbAtMouth(user, facing, radius * (fired ? 1 : orb), true),
    gather: 86,
    fire: 64,
    orb: { colors: { halo: lit.glow, rim: lit.light, core: [255, 255, 255] }, radius },
    width: 22 * e,
    stops: lit.stops,
    pose: ['Charge'],
    hold: () => {},
    gatherSfx: [['beam_charge', 1, 0.8]],
    fireSfx: [['beam', 1, 0.8], ['explosion', 0.6, 0.8]],
    hit: { frac: 0.38, kb: 3.2, hitstop: 13, shake: 1.2, punch: 0.28, fx: 'spark' },
    again: { count: 5, every: 7, hit: { frac: 0.14, kb: 2.2, hitstop: 3, shake: 0.4, fx: 'spark' } },
    onGather(i, { orb }) {
      pbChTips(user, i);
      b.shakeAdd(0.02 * orb);
    },
    drawOrb: (ctx, p, r, t) => {
      if (r < 0.5 || !fire.fx.ready) return;
      helpers.glow(ctx, p.x, p.y, r * 2.6, lit.glow, 0.7);
      pbFxPieceAt(ctx, pbFxFrame(fire.fx.blast.ball, t, 3), p, (r * (1 + 0.05 * Math.sin(t * 0.8))) / 16, { angle: t * 0.25 });
    },
    drawBeam: (ctx, from, to, t, { tail }) => {
      if (!fire.fx.ready) return;
      const { start, body, end } = fire.fx.beam, beat = Math.sin(t * 0.9), way = pbLmAngle(from, to), far = pbLmDistance(from, to);
      for (let at = 0; at < far; at += 16 * e) helpers.glow(ctx, from.x + Math.cos(way) * at, from.y + Math.sin(way) * at, 30 * e, lit.glow, 0.22);
      pbFxBeam(ctx, from, to, size, { body: body[0], sy: 2.1 + 0.2 * beat, alpha: 0.45 });
      pbFxBeam(ctx, from, to, size, { body: body[0], sy: 1.6 + 0.12 * beat });
      pbFxBeam(ctx, from, to, size, { start: tail ? null : start[0], end: end[0], sy: 1 + 0.08 * beat, endScale: 1.2 + 0.1 * beat });
      // rings of light run down it
      ctx.strokeStyle = 'rgba(255,240,255,0.85)';
      ctx.lineWidth = 1.4 * e;
      for (let at = (t * 7) % (30 * e); at < far; at += 30 * e) {
        ctx.beginPath();
        ctx.ellipse(from.x + Math.cos(way) * at, from.y + Math.sin(way) * at, 4 * e, 15 * e, way, 0, Math.PI * 2);
        ctx.stroke();
      }
    },
    // it rolls like a drill, and is pushed back
    onFire(i, { ang, tail, end, len }) {
      pbLsHold(user, 'HeadRoll', tail ? 7 : 1 + (Math.floor(i / 2) % 6));
      if (tail) return;
      if (i < 30) pbLmStep(b, user, ang + Math.PI, 1.2 * 0.93 ** i);
      if (i % 2 === 0) pbLmSparks(b, end, lit.stops, 3, [1.5, 4.5]);
      if (len > 10 && i % 3 === 0) b.decals.scorch(user.x + Math.cos(ang) * len * b.vrng.range(0.2, 1), user.y + Math.sin(ang) * len * b.vrng.range(0.2, 1), 4 * e);
      b.shakeAdd(0.07);
    },
    strikes(state, isFirst) {
      const at = pbLmBody(target);
      fire.burst(b, 'round.fire', at, { k: e * (isFirst ? 2 : 1.3), ticks: 3, grow: 0.5 });
      if (!isFirst) return;
      helpers.slam(b, target.x, target.y, 1.5, { ang: state.ang, sfx: false, ringCol: lit.ring });
      b.flash(lit.light, 0.3, 7);
      b.sfx('explosion', 0.9, target.x);
    },
  });
  // It must rest, whether it struck or not.
  if (user.fainted) return;
  pbLmRecharge(b, user, 90);
  user.recoverUntil = b.tick + 90;
  pbTfRest(user);
  for (let i = 0; i < 80; i++) yield;
}
pbChHyperBeam.pbEngineBeam = true;
