// Engine patch 31-flight: how a Pokémon moves through the air, each in the way of its kind (styles.js).
//
// The engine steps one in the air as it does one on foot: it stands still, slides sideways and backs off with its face to its foe, all at
// one height and bolt upright, and stops dead for every move. Here, by its way of flying (PB_FLYING):
//   path     where the steps the engine wants lead it: in curves, now to one side, now to the other, along straight lines, on the wind, or
//            as a heavy weight. One the player steers goes where the player says, at once;
//   height   how high it is, and how it gets there: it climbs and swoops, flutters, rides up and down like a lift, bobs like a balloon;
//   body     whether it looks where it flies or at its foe, and how it leans;
//   moves    as it begins a shot it flies on a little, and drifts as it shoots where the engine lets fliers do so (castDrift).
// In the air it is faster than on foot, each by its kind, or as fast as its Pokédex entry says (pace). Nothing else here makes a flier
// stronger: it comes down to the height the moves are drawn for to strike and to be struck by hand, and hardly climbs or sinks while a shot
// is on its way to it, or it would shake them all off.
// The ways, and what they rest on: docs/battle/ke-hoach-bay.md.

/**
 * path: the function that leads it. facesAhead: it looks where it flies, not at its foe.
 * height: what it makes for, px over its cruise height (a function); pull, keeps: how hard it is drawn there, and what is left of its
 * speed up or down each tick; or steady: px a tick, always the same.
 * leans: radians at most as it climbs or dives (pitch), turns (bank), at full speed (ahead); soon: how soon, 0 to 1 a tick; trails: it
 *   stays upright and the lower part of it, a hem or a cloud, trails behind.
 * swerves: how far aside of where it wants to go it flies, radians at most, and weave: which way now, -1 to 1 (a function).
 * rests: for how many ticks of how many it stays where it is when nothing takes it anywhere, instead of going round its foe.
 * pace: how many times as fast as on foot it is in the air (pbFlightPace). eases: how soon it gets up to speed, 0 to 1 a tick (at once).
 * heads: along lines, which way the next one leads, radians (a function); legs: for how many ticks, by turns; stops: at least and at most
 * between two; ramps: until it is at full speed, and from there to rest; paces: how many times what the engine wants its speed is, to make
 * up for the stops; bends: how far it turns in a tick all the same, radians; isSudden: at full speed and at rest at once, where the engine
 * takes its time; climbsAsItGoes: from level to level along the line, not where it stops.
 * flaps: how fast its sheet runs as it rises and as it falls: small birds beat their wings by fits and starts, insects without a pause.
 * rolls: now and then it turns a somersault.
 * coasts: what is left of its speed each tick as it begins a shot; drifts: how fast it drifts in one, next to the engine's fliers.
 * fades: the ones, by number, that fade as they glide; pulses: the ones that draw together and spread with each stroke, as jellyfish do.
 * puffs: it leaves shreds of its cloud behind.
 * passes: it dives at its foe to strike by hand, sweeps on past it and up, and comes round again (PB_PASS).
 */
var PB_FLYING = {
  hunter: {
    path: pbPathInCurves,
    pace: 1.4,
    turns: 0.16,
    circles: 0.5,
    eases: 0.25,
    facesAhead: true,
    height: pbHeightOfHunter,
    pull: 0.012,
    keeps: 0.8,
    leans: { pitch: 0.28, bank: 0.32, ahead: 0.1, soon: 0.09 },
    idles: { wide: 1, pace: 0.45 },
    coasts: 0.88,
    drifts: 1.3,
    passes: true,
  },
  glider: {
    path: pbPathInCurves,
    pace: 1.3,
    turns: 0.1,
    circles: 0.7,
    eases: 0.2,
    facesAhead: true,
    height: pbHeightOfGlider,
    pull: 0.004,
    keeps: 0.86,
    leans: { pitch: 0.2, bank: 0.34, ahead: 0.06, soon: 0.07 },
    idles: { wide: 1.2, pace: 0.45 },
    coasts: 0.92,
    drifts: 1.3,
    passes: true,
  },
  smallBird: {
    path: pbPathInCurves,
    pace: 1.35,
    turns: 0.3,
    circles: 0.4,
    eases: 0.4,
    facesAhead: true,
    height: pbHeightOfSmallBird,
    pull: 0.03,
    keeps: 0.8,
    leans: { pitch: 0.16, bank: 0.22, ahead: 0.05, soon: 0.12 },
    flaps: { up: 1.8, down: 0.4 },
    idles: { wide: 1, pace: 0.6 },
    coasts: 0.86,
    drifts: 1.3,
    passes: true,
  },
  greatBird: {
    path: pbPathInSweeps,
    pace: 1.35,
    turns: 0.1,
    circles: 0.8,
    eases: 0.12,
    facesAhead: true,
    height: pbHeightOfGreatBird,
    pull: 0.003,
    keeps: 0.88,
    leans: { pitch: 0.18, bank: 0.28, ahead: 0.05, soon: 0.05 },
    coasts: 0.93,
    drifts: 1,
    passes: true,
  },
  jet: {
    path: pbPathInCurves,
    pace: 1.6,
    turns: 0.12,
    circles: 0.75,
    eases: 0.2,
    facesAhead: true,
    height: pbHeightOfJet,
    pull: 0.004,
    keeps: 0.86,
    leans: { pitch: 0.2, bank: 0.34, ahead: 0.14, soon: 0.07 },
    idles: { wide: 1.4, pace: 0.55 },
    coasts: 0.94,
    drifts: 1.5,
    passes: true,
  },
  bat: {
    path: pbPathAslant,
    pace: 1.4,
    turns: 0.3,
    swerves: 0.6,
    weave: pbWeaveOfBat,
    facesAhead: true,
    height: pbHeightOfBat,
    pull: 0.05,
    keeps: 0.72,
    leans: { pitch: 0.14, bank: 0.28, ahead: 0.05, soon: 0.12 },
    idles: { wide: 0.7, pace: 0.7 },
    coasts: 0.84,
    drifts: 1.3,
    passes: true,
  },
  butterfly: {
    path: pbPathAslant,
    pace: 1.2,
    turns: 0.2,
    swerves: 0.8,
    weave: pbWeaveOfButterfly,
    eases: 0.2,
    facesAhead: true,
    height: pbHeightOfButterfly,
    pull: 0.06,
    keeps: 0.7,
    leans: { pitch: 0.12, bank: 0.2, ahead: 0, sway: 0.13, soon: 0.15 },
    idles: { wide: 0.6, pace: 0.45 },
    coasts: 0.85,
    drifts: 1.1,
  },
  serpent: {
    path: pbPathAslant,
    pace: 1.4,
    turns: 0.26,
    swerves: 0.7,
    weave: pbWeaveOfSerpent,
    rests: [60, 300],
    eases: 0.15,
    facesAhead: true,
    height: pbHeightOfSerpent,
    pull: 0.006,
    keeps: 0.86,
    leans: { pitch: 0.16, bank: 0.16, ahead: 0, soon: 0.08 },
    idles: { wide: 1, pace: 0.45 },
    coasts: 0.93,
    drifts: 1.2,
  },
  darter: {
    path: pbPathOnLines,
    pace: 1.25,
    heads: pbHeadAslant,
    legs: [22, 14],
    stops: [9, 28],
    ramps: 2,
    paces: 2.2,
    isSudden: true,
    climbsAsItGoes: true,
    height: pbHeightOfDarter,
    steady: 1.5,
    leans: { ahead: 0.11, most: 0.32, soon: 0.35 },
    flaps: { up: 1.6, down: 1.6 },
    idles: { wide: 0.6, darts: 50 },
    coasts: 0.7,
    drifts: 1.2,
  },
  machine: {
    path: pbPathOnLines,
    pace: 1.2,
    heads: pbHeadSquare,
    legs: [40, 24],
    stops: [7, 7],
    ramps: 7,
    paces: 1.4,
    height: pbHeightOfMachine,
    steady: 0.55,
    leans: null,
    coasts: 0.8,
    drifts: 0,
  },
  solemn: {
    path: pbPathOnLines,
    pace: 1.25,
    heads: pbHeadStraight,
    legs: [95, 70],
    stops: [20, 40],
    ramps: 24,
    paces: 1.9,
    bends: 0.02,
    height: pbHeightOfSolemn,
    pull: 0.004,
    keeps: 0.88,
    leans: { ahead: 0.05, most: 0.13, soon: 0.07 },
    coasts: 0.93,
    drifts: 0.7,
  },
  playful: {
    path: pbPathAslant,
    pace: 1.35,
    turns: 0.3,
    swerves: 1,
    weave: pbWeaveOfPlayful,
    rests: [40, 260],
    eases: 0.2,
    facesAhead: true,
    height: pbHeightOfPlayful,
    pull: 0.03,
    keeps: 0.8,
    leans: { pitch: 0.18, bank: 0.3, ahead: 0.08, soon: 0.12 },
    rolls: true,
    idles: { wide: 0.8, pace: 0.6 },
    coasts: 0.88,
    drifts: 1.4,
  },
  drifter: {
    path: pbPathOnWind,
    pace: 1.1,
    follows: 0.06,
    wind: 0.55,
    height: pbHeightOfDrifter,
    pull: 0.0016,
    keeps: 0.95,
    leans: { sway: 0.1, ahead: 0.09, most: 0.24, soon: 0.06 },
    idles: { wide: 0.4, pace: 0.2 },
    coasts: 0.94,
    drifts: 0.6,
  },
  swimmer: {
    path: pbPathInStrokes,
    pace: 1.25,
    turns: 0.2,
    facesAhead: true,
    height: pbHeightOfSwimmer,
    pull: 0.02,
    keeps: 0.84,
    leans: { pitch: 0.16, bank: 0.28, ahead: 0, soon: 0.08 },
    pulses: [592, 593, 793], // Frillish, Jellicent, Nihilego
    idles: { wide: 0.8, pace: 0.5 },
    coasts: 0.95,
    drifts: 0.9,
  },
  ghost: {
    path: pbPathOfGhost,
    pace: 1.25,
    isSudden: true,
    height: pbHeightOfGhost,
    pull: 0.005,
    keeps: 0.88,
    leans: { ahead: 0.09, most: 0.3, soon: 0.08, trails: true },
    // (not the swords, the lamps, the cups and the empty shell: they are solid)
    fades: [93, 200, 353, 355, 429, 477, 478, 491, 562, 708, 885, 987],
    idles: { wide: 0.6, pace: 0.3 },
    coasts: 0.92,
    drifts: 1,
  },
  giant: {
    path: pbPathOfWeight,
    pace: 1.3,
    follows: 0.12,
    height: pbHeightOfGiant,
    pull: 0.003,
    keeps: 0.92,
    leans: { ahead: 0.035, most: 0.08, soon: 0.05 },
    coasts: 0.9,
    drifts: 0.35,
  },
  cloudRider: {
    path: pbPathInCurves,
    pace: 1.45,
    turns: 0.15,
    circles: 0.65,
    eases: 0.18,
    facesAhead: true,
    height: pbHeightOfGlider,
    pull: 0.005,
    keeps: 0.86,
    leans: { ahead: 0.1, most: 0.3, soon: 0.06, trails: true },
    puffs: true,
    idles: { wide: 0.9, pace: 0.45 },
    coasts: 0.93,
    drifts: 1.4,
  },
};

