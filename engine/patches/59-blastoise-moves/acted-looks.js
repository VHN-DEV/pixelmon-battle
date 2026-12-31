// Engine patch 59-blastoise-moves: the moves that stay as the engine plays them, acted out in the sheet's poses (pbPkActing, patch 56,
// says how the table is read). Surf is left out: the engine's Surf was drawn for Blastoise.

/** @type {Object<number, PbPkPart>} */
const PB_BL_SKIMS = { 0: ['SprayRun', 0, 1, 3, true] }; // (water sprays up from under it: for moves of Water)
const PB_BL_RAMS = { 0: ['SkullRam', 2, 3, 3, true] };
const PB_BL_GUARDS = { 0: ['GuardBack', 0, 0] };
const PB_BL_OPENS_MOUTH = { 0: ['MouthFire', 0, 1, 9] };
const PB_BL_SPITS = { 0: ['MouthFire', 2, 4, 3, true] };
const PB_BL_CROUCHES = { 0: ['SkullRam', 0, 1, 10] };
const PB_BL_PUNCHES = { 0: ['PunchOut', 2, 4, 5] };
const PB_BL_LIFTS = { 0: ['HoistUp', 0, 1, 4] };
const PB_BL_HOLDS_UP = { 0: ['HoistUp', 2, 2] };
const PB_BL_THROWS = { 0: ['HoistUp', 3, 5, 5] };

