// Engine patch 77-ways-of-fighting: the computer's Pokémon fight each in its own way, and differently as the battle turns.
//
// The engine draws the steps between two attacks by lot: circle, approach, retreat, hold. Here a Pokémon sizes the duel up every second or
// so (pbSizesUp): how far its ready moves reach and how far those of its foe, how fast each is, and who would fell whom first with what is
// left of their HP, in which their power and their defence count. From that it takes a way (pbWayToFight):
// - kite: it reaches further, so it stays where only it can strike, and backs off as the foe comes;
// - close: the foe reaches further, so it runs in, zigzag under fire, to where that one cannot strike well;
// - dart: it is fast and would not win blow for blow, so it rushes in to strike and is out of reach again;
// - press: it is winning, by its power or its thick skin, so it walks the foe down and gives no ground;
// - duel: an even match, circling at its best distance;
// - away: its strong moves are on their wait, so it runs and keeps out of reach until one is back.
// One about to shoot (pbIsShot, 38-size-logic) with its foe close by gets some room first, by its steps or a dash (pbGainsRoom): so those who
// fight from afar are seen to.
// One whose turn has come while its foe is about to strike too often lets that one begin (pbLetsFoeBegin): while it is busy with a move of its
// own it can neither leap aside, nor guard, nor meet a beam with a beam. It answers what comes (patch 69-battle-wits) and strikes back then.
// Those that keep away or are in danger hide where they can: under deep water between two attacks, in the air as long as they fly, and with
// the moves that take them into the ground, the air or the shadows. What comes at one meanwhile it answers as before (patch
// 69-battle-wits), and walls draw it (patch 57-elements, cover.js).

const PB_WAYS = {
  /** How often it lets its foe begin, by the level of its seat (1 to 6), and one that fights for the player; for how long at most, ticks; and
   *  how much nearer that one may still come to strike, battle units. */
  lets: { chance: [0, 0.1, 0.2, 0.4, 0.55, 0.75, 0.85], forPlayer: 0.65, lasts: [40, 80], nears: 25 },
  /** Two further apart than this do not fight yet (the big island), battle units. */
  fights: 600,
  /** It sizes the duel up again after so many ticks, at least and at most. */
  thinks: [45, 85],
  /** How often it does so rather than step by the engine's lot, by the level of its seat (1 to 6), and one that fights for the player. */
  sees: [0, 0.3, 0.5, 0.75, 0.85, 0.95, 1],
  seesForPlayer: 0.8,
  /** One reaches further than the other from this difference on, battle units. */
  outreaches: 22,
  /** It keeps away from a foe that is at most so many times as fast; it darts if it is itself this much faster: when it would lose blow for
   *  blow, and in an even match. */
  escapes: 1.3,
  darts: { losing: 1.1, even: 1.35 },
  /** It presses if the foe falls so much sooner than itself, and is careful if it would itself. */
  wins: 1.35,
  loses: 0.75,
  /** Its strong moves are out when what is ready is so much weaker. If one is back within `saves` ticks (but not at once: `waits`), it goes
   *  away and saves its turn for that; it also goes away as long as no attack at all is ready. */
  weak: 0.45,
  waits: 25,
  saves: 90,
  /** So far beyond the foe's reach it is safe, battle units. */
  margin: 18,
  /** How many times as fast as it walks: on its way in, back out of reach, and else. */
  runs: { in: 1.3, out: 1.2, walks: 1 },
  /** It breaks away with a dash from a foe nearer than this part of that one's reach, with this chance a tick. */
  breaks: { near: 0.6, chance: 0.12 },
  /** One about to shoot gets away first from a foe nearer than this part of its range, for so many ticks at most. */
  room: { near: 0.7, lasts: 55 },
  /** How far ahead it looks for room when it chooses to which side to go, battle units, how much better the other side has to be, and how
   *  near an edge it goes. */
  looks: 70,
  turns: 14,
  edge: 22,
  /** One that dives hides where the water is this deep all round, battle units, and looks for that so far away: when it goes away, else. It
   *  does so if its turn to strike is still so many ticks away. */
  dives: { depth: 20, away: 160, near: 70, lasts: 40 },
  /** How many times as much one in danger likes a move of PB_HIDES. */
  hides: 1.7,
};
/** The ways of those that keep their distance. */
const PB_KEEPS_AWAY = new Set(['kite', 'dart', 'away']);
/** The moves that take their user out of sight for a while. */
const PB_HIDES = new Set(['Bounce', 'Dig', 'Dive', 'Fly', 'Phantom Force', 'Shadow Force']);

