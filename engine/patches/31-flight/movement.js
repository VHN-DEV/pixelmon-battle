// Engine patch 31-flight: how a Pokémon moves through the air, each in the way of its kind (styles.js).
//
// The engine steps one in the air as it does one on foot: it stands still, slides sideways and backs off with its face to its foe, all at
// one height and bolt upright, and stops dead for every move. Here, by its way of flying (PB_FLYING):
//   path     where the steps the engine wants lead it: in curves, now to one side, now to the other, along straight lines, on the wind, or
//            as a heavy weight. One the player steers goes where the player says, at once;
//   height   how high it is, and how it gets there: it climbs and swoops, flutters, rides up and down like a lift, bobs like a balloon;
//   body     whether it looks where it flies or at its foe, and how it leans;
//   moves    as it begins a shot it flies on a little, and drifts as it shoots where the engine lets fliers do so (castDrift).
// None of it makes a flier stronger: it is no faster than it was, comes down to the height the moves are drawn for to strike and to be
// struck by hand, and hardly climbs or sinks while a shot is on its way to it, or it would shake them all off.
// The ways, and what they rest on: docs/battle/ke-hoach-bay.md. A style of styles.js that has no row here yet flies as the engine has it.

/**
 * path: the function that leads it. facesAhead: it looks where it flies, not at its foe.
 * height: what it makes for, px over its cruise height (a function); pull, keeps: how hard it is drawn there, and what is left of its
 * speed up or down each tick; or steady: px a tick, always the same.
 * leans: radians at most as it climbs or dives (pitch), turns (bank), at full speed (ahead); soon: how soon, 0 to 1 a tick.
 * swerves: how far aside of where it wants to go it flies, radians at most, and weave: which way now, -1 to 1 (a function).
 * rests: for how many ticks of how many it stays where it is when nothing takes it anywhere, instead of going round its foe.
 * eases: how soon it gets up to speed, 0 to 1 a tick (at once); pace: how many times the least speed of the others is its own.
 * flaps: how fast its sheet runs as it rises and as it falls, for small birds, which beat their wings by fits and starts.
 * streams: whether wind streams off it whenever it is fast, not only in a dive.
 * coasts: what is left of its speed each tick as it begins a shot; drifts: how fast it drifts in one, next to the engine's fliers.
 * only: the ones that have it so far, by number, while the rest of its kind waits for its turn in the plan.
 */