const PB_BL_ACTS = {
  // from its cannons and its mouth
  'Aura Sphere': [{ 0: ['CannonFire', 1, 2, 3], 40: ['CannonFire', 3, 7, 3], 55: ['CannonFire', 8, 9, 4] }],
  'Dark Pulse': [{ 0: ['CannonFire', 1, 2, 3], 30: ['CannonFire', 3, 7, 3, true], 110: ['CannonFire', 8, 9, 4] }],
  'Flash Cannon': [{ 0: ['FullSalvo', 0, 7, 3] }, { 0: ['FullSalvo', 8, 12, 2, true], 47: ['FullSalvo', 13, 14, 5] }],
  'Weather Ball': [{ 0: ['SkyCall', 0, 2, 6] }, { 0: ['CannonFire', 3, 7, 3], 15: ['CannonFire', 8, 9, 4] }],
  'Bubble Beam': [PB_BL_OPENS_MOUTH, PB_BL_SPITS, { 0: ['MouthFire', 5, 6, 8], 16: ['TensedUp', 0, 2, 6], 60: ['TensedUp', 3, 4, 7] }], // (it strains as they close in)
  'Dragon Pulse': [PB_BL_OPENS_MOUTH, { 0: ['MouthFire', 2, 4, 3, true], 61: ['MouthFire', 5, 6, 6] }],
  'Hyper Beam': [{ 0: ['MouthFire', 0, 1, 30] }, { 0: ['MouthFire', 2, 4, 3, true], 97: ['MouthFire', 5, 6, 6] }],
  'Signal Beam': [PB_BL_OPENS_MOUTH, { 0: ['MouthFire', 2, 4, 3, true], 50: ['MouthFire', 5, 6, 6] }],
  Scald: [PB_BL_OPENS_MOUTH, PB_BL_SPITS],
  'Icy Wind': [PB_BL_OPENS_MOUTH, PB_BL_SPITS],
  'Mud Shot': [{ 0: ['MouthFire', 0, 1, 3] }, PB_BL_SPITS, { 0: ['MouthFire', 5, 6, 5] }],
  Haze: [PB_BL_OPENS_MOUTH, PB_BL_SPITS],
  Toxic: [PB_BL_OPENS_MOUTH, { 0: ['MouthFire', 2, 4, 4, true], 30: ['MouthFire', 5, 6, 6] }],
  // blows
  Tackle: [PB_BL_CROUCHES, { 0: ['BellyLeap', 0, 2, 3] }, { 0: ['BellyLeap', 3, 5, 6] }],
  'Take Down': [PB_BL_CROUCHES, PB_BL_RAMS, null, { 0: ['BellyLeap', 1, 3, 3] }],
  'Mega Kick': { Charge: { 0: ['TensedUp', 0, 2, 9] }, Walk: PB_BL_RAMS, Attack: { 0: ['DropKick', 0, 1, 4], 8: ['DropKick', 2, 5, 6] } },
  'Double-Edge': [{ 0: ['SkullRam', 0, 1, 12] }, { 0: ['SkullRam', 2, 3, 3, true], 10: ['BellyLeap', 1, 5, 4] }],
  'Giga Impact': [{ 0: ['SkullRam', 0, 1, 16] }, { 0: ['SkullRam', 2, 3, 3, true], 9: ['SkullRam', 4, 5, 8] }],
  Facade: [{ 0: ['TensedUp', 0, 2, 7] }, { 0: ['BellyLeap', 0, 2, 3] }, { 0: ['BellyLeap', 3, 5, 5] }],
  'Body Press': [{ 0: ['BigLeap', 0, 0] }, { 0: ['BigLeap', 1, 1] }, { 0: ['BigLeap', 2, 4, 4] }, { 0: ['BigLeap', 5, 8, 6] }],
  'Body Slam': [{ 0: ['BigLeap', 0, 1, 5], 10: ['BigLeap', 2, 7, 5], 41: ['BigLeap', 8, 8], 58: ['HeadDip', 3, 4, 6] }],
  Bite: [{ 0: ['HeadToss', 0, 1, 7] }, { 0: ['HeadToss', 1, 1], 11: ['HeadToss', 1, 3, 3] }],
  Crunch: [{ 0: ['HeadToss', 0, 1, 8] }, null, null, { 0: ['HeadToss', 1, 1], 16: ['HeadToss', 2, 3, 6] }],
  Headbutt: [{ 0: ['SkullRam', 0, 0] }, null, null, { 0: ['HeadDip', 0, 1, 3] }, { 0: ['HeadDip', 2, 4, 5] }],
  'Zen Headbutt': [{ 0: ['SkullRam', 0, 0] }, { 0: ['SkullRam', 0, 0], 5: ['HeadDip', 1, 4, 3] }],
  Waterfall: [{ 0: ['SkullRam', 0, 1, 11] }, { 0: ['HeelFlip', 1, 4, 4] }],
  Liquidation: [{ 0: ['ArmSwat', 0, 0] }, PB_BL_SKIMS, { 0: ['ArmSwat', 1, 5, 3] }],
  'Fake Out': [null, { 0: ['ArmSwat', 0, 0] }, { 0: ['ArmSwat', 0, 3, 3] }, { 0: ['JetFlip', 1, 5, 3] }, { 0: ['ArmSwat', 4, 5, 4] }],
  'Brick Break': [null, { 0: ['Cartwheel', 0, 7, 2, true] }, { 0: ['ClawSwipe', 1, 2, 1] }, { 0: ['ClawSwipe', 2, 5, 5] }],
  'Rock Smash': [{ 0: ['ClawSwipe', 0, 0] }, { 0: ['ClawSwipe', 1, 1] }, { 0: ['ClawSwipe', 2, 3, 7] }, { 0: ['ClawSwipe', 3, 5, 6] }],
  'Ice Punch': [{ 0: ['PunchOut', 0, 1, 11] }, null, PB_BL_PUNCHES],
  'Dynamic Punch': [{ 0: ['PunchOut', 0, 1, 18] }, null, { 0: ['PunchOut', 1, 4, 3] }],
  'Focus Punch': [{ 0: ['PunchOut', 0, 1, 23] }, { 0: ['BigLeap', 3, 4, 3] }, { 0: ['PunchOut', 1, 4, 4] }, { 0: ['TensedUp', 3, 4, 7] }],
  'Focus Blast': [{ 0: ['TensedUp', 0, 2, 6] }, { 0: ['PunchOut', 1, 4, 4] }],
  Counter: [PB_BL_GUARDS, PB_BL_RAMS, { 0: ['PunchOut', 0, 1, 2] }, PB_BL_PUNCHES], // (once hit: until then it waits in its guard, patch 124)
  'Mirror Coat': [PB_BL_GUARDS, { 0: ['TensedUp', 2, 4, 6] }],
  'Iron Tail': [{ 0: ['BackSweep', 0, 0] }, { 0: ['BackSweep', 0, 0], 7: ['BigLeap', 1, 4, 3], 17: ['BackSweep', 2, 5, 4] }],
  'Dragon Tail': [null, { 0: ['BackSweep', 0, 1, 4] }, { 0: ['BackSweep', 2, 5, 4] }],
  'Ice Spinner': [{ 0: ['HandSpin', 0, 2, 2], 6: ['HandSpin', 3, 4, 2, true], 20: ['HandSpin', 5, 5] }, { 0: ['HandSpin', 6, 8, 3] }],
  Outrage: [{ 0: ['Bellow', 0, 9, 4] }, PB_BL_RAMS, { 0: ['ClawSwipe', 1, 5, 2] }, PB_BL_RAMS, { 0: ['ArmSwat', 0, 5, 2] }, PB_BL_RAMS, { 0: ['BackSweep', 1, 5, 2] }, PB_BL_RAMS, { 0: ['SlamDown', 2, 5, 5] }],
  'Seismic Toss': [{ 0: ['ClawSwipe', 0, 1, 4] }, PB_BL_LIFTS, PB_BL_HOLDS_UP, PB_BL_THROWS],
  Strength: [{ 0: ['TensedUp', 0, 2, 3] }, null, PB_BL_LIFTS, PB_BL_HOLDS_UP, PB_BL_THROWS, { 0: ['TensedUp', 3, 4, 8] }],
  Rollout: [{ 0: ['SkullRam', 0, 1, 7] }, { 0: ['ShellRoll', 0, 3, 2, true] }, { 0: ['HeadDip', 3, 4, 4] }],
  Dig: [{ 0: ['JetFlip', 0, 2, 7] }, { 0: ['ShellRoll', 0, 3, 2, true] }, { 0: ['HeadToss', 1, 3, 9] }],
  // rock, ground and ice
  Avalanche: [{ 0: ['TensedUp', 0, 2, 6], 48: ['SlamDown', 0, 5, 4], 100: ['HeadDip', 3, 4, 6] }],
  Blizzard: [{ 0: ['SkyCall', 0, 2, 6] }, { 0: ['Bellow', 4, 7, 3, true] }],
  'Muddy Water': [{ 0: ['SkyCall', 0, 2, 8] }, { 0: ['SprayRun', 0, 1, 4, true] }],
  'Rock Climb': [{ 0: ['SlamDown', 0, 1, 12] }, { 0: ['BigLeap', 1, 4, 6] }, { 0: ['BigLeap', 5, 6, 4] }, null, null, null, { 0: ['SlamDown', 3, 5, 3] }],
  'Rock Slide': [{ 0: ['SlamDown', 0, 1, 9] }, { 0: ['SlamDown', 2, 5, 4] }, { 0: ['Bellow', 4, 7, 3, true] }],
  'Rock Tomb': [{ 0: ['BigLeap', 0, 0] }, { 0: ['BigLeap', 1, 6, 3] }, { 0: ['BigLeap', 7, 8, 3] }, { 0: ['SlamDown', 2, 5, 3] }, { 0: ['SlamDown', 5, 5], 20: ['TensedUp', 1, 2, 5] }, { 0: ['BigLeap', 0, 0] }, { 0: ['BigLeap', 1, 7, 3] }, { 0: ['BigLeap', 8, 8] }],
  'Smack Down': [{ 0: ['HoistUp', 0, 0] }, { 0: ['HoistUp', 1, 1], 7: ['HoistUp', 2, 2] }, { 0: ['HoistUp', 3, 5, 3] }],
  Earthquake: [{ 0: ['BigLeap', 0, 0], 2: ['BigLeap', 1, 7, 4], 30: ['BigLeap', 8, 8], 46: ['SlamDown', 4, 5, 8], 66: ['HeadDip', 3, 4, 6] }],
  // no blow
  Protect: [PB_BL_GUARDS],
  Reflect: [PB_BL_GUARDS],
  'Iron Defense': [{ 0: ['ShellPop', 0, 0], 52: ['ShellPop', 1, 5, 4] }],
  'Shell Smash': [{ 0: ['ShellPop', 0, 0] }, { 0: ['ShellPop', 1, 5, 6] }],
  Curse: [PB_BL_GUARDS, { 0: ['TensedUp', 0, 4, 6] }],
  'Double Team': [PB_BL_SKIMS],
  Refresh: [{ 0: ['TensedUp', 0, 4, 5] }],
  'Rain Dance': [{ 0: ['SkyCall', 0, 2, 6] }, { 0: ['CannonsUp', 1, 2, 4, true] }, null],
  Hail: [{ 0: ['SkyCall', 0, 2, 6] }, { 0: ['Bellow', 4, 7, 3, true] }],
  'Scary Face': [{ 0: ['Bellow', 0, 3, 5] }, { 0: ['Bellow', 4, 7, 3, true] }],
  'Follow Me': [{ 0: ['Cartwheel', 0, 7, 3], 24: ['Beckon', 0, 5, 7] }, { 0: ['Beckon', 1, 4, 5, true] }],
  Yawn: [{ 0: ['HeadDip', 0, 1, 5] }, { 0: ['MouthFire', 1, 3, 8] }],
}; // prettier-ignore

