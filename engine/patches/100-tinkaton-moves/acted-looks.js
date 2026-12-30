// Engine patch 100-tinkaton-moves: Tinkaton's other moves are the engine's own playing, acted out in the poses of the Smash sheet
// (pbPkActing, patch 56, says how the table is read), some with its effects added. Sleep Talk stays as it is: it does it asleep; and
// Brutal Swing, Knock Off, Play Rough, Stealth Rock and Thunder Wave, which the engine drew for Tinkaton itself: they follow the hammer of its own
// sprite frame by frame.

/** @type {Object<number, PbPkPart>} */
const PB_TK_RUNS = { 0: ['LeanRun', 0, 5, 2, true] }, PB_TK_GUARDS = { 0: ['HammerUp', 0, 1, 7] }, PB_TK_BECKONS = { 0: ['HandsOnHips', 0, 1, 9, true] }; // prettier-ignore
/** It holds what it gathers before its palm, its arm stretched out, so that it lies clear of its head. */
const PB_TK_HOLDS_BALL = { 0: ['HandOut', 0, 2, 5] },
  PB_TK_PUSHES = { 0: ['HandOut', 2, 2] };
/** It strikes the ground, and rocks come. */
const PB_TK_SWINGS_UP = { 0: ['HeavySwing', 0, 4, 6] },
  PB_TK_STRIKES_DOWN = { 0: ['HeavySwing', 5, 9, 5] };

const PB_TK_ACTS = {
  // its hammer
  'Brick Break': [PB_TK_RUNS, { 0: ['Overhead', 0, 1, 9] }, { 0: ['Overhead', 1, 1] }, { 0: ['Overhead', 2, 4, 8] }],
  Endeavor: [{ 0: ['LiesFlat', 0, 1, 7] }, { 0: ['LiesFlat', 2, 2] }, { 0: ['LiesFlat', 3, 3] }, { 0: ['Winces', 0, 0] }, { 0: ['Winces', 0, 1, 7] }, PB_TK_RUNS, { 0: ['GroundSmash', 0, 2, 7] }, { 0: ['GroundSmash', 3, 7, 4] }],
  Facade: [PB_TK_RUNS, { 0: ['LowSwing', 0, 1, 5] }, { 0: ['LowSwing', 1, 3, 7] }],
  'Foul Play': [PB_TK_BECKONS, PB_TK_RUNS, { 0: ['BackSlam', 2, 5, 2], 8: ['BackSlam', 5, 6, 8] }, { 0: ['Leaps', 7, 8, 5] }],
  'Heavy Slam': [{ 0: ['Leaps', 0, 3, 4], 22: ['DropHammer', 0, 1, 8] }, { 0: ['DropHammer', 2, 6, 6] }],
  'Ice Hammer': { Charge: [{ 0: ['HeavySwing', 0, 4, 6] }, { 0: ['HeavySwing', 7, 7] }, { 0: ['HeavySwing', 8, 8] }, { 0: ['HeavySwing', 9, 9] }], Hop: { 0: ['OverShoulder', 0, 1, 12], 27: ['HeavySwing', 6, 7, 4] } },
  'Metal Claw': [{ 0: ['TwoSwings', 0, 1, 8] }, { 0: ['TwoSwings', 2, 2] }, { 0: ['TwoSwings', 3, 5, 6] }],
  'Rock Slide': [{ 0: ['HeavySwing', 0, 3, 5] }, PB_TK_STRIKES_DOWN, PB_TK_BECKONS],
  'Rock Smash': [{ 0: ['HeavySwing', 0, 2, 6] }, { 0: ['HeavySwing', 3, 3] }, { 0: ['HeavySwing', 4, 8, 3] }],
  'Rock Tomb': [{ 0: ['Leaps', 0, 1, 3] }, PB_TK_RUNS, { 0: ['Leaps', 1, 2, 3] }, { 0: ['DropHammer', 0, 2, 4] }, { 0: ['DropHammer', 2, 6, 5] }, { 0: ['Leaps', 1, 2, 2] }, PB_TK_RUNS, PB_TK_BECKONS],
  Slam: [{ 0: ['HeavySwing', 0, 3, 5] }, { 0: ['GroundSmash', 0, 3, 5], 22: ['GroundSmash', 4, 7, 9] }],
  'Stone Edge': [PB_TK_SWINGS_UP, PB_TK_STRIKES_DOWN],
  'Swords Dance': [PB_TK_GUARDS, { 0: ['SpinRound', 1, 5, 3, true] }, PB_TK_BECKONS],
  // its feet and its hands
  'Fake Out': [PB_TK_RUNS, { 0: ['HandOut', 0, 1, 5] }, { 0: ['HandOut', 2, 4, 7] }, { 0: ['Leaps', 6, 8, 5] }, PB_TK_BECKONS],
  Feint: [PB_TK_RUNS, PB_TK_RUNS, { 0: ['SideKick', 0, 3, 3] }],
  'Flash Cannon': [PB_TK_HOLDS_BALL, PB_TK_PUSHES],
  // behind its hammer
  'Light Screen': [PB_TK_GUARDS],
  Protect: [PB_TK_GUARDS],
  Reflect: [PB_TK_GUARDS],
  // its airs
  'Draining Kiss': [PB_TK_BECKONS, { 0: ['Winks', 0, 3, 4] }, { 0: ['Winks', 2, 5, 7, true] }],
  Encore: [{ 0: ['Winks', 0, 6, 6, true] }],
  'Fake Tears': [{ 0: ['Weeps', 0, 1, 8, true] }, { 0: ['Winks', 0, 3, 4] }],
  'Metal Sound': [PB_TK_GUARDS, { 0: ['Calls', 0, 1, 4] }, { 0: ['Calls', 2, 3, 6, true] }],
  Metronome: [PB_TK_BECKONS, { 0: ['Winks', 0, 6, 7, true] }, { 0: ['HandOut', 1, 2, 5] }],
}; // prettier-ignore

