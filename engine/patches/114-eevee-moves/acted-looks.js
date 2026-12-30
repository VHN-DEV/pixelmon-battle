// Engine patch 114-eevee-moves: Eevee's other moves are the engine's own playing, acted out in the poses of the Smash sheet (pbPkActing,
// patch 56, says how the table is read).

/** @type {Object<number, PbPkPart>} */
const PB_EV_DUCKS = { 0: ['Ducks', 0, 1, 6, true] }, PB_EV_RAMS = { 0: ['BrowRam', 3, 6, 5] }; // prettier-ignore

const PB_EV_ACTS = {
  Bite: [PB_EV_DUCKS, { 0: ['Leaps', 1, 3, 5] }, { 0: ['Frenzy', 1, 8, 3, true] }, { 0: ['Leaps', 1, 4, 5] }],
  'Body Slam': [{ 0: ['Ducks', 0, 1, 6], 12: ['Leaps', 1, 3, 6], 31: ['FlatDrop', 1, 1], 40: ['FlatDrop', 2, 5, 9] }],
  'Double-Edge': [PB_EV_DUCKS, { 0: ['BrowRam', 2, 2], 9: ['BrowRam', 3, 6, 8] }],
  Tackle: [PB_EV_DUCKS, { 0: ['BrowRam', 1, 2, 4] }, PB_EV_RAMS],
  'Quick Attack': [{ 0: ['Ducks', 0, 1, 5], 10: ['Charges', 0, 2, 2, true] }, { 0: ['Charges', 0, 2, 2, true] }, PB_EV_RAMS],
  'Iron Tail': [PB_EV_DUCKS, { 0: ['Scampers', 0, 5, 2, true], 9: ['SteelTail', 0, 3, 3], 20: ['SteelTail', 4, 8, 6] }],
  Dig: [{ 0: ['Leaps', 1, 3, 5] }, { 0: ['DigsIn', 1, 3, 4] }, { 0: ['DigsOut', 0, 3, 8] }],
  'Shadow Ball': [{ 0: ['LowShot', 0, 0] }, { 0: ['LowShot', 1, 2, 7] }],
  'Hyper Voice': [{ 0: ['Shouts', 0, 0], 34: ['Shouts', 1, 4, 5, true] }, { 0: ['Shouts', 0, 0] }],
  'Double Team': [{ 0: ['Scampers', 0, 5, 2, true] }],
  Protect: [{ 0: ['Huddles', 0, 1, 10, true] }],
  'Calm Mind': [{ 0: ['SitsUp', 0, 1, 10, true] }],
  'Sand Attack': [PB_EV_DUCKS],
}; // prettier-ignore

for (const name in PB_EV_ACTS) PB_EV_LOOKS[name] = pbZrActing(PB_EV_ACTS[name], undefined, '');

/** Dig, and what bursts out of the ground with it. */
const pbEvDigs = PB_EV_LOOKS.Dig;
PB_EV_LOOKS.Dig = function* (b, user, target, move, helpers) {
  const run = pbEvDigs(b, user, target, move, helpers);
  let isOut = false;
  try {
    while (!run.next().done) {
      if (!isOut && user.anim === 'DigsOut') pbEvComesUp(b, user);
      isOut ||= user.anim === 'DigsOut';
      yield;
    }
  } finally {
    run.return();
  }
};
PB_EV_LOOKS.Dig.pbOwnSize = false;