var PB_FLYING = {
  hunter: {
    path: pbPathInCurves,
    turns: 0.16,
    circles: 0.5,
    eases: 0.25,
    facesAhead: true,
    height: pbHeightOfHunter,
    pull: 0.012,
    keeps: 0.8,
    leans: { pitch: 0.45, bank: 0.5, ahead: 0.1, soon: 0.14 },
    coasts: 0.88,
    drifts: 1.3,
  },
  glider: {
    path: pbPathInCurves,
    turns: 0.1,
    circles: 0.7,
    eases: 0.12,
    facesAhead: true,
    height: pbHeightOfGlider,
    pull: 0.004,
    keeps: 0.86,
    leans: { pitch: 0.24, bank: 0.38, ahead: 0.06, soon: 0.07 },
    coasts: 0.92,
    drifts: 1.3,
  },
  smallBird: {
    path: pbPathInCurves,
    turns: 0.3,
    circles: 0.4,
    eases: 0.4,
    facesAhead: true,
    height: pbHeightOfSmallBird,
    pull: 0.03,
    keeps: 0.8,
    leans: { pitch: 0.36, bank: 0.28, ahead: 0.05, soon: 0.22 },
    flaps: { up: 1.8, down: 0.4 },
    coasts: 0.86,
    drifts: 1.3,
  },
  greatBird: {
    path: pbPathInSweeps,
    turns: 0.1,
    circles: 0.8,
    eases: 0.05,
    facesAhead: true,
    height: pbHeightOfGreatBird,
    pull: 0.003,
    keeps: 0.88,
    leans: { pitch: 0.24, bank: 0.42, ahead: 0.05, soon: 0.05 },
    coasts: 0.93,
    drifts: 1,
  },
  jet: {
    path: pbPathInCurves,
    turns: 0.12,
    circles: 0.75,
    eases: 0.1,
    pace: 1.35,
    facesAhead: true,
    height: pbHeightOfJet,
    pull: 0.004,
    keeps: 0.86,
    leans: { pitch: 0.3, bank: 0.5, ahead: 0.14, soon: 0.09 },
    streams: true,
    coasts: 0.94,
    drifts: 1.5,
  },
  bat: {
    path: pbPathAslant,
    turns: 0.42,
    swerves: 0.95,
    weave: pbWeaveOfBat,
    facesAhead: true,
    height: pbHeightOfBat,
    pull: 0.05,
    keeps: 0.72,
    leans: { pitch: 0.3, bank: 0.55, ahead: 0.05, soon: 0.3 },
    coasts: 0.84,
    drifts: 1.3,
  },
  butterfly: {
    path: pbPathAslant,
    turns: 0.2,
    swerves: 1.15,
    weave: pbWeaveOfButterfly,
    eases: 0.15,
    pace: 0.8,
    facesAhead: true,
    height: pbHeightOfButterfly,
    pull: 0.06,
    keeps: 0.7,
    leans: { pitch: 0.12, bank: 0.2, ahead: 0, sway: 0.13, soon: 0.15 },
    coasts: 0.85,
    drifts: 1.1,
  },
  serpent: {
    path: pbPathAslant,
    turns: 0.26,
    swerves: 0.9,
    weave: pbWeaveOfSerpent,
    rests: [90, 300],
    eases: 0.07,
    facesAhead: true,
    height: pbHeightOfSerpent,
    pull: 0.006,
    keeps: 0.86,
    leans: { pitch: 0.16, bank: 0.16, ahead: 0, soon: 0.08 },
    coasts: 0.93,
    drifts: 1.2,
  },
  machine: {
    only: [462],
    path: pbPathOnLines,
    legs: [40, 24],
    stops: 7,
    ramps: 7,
    height: pbHeightOfMachine,
    steady: 0.55,
    leans: null,
    coasts: 0.8,
    drifts: 0,
  },
  drifter: {
    only: [426],
    path: pbPathOnWind,
    follows: 0.045,
    wind: 0.55,
    height: pbHeightOfDrifter,
    pull: 0.0016,
    keeps: 0.95,
    leans: { sway: 0.1, ahead: 0.09, most: 0.24, soon: 0.06 },
    coasts: 0.94,
    drifts: 0.6,
  },
  giant: {
    only: [483],
    path: pbPathOfWeight,
    follows: 0.05,
    height: pbHeightOfGiant,
    pull: 0.003,
    keeps: 0.92,
    leans: { ahead: 0.035, most: 0.08, soon: 0.05 },
    coasts: 0.9,
    drifts: 0.35,
  },
};

const pbTurnTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const pbWithin = (value, most) => Math.max(-most, Math.min(most, value));
const pbFlightSpeed = (f) => Math.hypot(f.mvx, f.mvy);
/** Whether its next attack is due within `ticks`. */
const pbStrikesSoon = (f, ticks) => !!f.ai?.plan && f.b.tick >= f.ai.nextAttack - ticks;

/** @returns {object | null} its way of flying, while it is up in the air */
function pbFlyingOf(f) {
  if (!f.spec?.dex || !(f.airborne || (f.spec.hover && !f.fainted && !(f.frozen > 0)))) return null;
  const way = PB_FLYING[pbFlightStyleOf(f.spec.dex)];
  return way && (!way.only || way.only.includes(parseInt(f.spec.dex, 10))) ? way : null;
}

// ---- path

/**
 * The steps of one the engine leads, from those the engine wants.
 * @param {object} b the engine's battle
 * @param {object} f
 * @param {object} foe
 * @param {number} vx px a tick
 * @param {number} vy
 * @returns {[number, number]} px a tick
 */
function pbFlightPath(b, f, foe, vx, vy) {
  const way = f.pbAir && pbFlyingOf(f);
  if (!way || f.fly9 || f.ai.mode !== 'normal') return [vx, vy];
  return way.path(f, foe, vx, vy, way);
}

/** How far it can turn in a tick, radians: the bigger, the less. */
const pbTurnRate = (f, way) => way.turns / (1 + f.bodyH / 40);

/** px a tick: the least one with wings flies at. Slowed down (paralysis, mud), it is slow in the air too. */
function pbLeastFlight(f, pace = 1) {
  const walks = pbWalks(f);
  return Math.max(0.8 * walks, Math.min(pace * (1.2 + 0.01 * f.bodyH), 1.9 * walks));
}

