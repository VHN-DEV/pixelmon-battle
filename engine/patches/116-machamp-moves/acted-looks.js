// Engine patch 116-machamp-moves: Machamp's other moves are the engine's own playing, acted out in the poses of the Smash sheets (pbPkActing,
// patch 56, says how the table is read), some with an effect added. Sleep Talk stays as it is: it does that asleep.

/** @type {Object<number, PbPkPart>} */
const PB_MH_RUNS = { 0: ['Sprints', 0, 5, 2, true] }, PB_MH_CHARGES = { 0: ['Barrels', 0, 7, 2, true] }, PB_MH_BRACES = { 0: ['ReadyArms', 0, 3, 5, true] }, PB_MH_POINTS = { 0: ['PointsOut', 0, 4, 6] }; // prettier-ignore
/** It leaps, and comes down on both feet. */
const PB_MH_LEAPS = { 0: ['LeapsUp', 0, 4, 5] };

const PB_MH_ACTS = {
  // its fists and hands
  'Brick Break': [PB_MH_RUNS, { 0: ['HandChop', 0, 1, 8] }, { 0: ['LeapChop', 0, 1, 2] }, { 0: ['LeapChop', 2, 5, 6] }],
  'Bullet Punch': [{ 0: ['ReadyArms', 0, 1, 5] }, { 0: ['OneTwo', 2, 3, 3] }, { 0: ['OneTwo', 4, 4] }, { 0: ['Straight', 3, 4, 3] }, { 0: ['OneTwo', 4, 4] }, { 0: ['StepPunch', 4, 5, 3] }, { 0: ['OneTwo', 4, 4] }, { 0: ['Straight', 3, 4, 3], 12: ['Straight', 5, 6, 5] }],
  'Cross Poison': [PB_MH_BRACES, { 0: ['CrossesArms', 1, 1], 4: ['CrossLeap', 0, 1, 12], 34: ['CrossesArms', 1, 1], 40: ['CrossLeap', 0, 1, 8] }],
  'Focus Punch': [{ 0: ['FistsLit', 0, 3, 11] }, PB_MH_LEAPS, { 0: ['LitUppercut', 0, 0], 3: ['LitUppercut', 1, 3, 7], 28: ['LitUppercut', 4, 4] }, { 0: ['ReadyArms', 0, 1, 7] }],
  'Knock Off': { Punch: { 0: ['HandChop', 0, 1, 8] }, Walk: PB_MH_RUNS, Swing: { 0: ['WideHook', 3, 3], 4: ['WideHook', 4, 7, 6] } },
  'Mach Punch': { Walk: PB_MH_RUNS, Attack: { 0: ['Straight', 3, 6, 4] } },
  Payback: { Charge: PB_MH_BRACES, Hop: [PB_MH_LEAPS, { 0: ['LeapsUp', 3, 4, 5] }], Attack: { 0: ['DiveSlam', 2, 2], 7: ['DiveSlam', 3, 4, 9] } },
  'Poison Jab': [PB_MH_BRACES, { 0: ['Straight', 2, 3, 3], 6: ['Straight', 4, 4] }, { 0: ['Straight', 5, 6, 6] }],
  Retaliate: [PB_MH_BRACES, PB_MH_RUNS, { 0: ['StepPunch', 3, 5, 3] }, { 0: ['RisingFist', 0, 0], 2: ['RisingFist', 1, 5, 6] }],
  Revenge: { Swing: { 0: ['ReadyArms', 0, 3, 5, true] }, Walk: PB_MH_RUNS, Kick: { 0: ['HopKick', 0, 2, 3] }, Punch: { 0: ['PaysBack', 5, 8, 5] } },
  'Rock Smash': { Swing: { 0: ['HandChop', 1, 1], 18: ['HandChop', 2, 5, 5] } },
  'Throat Chop': [{ 0: ['HandChop', 0, 1, 9] }, PB_MH_RUNS, { 0: ['HandChop', 2, 2], 3: ['HandChop', 3, 5, 7] }],
  // its feet
  'Low Kick': [{ 0: ['LowSpin', 0, 0] }, { 0: ['LowSpin', 0, 0], 3: ['LowSpin', 1, 3, 9] }],
  'Mega Kick': { Charge: PB_MH_BRACES, Walk: PB_MH_RUNS, Kick: { 0: ['HopKick', 0, 1, 4], 8: ['HopKick', 2, 2] } },
  'Stomping Tantrum': [{ 0: ['FootStamp', 0, 3, 3, true] }, { 0: ['PoundsGround', 2, 4, 8] }],
  // its whole weight
  'Body Slam': [{ 0: ['LeapsUp', 0, 2, 7], 21: ['CrossLeap', 0, 0], 31: ['DiveSlam', 2, 2], 41: ['DiveSlam', 3, 4, 10], 62: ['ReadyArms', 0, 1, 6] }],
  'Double-Edge': [PB_MH_BRACES, { 0: ['Barrels', 0, 7, 2, true], 12: ['ShoulderRam', 3, 5, 9] }],
  Facade: [{ 0: ['Reels', 0, 2, 8] }, { 0: ['CrossLeap', 0, 0] }, { 0: ['DiveSlam', 2, 2], 4: ['DiveSlam', 3, 4, 8] }],
  'Giga Impact': [{ 0: ['Flexes', 0, 3, 11] }, { 0: ['Barrels', 0, 7, 1, true], 9: ['ShoulderRam', 3, 5, 10] }],
  Headbutt: [{ 0: ['ReadyArms', 0, 1, 5] }, PB_MH_RUNS, PB_MH_RUNS, { 0: ['Barrels', 0, 1, 3] }, { 0: ['ShoulderRam', 3, 5, 6] }],
  'Heavy Slam': [{ 0: ['LeapsUp', 0, 2, 8], 24: ['DiveSlam', 1, 1], 34: ['DiveSlam', 2, 2] }, { 0: ['DiveSlam', 3, 4, 14] }],
  'High Horsepower': [PB_MH_CHARGES, { 0: ['Barrels', 0, 7, 2, true], 13: ['ShoulderRam', 3, 5, 9] }],
  'Skull Bash': [{ 0: ['GuardArms', 0, 1, 24] }, { 0: ['Barrels', 0, 7, 1, true], 5: ['ShoulderRam', 3, 5, 8] }],
  'Take Down': [PB_MH_BRACES, PB_MH_CHARGES, PB_MH_CHARGES, { 0: ['ShoulderRam', 2, 3, 3] }, { 0: ['Reels', 0, 2, 4] }, { 0: ['LeapsUp', 3, 4, 8] }],
  // what it holds in its hands
  'Seismic Toss': [{ 0: ['SeizesIt', 0, 1, 4] }, { 0: ['SeizesIt', 2, 2] }, { 0: ['Hoists', 0, 2, 5] }, { 0: ['ThrowsDown', 1, 3, 5] }],
  Strength: [PB_MH_BRACES, PB_MH_RUNS, { 0: ['SeizesIt', 1, 4, 2] }, { 0: ['Hoists', 0, 2, 5] }, { 0: ['Hoists', 2, 2], 4: ['HurlsRock', 2, 3, 3], 24: ['HurlsRock', 4, 4] }, { 0: ['ShowsOff', 0, 3, 5] }],
  // the ground
  Dig: [{ 0: ['LeapsUp', 0, 2, 7] }, { 0: ['RollsUp', 0, 3, 2, true] }, { 0: ['RisingFist', 1, 4, 5], 24: ['LeapsUp', 3, 4, 8] }],
  Earthquake: [{ 0: ['PoundsGround', 0, 1, 16], 32: ['CrossLeap', 0, 0], 48: ['PoundsGround', 2, 4, 9] }],
  'Rock Blast': [{ 0: ['LiftsUp', 0, 2, 7] }, { 0: ['HurlsRock', 1, 3, 4], 14: ['HurlsRock', 1, 3, 4], 28: ['HurlsRock', 2, 4, 5] }],
  'Rock Climb': [{ 0: ['PoundsGround', 0, 1, 12] }, PB_MH_RUNS, { 0: ['LeapsUp', 1, 2, 4] }, { 0: ['LeapChop', 1, 1] }, { 0: ['LeapChop', 2, 2] }, { 0: ['LeapChop', 3, 5, 6] }],
  'Rock Slide': [{ 0: ['PoundsGround', 0, 1, 6] }, { 0: ['PoundsGround', 2, 2] }, { 0: ['PoundsGround', 3, 3] }, { 0: ['PoundsGround', 1, 1] }, { 0: ['PoundsGround', 2, 2] }, { 0: ['Hoists', 0, 2, 8], 24: ['PointsOut', 0, 4, 9, true] }],
  'Rock Tomb': { Hop: PB_MH_LEAPS, Walk: PB_MH_RUNS, Attack: { 0: ['LeapChop', 1, 3, 4] }, Charge: { 0: ['PoundsGround', 2, 4, 9] } },
  'Stone Edge': { Attack: [{ 0: ['PoundsGround', 0, 1, 8] }, { 0: ['HandChop', 2, 2] }, { 0: ['HandChop', 1, 1] }, { 0: ['HandChop', 1, 1] }, { 0: ['HandChop', 1, 1] }], Charge: { 0: ['Hoists', 0, 2, 5] }, Punch: { 0: ['Straight', 3, 4, 4], 30: ['Straight', 5, 6, 8] } },
  // what it breathes, fires or calls up
  'Fire Blast': [PB_MH_BRACES, { 0: ['PointsOut', 0, 1, 5], 10: ['PointsOut', 2, 4, 8] }],
  Flamethrower: [{ 0: ['ReadyArms', 0, 3, 5], 22: ['PointsOut', 0, 4, 6, true] }],
  'Focus Blast': [{ 0: ['FistsLit', 0, 3, 12] }, { 0: ['HurlsRock', 1, 3, 3], 18: ['HurlsRock', 4, 4] }],
  'Hyper Beam': [PB_MH_BRACES, { 0: ['PointsOut', 0, 0], 8: ['PointsOut', 1, 4, 6, true] }],
  Metronome: [null, { 0: ['PointsOut', 0, 4, 6, true] }, { 0: ['HurlsRock', 2, 3, 4], 30: ['PointsOut', 0, 4, 6, true] }],
  'Rain Dance': [{ 0: ['Flexes', 0, 1, 14] }, { 0: ['FistsHigh', 0, 2, 8] }, { 0: ['ShowsOff', 0, 3, 6] }],
  'Sunny Day': [{ 0: ['Flexes', 0, 0], 12: ['FistsHigh', 0, 2, 9, true] }],
  Toxic: [PB_MH_BRACES, { 0: ['HurlsRock', 1, 3, 4], 20: ['HurlsRock', 4, 4] }],
  // no blow
  'Bulk Up': { Idle: [{ 0: ['ShowsOff', 0, 3, 7], 28: ['ShowsOff', 1, 3, 7], 50: ['Flexes', 0, 3, 14] }, { 0: ['Flexes', 3, 3] }] },
  Counter: { Charge: { 0: ['GuardArms', 0, 0] }, Walk: PB_MH_RUNS, Attack: { 0: ['PaysBack', 3, 4, 3], 6: ['PaysBack', 5, 8, 6] }, Strike: { 0: ['PaysBack', 3, 4, 3], 6: ['PaysBack', 5, 8, 6] } },
  Curse: [{ 0: ['Flexes', 0, 3, 8] }, { 0: ['FistsHigh', 0, 2, 9] }],
  'Double Team': [PB_MH_RUNS],
  Encore: [{ 0: ['ShowsOff', 0, 3, 5, true] }],
  'Light Screen': [{ 0: ['CrossesArms', 0, 2, 7] }],
  Protect: [{ 0: ['CrossesArms', 0, 1, 5] }],
  'Scary Face': [{ 0: ['ReadyArms', 0, 1, 7] }, { 0: ['Flexes', 2, 3, 7] }],
}; // prettier-ignore

