// Engine patch 65-garchomp-moves: Garchomp's other moves are the engine's own playing, acted out in the poses of the Smash sheet
// (pbPkActing, patch 56, says how the table is read), some with the sheet's effects added.

/** @type {Object<number, PbPkPart>} */
const PB_GC_CROUCHES = { 0: ['LowCrouch', 0, 1, 5] }, PB_GC_SPRINTS = { 0: ['Sprint', 0, 5, 2, true] }, PB_GC_STANDS_UP = { 0: ['Landing', 0, 3, 5] }, PB_GC_IS_SPENT = { 0: ['Spent', 0, 1, 12, true] }; // prettier-ignore
const PB_GC_INHALES = { 0: ['Bellow', 0, 3, 7] }, PB_GC_BREATHES = { 0: ['Bellow', 4, 7, 4, true] }, PB_GC_GUARDS = { 0: ['FinGuard', 0, 1, 8, true] }, PB_GC_CLAWS_UP = { 0: ['BladesUp', 0, 2, 5] }, PB_GC_CLAWS_DOWN = { 0: ['BladesUp', 3, 4, 6] }; // prettier-ignore
const PB_GC_THRASHES = [{ 0: ['ForeClaw', 0, 4, 1] }, { 0: ['BackClaw', 0, 6, 1] }, { 0: ['SpinFins', 0, 5, 1] }];
const PB_GC_BITES = [{ 0: ['HeadThrust', 0, 1, 6] }, PB_GC_SPRINTS, { 0: ['HeadThrust', 1, 4, 3], 14: ['Landing', 1, 3, 5] }];

