// Engine patch 116-machamp-moves: Machamp's basic attacks, the close combat its sheets draw (when it strikes, dashes in and dodges: patch
// 24-basic-attacks): its four fists, the edge of its hand, its feet, its shoulder and its whole weight. It dodges rolled up in a ball, and
// runs in. A foe whose blow it catches (patch 96-brawlers) it lifts over its head and throws down behind it.

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_MH_STRIKES = [
  { anim: 'OneTwo', type: 'fighting', power: 40, hits: [[2, 0.4, 0.4], [5, 0.6, 2.2]] },
  { anim: 'LeapPunch', type: 'normal', power: 40, hits: [[2, 1, 2.6]], push: true },
  { anim: 'LeanKick', type: 'fighting', power: 40, hits: [[3, 1, 3]], push: true },
  { anim: 'StepPunch', type: 'fighting', power: 40, hits: [[4, 1, 2.6]], push: true },
  { anim: 'HopKick', type: 'fighting', power: 40, hits: [[2, 1, 2.6]] },
  { anim: 'RisingFist', type: 'fighting', power: 40, hits: [[1, 1, 2.2]], up: true },
  { anim: 'DiveSlam', type: 'normal', power: 40, hits: [[3, 1, 2.4]] },
  { anim: 'LowSpin', type: 'fighting', power: 30, hits: [[1, 1, 2]] },
  { anim: 'FootStamp', type: 'fighting', power: 40, hits: [[2, 1, 2.2]] },
  { anim: 'LeapChop', type: 'fighting', power: 40, hits: [[2, 1, 2.4]], up: true },
  { anim: 'ShoulderRam', type: 'normal', power: 40, hits: [[3, 1, 3]], push: true },
  { anim: 'HandChop', type: 'fighting', power: 40, hits: [[3, 1, 2.2]] },
  { anim: 'Straight', type: 'normal', power: 30, hits: [[3, 1, 2.4]] },
  { anim: 'WideHook', type: 'fighting', power: 40, hits: [[4, 1, 2.6]] },
]; // prettier-ignore

/** It has the foe before it: it lifts it over its head, and throws it down behind it. */
function* pbMhThrowsBack(b, f, foe, way) {
  const LIFTS = 14, THROWS = 10, side = Math.cos(way) < 0 ? -1 : 1, high = pbMhReach(f), apart = (f.radius + foe.radius) * 1.1, from = { x: foe.x, y: foe.y }; // prettier-ignore
  try {
    f.face(way);
    b.sfx('nm3mach_swell', 0.7, f.x, 0.95);
    for (let i = 1; i <= LIFTS + THROWS; i++) {
      if (foe.fainted || foe.hidden) return;
      const u = pbNyEase(Math.min(1, i / LIFTS)), down = Math.max(0, (i - LIFTS) / THROWS); // prettier-ignore
      pbZrHold(f, down ? 'ThrowsDown' : 'Hoists', down ? 0 : Math.min(2, Math.floor(i / 5)));
      if (i === LIFTS) b.sfx('nm3mach_throw', 0.9, f.x, 1);
      pbMhCarries(b, foe, pbLmLerp(from.x, f.x, u) - side * apart * down, pbLmLerp(from.y, f.y + 0.5, u), high * u * (1 - down * down), -side * (1.4 * u + 1.8 * down));
      yield;
    }
    foe.tilt = 0;
    b.sfx('quake', 0.5, foe.x, 1.2);
    b.decals.crack(foe.x, foe.y + 1, 12 * f.scale, way);
    b.hit(f, foe, pbThrowBlow(f, foe), { frac: 1, kb: 8, kbAng: way + Math.PI, hitstop: 7, shake: 0.6, fx: 'spark', launch: 3.2 });
    for (let n = 1; n < 4; n++) {
      pbZrHold(f, 'ThrowsDown', n);
      yield* pbWaits(6);
    }
    pbTfRest(f);
  } finally {
    foe.tilt = 0;
    f.freezeFrame = null;
  }
} // prettier-ignore

PB_BASIC_ATTACKS['0068'] = {
  strikes: PB_MH_STRIKES,
  reach: 36,
  quick: { dodge: 'RollsUp', 'dash-in': 'Sprints', chase: 'Sprints' },
  throws: pbMhThrowsBack,
};
