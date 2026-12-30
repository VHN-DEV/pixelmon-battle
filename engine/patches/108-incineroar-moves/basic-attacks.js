// Engine patch 108-incineroar-moves: Incineroar's basic attacks, the close combat its sheet draws (when it strikes, dashes in and dodges:
// patch 24-basic-attacks): a wrestler's fists, open hands, knees and feet, a headbutt, an elbow and a leap that lands on its fists. It
// dodges rolled up in a ball, and runs in with its arms out. A foe whose blow it catches (patch 96-brawlers) it throws in a suplex.

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_INC_STRIKES = [
  { anim: 'ClubPunch', type: 'normal', power: 30, hits: [[1, 1, 2]] },
  { anim: 'StepPunch', type: 'normal', power: 30, hits: [[3, 1, 2.4]], push: true },
  { anim: 'ClawJab', type: 'dark', power: 30, hits: [[2, 1, 2]] },
  { anim: 'SpunKick', type: 'fighting', power: 30, hits: [[1, 1, 2.4]], push: true },
  { anim: 'RisingHook', type: 'fighting', power: 40, hits: [[2, 1, 2.4]], up: true },
  { anim: 'SwingsUp', type: 'dark', power: 40, hits: [[4, 1, 2.4]], up: true },
  { anim: 'HeadSmash', type: 'normal', power: 40, hits: [[3, 1, 2.6]], push: true },
  { anim: 'FlipKick', type: 'fighting', power: 40, hits: [[2, 1, 2.4]], up: true },
  { anim: 'LowSweep', type: 'fighting', power: 30, hits: [[2, 1, 2.2]] },
  { anim: 'StampDown', type: 'fighting', power: 40, hits: [[3, 1, 2.2]] },
  { anim: 'DropKick', type: 'fighting', power: 40, hits: [[3, 1, 3]], push: true },
  { anim: 'KneeKick', type: 'fighting', power: 40, hits: [[2, 0.5, 0.6], [4, 0.5, 2.4]] },
  { anim: 'HeelKick', type: 'fighting', power: 40, hits: [[2, 1, 2.6]] },
  { anim: 'FlyingKick', type: 'fighting', power: 40, hits: [[2, 1, 2.8]], push: true },
  { anim: 'ElbowDrop', type: 'fighting', power: 40, hits: [[5, 1, 2.2]] },
  { anim: 'LariatTurn', type: 'dark', power: 40, hits: [[1, 0.5, 0.6], [3, 0.5, 2.8]], push: true },
  { anim: 'PalmSlam', type: 'dark', power: 40, hits: [[3, 1, 2.2]] },
  { anim: 'LeapSlam', type: 'fighting', power: 40, hits: [[5, 1, 2.4]] },
  { anim: 'LungeGrab', type: 'dark', power: 30, hits: [[2, 1, 2]] },
]; // prettier-ignore

/** It has the foe before it by the waist: it bends over backwards with it, and drives it into the ground behind it. */
function* pbIncSuplex(b, f, foe, way) {
  const LIFTS = 24, LANDS = 6, apart = (f.radius + foe.radius) * 0.9, turns = Math.cos(way) < 0 ? 1 : -1; // prettier-ignore
  const { durations } = f.anim_('Suplex');
  try {
    f.face(way);
    for (let t = 1; t <= LIFTS; t++) {
      if (foe.fainted || foe.hidden) return;
      const u = (t / LIFTS) ** 1.5, a = Math.PI * u; // prettier-ignore
      pbZrHold(f, 'Suplex', Math.min(LANDS - 1, Math.floor(u * LANDS)));
      foe.x = f.x + Math.cos(way) * Math.cos(a) * apart;
      foe.y = f.y + Math.sin(way) * Math.cos(a) * apart * 0.55;
      nI(foe, Math.sin(a) * f.bodyH * 0.8);
      foe.tilt = turns * a;
      foe.stagger = Math.max(foe.stagger, 8);
      if (t % 3 === 0) foe.afterimage([255, 240, 220], 8);
      yield;
    }
    foe.tilt = 0;
    b.sfx('quake', 0.5, foe.x, 1.2);
    b.decals.crack(foe.x, foe.y + 1, 12 * f.scale, way);
    b.hit(f, foe, pbThrowBlow(f, foe), { frac: 1, kb: 8, kbAng: way + Math.PI, hitstop: 7, shake: 0.6, fx: 'spark', launch: 3.2 });
    for (let n = LANDS; n < durations.length; n++) {
      pbZrHold(f, 'Suplex', n);
      yield* pbWaits(durations[n]);
    }
    pbTfRest(f);
  } finally {
    foe.tilt = 0;
    f.freezeFrame = null;
  }
}

PB_BASIC_ATTACKS['0727'] = {
  strikes: PB_INC_STRIKES,
  reach: 34,
  quick: { dodge: 'TumbleBall', 'dash-in': 'RingRun', chase: 'RingRun' },
  throws: pbIncSuplex,
};
