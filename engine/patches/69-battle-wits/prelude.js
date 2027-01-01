// Engine patch 69-battle-wits: the computer reads the attack that comes at it and answers it with what fits.
//
// The engine's own thinking answers an attack at once with a dodge or not at all, and as the attack arrives later, nine of ten still hit.
// Here a Pokémon that sees an attack coming (not always: PB_WITS.reads) reckons when it will arrive and weighs its ways out, once:
//   away   a move of its own that takes it out of reach in time and strikes from behind (PB_AWAY: Shadow Sneak, Fly, Phantom Force, ...),
//   clash  a beam or a ball of its own against theirs, if it is about strong enough to hold it (the struggle: patches 04 and 10),
//   shield Protect and its like, put up just before the attack arrives,
//   throw  Counter, Mirror Coat or Metal Burst, whichever throws this attack back,
//   wade   if it resists or is immune to the attack's type: through it, taking it on its body as Arceus does, up to its user, to strike there,
//   leap   a leap aside at the last moment,
//   swat, catch  with its body, if it fights with it (patch 96-brawlers, parries.js),
//   guard  its guard, if nothing else is left, at the latest as the attack strikes.
// The waits are the engine's: a move's cooldown, the one wait all dashes share, the guard's. jue, the engine's thinking, asks pbAnswer
// first; a hit asks pbLeapAway. A leap aside evades what arrives within PB_WITS.evades ticks, the player's too (before, in a ranked battle
// a dodge was only a step). A Pokémon the player steers, or has told which move to use, does none of it.

const PB_WITS = {
  /** How often it reads an attack: by the level of the computer's seat (1 to 6), and one that fights for the player. */
  reads: [0, 0.2, 0.35, 0.55, 0.7, 0.9, 0.95],
  readsForPlayer: 0.8,
  /** How many times as often it reads the attack of one that is not the foe it faces and strikes from behind its back. */
  behind: 0.35,
  /** It sees what is coming so many ticks after the attack began, at least and at most. */
  sees: [6, 14],
  /** What it reckons with: the ticks an attack takes to be fired (if the engine names none), and how far one flies a tick. */
  fires: 22,
  flies: { beam: 12, dash: 6, ball: 6 },
  /** So many ticks before it arrives it leaps aside, puts up its shield or its guard, or stands ready to throw it back; a leap evades it
   *  for so long, ticks. */
  leaps: 9,
  evades: 36,
  shields: 18,
  throws: 40,
  guards: 14,
  /** So near it wades up to its foe, battle units beside its own radius; it does not with less than this part of its HP, unless it is immune. */
  near: 45,
  healthy: 0.35,
  /** It goes on up to its foe for so long, ticks, though the attack may be over by then. */
  wades: 100,
  /** Its own beam or ball must be so strong beside theirs, at least. A beam holds on so long, ticks: so much later its own may be fired. */
  holds: 0.65,
  streams: 20,
  /** What each way is worth; chance makes it so many times more or less. */
  worth: { away: 1.5, clash: 1.6, shield: 1, throw: 1.4, wade: 1.5, leap: 0.8, blink: 1.2, guard: 0.6, trade: 0.3 },
  chance: [0.6, 1.4],
};

/** The moves that take their user out of reach: from which tick after they began, and until which. All come out behind the foe or on it. */
const PB_AWAY = {
  'Extreme Speed': [1, 43],
  'Shadow Sneak': [5, 50],
  'Quick Attack': [6, 24],
  Pursuit: [10, 20],
  'Feint Attack': [12, 24],
  'Aerial Ace': [13, 33],
  'Volt Switch': [17, 46],
  Bounce: [31, 61],
  'Phantom Force': [33, 70],
  'Shadow Force': [39, 81],
  Fly: [43, 77],
  Dig: [47, 82],
  'Sky Attack': [51, 77],
};
/** The balls that struggle with a beam or another ball (patch 10), beside every beam. */
const PB_BALLS = new Set([
  'Aura Sphere',
  'Dark Pulse',
  'Dragon Pulse',
  'Electro Ball',
  'Energy Ball',
  'Fire Blast',
  'Focus Blast',
  'Moonblast',
  'Shadow Ball',
  'Sludge Bomb',
  'Tri Attack',
  'Water Pulse',
  'Zap Cannon',
]);
/** The moves that throw an attack back, and which: physical or special ones. Their user stands ready for up to three seconds. */
const PB_RETURNS = { Counter: ['phys'], 'Mirror Coat': ['spec'], 'Metal Burst': ['phys', 'spec'] };
const PB_SHIELDS = new Set(['Protect', 'Detect', 'Spiky Shield', 'Baneful Bunker', 'Obstruct', 'Silk Trap', 'Burning Bulwark']);