/* ----------------------------------------------------------------------------------------------- What of its own it adds */

/** The air it pushes before it as it charges, for `lasts` ticks, and the dust its feet leave. */
const pbMhPushesAir = (lasts) => (b, user) => {
  const { x, y } = user, isLeft = pbMhIsLeft(user); // prettier-ignore
  pbMhBurst(b, 'charge.dust', { x: x + (isLeft ? 12 : -12) * user.scale, y: y + 1 }, { k: pbMhSize(user) * 1.1, ticks: 3, flip: isLeft });
  let was = { x, y };
  pbMhVisual(b, {
    layer: 'top',
    life: lasts + 8,
    draw: (ctx, t, age, { charge: { air } }) => {
      const dx = user.x - was.x, dy = user.y - was.y, isFast = Math.hypot(dx, dy) > 1.2; // prettier-ignore
      was = { x: user.x, y: user.y };
      if (user.hidden || !user.action || (!isFast && age < lasts)) return;
      const way = user.ang, at = pbLmBody(user), k = pbMhSize(user) * 1.05, far = user.radius + 13 * user.scale; // prettier-ignore
      const piece = air[age < lasts ? [0, 1][Math.floor(age / 3) % 2] : Math.min(3, 2 + Math.floor((age - lasts) / 4))];
      pbFxPieceAt(ctx, piece, { x: at.x + Math.cos(way) * far, y: at.y + Math.sin(way) * far }, k, { ...pbFxToward(way), alpha: age < lasts ? 0.85 : (lasts + 8 - age) / 9 });
    },
  });
}; // prettier-ignore

