// Engine patch 80-lively-pace: two with wings chase each other through the air, one shoots at the other, and the other may turn the chase
// round. pbSprint (prelude.js) begins such a chase and leads it by pbTailStep; their flight goes by it (31-flight).

/**
 * A chase through the air. One is on the tail of the other, `behind` px from it, for `lasts` ticks, and neither uses a move; for the last few
 * of them (parts) they fly apart, then they turn round and go for each other. rests: ticks until the next one.
 * The one ahead flies round the arena, on a ring of that share of its width and height (ring), swerving off it to either side, radians at most
 * (swerves), and up and down (climbs: px a body's height, at least and at most); one such wave takes `waves` ticks.
 * The one behind shoots at it once it has it before it (pbTailShoots): `most` times, first after `first` ticks, then every `every`; a shot takes
 * `gathers` ticks to grow and flies `speed` px a tick for `lasts`. With the chance `dodged` the one ahead slips out of its way, by `slips`:
 * [radians, ticks]. The others hit, lightly: frac under 0.3, or the engine would throw it out of its flight and the chase would be over.
 */
const PB_TAIL = {
  behind: 60,
  lasts: [150, 230],
  parts: 36,
  rests: [420, 720],
  ring: [0.33, 0.28],
  swerves: 0.7,
  climbs: [1.4, 40, 80],
  waves: 115,
  shots: { most: 2, first: 45, every: 45, gathers: 9, speed: 10, lasts: 40, dodged: 0.7, slips: [1, 14], power: 60, frac: 0.28 },
};
/** The shots of those chases, by type: how they burst on who is hit (the engine's et), their sound, and how they look (a drop, else). */
const PB_TAIL_SHOTS = {
  flying: ['wind', 'blade', 'blade'],
  grass: ['leaf', 'leaf', 'blade'],
  fire: ['fire', 'fireball_launch', 'flame'],
  dragon: ['dragon', 'fireball_launch', 'flame'],
  dark: ['dark', 'fireball_launch', 'flame'],
  ghost: ['ghost', 'ghost', 'flame'],
  water: ['water', 'splash'],
  electric: ['elec', 'zap', 'bolt'],
  ice: ['ice', 'shatter'],
  psychic: ['psychic', 'psychic'],
  poison: ['poison', 'poison'],
};

/**
 * How the one ahead gets behind the other and turns the chase round, as fighter planes do: the other one flies on past it.
 * It tries only when there is an opening (pbSeesOpening), once in a chase at most, and only what may well work against this foe
 * (pbTricksOf): `least`, from 0 to 1. nimble: radians a tick, how fast it must turn for a loop or a circle. sees: whether it notices the opening, by the level of its seat; for the player's; again: ticks until
 * it looks for the next one. room: px the other needs ahead of it to fly on. near: this near behind, times `behind`, the other one cannot
 * stop in time. learns: so much less likely it falls for a trick each time it has seen it. then: ticks the new chase lasts at least, and
 * until its first shot. Each trick takes so many ticks:
 *   brakes   it rears up, wings spread, and rises; the other one shoots through under it. The heavier that is, the harder it can stop.
 *   loops    over backwards in a loop, and down behind the other. Only across the picture, where it can be seen.
 *   circles  round in a circle too narrow for the other. For who turns faster than its foe.
 */
const PB_TRICKS = {
  least: 0.3,
  nimble: 0.07,
  sees: [0, 0.2, 0.35, 0.5, 0.65, 0.8, 0.9],
  seesForPlayer: 0.7,
  again: 40,
  room: 170,
  near: 0.85,
  learns: 0.3,
  then: [130, 14],
  lasts: { brakes: 46, loops: 34, circles: 30 },
};

/** Whether these two can chase each other through the air now: one against one, both with wings, up on them, free, and led by the computer. */
function pbCanTail(b, f, foe) {
  const isReady = (one) =>
    !!one.pbAir && one.pbAir.leapt === null && !one.fly9 && !one.spec.soar && !!pbFlyingOf(one)?.passes &&
    !one.action && !(one.stagger > 0) && one.status !== 'slp' && !pbIsTold(b, one) && !one.pbGathers; // prettier-ignore
  return !b.doubles && !b.royale && foe.opp === f && isReady(f) && isReady(foe);
}

/** How much one faces the other as it flies, 1 to -1: straight at it, straight away from it. */
const pbFliesAt = (f, foe) => Math.cos(pbHeadingOf(f) - Math.atan2(foe.y - f.y, foe.x - f.x));