/** What holds its target fast before it hurts: nobody leaps away from that. */
const PB_GRIPS = new Set(['Psychic']);

/** Whether a move fires a beam, or does so against another one (patch 04-beam-clash). */
const pbIsBeamy = (move) => PB_BEAMY.has(move.name) || (!!move.beam && move.pbLetsGo !== 0);
/** Whether a move lets go something that can be met in the air (move.pbLetsGo: lets-go.js; a ring round its user, a glob in an arc cannot). */
const pbCanBeMet = (move) => move.pbLetsGo !== 0 && (!!move.beam || PB_BALLS.has(move.name));
/** Whether two attacks fired at each other's users struggle: two beams, or two of which each can be met. */
const pbWouldStruggle = (one, other) => (pbIsBeamy(one) && pbIsBeamy(other)) || (pbCanBeMet(one) && pbCanBeMet(other));
/** How many ticks after it began a move fires. */
const pbFiresAfter = (move) => move.pbLetsGo || (move.windup ?? Gp5[move.name] ?? PB_WITS.fires);

/** Marks when the beams and the balls are let go; copies of a move keep the mark. moveOf: the engine's own, a move by its pool id. */
function pbMarkLetsGo(moveOf) {
  for (const id in PB_LETS_GO) {
    const move = moveOf(id);
    if (move) move.pbLetsGo = PB_LETS_GO[id];
  }
}

/** The attack under way against a Pokémon: { user, move, action, began }, or undefined. */
function pbAttackOn(b, f) {
  for (const user of b.fighters) {
    const move = user?.lastMove;
    if (!user?.action || !user.actionIsMove || pbTargetOf(user) !== f || user.side === f.side || !(move?.power > 0)) continue;
    return { user, move, action: user.action, began: user.lastUsed[move.name] };
  }
}

/** In how many ticks an attack that one sees fly or rush at a Pokémon reaches it, or null: its user is still about to let it go. */
function pbSeesIt(b, { user, move, began }, f) {
  const beam = b.beams.find((one) => one.alive && one.owner === user);
  if (beam) return Math.max(0, (Math.hypot(f.x - beam.x0, f.y - beam.y0) - beam.len) / PB_WITS.flies.beam);
  const ball = b.threats.findLast((one) => one.owner === user && one.target === f && one.t0 >= began && one.obj?.x != null)?.obj,
    was = ball && pbOrbLastSeen.get(ball);
  if (was) return pbNears(was, ball, { x: f.x, y: f.y - (f.z || 0) - f.bodyH / 2 }, f.radius);
  const read = f.ai.pbRead,
    last = read.stood;
  read.stood = { x: user.x, y: user.y };
  return last && !user.hidden ? pbNears(last, user, f, f.radius + user.radius) : null;
}

/** In how many ticks what has moved from one spot to another since the last tick is so near a third, or null if it does not come nearer. */
function pbNears(was, now, to, near) {
  const far = Math.hypot(to.x - now.x, to.y - now.y),
    nears = Math.hypot(to.x - was.x, to.y - was.y) - far;
  return nears > 1.5 ? Math.max(0, far - near) / nears : null;
}

/** The same of an attack that is not to be seen yet: reckoned by what its move takes. */
function pbReckons(b, { user, move, began }, f) {
  const how = move.beam ? 'beam' : move.melee || move.contact ? 'dash' : 'ball';
  return Math.max(0, pbFiresAfter(move) + Math.max(0, pbGap(user, f)) / PB_WITS.flies[how] - (b.tick - began));
}