/** How many times as much a move does on the battle field they are on: Fire in its water, Grass on its grass... (field.js). */
const pbFieldTimes = (f, foe, move) => f.b.pbFieldTimes?.(f, foe, move) ?? 1;

/** How much a move of one takes of the other's HP left, roughly (a move of 90 of an even foe: 0.1 of its full HP). */
function pbTakes(f, foe, move) {
  const { cat, type } = move,
    { st } = foe,
    power = move.powerFor ? move.powerFor(f) : move.power, // (Water Spout: by the HP it has left)
    own = f.types.includes(type) ? 1.5 : 1;
  return (
    ((power / 900) * own * Io(type, foe.types) * t1s(f, cat) * pbFieldTimes(f, foe, move)) /
    (cat === 'phys' ? st.def : st.spd) /
    (foe.hp / foe.maxHp)
  );
}

/** Ticks until a move of one that is on its wait can be used again: its cooldown, and its energy where battles have that (74-energy). */
function pbReadyIn(f, move) {
  const { b } = f,
    rested = (f.lastUsed[move.name] ?? -1e9) + (move.cooldown || 0) - b.tick;
  return b.pbUsesEnergy ? Math.max(rested, (pbEnergyCost(move) - pbEnergyOf(b, f)) / PB_ENERGY.perTick) : rested;
}

/** What the attacks of one do to the other: { reach: how far the ready ones go, the strong ones counting more; best: of its HP left, 0 when none
 *  is ready; isSpent: its strong ones are on their wait; waits: ticks until the strongest of those is back }. */
function pbMightOf(f, foe) {
  let [sum, reach, best, spent, waits] = [0, 0, 0, 0, 0];
  for (const move of f.pbMoves || f.moves) {
    if (!(move.power > 0) || TI1(move, foe, f)) continue;
    const takes = pbTakes(f, foe, move);
    if (mu0(f, move)) {
      sum += takes;
      reach += takes * move.range[1];
      best = Math.max(best, takes);
    } else if (takes > spent) {
      spent = takes;
      waits = pbReadyIn(f, move);
    }
  }
  return { reach: sum ? reach / sum : 60, best, isSpent: best < spent * PB_WAYS.weak, waits }; // (with nothing ready only its body is in the way)
}

const pbWalks = (f) =>
  (f.airborne ? f.style.airSpeed : f.style.speed) * globalThis.rkWalkK(f, f.airborne ? f.style.airSpeed : f.style.speed);

/** The way that fits a Pokémon against this foe now: { name, reach: the foe's, own: its own, isInDanger: it would fall first }. */
function pbWayToFight(b, f, foe) {
  const { outreaches, escapes, darts, wins, loses, waits, saves } = PB_WAYS,
    mine = pbMightOf(f, foe),
    its = pbMightOf(foe, f),
    pace = pbWalks(f) / (pbWalks(foe) || 1),
    race = mine.best / (its.best || 0.001), // (above 1 the foe falls first)
    way = (name) => ({ name, reach: its.reach, own: mine.best ? mine.reach : 90, isInDanger: race < loses });
  if (!mine.best || (mine.isSpent && race < wins && mine.waits <= saves)) return way(mine.waits > waits ? 'away' : 'duel');
  if (pbRunsToGather(b, foe)) return way('press'); // (83-gather-power: it is not to have the time for it)
  if (mine.reach > its.reach + outreaches && pace * escapes > 1 && race < 3) return way('kite');
  if (pace > (race < loses ? darts.losing : darts.even) && race < wins) return way('dart');
  if (mine.reach < its.reach - outreaches) return way('close');
  return way(race > wins ? 'press' : 'duel');
}

/** The way it goes now: it sizes the duel up again after a while, or as soon as its strong moves run out or come back. Null: the engine's
 *  steps. One that goes away saves its turn for the strong move that is soon back. */
function pbSizesUp(b, f, foe) {
  if (pbRunsToGather(b, f)) return pbGathersAway(b, f, foe); // (83-gather-power)
  const { ai } = f,
    seat = xGa(b, f),
    { isSpent, waits } = pbMightOf(f, foe);
  if (ai.pbWay?.foe === foe && b.tick < ai.pbWay.until && ai.pbWay.isSpent === isSpent) return ai.pbWay.way;
  const { turn, saved } = ai.pbWay || {};
  if (saved && ai.nextAttack === saved) {
    ai.nextAttack = turn; // (its turn as it was before it saved it)
    if (!isSpent) ai.plan = null; // (the strong move is back: chosen again)
  }
  const sees = b.rng.chance(!seat || seat.bot ? PB_WAYS.sees[seat?.level ?? 3] : PB_WAYS.seesForPlayer),
    way = sees ? pbWayToFight(b, f, foe) : null;
  ai.pbWay = { foe, isSpent, until: b.tick + b.rng.int(...PB_WAYS.thinks), way };
  if (way?.name === 'away' && !seat?.wantMove) {
    ai.pbWay.turn = ai.nextAttack;
    ai.pbWay.saved = ai.nextAttack = Math.max(ai.nextAttack, b.tick + Math.min(waits, PB_WAYS.saves) + 1);
  }
  return way;
}

