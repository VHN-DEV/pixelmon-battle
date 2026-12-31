// Engine patch 66-gengar-moves: Gengar's other moves are the engine's own playing, acted out in the poses of the Smash sheet
// (pbPkActing, patch 56, says how the table is read), some with the sheet's effects added.

/** @type {Object<number, PbPkPart>} */
const PB_GG_CROUCHES = { 0: ['LowCrouch', 0, 1, 6] }, PB_GG_GLIDES = { 0: ['ShadeGlide', 0, 11, 1, true] }, PB_GG_STANDS_UP = { 0: ['Vault', 6, 9, 4] }, PB_GG_IS_SPENT = { 0: ['Spent', 0, 2, 12, true] }; // prettier-ignore
const PB_GG_STARES = { 0: ['Glower', 0, 2, 7] }, PB_GG_SPITS = { 0: ['Cackle', 2, 3, 5, true] }, PB_GG_LAUGHS = { 0: ['Cackle', 0, 3, 5, true] }, PB_GG_GUARDS = { 0: ['ShadeGuard', 0, 1, 10, true] }; // prettier-ignore
const PB_GG_CONJURES = { 0: ['Entrance', 0, 3, 6, true] }, PB_GG_LOOMS = { 0: ['Looming', 0, 5, 5], 30: ['Looming', 1, 4, 6, true] };
const PB_GG_HOLDS_BALL = { 0: ['BallToss', 0, 1, 6], 12: ['BallToss', 2, 6, 5, true] }, PB_GG_HURLS_BALL = { 0: ['BallToss', 7, 11, 5] };