/** px: so far from the height it flies at, a move has carried it off (Dragon Ascent, a Hydro Pump from on high), and it goes on from there. */
const PB_CARRIED = 60;

/** px in one tick: a move that sets one in the air so much lower was drawn for a species on foot (pbKeepsItsHeight, pbComesDown). */
const PB_SET_DOWN = 12;

/** It turns away from its foe to fly where it wants only if its next strike is so many ticks off, and back to it so many before, or once
 *  that is so long overdue; and it turns so far in a tick at most, radians. Most of its waits are shorter than half a second: turned away and
 *  back again in each of them it seemed to spin. */
const PB_LOOKS = { away: 30, back: 10, overdue: 20, turns: 0.12 };

/**
 * Out of a strike by hand one with wings sweeps on past its foe, and up. near: px between the two at most as it is free again (many moves
 * throw the striker back); aside: radians to its foe's side, its own right: two that fly at each other pass on either side; speed: how many
 * times as fast as it flies; beyond: px past its foe, there it comes round again; lasts: ticks at most. dives: so many ticks before its
 * strike is due it dives: some strikes rise first on their own, and from high up would pass over the foe. pull, keeps: how hard it dives,
 * and climbs after the strike, as in PB_FLYING.
 */
const PB_PASS = { near: 130, aside: 0.45, speed: 1.6, beyond: 70, lasts: 60, dives: 20, pull: 0.03, keeps: 0.8 };

/** Wind streams off the tips of its wings at full speed, if it is so many times as fast in the air as on foot, and off anyone's in a dive, px a
 *  tick downwards. Ticks it takes to come up, and ticks it hangs in the air behind. (No tip is so near the head, px of the sheet: its crest.) */
const PB_STREAMS = { swift: 1.5, dive: 0.9, grows: 6, lasts: 28, head: 8 };

/** Ticks a somersault takes, and from one to the next at least. */
const PB_ROLL = { lasts: 34, rests: 300 };

/** Its place in the battle: two of a kind on one side do not move in time. */
const pbPlaceOf = (f) => f.dblFi ?? f.side;
const pbTurnTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const pbWithin = (value, most) => Math.max(-most, Math.min(most, value));
const pbFlightSpeed = (f) => Math.hypot(f.mvx, f.mvy);
/** Whether its next attack is due within `ticks`. */
const pbStrikesSoon = (f, ticks) => !!f.ai?.plan && f.b.tick >= f.ai.nextAttack - ticks;
/** Whether it has no time for stops and detours, as it wants to go at `wanted` px a tick: its strike is due, or it is in a chase. */
const pbIsHasty = (f, wanted) => pbStrikesSoon(f, 0) || wanted > 1.3 * pbWalks(f);
/** `speed`, but no faster than a chase goes: it makes up for its stops, no more. */
const pbNoFaster = (f, speed, wanted) => Math.min(speed, Math.max(wanted, 1.9 * pbWalks(f)));
/** How many times as fast as on foot it is now: in the air by its kind, a balloon hardly, a jet most, or by its own pace, where the Pokédex
 *  tells it (touches.js). 80-lively-pace puts it in its speed, on top of its Speed stat and its size. */
const pbFlightPace = (f) => (pbFlyingOf(f) ? (pbTouchOf(f)?.pace ?? pbFlyingOf(f).pace) : 1);
const pbIsOneOf = (f, numbers) => !!numbers?.includes(parseInt(f.spec.dex, 10));