/** The way round the arena, on a ring about its middle, whichever way about it is flying: radians. */
function pbRoundArena(b, f) {
  const { minX, maxX, minY, maxY } = b.bounds,
    [wide, high] = [PB_TAIL.ring[0] * (maxX - minX), PB_TAIL.ring[1] * (maxY - minY)],
    [x, y] = [(f.x - (minX + maxX) / 2) / wide, (f.y - (minY + maxY) / 2) / high],
    along = Math.atan2(high * x, -wide * y),
    side = Math.cos(pbHeadingOf(f) - along) < 0 ? -1 : 1,
    off = Math.max(-0.9, Math.min(0.9, 1.2 * (Math.hypot(x, y) - 1))); // (back to the ring from outside of it, and from within)
  return side * off + along + (side < 0 ? Math.PI : 0);
}

/** Of what type its shots in such a chase are: a move's of its own that shoots, else wind off its wings; null: it has none. */
function pbTailShotOf(f, foe) {
  const own = f.moves.find((move) => pbIsShot(move) && move.type !== 'normal' && !TI1(move, foe, f));
  return own?.type || (f.types.includes('flying') ? 'flying' : null);
}

/** The one behind shoots, when it is time, from behind, and with the other one before it. */
function pbTailShoots(b, f, foe) {
  const { pbChase: chase } = f.ai,
    { most, every } = PB_TAIL.shots;
  if (chase.shot >= most || b.tick < chase.shootsAt || pbFliesAt(f, foe) < 0.8 || pbFliesAt(foe, f) > -0.5) return;
  const type = pbTailShotOf(f, foe);
  if (!type) return;
  chase.shot++;
  chase.shootsAt = b.tick + every;
  pbTailShot(b, f, foe, type);
}

/** A shot of f's at the one ahead: it grows before its mouth (a blade of wind or leaves off its body), then flies to where the other will be. */
function pbTailShot(b, f, foe, type) {
  const { gathers, speed, lasts, dodged, slips, power, frac } = PB_TAIL.shots,
    [fx, sound, look = 'drop'] = PB_TAIL_SHOTS[type] || ['spark', 'dash'],
    r = Math.max(6, Math.min(12, 0.2 * f.bodyH)),
    isDodged = b.rng.chance(dodged),
    ball = { x: 0, y: 0, heading: 0, r: 0 };
  b.visual({
    layer: 'top',
    owner: 'arena', // (what is its own is gone when a move of its ends)
    update(age) {
      if (age <= gathers) {
        if (!pbTailOf(f) || f.ai.pbChase.flees || pbTrickOf(foe)) return true;
        ball.r = (r * age) / gathers;
        ball.heading = pbHeadingOf(f);
        Object.assign(ball, look === 'blade' ? pbLmBody(f) : pbLmOrbAtMouth(f, f.ang, ball.r, false));
        if (age < gathers) return false;
        b.sfx(sound, 0.5, f.x, 1.2);
        const { x, y } = pbLmBody(foe),
          ticks = pbLmDistance(ball, { x, y }) / speed,
          to = { x: x + foe.mvx * ticks, y: y + foe.mvy * ticks };
        if (isDodged && pbTailOf(foe)) {
          // It slips to the side with more room; the shot goes by on the other, clear of a big one's body too
          const { minX, maxX, minY, maxY } = b.bounds,
            flies = pbHeadingOf(foe),
            inwards = Math.sin(Math.atan2((minY + maxY) / 2 - foe.y, (minX + maxX) / 2 - foe.x) - flies) < 0 ? -1 : 1;
          foe.ai.pbChase.slips = { at: b.tick, heads: flies + inwards * slips[0] };
          to.x += inwards * foe.radius * Math.sin(flies);
          to.y -= inwards * foe.radius * Math.cos(flies);
        }
        ball.heading = pbLmAngle(ball, to);
      }
      if (!isDodged && pbLmCanHit(foe)) {
        const at = pbLmBody(foe);
        ball.heading = pbLmAngle(ball, at);
        if (pbLmDistance(ball, at) <= foe.radius + speed) {
          b.hit(f, foe, pbBaBlow({ type, cat: 'spec', power }), {
            frac,
            capHp: foe.hp - 1,
            kb: 0.8,
            kbAng: ball.heading,
            hitstop: 2,
            shake: 0.12,
            fx,
          });
          return true;
        }
      }
      ball.x += speed * Math.cos(ball.heading);
      ball.y += speed * Math.sin(ball.heading);
      return age > gathers + lasts;
    },
    draw: (ctx, age) => pbDrawTailShot(ctx, ball, type, look, age),
  });
}

