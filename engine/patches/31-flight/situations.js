// Engine patch 31-flight: what befalls one in the air, each in the way of its kind (docs/battle/ke-hoach-bay.md, 7): how it slips past a
// shot, reels from a blow, tumbles out of the air or sinks as it faints, takes off, comes out of its ball, and flies when it is worn out.
// The engine had one look for all: a rock to and fro, a stop, a straight drop, a lift.
// Looks only: how far and how long a dodge goes, the 2.5 s on foot and the blows stay the engine's. One that faints may fall more slowly.

/**
 * dodges: how it looks as it dodges (a function), null: it slides, upright.
 * reels: from a blow it swings to and fro, radians at first, beats: ticks a swing takes, dies: ticks until a third is left of it (a third
 *   of a swing for those with wings: thrown over once, they catch themselves; more, and they seem to stagger through the air); or shakes:
 *   it rattles, px for one 30 px tall.
 * falls: as it is knocked down or faints: turns over, times at most (tips over a little, if there is no time for it), or tips: only
 *   so far, radians; rocks from side to side like a leaf, radians; circles, of its height;
 *   lasts: ticks at least, as it faints; waits: ticks it hangs there first, its power gone; deflates, fades: how much; thuds: it lands heavily.
 */
var PB_SITUATIONS = {
  hunter: { dodges: pbDodgeOnEdge, reels: { swings: 0.4, beats: 34, dies: 11 }, falls: { turns: 2, circles: 0.3, lasts: 36 } },
  glider: { dodges: pbDodgeOnEdge, reels: { swings: 0.35, beats: 42, dies: 14 }, falls: { turns: 1, circles: 0.4, lasts: 42 } },
  smallBird: { dodges: pbDodgeOnEdge, reels: { swings: 0.45, beats: 26, dies: 9 }, falls: { turns: 2, circles: 0.35, lasts: 34 } },
  greatBird: {
    dodges: pbDodgeOnEdge,
    reels: { swings: 0.26, beats: 52, dies: 17 },
    falls: { tips: 0.7, circles: 0.15, lasts: 46, thuds: true },
  },
  jet: { dodges: pbDodgeInRoll, reels: { swings: 0.35, beats: 28, dies: 9 }, falls: { turns: 2, circles: 0.2, lasts: 32 } },
  bat: { dodges: pbDodgeInZigzag, reels: { swings: 0.45, beats: 20, dies: 7 }, falls: { turns: 2, circles: 0.25, lasts: 34 } },
  butterfly: { dodges: pbDodgeInFlutter, reels: { swings: 0.45, beats: 24, dies: 9 }, falls: { rocks: 0.6, circles: 0.35, lasts: 56 } },
  serpent: { dodges: pbDodgeInWave, reels: { swings: 0.22, beats: 44, dies: 24 }, falls: { tips: 0.45, lasts: 46, thuds: true } },
  darter: { dodges: null, reels: { swings: 0.4, beats: 18, dies: 7 }, falls: { turns: 2, circles: 0.2, lasts: 30 } },
  machine: { dodges: null, reels: { shakes: 3.4, dies: 14 }, falls: { waits: 12, thuds: true } },
  solemn: { dodges: null, reels: { swings: 0.26, beats: 40, dies: 20 }, falls: { rocks: 0.16, lasts: 44 } },
  playful: { dodges: pbDodgeHeadOver, reels: { swings: 0.45, beats: 30, dies: 10 }, falls: { turns: 1, circles: 0.2, lasts: 40 } },
  drifter: {
    dodges: pbDodgeOnWind,
    reels: { swings: 0.75, beats: 56, dies: 42 },
    falls: { rocks: 0.35, circles: 0.4, lasts: 58, deflates: 0.24 },
  },
  swimmer: { dodges: pbDodgeOnStroke, reels: { swings: 0.5, beats: 50, dies: 34 }, falls: { rocks: 0.3, circles: 0.2, lasts: 56 } },
  ghost: { dodges: pbDodgeUnseen, reels: { swings: 0.35, beats: 36, dies: 20, fades: 0.6 }, falls: { rocks: 0.2, lasts: 60, fades: 0.55 } },
  giant: { dodges: pbDodgeOnWind, reels: { swings: 0.13, beats: 52, dies: 26 }, falls: { rocks: 0.12, lasts: 40, thuds: true } },
  cloudRider: { dodges: pbDodgeOnWind, reels: { swings: 0.3, beats: 42, dies: 14 }, falls: { rocks: 0.35, lasts: 36, thuds: true } },
};

