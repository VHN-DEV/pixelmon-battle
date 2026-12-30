// Engine patch 106-meowscarada-moves: Meowscarada's other moves are the engine's own playing, acted out in the poses of the Smash sheet
// (pbPkActing, patch 56, says how the table is read), some with its effects added. Sleep Talk stays as it is: it does that asleep.

/** @type {Object<number, PbPkPart>} */
const PB_MC_RUNS = { 0: ['Sprints', 0, 3, 2, true] }, PB_MC_SPINS = { 0: ['Twirling', 0, 1, 3, true] }, PB_MC_CROUCHES = { 0: ['Leaps', 0, 0] }, PB_MC_FOLDS_ARMS = { 0: ['CrossesArms', 0, 2, 7] }; // prettier-ignore
/** A ball gathers over its palm, and it pushes it off. */
const PB_MC_HOLDS_BALL = { 0: ['PalmHold', 0, 1, 9, true] },
  PB_MC_PUSHES = { 0: ['PalmOut', 1, 2, 7] };
/** It waves its cape, and what it sends out comes. */
const PB_MC_WAVES = { 0: ['CapeWave', 0, 3, 7] },
  PB_MC_THROWS = { 0: ['CapeWave', 1, 3, 5] };

const PB_MC_ACTS = {
  // its feet
  Acrobatics: [PB_MC_CROUCHES, { 0: ['Leaps', 1, 2, 5] }, PB_MC_SPINS, { 0: ['HighKick', 1, 3, 5] }, PB_MC_SPINS, { 0: ['BackKick', 2, 5, 4] }, PB_MC_SPINS, { 0: ['HandstandKick', 1, 4, 3] }, { 0: ['FlownKick', 1, 1], 14: ['FlownKick', 2, 2] }],
  'Triple Axel': [PB_MC_CROUCHES, PB_MC_SPINS, { 0: ['Twirling', 0, 1, 3, true], 11: ['HighKick', 1, 3, 4], 23: ['Twirling', 0, 1, 3, true], 31: ['BackKick', 2, 5, 4], 47: ['Twirling', 0, 1, 3, true] }, { 0: ['Leaps', 1, 1], 3: ['HandstandKick', 1, 4, 6] }],
  'Low Kick': [{ 0: ['LegSweep', 0, 0] }, { 0: ['LegSweep', 1, 1], 4: ['LegSweep', 2, 4, 8] }],
  'U-turn': { Charge: PB_MC_CROUCHES, Walk: PB_MC_RUNS, Attack: { 0: ['BackKick', 3, 5, 7] }, Hop: { 0: ['Leaps', 1, 4, 3] } },
  'Take Down': [PB_MC_FOLDS_ARMS, PB_MC_RUNS, PB_MC_RUNS, { 0: ['FlownKick', 1, 2, 10] }, { 0: ['Winces', 0, 2, 4] }, { 0: ['LandsLow', 0, 2, 11] }],
  'Giga Impact': [{ 0: ['CrossesArms', 0, 2, 14] }, { 0: ['Sprints', 0, 3, 2, true], 7: ['FlownKick', 1, 1], 24: ['LandsLow', 0, 2, 7] }],
  'Grassy Glide': [{ 0: ['Leaps', 0, 1, 4] }, PB_MC_RUNS, { 0: ['LegSweep', 1, 1], 3: ['LegSweep', 2, 4, 9] }],
  Trailblaze: [PB_MC_FOLDS_ARMS, PB_MC_RUNS, { 0: ['FlownKick', 1, 2, 8] }],
  // its paws and its claws
  'Aerial Ace': [PB_MC_CROUCHES, { 0: ['Sprints', 0, 3, 2, true], 14: ['SlapSpin', 1, 3, 7] }],
  'Brick Break': [PB_MC_RUNS, { 0: ['RiseArm', 0, 2, 5] }, { 0: ['PalmPunch', 1, 1] }, { 0: ['PalmPunch', 2, 4, 9] }],
  Facade: [{ 0: ['CrossesArms', 0, 2, 8] }, { 0: ['JabThrust', 0, 1, 5] }, { 0: ['JabThrust', 2, 3, 12] }],
  'Knock Off': { Swing: { 0: ['DarkPaw', 0, 0] }, Attack: { 0: ['OverClaws', 0, 1, 1], 2: ['OverClaws', 2, 4, 8] } },
  'Shadow Claw': [{ 0: ['DarkPaw', 0, 0] }, { 0: ['DarkPaw', 1, 2, 6], 14: ['DarkPaw', 3, 3] }, { 0: ['Leaps', 2, 4, 4] }],
  Slash: [{ 0: ['BareClaws', 0, 0] }, PB_MC_RUNS, { 0: ['BareClaws', 0, 0] }, { 0: ['BareClaws', 1, 3, 7] }],
  'Sucker Punch': [{ 0: ['PalmPunch', 1, 1] }, { 0: ['PalmPunch', 2, 4, 8] }],
  'Throat Chop': [{ 0: ['RiseArm', 0, 0] }, PB_MC_RUNS, { 0: ['RiseArm', 0, 0], 3: ['RiseArm', 1, 5, 5] }],
  Bite: [PB_MC_CROUCHES, { 0: ['Leaps', 1, 2, 7] }, { 0: ['PounceRake', 2, 5, 6] }, { 0: ['Leaps', 1, 4, 4] }],
  'Play Rough': { Charge: { 0: ['PounceRake', 0, 1, 8] }, Hop: [{ 0: ['Leaps', 1, 2, 3] }, { 0: ['BackKick', 2, 3, 3], 14: ['Leaps', 2, 4, 9] }], Attack: [{ 0: ['PounceRake', 2, 3, 4] }, { 0: ['PalmPunch', 1, 3, 3] }], Strike: [{ 0: ['HighKick', 1, 3, 3] }, { 0: ['SlapSpin', 1, 3, 3] }] },
  // out of its palm
  'Aura Sphere': [PB_MC_HOLDS_BALL, PB_MC_PUSHES],
  'Energy Ball': [PB_MC_HOLDS_BALL, PB_MC_PUSHES],
  'Shadow Ball': [PB_MC_HOLDS_BALL, PB_MC_PUSHES],
  'Pollen Puff': [PB_MC_HOLDS_BALL, PB_MC_PUSHES],
  'Hyper Beam': [PB_MC_HOLDS_BALL, PB_MC_PUSHES],
  'Solar Beam': [PB_MC_HOLDS_BALL, PB_MC_PUSHES],
  'Power Gem': [PB_MC_HOLDS_BALL, PB_MC_PUSHES],
  'Giga Drain': [{ 0: ['PalmOut', 0, 2, 8] }],
  'Bullet Seed': [{ 0: ['PalmLeaf', 0, 1, 3] }, { 0: ['PalmLeaf', 1, 2, 3] }, { 0: ['PalmLeaf', 2, 3, 4, true] }, { 0: ['PalmLeaf', 2, 4, 5] }],
  // a wave of its cape
  'Leaf Storm': [{ 0: ['CrossesArms', 0, 2, 5], 16: ['Twirling', 0, 1, 4, true] }, { 0: ['CapeWave', 2, 3, 6] }],
  'Leech Seed': [{ 0: ['PalmHold', 0, 1, 10], 20: ['PalmOut', 1, 2, 7] }],
  'Seed Bomb': [{ 0: ['CapeWave', 0, 0] }, { 0: ['CapeWave', 0, 1, 5] }, PB_MC_THROWS, PB_MC_THROWS, PB_MC_THROWS],
  Swift: [{ 0: ['CapeWave', 0, 1, 6] }, { 0: ['CapeWave', 2, 3, 6] }],
  Spikes: [PB_MC_WAVES],
  'Toxic Spikes': [PB_MC_WAVES],
  'Grassy Terrain': [{ 0: ['CrossesArms', 0, 2, 8] }, PB_MC_THROWS],
  // it calls a vine up
  'Grass Knot': [{ 0: ['VineCall', 0, 0] }, { 0: ['VineCall', 1, 1] }, { 0: ['VineCall', 2, 3, 8, true], 60: ['VineCall', 4, 4] }],
  'Frenzy Plant': [{ 0: ['VineCall', 0, 0] }, { 0: ['VineCall', 1, 2, 8] }, { 0: ['VineCall', 2, 3, 9, true] }],
  // on its guard, and at speed
  Agility: [{ 0: ['CrossesArms', 0, 2, 5], 14: ['LeanRun', 0, 5, 2, true] }],
  'Double Team': [PB_MC_RUNS],
  Protect: [{ 0: ['GuardArms', 0, 0] }],
  'Trick Room': [{ 0: ['CrossesArms', 0, 2, 10] }, { 0: ['CapeWave', 0, 3, 6], 24: ['Floats', 0, 1, 10, true] }, { 0: ['RoseTrick', 5, 7, 8] }],
  // its airs
  Charm: [{ 0: ['Preens', 0, 0] }, { 0: ['RoseTrick', 5, 7, 8] }],
  'Fake Tears': [{ 0: ['HandsFolded', 0, 2, 9, true] }, { 0: ['Preens', 1, 2, 7] }],
  'Nasty Plot': [{ 0: ['HandsFolded', 0, 2, 9, true] }, { 0: ['RoseTrick', 5, 7, 6] }],
  Taunt: [{ 0: ['RoseTrick', 0, 4, 6] }, { 0: ['RoseTrick', 5, 7, 9] }, { 0: ['CatStretch', 0, 2, 6] }, { 0: ['CatStretch', 3, 4, 5] }],
}; // prettier-ignore