/** To which side of its foe it goes on, 1 or -1: where there is more room, without turning back and forth. */
function pbRoomierSide(b, f, foe) {
  const { looks, turns } = PB_WAYS,
    { ai } = f,
    line = Math.atan2(f.y - foe.y, f.x - foe.x),
    room = (side) => {
      const ang = line + (side * Math.PI) / 3,
        [x, y] = [f.x + Math.cos(ang) * looks, f.y + Math.sin(ang) * looks];
      return Math.min(x, b.W - x, y, b.H - y, looks);
    };
  ai.pbSide ||= room(1) >= room(-1) ? 1 : -1;
  if (room(-ai.pbSide) > room(ai.pbSide) + turns) ai.pbSide = -ai.pbSide;
  return ai.pbSide;
}

/** How far a spot is inside the closing ring of a Battle Royale, below 0 outside it. */
const pbInRing = (b, x, y) => (b.royale?.ring ? b.royale.ring.r - Math.hypot(x - b.royale.ring.x, y - b.royale.ring.y) : Infinity);

/** The direction nearest to one that does not lead out of the arena, or of a Battle Royale's ring: along its edge, first to the side it goes on. */
function pbOpenWay(b, f, ang, side) {
  const { looks, edge } = PB_WAYS;
  for (let turn = 0; turn < Math.PI; turn += Math.PI / 12)
    for (const way of [ang + side * turn, ang - side * turn]) {
      const [x, y] = [f.x + Math.cos(way) * looks, f.y + Math.sin(way) * looks];
      if (Math.min(x, b.W - x, y, b.H - y, pbInRing(b, x, y)) > edge) return way;
    }
  return ang;
}

/** Where one that dives hides from its foe: deep water at most so far away, the further from that one the better. Null where there is none. */
function pbDeepSpot(b, f, foe, seeks) {
  if (!b.pbLakeAt || !b.pbDives(f)) return null; // (field.js: it can dive now)
  const { depth } = PB_WAYS.dives,
    isDeep = (x, y) =>
      [
        [0, 0],
        [depth, 0],
        [-depth, 0],
        [0, depth],
        [0, -depth],
      ].every(([dx, dy]) => b.pbLakeAt(x + dx, y + dy));
  let best = null;
  for (let far = 0; far <= seeks; far += 20)
    for (let n = 0; n < (far ? 12 : 1); n++) {
      const [x, y] = [f.x + Math.cos((n * Math.PI) / 6) * far, f.y + Math.sin((n * Math.PI) / 6) * far],
        worth = Math.hypot(x - foe.x, y - foe.y) - far / 2;
      if ((!best || worth > best.worth) && isDeep(x, y)) best = { x, y, far, worth };
    }
  return best;
}

/**
 * Its steps between two attacks (the engine's jue), or null for the engine's own.
 * @param {object} b the engine's battle
 * @param {object} f
 * @param {object} foe
 * @param {object | null} plan the move it is about to use
 * @param {number} gap between the two
 * @returns {{ x: number, y: number, k: number } | null} the direction, and how many times as fast as it walks
 */