const PB_GC_ACTS = {
  // its claws
  Slash: [{ 0: ['FinCleave', 0, 0] }, { 0: ['FinCleave', 1, 2, 4] }, PB_GC_SPRINTS, { 0: ['FinCleave', 3, 3] }, { 0: ['FinCleave', 4, 4] }, { 0: ['FinCleave', 5, 5] }, { 0: ['FinCleave', 5, 8, 6] }],
  Cut: [{ 0: ['ForeClaw', 0, 0] }, PB_GC_SPRINTS, { 0: ['BackClaw', 0, 1, 5] }, { 0: ['BackClaw', 1, 6, 5] }],
  'Metal Claw': [{ 0: ['BackClaw', 0, 1, 8] }, PB_GC_SPRINTS, { 0: ['BackClaw', 2, 6, 4] }],
  'Shadow Claw': [{ 0: ['BackClaw', 0, 1, 14] }, { 0: ['BackClaw', 1, 6, 3] }, { 0: ['Landing', 2, 3, 6] }],
  'Fury Cutter': [PB_GC_SPRINTS, { 0: ['ForeClaw', 0, 0] }, { 0: ['ForeClaw', 1, 4, 2] }, { 0: ['BackClaw', 1, 1] }, { 0: ['BackClaw', 2, 6, 3] }, PB_GC_STANDS_UP],
  'Poison Jab': [{ 0: ['ClawCatch', 0, 0] }, { 0: ['ClawCatch', 2, 6, 3] }, { 0: ['Landing', 2, 3, 5] }],
  'Brick Break': [{ 0: ['FinCleave', 0, 1, 11] }, { 0: ['FinCleave', 2, 3, 9] }, { 0: ['FinCleave', 4, 8, 4] }],
  Liquidation: [{ 0: ['FinCleave', 0, 1, 8] }, { 0: ['FinCleave', 2, 4, 2] }, { 0: ['FinCleave', 5, 8, 5] }],
  'Aerial Ace': [{ 0: ['BackGlide', 0, 1, 6] }, { 0: ['Sprint', 0, 5, 2], 8: ['FinCleave', 3, 8, 4] }],
  'Rock Smash': [{ 0: ['HornSwing', 0, 1, 9] }, { 0: ['HornSwing', 2, 2] }, { 0: ['HornSwing', 3, 5, 4] }, { 0: ['HornSwing', 5, 8, 5] }],
  'Rock Climb': [{ 0: ['LowCrouch', 0, 1, 8] }, { 0: ['ForeClaw', 0, 4, 3, true] }, { 0: ['BackClaw', 0, 1, 3] }, { 0: ['FinCleave', 2, 2] }, { 0: ['FinCleave', 3, 3] }, { 0: ['FinCleave', 4, 4] }, { 0: ['FinCleave', 5, 8, 4] }],
  Strength: [PB_GC_CROUCHES, PB_GC_SPRINTS, { 0: ['ClawCatch', 0, 3, 2] }, PB_GC_CLAWS_UP, PB_GC_CLAWS_DOWN, PB_GC_STANDS_UP],
  Swift: [{ 0: ['BackClaw', 0, 1, 6] }, { 0: ['BackClaw', 2, 6, 4], 20: ['ForeClaw', 0, 4, 4], 40: ['Landing', 1, 3, 6] }],
  // its head and its teeth
  Bite: [PB_GC_CROUCHES, PB_GC_SPRINTS, { 0: ['HeadThrust', 2, 4, 6] }, PB_GC_STANDS_UP],
  Crunch: [PB_GC_CROUCHES, { 0: ['HeadThrust', 0, 0] }, { 0: ['HeadThrust', 1, 1] }, { 0: ['Sprint', 0, 5, 2], 12: ['HeadThrust', 0, 4, 3], 30: ['HeadThrust', 1, 4, 5] }],
  'Fire Fang': PB_GC_BITES,
  'Thunder Fang': PB_GC_BITES,
  Headbutt: [PB_GC_CROUCHES, PB_GC_SPRINTS, PB_GC_SPRINTS, { 0: ['HeadThrust', 0, 4, 3] }, PB_GC_STANDS_UP],
  'Iron Head': [PB_GC_CROUCHES, { 0: ['HornSwing', 0, 2, 5] }, PB_GC_SPRINTS, { 0: ['HeadThrust', 2, 4, 6] }],
  Tackle: [PB_GC_CROUCHES, { 0: ['Sprint', 0, 1, 2], 4: ['HeadThrust', 0, 2, 3] }, { 0: ['HeadThrust', 2, 4, 4], 14: ['Landing', 2, 3, 5] }],
  // its fin and its tail
  'Dragon Tail': [PB_GC_SPRINTS, { 0: ['FinFlip', 0, 1, 4] }, { 0: ['FinFlip', 2, 8, 3] }],
  'Iron Tail': [{ 0: ['LowCrouch', 0, 1, 8] }, { 0: ['Sprint', 0, 5, 2, true], 19: ['FinFlip', 0, 8, 3], 46: ['Landing', 1, 3, 4] }],
  'Aqua Tail': [{ 0: ['TailSweep', 0, 1, 8], 16: ['TailSweep', 2, 7, 4] }],
  'Brutal Swing': { Hop: { 0: ['TailSweep', 0, 1, 6] }, Swing: { 0: ['SpinFins', 0, 5, 4], 22: ['TailSweep', 0, 7, 3], 48: ['TailSweep', 0, 7, 3], 72: ['Landing', 0, 3, 4] } },
  Facade: [PB_GC_SPRINTS, { 0: ['SpinFins', 0, 5, 3] }, PB_GC_STANDS_UP],
  Thrash: [{ 0: ['Bellow', 0, 4, 3], 15: ['Bellow', 4, 7, 4, true] }, PB_GC_SPRINTS, ...PB_GC_THRASHES, { 0: ['FinUpper', 2, 5, 4] }, PB_GC_SPRINTS, ...PB_GC_THRASHES, { 0: ['TailSweep', 2, 7, 5] }],
  // all of it
  'Body Slam': [{ 0: ['Vault', 0, 1, 5], 10: ['Vault', 2, 5, 5], 30: ['QuakeStomp', 6, 13, 5] }],
  'Double-Edge': [{ 0: ['RushSpin', 0, 2, 8], 24: ['RushSpin', 3, 3] }, { 0: ['RushDive', 0, 1, 2, true], 10: ['RushEnd', 0, 2, 4], 22: ['Landing', 0, 3, 5] }],
  'Giga Impact': [{ 0: ['RushSpin', 0, 2, 6], 18: ['RushSpin', 1, 2, 3, true], 40: ['RushSpin', 3, 3] }, { 0: ['RushDive', 0, 1, 2, true], 12: ['RushEnd', 0, 2, 5], 27: ['Landing', 0, 1, 7] }, PB_GC_IS_SPENT],
  'Take Down': [PB_GC_CROUCHES, PB_GC_SPRINTS, PB_GC_SPRINTS, { 0: ['HeadThrust', 2, 4, 5] }, null, PB_GC_STANDS_UP],
  'Rock Tomb': [{ 0: ['Vault', 0, 0] }, PB_GC_SPRINTS, { 0: ['Vault', 1, 3, 2] }, { 0: ['DropKick', 1, 7, 3] }, PB_GC_GUARDS, { 0: ['Vault', 0, 0] }, PB_GC_SPRINTS, PB_GC_STANDS_UP],
  // the ground
  Earthquake: [{ 0: ['QuakeStomp', 0, 2, 3] }, { 0: ['QuakeStomp', 3, 5, 6] }, { 0: ['QuakeStomp', 6, 7, 2] }, { 0: ['QuakeStomp', 8, 13, 7] }],
  'Stomping Tantrum': [{ 0: ['QuakeStomp', 0, 2, 4], 12: ['QuakeStomp', 3, 7, 4], 32: ['QuakeStomp', 8, 8] }, { 0: ['QuakeStomp', 9, 13, 5] }],
  'Earth Power': [{ 0: ['QuakeStomp', 0, 2, 3] }, { 0: ['QuakeStomp', 3, 7, 3] }, { 0: ['QuakeStomp', 8, 11, 8, true], 60: ['QuakeStomp', 12, 13, 6] }],
  'Rock Slide': [{ 0: ['QuakeStomp', 0, 2, 4], 12: ['QuakeStomp', 3, 7, 4], 32: ['QuakeStomp', 8, 13, 6], 68: ['Bellow', 0, 3, 5], 88: ['Bellow', 4, 7, 5, true], 148: ['Bellow', 8, 9, 5] }],
  // what it breathes and throws
  Flamethrower: [{ 0: ['Bellow', 0, 3, 6], 24: ['Bellow', 4, 7, 4, true], 128: ['Bellow', 8, 9, 8] }],
  'Fire Blast': [{ 0: ['Bellow', 0, 3, 12] }, { 0: ['Bellow', 4, 7, 4, true], 32: ['Bellow', 8, 9, 6] }],
  'Hyper Beam': [{ 0: ['Bellow', 0, 3, 18] }, PB_GC_BREATHES, PB_GC_IS_SPENT],
  'Dragon Breath': [PB_GC_INHALES, PB_GC_BREATHES],
  'Dragon Pulse': [PB_GC_INHALES, PB_GC_BREATHES],
  'Dragon Rage': [PB_GC_INHALES, { 0: ['Bellow', 4, 5, 4] }, PB_GC_BREATHES, { 0: ['Bellow', 4, 7, 4, true], 24: ['Bellow', 8, 9, 5] }],
  'Draco Meteor': [{ 0: ['Bellow', 0, 3, 11], 44: ['Bellow', 4, 7, 5, true], 100: ['BladesUp', 0, 2, 6], 150: ['BladesUp', 3, 4, 8] }],
  'Power Gem': [{ 0: ['BladesUp', 0, 2, 9] }, { 0: ['BladesUp', 3, 4, 6], 12: ['Bellow', 4, 7, 5, true] }],
  'Mud Shot': [{ 0: ['Bellow', 2, 3, 3] }, PB_GC_BREATHES, { 0: ['Bellow', 8, 9, 8] }],
  'Scorching Sands': [{ 0: ['BladesUp', 0, 2, 8] }, PB_GC_CLAWS_DOWN],
  Toxic: [{ 0: ['Bellow', 0, 3, 5] }, { 0: ['Bellow', 4, 9, 7] }],
  // the water and the wind
  Surf: [{ 0: ['QuakeStomp', 0, 2, 8], 24: ['BladesUp', 0, 2, 9] }, { 0: ['BladesUp', 3, 4, 6], 24: ['FinGuard', 0, 1, 8, true] }],
  Whirlpool: [{ 0: ['BladesUp', 0, 2, 6] }, { 0: ['BladesUp', 3, 4, 6] }, PB_GC_GUARDS],
  Twister: [{ 0: ['LowCrouch', 0, 1, 8] }, { 0: ['SandSpin', 0, 11, 2, true] }, { 0: ['BladesUp', 3, 4, 6], 14: ['FinGuard', 0, 1, 8, true] }, PB_GC_STANDS_UP],
  'Rain Dance': [PB_GC_INHALES, PB_GC_CLAWS_UP, PB_GC_CLAWS_DOWN],
  'Sunny Day': [{ 0: ['Bellow', 0, 3, 5], 20: ['BladesUp', 0, 2, 7], 52: ['BladesUp', 3, 4, 9] }],
  // no blow
  Protect: [PB_GC_GUARDS],
  'Swords Dance': [PB_GC_CLAWS_UP, { 0: ['SandSpin', 0, 11, 2, true] }, { 0: ['BladesUp', 0, 4, 5], 28: ['FinGuard', 0, 1, 8, true] }],
  'Double Team': [PB_GC_SPRINTS],
  'Scary Face': [{ 0: ['Bellow', 0, 3, 5] }, PB_GC_BREATHES],
}; // prettier-ignore