/** A blade that flies with its edge ahead, a flame that streams back off it, a ball that sheds lightning, or a drop with a tail of light. */
function pbDrawTailShot(ctx, { x, y, heading, r }, type, look, t) {
  if (r < 1) return;
  const back = { x: -Math.cos(heading), y: -Math.sin(heading) },
    rgb = type === 'flying' ? [176, 214, 240] : pbCmTypeRgb(type), // (wind is pale, whatever the type's own colour)
    pale = (k) => pbCmLighten(rgb, k),
    dark = (k) => rgb.map((part) => Math.round(part * k)),
    styles = pbStrikeStyles(dark(0.35), dark(0.75), rgb, pale(0.6), [255, 255, 255]);
  if (look === 'blade') {
    const radius = 1.9 * r;
    pbDrawBlade(ctx, x + back.x * radius, y + back.y * radius, { radius, lead: heading + 1.1, sweep: 2.2, thick: 0.9 * r }, styles);
    return;
  }
  B(ctx, x, y, 3.5 * r, rgb, 0.45); // (the engine's soft glow)
  if (look === 'flame') {
    const own =
      type === 'fire' ? PB_FIRE_STYLES : PB_FIRE_STYLES.map(([, alpha], i, { length }) => [pale((0.9 * i) / (length - 1)), alpha]);
    pbDrawFire(ctx, x, y, (dx, dy) => pbFireBallHeat(dx, dy, 0.8 * r, back), 2.8 * r, t, back, 0.2 * r, 0, own);
    return;
  }
  if (look === 'bolt') pbDrawTailBolts(ctx, x, y, heading + Math.PI, r, [rgb, pale(0.8)], t);
  else pbDrawStreak(ctx, x, y, heading, 4 * r, 1.7 * r, styles, t);
  // round, lit from above
  const shadeAt = (dx, dy) =>
    Math.hypot(dx, dy) > r ? -1 : Math.max(1, 4 - Math.floor((4 * Math.hypot(dx + 0.3 * r, dy + 0.4 * r)) / (1.4 * r)));
  pbDrawShape(ctx, x, y, pbBoxOf(r), shadeAt, styles);
}

/** Lightning that lashes out of such a ball, to both sides and behind it, another way every third tick. */
function pbDrawTailBolts(ctx, x, y, back, r, [outer, inner], t) {
  const step = Math.floor(t / 3) * 31;
  ctx.save();
  ctx.lineJoin = 'round';
  for (const [width, color] of [
    [2.6, outer],
    [1, inner],
  ]) {
    ctx.strokeStyle = `rgb(${color})`;
    ctx.lineWidth = width;
    ctx.beginPath();
    [-1.7, -0.15, 0.2, 1.7].forEach((aside, n) => {
      const far = r * (Math.abs(aside) < 1 ? 4 : 2.2);
      ctx.moveTo(x, y);
      for (let i = 1; i <= 5; i++) {
        const at = back + aside + (i < 5 ? 1.1 * (pbLmNoise(step + 7 * n + i) - 0.5) : 0);
        ctx.lineTo(x + ((far * i) / 5) * Math.cos(at), y + ((far * i) / 5) * Math.sin(at));
      }
    });
    ctx.stroke();
  }
  ctx.restore();
}

/** Whether the one ahead has an opening for a trick now: the other one is right on its tail, and has just missed it, or
 *  is too near to stop. */
function pbSeesOpening(b, f, foe) {
  const { slips } = f.ai.pbChase,
    { minX, maxX, minY, maxY } = b.bounds,
    { room, near } = PB_TRICKS,
    ahead = pbHeadingOf(foe),
    [x, y] = [f.x + room * Math.cos(ahead), f.y + room * Math.sin(ahead)],
    sinceSlip = b.tick - slips?.at - PB_TAIL.shots.slips[1], // (NaN: nothing has come at it)
    isMissed = sinceSlip >= 0 && sinceSlip < 14,
    gap = Math.hypot(foe.x - f.x, foe.y - f.y) / PB_TAIL.behind,
    isInLine = pbFliesAt(foe, f) > 0.85 && Math.cos(pbHeadingOf(f) - ahead) > 0.7; // (else it flies past to one side, not ahead)
  return isInLine && gap < (isMissed ? 1.5 : near) && x > minX && x < maxX && y > minY && y < maxY;
}

