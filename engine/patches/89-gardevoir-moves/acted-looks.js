// Engine patch 89-gardevoir-moves: Gardevoir's other moves are the engine's own playing, acted out in the poses of the Smash sheet
// (pbPkActing, patch 56, says how the table is read).

/** @type {Object<number, PbPkPart>} */
const PB_GV_GLIDES = { 0: ['GlideRun', 0, 1, 4, true] }, PB_GV_FOLDS_ARMS = { 0: ['FoldedArms', 0, 3, 8, true] }, PB_GV_TWIRLS = { 0: ['GownTwirl', 0, 3, 4, true] }, PB_GV_CURTSIES = { 0: ['Curtsy', 0, 3, 6] }; // prettier-ignore
const PB_GV_IS_SPENT = { 0: ['WornOut', 1, 1], 46: ['WornOut', 2, 3, 9] }, PB_GV_STARES = { 0: ['MindGaze', 0, 1, 6], 12: ['MindGaze', 2, 3, 9, true] };
const PB_GV_DRAWS_BACK = { 0: ['OrbThrow', 0, 1, 12] }, PB_GV_THROWS = { 0: ['OrbThrow', 2, 5, 4] }, PB_GV_AIMS = { 0: ['BeamCast', 0, 2, 9] }, PB_GV_FIRES = { 0: ['BeamCast', 3, 4, 6, true] }; // prettier-ignore
const PB_GV_THINKS = { 0: ['MindThrow', 0, 2, 7] }, PB_GV_FLINGS = { 0: ['MindThrow', 3, 4, 3] }, PB_GV_LIFTS_ARMS = { 0: ['ArmsWide', 0, 3, 6] }, PB_GV_CALLS = { 0: ['ArmsWide', 3, 5, 5] }; // prettier-ignore

