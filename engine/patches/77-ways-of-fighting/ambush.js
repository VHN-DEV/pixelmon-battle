// Engine patch 77-ways-of-fighting: one that dives comes at its foe from below, on a battle field with a lake.
//
// When its turn is near it goes under, swims round its foe in the deep water (the way: field-ambush.js, by field.js), lies there below until
// its turn has come, the water boils over it, and it bursts out beside or behind that one with its move. Its foe has lost sight of it: it
// looks about where that one went down, unless it has made out the shape under the water and follows it. One that looks the other way as the
// attack begins is taken by surprise: it rarely answers it, does not leap aside by the engine's lot, and its guard does not go up by itself.
// The attack itself is no stronger. Nobody tries it on a foe with a move that finds divers. As in Crasher Wake's battle, where his Quagsire
// aims at Turtwig from under the water. Lugia lives down there (field-fit.js, huntsFromBelow): it goes back under after nearly every attack.

const PB_AMBUSH = {
  /** How often one that could does so, by the level of its seat (1 to 6), and one that fights for the player; and when it thinks of it
   *  again, ticks. */
  tries: [0, 0.2, 0.35, 0.55, 0.65, 0.75, 0.85],
  triesForPlayer: 0.6,
  again: 60,
  /** Its way takes at most so many ticks, and leads at least so far round from where its foe looked as it went down, radians. It finds its way
   *  anew every so many ticks as that one moves. */
  swims: 120,
  round: 1.2,
  looks: 24,
  /** There it waits up to so many ticks for its foe to look so far away from it, radians: that one does not see it come. */
  waits: 45,
  unseen: 1.4,
  /** The water boils over it for so long before it comes up, ticks, and it leaps out so fast, battle units a tick. */
  boils: 14,
  leaps: 3,
  /** Its turn may be over for so long before it gives up and comes up where it is, ticks. */
  late: 90,
  /** One that hunts from below thinks of it so many times as often, and gives up so much later. */
  hunter: { tries: 3, again: 12, late: 160 },
};
const PB_LOST = {
  /** How often the foe of one that dives makes out its shape and follows that, by the level of its seat, and one that fights for the player. */
  follows: [0, 0.05, 0.1, 0.2, 0.3, 0.4, 0.5],
  followsForPlayer: 0.25,
  /** One that has not looks so far to each side of where it went down, radians, one look to and fro in so many ticks, turning so fast. */
  wide: 0.95,
  every: 90,
  turns: 0.07,
  /** As that one comes up again it turns round to it so fast, radians a tick. */
  startles: 0.45,
  /** One of the computer's that was taken by surprise begins no attack of its own for so long, ticks. */
  freezes: 24,
};

const pbSeatChance = (b, f, chances, forPlayer) => {
  const seat = xGa(b, f);
  return !seat || seat.bot ? chances[seat?.level ?? 3] : forPlayer;
};
/** Whether it waits for the player's word, or carries it out. */
const pbIsTold = (b, f) => {
  const seat = xGa(b, f);
  return !!seat && !seat.bot && !!(seat.wantMove || seat.manual || seat.holdFire);
};
const pbHasFinder = (b, f, diver) => f.moves.some((move) => mu0(f, move) && b.pbFindsDivers(move, diver));

/** The move it would come up with, or null: an attack it is about to use and can. */
function pbAmbushMove(b, f, foe) {
  const { plan } = f.ai;
  return plan?.power > 0 && !plan.finisher && mu0(f, plan) && pbEnergyFor(b, f, plan) >= 1 && !TI1(plan, foe, f) ? plan : null;
}

/** Whether it begins one now: { move, way }, or null. */
function pbPlansAmbush(b, f, foe) {
  const { ai } = f,
    { swims, tries, triesForPlayer, hunter } = PB_AMBUSH,
    isDown = b.pbIsDiving(f),
    isHunter = b.pbHuntsBelow(f);
  if (b.tick < (ai.pbAmbushAt || 0) || ai.nextAttack - b.tick > swims || ai.mode !== 'normal') return null;
  if (f.z > 2 && !(f.flying && (isHunter || b.pbLakeAt(f.x, f.y)))) return null; // (from the air it plunges into the water below it)
  if (!isDown && !b.pbDives(f)) return null;
  if (foe.underground || pbIsTold(b, f) || pbHasFinder(b, foe, f)) return null;
  const move = pbAmbushMove(b, f, foe);
  if (!move) return null;
  ai.pbAmbushAt = b.tick + (isHunter ? hunter : PB_AMBUSH).again;
  const chance = 1 - (1 - pbSeatChance(b, f, tries, triesForPlayer)) ** (isHunter ? hunter.tries : 1),
    way = b.rng.chance(chance) && pbWayRoundTo(b, f, { foe, move, line: foe.ang });
  return way ? { foe, move, way, looked: b.tick, line: foe.ang } : null;
}