const PB_GG_ACTS = {
  // its fists
  'Brick Break': [PB_GG_GLIDES, { 0: ['EarSlam', 0, 1, 9] }, { 0: ['EarSlam', 2, 2] }, { 0: ['EarSlam', 3, 5, 8] }],
  Counter: [PB_GG_GUARDS, PB_GG_GLIDES, { 0: ['ShadeJab', 0, 2, 2] }, { 0: ['ShadeJab', 2, 5, 4] }], // (once hit: until then it waits in its guard, patch 124)
  'Drain Punch': [{ 0: ['ShadeHook', 0, 1, 9] }, PB_GG_GLIDES, { 0: ['ShadeHook', 2, 3, 14], 28: ['ShadeHook', 4, 5, 6], 40: ['Cackle', 0, 3, 5, true] }],
  'Dynamic Punch': [{ 0: ['ShadeJab', 0, 1, 10], 20: ['ShadeJab', 1, 2, 8] }, PB_GG_GLIDES, { 0: ['ShadeJab', 2, 2], 3: ['ShadeJab', 3, 5, 6] }],
  'Fire Punch': [{ 0: ['ShadeHook', 0, 1, 14], 28: ['ShadeHook', 2, 5, 7] }],
  'Ice Punch': [{ 0: ['ShadeHook', 0, 1, 11] }, { 0: ['ShadeHook', 1, 1] }, { 0: ['ShadeHook', 2, 5, 7] }],
  'Thunder Punch': [{ 0: ['ShadeHook', 0, 1, 9] }, PB_GG_GLIDES, { 0: ['ShadeHook', 1, 1], 3: ['ShadeHook', 2, 5, 6] }],
  'Focus Punch': [{ 0: ['ShadeHook', 0, 1, 23] }, { 0: ['ShadeGlide', 0, 5, 1] }, { 0: ['ShadeHook', 1, 2, 4], 8: ['ShadeHook', 2, 5, 7] }, PB_GG_LAUGHS],
  'Poison Jab': [{ 0: ['ShadeJab', 0, 2, 5] }, { 0: ['ShadeJab', 2, 5, 5] }, { 0: ['ShadeHook', 1, 5, 3] }],
  'Rock Smash': [{ 0: ['EarSlam', 0, 1, 9] }, { 0: ['EarSlam', 2, 2] }, { 0: ['EarSlam', 2, 2], 6: ['EarSlam', 3, 5, 7] }, PB_GG_LAUGHS],
  Payback: { Charge: { 0: ['Glower', 0, 2, 6] }, Hop: [{ 0: ['ShadeGlide', 0, 5, 1] }, { 0: ['Vault', 6, 9, 3] }], Attack: { 0: ['ShadeHook', 1, 1], 6: ['ShadeHook', 2, 5, 5] } },
  // its claws
  'Knock Off': [{ 0: ['ClawRake', 0, 1, 6] }, PB_GG_GLIDES, { 0: ['ClawRake', 2, 6, 3] }],
  'Mega Kick': { Charge: { 0: ['LowCrouch', 0, 1, 12] }, Walk: PB_GG_GLIDES, Strike: { 0: ['RollKick', 1, 2, 4], 8: ['RollKick', 3, 6, 6] } },
  // its head, its feet, all of it
  'Body Slam': [{ 0: ['LowCrouch', 0, 1, 5], 10: ['Vault', 1, 5, 6], 38: ['StarDrop', 3, 7, 6], 68: ['LowCrouch', 1, 2, 5] }],
  'Double-Edge': [{ 0: ['LowCrouch', 0, 2, 8], 24: ['HeadRoll', 1, 2, 3] }, { 0: ['HeadRoll', 2, 3, 3], 6: ['HeadRoll', 3, 8, 5] }],
  Facade: [PB_GG_GLIDES, { 0: ['EarSpike', 1, 3, 3], 9: ['EarSpike', 3, 8, 4] }, { 0: ['EarSpike', 6, 8, 5], 15: ['LowCrouch', 0, 2, 6] }],
  'Foul Play': [{ 0: ['Glower', 0, 2, 8], 24: ['Cackle', 0, 3, 5, true] }, PB_GG_GLIDES, { 0: ['RollKick', 2, 6, 5] }, PB_GG_STANDS_UP],
  'Giga Impact': [{ 0: ['LowCrouch', 0, 1, 8], 16: ['Wheel', 2, 8, 3, true] }, { 0: ['RollKick', 2, 6, 5], 25: ['LowCrouch', 0, 2, 6] }, PB_GG_IS_SPENT],
  Headbutt: [{ 0: ['HeadRoll', 0, 0] }, { 0: ['HeadRoll', 0, 1, 5] }, { 0: ['HeadRoll', 1, 2, 6] }, { 0: ['HeadRoll', 2, 3, 5] }, { 0: ['HeadRoll', 4, 8, 4] }],
  'Skull Bash': [{ 0: ['LowCrouch', 0, 1, 10], 20: ['LowCrouch', 1, 2, 8, true] }, { 0: ['HeadRoll', 2, 3, 5], 10: ['HeadRoll', 3, 8, 5] }],
  'Take Down': [PB_GG_CROUCHES, PB_GG_GLIDES, PB_GG_GLIDES, { 0: ['HeadRoll', 3, 8, 4] }, null, PB_GG_STANDS_UP],
  'Seismic Toss': [{ 0: ['ShadeJab', 0, 1, 6] }, { 0: ['ShadeJab', 3, 5, 2] }, { 0: ['Somersault', 0, 5, 4, true] }, { 0: ['StarDrop', 1, 3, 3], 9: ['StarDrop', 4, 7, 5] }, PB_GG_STANDS_UP],
  Strength: [PB_GG_CROUCHES, PB_GG_GLIDES, { 0: ['EarSlam', 0, 2, 3] }, { 0: ['BallToss', 2, 6, 5, true] }, { 0: ['BallToss', 6, 11, 5] }, PB_GG_LAUGHS],
  // what it throws
  'Energy Ball': [PB_GG_HOLDS_BALL, PB_GG_HURLS_BALL],
  'Focus Blast': [PB_GG_HOLDS_BALL, PB_GG_HURLS_BALL],
  'Gunk Shot': [PB_GG_HOLDS_BALL, { 0: ['BallToss', 7, 8, 2] }, { 0: ['BallToss', 8, 11, 5] }],
  'Zap Cannon': [PB_GG_HOLDS_BALL, PB_GG_HURLS_BALL, { 0: ['BallToss', 8, 11, 5] }],
  'Thunder Wave': [{ 0: ['BallToss', 0, 1, 9] }, { 0: ['BallToss', 7, 11, 7] }],
  // what it spits and breathes
  'Hyper Beam': [{ 0: ['Glower', 0, 2, 14], 42: ['Glower', 3, 5, 6, true] }, PB_GG_SPITS, PB_GG_IS_SPENT],
  'Dark Pulse': [{ 0: ['Glower', 0, 2, 10], 30: ['Cackle', 2, 3, 5, true] }],
  'Icy Wind': [{ 0: ['Cackle', 0, 1, 10] }, PB_GG_SPITS],
  'Poison Gas': [{ 0: ['Glower', 0, 2, 6], 18: ['Cackle', 2, 3, 5, true] }],
  Haze: [PB_GG_STARES, PB_GG_SPITS, PB_GG_LOOMS],
  Toxic: [PB_GG_STARES, PB_GG_SPITS],
  'Sludge Bomb': [{ 0: ['Glower', 0, 2, 8], 24: ['LickFlurry', 3, 4, 3] }, { 0: ['LickFlurry', 4, 5, 6] }, { 0: ['LickFlurry', 6, 7, 6], 12: ['Cackle', 0, 3, 5, true] }],
  'Sludge Wave': [{ 0: ['SlimeSpin', 0, 3, 5], 20: ['SlimeSpin', 4, 7, 3] }, { 0: ['SlimeSpin', 8, 12, 2, true] }, { 0: ['SlimeSpin', 4, 12, 2, true], 54: ['SlimeSpin', 13, 15, 3] }, { 0: ['SlimeSpin', 15, 15] }, { 0: ['Vault', 8, 9, 4] }],
  Venoshock: [{ 0: ['SlimeSpin', 0, 3, 3], 12: ['SlimeSpin', 4, 8, 2] }, { 0: ['SlimeSpin', 8, 12, 2, true] }, { 0: ['SlimeSpin', 13, 15, 5] }],
  // its eyes and its mind
  'Dazzling Gleam': [{ 0: ['Glower', 0, 2, 12] }, { 0: ['Looming', 1, 5, 6], 30: ['Looming', 1, 4, 6, true] }],
  'Dream Eater': [PB_GG_CONJURES, PB_GG_LOOMS],
  'Giga Drain': [{ 0: ['Entrance', 0, 3, 6], 24: ['Entrance', 2, 3, 8, true] }],
  'Night Shade': [{ 0: ['Glower', 0, 2, 12], 36: ['Glower', 3, 5, 6, true], 112: ['Cackle', 0, 3, 5, true] }],
  'Pain Split': [PB_GG_CONJURES, { 0: ['Looming', 0, 5, 7] }],
  Poltergeist: [PB_GG_CONJURES, PB_GG_LOOMS],
  Psychic: [PB_GG_CONJURES, PB_GG_LOOMS],
  Thunder: [{ 0: ['Glower', 0, 2, 7], 21: ['Looming', 0, 5, 5], 51: ['Looming', 1, 4, 6, true] }],
  Thunderbolt: [{ 0: ['Glower', 0, 1, 14] }, { 0: ['FlameRing', 0, 3, 4, true] }],
  'Trick Room': [{ 0: ['LowCrouch', 0, 1, 8], 16: ['Entrance', 0, 3, 5] }, PB_GG_CONJURES, PB_GG_LOOMS],
  'Rain Dance': [PB_GG_CONJURES, PB_GG_LOOMS, { 0: ['Looming', 1, 4, 6, true] }],
  'Sunny Day': [{ 0: ['LowCrouch', 0, 1, 6], 12: ['Looming', 0, 5, 6], 48: ['Looming', 1, 4, 8, true] }],
  // no blow
  Curse: [{ 0: ['Glower', 0, 2, 10] }, { 0: ['FlameRing', 0, 3, 5, true] }, PB_GG_IS_SPENT],
  'Destiny Bond': [PB_GG_CROUCHES, PB_GG_LOOMS],
  'Double Team': [{ 0: ['ShadeGlide', 0, 11, 2, true] }],
  Encore: [PB_GG_LAUGHS],
  Metronome: [PB_GG_LAUGHS, { 0: ['Wheel', 0, 8, 3] }, PB_GG_LOOMS],
  'Nasty Plot': [PB_GG_LAUGHS, PB_GG_SPITS],
  Protect: [PB_GG_GUARDS],
  Torment: [PB_GG_LAUGHS, { 0: ['LickFlurry', 3, 6, 4] }],
  // the end of it
  Explosion: [{ 0: ['SlimeSpin', 0, 3, 5], 20: ['Wheel', 2, 8, 2, true], 46: ['CurlBurst', 0, 1, 4, true] }],
  'Self-Destruct': [{ 0: ['SlimeSpin', 0, 3, 6], 24: ['Wheel', 2, 8, 2, true], 78: ['CurlBurst', 0, 1, 4, true] }],
}; // prettier-ignore