/* ------------------------------------------------------------------------------------------------------- the effects added */

/** The sheet's rings of wind under it as it leaps. */
const pbGcLeaps = (b, user) => pbGcBurst(b, 'ring.leap', { x: user.x, y: user.y - 14 * user.scale }, { k: pbGcSize(user), ticks: 6, grow: 0.3 });
const pbGcStamps = (b, user) => {
  pbGcSpikes(b, user.x, user.y, pbGcSize(user) * 1.1);
  pbGcClods(b, user.x, user.y, 16, 1.2);
};
/** The effects added to a move, by the tick of its playing they come at: (b, user, target) => void. */
const PB_GC_ADDS = { Earthquake: { 10: pbGcLeaps, 38: pbGcStamps }, 'Stomping Tantrum': { 13: pbGcLeaps, 33: pbGcStamps } };

for (const [name, acts] of Object.entries(PB_GC_ACTS)) PB_GC_LOOKS[name] = pbDcActing(acts, PB_GC_ADDS[name], pbBzHasPoses(acts));

/** Spikes and Stealth Rock are flung while it stands there: it flings them. */
for (const name of ['Spikes', 'Stealth Rock']) {
  PB_GC_LOOKS[name] = (b, user, target, move, { plain }) => pbTfActed(user, plain, ({ i }) => pbLsHold(user, 'SpinFins', Math.min(5, Math.floor(i / 4))), true);
  PB_GC_LOOKS[name].pbOwnSize = false;
}