/* ---------------------------------------------------------------------------------------------- What of the sheet it adds */

/** The light round its body as it kicks, pale blue, as in the anime. */
function pbMcShines(b, user) {
  b.visual({ layer: 'none', life: 104, update: () => void (user.hidden || !user.action || pbMtRim(user, [176, 222, 255])) });
}

/** Its foot glows as it sweeps the foe's legs away. */
function pbMcSweeps(b, user) {
  pbMcBurst(b, 'kick.foot', { x: pbMcPaw(user).x - Math.cos(user.ang) * 5 * user.scale, y: pbMcPaw(user).y + 3 }, { k: pbMcSize(user) * 1.5, ticks: 3, flip: Math.cos(user.ang) < 0 });
} // prettier-ignore

/** Leaves and arcs of light whirl round it as it gathers its storm. */
function pbMcWhirls(b, user) {
  const LASTS = 48;
  pbMcVisual(b, {
    layer: 'top',
    life: LASTS,
    draw: (ctx, t, age, { storm: { whirl } }) => {
      if (user.hidden) return;
      const { x, y, z } = user;
      pbFxPieceAt(ctx, pbFxFrame(whirl, age, 5), { x, y: y - z + 2 }, pbMcSize(user) * 0.85, {
        alpha: Math.min(1, age / 8, (LASTS - age) / 8),
      });
    },
  });
}