const PB_GV_ACTS = {
  // out of its hands
  'Aura Sphere': [PB_GV_DRAWS_BACK, PB_GV_THROWS],
  'Energy Ball': [PB_GV_DRAWS_BACK, PB_GV_THROWS],
  'Focus Blast': [PB_GV_DRAWS_BACK, PB_GV_THROWS],
  'Shadow Ball': [PB_GV_DRAWS_BACK, PB_GV_THROWS],
  Toxic: [PB_GV_DRAWS_BACK, PB_GV_THROWS],
  'Hyper Beam': [{ 0: ['FistsUp', 0, 1, 10, true], 56: ['BeamCast', 0, 2, 9] }, PB_GV_FIRES, PB_GV_IS_SPENT],
  'Charge Beam': [{ 0: ['BeamCast', 0, 0] }, PB_GV_AIMS, PB_GV_FIRES, PB_GV_FIRES, PB_GV_FIRES],
  'Signal Beam': [PB_GV_AIMS, PB_GV_FIRES],
  'Icy Wind': [PB_GV_AIMS, PB_GV_FIRES],
  'Mystical Fire': [PB_GV_FOLDS_ARMS, PB_GV_LIFTS_ARMS, PB_GV_AIMS, PB_GV_FIRES],
  'Thunder Wave': [{ 0: ['StarPoint', 0, 3, 4] }, { 0: ['StarPoint', 4, 6, 6] }],
  'Shock Wave': [{ 0: ['StarPoint', 3, 4, 4] }],
  Swift: [{ 0: ['StarPoint', 0, 3, 3] }, { 0: ['StarPoint', 4, 6, 8] }],
  'Will-O-Wisp': [{ 0: ['ArmsWide', 0, 5, 7] }],
  'Grass Knot': [{ 0: ['KneelPush', 0, 0] }, { 0: ['KneelPush', 1, 1] }, { 0: ['KneelPush', 2, 3, 6] }],
  // out of its mind
  Psychic: [PB_GV_THINKS, PB_GV_FLINGS],
  'Expanding Force': [PB_GV_THINKS, PB_GV_FLINGS],
  'Dream Eater': [PB_GV_STARES, { 0: ['MindThrow', 2, 4, 5] }],
  'Confuse Ray': [PB_GV_STARES],
  'Night Shade': [PB_GV_STARES],
  'Destiny Bond': [PB_GV_FOLDS_ARMS, PB_GV_STARES],
  'Trick Room': [PB_GV_STARES, { 0: ['MindGaze', 2, 3, 9, true] }, PB_GV_CALLS],
  'Pain Split': [{ 0: ['Reeling', 3, 3] }, { 0: ['MindThrow', 2, 4, 6] }],
  'Psychic Terrain': [PB_GV_TWIRLS, PB_GV_CALLS],
  'Misty Terrain': [PB_GV_TWIRLS, PB_GV_CALLS],
  // its voice and its manners
  'Hyper Voice': [PB_GV_LIFTS_ARMS, { 0: ['FistsUp', 0, 1, 6, true] }],
  Sing: [PB_GV_FOLDS_ARMS],
  'Draining Kiss': [PB_GV_TWIRLS, { 0: ['GlidePush', 0, 2, 5] }, PB_GV_TWIRLS],
  Charm: [PB_GV_TWIRLS, PB_GV_CURTSIES],
  Encore: [PB_GV_CURTSIES],
  Torment: [{ 0: ['Poise', 0, 2, 7] }, { 0: ['ArmSweep', 0, 3, 4] }],
  // it rushes in
  Headbutt: [PB_GV_GLIDES, PB_GV_GLIDES, PB_GV_GLIDES, { 0: ['GlidePush', 1, 2, 4] }, { 0: ['GownLeap', 4, 7, 5] }],
  'Zen Headbutt': [{ 0: ['MindGaze', 0, 2, 9] }, { 0: ['GlidePush', 0, 2, 5] }],
  Facade: [PB_GV_GLIDES, { 0: ['GownKick', 0, 5, 2] }, PB_GV_GLIDES],
  'Knock Off': [{ 0: ['OverSweep', 0, 0] }, PB_GV_GLIDES, { 0: ['ArmSweep', 0, 3, 4] }],
  'Body Slam': { Walk: PB_GV_GLIDES, Attack: { 0: ['GownLeap', 1, 7, 6] } },
  'Double-Edge': [{ 0: ['LongStep', 0, 1, 7], 14: ['GlideRun', 0, 1, 3, true] }, { 0: ['GlidePush', 0, 2, 6] }],
  'Giga Impact': [{ 0: ['FistsUp', 0, 1, 7, true], 28: ['GlideRun', 0, 1, 3, true] }, { 0: ['GlidePush', 0, 2, 6] }, PB_GV_IS_SPENT],
  'Triple Axel': [{ 0: ['GownLeap', 0, 1, 3] }, { 0: ['GownSpin', 0, 8, 2, true] }, { 0: ['GownSpin', 3, 8, 2, true] }, { 0: ['GownKick', 2, 5, 6] }],
  'Shadow Sneak': [{ 0: ['KneelPush', 0, 0] }, { 0: ['HookPunch', 2, 3, 4] }],
  'Double Team': [{ 0: ['FadeOut', 0, 3, 3], 12: ['FadeIn', 0, 3, 3], 24: ['GlideRun', 0, 1, 4, true] }],
  // no blow
  Protect: [{ 0: ['GuardArm', 0, 2, 5] }],
  Reflect: [{ 0: ['ArmsWide', 0, 4, 6] }],
  'Light Screen': [{ 0: ['GuardArm', 0, 2, 5] }],
  'Calm Mind': [PB_GV_FOLDS_ARMS],
  'Rain Dance': [PB_GV_TWIRLS, PB_GV_CALLS, { 0: ['ArmsWide', 4, 7, 6] }],
  'Sunny Day': [{ 0: ['GownTwirl', 0, 3, 5, true], 40: ['ArmsWide', 2, 5, 6] }],
  Wish: [PB_GV_FOLDS_ARMS, PB_GV_LIFTS_ARMS, PB_GV_CURTSIES],
  'Healing Wish': [PB_GV_FOLDS_ARMS, PB_GV_TWIRLS, { 0: ['FistsUp', 0, 1, 8, true] }, { 0: ['Reeling', 0, 3, 4] }, { 0: ['WornOut', 1, 1], 5: ['WornOut', 0, 0] }],
}; // prettier-ignore

for (const [name, acts] of Object.entries(PB_GV_ACTS)) PB_GV_LOOKS[name] = pbDcActing(acts, {}, pbBzHasPoses(acts));
