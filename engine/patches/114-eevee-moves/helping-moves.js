// Engine patch 114-eevee-moves: three more moves of Eevee's that the engine lacked (what each shows: prelude.js), after the anime: Ilima's
// Eevee and its Baby-Doll Eyes, Virgil's and its Helping Hand, Chloe's and its Copycat.

const PB_EV_PINK = [255, 150, 196];

/** Two points of light on its face, `k` of their full size, as on glossy eyes. */
function pbEvDrawGlints(ctx, user, k, turn) {
  const head = user.pt('head'), side = Math.cos(user.ang) < 0 ? -1 : 1, size = 5.5 * user.scale * k; // prettier-ignore
  ctx.save();
  ctx.fillStyle = '#ffffff';
  for (const [dx, dy, part] of [
    [4.5, 0, 1],
    [-0.5, 0.8, 0.7],
  ]) {
    const x = head.x + side * dx * user.scale, y = head.y + dy * user.scale, r = size * part * (1 + 0.15 * Math.sin(turn * 0.5)); // prettier-ignore
    ctx.beginPath();
    for (let n = 0; n < 8; n++) {
      const a = (n * Math.PI) / 4, far = n % 2 ? 0.2 : 1; // prettier-ignore
      ctx.lineTo(x + Math.cos(a) * r * far, y + Math.sin(a) * r * far);
    }
    ctx.fill();
  }
  ctx.restore();
}

/* ------------------------------------------------------------------------------------------------------ Baby-Doll Eyes */

function* pbEvBabyDollEyes(b, user, target, move, { glow }) {
  const LOOKS = 16, HOLDS = 46, k = pbEvShotSize(user) / 0.62, eyes = { k: 0 }; // prettier-ignore
  const hearts = [];
  const visual = b.visual({
    layer: 'top',
    owner: 'arena',
    draw: (ctx, t) => {
      if (eyes.k > 0.02 && !user.hidden) {
        const head = user.pt('head');
        glow(ctx, head.x, head.y, 14 * k * eyes.k, PB_EV_PINK, 0.7 * eyes.k);
        pbEvDrawGlints(ctx, user, eyes.k, t);
      }
      for (const { x, y, size, alpha } of hearts) if (alpha > 0) pbGxHeart(ctx, x, y, size, PB_GX_COLORS.pink, alpha);
    },
  });
  try {
    b.sfx('lg13l_kiss_blow', 0.6, user.x, 1.35);
    b.sfx('twinkle', 0.6, user.x, 1.5);
    for (let i = 0; i < LOOKS; i++) {
      user.face(pbLmAngle(user, target));
      pbZrHold(user, 'SitsUp', Math.floor(i / 6) % 2);
      user.tilt = 0.12 * Math.sin((i / LOOKS) * Math.PI);
      eyes.k = pbLmEaseOut((i + 1) / LOOKS);
      yield;
    }
    // Its look goes over to the target...
    const from = user.pt('head'), flies = Math.max(8, Math.min(22, Math.round(pbLmDistance(user, target) / 9))); // prettier-ignore
    for (let n = 0; n < 3; n++) hearts.push({ x: from.x, y: from.y, size: (n ? 3.4 : 5) * k, alpha: 0 });
    for (let i = 1; i <= flies; i++) {
      const to = pbLmBody(target);
      for (const [n, heart] of hearts.entries()) {
        const u = Math.min(1, Math.max(0, i / flies - n * 0.09) * 1.22), side = n === 0 ? 0 : n === 1 ? -1 : 1; // prettier-ignore
        heart.x = pbLmLerp(from.x, to.x, u);
        heart.y = pbLmLerp(from.y, to.y, u) - Math.sin(u * Math.PI) * (10 + 9 * side) * k;
        heart.alpha = u > 0 ? 1 : 0;
      }
      pbZrHold(user, 'SitsUp', 1);
      yield;
    }
    if (!pbLmCanHit(target)) return b.miss(target, move);
    // ... which has hearts for eyes, and no heart to strike hard.
    pbLmStage(b, target, 'atk', -1, 'ATTACK');
    b.sfx('lg13r3e_kiss_burst', 0.7, target.x, 1.3);
    b.fx.add({ x: target.x, y: pbLmBody(target).y, life: 22, size: 6, size1: 30 * k, stops: PB_EV_STOPS.rose, shape: 'ring', width: 2 });
    hearts.length = 2;
    for (let i = 0; i < HOLDS; i++) {
      // (from the side the head's point is the tip of its face: both eyes are behind it, and close together)
      const head = target.pt('head'), size = Math.max(2.4, target.bodyH * 0.1), beat = 1 + 0.16 * Math.sin(i * 0.42), aside = Math.cos(target.ang); // prettier-ignore
      for (const [n, heart] of hearts.entries())
        Object.assign(heart, {
          x: head.x - aside * size + (n ? 1 : -1) * size * (1 - 0.45 * Math.abs(aside)),
          y: head.y - 1,
          size: size * beat,
          alpha: Math.min(1, (HOLDS - i) / 12),
        });
      if (i % 11 === 0)
        b.fx.add({
          x: head.x + b.vrng.range(-8, 8),
          y: head.y,
          vy: -0.6,
          life: 24,
          size: 2.6,
          size1: 0.8,
          stops: PB_EV_STOPS.rose,
          shape: 'glow',
        });
      eyes.k = Math.max(0, 1 - i / 14);
      if (i < 20) pbZrHold(user, 'SitsUp', Math.floor(i / 6) % 2);
      else if (i === 20) pbTfRest(user);
      yield;
    }
  } finally {
    visual.dead = true;
    Object.assign(user, { freezeFrame: null, tilt: 0 });
  }
}

