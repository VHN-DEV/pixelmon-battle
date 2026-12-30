// Engine patch 102-scolipede-moves: Scolipede's other moves are the engine's own playing, acted out in the poses of the Smash sheet
// (pbPkActing, patch 56, says how the table is read), some with its effects added. Rest and Sleep Talk stay as they are: it does them asleep.

/** @type {Object<number, PbPkPart>} */
const PB_SC_RUNS = { 0: ['LeanRun', 0, 2, 3, true] }, PB_SC_RAMS = { 0: ['Rams', 0, 2, 3, true] }, PB_SC_BENDS = { 0: ['Bends', 0, 1, 6] }, PB_SC_REARS = { 0: ['Rears', 0, 1, 9, true] }; // prettier-ignore
/** What it fires leaves its mouth. */
const PB_SC_OPENS_MOUTH = { 0: ['Spits', 0, 0] },
  PB_SC_FIRES = { 0: ['Spits', 1, 2, 5] };
/** It stamps its horns into the ground, and rocks come. */
const PB_SC_STAMPS = { 0: ['HornStomp', 3, 5, 8] };

const PB_SC_ACTS = {
  // its horns
  Megahorn: [{ 0: ['LitHorns', 0, 3, 7] }, { 0: ['LitHorns', 3, 3], 3: ['LitHorns', 4, 6, 9] }],
  'X-Scissor': [PB_SC_BENDS, PB_SC_RUNS, { 0: ['HornReach', 2, 3, 10] }],
  'Cross Poison': [PB_SC_BENDS, { 0: ['HornSwipe', 1, 3, 4] }],
  Cut: [{ 0: ['HornReach', 0, 0] }, { 0: ['HornReach', 0, 1, 5] }, { 0: ['HornReach', 1, 1] }, { 0: ['HornReach', 1, 1], 3: ['HornReach', 2, 3, 12] }],
  'Fury Cutter': [PB_SC_RUNS, { 0: ['HornSwipe', 1, 1] }, { 0: ['HornSwipe', 2, 3, 4] }, { 0: ['HornReach', 0, 0] }, { 0: ['HornReach', 2, 3, 6] }, PB_SC_RUNS],
  'Poison Jab': [PB_SC_BENDS, { 0: ['HornJab', 0, 0], 5: ['HornJab', 1, 1] }, { 0: ['HornJab', 2, 2] }],
  'Throat Chop': [PB_SC_REARS, PB_SC_RAMS, { 0: ['HornReach', 1, 1], 3: ['HornReach', 2, 3, 10] }],
  Endeavor: [{ 0: ['Winces', 0, 1, 7] }, { 0: ['Slumps', 0, 0] }, { 0: ['Slumps', 1, 1] }, { 0: ['Slumps', 0, 0] }, { 0: ['Slumps', 1, 1] }, PB_SC_RAMS, { 0: ['Bends', 1, 1] }, { 0: ['HornsUp', 2, 5, 6] }],
  Strength: [{ 0: ['Bends', 1, 1] }, PB_SC_RAMS, { 0: ['HornsUp', 1, 1] }, { 0: ['HornsUp', 2, 3, 6] }, { 0: ['HeadThrust', 1, 3, 5] }, { 0: ['Win', 0, 1, 9] }],
  Bite: [{ 0: ['HeadThrust', 0, 0] }, { 0: ['Leaps', 0, 2, 5] }, { 0: ['HeadThrust', 2, 3, 9] }, { 0: ['Leaps', 1, 3, 4] }],
  // the ground and its rocks
  Earthquake: [{ 0: ['HornStomp', 0, 2, 12], 36: ['Leaps', 1, 2, 5], 48: ['HornStomp', 3, 5, 9] }],
  'Stomping Tantrum': [{ 0: ['HornStomp', 1, 1], 6: ['HornStomp', 3, 3], 12: ['HornStomp', 1, 1], 18: ['HornStomp', 3, 3], 25: ['HornStomp', 1, 2, 5] }, PB_SC_STAMPS],
  'Rock Slide': [PB_SC_BENDS, { 0: ['HornStomp', 0, 2, 8] }, PB_SC_STAMPS],
  'Rock Smash': [PB_SC_REARS, { 0: ['HornStomp', 1, 2, 2] }, { 0: ['HornStomp', 3, 5, 5] }],
  'Rock Climb': [{ 0: ['HornStomp', 0, 3, 6] }, PB_SC_RUNS, { 0: ['BodyLunge', 0, 1, 4] }, { 0: ['BodyLunge', 2, 2] }, { 0: ['BodyLunge', 2, 2] }, { 0: ['BodyLunge', 2, 4, 8] }],
  Dig: [{ 0: ['Leaps', 0, 3, 5] }, { 0: ['Burrows', 1, 2, 4] }, { 0: ['HornsUp', 2, 5, 6], 36: ['Surfaces', 0, 1, 8] }],
  // its whole weight
  'Take Down': [{ 0: ['Bends', 0, 1, 7] }, PB_SC_RAMS, PB_SC_RAMS, { 0: ['BodyLunge', 2, 4, 9] }],
  'Double-Edge': [{ 0: ['Bends', 0, 1, 8] }, { 0: ['Rams', 0, 2, 3, true], 8: ['BodyLunge', 2, 4, 9] }],
  'Giga Impact': [{ 0: ['Bends', 0, 2, 12] }, { 0: ['Rams', 0, 2, 2, true], 7: ['BodyLunge', 2, 4, 10] }],
  Facade: [PB_SC_RAMS, { 0: ['HeadThrust', 0, 1, 4] }, { 0: ['HeadThrust', 2, 3, 12] }],
  Superpower: [PB_SC_REARS, { 0: ['Leaps', 0, 2, 5] }, { 0: ['BodyLunge', 2, 4, 9] }],
  Pursuit: [{ 0: ['Bends', 0, 2, 4], 14: ['HornJab', 1, 2, 9] }],
  // rolled up into a wheel
  Rollout: [{ 0: ['Curling', 0, 2, 5] }, { 0: ['RollRing', 0, 3, 2, true] }, { 0: ['Curling', 1, 1], 6: ['Curling', 0, 0] }],
  'Gyro Ball': [{ 0: ['Curling', 0, 2, 5], 15: ['RollRing', 0, 3, 2, true], 108: ['Curling', 1, 1], 115: ['Curling', 0, 0] }],
  // its tail
  'Aqua Tail': [{ 0: ['SteelFlip', 0, 3, 4], 16: ['SteelFlip', 4, 6, 7] }],
  Payback: { Charge: { 0: ['Bends', 0, 1, 8] }, Hop: [{ 0: ['Leaps', 0, 2, 3] }, { 0: ['Leaps', 1, 3, 4] }], Attack: { 0: ['TailSlam', 2, 2], 7: ['TailSlam', 3, 5, 6] } },
  Spikes: [{ 0: ['TailFlip', 0, 6, 6] }],
  // out of its mouth
  'Hyper Beam': [PB_SC_OPENS_MOUTH, PB_SC_FIRES],
  'Solar Beam': [PB_SC_OPENS_MOUTH, PB_SC_FIRES],
  'Signal Beam': [PB_SC_OPENS_MOUTH, PB_SC_FIRES],
  'Toxic Spikes': [{ 0: ['HornsUp', 0, 1, 7], 14: ['HornsUp', 2, 5, 7] }],
  Hex: [PB_SC_BENDS, PB_SC_REARS, PB_SC_FIRES],
  // on its guard, and at speed
  Agility: [{ 0: ['Bends', 0, 1, 6], 14: ['LeanRun', 0, 2, 3, true] }],
  'Double Team': [PB_SC_RUNS],
  'Iron Defense': [{ 0: ['Bends', 0, 2, 7] }],
  Substitute: [PB_SC_BENDS],
  'Sunny Day': [PB_SC_REARS],
}; // prettier-ignore