/** @returns {object | null} its way of flying, while it is up in the air */
function pbFlyingOf(f) {
  if (!f.spec?.dex || !(f.airborne || (f.spec.hover && !f.fainted && !(f.frozen > 0)))) return null;
  return PB_FLYING[pbFlightStyleOf(f.spec.dex)] || null;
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
  if (!way || f.fly9) return [vx, vy];
  if (f.pbAir.pass) return pbSteerWings(f, pbHeadingOf(f), f.pbAir.pass.heading, PB_PASS.speed * pbWalks(f), 0.2);
  if (f.ai.mode !== 'normal') return [vx, vy];
  const tail = pbTailOf(f); // (80-lively-pace: a chase through the air)
  if (pbTrickOf(f)) {
    // (at once, not as soon as the engine lets it: f.mvx, mvy are where that starts from)
    [f.mvx, f.mvy] = [tail.speed * Math.cos(tail.heads), tail.speed * Math.sin(tail.heads)];
    return [f.mvx, f.mvy];
  }
  if (tail) return pbSteerWings(f, pbHeadingOf(f), tail.heads, tail.speed, 0.13);
  const wants = pbWantsOf(f, vx, vy),
    steps =
      way.facesAhead && !pbLooksAhead(f) ? pbPathBetweenBlows(f, foe, ...wants) : (pbTouchOf(f)?.path || way.path)(f, foe, ...wants, way);
  if (way.isSudden) [f.mvx, f.mvy] = steps;
  return steps;
}

/** Where the engine's steps lead it over the last third of a second: it has them sidestep and weave as on foot, and in the air that made
 *  one with wings swing from side to side. In a chase, or with its strike due, it follows them almost at once. */
function pbWantsOf(f, vx, vy) {
  const { pbAir: air, b } = f,
    share = pbStrikesSoon(f, 20) || pbRunsTo(b, f) !== null ? 0.4 : 0.08,
    [x, y] = air.wants?.tick === b.tick - 1 ? air.wants.steps : [vx, vy];
  air.wants = { tick: b.tick, steps: [x + (vx - x) * share, y + (vy - y) * share] };
  return air.wants.steps;
}

/** Its eyes on its foe between two blows, it glides on: at full speed towards that one, slower the more it backs off. */
function pbPathBetweenBlows(f, foe, vx, vy) {
  const share = 0.85 + 0.15 * Math.cos(Math.atan2(vy, vx) - Math.atan2(foe.y - f.y, foe.x - f.x));
  return [f.mvx + (vx * share - f.mvx) * 0.35, f.mvy + (vy * share - f.mvy) * 0.35];
}

/** How far it can turn in a tick, radians: the bigger, the less. (Times its pace: the faster ones fly the same curves, sooner.) */
const pbTurnRate = (f, way) => (way.turns * pbFlightPace(f)) / (1 + f.bodyH / 40);

/** px a tick: the least one with wings flies at. Slowed down (paralysis, mud), it is slow in the air too. */
const pbLeastFlight = (f) => 0.9 * pbWalks(f);

/** Which way it is flying; hardly moving, as after a move, it sets off the way it looks. */
const pbHeadingOf = (f) => (pbFlightSpeed(f) > 0.6 ? Math.atan2(f.mvy, f.mvx) : f.ang);

/** It flies on, turning from `heading` towards `to` as far as it can, away from the edges it would run into; slower through a sharp turn;
 *  eases: how soon it gets up to speed. */
function pbSteerWings(f, heading, to, speed, rate, eases = 1) {
  const ahead = 24 * speed || 1, // (at rest: 0)
    { minX, maxX, minY, maxY } = f.b.bounds,
    room = ahead / 2, // (it turns before the wall, not along it)
    past = (at, low, high) => (Math.max(0, low + room - at) - Math.max(0, at - high + room)) / ahead,
    toX = Math.cos(to) + 3 * past(f.x + Math.cos(heading) * ahead, minX, maxX),
    toY = Math.sin(to) + 3 * past(f.y + Math.sin(heading) * ahead, minY, maxY),
    off = pbTurnTo(heading, Math.atan2(toY, toX)),
    way = heading + pbWithin(off, rate),
    now = pbFlightSpeed(f),
    pace = now + (speed * (1 - (0.3 * Math.abs(off)) / Math.PI) - now) * eases;
  return [Math.cos(way) * pace, Math.sin(way) * pace];
}

/** Birds of prey, winged dragons: always ahead and in curves, round its foe while it waits for its turn; faster as it dives, slower as it
 *  climbs. It leaves its round to line up just before its strike is due, and goes round less while it wants to close in or draw off: with
 *  no eye for either it struck less often, was struck more, and won 6 battles in 100 fewer. */
