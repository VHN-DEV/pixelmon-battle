// Engine patch 102-scolipede-moves: what Scolipede does with its horns (what each shows: prelude.js).

/* ----------------------------------------------------------------------------------------------------------- Pin Missile */

function* pbScPinMissile(b, user, target, move, { glow }) {
  const size = pbScSize(user) * 1.25, VOLLEYS = 3, PINS = 5, GAP = 3, SPEED = 6.2, SPREAD = 0.34, LEAPS = 10, FAR = move.range[1] + 70, pins = []; // prettier-ignore
  let facing = pbLmAngle(user, target), power = 0, hits = 0; // prettier-ignore
  const visual = pbScVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, { pin: { fly } }) => {
      if (power > 0.02 && !user.hidden) {
        const at = pbScHorns(user);
        glow(ctx, at.x, at.y, 20 * size * power, [190, 240, 80], 0.8);
        if (t % 8 < 5) pbDrawGlint(ctx, at.x, at.y, 9 * size * power, PB_STRIKE.steel);
      }
      for (const { at, way, trail, isFlying } of pins) {
        if (!isFlying) continue;
        const how = pbFxToward(way);
        glow(ctx, at.x, at.y, 11 * size, [176, 236, 60], 0.6);
        trail.forEach((was, i) => pbFxPieceAt(ctx, fly[0], was, size, { ...how, alpha: 0.4 - 0.12 * i }));
        pbFxPieceAt(ctx, fly[0], at, size, how);
      }
    },
  });
  /** One tick of all the pins in the air: each turns to the target, more and more, until it strikes. */
  const fly = () => {
    const isThere = pbLmCanHit(target),
      to = pbLmBody(target);
    for (const pin of pins) {
      if (!pin.isFlying) continue;
      const { at } = pin,
        turn = 0.05 + pin.gone * 0.0012;
      if (isThere) pin.way += Math.max(-turn, Math.min(turn, pbLmWrap(pbLmAngle(at, to) - pin.way)));
      pin.trail = [{ ...at }, ...pin.trail].slice(0, 3);
      at.x += Math.cos(pin.way) * SPEED;
      at.y += Math.sin(pin.way) * SPEED;
      pin.gone += SPEED;
      if (pin.gone > FAR) pin.isFlying = false;
      if (!isThere || pbLmDistance(at, to) > target.radius * 0.7 + 4) continue;
      pin.isFlying = false;
      const { isLast } = pin;
      if (b.hit(user, target, move, { frac: 1 / (VOLLEYS * PINS), kb: isLast ? 1.4 : 0.35, kbAng: pin.way, hitstop: isLast ? 6 : 2, shake: isLast ? 0.45 : 0.15, punch: isLast ? 0.08 : 0, fx: 'spark', burst: false, stream: true })) hits++; // prettier-ignore
      b.sfx('blade', 0.3, target.x, 2.1);
      pbLmSparks(b, at, PB_SC_STOPS.pin, isLast ? 14 : 5, [1, 3.4]);
    }
  };
  try {
    for (let volley = 0; volley < VOLLEYS; volley++) {
      // It leaps aside, the other way each time, ...
      if (volley > 0) {
        const aside = pbLmAngle(user, target) + (volley % 2 ? 1 : -1) * 1.35;
        b.sfx('dodge', 0.5, user.x, 1.3);
        for (let i = 0; i < LEAPS; i++) {
          facing = pbLmTurnTo(user, target, facing, 0.4);
          pbZrHold(user, 'Leaps', Math.min(3, Math.floor((i * 4) / LEAPS)));
          pbLmStep(b, user, aside, 2.6);
          fly();
          yield;
        }
      }
      // ... its horns light up, ...
      const gathers = volley ? 10 : 18;
      b.sfx('twinkle', 0.4, user.x, 1.3);
      for (let i = 0; i < gathers; i++) {
        facing = pbLmTurnTo(user, target, facing, 0.3);
        pbZrHold(user, 'LitHorns', i < gathers / 2 ? 1 : 3);
        power = pbLmChargeGrowth(i, gathers);
        pbLmInflow(b, pbScHorns(user), PB_SC_STOPS.pin, { near: 8, far: 24 });
        fly();
        yield;
      }
      // ... and it throws pins out of them with a toss of its head.
      if (!volley) b.threat(user, target, 'proj', {});
      b.sfx('dash', 0.5, user.x, 1.6);
      for (let i = 0; i < PINS * GAP + 6; i++) {
        pbZrHold(user, 'LitHorns', i < PINS * GAP ? 4 : 5);
        power = Math.max(0, 1 - i / (PINS * GAP));
        if (i % GAP === 0 && i < PINS * GAP) {
          const n = i / GAP,
            at = pbScHorns(user),
            way = pbLmAngle(at, pbLmBody(target)) + [0, -1, 1, -2, 2][n] * SPREAD + b.vrng.range(-0.06, 0.06);
          pins.push({ at, way, gone: 0, trail: [], isFlying: true, isLast: volley === VOLLEYS - 1 && n === PINS - 1 });
          b.sfx('slash', 0.3, user.x, 1.8);
        }
        fly();
        yield;
      }
    }
    power = 0;
    pbTfRest(user);
    while (pins.some(({ isFlying }) => isFlying)) {
      fly();
      yield;
    }
    if (!hits) b.miss(target, move);
    for (let i = 0; i < 8; i++) yield;
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}