/* -------------------------------------------------------------------------------------------------------- Helping Hand */

/** Its partner, if both are there: Helping Hand is for nobody else. */
const pbEvMate = (user) => TD0(user);
/** Ticks its help waits for the partner to use it (a turn is about 4 s: patch 107), and how much stronger that makes the move. */
const PB_EV_HELP = { waits: 480, times: 1.5 };

/** Whether the help lent to a fighter still waits, or is in the move it is using. */
const pbEvIsHelped = (b, f) => {
  const help = f.pbHelp;
  return !!help && help.inAt === f.rkInAt && (help.use != null ? help.use === f.actionSerial : b.tick < help.until);
};

/** How much stronger a blow is for the help its user has been lent: the whole of the first move it strikes with, not a basic attack. */
function pbEvHelps(b, user, move) {
  if (!user.pbHelp || !user.actionIsMove || !(move.power > 0) || !pbEvIsHelped(b, user)) return 1;
  user.pbHelp.use ??= user.actionSerial;
  return PB_EV_HELP.times;
}

function* pbEvHelpingHand(b, user, target, move, { glow }) {
  const mate = pbEvMate(user);
  if (!mate || pbEvIsHelped(b, mate)) {
    pbZrHold(user, 'Winces', 0);
    pbLmSay(b, user, 'BUT IT FAILED!', '#c8c8c8');
    for (let i = 0; i < 20; i++) yield;
    return pbTfRest(user);
  }
  const CLAPS = [10, 22], GIVES = 34, FLIES = 18, k = pbEvShotSize(user) / 0.62, light = { k: 0 }, balls = []; // prettier-ignore
  const GOLDEN = [PB_EV_GOLD, '#f0a81e', '#ffdc50', '#fffbe0'];
  /** Between its paws, before its chest: behind it, when it looks away. */
  const paws = () => ({
    x: user.x + Math.cos(user.ang) * user.radius * 1.1,
    y: user.pt('head').y + (4 + 3 * Math.sin(user.ang)) * user.scale,
  });
  const inPaws = b.visual({
    layer: 'depth',
    y: () => user.y + (Math.sin(user.ang) < -0.5 ? -0.5 : 0.5),
    draw: (ctx, t) => light.k > 0.02 && !user.hidden && pbEvDrawBall(ctx, paws(), 3.4 * k * light.k, glow, t, GOLDEN),
  });
  const visual = b.visual({
    layer: 'top',
    draw: (ctx, t) => {
      for (const ball of balls) pbEvDrawBall(ctx, ball, ball.r, glow, t, GOLDEN);
    },
  });
  try {
    for (let i = 0; i < GIVES; i++) {
      user.face(pbLmAngle(user, mate));
      const hasClapped = CLAPS.filter((at) => i >= at).length, sinceClap = i - (CLAPS[hasClapped - 1] ?? -9); // prettier-ignore
      pbZrHold(user, 'RearsUp', sinceClap < 6 ? 2 : 1);
      if (CLAPS.includes(i)) {
        b.sfx('hit_light', 0.35, user.x, 1.9);
        b.sfx('twinkle', 0.55, user.x, 1.1 + 0.2 * hasClapped);
        pbLmSparks(b, paws(), PB_EV_STOPS.gold, 7, [1, 2.6]);
      }
      light.k = pbLmEaseOut(Math.min(1, i / GIVES));
      if (i % 2) pbLmInflow(b, paws(), PB_EV_STOPS.gold, { near: 12, far: 24, shape: 'glow' });
      yield;
    }
    // What it has gathered goes over to its partner...
    b.sfx('lc45l_geo_chime', 0.6, user.x, 1.4);
    const from = paws();
    for (let i = 1; i <= FLIES; i++) {
      const to = pbLmBody(mate), u = i / FLIES; // prettier-ignore
      light.k = 1 - u;
      for (const n of [0, 1, 2]) {
        // (one behind the other, each on an arc of its own)
        const v = Math.max(0, Math.min(1, u * 1.3 - n * 0.15)), x = pbLmLerp(from.x, to.x, v) + Math.sin(v * Math.PI) * (n - 1) * 12 * k, y = pbLmLerp(from.y, to.y, v) - Math.sin(v * Math.PI) * 14 * k; // prettier-ignore
        balls[n] = { x, y, r: (n ? 2 : 2.8) * k };
        if (i % 2 && v > 0 && v < 1) b.fx.add({ x, y, life: 14, size: 1.3 * k, size1: 0.4, stops: PB_EV_STOPS.gold, shape: 'glow' });
      }
      yield;
    }
    balls.length = 0;
    // ... whose next move will be the stronger for it.
    if (!pbEvMate(user)) return;
    mate.pbHelp = { until: b.tick + PB_EV_HELP.waits, use: null, inAt: mate.rkInAt };
    pbEvShowHelp(b, mate, glow);
    pbLmSay(b, mate, 'HELPING HAND: NEXT MOVE +50%!', '#ffe48a');
    b.sfx('buff', 0.7, mate.x, 1.2);
    pbLmSparks(b, pbLmBody(mate), PB_EV_STOPS.gold, 14, [1.5, 4]);
    for (let i = 0; i < 14; i++) {
      pbZrHold(user, 'SitsUp', Math.floor(i / 6) % 2);
      yield;
    }
    pbTfRest(user);
  } finally {
    visual.dead = inPaws.dead = true;
    user.freezeFrame = null;
  }
}