/** Which way it is flying; hardly moving, as after a move, it sets off the way it looks. */
const pbHeadingOf = (f) => (pbFlightSpeed(f) > 0.6 ? Math.atan2(f.mvy, f.mvx) : f.ang);

/** It flies on, turning from `heading` towards `to` as far as it can, away from the edges it would run into; slower through a sharp turn;
 *  eases: how soon it gets up to speed. */
function pbSteerWings(f, heading, to, speed, rate, eases = 1) {
  const ahead = 24 * speed || 1, // (at rest: 0)
    { minX, maxX, minY, maxY } = f.b.bounds,
    past = (at, low, high) => (Math.max(0, low - at) - Math.max(0, at - high)) / ahead,
    toX = Math.cos(to) + 2 * past(f.x + Math.cos(heading) * ahead, minX, maxX),
    toY = Math.sin(to) + 2 * past(f.y + Math.sin(heading) * ahead, minY, maxY),
    off = pbTurnTo(heading, Math.atan2(toY, toX)),
    way = heading + pbWithin(off, rate),
    now = pbFlightSpeed(f),
    pace = now + (speed * (1 - (0.3 * Math.abs(off)) / Math.PI) - now) * eases;
  return [Math.cos(way) * pace, Math.sin(way) * pace];
}

/** Birds of prey, winged dragons: always ahead and in curves, round its foe while it waits for its turn; faster as it dives, slower as it
 *  climbs. */
function pbPathInCurves(f, foe, vx, vy, way) {
  const least = pbLeastFlight(f, way.pace),
    wanted = Math.hypot(vx, vy),
    heading = pbHeadingOf(f),
    line = Math.atan2(foe.y - f.y, foe.x - f.x),
    round = line + (Math.sin(heading - line) >= 0 ? 1 : -1) * (Math.PI / 2),
    isDue = pbStrikesSoon(f, 0),
    share = isDue || pbRunsTo(f.b, f) !== null ? 0 : way.circles,
    aside = Math.max(wanted, least) * share + Math.max(0, least - wanted) * (1 - share),
    to = Math.atan2(vy * (1 - share) + Math.sin(round) * aside, vx * (1 - share) + Math.cos(round) * aside),
    falls = pbWithin(-f.pbAir.vz * 0.2, 0.35);
  return pbSteerWings(f, heading, to, Math.max(wanted, least) * (1 + falls), pbTurnRate(f, way) * (isDue ? 1.8 : 1), way.eases);
}

/** Legendary birds: it stands in the air on great beats of its wings, then sweeps round its foe in one wide curve, and stands again. */
function pbPathInSweeps(f, foe, vx, vy, way) {
  if (!pbIsStanding(f) || pbStrikesSoon(f, 0) || pbRunsTo(f.b, f) !== null) return pbPathInCurves(f, foe, vx, vy, way);
  return [f.mvx + (vx * 0.3 - f.mvx) * way.eases, f.mvy + (vy * 0.3 - f.mvy) * way.eases];
}
/** Whether a legendary bird stands in the air now, 2 s of every 7. */
const pbIsStanding = (f) => (f.b.tick + f.side * 170) % 420 < 120;

/** Bats, butterflies, serpents: never straight to where it wants to go, but aside of it, now this way, now that; with nowhere to go, round
 *  its foe, or it rests. */
function pbPathAslant(f, foe, vx, vy, way) {
  const least = pbLeastFlight(f, way.pace),
    wanted = Math.hypot(vx, vy),
    at = f.b.tick + f.side * 37,
    round = Math.atan2(foe.y - f.y, foe.x - f.x) + (Math.sin(at * 0.017) >= 0 ? 1 : -1) * (Math.PI / 2),
    to = (wanted > 0.3 ? Math.atan2(vy, vx) : round) + way.weave(at, f) * way.swerves * (pbStrikesSoon(f, 0) ? 0.5 : 1),
    [rest, turn] = way.rests || [0, 1],
    isResting = at % turn < rest && wanted < 0.35 * pbWalks(f) && !pbStrikesSoon(f, 0),
    speed = isResting ? wanted : Math.max(wanted, least);
  return pbSteerWings(f, pbHeadingOf(f), to, speed, pbTurnRate(f, way), way.eases);
}
/** All the way to one side, then at once to the other: neither in time nor by lot. */
function pbWeaveOfBat(at) {
  return Math.sin(at * 0.15) + 0.8 * Math.sin(at * 0.067 + 1) >= 0 ? 1 : -1;
}
/** As if it could not make up its mind. */
function pbWeaveOfButterfly(at) {
  return (Math.sin(at * 0.061) + 0.8 * Math.sin(at * 0.139 + 2)) / 1.8;
}
/** One S after another, the longer its body the longer. */
function pbWeaveOfSerpent(at, f) {
  return Math.sin(pbWaveOfSerpent(at, f));
}
const pbWaveOfSerpent = (at, f) => (2 * Math.PI * at) / (70 + 0.5 * f.bodyH);