const pbWayRoundTo = (b, f, { foe, move, line }) =>
  b.pbWayRound(f, { x: foe.x, y: foe.y, radius: foe.radius, ang: line }, move, {
    round: PB_AMBUSH.round,
    ticks: PB_AMBUSH.swims,
    walks: pbWalks(f),
  });

/** Whether a Pokémon looks away from one that is about to come up. */
const pbLooksAway = (foe, f) => Math.cos(Math.atan2(f.y - foe.y, f.x - foe.x) - foe.ang) < Math.cos(PB_AMBUSH.unseen);

/**
 * One on its way round its foe under the water, or about to go (the engine's jue asks it before anything else).
 * @returns {{ move?: object } | null} the move it bursts out with, nothing yet, or null: no ambush now
 */
function pbAmbush(b, f, foe) {
  if (!b.rk || !b.pbWayRound) return null;
  const { ai } = f;
  let plan = ai.pbLurks;
  f.pbSneaks = false; // (pool-swim.js: such a one does not circle its foe)
  if (plan) {
    const isOff =
      plan.foe !== foe ||
      foe.hidden ||
      foe.fainted ||
      foe.underground ||
      b.tick > plan.until ||
      (plan.isDown && !b.pbIsDiving(f)) ||
      pbIsTold(b, f) ||
      (foe.action && foe.actionIsMove && b.pbFindsDivers(foe.lastMove, f));
    if (isOff) plan = ai.pbLurks = null;
  } else if ((plan = ai.pbLurks = pbPlansAmbush(b, f, foe)))
    plan.until = Math.max(ai.nextAttack, b.tick) + (b.pbHuntsBelow(f) ? PB_AMBUSH.hunter : PB_AMBUSH).late;
  if (!plan) return null;
  f.pbSneaks = f.pbHides = true; // (field.js: it dives as soon as the water is deep enough)
  if (!plan.isDown && b.pbIsDiving(f)) {
    plan.isDown = true;
    b.pbStaysUnder(f, plan.until - b.tick);
  }
  if (plan.rises) return pbRises(b, f, foe, plan);
  if (b.tick - plan.looked >= PB_AMBUSH.looks) {
    plan.looked = b.tick;
    if (foe.ai?.pbLost?.foe === f) plan.line = foe.ai.pbLost.line;
    plan.way = pbWayRoundTo(b, f, plan);
    if (!plan.way) return (ai.pbLurks = null);
  }
  const isThere = pbSwimsOn(f, plan.way);
  if (isThere && plan.isDown && b.tick >= ai.nextAttack - PB_AMBUSH.boils) {
    plan.waits ??= b.tick + PB_AMBUSH.waits;
    if (pbLooksAway(foe, f) || b.tick >= Math.min(plan.waits, plan.until - PB_AMBUSH.boils - 1)) plan.rises = b.tick + PB_AMBUSH.boils;
  }
  return {};
}

/** A step along its way under the water. Whether it has come to the end of it. */
function pbSwimsOn(f, { spots, pace, times, brakes, near }) {
  const [spot] = spots,
    far = Math.hypot(spot.x - f.x, spot.y - f.y),
    isLast = spots.length === 1,
    walks = Math.min(pbWalks(f) * pace, isLast ? far / (times * brakes) : Infinity),
    ang = Math.atan2(spot.y - f.y, spot.x - f.x),
    isThere = far <= near;
  if (isThere && !isLast) spots.shift();
  const lies = isThere && isLast;
  f.mvx = lies ? 0 : Math.cos(ang) * walks;
  f.mvy = lies ? 0 : Math.sin(ang) * walks;
  f.x += f.mvx;
  f.y += f.mvy;
  if (!lies) f.face(m0(f.ang, ang, 0.3));
  f.moveAnim(!lies, 1.6);
  return lies;
}