/** The light round who has been lent help, until that is used or lost. */
function pbEvShowHelp(b, mate, glow) {
  const help = mate.pbHelp;
  let k = 0;
  b.visual({
    layer: 'depth',
    owner: 'arena',
    y: () => mate.y - 0.6,
    update: () => {
      const isOn = mate.pbHelp === help && pbEvIsHelped(b, mate) && b.fighters.includes(mate) && !mate.fainted;
      k += ((isOn ? 1 : 0) - k) * 0.12;
      if (isOn && !mate.hidden && b.tick % 5 === 0) {
        const x = mate.x + b.vrng.range(-1, 1) * mate.radius * 1.2;
        b.fx.add({
          x,
          y: mate.y - mate.z,
          vy: -b.vrng.range(0.6, 1.3),
          life: 26,
          size: 2.4,
          size1: 0.6,
          stops: PB_EV_STOPS.gold,
          shape: 'glow',
        });
      }
      return !isOn && k < 0.03;
    },
    draw: (ctx, t) => {
      if (mate.hidden) return;
      const { x, y } = pbLmBody(mate);
      glow(ctx, x, y, mate.bodyH * (1.05 + 0.08 * Math.sin(t * 0.15)), PB_EV_GOLD, 0.6 * k);
    },
  });
}

/** Help is worth the more the stronger the attack its partner has ready, or is about to strike with. */
function pbEvHelpWorth(user) {
  const mate = pbEvMate(user);
  if (!mate || pbIsStuck(user.b, mate)) return 0;
  if (mate.action && mate.actionIsMove && mate.lastMove?.power > 0) return 0.3 * mate.lastMove.power;
  const best = Math.max(0, ...mate.moves.filter((move) => move.power > 0 && mu0(mate, move)).map(({ power }) => power));
  return 0.45 * best;
}