function pbPathInCurves(f, foe, vx, vy, way) {
  const least = pbLeastFlight(f),
    wanted = Math.hypot(vx, vy),
    heading = pbHeadingOf(f),
    line = Math.atan2(foe.y - f.y, foe.x - f.x),
    round = line + (Math.sin(heading - line) >= 0 ? 1 : -1) * (Math.PI / 2),
    isDue = pbStrikesSoon(f, 0),
    away = Math.abs(vx * Math.cos(line) + vy * Math.sin(line)) / (pbWalks(f) || 1),
    share = pbStrikesSoon(f, 20) || pbRunsTo(f.b, f) !== null ? 0 : way.circles * (1 - 0.7 * Math.min(1, away)),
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
/** Whether a legendary bird stands in the air now, 1.2 s of every 7. */
const pbIsStanding = (f) => (f.b.tick + pbPlaceOf(f) * 170) % 420 < 72;

/** Bats, butterflies, serpents: never straight to where it wants to go, but aside of it, now this way, now that; with nowhere to go, round
 *  its foe, or it rests. */
function pbPathAslant(f, foe, vx, vy, way) {
  const least = pbLeastFlight(f),
    wanted = Math.hypot(vx, vy),
    at = f.b.tick + pbPlaceOf(f) * 37,
    round = Math.atan2(foe.y - f.y, foe.x - f.x) + (Math.sin(at * 0.017) >= 0 ? 1 : -1) * (Math.PI / 2),
    to = (wanted > 0.3 ? Math.atan2(vy, vx) : round) + way.weave(at, f) * way.swerves * (pbStrikesSoon(f, 0) ? 0.5 : 1),
    [rest, turn] = way.rests || [0, 1],
    isResting = at % turn < rest && wanted < 0.35 * pbWalks(f) && !pbStrikesSoon(f, 0),
    speed = isResting ? wanted : Math.max(wanted, least),
    heading = pbHeadingOf(f);
  return pbSteerWings(f, heading, f.pbAir.roll ? heading : to, speed, pbTurnRate(f, way), way.eases);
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

/** Small loops, now to the left, now to the right, and S-curves between them; no loops once its strike is due. */
function pbWeaveOfPlayful(at, f) {
  const turn = 240 + f.bodyH,
    loop = 44 + 0.8 * f.bodyH,
    now = at % turn;
  if (now >= loop) return 0.7 * Math.sin((now - loop) * 0.05);
  return pbStrikesSoon(f, 0) ? 0 : ((at % (2 * turn) < turn ? 1 : -1) * 2 * Math.PI * now) / loop;
}

/** Machines, bees, solemn ones: along one straight line after another, with a stop between them; up to speed and to a stop evenly. When
 *  its strike is due, or in a chase, straight on and with the shortest of stops. */
function pbPathOnLines(f, foe, vx, vy, way) {
  const { pbAir: air, b } = f,
    { heads, legs, stops, ramps, paces, bends } = way,
    wanted = Math.max(Math.hypot(vx, vy), pbStrikesSoon(f, 0) ? 0 : 0.6 * pbWalks(f)),
    isHasty = pbIsHasty(f, wanted),
    isOver = ({ to, from, until }) => b.tick >= until || (to === null && isHasty && b.tick >= from + Math.min(7, stops[0]));
  if (!air.leg || isOver(air.leg)) {
    const isStop = !!air.leg && air.leg.to !== null,
      isLong = isStop ? air.leg.isLong : !air.leg?.isLong || isHasty,
      lasts = isStop ? b.rng.int(...stops) : legs[isLong ? 0 : 1];
    air.leg = { to: isStop ? null : heads(vx, vy, isHasty ? 0 : isLong ? 1 : -1), isLong, from: b.tick, until: b.tick + lasts };
    if (isStop !== !!way.climbsAsItGoes) air.level = b.rng.int(0, 2);
  }
  const { leg } = air;
  if (leg.to === null) return [0, 0];
  if (bends) {
    leg.to += pbWithin(pbTurnTo(leg.to, Math.atan2(vy, vx)), bends);
    if (isHasty) leg.until = Math.max(leg.until, b.tick + ramps); // (it does not stop on its way)
  }
  const speed = pbNoFaster(f, wanted * paces, wanted) * Math.min(1, (b.tick - leg.from + 1) / ramps, (leg.until - b.tick) / ramps);
  return [Math.cos(leg.to) * speed, Math.sin(leg.to) * speed];
}
// The way the next line leads, from where it wants to go; side: 1 and -1 by turns, 0 in haste.
/** Machines: along the side of a square, one time the way it wants to go most, one time across. */
function pbHeadSquare(vx, vy, side) {
  if (Math.abs(vx) > Math.abs(vy) === side >= 0) return vx < 0 ? Math.PI : 0;
  return ((vy < 0 ? -1 : 1) * Math.PI) / 2;
}
/** Bees and dragonflies: off to one side of it, then to the other, nearly at a right angle. */
function pbHeadAslant(vx, vy, side) {
  return Math.atan2(vy, vx) + 0.75 * side;
}
/** Solemn ones: straight there. */
function pbHeadStraight(vx, vy) {
  return Math.atan2(vy, vx);
}

/** How soon one that is slow to change its course gets to what it wants, 0 to 1 a tick; sooner just before it strikes. */
const pbFollowsAt = (f, { follows }) => follows * (pbStrikesSoon(f, 20) ? 2.5 : 1);

/** On the wind: it follows what it wants only slowly, and drifts to and fro. */
function pbPathOnWind(f, foe, vx, vy, way) {
  const at = f.b.tick * 0.021 + pbPlaceOf(f) * 2,
    blows = way.wind * (Math.sin(at) + 0.6 * Math.sin(at * 0.37 + 1)) * (pbStrikesSoon(f, 0) ? 0.3 : 1),
    [toX, toY] = [1.15 * vx + Math.cos(at * 0.6) * blows, 1.15 * vy + Math.sin(at * 0.6) * blows],
    share = pbFollowsAt(f, way);
  return [f.mvx + (toX - f.mvx) * share, f.mvy + (toY - f.mvy) * share];
}

/** Through the air as through water: a stroke, then on by its own weight, slower and slower, until the next. */
function pbPathInStrokes(f, foe, vx, vy, way) {
  const at = pbStrokeOf(f),
    wanted = Math.max(Math.hypot(vx, vy), pbLeastFlight(f)),
    push = at < 0.2 ? at / 0.2 : Math.exp((pbIsHasty(f, wanted) ? -0.8 : -2.2) * (at - 0.2));
  return pbSteerWings(f, pbHeadingOf(f), Math.atan2(vy, vx), pbNoFaster(f, 1.5 * wanted, wanted) * (0.3 + 0.7 * push), pbTurnRate(f, way));
}
/** How far it is through a stroke, 0 to 1: the bigger, the longer. */
function pbStrokeOf(f) {
  const lasts = 50 + 0.5 * f.bodyH;
  return ((f.b.tick + pbPlaceOf(f) * 37) % lasts) / lasts;
}

/** Ghosts: on without a sound, changing course all at once and at full speed, as nothing of any weight could; now and then one lurks. */
function pbPathOfGhost(f, foe, vx, vy) {
  const { pbAir: air, b } = f,
    wanted = Math.max(Math.hypot(vx, vy), pbStrikesSoon(f, 0) ? 0 : 0.7 * pbWalks(f)),
    isHasty = pbIsHasty(f, wanted),
    lurks = !isHasty && (b.tick + pbPlaceOf(f) * 90) % 240 < 60,
    speed = pbFlightSpeed(f);
  if (!air.leg || b.tick >= air.leg.until) {
    const side = air.leg?.aside > 0 ? -1 : 1;
    air.leg = { aside: (side * b.rng.int(5, 10)) / 10, until: b.tick + b.rng.int(30, 80) };
  }
  const to = Math.atan2(vy, vx) + (isHasty ? 0 : air.leg.aside),
    now = speed + ((lurks ? 0 : pbNoFaster(f, 1.3 * wanted, wanted)) - speed) * 0.08;
  return [Math.cos(to) * now, Math.sin(to) * now];
}

/** Giants without wings: slow to get going and slow to stop, but once it moves, it moves by its size. */
function pbPathOfWeight(f, foe, vx, vy, way) {
  const share = pbFollowsAt(f, way);
  return [f.mvx + (vx - f.mvx) * share, f.mvy + (vy - f.mvy) * share];
}

/** Whether it dives at its foe now, to strike it by hand (PB_PASS). */
const pbDives = (f) => !f.action && f.ai?.plan?.cat === 'phys' && pbStrikesSoon(f, PB_PASS.dives);
const pbStrikesByHand = (f) => !!f.action && f.actionIsMove && f.lastMove?.cat === 'phys';

/** Once a tick, on the ground too, where some moves set it down. f.pbStrike: foe: whom it strikes; came: radians, the way it came;
 *  at: the last tick of it. */
function pbStrikeStep(f) {
  const { tick } = f.b,
    foe = pbStrikesByHand(f) && pbTargetOf(f);
  if (!foe) return;
  if (f.pbStrike?.at >= tick - 2) f.pbStrike.at = tick;
  else f.pbStrike = { foe, came: Math.atan2(foe.y - f.y, foe.x - f.x), at: tick };
}

/**
 * Once a tick: whether it sweeps on past its foe now, after a strike by hand; not one the player steers, nor with its foe helpless. A blow
 * it takes, or a dodge, ends that. pbAir.pass: foe; heading: radians, the way it flies on; until: a tick.
 */
function pbPassStep(f, air) {
  const { b, pbStrike: strike } = f;
  if (strike && !f.action && !(f.stagger > 0)) {
    f.pbStrike = null;
    const { foe } = strike,
      isFree = b.tick - strike.at < 20 && f.ai?.mode === 'normal' && !foe.fainted && !pbIsTold(b, f);
    if (isFree && Math.hypot(foe.x - f.x, foe.y - f.y) - f.radius - foe.radius < PB_PASS.near) {
      // At its foe already, or beyond it: on the way it came
      const line = Math.atan2(foe.y - f.y, foe.x - f.x),
        ahead = Math.abs(pbTurnTo(strike.came, line)) < 1 ? line : strike.came;
      air.pass = { foe, heading: ahead + PB_PASS.aside, until: b.tick + PB_PASS.lasts };
    }
  }
  if (!air.pass) return;
  const { foe, heading, until } = air.pass,
    beyond = (f.x - foe.x) * Math.cos(heading) + (f.y - foe.y) * Math.sin(heading);
  if (f.action || f.stagger > 0 || f.scripted || b.tick >= until || beyond > PB_PASS.beyond) air.pass = null;
  else pbBides(b, f);
}

/** Whether one with wings has the time to look where it flies, instead of at its foe (PB_LOOKS). pbAir.isAhead: whether it does so now. */
function pbLooksAhead(f) {
  const { pbAir: air, ai, opp: foe, b } = f;
  if (air.pass || pbTailOf(f)) return (air.isAhead = true);
  const due = (ai?.nextAttack ?? Infinity) - b.tick,
    isFree = due > PB_LOOKS.away || due < -PB_LOOKS.overdue; // (it does not wait all the while a strike that is due finds no opening)
  if (!air.isAhead) air.isAhead = isFree;
  else if (ai?.plan && due <= PB_LOOKS.back && !isFree && Math.hypot(foe.x - f.x, foe.y - f.y) < ai.plan.range[1] * 1.15)
    air.isAhead = false;
  return air.isAhead;
}

/** The direction one with wings turns to, the one it flies in, or to its foe; null for everyone else: they look at their foe always. */
function pbFliesTo(f) {
  if (!f.pbAir || f.action || !f.opp || !pbFlyingOf(f)?.facesAhead) return null;
  const trick = pbTrickOf(f);
  if (f.pbAir.roll || trick?.turn) return f.ang;
  if (trick) return Math.atan2(f.mvy, f.mvx);
  const isAhead = pbLooksAhead(f) && pbFlightSpeed(f) >= 0.6,
    to = isAhead ? Math.atan2(f.mvy, f.mvx) : Math.atan2(f.opp.y - f.y, f.opp.x - f.x);
  return f.ang + pbWithin(pbTurnTo(f.ang, to), PB_LOOKS.turns); // (the engine lets it turn by 0.22 a tick)
}

/**
 * One the player steers goes where the stick says, at once. While they let go it flies about the spot in a small figure of eight, or
 * darts to and fro over it, each in its own way (idles); one that has none hangs there.
 * @param {object} f
 * @param {number} walks px a tick
 * @returns {[number, number]} px a tick
 */
function pbIdlesOver(f, walks) {
  const { pbAir: air, b } = f,
    idles = air && !f.fly9 && f.status !== 'slp' && b.phase === 'fight' && pbFlyingOf(f)?.idles;
  if (!idles) return [0, 0];
  const { minX, maxX, minY, maxY } = b.bounds,
    wide = 10 + 0.5 * f.bodyH * idles.wide,
    inside = (at, low, high, room) => Math.max(low + room, Math.min(high - room, at));
  if (!air.spot || b.tick - air.spot.seen > 90 || Math.hypot(f.x - air.spot.x, f.y - air.spot.y) > 2 * wide)
    air.spot = {
      x: inside(f.x, minX, maxX, wide + 4),
      y: inside(f.y, minY, maxY, wide + 4),
      from: b.tick,
      way: Math.cos(f.ang) < 0 ? -1 : 1,
    };
  const { spot } = air;
  spot.seen = b.tick;
  const toSpot = (x, y, share, most) => {
    const [dx, dy] = [spot.x + x - f.x, spot.y + y - f.y],
      far = Math.hypot(dx, dy) || 1,
      speed = Math.min(most, far * share);
    return [(dx / far) * speed, (dy / far) * speed];
  };
  if (idles.darts) {
    const leg = Math.floor((b.tick - spot.from) / idles.darts);
    return toSpot(wide * Math.sin(leg * 2.4), 0.6 * wide * Math.cos(leg * 2.4), 0.3, 1.8 * walks);
  }
  const turns = (idles.pace * walks) / wide,
    at = (b.tick - spot.from) * turns,
    [x, y] = toSpot(spot.way * wide * Math.sin(at), 0.35 * wide * Math.sin(2 * at), 0.08, walks);
  return [spot.way * wide * turns * Math.cos(at) + x, 0.7 * wide * turns * Math.cos(2 * at) + y];
}

/** As it begins a shot it flies on a little, then hangs there or drifts round its foe the way it was flying (the engine's castDrift). */
function pbFliesOn(b, f) {
  const { pbAir: air, castDrift: drift, opp: foe } = f,
    way = pbFlyingOf(f);
  pbMovesOwnHeight(f);
  air.held = null;
  if (!way || f.fainted || f.scripted || f.underground || !f.actionIsMove || f.lastMove?.cat === 'phys') return;
  air.held = f.z;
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
  if (f.pbAir.pass) return 1;
  const gap = Math.hypot(f.opp.x - f.x, f.opp.y - f.y) - f.radius - f.opp.radius;
  return Math.max(0, Math.min(1, (gap - near) / (far - near)));
}

/** It climbs while its foe is far off, shoots from up there, and comes down to strike by hand or as its foe draws near: px over its cruise
 *  height. */
function pbHeightOfHunter(f) {
  const climb = Math.max(40, Math.min(85, 1.4 * f.bodyH));
  return climb * pbFarShare(f, 45, 130) * (0.85 + 0.15 * Math.sin(f.b.tick * 0.035 + pbPlaceOf(f) * 2));
}
/** It rises and sinks in long, gentle slopes. */
function pbHeightOfGlider(f) {
  return Math.max(28, Math.min(60, 0.9 * f.bodyH)) * pbFarShare(f, 45, 150) * (0.7 + 0.3 * Math.sin(f.b.tick * 0.017 + pbPlaceOf(f) * 2));
}
/** By leaps, a second each: up on quick beats, then a longer fall with its wings folded. */
function pbHeightOfSmallBird(f) {
  if (!f.action && pbStrikesSoon(f, 12)) return 0;
  const leap = ((f.b.tick + pbPlaceOf(f) * 23) % 56) / 56,
    up = leap < 0.4 ? leap / 0.4 : (1 - leap) / 0.6;
  return Math.max(12, 0.6 * f.bodyH) * up + 24 * pbFarShare(f, 40, 130);
}
/** On high as it stands in the air, lower as it sweeps. */
function pbHeightOfGreatBird(f) {
  return Math.max(36, Math.min(75, 0.6 * f.bodyH)) * pbFarShare(f, 45, 140) * (f.action || pbIsStanding(f) ? 1 : 0.45);
}
/** Level, whatever it does; up only once its foe is far off. */
function pbHeightOfJet(f) {
  return Math.max(24, Math.min(50, 0.7 * f.bodyH)) * pbFarShare(f, 45, 120);
}
/** Up and down all the time, by fits and starts. */
function pbHeightOfBat(f) {
  const at = f.b.tick + pbPlaceOf(f) * 37,
    flutters = 5 * Math.sin(at * 0.27) + 4 * Math.sin(at * 0.113 + 2);
  return flutters + (!f.action && pbStrikesSoon(f, 12) ? 0 : 20 * pbFarShare(f, 40, 130));
}
/** It bobs up with each beat of its wings, and wanders up and down besides. */
function pbHeightOfButterfly(f) {
  const at = f.b.tick + pbPlaceOf(f) * 37,
    bobs = Math.max(4, 0.16 * f.bodyH) * Math.abs(Math.sin(at * 0.12));
  return bobs + 7 * Math.sin(at * 0.031) + (!f.action && pbStrikesSoon(f, 12) ? 0 : 16 * pbFarShare(f, 40, 130));
}
/** Up and down in waves, in time with its curves, and up as its foe is far off. */
function pbHeightOfSerpent(f) {
  const waves = Math.max(7, Math.min(20, 0.22 * f.bodyH)) * Math.cos(pbWaveOfSerpent(f.b.tick + pbPlaceOf(f) * 37, f));
  return waves * (f.action ? 0.5 : 1) + (!f.action && pbStrikesSoon(f, 16) ? 0 : 34 * pbFarShare(f, 45, 140));
}
/** Up and down with its curves, higher as its foe is far off, and over the top in a somersault. */
function pbHeightOfPlayful(f) {
  const waves = Math.max(7, 0.3 * f.bodyH) * Math.sin((f.b.tick + pbPlaceOf(f) * 37) * 0.055),
    over = f.bodyH * Math.sin(Math.PI * (f.pbAir.roll || 0));
  return waves * (f.action ? 0.5 : 1) + over + (!f.action && pbStrikesSoon(f, 12) ? 0 : 24 * pbFarShare(f, 40, 130));
}
/** From one of three levels to another with every dart, and a slight bob. */
function pbHeightOfDarter(f) {
  const level = f.action || pbStrikesSoon(f, 12) ? 0 : (f.pbAir.level || 0) * Math.max(8, 0.35 * f.bodyH);
  return level + 1.5 * Math.sin(f.b.tick * 0.13 + pbPlaceOf(f) * 2);
}
/** Above its foe, looking down on it, and as good as still. */
function pbHeightOfSolemn(f) {
  if (!f.action && f.ai?.plan?.cat === 'phys' && pbStrikesSoon(f, 20)) return 0;
  return (
    Math.max(14, Math.min(36, 0.5 * f.bodyH)) * pbFarShare(f, 45, 130) + 0.03 * f.bodyH * Math.sin(f.b.tick * 0.035 + pbPlaceOf(f) * 2)
  );
}
/** On one of three levels: it goes to another where it stops. */
function pbHeightOfMachine(f) {
  return f.action || pbStrikesSoon(f, 20) ? 0 : (f.pbAir.level || 0) * Math.max(9, 0.35 * f.bodyH);
}
/** It rises and sinks, a breath of four seconds. */
function pbHeightOfDrifter(f) {
  return Math.max(8, 0.4 * f.bodyH) * (0.6 + Math.sin(f.b.tick * 0.026 + pbPlaceOf(f) * 2)) * (f.action ? 0.6 : 1);
}
/** Up with each stroke, sinking until the next. */
function pbHeightOfSwimmer(f) {
  const at = pbStrokeOf(f),
    up = at < 0.3 ? at / 0.3 : (1 - at) / 0.7;
  return Math.max(9, 0.35 * f.bodyH) * up * (f.action ? 0.6 : 1) + (!f.action && pbStrikesSoon(f, 12) ? 0 : 16 * pbFarShare(f, 45, 130));
}
/** Close over the ground as it glides; it rises where it lurks. */
function pbHeightOfGhost(f) {
  if (f.action || pbStrikesSoon(f, 12)) return 0;
  return pbFlightSpeed(f) < 0.5 ? Math.max(10, 0.35 * f.bodyH) : -0.4 * pbCruiseHeight(f);
}
/** A slow heave of its whole weight; it gives way a little as it sets off. */
function pbHeightOfGiant(f) {
  return f.bodyH * (0.05 * Math.sin(f.b.tick * 0.03 + pbPlaceOf(f) * 2) - 0.03 * Math.min(1, pbFlightSpeed(f)));
}

/** How high a floater or a flier hangs in the air when nothing else moves it, px. */
const pbCruiseHeight = (f) => (f.spec.hover ? f.spec.hover : pbFlightHeight(f));

/** @returns {{ z: number, isSlow: boolean }} px over the ground it makes for; isSlow: hardly, as a shot is on its way to it */
function pbHeightAimedAt(f, way) {
  const { b, opp: foe } = f,
    cruise = pbCruiseHeight(f) * (pbIsWorn(f) ? PB_WORN.height : 1);
  if (f.status === 'slp') return { z: cruise * PB_ASLEEP_HEIGHT, isSlow: false };
  if (b.phase !== 'fight' || !foe || foe.hidden || f.stagger > 0) return { z: cruise, isSlow: false };
  // To strike by hand it comes down on its foe, body to body
  if (pbStrikesByHand(f)) {
    const level = Math.max(2, foe.z + (foe.bodyH - f.bodyH) / 2);
    return { z: Math.hypot(foe.x - f.x, foe.y - f.y) < 90 ? Math.min(cruise, level) : cruise, isSlow: false };
  }
  const isAimedAt = !!foe.action && foe.actionIsMove && foe.opp === f,
    tail = pbTailOf(f),
    over = tail ? pbTailHeight(f, tail) : (isAimedAt && foe.lastMove?.cat === 'phys') || (way.passes && pbDives(f)) ? 0 : way.height(f);
  const z = Math.max(2, cruise + Math.min(over, Math.max(0, f.y - b.bounds.minY))); // (not up over the stands)
  return { z: pbTouchOf(f)?.height?.(f, z) ?? z, isSlow: isAimedAt };
}

/** Many shots and status moves set their user on the ground at once (Rain Dance, Origin Pulse), as they were drawn for one that walks: one
 *  in the air stays up there. A move that knows of fliers says so (hoverTarget). */
function pbKeepsItsHeight(f) {
  const { held } = f.pbAir;
  if (held != null && f.airborne && f.hoverTarget == null && !f.scripted && !f.hidden && !(f.vz > 0) && held - f.z > PB_SET_DOWN)
    f.z = held;
}

/**
 * After its tick: the moves that strike with the body (Body Slam, Earthquake) set their user on the ground from one tick to the next as well,
 * and there they need it. One in the air falls that far instead, faster and faster, 100 px in 10 ticks. Its move knows nothing of it: it
 * finds its user where it put it (pbMovesOwnHeight), so it strikes when and where it did.
 * pbAir.down: { from: px, ticks, over: px it is higher now than its move has it }; pbAir.last: { x, y, z, vz } a tick ago, by its move;
 * pbAir.isOwn: whether its move had its own height back in this tick.
 */
function pbComesDown(f) {
  const { pbAir: air } = f;
  if (!air) return;
  const { last, isOwn } = air,
    { x, y, z } = f,
    fell = last && isOwn ? last.z - z : 0,
    isSet = fell > PB_SET_DOWN && last.vz > -PB_SET_DOWN / 2; // (not in the midst of a dive)
  Object.assign(air, { last: { x, y, z, vz: -fell }, isOwn: false });
  if (f.hidden || !isOwn) air.down = null; // (without its move it goes on from where it is)
  else if (isSet && Math.hypot(x - last.x, y - last.y) < PB_CARRIED) air.down = { from: fell + (air.down?.over || 0), ticks: 0 };
  const { down } = air;
  if (!down) return;
  down.over = Math.max(0, down.from - ++down.ticks ** 2);
  f.z = z + down.over;
  if (!f.action) air.z = f.z; // (its move is over: it flies on from there)
  if (!f.action || !down.over) air.down = null;
}

/** Before its move goes on: its height as the move left it. */
function pbMovesOwnHeight(f) {
  const { pbAir: air } = f;
  if (air.down) f.z = air.last.z;
  air.isOwn = true;
}

/**
 * Once a tick, whatever it does: its height (pbAir.z, which the engine's own physics follows), and how its body leans.
 * pbAir: z, vz: px, px a tick; vx, vy: px a tick, its flight; heading: radians, null as it hangs; lean: radians, clockwise.
 * @param {object} f
 * @param {number} ticks how much of a tick (in slow motion, a part of one)
 */
function pbFlightStep(f, ticks) {
  const way = f.spec.soar && !f.fainted ? PB_FLYING.greatBird : pbFlyingOf(f); // (Reshiram, Zekrom)
  pbStrikeStep(f);
  if (!way) {
    f.pbAir = null;
    if (!(f.falling || f.fainted || f.frozen > 0)) f.pbFall = null;
    else if (f.pbFall) pbFallStep(f, ticks);
    else pbFallBegins(f);
    pbPoseStep(f, ticks);
    return;
  }
  f.pbFall = null;
  // (from the ground, on wings, it leaps: situations.js)
  f.pbAir ||= { z: f.z, vz: 0, vx: 0, vy: 0, heading: null, lean: 0, leapt: f.flies && !way.steady && f.z < 3 ? 0 : null };
  pbKeepsItsHeight(f);
  const { pbAir: air } = f,
    { z, isSlow } = pbHeightAimedAt(f, way),
    trick = pbTrickOf(f), // (80-lively-pace)
    was = air.z;
  if (f.fly9 || f.spec.soar)
    Object.assign(air, { z: f.z, vz: (f.z - air.z) / ticks }); // (the engine flies them: it only leans)
  else if (f.hoverTarget != null || f.scripted || f.vz > 0 || Math.abs(f.z - air.z) > PB_CARRIED)
    Object.assign(air, { z: f.z, vz: 0 }); // (a move or a scene has it in hand)
  else if (trick) f.z = Object.assign(air, { z: trick.z, vz: (trick.z - air.z) / ticks }).z;
  else if (way.steady) air.z += pbWithin(z - air.z, way.steady * ticks);
  else {
    const { pull, keeps } = air.pass || pbTailOf(f) || (way.passes && pbDives(f)) ? PB_PASS : way;
    air.vz = (air.vz + (z - air.z) * pull * ticks) * Math.pow(keeps, ticks);
    if (isSlow) air.vz = pbWithin(air.vz, Math.max(0.4, 0.03 * (Math.abs(z - air.z) - PB_CARRIED))); // (from high up it comes down all the same)
    air.z = Math.max(0, air.z + air.vz * ticks);
  }
  if (way.steady) air.vz = air.z - was;
  if (air.leapt !== null) pbLeapStep(f, air, way, ticks);
  if (air.drop) pbDropStep(f, air, ticks);
  if (way.rolls && !pbTouchOf(f)?.isLow) pbRollStep(f, air, ticks);
  if (way.passes && !f.fly9 && !f.spec.soar) pbPassStep(f, air); // (those the engine flies itself)
  if (f.action) air.isAhead = false;
  else if (!trick?.turn) Object.assign(air, { vx: f.mvx, vy: f.mvy }); // (in a loop it leans as it did before)
  pbLeanStep(f, air, way, ticks);
  pbShedStep(f, air);
  pbPoseStep(f, ticks);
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
  if (isGliding && (pbIsWorn(f) || vz > 0.2 || (vz > -0.2 && pbFlightSpeed(f) < 0.8))) return at < beats ? beats : 0;
  if (vz < -0.9 && !isGliding) return at < glides ? glides : glidesAgain;
  return at;
}

function pbLeanStep(f, air, way, ticks) {
  const { leans, puffs } = way;
  if (!leans) return;
  const isFree = !(f.spec.soar && f.z < 4) && !(f.stagger > 0) && !f.scripted && !(f.action && !f.actionIsMove),
    speed = isFree ? Math.hypot(air.vx, air.vy) : 0,
    sway = f.scripted || f.status === 'slp' ? 0 : (leans.sway || 0) * Math.sin(f.b.tick * (leans.bank ? 0.09 : 0.041) + pbPlaceOf(f) * 2),
    glides = isFree && !f.action ? Math.min(1, speed / (1.2 * pbWalks(f))) : 0,
    soon = (share) => 1 - Math.pow(1 - share, ticks);
  let lean = 0;
  if (leans.bank) {
    // One with wings, seen from the side, pitches, from the front or behind it banks: in between, some of both
    const heading = speed > 0.6 ? Math.atan2(air.vy, air.vx) : null,
      turn = heading === null || air.heading === null ? 0 : pbTurnTo(air.heading, heading) / ticks,
      pitch = isFree ? pbWithin(Math.atan2(air.vz, Math.max(1, speed)) * 0.8, leans.pitch) - leans.ahead * Math.min(1, speed / 3) : 0,
      turns = (air.turns = (air.turns || 0) + (turn - (air.turns || 0)) * soon(0.1)), // (over a while: it does not rock with every little swerve)
      bank = (leans.bank * turns) / (Math.abs(turns) + 0.02); // (birds bank a good deal even in a wide circle)
    air.heading = heading;
    lean = -Math.cos(f.ang) * pitch - Math.sin(f.ang) * bank + sway;
    pbStreamStep(f, air, isFree && !f.action ? speed : 0, ticks);
  } else {
    // Everyone else leans the way it goes, and one on the wind sways
    lean = f.scripted ? 0 : pbWithin((air.vx + f.kvx) * leans.ahead, leans.most) + sway;
    if (puffs && glides > 0.8 && f.b.tick % 5 === 0) pbCloudOff(f, speed);
  }
  air.lean += (lean - air.lean) * soon(leans.soon);
  air.trails = !!leans.trails;
  if (way.fades) air.fade = (air.fade || 0) + ((pbIsOneOf(f, way.fades) ? 0.35 * glides : 0) - (air.fade || 0)) * soon(0.08);
  if (way.pulses) air.pulse = pbIsOneOf(f, way.pulses) && !f.scripted ? pbPulseAt(pbStrokeOf(f)) : 0;
}
/** How a jellyfish draws together for a stroke, then spreads, of its width and height. */
const pbPulseAt = (at) => (at < 0.25 ? 0.12 * Math.sin((Math.PI * at) / 0.25) : -0.07 * Math.sin((Math.PI * (at - 0.25)) / 0.75));

/**
 * Now and then one that is playful turns a somersault, over backwards, while nobody attacks; once an attack begins it is over quickly.
 * pbAir.roll: how far it is through it, 0 to 1 (0: it does not); rolls: which way, 1 or -1; rollsAt: the tick of the next, or later.
 */
function pbRollStep(f, air, ticks) {
  const { b, opp: foe } = f,
    isFree = !f.action && !(f.stagger > 0) && !f.scripted && b.phase === 'fight',
    ahead = Math.cos(f.ang);
  if (air.roll) air.roll = air.roll < 1 ? air.roll + ((isFree ? 1 : 3) * ticks) / PB_ROLL.lasts : 0;
  else if (b.tick >= (air.rollsAt ??= b.tick + PB_ROLL.rests / 2)) {
    if (!isFree || foe?.action || pbStrikesSoon(f, PB_ROLL.lasts) || Math.abs(ahead) < 0.7 || pbFlightSpeed(f) < 1) return;
    Object.assign(air, { roll: 1e-3, rolls: -Math.sign(ahead), rollsAt: b.tick + PB_ROLL.rests });
  }
}

/**
 * Wind off the tips of its wings, a line behind each that bends the way it has flown. pbAir.streams: how strong it is, 0 to 1; lines: for
 * each wing where its tip was, tick by tick, and how far from the body (`off`, eased: the beats of its wings would make a zigzag of it).
 * @param {number} speed px a tick; 0 while it is not free to fly
 */
function pbStreamStep(f, air, speed, ticks) {
  if (pbTouchOf(f)?.sheds) return; // (too swift for the eye, it leaves a blur instead: touches.js)
  const isFast =
      speed > 0 &&
      (air.pass || pbTailOf(f) || air.vz < -PB_STREAMS.dive || (pbFlightPace(f) >= PB_STREAMS.swift && speed >= 0.9 * pbWalks(f))),
    { tick } = f.b;
  air.streams = Math.max(0, Math.min(1, (air.streams || 0) + ((isFast ? 1 : -1) * ticks) / PB_STREAMS.grows));
  if (!air.streams || tick === air.streamsAt) return;
  if (!air.lines || air.lines.isOver) pbStreamLines(f, air);
  air.streamsAt = tick;
  const body = [f.x, f.y - f.z];
  pbWingTips(f).forEach((tip, i) => {
    if (!tip) return;
    const line = air.lines[i],
      was = line.at(-1)?.tick === tick - 1 ? line.at(-1) : null,
      off = was ? was.off.map((from, k) => from + (tip[k] - from) * 0.2) : tip,
      [x, y] = body.map((at, k) => at + off[k]),
      flew = was && Math.atan2(body[1] - was.body[1], body[0] - was.body[0]),
      // Not where it was set down elsewhere, nor where the tip only changes sides as it turns round: that would be a kink
      isWhole = was && Math.hypot(x - was.x, y - was.y) < 30 && Math.abs(pbTurnTo(flew, Math.atan2(y - was.y, x - was.x))) < 1;
    line.push({ x, y, body, off, tick, strength: air.streams, from: isWhole ? [was.x, was.y] : null });
  });
}

/** Both lines as one drawing, behind its body, until the last of the wind is gone. (Drawn, not particles: 2.5D strews those about.) */
function pbStreamLines(f, air) {
  const { b, bodyH } = f,
    lines = (air.lines = [[], []]),
    ageOf = (point) => (b.tick - point.tick) / PB_STREAMS.lasts;
  b.visual({
    layer: 'depth',
    owner: 'arena',
    y: () => f.y - 1,
    update() {
      for (const line of lines) while (line.length && ageOf(line[0]) >= 1) line.shift();
      lines.isOver = !lines[0].length && !lines[1].length;
      return lines.isOver;
    },
    draw(ctx) {
      ctx.save();
      ctx.lineCap = 'round';
      for (const point of lines.flat()) {
        const left = 1 - ageOf(point);
        if (!point.from || left <= 0) continue;
        ctx.strokeStyle = `rgba(${232 + 23 * left},${244 + 11 * left},255,${0.8 * left * point.strength})`;
        ctx.lineWidth = (0.4 + 0.6 * left) * (1.1 + 0.018 * bodyH);
        ctx.beginPath();
        ctx.moveTo(...point.from);
        ctx.lineTo(point.x, point.y);
        ctx.stroke();
      }
      ctx.restore();
    },
  });
}

const pbTipsOfSheets = new WeakMap();
/** @returns {([number, number] | null)[]} the tips of its right and its left wing as it is drawn now, px from where it is; null: out of sight */
function pbWingTips(f) {
  const { a, i, r, sx, sy } = io(f),
    row = r < a.rows ? r : 0,
    key = row * 1000 + i;
  if (!pbTipsOfSheets.has(a.sheet)) pbTipsOfSheets.set(a.sheet, new Map());
  const frames = pbTipsOfSheets.get(a.sheet);
  if (!frames.has(key)) {
    const { w, h } = a,
      ctx = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true }),
      feet = a.shad?.[row]?.[i]?.centroid || { x: w / 2, y: h * 0.75 };
    ctx.drawImage(a.sheet, i * w, row * h, w, h, 0, 0, w, h);
    const tips = pbTipsOn(ctx.getImageData(0, 0, w, h).data, w, h, row, a.offs?.[row]?.[i]?.head).map(
      (tip) => tip && [tip[0] - feet.x, tip[1] - feet.y],
    );
    frames.set(key, tips);
  }
  return frames.get(key).map((tip) => tip && [tip[0] * sx, tip[1] * sy]);
}