/** Worn out, by paralysis or with little HP left, it flies lower, at this share of its height, and unsteadily: radians. */
const PB_WORN = { below: 0.2, height: 0.65, wavers: 0.13 };
/** A floater asleep hangs this low, of its height. */
const PB_ASLEEP_HEIGHT = 0.35;
/** One with wings crouches, then leaps into the air, ticks. */
const PB_LEAP = { crouches: 6, lasts: 26 };

const pbSituationOf = (f) => PB_SITUATIONS[f.spec.soar ? 'greatBird' : pbFlightStyleOf(f.spec.dex)];
const pbIsWorn = (f) => f.status === 'par' || f.hp < PB_WORN.below * f.maxHp;

/** What a situation adds to the look of its body, for a tick: turn: radians, clockwise; wide, high: times; aside, up: px; fade: 0 to 1. */
function pbPoseStep(f, ticks) {
  const pose = { turn: 0, wide: 1, high: 1, aside: 0, up: 0, fade: 0 },
    way = pbSituationOf(f);
  f.pbPose = null;
  if (!way || f.frozen > 0) return;
  if (f.pbDodge && f.b.tick - f.pbDodge.tick < 2) pbDodgePose(f, pose, way);
  const trick = pbTrickOf(f);
  if (trick) pbTrickPose(f, pose, trick);
  if (f.pbRock) pbRockPose(f, pose, way.reels, ticks);
  if (f.pbFall) pbFallPose(f, pose, way.falls);
  if (f.pbThinUntil > f.b.tick) pose.fade = Math.max(pose.fade, (0.5 * (f.pbThinUntil - f.b.tick)) / 70); // (touches.js: gas, blown off)
  const crouched = f.pbAir?.leapt - (pbTouchOf(f)?.runsUp || 0);
  if (crouched > 0 && crouched < PB_LEAP.crouches) {
    const low = 0.2 * Math.sin((Math.PI * crouched) / PB_LEAP.crouches);
    pose.high -= low;
    pose.wide += low * 0.6;
  }
  if (f.pbAir && !f.scripted && !f.action && f.status !== 'slp' && pbIsWorn(f))
    pose.turn += PB_WORN.wavers * (Math.sin(f.b.tick * 0.11 + pbPlaceOf(f)) + 0.5 * Math.sin(f.b.tick * 0.29));
  f.pbPose = pose;
}

// ---- dodging