/* ------------------------------------------------------------------------------------------------------------- Copycat */

/** What Copycat cannot copy, as in the games, of the moves the engine has; and Z-Moves. */
const PB_EV_UNCOPIED = new Set([
  ...[
    'Assist',
    'Burning Bulwark',
    'Circle Throw',
    'Copycat',
    'Counter',
    'Destiny Bond',
    'Dragon Tail',
    'Feint',
    'Focus Punch',
    'Follow Me',
  ],
  ...['Helping Hand', "King's Shield", 'Metronome', 'Mirror Coat', 'Mirror Move', 'Protect', 'Sleep Talk', 'Spiky Shield', 'Thief'],
  ...['Extreme Evoboost', 'Pulverizing Pancake'],
]);

/** The move Copycat would copy: the target's last one, as Eevee plays it, or as everybody does (not in the poses of who used it); or null. */
function pbEvCopied(user, target) {
  const last = target?.lastMove;
  if (!last?.run || PB_EV_UNCOPIED.has(last.name) || /^(G-)?Max /.test(last.name)) return null;
  return user.moves.find(({ name }) => name === last.name) || last.pbCommon || last;
}

/** A soft cloud of a colour, that shows on pale ground as well (a glow only adds light). */
function pbEvDrawCloud(ctx, x, y, r, colour, alpha) {
  if (r < 0.5 || alpha < 0.02) return;
  const shade = ctx.createRadialGradient(x, y, 0, x, y, r);
  for (const [at, part] of [[0, 1], [0.55, 0.7], [1, 0]]) shade.addColorStop(at, pbLmRgba(colour, alpha * part)); // prettier-ignore
  ctx.fillStyle = shade;
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
}

function* pbEvCopycat(b, user, target, move, { glow, colours, tidy }) {
  const copied = pbEvCopied(user, target);
  if (!copied) {
    pbZrHold(user, 'Winces', 0);
    pbLmSay(b, user, 'BUT IT FAILED!', '#c8c8c8');
    for (let i = 0; i < 20; i++) yield;
    return pbTfRest(user);
  }
  const GLOWS = 34, colour = colours[copied.type] || [220, 220, 220], k = pbEvShotSize(user) / 0.62, aura = { k: 0, fades: 1 }; // prettier-ignore
  const stops = [[0, colour, 1], [0.5, colour, 1], [1, colour, 0]]; // prettier-ignore
  // The light round it has the colour of the move's type.
  const visual = b.visual({
    layer: 'depth',
    y: () => user.y - 0.6,
    update: () => void (aura.k *= aura.fades),
    draw: (ctx, t) => {
      if (aura.k < 0.02 || user.hidden) return;
      const { x, y } = pbLmBody(user), high = user.bodyH; // prettier-ignore
      pbEvDrawCloud(ctx, x, y - high * 0.1, high * (1.4 + 0.06 * Math.sin(t * 0.4)) * aura.k, colour, 0.75 * aura.k);
      // (tongues of it, soft and rising)
      for (let n = 0; n < 9; n++) {
        const u = (t * 0.035 + n / 9) % 1, across = Math.sin(n * 2.4) * user.radius * 1.2 * (1 - 0.6 * u); // prettier-ignore
        pbEvDrawCloud(
          ctx,
          x + across,
          user.y - user.z - u * high * 2.4,
          high * 0.6 * (1 - 0.7 * u) * aura.k,
          colour,
          0.8 * (1 - u) * aura.k,
        );
      }
      glow(ctx, x, y, high * 0.7 * aura.k, [255, 255, 255], 0.35 * aura.k);
    },
  });
  // Meanwhile it steps to where the move is used from (as the engine's Mirror Move).
  const [near, far] = copied.range || move.range, apart = Math.min(Math.max(pbLmDistance(user, target), near + 4), far - 6); // prettier-ignore
  try {
    b.sfx('hh39d_grow', 0.6, user.x, 1.5);
    b.sfx('twinkle', 0.4, user.x, 0.9);
    let way = pbLmAngle(user, target);
    for (let i = 0; i < GLOWS; i++) {
      way = pbLmTurnTo(user, target, way, 0.3);
      const step = Math.max(-2.2, Math.min(2.2, (pbLmDistance(user, target) - apart) * 0.1)), { minX, maxX, minY, maxY } = b.bounds; // prettier-ignore
      user.x = Math.min(maxX, Math.max(minX, user.x + Math.cos(way) * step));
      user.y = Math.min(maxY, Math.max(minY, user.y + Math.sin(way) * step));
      if (i < 14) pbZrHold(user, 'Sways', Math.floor(i / 3) % 6);
      else pbZrHold(user, 'StandsFirm', Math.min(6, Math.floor((i - 14) / 3)));
      aura.k = pbLmEaseOut((i + 1) / GLOWS);
      if (i % 3 === 0) pbLmInflow(b, pbLmBody(user), stops, { near: 14 * k, far: 26 * k, shape: 'glow' });
      yield;
    }
    b.callout(user, copied);
    pbLmSay(b, user, `COPIED ${copied.name.toUpperCase()}!`, pbLmRgba(colour, 1));
    pbLmSparks(b, pbLmBody(user), stops, 12, [1.5, 4]);
    b.fx.add({ x: user.x, y: user.y, life: 18, size: 5, size1: 34 * k, stops, shape: 'ring', layer: 'ground', width: 2, squash: 0.45 });
    pbTfRest(user);
    user.lastUsed[copied.name] = b.tick;
    const copy = b.pbRunMove(user, copied);
    if (user.action) user.action.pbSpace = copy.pbSpace; // (patch 39: from the next step on, the room that move is played in)
    aura.fades = 0.85;
    yield;
    yield* copy;
  } finally {
    visual.dead = true;
    tidy(b, user);
  }
}