/**
 * The tips of the right and the left wing on one frame: the furthest points of its upper half to both sides (below are its feet and its
 * tail). From the side only the wing on the far side shows, as the highest point behind the middle.
 * @param {Uint8ClampedArray} px RGBA
 * @param {number} row the direction it looks in: 0 towards us, 2 to the right, 4 away, 6 to the left
 * @param {{ x: number, y: number }} [head]
 */
function pbTipsOn(px, w, h, row, head) {
  const body = [];
  for (let i = 0; i < w * h; i++) if (px[i * 4 + 3] > 200) body.push([i % w, Math.floor(i / w)]);
  const [cx, cy] = [0, 1].map((k) => body.reduce((sum, at) => sum + at[k], 0) / body.length),
    upper = body.filter(([, y]) => y <= cy + (row === 4 ? 0.12 * h : 0)),
    furthest = (worth) => {
      const tip = upper.reduce((best, at) => (best && worth(...best) >= worth(...at) ? best : at), null);
      return tip && head && Math.hypot(tip[0] - head.x, tip[1] - head.y) < PB_STREAMS.head ? null : tip;
    };
  if (row % 4 === 2) {
    const ahead = row === 2 ? 1 : -1,
      far = furthest((x, y) => cy - y - 0.6 * Math.max(0, (x - cx) * ahead));
    return row === 2 ? [null, far] : [far, null];
  }
  const right = row >= 3 && row <= 5 ? 1 : -1;
  return [right, -right].map((side) => furthest((x, y) => side * (x - cx) + (row % 4 ? 0.5 : 0.1) * (cy - y)));
}