/** The engine's choice among those of a Pokémon's moves that fit, or null. */
function pbPickOf(f, pick, fits) {
  const all = f.moves;
  f.moves = all.filter((move) => move.power > 0 && fits(move));
  try {
    return f.moves.length ? pick(f, 'punish') : null;
  } finally {
    f.moves = all;
  }
}

/** The way a Pokémon answers an attack: { name, move }. */
function pbWayOut(b, f, attack, pick) {
  const { user, move } = attack,
    { worth } = PB_WITS,
    seat = xGa(b, f),
    hits = pbSeesIt(b, attack, f) ?? pbReckons(b, attack, f),
    gap = pbGap(f, user),
    takes = TI1(move, f, user) ? 0 : Io(move.type, f.types),
    ways = [{ name: 'trade', worth: worth.trade }],
    add = (name, value, own) => own !== null && ways.push({ name, worth: value, move: own }),
    isUsable = (one) => LE0(b, f, one) && !b.aiBlock12?.(f, one);
  add(
    'away',
    worth.away,
    pbPickOf(f, pick, (one) => PB_AWAY[one.name]?.[0] <= hits && gap <= one.range[1]),
  );
  const theirs = pbStrength(user, move.power, move, t1s),
    late = hits + (pbIsBeamy(move) ? PB_WITS.streams : 0);
  add(
    'clash',
    worth.clash,
    pbPickOf(
      f,
      pick,
      (one) => pbWouldStruggle(one, move) && pbFiresAfter(one) <= late && pbStrength(f, one.power, one, t1s) >= PB_WITS.holds * theirs,
    ),
  );
  if (takes <= 0.5 && (!takes || f.hp > f.maxHp * PB_WITS.healthy))
    add(
      'wade',
      worth.wade - takes,
      pbPickOf(f, pick, (one) => one.range[0] <= PB_WITS.near + f.radius),
    );
  add('shield', worth.shield, f.moves.find((one) => PB_SHIELDS.has(one.name) && isUsable(one)) ?? null);
  add(
    'throw',
    worth.throw,
    f.moves.find((one) => PB_RETURNS[one.name]?.includes(move.cat) && isUsable(one) && Io(one.type, user.types)) ?? null,
  );
  if (Np5(move) && !move.sureHit && !PB_GRIPS.has(move.name) && b.tick + hits >= (seat.dodgeReady || 0))
    ways.push({ name: 'leap', worth: f.spec.rkTeleport ? worth.blink : worth.leap / Math.max(1, pbPaceOf(f.spec)) });
  if (!seat.noAutoGuard && b.tick + hits >= (seat.guardReady || 0)) ways.push({ name: 'guard', worth: worth.guard * Math.max(1, takes) });
  ways.push(...pbBodyWays(b, f, attack, hits));
  const [least, most] = PB_WITS.chance;
  for (const way of ways) way.worth *= b.rng.range(least, most);
  return ways.reduce((best, way) => (way.worth > best.worth ? way : best));
}

/** Until the moment has come it goes on stepping about, but begins nothing of its own. */
function pbBides(b, { ai }) {
  for (const wait of ['nextAttack', 'dashReady', 'jabReady', 'blinkReady', 'chaseReady', 'prowlReady', 'pbStrikeReady'])
    ai[wait] = Math.max(ai[wait] || 0, b.tick + 2);
  ai.hop = false;
  return null;
}

/** What it does now, by its way: a move, a dash ({ name, ang, len, speed }), a step ({}), or null while it waits. */
const PB_ANSWERS = {
  away: (b, f, attack, way, hits) => (hits > PB_AWAY[way.move.name][1] - 4 ? pbBides(b, f) : pbDone(f, { move: way.move })),
  clash: (b, f, attack, way) => pbDone(f, { move: way.move }),
  shield: (b, f, attack, way, hits) => (hits > PB_WITS.shields ? pbBides(b, f) : pbDone(f, { move: way.move })),
  throw: (b, f, attack, way, hits) => (hits > PB_WITS.throws ? pbBides(b, f) : pbDone(f, { move: way.move })),
  guard(b, f, attack, way, hits) {
    if (hits <= PB_WITS.guards) (pbDone(f, null), (xGa(b, f).wantGuard = b.tick));
    return pbBides(b, f);
  },
  // (what it does not see come, it leaps away from as it strikes: pbLeapAway)
  leap(b, f, { user }, way, hits, sees) {
    if (sees == null || sees > PB_WITS.leaps || b.tick < (xGa(b, f).dodgeReady || 0)) return pbBides(b, f);
    pbDodges(b, f, user);
    return pbDone(f, pbLeapFrom(b, f, user));
  },
  wade(b, f, { user }, { move }) {
    const line = Math.atan2(user.y - f.y, user.x - f.x),
      near = Math.max(move.range[0], Math.min(move.range[1], PB_WITS.near + f.radius)),
      far = pbGap(f, user) - near;
    if (far <= 0) return pbDone(f, { move });
    return pbHurryTo(b, f, { x: f.x + Math.cos(line) * (far + 6), y: f.y + Math.sin(line) * (far + 6) }, 'chase');
  },
};