/** Machines, magnets, stones: along a straight line, a stop, then off at a right angle; up to speed and to a stop evenly. The long legs
 *  run the way it wants to go most, the short ones across. */
function pbPathOnLines(f, foe, vx, vy, way) {
  const { pbAir: air, b } = f,
    { legs, stops, ramps } = way,
    wanted = Math.max(Math.hypot(vx, vy), pbStrikesSoon(f, 0) ? 0 : 0.6 * pbWalks(f));
  if (!air.leg || b.tick >= air.leg.until) {
    const { wasLong, x, y } = air.leg || {},
      isStop = !!(x || y),
      isLong = !wasLong || pbStrikesSoon(f, 0),
      isAlongX = Math.abs(vx) > Math.abs(vy) === isLong,
      sign = Math.sign(isAlongX ? vx : vy) || 1;
    air.leg = {
      x: isStop || !isAlongX ? 0 : sign,
      y: isStop || isAlongX ? 0 : sign,
      wasLong: isStop ? wasLong : isLong,
      from: b.tick,
      until: b.tick + (isStop ? stops : legs[isLong ? 0 : 1]),
    };
  }
  const { x, y, from, until } = air.leg,
    speed = wanted * Math.min(1, (b.tick - from + 1) / ramps, (until - b.tick) / ramps);
  return [x * speed, y * speed];
}

/** On the wind: it follows what it wants only slowly, and drifts to and fro. */
function pbPathOnWind(f, foe, vx, vy, { follows, wind }) {
  const at = f.b.tick * 0.021 + f.side * 2,
    blows = Math.sin(at) + 0.6 * Math.sin(at * 0.37 + 1),
    [toX, toY] = [vx + Math.cos(at * 0.6) * wind * blows, vy + Math.sin(at * 0.6) * wind * blows];
  return [f.mvx + (toX - f.mvx) * follows, f.mvy + (toY - f.mvy) * follows];
}

/** Giants without wings: slow to get going and slow to stop, but once it moves, it moves by its size. */
function pbPathOfWeight(f, foe, vx, vy, { follows }) {
  const pace = Math.max(1, pbLeastFlight(f) / (pbWalks(f) || 1));
  return [f.mvx + (vx * pace - f.mvx) * follows, f.mvy + (vy * pace - f.mvy) * follows];
}

/** The direction one with wings looks in, the one it flies in; null when it looks at its foe: as it hangs in one place, or is about to
 *  strike, and everyone else always. */
function pbFliesTo(f) {
  if (!f.pbAir || f.action || pbFlightSpeed(f) < 0.6 || !pbFlyingOf(f)?.facesAhead) return null;
  const { plan } = f.ai || {},
    foe = f.opp;
  // (not all the while a strike that is due finds no opening)
  if (foe && plan && pbStrikesSoon(f, 5) && !pbStrikesSoon(f, -12) && Math.hypot(foe.x - f.x, foe.y - f.y) < plan.range[1] * 1.15)
    return null;
  return Math.atan2(f.mvy, f.mvx);
}