/** The water boils over it, and it bursts out with its move. */
function pbRises(b, f, foe, plan) {
  const { ai } = f,
    line = Math.atan2(foe.y - f.y, foe.x - f.x),
    gap = pbGap(f, foe),
    [least, most] = plan.move.range;
  f.mvx = f.mvy = 0;
  f.face(m0(f.ang, line, 0.3));
  b.pbBoils(f);
  if (b.tick < plan.rises) return {};
  ai.pbLurks = null;
  f.pbHides = f.pbSneaks = false;
  if (gap < least || gap > pbFarOn(plan.move, foe) || !mu0(f, plan.move)) return null; // (its foe has gone out of reach meanwhile)
  b.pbBurstsOut(f);
  if (!f.flying) f.vz = PB_AMBUSH.leaps;
  f.face(line);
  const isUnseen = pbLooksAway(foe, f);
  f.pbUnseen = isUnseen ? { by: foe, since: b.tick } : null;
  if (isUnseen) {
    if (foe.ai && !pbIsTold(b, foe)) foe.ai.nextAttack = Math.max(foe.ai.nextAttack, b.tick + PB_LOST.freezes);
    b.text(f.x, f.y - f.bodyH - 26, 'AMBUSH!', { kind: 'status', color: '#8fd0ff', life: 50 });
    b.text(foe.x, foe.y - (foe.z || 0) - foe.bodyH - 14, '!', { kind: 'dmg', big: true, color: '#ffe63c', life: 34 });
  }
  return { move: plan.move };
}

/** Where it looks: at its foe; where the player steers it, or it runs, as it runs away (80-lively-pace); or about where that one went down,
 *  while it has lost sight of it; as it comes up it turns round to it. */
function pbWatches(b, f, foe, line) {
  const { ai } = f,
    { follows, followsForPlayer, wide, every, turns, startles } = PB_LOST;
  if (!b.pbIsDiving?.(foe)) {
    f.face(m0(f.ang, pbSteersTo(b, f) ?? pbRunsTo(b, f) ?? pbFliesTo(f) ?? line, ai.pbLost ? startles : 0.22));
    if (ai.pbLost) ai.pbLost = Math.cos(f.ang - line) > 0.95 ? null : { ...ai.pbLost, foe: null };
    return;
  }
  if (ai.pbLost?.foe !== foe)
    ai.pbLost = { foe, line, since: b.tick, follows: b.rng.chance(pbSeatChance(b, f, follows, followsForPlayer)) };
  const { line: was, since } = ai.pbLost;
  if (ai.pbLost.follows || pbHasFinder(b, f, foe)) return f.face(m0(f.ang, line, 0.22));
  f.face(m0(f.ang, was + Math.sin(((b.tick - since) / every) * 2 * Math.PI) * wide, turns));
}

/** Whether its foe is somewhere under the water and it has neither made out its shape nor a move that finds it there. */
const pbIsLost = (b, f, foe) => f.ai.pbLost?.foe === foe && !f.ai.pbLost.follows && !pbHasFinder(b, f, foe);

/** One that has lost its foe stands and looks about for it, unless it uses the time for a move that is no attack, or the player has given
 *  it an order (the engine's jue). */
function pbLooksAbout(b, f, foe) {
  const { ai } = f,
    { plan, nextAttack } = ai,
    seat = xGa(b, f);
  if (!pbIsLost(b, f, foe) || (seat && !seat.bot && (seat.wantMove || seat.manual)) || (plan && !(plan.power > 0) && b.tick >= nextAttack))
    return false;
  f.mvx = f.mvy = 0;
  f.moveAnim(false, 1);
  return true;
}

/** A move begins: whoever still looks elsewhere turns to its foe first, if it can see that one. */
function pbTurnsTo(f, move) {
  const { b, ai, opp } = f,
    looksElsewhere = ai?.pbLost || f.pbAir || (pbSteersTo(b, f) ?? pbRunsTo(b, f)) !== null;
  if (!looksElsewhere || !opp || (b.pbIsDiving?.(opp) && !b.pbFindsDivers(move, opp))) return;
  f.face(Math.atan2(opp.y - f.y, opp.x - f.x));
}