/* ---------------------------------------------------------------------------------------------- What of the sheet it adds */

/** The air it pushes before its head as it charges. */
function pbScPushes(b, user) {
  const TICKS = 4;
  pbScVisual(b, {
    layer: 'top',
    life: 4 * TICKS,
    draw: (ctx, t, age, { push }) => {
      if (user.hidden) return;
      const at = pbTfMiddle(user),
        far = user.radius + 12 * pbScSize(user);
      pbFxPieceAt(ctx, pbFxOnce(push.wave, age / (4 * TICKS)), { x: at.x + Math.cos(user.ang) * far, y: at.y + Math.sin(user.ang) * far * 0.6 }, pbScSize(user) * 1.4, pbFxToward(user.ang)); // prettier-ignore
    },
  });
}

/** Earth flies up in front of it, where its horns strike the ground. */
function pbScBreaksGround(b, user) {
  const { x } = user.pt('rh'),
    isLeft = Math.cos(user.ang) < 0;
  pbScBurst(
    b,
    'earth.burst',
    { x: x - (isLeft ? -1 : 1) * 10 * user.scale, y: user.y + 4 },
    { k: pbScSize(user) * 1.2, ticks: 4, flip: isLeft },
  );
}

/** The effects added to a move, by the tick of its playing they come at: (b, user, target) => void. */
const PB_SC_ADDS = {
  'Double-Edge': { 32: pbScPushes },
  Facade: { 18: pbScPushes },
  Superpower: { 44: pbScPushes },
  'Giga Impact': pbTkAtBlow((b, user, target) => pbScBurst(b, 'crash.burst', pbLmBody(target), { k: pbScCovers(user, target, 40, 2.4), ticks: 5, ...pbFxToward(user.ang) })),
  Earthquake: { 49: pbScBreaksGround },
  'Stomping Tantrum': { 7: pbScBreaksGround, 19: pbScBreaksGround, 36: pbScBreaksGround },
  'Rock Smash': pbTkAtBlow((b, user, target) => pbScBurst(b, 'rubble.burst', pbLmBody(target), { k: pbScCovers(user, target, 26, 2.4), ticks: 5, from: 1 })),
}; // prettier-ignore

for (const name in PB_SC_ACTS) PB_SC_LOOKS[name] = pbZrActing(PB_SC_ACTS[name], PB_SC_ADDS[name]);