function pbStepsOf(b, f, foe, plan, gap) {
  const { ai } = f;
  f.pbHides = false;
  if (!b.rk || f.spec.soar || foe.hidden || foe.fainted || gap > PB_WAYS.fights) return null;
  const { margin, runs } = PB_WAYS;
  if (pbInRing(b, f.x, f.y) < 0) {
    const back = Math.atan2(b.royale.ring.y - f.y, b.royale.ring.x - f.x);
    return { x: Math.cos(back), y: Math.sin(back), k: runs.out }; // (first of all out of what burns it)
  }
  if (ai.pbLost?.foe === foe && ai.pbLost.follows && !pbHasFinder(b, f, foe)) {
    const from = Math.atan2(f.y - foe.y, f.x - foe.x); // (it sees the shape under the water, and keeps away from it)
    return { x: Math.cos(from), y: Math.sin(from), k: runs.walks };
  }
  const way = pbSizesUp(b, f, foe),
    sprint = pbSprint(b, f, foe, gap, PB_KEEPS_AWAY.has(way?.name)); // (80-lively-pace)
  if (sprint) return sprint;
  if (!way) return null;
  const { dives } = PB_WAYS,
    { name, reach, own } = way,
    [least, most] = plan?.range || [30, own],
    isDue = plan && b.tick >= f.ai.nextAttack - 12,
    safe = reach + margin,
    // how near it wants to be, and how much it circles there
    [wants, circles] = {
      kite: [isDue ? most * 0.9 : Math.max(Math.min(safe, own * 0.95), own * 0.8), 0.7],
      close: [Math.max(least + 6, Math.min(most * 0.6, reach * 0.4)), 0.35],
      dart: [isDue ? most * 0.8 : safe, 0.6],
      press: [Math.max(least + 6, most * 0.65), 0.3],
      duel: [isDue ? most * 0.85 : Math.max(most * 0.8, least + 10), 0.9],
      away: [safe + 30, 0.8],
    }[name],
    hides = b.tick < f.ai.nextAttack - dives.lasts && (PB_KEEPS_AWAY.has(name) || way.isInDanger),
    isFound = foe.moves.some((move) => mu0(foe, move) && b.pbFindsDivers?.(move, f)), // (no hiding from that under the water)
    deep = hides && !isFound && pbDeepSpot(b, f, foe, name === 'away' ? dives.away : dives.near);
  f.pbHides = !!deep; // (field.js: it dives there)
  if (hides && f.flying) f.flyT = Math.max(f.flyT, 30); // (else it comes down to rest its wings now and then: 31-flight)
  if (deep) return { x: (deep.x - f.x) / (deep.far || 1), y: (deep.y - f.y) / (deep.far || 1), k: runs.out };
  const line = Math.atan2(foe.y - f.y, foe.x - f.x),
    off = (gap - wants) / 25,
    isIn = off > 0,
    radial = Math.max(-1, Math.min(1, off)),
    isUnderFire = foe.action && foe.actionIsMove && pbTargetOf(foe) === f && !foe.melee,
    // on its way in under fire it runs zigzag, else it circles to the side with more room
    side = isIn && isUnderFire ? Math.sign(Math.sin(b.tick * 0.16)) || 1 : -pbRoomierSide(b, f, foe),
    across = isIn && isUnderFire ? 0.8 : circles * (1 - 0.6 * Math.abs(radial)),
    k =
      Math.abs(off) < 0.6
        ? runs.walks
        : isIn
          ? isDue || name === 'close' || name === 'press'
            ? runs.in
            : runs.walks
          : name === 'press'
            ? runs.walks * 0.7
            : runs.out;
  const x = Math.cos(line) * radial + Math.cos(line + Math.PI / 2) * side * across,
    y = Math.sin(line) * radial + Math.sin(line + Math.PI / 2) * side * across,
    ang = pbOpenWay(b, f, Math.atan2(y, x), -side),
    size = Math.hypot(x, y);
  return { x: Math.cos(ang) * size, y: Math.sin(ang) * size, k };
}

/** Whether it is under the water, out of reach of what its foe does: a quake or electricity finds it there (field.js, findsDivers). */
const pbLiesLow = (f, foe) => !!f.underground && !(foe?.action && foe.actionIsMove && f.b.pbFindsDivers?.(foe.lastMove, f));

/**
 * Its foe is under the water, where the move it is about to use would go over it: it takes one that finds it there, the strongest it has
 * ready, or else waits until that one comes up.
 */
function pbWaitsForDiver(b, f, foe) {
  const { ai } = f;
  if (!b.pbIsDiving?.(foe) || !(ai.plan.power > 0) || pbIsTold(b, f) || b.pbFindsDivers(ai.plan, foe)) return false;
  const [finds] = f.moves
    .filter((move) => b.pbFindsDivers(move, foe) && mu0(f, move) && !TI1(move, foe, f))
    .sort((one, other) => other.power - one.power);
  if (finds) ai.plan = finds;
  return true;
}

/** Its steps under the water of a field while its foe strikes: on to where that is deep, away from it. */
function pbSwimsUnder(b, f, foe) {
  const deep = pbDeepSpot(b, f, foe, PB_WAYS.dives.near),
    speed = deep?.far ? pbWalks(f) / deep.far : 0;
  f.mvx = speed && (deep.x - f.x) * speed;
  f.mvy = speed && (deep.y - f.y) * speed;
  f.x += f.mvx;
  f.y += f.mvy;
  f.moveAnim(speed > 0, 1);
}

/**
 * Whether one whose turn has come to shoot gets some room before it does, its foe being close: once for each attack, and not when that one
 * cannot strike back, when it wants to be close itself, or when the player has given it an order.
 */