/** How likely each trick is to work on this foe, 0 to 1: by how fast both can turn, how heavy they are, how near the foe is, and how often
 *  it has seen that trick. */
function pbTricksOf(f, foe) {
  const [turns, itTurns] = [f, foe].map((one) => pbTurnRate(one, pbFlyingOf(one))),
    edge = turns / itTurns - 1,
    isNear = Math.hypot(foe.x - f.x, foe.y - f.y) < 0.75 * PB_TAIL.behind,
    isNimble = turns > PB_TRICKS.nimble,
    isAcross = Math.abs(Math.cos(pbHeadingOf(f))) > 0.7 && Math.abs(Math.cos(f.ang)) > 0.7,
    odds = {
      brakes: 0.4 + 0.25 * (foe.bodyH / f.bodyH - 1) + (isNear ? 0.2 : 0),
      loops: isNimble && isAcross ? 0.6 + 0.15 * edge : 0,
      circles: isNimble ? 0.4 + 0.35 * edge : 0,
    };
  for (const kind in odds) odds[kind] = Math.max(0, Math.min(0.9, odds[kind] - PB_TRICKS.learns * (foe.pbTricksSeen?.[kind] || 0)));
  return odds;
}

/** The one ahead tries to get behind the other, if it sees how. chase.trick: kind; at: the tick it began; works: whether the other one falls
 *  for it; heads, itHeads: radians, the way it was flying, and the other one; side: which way round, 1 or -1; z: px, how high it is. */
function pbTriesTrick(b, f, foe) {
  const { pbChase: chase } = f.ai,
    { least, sees, seesForPlayer, again, lasts } = PB_TRICKS;
  if (chase.hasTried || b.tick < (chase.looksAt || 0) || chase.until - b.tick < PB_TAIL.parts + 60 || pbIsWorn(f)) return;
  if (!pbSeesOpening(b, f, foe)) return;
  chase.looksAt = b.tick + again;
  if (!b.rng.chance(pbSeatChance(b, f, sees, seesForPlayer))) return;
  const odds = pbTricksOf(f, foe),
    // (it does not weigh them to a hair: of two that are about as good it takes now one, now the other)
    [kind] = Object.entries(odds)
      .map(([name, chance]) => [name, chance * b.rng.range(0.8, 1.2)])
      .reduce((best, one) => (one[1] > best[1] ? one : best));
  if (odds[kind] < least) return;
  chase.hasTried = true;
  (foe.pbTricksSeen ||= {})[kind] = (foe.pbTricksSeen[kind] || 0) + 1;
  chase.trick = {
    ...{ kind, at: b.tick, until: b.tick + lasts[kind], works: b.rng.chance(odds[kind]) },
    ...{
      heads: pbHeadingOf(f),
      itHeads: pbHeadingOf(foe),
      side: Math.sin(pbHeadingOf(foe) - pbHeadingOf(f)) < 0 ? -1 : 1,
      z: f.z,
      z0: f.z,
    },
  };
  b.sfx(kind === 'brakes' ? 'wing_flap' : 'dash', 0.8, f.x, kind === 'brakes' ? 0.8 : 1.3);
}

/** The trick it is flying now, or null. */
const pbTrickOf = (f) => (pbTailOf(f)?.flees && f.ai.pbChase.trick) || null;

/** How one flies its trick, `speed` px a tick before it. trick.share: how far through it, 0 to 1; rears: how far up, 0 to 1; turn: radians of
 *  a loop. @returns {[number, number]} the way it goes, radians, and px a tick (in a loop backwards too) */
function pbTrickStep(b, f, trick, speed) {
  const { kind, heads, side, z0 } = trick,
    share = (trick.share = Math.min(1, (b.tick + 1 - trick.at) / PB_TRICKS.lasts[kind])),
    round = 2 * Math.PI * share;
  if (kind === 'circles') return [heads + side * round, 0.9 * speed];
  if (kind === 'loops') {
    trick.turn = round;
    trick.z = z0 + ((1.15 * speed * PB_TRICKS.lasts.loops) / (2 * Math.PI)) * (1 - Math.cos(round));
    return [heads, 1.15 * speed * Math.cos(round)];
  }
  trick.rears = Math.sin(Math.PI * share);
  trick.z = z0 + (24 + 0.7 * f.bodyH) * trick.rears;
  return [heads, speed * (1 - 0.9 * trick.rears)];
}

