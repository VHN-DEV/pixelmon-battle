// Engine patch 87-corviknight-moves: Corviknight's other moves are the engine's own playing, acted out in the poses of the Smash sheet
// (pbPkActing, patch 56, says how the table is read).

/** The poses it stands in: it comes down to the ground for them. */
const PB_CK_STANDS = new Set(['BeakCannon', 'RamRush', 'LowPerch', 'BeakJab', 'BeakRise', 'LowBeak', 'SteelRise', 'SkyBeat', 'GustBeat', 'RingBurst']);

/** @type {Object<number, PbPkPart>} */
const PB_CK_FLIES = { 0: ['Sprint', 0, 5, 2, true] }, PB_CK_COMES_BACK = { 0: ['BarrelRoll', 5, 9, 4] }, PB_CK_IS_SPENT = { 0: ['LowPerch', 0, 1, 14] };
const PB_CK_WRAPS_UP = { 0: ['VisorDown', 0, 4, 5] }, PB_CK_BEATS = { 0: ['SkyBeat', 1, 3, 4] }, PB_CK_OPENS = { 0: ['SkyBeat', 2, 3, 7] };
const PB_CK_REARS = { 0: ['BeakCannon', 0, 2, 8] }, PB_CK_CRIES = { 0: ['BeakCannon', 4, 5, 4, true] };
const PB_CK_BRACES = { 0: ['BarrelRoll', 5, 7, 6] }, PB_CK_PECKS = { 0: ['BeakJab', 3, 5, 3] };