/** It has given its answer to this attack. */
function pbDone(f, answer) {
  f.ai.pbRead.done = true;
  return answer;
}

/** The leap out of an attack's way: aside, or behind its user for one that teleports. */
function pbLeapFrom(b, f, user) {
  const [dx, dy] = [user.x - f.x, user.y - f.y],
    far = Math.hypot(dx, dy) || 1,
    past = 1 + (user.radius + f.radius + 12) / far,
    spot = { x: f.x + dx * past, y: f.y + dy * past },
    isInside = spot.x > 20 && spot.x < b.W - 20 && spot.y > 20 && spot.y < b.H - 20;
  if (f.spec.rkTeleport && isInside) return { name: 'dodge', ang: Math.atan2(dy, dx), len: 12, speed: (far * past) / 12 / 0.67 };
  const aside = pbSpotAside(b, f, user);
  return { name: 'dodge', ang: Math.atan2(aside.y - f.y, aside.x - f.x), len: 11 };
}

/** Whether it looked the other way as this attack began: its user has come up from below behind it (patch 77-ways-of-fighting, ambush.js). */
const pbIsUnseen = (f, user) => user.pbUnseen?.by === f && user.pbUnseen.since === user.lastUsed[user.lastMove?.name];

/** Whether somebody it does not see strikes: one it is not facing, behind its back, or its foe from an ambush. */
const pbIsBehind = (f, user) => pbIsUnseen(f, user) || (user !== f.opp && Math.cos(Math.atan2(user.y - f.y, user.x - f.x) - f.ang) < 0);

/** The engine's own answers to this foe's attack are off: they would come too soon, or to what it has not seen. */
function pbSkipsReflexes(b, f, user) {
  for (const threat of b.threats) if (threat.owner === user && threat.target === f) threat.seen = true;
  for (const beam of b.beams) if (beam.owner === user) beam.answered = true;
}

/**
 * The computer's answer to the attack that comes at a Pokémon of its, at this moment, or null.
 * @param {object} b the engine's battle
 * @param {object} f
 * @param {(f: object, mode: string) => object} pick the engine's choice of a move
 * @returns {{ move?: object, name?: string, ang?: number, len?: number, speed?: number } | null}
 */
function pbAnswer(b, f, pick) {
  const seat = b.rk && xGa(b, f);
  if (!seat || (seat.wantMove && !seat.bot)) return null;
  const { ai } = f,
    attack = pbAttackOn(b, f);
  if (!attack) {
    const { way, done, user, at } = ai.pbRead || {},
      wadesOn = way?.name === 'wade' && !done && user === f.opp && !user.fainted && !user.hidden && b.tick < at + PB_WITS.wades;
    return wadesOn ? PB_ANSWERS.wade(b, f, { user }, way) : null;
  }
  if (ai.pbRead?.action !== attack.action) {
    const reads = seat.bot ? PB_WITS.reads[seat.level ?? 3] : PB_WITS.readsForPlayer,
      sees = reads && b.rng.chance(pbIsBehind(f, attack.user) ? reads * PB_WITS.behind : reads);
    ai.pbRead = { action: attack.action, user: attack.user, at: attack.began + (sees ? b.rng.int(...PB_WITS.sees) : Infinity) };
  }
  const read = ai.pbRead;
  if (read.at === Infinity && pbIsUnseen(f, attack.user)) pbSkipsReflexes(b, f, attack.user);
  if (read.at === Infinity || read.done) return null;
  if (b.tick >= read.at) read.way ||= pbWayOut(b, f, attack, pick);
  const answer = read.way && PB_ANSWERS[read.way.name];
  if (read.way && !answer) return null;
  pbSkipsReflexes(b, f, attack.user);
  if (!answer) return pbBides(b, f); // (it sees it in a moment)
  const sees = pbSeesIt(b, attack, f);
  return answer(b, f, attack, read.way, sees ?? pbReckons(b, attack, f), sees);
}