/** What the copied move would do to the target, as the computer weighs its own. */
function pbEvCopyWorth(user, target, distance, multiplier) {
  const copied = pbEvCopied(user, target);
  if (!copied) return 0;
  if (!(copied.power > 0)) return copied.utility ? copied.utility(user, target, distance) : 25;
  const [hits, guards] = copied.cat === 'phys' ? ['atk', 'def'] : ['spa', 'spd'];
  const own = user.types.includes(copied.type) ? 1.5 : 1;
  return ((copied.power * user.st[hits]) / target.st[guards]) * own * multiplier(copied.type, target.showTypes || target.types);
}

/* ------------------------------------------------------------------------------------------------------------------------ */

/** The computer takes a move with a condition of its own (finisher) six times as gladly; these are only worth what they are worth. */
const PB_EV_GLADLY = 6;

/** The three moves, for the holder (pbAddEeveeMoves, last-moves.js, whose helpers these are). */
function pbEvHelpingMoves(helpers) {
  const moveOf = (name, type, cooldown, range, play, flags) => ({
    ...{ name, type, cat: 'status', power: 0, range, cooldown, pbOwnSize: true, ...flags },
    *run(b, user, target) {
      yield* play(b, user, target, this, helpers);
    },
  });
  return [
    // (quicker than Charm, and half as strong)
    moveOf('Baby-Doll Eyes', 'fairy', 300, [0, 260], pbEvBabyDollEyes, {
      windup: 14,
      utility: (user, target) =>
        !target || (target.stages?.atk || 0) <= -4 ? 0 : target.moves?.some(({ cat, power }) => cat === 'phys' && power > 0) ? 38 : 10,
    }),
    moveOf('Helping Hand', 'normal', 360, [0, 400], pbEvHelpingHand, {
      finisher: (user) => !!pbEvMate(user) && !pbEvIsHelped(user.b, pbEvMate(user)),
      utility: (user) => pbEvHelpWorth(user) / PB_EV_GLADLY,
    }),
    moveOf('Copycat', 'normal', 300, [30, 180], pbEvCopycat, {
      finisher: (user, target) => !!pbEvCopied(user, target),
      utility: (user, target, distance) => pbEvCopyWorth(user, target, distance, helpers.multiplier) / PB_EV_GLADLY,
    }),
  ];
}