/** A look with more to it: `adds(b, user, target)` starts that, and returns what each of its ticks does besides. */
function pbBlAdding(look, adds) {
  function* more(b, user, target, move, helpers) {
    const run = look(b, user, target, move, helpers), tick = adds(b, user, target);
    try {
      while (!run.next().done) {
        tick();
        yield;
      }
    } finally {
      run.return();
    }
  }
  more.pbOwnSize = false;
  return more;
}

/** Earthquake: the ground bursts up on both sides of it, larger the second time, where it comes down. */
function pbBlQuakes(b, user) {
  let wasUp = false;
  return () => {
    if (wasUp && user.z < 1) {
      const at = { x: user.x, y: user.y + 3 };
      pbBlVisual(b, { layer: 'depth', y: () => at.y, owner: 'arena', life: 24, draw: (ctx, t, age, fx) => pbFxPieceAt(ctx, pbFxOnce(fx.earth.arcs, age / 20), at, user.scale * 0.65, { alpha: (24 - age) / 6 }) });
    }
    wasUp = user.z >= 1;
  };
}

/** Bubble Beam: a great bubble closes round the target when the last of them strike it, and bursts. */
function pbBlBubbles(b, user, target) {
  let hp = target.hp, blows = 0;
  return () => {
    if (target.hp < hp && ++blows === 4) {
      const LIFE = 26, big = (target.bodyH * 1.5) / 35;
      pbBlVisual(b, {
        layer: 'top',
        life: LIFE,
        draw: (ctx, t, age, { bubble }) => pbLmCanHit(target) && pbFxPieceAt(ctx, bubble.large[0], pbLmBody(target), big * Math.min(1, 0.4 + age / 12) * (1 + 0.04 * Math.sin(t * 0.4)), { alpha: 0.8 }),
      });
    }
    if (target.hp < hp) for (const side of [-1, 1]) pbBlBurst(b, 'bubble.small', { x: target.x + side * b.vrng.range(4, 14), y: target.y - target.bodyH * b.vrng.range(0.2, 1) }, { k: user.scale * 0.6, ticks: 12, grow: 0.8 });
    hp = target.hp;
  };
}