/** Thorny vines shoot up round the foe's feet, and trip it. */
function pbMcVines(b, user, target) {
  const COUNT = 5, TICKS = 5, k = Math.min(1.6, Math.max(pbMcSize(user), (target.bodyH * 0.75) / 33)); // prettier-ignore
  b.sfx('nm3raic_sprout', 0.6, target.x, 0.8);
  for (let n = 0; n < COUNT; n++) {
    const a = (n / COUNT) * Math.PI * 2 + 0.5, dx = Math.cos(a) * target.radius * 1.15, dy = Math.sin(a) * target.radius * 0.5; // prettier-ignore
    pbMcVisual(b, {
      layer: 'depth',
      owner: 'arena',
      y: () => target.y + dy,
      life: 7 * TICKS + n * 2,
      draw: (ctx, t, age, { vine: { trip } }) =>
        age >= n * 2 &&
        pbFxPieceAt(ctx, pbFxOnce(trip, (age - n * 2) / (7 * TICKS)), { x: target.x + dx, y: target.y + dy + 2 }, k, { flip: dx > 0 }),
    });
  }
}

/** The vines out of the seed close round the foe. */
function pbMcWraps(b, user, target) {
  if (!pbLmCanHit(target) || target.types.includes('grass')) return;
  const LASTS = 62;
  pbMcVisual(b, {
    layer: 'top',
    owner: 'arena',
    life: LASTS,
    draw: (ctx, t, age, { seed: { wrap } }) => {
      if (target.hidden || target.fainted) return;
      const { x, y } = pbLmBody(target), k = pbMcCovers(user, target, 48, 2.4); // prettier-ignore
      pbFxPieceAt(ctx, wrap[age < 4 ? 0 : 1 + (Math.floor(age / 6) % 2)], { x, y: y + 24 * k }, k, {
        alpha: Math.min(1, (LASTS - age) / 10),
      });
    },
  });
}

/** The slash of its paws through the foe, green with leaves. */
const pbMcLeafCut = pbTkAtBlow((b, user, target) => {
  const at = pbLmBody(target);
  pbMcBurst(b, 'leaf.cut', at, { k: pbMcCovers(user, target, 30, 2.4), ticks: 7, grow: 0.25, flip: Math.cos(user.ang) < 0 });
  pbMcScatters(b, at, PB_MC_STOPS.leaf, 10);
});
/** ... and the dark that bursts from its fist. */
const pbMcDarkBurst = pbTkAtBlow((b, user, target) => {
  if (PB_MC_FX.ready) pbFxBurst(b, PB_MC_FX.night.burst, pbMcPaw(user), { k: pbMcSize(user) * 1.5, ticks: 6, ...pbFxToward(pbLmAngle(user, target)) });
}); // prettier-ignore

/** The effects added to a move, by the tick of its playing they come at: (b, user, target) => void. */
const PB_MC_ADDS = {
  Acrobatics: { 14: pbMcShines },
  'Low Kick': { 15: pbMcSweeps },
  'Leaf Storm': { 1: pbMcWhirls },
  'Grass Knot': { 32: pbMcVines },
  'Leech Seed': { 36: pbMcWraps },
  'Grassy Glide': pbMcLeafCut,
  Trailblaze: pbMcLeafCut,
  'Sucker Punch': pbMcDarkBurst,
}; // prettier-ignore

for (const name in PB_MC_ACTS) PB_MC_LOOKS[name] = pbZrActing(PB_MC_ACTS[name], PB_MC_ADDS[name]);