function pbGainsRoom(b, f, foe) {
  const { ai } = f,
    { near, lasts } = PB_WAYS.room,
    way = b.rk && ai.pbWay?.foe === foe ? ai.pbWay.way : null;
  if (!way || way.name === 'close' || way.name === 'press' || ai.mode !== 'normal' || !pbIsShot(ai.plan) || pbIsTold(b, f)) return false;
  if (pbGap(f, foe) >= ai.plan.range[1] * near && !pbIsInLava(f)) return false; // (Groudon's lava, 92-legends-aura: out of it first)
  if (ai.pbRoom?.turn !== ai.nextAttack) ai.pbRoom = { turn: ai.nextAttack, until: b.tick + lasts };
  return b.tick < ai.pbRoom.until;
}

/**
 * Whether one whose turn has come holds its attack back for its foe to strike first: once for each attack of its own, as long as that one is
 * about to strike at it and it has an answer ready. Of two that would both wait the second one strikes.
 */
function pbLetsFoeBegin(b, f, foe) {
  const { ai } = f,
    { chance, forPlayer, lasts, nears } = PB_WAYS.lets,
    seat = b.rk && xGa(b, f);
  if (!seat || ai.mode !== 'normal' || b.tick < ai.nextAttack || pbIsTold(b, f)) return false;
  const turn = f.lastUsed[f.lastMove?.name];
  if (!ai.pbLets || ai.pbLets.turn !== turn)
    ai.pbLets = { turn, until: b.rng.chance(pbSeatChance(b, f, chance, forPlayer)) ? b.tick + b.rng.int(...lasts) : 0 };
  const lets = ai.pbLets,
    gap = pbGap(f, foe);
  if (b.tick >= lets.until || (foe.action && foe.actionIsMove) || foe.ai.pbLets?.at >= b.tick - 1 || pbTargetOf(foe) !== f) return false;
  const isDue = foe.ai.nextAttack <= lets.until || pbIsTold(b, foe), // (when the player will strike nobody knows)
    strikes = isDue ? foe.moves.filter((move) => move.power > 0 && mu0(foe, move) && gap <= move.range[1] + nears) : [],
    meets = () => f.moves.some((move) => mu0(f, move) && strikes.some((theirs) => pbWouldStruggle(move, theirs)));
  if (!strikes.length || (b.tick < Math.min(seat.dodgeReady || 0, seat.guardReady || 0) && !meets())) return false;
  lets.at = b.tick;
  return true;
}

/** One that keeps away, or gets room for its shot, dashes off when its foe has come too near: { name, ang, len }, or null. */
function pbBreaksAway(b, f, foe) {
  const { ai } = f,
    way = b.rk && ai.pbWay?.foe === foe ? ai.pbWay.way : null,
    seat = way && xGa(b, f),
    gainsRoom = way && ai.pbRoom?.turn === ai.nextAttack && b.tick < ai.pbRoom.until;
  if (!(PB_KEEPS_AWAY.has(way?.name) || gainsRoom) || (seat?.wantMove && !seat.bot) || b.tick < ai.dashReady || pbIsLost(b, f, foe))
    return null;
  const { near, chance } = PB_WAYS.breaks,
    isDue = ai.plan && b.tick >= ai.nextAttack && !gainsRoom;
  if (isDue || pbGap(f, foe) > way.reach * near || !b.rng.chance(chance)) return null;
  ai.dashReady = b.tick + b.rng.int(70, 140); // (the engine's wait for its dashes in and out)
  const side = pbRoomierSide(b, f, foe);
  return { name: 'dash-out', ang: pbOpenWay(b, f, Math.atan2(f.y - foe.y, f.x - foe.x) + (side * Math.PI) / 5, side), len: 11 };
}

/** How many times as much it likes a move for its way of fighting and for the battle field (the engine's zI1). */
function pbWayTempts(user, target, move) {
  const { name, cat, range, windup } = move,
    way = user.ai.pbWay?.foe === target && user.ai.pbWay.way;
  if (cat === 'status' || cat === 'stat') return 1;
  const times = pbIsElectric(move) ? 1 : pbFieldTimes(user, target, move); // (electricity in water: pbWetTempts)
  if (!way) return times;
  if (way.isInDanger && PB_HIDES.has(name)) return PB_WAYS.hides * times;
  if (way.name === 'kite') return (range[1] >= way.reach ? 1.25 : 0.7) * times;
  if (way.name === 'dart') return ((windup ?? 40) <= 30 ? 1.2 : 1) * times;
  return times;
}