/** The trick is over. Fallen for, the one that was chased is behind now, and chases; else the other one, that hung back, has it before it. */
function pbTrickEnds(b, f, foe) {
  const [chase, its] = [f.ai.pbChase, foe.ai.pbChase],
    { works } = chase.trick,
    [lasts, shoots] = PB_TRICKS.then;
  chase.trick = null;
  if (!works) return void Object.assign(its, { shootsAt: b.tick, shot: Math.min(its.shot, PB_TAIL.shots.most - 1) });
  const longer = Math.max(0, b.tick + lasts - chase.until);
  for (const one of [chase, its])
    Object.assign(one, { flees: !one.flees, until: one.until + longer, rested: one.rested + longer, slips: null });
  Object.assign(chase, { shot: 0, shootsAt: b.tick + shoots });
  b.cheer?.(0.5);
}

/** The steps of one in a chase through the air (pbSprint). chase: heads, speed: radians, px a tick, which its flight goes by (31-flight). */
function pbTailStep(b, f, foe) {
  const { pbChase: chase } = f.ai;
  if (chase.trick && b.tick >= chase.trick.until) pbTrickEnds(b, f, foe);
  const {
      behind,
      parts,
      swerves,
      waves,
      shots: { slips },
    } = PB_TAIL,
    itsTrick = pbTrickOf(foe),
    fastest = Math.min(PB_CHASE.aloft, PB_CHASE.flees * Math.min(pbWalks(f), pbWalks(foe))), // (the faster one does not leave the other behind)
    left = chase.until - b.tick,
    ahead = pbHeadingOf(foe);
  let [heads, speed] = [pbHeadingOf(f), fastest];
  if (chase.trick) [heads, speed] = pbTrickStep(b, f, chase.trick, fastest);
  else if (itsTrick)
    [heads, speed] = itsTrick.works ? [itsTrick.itHeads, fastest] : [itsTrick.heads, 0.15 * fastest]; // (it flies on past it; or sees through it, and hangs back)
  else if (chase.flees && left > parts) {
    heads = pbRoundArena(b, f) + swerves * Math.sin((2 * Math.PI * left) / waves);
    if (Math.hypot(foe.x - f.x, foe.y - f.y) > 2.5 * behind) speed *= 0.8; // (it lets the other one come up)
    const slipped = (b.tick - chase.slips?.at) / slips[1]; // (NaN while nothing comes at it)
    if (slipped < 1) {
      heads = chase.slips.heads;
      pbDodgeLook(f, slipped, heads);
    } else pbTriesTrick(b, f, foe);
  } else if (left <= parts) heads = chase.flees ? heads : ahead + Math.PI;
  else {
    const [x, y] = [foe.x - behind * Math.cos(ahead) - f.x, foe.y - behind * Math.sin(ahead) - f.y],
      short = x * Math.cos(ahead) + y * Math.sin(ahead);
    if (Math.hypot(x, y) > 12)
      heads = Math.atan2(foe.y - 0.4 * behind * Math.sin(ahead) - f.y, foe.x - 0.4 * behind * Math.cos(ahead) - f.x);
    speed = Math.max(0.6 * fastest, Math.min(1.35 * fastest, fastest + 0.04 * short));
    pbTailShoots(b, f, foe);
  }
  Object.assign(chase, { heads, speed, ran: b.tick });
  for (const one of [f, foe]) {
    pbBides(b, one); // (69-battle-wits: nothing of their own until then)
    const seat = xGa(b, one);
    if (seat) seat.wantMove = null; // (the computer's trainers call no move into it; the player's word has ended it: pbCanTail)
  }
  f.flyT = Math.max(f.flyT, 30); // (it does not come down to rest its wings)
  return { x: Math.cos(heads), y: Math.sin(heads), k: speed / (pbWalks(f) || 1) };
}

/** The chase through the air it is in now, or null. */
const pbTailOf = (f) => (f.ai?.pbChase?.isAloft && f.b.tick <= f.ai.pbChase.ran + 1 ? f.ai.pbChase : null);

/** px over its cruise height in such a chase: up and down in waves, the one behind over the same way a moment later, and low again
 *  for the blow after it. */
function pbTailHeight(f, { flees, until }) {
  if (until - f.b.tick < PB_PASS.dives) return 0;
  const [share, least, most] = PB_TAIL.climbs,
    at = f.b.tick - until - (flees ? 0 : 15);
  return Math.max(least, Math.min(most, share * f.bodyH)) * (0.5 + 0.5 * Math.sin((2 * Math.PI * at) / PB_TAIL.waves));
}