/** As it begins a shot it flies on a little, then hangs there or drifts round its foe the way it was flying (the engine's castDrift). */
function pbFliesOn(b, f) {
  const { pbAir: air, castDrift: drift, opp: foe } = f,
    way = pbFlyingOf(f);
  if (!way || f.fainted || f.scripted || f.underground || !f.actionIsMove || f.lastMove?.cat === 'phys') return;
  if (air.serial !== f.actionSerial) {
    air.serial = f.actionSerial;
    const line = Math.atan2(foe.y - f.y, foe.x - f.x),
      across = Math.cos(line) * air.vy - Math.sin(line) * air.vx;
    if (drift && Math.abs(across) > 0.2) drift.dir = Math.sign(across);
  }
  let [toX, toY] = [0, 0];
  if (drift) {
    const margin = 56,
      wayOut = () => Math.atan2(foe.y - f.y, foe.x - f.x) + (drift.dir * Math.PI) / 2,
      isOut = (at, size) => at < margin || at > size - margin;
    if (isOut(f.x + Math.cos(wayOut()) * 20, b.W) || isOut(f.y + Math.sin(wayOut()) * 20, b.H)) drift.dir = -drift.dir;
    toX = Math.cos(wayOut()) * drift.sp * way.drifts;
    toY = Math.sin(wayOut()) * drift.sp * way.drifts;
  }
  air.vx = toX + (air.vx - toX) * way.coasts;
  air.vy = toY + (air.vy - toY) * way.coasts;
  f.x += air.vx;
  f.y += air.vy;
}

// ---- height

/** 0 to 1: how far off its foe is, for one that climbs away from it. */
function pbFarShare(f, near, far) {
  const gap = Math.hypot(f.opp.x - f.x, f.opp.y - f.y) - f.radius - f.opp.radius;
  return Math.max(0, Math.min(1, (gap - near) / (far - near)));
}

/** It climbs while its foe is far off, shoots from up there, and comes down to strike by hand or as its foe draws near: px over its cruise
 *  height. */
function pbHeightOfHunter(f) {
  if (!f.action && f.ai?.plan?.cat === 'phys' && pbStrikesSoon(f, 16)) return 0;
  const climb = Math.max(40, Math.min(85, 1.4 * f.bodyH));
  return climb * pbFarShare(f, 45, 130) * (0.85 + 0.15 * Math.sin(f.b.tick * 0.035 + f.side * 2));
}
/** It rises and sinks in long, gentle slopes. */
function pbHeightOfGlider(f) {
  return Math.max(28, Math.min(60, 0.9 * f.bodyH)) * pbFarShare(f, 45, 150) * (0.7 + 0.3 * Math.sin(f.b.tick * 0.017 + f.side * 2));
}
/** By leaps, a second each: up on quick beats, then a longer fall with its wings folded. */
function pbHeightOfSmallBird(f) {
  if (!f.action && pbStrikesSoon(f, 12)) return 0;
  const leap = ((f.b.tick + f.side * 23) % 56) / 56,
    up = leap < 0.4 ? leap / 0.4 : (1 - leap) / 0.6;
  return Math.max(12, 0.6 * f.bodyH) * up + 24 * pbFarShare(f, 40, 130);
}
/** On high as it stands in the air, lower as it sweeps. */
function pbHeightOfGreatBird(f) {
  if (!f.action && f.ai?.plan?.cat === 'phys' && pbStrikesSoon(f, 24)) return 0;
  return Math.max(36, Math.min(75, 0.6 * f.bodyH)) * pbFarShare(f, 45, 140) * (f.action || pbIsStanding(f) ? 1 : 0.45);
}
/** Level, whatever it does; up only once its foe is far off. */
function pbHeightOfJet(f) {
  return Math.max(24, Math.min(50, 0.7 * f.bodyH)) * pbFarShare(f, 45, 120);
}
/** Up and down all the time, by fits and starts. */
function pbHeightOfBat(f) {
  const at = f.b.tick + f.side * 37,
    flutters = 5 * Math.sin(at * 0.27) + 4 * Math.sin(at * 0.113 + 2);
  return flutters + (!f.action && pbStrikesSoon(f, 12) ? 0 : 20 * pbFarShare(f, 40, 130));
}
/** It bobs up with each beat of its wings, and wanders up and down besides. */
function pbHeightOfButterfly(f) {
  const at = f.b.tick + f.side * 37,
    bobs = Math.max(4, 0.16 * f.bodyH) * Math.abs(Math.sin(at * 0.12));
  return bobs + 7 * Math.sin(at * 0.031) + (!f.action && pbStrikesSoon(f, 12) ? 0 : 16 * pbFarShare(f, 40, 130));
}
/** Up and down in waves, in time with its curves, and up as its foe is far off. */
function pbHeightOfSerpent(f) {
  const waves = Math.max(7, Math.min(20, 0.22 * f.bodyH)) * Math.cos(pbWaveOfSerpent(f.b.tick + f.side * 37, f));
  return waves * (f.action ? 0.5 : 1) + (!f.action && pbStrikesSoon(f, 16) ? 0 : 34 * pbFarShare(f, 45, 140));
}
/** Three levels, one after the other: it changes from one to the next where it stops. */
function pbHeightOfMachine(f) {
  return f.action || pbStrikesSoon(f, 20) ? 0 : (f.pbAir.level || 0) * Math.max(9, 0.35 * f.bodyH);
}
/** It rises and sinks, a breath of four seconds. */
function pbHeightOfDrifter(f) {
  return Math.max(8, 0.4 * f.bodyH) * (0.6 + Math.sin(f.b.tick * 0.026 + f.side * 2)) * (f.action ? 0.6 : 1);
}
/** A slow heave of its whole weight; it gives way a little as it sets off. */
function pbHeightOfGiant(f) {
  return f.bodyH * (0.05 * Math.sin(f.b.tick * 0.03 + f.side * 2) - 0.03 * Math.min(1, pbFlightSpeed(f)));
}