/* ------------------------------------------------------------------------------------------------------- the effects added */

/** The slime it whirls round itself while it plays SlimeSpin, in the frame its pose is in. */
function pbGgWhirl(b, user) {
  const FIRST = 4;
  pbGgVisual(b, {
    layer: 'top',
    life: 130,
    draw: (ctx, t, age, { slime: { whirl } }) => {
      const piece = user.anim === 'SlimeSpin' && !user.hidden && whirl[user.frameIndex() - FIRST];
      if (piece) pbFxPieceAt(ctx, piece, pbTfMiddle(user), pbGgSize(user), { flip: Math.cos(user.ang) < 0 });
    },
  });
}

/** The light that breaks out of the ground under it as it drops. */
const pbGgDrops = (b, user) => pbGgBurst(b, 'star.burst', { x: user.x, y: user.y + 2 }, { k: pbGgSize(user) * 1.15, ticks: 4 });

/** The effects added to a move, by the tick of its playing they come at: (b, user, target) => void. */
const PB_GG_ADDS = {
  'Sludge Wave': { 1: pbGgWhirl },
  Venoshock: { 1: pbGgWhirl },
  'Body Slam': { 42: pbGgDrops },
};

for (const [name, acts] of Object.entries(PB_GG_ACTS)) PB_GG_LOOKS[name] = pbDcActing(acts, PB_GG_ADDS[name], pbBzHasPoses(acts));

/** Toxic Spikes are flung while it stands there: it flings them. */
PB_GG_LOOKS['Toxic Spikes'] = (b, user, target, move, { plain }) => (user.sp?.anims?.BallToss ? pbTfActed(user, plain, ({ i }) => pbGgPlay(user, 'BallToss', i, 6, 11, 3), true) : plain());
PB_GG_LOOKS['Toxic Spikes'].pbOwnSize = false;
