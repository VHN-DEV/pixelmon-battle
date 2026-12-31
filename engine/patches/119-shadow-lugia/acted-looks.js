// Engine patch 119-shadow-lugia: moves of both Lugias, the engine's own playing, acted out in the poses of the Shadow Lugia sheet (pbPkActing,
// patch 56, says how the table is read): seen from the front, its wings beat, fold before it and are flung open; and it darts, wings laid
// back. Before, the engine had it charge a shot, hop or turn about for them.

/** @type {Object<number, PbPkPart>} */
const PB_SL_BEATS = { 0: ['FrontBeat', 0, 9, 2, true] }, PB_SL_FOLDS = { 0: ['WingsBurst', 0, 1, 4], 8: ['WingsBurst', 2, 3, 10, true] }, PB_SL_FLINGS = { 0: ['WingsBurst', 5, 7, 5], 18: ['WingsBurst', 8, 8] }; // prettier-ignore
const PB_SL_DARTS = { 0: ['DartFlight', 0, 0] },
  PB_SL_GLIDES = { 0: ['Glide', 0, 5, 3, true] };

const PB_SL_ACTS = {
  // a light flutter of its wings raises storms
  Tailwind: [PB_SL_FOLDS, PB_SL_FLINGS, PB_SL_FLINGS, PB_SL_FLINGS],
  Defog: [PB_SL_FOLDS, PB_SL_BEATS, PB_SL_BEATS],
  'Rain Dance': [PB_SL_BEATS, PB_SL_FLINGS, PB_SL_BEATS, PB_SL_BEATS],
  Hail: [PB_SL_BEATS, PB_SL_FLINGS],
  Sandstorm: [PB_SL_BEATS, PB_SL_BEATS],
  // its wings before it
  Protect: [PB_SL_FOLDS],
  'Light Screen': [{ ...PB_SL_FOLDS, 34: ['WingsBurst', 5, 7, 5], 52: ['WingsBurst', 8, 8] }],
  'Calm Mind': [PB_SL_FOLDS, PB_SL_FLINGS],
  Recover: [PB_SL_FOLDS, PB_SL_FLINGS],
  // and flung open, glaring
  'Scary Face': [PB_SL_FOLDS, PB_SL_FLINGS],
  // flying into the target
  'Double-Edge': [PB_SL_BEATS, { ...PB_SL_DARTS, 14: PB_SL_GLIDES[0] }, PB_SL_GLIDES],
  'Take Down': [PB_SL_FOLDS, PB_SL_DARTS, PB_SL_DARTS, PB_SL_DARTS, null, PB_SL_GLIDES],
  'Giga Impact': [PB_SL_FOLDS, { ...PB_SL_DARTS, 14: PB_SL_GLIDES[0] }],
  'Sky Attack': [{ ...PB_SL_FOLDS, 40: ['FrontBeat', 0, 9, 2, true], 70: PB_SL_GLIDES[0] }, PB_SL_GLIDES],
}; // prettier-ignore
for (const [name, acts] of Object.entries(PB_SL_ACTS)) PB_LS_LOOKS[name] = pbPkActing(acts, pbBzHasPoses(acts));