const PB_CK_ACTS = {
  // flying into the target
  'Double-Edge': [PB_CK_BRACES, { 0: ['BraveDive', 1, 1], 9: ['BraveDive', 2, 4, 8] }, PB_CK_FLIES],
  Facade: [PB_CK_BRACES, { 0: ['BraveDive', 1, 1] }, PB_CK_COMES_BACK],
  'Giga Impact': [{ 0: ['RamRush', 0, 3, 11] }, { 0: ['RamRush', 4, 6, 2, true], 14: ['RamRush', 7, 8, 9] }, PB_CK_IS_SPENT],
  'U-turn': [PB_CK_BRACES, { 0: ['BraveDive', 1, 1] }, { 0: ['BarrelRoll', 1, 4, 2, true], 16: ['Sprint', 0, 5, 2, true] }],
  Retaliate: [PB_CK_IS_SPENT, PB_CK_FLIES, { 0: ['WingCross', 2, 4, 3] }, { 0: ['WingSlash', 2, 5, 3], 14: ['BarrelRoll', 5, 9, 4] }],
  Payback: { Charge: PB_CK_WRAPS_UP, Hop: [PB_CK_FLIES, PB_CK_COMES_BACK], Attack: { 0: ['WingCross', 2, 5, 3] } },
  Revenge: [{ 0: ['VisorDown', 0, 3, 4] }, null, null, null, PB_CK_FLIES, { 0: ['WingCross', 2, 4, 2] }, null, { 0: ['WingSlash', 2, 5, 2] }, null, PB_CK_COMES_BACK],
  // from above
  'Body Slam': [{ 0: ['BarrelRoll', 5, 6, 5], 10: ['Sprint', 0, 5, 3, true], 28: ['BraveDive', 1, 1], 39: ['LaidLow', 0, 0], 58: ['LaidLow', 1, 2, 8] }, { 0: ['BraveDive', 2, 4, 6] }],
  'Heavy Slam': [{ 0: ['BarrelRoll', 5, 6, 5], 12: ['Sprint', 0, 5, 3, true], 28: ['VisorDown', 2, 4, 5] }, { 0: ['LaidLow', 1, 2, 8] }],
  Fly: [{ 0: ['TakeOff', 0, 1, 6] }, { 0: ['TakeOff', 2, 4, 4], 12: ['Sprint', 0, 5, 3, true] }, { 0: ['DrillDown', 1, 5, 2, true] }, { 0: ['DrillDown', 7, 9, 8] }, PB_CK_FLIES],
  'Sky Attack': [{ 0: ['VisorDown', 0, 3, 7], 30: ['TakeOff', 3, 4, 5], 42: ['Sprint', 0, 5, 3, true], 74: ['DrillDown', 1, 5, 2, true] }, { 0: ['DrillDown', 7, 9, 6], 20: ['Sprint', 0, 5, 2, true] }],
  // blows up close
  'Fury Attack': { Hover: [{ 0: ['BeakJab', 0, 1, 7] }, { 0: ['BeakJab', 1, 2, 2] }], Attack: PB_CK_PECKS },
  'Metal Claw': [{ 0: ['SteelRise', 0, 2, 5] }, { 0: ['SteelRise', 3, 3] }, { 0: ['SteelRise', 4, 6, 7] }],
  'Rock Smash': [{ 0: ['BeakRise', 0, 3, 8] }, { 0: ['LowBeak', 1, 3, 5] }, null],
  // from afar
  'Hyper Beam': [{ 0: ['BeakCannon', 0, 2, 14], 78: ['BeakCannon', 3, 3] }, PB_CK_CRIES, PB_CK_IS_SPENT],
  'Metal Sound': [{ 0: ['BeakCannon', 0, 3, 5] }, PB_CK_CRIES, null],
  Swift: [{ 0: ['WingSlash', 0, 2, 4] }, { 0: ['WingSlash', 3, 5, 6] }],
  // the wind of its wings
  Tailwind: [{ 0: ['SkyBeat', 2, 3, 5] }, PB_CK_BEATS, PB_CK_BEATS, PB_CK_BEATS],
  Defog: [{ 0: ['SkyBeat', 2, 3, 7] }, { 0: ['GustBeat', 1, 2, 2], 3: ['SkyBeat', 1, 3, 4], 17: ['SkyBeat', 1, 3, 4], 31: ['GustBeat', 4, 5, 6] }, PB_CK_FLIES],
  'Rain Dance': [{ 0: ['SkyBeat', 1, 3, 9] }, { 0: ['GustBeat', 0, 5, 5, true] }, PB_CK_OPENS],
  'Sunny Day': [{ 0: ['SkyBeat', 1, 3, 9] }],
  // no blow
  Agility: [{ 0: ['BarrelRoll', 5, 7, 5], 14: ['Sprint', 0, 5, 2, true] }], // (by ticks: patch 30 acts out its opening)
  'Bulk Up': { Hop: { 0: ['GustBeat', 5, 5] }, Attack: [{ 0: ['GustBeat', 3, 3], 7: ['GustBeat', 4, 4], 14: ['GustBeat', 3, 3], 18: ['GustBeat', 4, 4], 25: ['GustBeat', 1, 2, 5] }] },
  Curse: [PB_CK_WRAPS_UP, PB_CK_OPENS],
  'Fake Tears': [{ 0: ['Bowed', 0, 1, 7, true] }, null],
  'Focus Energy': [PB_CK_REARS],
  'Iron Defense': [PB_CK_WRAPS_UP],
  'Light Screen': [PB_CK_WRAPS_UP],
  'Nasty Plot': [{ 0: ['Bowed', 0, 1, 7, true] }, PB_CK_OPENS],
  Protect: [{ 0: ['VisorDown', 0, 4, 3] }],
  Reflect: [PB_CK_WRAPS_UP],
  Roost: [{ 0: ['LowPerch', 0, 1, 10] }],
  'Scary Face': [{ 0: ['RingBurst', 1, 2, 5] }, { 0: ['RingBurst', 0, 0] }],
}; // prettier-ignore

/** The wind of a beat of its wings. */
const pbCkBeat = (b, user) => {
  pbTfWindRing(b, user, 0.8);
  pbCkSweep(b, user);
};
const pbCkLands = (b, user) => pbCkDust(b, user, 1.3);

/** What the sheet's effects add to them, by the tick. */
const PB_CK_ADDS = {
  Tailwind: { 16: pbCkBeat, 29: pbCkBeat, 42: pbCkBeat },
  Defog: { 22: pbCkBeat, 36: pbCkBeat, 50: pbCkBeat },
  Fly: { 14: pbCkLands, 90: pbCkLands },
  'Sky Attack': { 31: pbCkLands, 88: pbCkLands },
  'Rain Dance': { 42: (b, user) => pbCkSweep(b, user) },
};

/** The move `name` acted out as the tables say, on the ground where the pose stands there. */
function pbCkActing(name) {
  const acts = PB_CK_ACTS[name], acted = pbDcActing(acts, PB_CK_ADDS[name], pbBzHasPoses(acts));
  function* look(b, user, ...rest) {
    for (const tick of acted(b, user, ...rest)) {
      if (PB_CK_STANDS.has(user.anim)) pbCkAlights(user);
      yield tick;
    }
  }
  look.pbOwnSize = false;
  return look;
}
for (const name of Object.keys(PB_CK_ACTS)) PB_CK_LOOKS[name] = pbCkActing(name);