/** The way a Pokémon is about to answer this foe's attack, if it has chosen one and not gone it yet. */
function pbWayOf(f, foe) {
  const read = f.ai?.pbRead;
  return read && read.action === foe.action && !read.done ? read.way?.name : undefined;
}

/** Whether it has an answer of its own to this foe's attack (Hoopa's rings, which send it back: patch 96), so that its guard need not go up
 *  by itself. */
const pbHasAnswer = (f, foe) => !!PB_ANSWERS[pbWayOf(f, foe)] || (!!f.pbParry?.sendsBack && f.pbParry.action === foe.action);

/** Whether it is wading through this foe's attack. */
const pbWades = (f, foe) => pbWayOf(f, foe) === 'wade';

/**
 * An attack arrives (hit): who has gone out of its reach with a move, or leaps aside in this very moment, is missed (dodgedFrom); one that
 * meant to guard and did not see it come has its guard up now.
 */
function pbLeapAway(b, user, f, move) {
  const away = f.action && f.actionIsMove && PB_AWAY[f.lastMove?.name];
  if (away) {
    const began = f.lastUsed[f.lastMove.name],
      age = b.tick - began;
    if (age < away[0] || age > away[1] || !(user.lastUsed[move.name] < began + away[0])) return;
    if (f.dodgedFrom?.owner !== user || f.dodgedFrom.until < b.tick) f.dodgedFrom = { owner: user, until: began + away[1], shown: false };
    return;
  }
  const seat = b.rk && xGa(b, f),
    way = pbWayOf(f, user);
  if (way === 'guard' && uGa(b, f, seat)) {
    pbDone(f);
    pGa(b, f, seat);
    f.action.next(); // (it is up from its first tick on, and this blow is still to be weighed)
    return;
  }
  if ((f.action && (f.actionIsMove || f.rkGuarding)) || f.stagger > 0 || way !== 'leap' || b.tick < (seat.dodgeReady || 0)) return;
  pbDone(f);
  if (f.action) b.abort(f); // (a hop or a dash of its own)
  aIt(b, f, seat);
}

/** A leap aside, the player's too: for so long the attack of the foe it leaps away from misses it. */
function pbDodges(b, f, user = pbAttackOn(b, f)?.user || f.opp) {
  f.dodgedFrom = { owner: user, until: b.tick + PB_WITS.evades, shown: false };
}

const PB_SHRUG = {
  /** What it throws off stays before its body for so many ticks after the last touch of the attack, and is all there after so many. */
  stays: 12,
  grows: 5,
  /** The bow before its body: so far from its middle and so wide to each side, in its own radii; it is at least so wide a body, px. */
  before: 1.15,
  wide: 1.75,
  least: 11,
  /** So many pieces of the attack fly off each tick it is touched, at most every so many ticks. */
  bits: 7,
  each: 3,
};

/**
 * An attack that reaches a Pokémon wading through it breaks on its body: a bow of light in the colour of its own type stands before it, on
 * which the attack splits, and what is left of it flies past on both sides.
 * @returns {boolean} whether it wades (it is hardly thrown back then, and does not flinch)
 */