/** The engine's dash, each tick (edits.js). at: how far through it, 0 to 1; ang: which way it goes, radians. */
function pbDodgeLook(f, at, ang) {
  f.pbDodge = { at, ang, tick: f.b.tick };
}
/** In a chase through the air (80-lively-pace): head over heels in a loop, over backwards; or reared up to stop, its wings spread wide. */
function pbTrickPose(f, pose, { turn = 0, rears = 0 }) {
  const side = Math.sign(Math.cos(f.ang)) || 1;
  pose.turn -= side * turn + 0.7 * Math.cos(f.ang) * rears;
  pose.wide += 0.14 * rears;
  pose.high += 0.08 * rears;
}
function pbDodgePose(f, pose, way) {
  const { at, ang } = f.pbDodge,
    foe = f.opp,
    side = Math.cos(ang) < 0 ? -1 : 1,
    swell = Math.sin(Math.PI * at);
  // Straight at its foe, or back from it, it only leans that way
  if (foe && Math.abs(Math.sin(ang - Math.atan2(foe.y - f.y, foe.x - f.x))) < 0.5) pose.turn += 0.25 * Math.cos(ang) * swell;
  else way.dodges?.(f, pose, at, side, swell);
}
/** Turned about the line it looks along, by a share of a quarter turn: seen from the side it gets lower, from the front narrower. */
function pbShowEdge(f, pose, share) {
  const isAside = Math.abs(Math.cos(f.ang));
  pose.high *= 1 - share * isAside;
  pose.wide *= 1 - share * (1 - isAside);
}
/** Birds bank until they stand on the tip of a wing: from the front they turn, from the side they get flat. */
function pbDodgeOnEdge(f, pose, at, side, swell) {
  pose.turn += (0.15 + 0.65 * Math.abs(Math.sin(f.ang))) * side * swell;
  pbShowEdge(f, pose, 0.45 * swell);
}
/** Jets roll right round. */
function pbDodgeInRoll(f, pose, at, side, swell) {
  pose.turn += 0.3 * side * swell;
  pbShowEdge(f, pose, 0.65 * Math.abs(Math.sin(2 * Math.PI * at)));
}
/** Bats jink up, down and up again. */
function pbDodgeInZigzag(f, pose, at, side) {
  const jink = Math.sin(3 * Math.PI * at);
  pose.up += 0.3 * f.bodyH * jink;
  pose.turn += 0.5 * side * jink;
}
function pbDodgeInFlutter(f, pose, at, side, swell) {
  pose.up += 0.35 * f.bodyH * swell;
  pose.turn += 0.4 * side * Math.sin(4 * Math.PI * at);
}
function pbDodgeInWave(f, pose, at, side) {
  pose.turn += 0.28 * side * Math.sin(2 * Math.PI * at);
}
function pbDodgeHeadOver(f, pose, at, side) {
  pose.turn += 2 * Math.PI * side * at * at * (3 - 2 * at);
}
/** The wind of the blow pushes them out of the way: a balloon swings, a giant barely leans, on a cloud it trails. */
function pbDodgeOnWind(f, pose, at, side, swell) {
  pose.turn += Math.min(0.6, 18 / f.bodyH) * side * swell;
}
function pbDodgeOnStroke(f, pose, at, side, swell) {
  pose.turn += 0.4 * side * swell;
  pose.wide *= 1 - 0.22 * Math.sin(2 * Math.PI * at);
  pose.high *= 1 + 0.22 * Math.sin(2 * Math.PI * at);
}
/** Ghosts are all but gone while it goes through them. */
function pbDodgeUnseen(f, pose, at, side, swell) {
  pose.fade = Math.max(pose.fade, 0.75 * swell);
}

// ---- reeling

/** A blow has hit it (edits.js). A beam hits every few ticks: those hardly count, and never start over a harder one; nor does any while it
 *  is still thrown over by the last one, or a row of blows would jerk it to and fro. */
function pbRocks(f, { frac = 1, stream, kbAng = 0, fx }) {
  if (!f.pbAir || f.frozen > 0) return;
  const hard = (stream ? 0.3 : 1) * Math.min(1, 0.5 + frac) * pbBlownAbout(f, { fx, kbAng }),
    { reels } = pbSituationOf(f),
    left = f.pbRock ? f.pbRock.hard * Math.exp(-f.pbRock.at / reels.dies) : 0;
  if (left >= hard || f.pbRock?.at < (reels.beats || 0) / 2) return;
  f.pbRock = { at: 0, hard, side: Math.cos(kbAng) < 0 ? -1 : 1 };
  f.pbAir.vz -= Math.min(1.6, 0.035 * f.bodyH) * hard; // (it drops a little, and catches itself)
}
function pbRockPose(f, pose, { swings, shakes, beats, dies, fades }, ticks) {
  const reel = f.pbRock,
    left = reel.hard * Math.exp(-reel.at / dies);
  if (swings) pose.turn += reel.side * swings * left * Math.sin((2 * Math.PI * reel.at) / beats);
  if (shakes) pose.aside += ((shakes * f.bodyH) / 30) * left * Math.sin(reel.at * 2.4);
  if (fades) pose.fade = Math.max(pose.fade, fades * left * Math.abs(Math.sin(reel.at * 0.5)));
  if ((reel.at += ticks) > 4 * dies || f.pbFall) f.pbRock = null;
}

// ---- falling

/** Out of the air all at once, knocked down, frozen or fainted. pbFall: from: px, how high it was; at: ticks; side: 1 or -1. (Gengar and
 *  others that walk float only over the water of a field, and have no way of their own.) */
