// Engine patch 117-reuniclus-moves: Reuniclus's basic attacks, the close combat its sheet draws (when it strikes, dashes in and dodges:
// patch 24-basic-attacks): its long arms of jelly, one or both, swung, clapped together or shot out. It dodges rolled up in a ball. A foe whose
// blow it catches (patch 96-brawlers) it slams into the ground behind it.

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_RC_STRIKES = [
  { anim: 'LongJab', type: 'normal', power: 30, hits: [[1, 1, 2]] },
  { anim: 'LowJab', type: 'normal', power: 30, hits: [[3, 1, 2]] },
  { anim: 'OverSwing', type: 'fighting', power: 30, hits: [[3, 1, 2.2]] },
  { anim: 'ClapOver', type: 'normal', power: 30, hits: [[2, 1, 2]] },
  { anim: 'Windmill', type: 'fighting', power: 40, hits: [[3, 0.3, 0.5], [4, 0.3, 0.5], [5, 0.4, 2.4]] },
  { anim: 'RisingFist', type: 'fighting', power: 40, hits: [[3, 1, 2.4]], up: true },
  { anim: 'TwoArmSlam', type: 'fighting', power: 40, hits: [[3, 1, 2.2]] },
  { anim: 'TwinFists', type: 'fighting', power: 40, hits: [[4, 1, 2.8]], push: true },
  { anim: 'StarPunch', type: 'normal', power: 40, hits: [[4, 1, 2.6]], push: true },
  { anim: 'RocketFist', type: 'fighting', power: 40, hits: [[1, 1, 3]], push: true },
]; // prettier-ignore

/** It has the foe before it by an arm, and slams it down behind it. */
function* pbRcThrows(b, f, foe, way) {
  try {
    f.face(way);
    if (foe.fainted || foe.hidden) return;
    yield* pbRcSlams(b, f, foe, way, 1);
    b.hit(f, foe, pbThrowBlow(f, foe), { frac: 1, kb: 8, kbAng: way + Math.PI, hitstop: 7, shake: 0.6, fx: 'spark', launch: 3.2 });
    yield* pbRcHoldsDown(f, 1, 3);
    pbTfRest(f);
  } finally {
    foe.tilt = 0;
    f.freezeFrame = null;
  }
}

PB_BASIC_ATTACKS['0579'] = {
  strikes: PB_RC_STRIKES,
  reach: 42,
  quick: { dodge: 'RollsOver', 'dash-in': 'FloatDash', chase: 'FloatRun' },
  throws: pbRcThrows,
};