function pbShrugOff(b, user, f, move) {
  if (!pbWades(f, user)) return false;
  const read = f.ai.pbRead,
    from = () => Math.atan2(user.y - (user.z || 0) - (f.y - (f.z || 0)), user.x - f.x),
    r = Math.max(PB_SHRUG.least, f.radius),
    middle = () => ({ x: f.x, y: f.y - (f.z || 0) - f.bodyH * 0.45 }),
    own = hI1[f.types[0]],
    theirs = hI1[move.type] || own;
  if (b.tick >= (read.threw ?? -PB_SHRUG.each) + PB_SHRUG.each) {
    read.threw = b.tick;
    const ang = from(),
      { x, y } = middle();
    for (let n = 0; n < PB_SHRUG.bits; n++) {
      const chance = pbCellHash(n, b.tick, 1),
        side = n % 2 ? 1 : -1,
        at = ang + side * (0.35 + 0.6 * chance), // (from the bow, along its edge and past the body)
        flies = ang + side * (1.5 + 0.9 * chance),
        fast = 2.4 + 2.6 * pbCellHash(n, b.tick, 2);
      b.fx.add({
        x: x + Math.cos(at) * r * PB_SHRUG.before,
        y: y + Math.sin(at) * r * PB_SHRUG.before,
        vx: Math.cos(flies) * fast,
        vy: Math.sin(flies) * fast,
        drag: 0.04,
        life: Math.round(12 + 10 * chance),
        size: 1.6 + 1.2 * chance,
        stops: [
          [0, [255, 255, 255], 1],
          [0.3, theirs, 1],
          [1, theirs, 0],
        ],
        shape: 'streak',
        stretch: 3.4,
        glow: 1.2,
      });
    }
  }
  const isNew = !(b.tick <= read.touched + PB_SHRUG.stays);
  read.touched = b.tick;
  if (!isNew) return true;
  read.since = b.tick;
  b.visual({
    layer: 'top',
    pbOver: true,
    mv: 'bow', // (the 2.5D view hides what a move it plays itself has drawn)
    life: 600,
    draw(ctx) {
      const left = 1 - (b.tick - read.touched) / PB_SHRUG.stays,
        k = Math.min(1, (b.tick - read.since + 1) / PB_SHRUG.grows) * Math.max(0, Math.min(1, left * 1.6));
      if (left <= 0) this.dead = true;
      if (k > 0 && !f.hidden) pbDrawBow(ctx, middle(), from(), r, own, k, b.tick - read.since);
    },
  });
  return true;
}

/** The bow on which an attack splits: a bright rim round the body toward the attack, its own type's colour behind it, ripples running over it. */
function pbDrawBow(ctx, { x, y }, ang, r, color, k, age) {
  const front = r * PB_SHRUG.before * (1 + 0.04 * Math.sin(age * 0.7)),
    wide = r * PB_SHRUG.wide,
    rgba = (alpha, light = 0) => `rgba(${color.map((c) => Math.round(c + (255 - c) * light)).join(',')},${alpha * k})`,
    // from one end over the front to the other, and back so much nearer to the body
    bow = (out, back) => {
      ctx.beginPath();
      ctx.moveTo(-front * 0.35, -wide);
      ctx.bezierCurveTo(out, -wide * 0.8, out, wide * 0.8, -front * 0.35, wide);
      ctx.bezierCurveTo(back, wide * 0.7, back, -wide * 0.7, -front * 0.35, -wide);
    };
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  // (over the flames, not added to their light: there it would only be white)
  const veil = ctx.createLinearGradient(front * 1.25, 0, -front * 0.2, 0);
  veil.addColorStop(0, rgba(0.95, 0.35));
  veil.addColorStop(0.45, rgba(0.75));
  veil.addColorStop(1, rgba(0));
  bow(front * 1.6, -front * 0.5);
  ctx.fillStyle = veil;
  ctx.fill();
  bow(front * 1.66, front * 1.3);
  ctx.fillStyle = `rgba(255,255,255,${0.95 * k})`;
  ctx.fill();
  ctx.lineWidth = 1;
  for (let n = 0; n < 3; n++) {
    const u = ((age + n * 5) % 15) / 15; // ripples, from where the attack strikes out to the ends
    ctx.strokeStyle = rgba(0.9 * (1 - u), 0.75);
    ctx.beginPath();
    ctx.ellipse(front * (1.1 - 0.5 * u * u), 0, r * (0.05 + 0.18 * u), wide * (0.1 + 0.8 * u), 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'lighter';
  B(ctx, front * 1.2, 0, r * 0.7, color, 0.5 * k);
  ctx.restore();
}