/** Rapid Spin and Gyro Ball: drawn into its shell, turning faster and faster until it is off the target; `isWet`: flinging off water. */
const pbBlSpins = (isWet) => {
  function* look(b, user, target, move, { plain }) {
    if (!pbBlHasPoses(user)) return yield* plain();
    let spun = null; // (the last tick it was whirling at the target, none before)
    const bands = pbBlVisual(b, {
      layer: 'top',
      draw: (ctx, t, age, fx) => {
        if (user.hidden || user.anim !== 'ShellSpin' || !(user.freezeFrame > 2 && user.freezeFrame < 8)) return;
        const at = pbTfMiddle(user);
        if (isWet) pbFxPieceAt(ctx, pbFxFrame(fx.band.water, t, 2), { x: at.x, y: at.y + 2 }, user.scale * 0.62, { alpha: spun === null ? 0.6 : 0.95 });
      },
    });
    try {
      yield* pbTfActed(user, plain, ({ i }) => {
        if (user.ghost) spun = i;
        const n = user.ghost ? 4 + (i % 4) : spun === null ? (i < 12 ? Math.floor(i / 4) : 3 + (Math.floor(i / 2) % 5)) : Math.min(10, 8 + Math.floor((i - spun) / 4));
        user.tilt = 0;
        pbLsHold(user, 'ShellSpin', n);
        if (isWet && n > 2 && n < 8 && i % 2 === 0) pbBlDrops(b, { x: user.x, y: user.y - user.z - user.bodyH * 0.3 }, 2, { speed: [1.6, 3.6] });
      }, true);
    } finally {
      bands.dead = true;
    }
  }
  look.pbOwnSize = false;
  return look;
};

for (const [name, acts] of Object.entries(PB_BL_ACTS)) PB_BL_LOOKS[name] = pbPkActing(acts, pbBlHasPoses);
Object.assign(PB_BL_LOOKS, {
  'Rapid Spin': pbBlSpins(true),
  'Gyro Ball': pbBlSpins(false),
  Earthquake: pbBlAdding(PB_BL_LOOKS.Earthquake, pbBlQuakes),
  'Bubble Beam': pbBlAdding(PB_BL_LOOKS['Bubble Beam'], pbBlBubbles),
});