/** The arc of blue light its fist leaves as it comes up. */
function pbMhBlueArc(b, user) {
  const LASTS = 22;
  b.sfx('nm3mach_swish', 0.7, user.x, 0.8);
  pbMhVisual(b, {
    layer: 'top',
    life: LASTS,
    draw: (ctx, t, age, { punch: { blue } }) => {
      if (user.hidden || user.anim !== 'LitUppercut') return;
      pbFxPieceAt(ctx, blue[age < 6 ? 0 : 1], pbMhFeet(user), pbMhSize(user) * 1.15, { flip: pbMhIsLeft(user), alpha: (LASTS - age) / 8 });
    },
  });
}

/** The effects added to a move, by the tick of its playing they come at: (b, user, target) => void. */
const PB_MH_ADDS = {
  'Double-Edge': { 32: pbMhPushesAir(12) },
  'Focus Punch': { 56: pbMhBlueArc },
  'Giga Impact': { 46: pbMhPushesAir(10) },
  'High Horsepower': { 2: pbMhPushesAir(28) },
  'Skull Bash': { 48: pbMhPushesAir(6) },
  'Take Down': { 22: pbMhPushesAir(18) },
};

for (const name in PB_MH_ACTS) PB_MH_LOOKS[name] = pbZrActing(PB_MH_ACTS[name], PB_MH_ADDS[name], '');