/** How high a floater or a flier hangs in the air when nothing else moves it, px. */
const pbCruiseHeight = (f) => (f.spec.hover ? f.spec.hover : pbFlightHeight(f));

/** @returns {{ z: number, isSlow: boolean }} px over the ground it makes for; isSlow: hardly, as a shot is on its way to it */
function pbHeightAimedAt(f, way) {
  const { b, opp: foe } = f,
    cruise = pbCruiseHeight(f);
  if (b.phase !== 'fight' || !foe || foe.hidden || f.stagger > 0) return { z: cruise, isSlow: false };
  // To strike by hand it comes down on its foe, body to body
  if (f.action && f.actionIsMove && f.lastMove?.cat === 'phys') {
    const level = Math.max(2, foe.z + (foe.bodyH - f.bodyH) / 2);
    return { z: Math.hypot(foe.x - f.x, foe.y - f.y) < 90 ? Math.min(cruise, level) : cruise, isSlow: false };
  }
  const isAimedAt = !!foe.action && foe.actionIsMove && foe.opp === f,
    over = isAimedAt && foe.lastMove?.cat === 'phys' ? 0 : way.height(f);
  return { z: Math.max(2, cruise + Math.min(over, Math.max(0, f.y - b.bounds.minY))), isSlow: isAimedAt }; // (not up over the stands)
}

/**
 * Once a tick, whatever it does: its height (pbAir.z, which the engine's own physics follows), and how its body leans.
 * pbAir: z, vz: px, px a tick; vx, vy: px a tick, its flight; heading: radians, null as it hangs; lean: radians, clockwise.
 * @param {object} f
 * @param {number} ticks how much of a tick (in slow motion, a part of one)
 */
function pbFlightStep(f, ticks) {
  const way = f.spec.soar ? PB_FLYING.greatBird : pbFlyingOf(f); // (Reshiram, Zekrom)
  if (!way) {
    f.pbAir = null;
    return;
  }
  const air = (f.pbAir ||= { z: f.z, vz: 0, vx: 0, vy: 0, heading: null, lean: 0 }),
    { z, isSlow } = pbHeightAimedAt(f, way),
    was = air.z;
  if (f.fly9 || f.spec.soar)
    Object.assign(air, { z: f.z, vz: (f.z - air.z) / ticks }); // (the engine flies them: it only leans)
  else if (f.hoverTarget != null || f.scripted || f.vz > 0)
    Object.assign(air, { z: f.z, vz: 0 }); // (a move or a scene has it in hand)
  else if (way.steady) air.z += pbWithin(z - air.z, way.steady * ticks);
  else {
    air.vz = (air.vz + (z - air.z) * way.pull * ticks) * Math.pow(way.keeps, ticks);
    if (isSlow) air.vz = pbWithin(air.vz, 0.4);
    air.z = Math.max(0, air.z + air.vz * ticks);
  }
  if (way.steady) air.vz = air.z - was;
  // The next level of a machine, wherever it stops
  if (way.steady && air.leg && !air.leg.x && !air.leg.y && air.levelAt !== air.leg.from) {
    air.levelAt = air.leg.from;
    air.level = [1, 0, 2][(air.level || 0) % 3];
  }
  if (!f.action) Object.assign(air, { vx: f.mvx, vy: f.mvy });
  pbLeanStep(f, air, way, ticks);
}