function pbFallBegins(f) {
  const { z } = f;
  f.pbFall = z > 3 && pbSituationOf(f) ? { from: z, at: 0, side: f.kvx < 0 || (f.kvx === 0 && f.side) ? -1 : 1, hasLanded: false } : null;
}
/** Each tick of its fall, before the engine moves it: one that has fainted goes down no faster than its kind does. */
function pbFallStep(f, ticks) {
  const { pbFall: fall } = f;
  fall.at += ticks;
  if (!f.fainted || fall.hasLanded) return;
  const { waits = 0, lasts } = pbSituationOf(f).falls;
  if (fall.at < waits) f.vz = Math.max(0, f.vz);
  else if (lasts) f.vz = Math.max(-fall.from / lasts, f.vz);
}
function pbFallPose(f, pose, { turns = 0, tips = 0.9, rocks, circles = 0, waits = 0, lasts, deflates = 0, fades = 0, thuds }) {
  const { b, pbFall: fall } = f;
  if (fall.hasLanded) return;
  if (f.z <= 0 && fall.at > 1) {
    fall.hasLanded = true;
    // (the engine raises dust only under a fast one)
    if (f.fainted) {
      Q0(b, f.x, f.y, thuds ? 12 : 4, thuds ? 1.8 : 1.1);
      b.sfx('land', thuds ? 0.8 : 0.4, f.x);
      if (thuds) b.shakeAdd(Math.min(0.5, f.bodyH / 120));
    }
    return;
  }
  const { side, from } = fall,
    gone = Math.max(0, Math.min(1, 1 - f.z / from)),
    takes = f.fainted && lasts ? lasts : Math.sqrt((2 * from) / 0.3),
    whole = Math.min(turns, Math.floor(takes / 14)); // (no faster than a turn in 14 ticks)
  if (rocks) pose.turn += side * rocks * Math.sin(4 * Math.PI * gone);
  else if (!waits) pose.turn += side * (whole ? 2 * Math.PI * whole * gone : tips * Math.sin(Math.PI * gone));
  if (fall.at < waits && f.fainted) pose.aside += 1.5 * Math.sin(fall.at * 2.4);
  if (f.fainted) {
    pose.aside += side * circles * f.bodyH * (1 - gone) * Math.sin(3 * Math.PI * gone);
    pose.high *= 1 - deflates * Math.sin(Math.PI * gone);
    pose.fade = Math.max(pose.fade, fades * Math.sin(Math.PI * gone));
  }
}

// ---- taking off

/** One with wings gathers itself on the ground, or runs up first, then leaps up on hard beats of its wings; air.leapt: ticks since it
 *  began. */
function pbLeapStep(f, air, way, ticks) {
  const was = air.leapt,
    runs = pbTouchOf(f)?.runsUp || 0,
    leaps = runs + PB_LEAP.crouches;
  air.leapt = was + ticks < runs + PB_LEAP.lasts ? was + ticks : null;
  if (was < leaps) {
    Object.assign(air, { z: 0, vz: 0 });
    f.z = 0;
    if (was < runs && f.b.tick % 5 === 0) Q0(f.b, f.x, f.y, 2, 1.1);
    if (air.leapt < leaps) return;
    air.vz = (1.1 * pbCruiseHeight(f) * (1 - way.keeps)) / way.keeps;
    Q0(f.b, f.x, f.y, 6, 1.5);
  }
  f.z = air.z; // (the engine would ease it up, like a lift)
}

/** Whether it is still running up to take off. */
const pbRunsUp = ({ spec, pbAir: air }) => !!air && air.leapt !== null && air.leapt < (pbTouchOf({ spec })?.runsUp || 0);

/** Out of its ball it is in the air at once (patch 37): one that flies, unless it was knocked down or is asleep, and one that floats. */
function pbTakesWing(f) {
  if (f.spec.hover) f.z = f.spec.hover;
  if (!f.flies || pbTouchOf(f)?.runsUp || f.status === 'slp' || f.frozen > 0 || f.b.tick < (f.pbUpAt || 0)) return;
  Object.assign(f, { flying: true, falling: false, flyT: f.b.rng.int(...PB_FLY_TICKS), z: pbFlightHeight(f), pbWings: 0 });
}