/** Seismic Toss: the engine has the foe hang at its feet; Machamp holds it over its head, until it hurls it down. */
const pbMhTosses = PB_MH_LOOKS['Seismic Toss'];
/** One the engine calls too heavy for that (JM5: its weight, Dze: 200 kg) it strains at, bent forward, in vain. */
const pbMhStrains = pbZrActing(
  [...PB_MH_ACTS['Seismic Toss'].slice(0, 2), { 0: ['SeizesIt', 1, 2, 5, true] }, { 0: ['Reels', 0, 2, 6] }],
  undefined,
  '',
);
function* pbMhSeismicToss(b, user, target, move, helpers) {
  if (JM5(target) > Dze) return yield* pbMhStrains(b, user, target, move, helpers);
  const run = pbMhTosses(b, user, target, move, helpers);
  try {
    for (let over = 0; !run.next().done; ) {
      over = Math.min(1, Math.max(0, over + (user.anim === 'Hoists' ? 0.1 : -0.2)));
      if (over > 0) {
        Object.assign(target, { x: pbLmLerp(target.x, user.x, over), y: pbLmLerp(target.y, user.y + 0.5, over) });
        nI(target, pbLmLerp(target.z, user.z + pbMhReach(user), over));
      }
      yield;
    }
  } finally {
    run.return();
  }
} // prettier-ignore
pbMhSeismicToss.pbOwnSize = false;
PB_MH_LOOKS['Seismic Toss'] = pbMhSeismicToss;