/** A tuft of the cloud it rides on, left behind. */
function pbCloudOff(f, speed) {
  const { b, x, y, z, bodyH, pbAir: air } = f,
    aside = bodyH * 0.12 * Math.sin(b.tick * 1.9);
  b.fx.add({
    x: x - (air.vx / speed) * bodyH * 0.3 - (air.vy / speed) * aside,
    y: y - z - bodyH * 0.12 - (air.vy / speed) * bodyH * 0.15 + (air.vx / speed) * aside,
    vx: air.vx * 0.35,
    vy: air.vy * 0.35 - 0.1,
    drag: 0.04,
    life: 30,
    size: 0.15 * bodyH,
    size1: 0.05 * bodyH,
    stops: v0.steam,
    shape: 'pxpuff',
    add: false,
    layer: 'ground',
  });
}

/** Turns the canvas about the middle of a leaning body, for its sprite (`tilt` turns it about its feet, and is the moves' own), and fades
 *  it; pbLeanOut puts both back. */
function pbLeanInto(f, ctx) {
  const { roll = 0, rolls, trails, pulse = 0, ...air } = f.pbAir || {},
    { turn = 0, wide = 1, high = 1, aside = 0, up = 0, ...pose } = f.pbPose || {},
    lean = (air.lean || 0) + turn,
    fade = Math.max(air.fade || 0, pose.fade || 0);
  f.pbIsLeaning =
    (Math.abs(lean) > 0.02 || roll > 0 || pulse !== 0 || fade > 0.02 || wide * high !== 1 || aside !== 0 || up !== 0) && !(f.sink > 0);
  if (!f.pbIsLeaning) return;
  const [x, y] = [Math.round(f.x), Math.round(f.y - f.z - f.bodyH / 2)];
  f.pbAlpha = f.alpha;
  f.alpha *= 1 - fade;
  ctx.save();
  ctx.translate(x + aside, y - up);
  if (trails) ctx.transform(1, 0, -lean, 1, 0, 0);
  else ctx.rotate(lean + (roll && rolls * 2 * Math.PI * Math.min(1, roll * roll * (3 - 2 * roll))));
  ctx.scale((1 - pulse) * wide, (1 + pulse) * high);
  ctx.translate(-x, -y);
}
function pbLeanOut(f, ctx) {
  if (f.pbIsLeaning) {
    ctx.restore();
    f.alpha = f.pbAlpha;
  }
  f.pbIsLeaning = false;
}