/* ---------------------------------------------------------------------------------------------- What of the sheet it adds */

/** `draws` its effect the moment the move takes something of the target's HP: how soon that is depends on how far off it stood. */
const pbTkAtBlow = (draws) => ({
  1(b, user, target) {
    const { hp } = target;
    b.visual({ owner: 'arena', life: 110, update: () => target.hp < hp && (draws(b, user, target), true) });
  },
});
/** Sparks and smoke out of the ground, where its hammer comes down. */
const pbTkShatters = pbTkAtBlow((b, user, target) => {
  const at = { x: (user.x + target.x) / 2, y: Math.max(user.y, target.y) + 2 };
  pbTkBurst(b, 'sparks.burst', at, { k: pbTkCovers(user, target, 60, 1.6), ticks: 4 });
  pbTkSmokes(b, user, at, 18 * user.scale);
});

/** A heart floats up from its face as it winks. */
function pbTkBlowsHeart(b, user) {
  const { x, y } = user.pt('head'),
    LASTS = 32;
  pbTkVisual(b, {
    layer: 'top',
    life: LASTS,
    draw: (ctx, t, age, { heart }) =>
      pbFxPieceAt(
        ctx,
        heart.float[0],
        { x: x + (10 + 2 * Math.sin(age * 0.25)) * user.scale, y: y - (4 + age * 0.6) * user.scale },
        pbTkSize(user) * Math.min(1, age / 5),
        { alpha: (LASTS - age) / 10 },
      ),
  });
}

/** The effects added to a move, by the tick of its playing they come at: (b, user, target) => void. */
const PB_TK_ADDS = {
  Slam: pbTkShatters,
  'Heavy Slam': pbTkAtBlow((b, user, target) => pbTkBurst(b, 'star.flash', pbLmBody(target), { k: pbTkCovers(user, target, 50, 1.6), ticks: 4 })),
  'Rock Smash': pbTkAtBlow((b, user, target) => pbTkBurst(b, 'splinters.burst', { x: target.x, y: target.y - target.z - target.bodyH * 0.35 }, { k: pbTkCovers(user, target, 56, 1.4), ticks: 3, ...pbFxToward(user.ang) })),
  Encore: { 8: pbTkBlowsHeart, 38: pbTkBlowsHeart },
}; // prettier-ignore

for (const name in PB_TK_ACTS) PB_TK_LOOKS[name] = pbZrActing(PB_TK_ACTS[name], PB_TK_ADDS[name]);