/* ------------------------------------------------------------------------------------------------------------- Rock Tomb */

/** What pbAddScolipedeMoves hands over of the engine: how it draws a rock, and its draw between two ways of a move. */
const pbScEngine = { stone: () => {}, pickVariant: () => {} };
/** The rock's colours: those of the wall that stays after (patch 57). */
const PB_SC_STONE = ['#3a2e28', '#766452', '#968268', '#beaa8a', '#deceb0'];

function* pbScRockTomb(b, user, target, move, { glow, slam }) {
  const size = pbScSize(user), GATHERS = 28, RISES = 12, FALLS = 9, STANDS = 40, BREAKS = 8, ball = { at: null, r: 0 }; // prettier-ignore
  let facing = pbLmAngle(user, target), tomb = null; // prettier-ignore
  const visual = pbScVisual(b, {
    layer: 'top',
    draw: (ctx) => {
      if (!ball.at || ball.r < 0.5) return;
      const { at, r } = ball;
      glow(ctx, at.x, at.y, r * 3.4, [226, 236, 255], 0.85);
      ctx.save();
      for (const [colour, part] of [
        ['#8fa6d8', 1.18],
        ['#dfe9ff', 1],
        ['#ffffff', 0.72],
      ]) {
        ctx.fillStyle = colour;
        ctx.beginPath();
        ctx.arc(at.x, at.y, r * part, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    },
  });
  /** The stones of the tomb: those behind the foe, or those before it. */
  const drawStones = (isBack) => (ctx) => {
    if (!tomb) return;
    for (const { x, y, h, r, turn, back, late, seed } of tomb.stones) {
      if (back !== isBack) continue;
      const u = Math.min(1, Math.max(0, (tomb.age - late) / FALLS));
      if (u <= 0) continue;
      pbScEngine.stone(ctx, x, y - h - (1 - u * u) * 110, r, turn + (1 - u) * 1.6, Math.min(1, u * 3), seed, PB_SC_STONE);
    }
  };
  const back = b.visual({ layer: 'depth', owner: 'arena', y: () => (tomb?.y ?? 0) - 1, draw: drawStones(true) }),
    front = b.visual({ layer: 'depth', owner: 'arena', y: () => (tomb?.y ?? 0) + 14, draw: drawStones(false) });
  try {
    // White light gathers between the tips of its horns...
    b.sfx('inhale', 0.5, user.x, 0.9);
    b.sfx('hum', 0.4, user.x, 0.8);
    for (let i = 0; i < GATHERS; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.2);
      pbZrHold(user, 'Rears', i < 6 ? 0 : 1);
      ball.r = 9 * size * pbLmChargeGrowth(i, GATHERS);
      ball.at = pbScHorns(user);
      ball.at.y -= ball.r * 0.7;
      if (i < GATHERS - 6) pbLmInflow(b, ball.at, PB_SC_STOPS.light, { near: 12, far: 30 });
      yield;
    }
    // ... it nods, and the light flies up over the foe, and bursts...
    b.sfx('fireball_launch', 0.6, user.x, 1.1);
    b.threat(user, target, 'proj');
    const from = { ...ball.at };
    let over = { x: user.x + Math.cos(facing) * 90, y: user.y + Math.sin(facing) * 60 };
    for (let i = 1; i <= RISES; i++) {
      const u = i / RISES;
      if (pbLmCanHit(target)) over = { x: target.x, y: target.y };
      pbZrHold(user, 'HornReach', i < 3 ? 1 : 2);
      ball.at = { x: pbLmLerp(from.x, over.x, u), y: pbLmLerp(from.y, over.y - target.bodyH - 46, u) - Math.sin(u * Math.PI) * 26 };
      pbLmInflow(b, ball.at, PB_SC_STOPS.light, { near: 2, far: 8 });
      yield;
    }
    pbLmSparks(b, ball.at, PB_SC_STOPS.light, 20, [2, 5]);
    ball.at = null;
    b.sfx('m8_stone_erupt1', 0.8, over.x, 0.9);
    // ... into rocks, that come down round it: a ring of them, and more on top.
    const wide = target.radius + 8,
      big = Math.min(24 * size, Math.max(7 * size, target.radius * 0.62));
    const stones = [9, 6, 3].flatMap((count, tier) =>
      Array.from({ length: count }, (_, n) => {
        const seed = tier * 10 + n,
          a = ((n + 0.5 * (tier % 2)) / count) * Math.PI * 2 + 0.2,
          far = wide * (1 - 0.24 * tier);
        return {
          x: over.x + Math.cos(a) * far,
          y: over.y + Math.sin(a) * far * 0.5,
          h: big * (0.6 + 1.25 * tier),
          r: big * (0.85 + 0.35 * pbLmNoise(seed * 3.7)),
          turn: (pbLmNoise(seed * 5.3) - 0.5) * 1.3,
          back: Math.sin(a) < 0,
          late: tier * 3 + (n % 3),
          seed,
        };
      }),
    );
    tomb = { y: over.y, age: 0, stones };
    for (; tomb.age < FALLS + 2; tomb.age++) yield;
    b.sfx('m8_stone_erupt2', 1, over.x, 0.9);
    b.sfx('skull_impact', 0.5, over.x, 0.95);
    b.decals.crater(over.x, over.y + 1, wide * 0.8);
    for (let n = 0; n < 6; n++) b.decals.crack(over.x + Math.cos(n) * wide, over.y + Math.sin(n) * wide * 0.5, wide, n * 1.05);
    pbScDrops(b, over, PB_SC_STOPS.stone, 22, { speed: 3.4, up: 1 });
    const hasHit =
      pbLmCanHit(target) &&
      pbLmDistance(over, target) < target.radius + 10 &&
      b.hit(user, target, move, { frac: 1, kb: 0, hitstop: 12, shake: 1, punch: 0.24, fx: 'rock', impact: true, burst: false, light: 0.3 });
    slam(b, over.x, over.y + 1, 0.7, { chunks: 4, hitstop: 6 });
    if (!hasHit) b.miss(target, move);
    else if (target.hp > 0) {
      pbLmStage(b, target, 'spe', -1, 'SPEED');
      target.stagger = Math.max(target.stagger || 0, 40);
    }
    for (let i = 0; i < STANDS; i++, tomb.age++) {
      if (i === 8) pbTfRest(user);
      if (hasHit) target.kvx = target.kvy = 0;
      if (i % 9 === 4) b.sfx('m8_stone_crumble', 0.3, over.x, 1.1);
      yield;
    }
    // They burst.
    b.sfx('m8_stone_split', 0.8, over.x, 0.95);
    for (const { x, y, h } of tomb.stones) pbScDrops(b, { x, y }, PB_SC_STOPS.stone, 5, { speed: 2.4, z: h, size: [2, 4.4] });
    tomb = null;
    for (let i = 0; i < BREAKS; i++) yield;
  } finally {
    visual.dead = back.dead = front.dead = true;
    user.freezeFrame = null;
  }
}

/* ---------------------------------------------------------------------------------------------------------- Swords Dance */

function* pbScSwordsDance(b, user, target, move, { glow }) {
  const size = pbScSize(user) * 1.1, SWORDS = 6, RISES = 18, CIRCLES = 38, CROSSES = 12, HOLDS = 22, FADES = 14; // prettier-ignore
  // (up: how far out of the ground; round: how far they went round it; over: how far they are on their way to cross over its head)
  const dance = { up: 0, round: 0, over: 0, alpha: 1, flash: 0 };
  /** The swords behind it, or those before it, each with its point up. */
  const drawSwords =
    (isBack) =>
    (ctx, t, age, { sword }) => {
      if (user.hidden) return;
      const wide = Math.max(user.radius * 1.9, 30 * size),
        middle = { x: user.x, y: user.y - user.z },
        head = middle.y - user.bodyH;
      if (isBack && dance.flash > 0.02) glow(ctx, middle.x, head - 12 * size, 40 * size * dance.flash, [120, 180, 255], 0.8);
      for (let n = 0; n < SWORDS; n++) {
        const a = dance.round + (n * Math.PI * 2) / SWORDS,
          side = n % 2 ? 1 : -1;
        if (dance.over < 0.5 && Math.sin(a) < 0 !== isBack) continue;
        if (dance.over >= 0.5 && isBack) continue;
        const bob = Math.sin(t * 0.14 + n * 1.3) * 2 * size,
          round = { x: middle.x + Math.cos(a) * wide, y: middle.y + Math.sin(a) * wide * 0.42 - (6 * size + bob) * dance.up },
          cross = { x: middle.x - side * (9 + 8 * (n >> 1)) * size, y: head - (2 + 5 * (n >> 1)) * size },
          at = { x: pbLmLerp(round.x, cross.x, dance.over), y: pbLmLerp(round.y, cross.y, dance.over) };
        const piece = (n % 2 ? sword.dark : sword.light)[0],
          part = { ...piece, h: Math.max(1, Math.round(piece.h * dance.up)), py: piece.py * dance.up }; // (still in the ground up to there)
        pbFxPieceAt(ctx, part, at, size, { angle: side * 0.62 * dance.over, alpha: dance.alpha });
      }
    };
  const visuals = [true, false].map((isBack) =>
    pbScVisual(b, { layer: 'depth', y: () => user.y + (isBack ? -1 : 1), draw: drawSwords(isBack) }),
  );
  const sparkle = () => {
    const a = b.vrng.range(0, Math.PI * 2);
    b.fx.add({ x: user.x + Math.cos(a) * 24 * size, y: user.y + Math.sin(a) * 10 * size, vy: -b.vrng.range(0.6, 1.4), life: 18, size: 2, size1: 0.6, stops: PB_SC_STOPS.sword, shape: 'star', glow: 1 });
  }; // prettier-ignore
  try {
    for (let i = 0; i < RISES + CIRCLES + CROSSES; i++) {
      const circled = i - RISES;
      pbZrHold(user, circled < 0 ? 'Bends' : 'Rears', circled < 0 ? (i < 10 ? 1 : 0) : Math.floor(circled / 9) % 2);
      dance.up = Math.min(1, (i + 1) / RISES);
      dance.round += 0.05 + 0.09 * Math.min(1, Math.max(0, circled / 20));
      dance.over = pbLmEaseOut(Math.min(1, Math.max(0, (circled - CIRCLES) / CROSSES)));
      if (i % 9 === 0 && i <= RISES) b.sfx('lg13r3f_blade_draw', 0.7, user.x, 0.9 + i / 60);
      if (circled >= 0 && circled % 12 === 0) b.sfx('blade', 0.35, user.x, 0.6 + circled / 150);
      if (i % 3 === 0) sparkle();
      yield;
    }
    // They cross over its head with a clash, and its Attack rises.
    dance.over = dance.flash = 1;
    pbZrHold(user, 'Rears', 1);
    const over = { x: user.x, y: user.y - user.z - user.bodyH - 18 * size };
    b.sfx('lg13r3f_power_surge', 0.9, user.x);
    b.sfx('clash', 0.6, user.x, 0.7);
    b.shakeAdd(0.3);
    b.hitstopT = Math.max(b.hitstopT, 6);
    pbStrikeBurst(b, over.x, over.y, 24 * size, PB_STRIKE.steel, { life: 14, spikes: 9 });
    pbLmSparks(b, over, PB_SC_STOPS.sword, 22);
    pbLmStage(b, user, 'atk', 2, 'ATTACK');
    b.sfx('buff', 0.5, user.x, 0.75);
    for (let i = 0; i < HOLDS + FADES; i++) {
      dance.flash = Math.max(0, 1 - i / 26);
      dance.alpha = Math.min(1, (HOLDS + FADES - i) / FADES);
      if (i % 3 === 0) sparkle();
      if (i === HOLDS) pbTfRest(user);
      yield;
    }
  } finally {
    for (const visual of visuals) visual.dead = true;
    user.freezeFrame = null;
  }
}