// ---- body

/**
 * It climbs, and stands in the air, on its wings and dives with them held still, instead of beating them by the clock alone (pbFly).
 * @param {object} f
 * @param {number} at how far through its turn of beats and glides (PB_FLIGHT_STAGES) it is, in beats
 * @returns {number} the same, or the beginning of its next beats or glide
 */
function pbWingsByClimb(f, at) {
  const { vz } = f.pbAir,
    [glides, beats, glidesAgain] = PB_FLIGHT_STAGES,
    isGliding = at >= glidesAgain || (at >= glides && at < beats);
  if (isGliding && (vz > 0.2 || (vz > -0.2 && pbFlightSpeed(f) < 0.8))) return at < beats ? beats : 0;
  if (vz < -0.9 && !isGliding) return at < glides ? glides : glidesAgain;
  return at;
}

function pbLeanStep(f, air, { leans, turns, streams }, ticks) {
  if (!leans) return;
  const isFree = !(f.spec.soar && f.z < 4) && !(f.stagger > 0) && !f.scripted && !(f.action && !f.actionIsMove),
    speed = isFree ? Math.hypot(air.vx, air.vy) : 0,
    sway = f.scripted ? 0 : (leans.sway || 0) * Math.sin(f.b.tick * (turns ? 0.09 : 0.041) + f.side * 2);
  let lean = 0;
  if (turns) {
    // One with wings, seen from the side, pitches, from the front or behind it banks: in between, some of both
    const heading = speed > 0.6 ? Math.atan2(air.vy, air.vx) : null,
      turn = heading === null || air.heading === null ? 0 : pbTurnTo(air.heading, heading) / ticks,
      pitch = isFree ? pbWithin(Math.atan2(air.vz, Math.max(1, speed)) * 0.8, leans.pitch) - leans.ahead * Math.min(1, speed / 3) : 0,
      bank = (leans.bank * turn) / (Math.abs(turn) + 0.012); // (birds bank a good deal even in a wide circle)
    air.heading = heading;
    lean = -Math.cos(f.ang) * pitch - Math.sin(f.ang) * bank + sway;
    if (isFree && !f.action && f.b.tick % 2 === 0 && (air.vz < -0.9 || (streams && speed > 1.25 * pbWalks(f)))) pbWindOff(f, speed);
  } else {
    // Everyone else leans the way it goes, and one on the wind sways
    lean = f.scripted ? 0 : pbWithin((air.vx + f.kvx) * leans.ahead, leans.most) + sway;
  }
  air.lean += (lean - air.lean) * (1 - Math.pow(1 - leans.soon, ticks));
}

/** Wind off the tips of its wings. */
function pbWindOff(f, speed) {
  const { b, x, y, z, bodyH } = f,
    side = (Math.floor(b.tick / 2) % 2 ? 1 : -1) * bodyH * 0.45,
    [cos, sin] = [Math.cos(f.ang), Math.sin(f.ang)];
  b.fx.add({
    x: x - sin * side - cos * bodyH * 0.3,
    y: y - z - bodyH * 0.5 + cos * side * 0.5 - sin * bodyH * 0.3,
    vx: -cos * speed * 0.6,
    vy: -sin * speed * 0.6 + f.pbAir.vz,
    life: 10,
    size: 1.3,
    stops: v0.wind,
    shape: 'streak',
    stretch: 4,
  });
}

/** Turns the canvas about the middle of a leaning body, for its sprite (`tilt` turns it about its feet, and is the moves' own); pbLeanOut
 *  puts it back. */
function pbLeanInto(f, ctx) {
  const lean = f.pbAir?.lean || 0;
  f.pbIsLeaning = Math.abs(lean) > 0.02 && !(f.sink > 0) && !f.fainted;
  if (!f.pbIsLeaning) return;
  const [x, y] = [Math.round(f.x), Math.round(f.y - f.z - f.bodyH / 2)];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean);
  ctx.translate(-x, -y);
}
function pbLeanOut(f, ctx) {
  if (f.pbIsLeaning) ctx.restore();
  f.pbIsLeaning = false;
}
