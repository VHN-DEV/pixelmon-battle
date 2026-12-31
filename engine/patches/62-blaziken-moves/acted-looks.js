// Engine patch 62-blaziken-moves: Blaziken's other moves are the engine's own playing, acted out in the poses of the Smash sheet
// (pbPkActing, patch 56, says how the table is read), some with the sheet's effects added.

/** @type {Object<number, PbPkPart>} */
const PB_BZ_CROUCHES = { 0: ['DiveKick', 0, 1, 5] }, PB_BZ_SPRINTS = { 0: ['Sprint', 0, 8, 2, true] }, PB_BZ_STANDS_UP = { 0: ['Landing', 0, 3, 5] }, PB_BZ_IS_SPENT = { 0: ['Landing', 0, 1, 14, true] }; // prettier-ignore
const PB_BZ_CHARGES = { 0: ['FistsCharge', 2, 5, 5, true] }, PB_BZ_LEANS_IN = { 0: ['FistRaise', 1, 2, 7, true] }, PB_BZ_BRACES = { 0: ['GuardUp', 0, 3, 3] }; // prettier-ignore
const PB_BZ_AIMS = { 0: ['FireToss', 0, 3, 5] }, PB_BZ_TOSSES = { 0: ['FireToss', 4, 7, 5] }, PB_BZ_LEAPS = { 0: ['Vault', 2, 7, 4] }; // prettier-ignore
const PB_BZ_DRAWS_BACK = { 0: ['StraightPunch', 0, 2, 6] }, PB_BZ_PUNCHES = { 0: ['StraightPunch', 3, 10, 3] }, PB_BZ_CHOPS = { 0: ['HandChop', 3, 6, 4] }; // prettier-ignore
const PB_BZ_TURNS_OVER = { 0: ['FireRoll', 2, 4, 3, true] }, PB_BZ_RAMS = { 0: ['FireRoll', 6, 7, 3, true] }, PB_BZ_AXES = { 0: ['AxeKick', 3, 8, 4] }; // prettier-ignore
const PB_BZ_SIDE_KICKS = { 0: ['SideKick', 2, 6, 4] }, PB_BZ_RISING_KICKS = { 0: ['RisingKick', 2, 6, 4] }; // prettier-ignore

const PB_BZ_ACTS = {
  // its feet
  'High Jump Kick': [PB_BZ_CROUCHES, PB_BZ_LEAPS, { 0: ['SideKick', 1, 2, 1] }, { 0: ['SideKick', 3, 5, 3], 14: ['BicycleKick', 1, 6, 3] }, PB_BZ_STANDS_UP],
  'Double Kick': { Walk: PB_BZ_SPRINTS, Attack: { 0: ['SideKick', 1, 5, 2], 13: ['RisingKick', 1, 6, 2] }, Charge: PB_BZ_STANDS_UP },
  'Low Kick': [{ 0: ['LegSweep', 0, 0] }, { 0: ['LegSweep', 1, 6, 4] }],
  'Mega Kick': { Charge: PB_BZ_CHARGES, Walk: PB_BZ_SPRINTS, Kick: { 0: ['DiveKick', 2, 2], 6: ['SideKick', 2, 6, 6] } },
  Bounce: [{ 0: ['Vault', 0, 1, 6] }, { 0: ['Vault', 2, 7, 4], 30: ['DiveKick', 2, 4, 4] }],
  'Knock Off': { Charge: [PB_BZ_CROUCHES, PB_BZ_STANDS_UP], Swing: { 0: ['RisingKick', 0, 1, 2] }, Kick: PB_BZ_RISING_KICKS },
  Acrobatics: [PB_BZ_CROUCHES, PB_BZ_TURNS_OVER, null, PB_BZ_SIDE_KICKS, PB_BZ_TURNS_OVER, PB_BZ_RISING_KICKS, PB_BZ_TURNS_OVER, { 0: ['AxeKick', 2, 3, 3] }, PB_BZ_TURNS_OVER],
  'Aerial Ace': [{ 0: ['SlipAway', 0, 3, 4] }, { 0: ['Sprint', 0, 8, 2], 12: ['RisingKick', 2, 6, 4] }],
  'Quick Attack': [{ 0: ['Sprint', 0, 8, 2], 12: ['KneeLift', 2, 6, 3] }],
  'U-turn': [{ 0: ['SlipAway', 0, 2, 4] }, { 0: ['DiveKick', 2, 4, 4] }, { 0: ['BicycleKick', 1, 6, 3], 18: ['Tumble', 1, 5, 4] }],
  'Body Slam': [{ 0: ['Vault', 0, 1, 5], 10: ['Vault', 2, 7, 4], 36: ['DiveKick', 3, 7, 5] }, { 0: ['DiveKick', 3, 7, 5] }],
  Earthquake: [{ 0: ['Vault', 0, 1, 5], 10: ['Vault', 2, 7, 4], 34: ['AxeKick', 2, 2], 38: ['AxeKick', 3, 8, 6] }],
  'Stone Edge': { Charge: [PB_BZ_CROUCHES, PB_BZ_LEAPS, PB_BZ_STANDS_UP], Kick: [{ 0: ['RisingKick', 1, 6, 3] }, { 0: ['SideKick', 1, 5, 3], 18: ['KickBarrage', 1, 7, 2] }, { 0: ['AxeKick', 1, 8, 2] }], Swing: { 0: ['BackKick', 0, 2, 2] } },
  'Rock Slide': [{ 0: ['Vault', 0, 1, 8] }, { 0: ['AxeKick', 1, 8, 4] }, { 0: ['FistRaise', 0, 7, 5] }],
  'Rock Tomb': [PB_BZ_LEAPS, PB_BZ_SPRINTS, PB_BZ_LEAPS, { 0: ['AxeKick', 2, 8, 2] }, PB_BZ_CHARGES, PB_BZ_LEAPS, PB_BZ_SPRINTS, PB_BZ_STANDS_UP],
  // its fists
  'Focus Punch': [{ 0: ['StraightPunch', 0, 2, 15] }, PB_BZ_SPRINTS, { 0: ['StraightPunch', 3, 10, 4] }, PB_BZ_STANDS_UP],
  'Dynamic Punch': [{ 0: ['StraightPunch', 0, 2, 12] }, PB_BZ_SPRINTS, { 0: ['StraightPunch', 3, 10, 4] }],
  'Thunder Punch': [PB_BZ_DRAWS_BACK, PB_BZ_SPRINTS, null, null, { 0: ['StraightPunch', 2, 3, 2] }, { 0: ['StraightPunch', 4, 10, 3] }],
  'Poison Jab': [{ 0: ['StraightPunch', 0, 2, 5] }, { 0: ['StraightPunch', 3, 6, 3] }, { 0: ['StraightPunch', 7, 10, 3] }],
  'Close Combat': {
    Charge: [PB_BZ_CROUCHES, { 0: ['StraightPunch', 0, 2, 3] }, PB_BZ_STANDS_UP],
    Walk: PB_BZ_SPRINTS,
    Attack: { 0: ['FistJab', 1, 3, 2] },
    Double: [{ 0: ['RisingHook', 1, 4, 2] }, { 0: ['KneeLift', 1, 5, 2] }],
    Swing: [{ 0: ['ElbowKnee', 1, 5, 2] }, { 0: ['HandChop', 2, 5, 2] }],
    Kick: [{ 0: ['KickBarrage', 1, 7, 2] }, { 0: ['RisingKick', 1, 5, 1] }, { 0: ['StraightPunch', 3, 6, 2] }],
  },
  Facade: [PB_BZ_SPRINTS, { 0: ['StraightPunch', 2, 4, 2] }, { 0: ['StraightPunch', 5, 10, 3] }],
  'Rock Smash': [PB_BZ_DRAWS_BACK, PB_BZ_DRAWS_BACK, { 0: ['HandChop', 2, 3, 2] }, PB_BZ_CHOPS],
  'Brick Break': [PB_BZ_SPRINTS, { 0: ['HandChop', 0, 1, 9] }, { 0: ['HandChop', 2, 2] }, { 0: ['HandChop', 3, 6, 5] }],
  Revenge: { Swing: [{ 0: ['GuardUp', 0, 3, 3] }, PB_BZ_STANDS_UP], Walk: PB_BZ_SPRINTS, Kick: { 0: ['SplitKick', 0, 2, 2] }, Attack: { 0: ['SplitKick', 3, 8, 4] } },
  Counter: [PB_BZ_BRACES, PB_BZ_SPRINTS, { 0: ['StraightPunch', 0, 2, 2] }, PB_BZ_PUNCHES], // (once hit: until then it waits in its guard, patch 124)
  Superpower: [PB_BZ_CHARGES, PB_BZ_LEAPS, PB_BZ_AXES, PB_BZ_IS_SPENT],
  'Seismic Toss': [{ 0: ['Clinch', 0, 1, 3] }, { 0: ['Clinch', 2, 5, 2] }, { 0: ['Vault', 2, 7, 4], 26: ['FistRaise', 3, 5, 6, true] }, { 0: ['FistRaise', 5, 7, 4] }, PB_BZ_STANDS_UP],
  Strength: [{ 0: ['FistsCharge', 2, 5, 3] }, PB_BZ_SPRINTS, { 0: ['Clinch', 0, 5, 2] }, { 0: ['FistRaise', 0, 5, 5] }, { 0: ['FistRaise', 5, 7, 5], 15: ['StraightPunch', 5, 10, 4] }, PB_BZ_STANDS_UP],
  // its claws
  Slash: [{ 0: ['HandChop', 0, 2, 6] }, null, { 0: ['HandChop', 2, 5, 3] }, null],
  Cut: [{ 0: ['StraightPunch', 0, 2, 4] }, PB_BZ_SPRINTS, { 0: ['HandChop', 1, 2, 3] }, PB_BZ_CHOPS],
  'Night Slash': [{ 0: ['HandChop', 0, 2, 8] }, PB_BZ_CHOPS],
  'Shadow Claw': [{ 0: ['HandChop', 0, 2, 10] }, PB_BZ_CHOPS, PB_BZ_BRACES],
  'Crush Claw': [PB_BZ_SPRINTS, { 0: ['StraightPunch', 0, 2, 7] }, { 0: ['HandChop', 2, 6, 5] }, PB_BZ_STANDS_UP],
  'Fury Cutter': [PB_BZ_SPRINTS, { 0: ['HandChop', 3, 3] }, null, { 0: ['RisingHook', 1, 4, 2] }, null, PB_BZ_STANDS_UP],
  // all of it
  'Double-Edge': [{ 0: ['FireRoll', 0, 1, 12] }, { 0: ['FireRoll', 6, 7, 2, true], 14: ['Landing', 0, 3, 5] }],
  'Take Down': [{ 0: ['FireRoll', 0, 1, 10] }, PB_BZ_SPRINTS, null, PB_BZ_RAMS, null, PB_BZ_STANDS_UP],
  'Giga Impact': [PB_BZ_CHARGES, { 0: ['FireRoll', 6, 7, 2, true], 12: ['Landing', 0, 3, 6] }, PB_BZ_IS_SPENT],
  Headbutt: [PB_BZ_SPRINTS, PB_BZ_SPRINTS, PB_BZ_SPRINTS, PB_BZ_RAMS, PB_BZ_STANDS_UP],
  'Rock Climb': [PB_BZ_LEAPS, PB_BZ_LEAPS, PB_BZ_LEAPS, { 0: ['KneeLift', 2, 6, 4] }],
  Feint: [{ 0: ['SlipAway', 1, 3, 2] }, PB_BZ_SPRINTS, { 0: ['FistJab', 1, 3, 4] }],
  Dig: [{ 0: ['Vault', 0, 7, 3] }, PB_BZ_TURNS_OVER, { 0: ['SkyUpper', 3, 10, 5] }],
  'Temper Flare': { Double: { 0: ['LegUp', 3, 5, 3], 9: ['Landing', 1, 2, 2], 13: ['LegUp', 3, 5, 3], 22: ['Landing', 1, 2, 2], 26: ['LegUp', 3, 5, 3], 35: ['Landing', 1, 2, 2], 39: ['LegUp', 3, 5, 3], 48: ['Landing', 1, 2, 2] }, Walk: PB_BZ_SPRINTS, Attack: PB_BZ_RISING_KICKS },
  // fire, light and what it throws
  'Fire Blast': [PB_BZ_CHARGES, { 0: ['FistRaise', 2, 2] }],
  Flamethrower: [{ 0: ['FistsCharge', 2, 5, 6], 22: ['FistRaise', 1, 2, 7, true] }],
  'Scorching Sands': [{ 0: ['FistsCharge', 2, 5, 7] }, { 0: ['FistRaise', 1, 2, 7, true] }],
  Overheat: [PB_BZ_CHARGES, PB_BZ_LEANS_IN, PB_BZ_IS_SPENT],
  'Heat Wave': [PB_BZ_CHARGES, { 0: ['RisingKick', 1, 6, 4] }, { 0: ['LegSweep', 1, 6, 4] }, { 0: ['RisingKick', 1, 6, 4], 28: ['Landing', 0, 3, 6] }],
  'Solar Beam': [PB_BZ_CHARGES, PB_BZ_LEANS_IN],
  'Hyper Beam': [PB_BZ_CHARGES, PB_BZ_LEANS_IN, PB_BZ_IS_SPENT],
  'Aura Sphere': { Charge: { 0: ['FireToss', 0, 3, 13], 56: ['FireToss', 4, 7, 5] }, Strike: PB_BZ_TOSSES },
  'Focus Blast': [{ 0: ['FireToss', 0, 3, 13] }, PB_BZ_TOSSES],
  Swift: [{ 0: ['FireToss', 0, 3, 3] }, PB_BZ_TOSSES],
  Toxic: [PB_BZ_AIMS, PB_BZ_TOSSES],
  // no blow
  Protect: [PB_BZ_BRACES],
  'Bulk Up': { Hop: { 0: ['FistRaise', 0, 2, 2] }, Slam: { 0: ['FistJab', 1, 2, 4], 7: ['RisingHook', 1, 3, 3], 14: ['FistJab', 1, 2, 4], 21: ['RisingHook', 1, 3, 3], 30: ['FistRaise', 2, 5, 3], 42: ['FistRaise', 4, 5, 8, true] } },
  'Focus Energy': [{ 0: ['FistsCharge', 2, 5, 5], 22: ['FistRaise', 2, 5, 4], 38: ['FistRaise', 4, 5, 8, true] }, { 0: ['FistRaise', 4, 5, 8, true], 34: ['FistRaise', 6, 7, 5] }],
  'Swords Dance': { Charge: [PB_BZ_CROUCHES, PB_BZ_STANDS_UP], Swing: { 0: ['BicycleKick', 0, 6, 3] }, Double: { 0: ['LegUp', 3, 9, 4] } },
  Agility: [{ 0: ['LegUp', 2, 5, 3], 14: ['Sprint', 0, 8, 2, true] }],
  'Double Team': [PB_BZ_SPRINTS],
  'Mirror Move': [{ 0: ['LegUp', 3, 9, 6] }],
  'Sunny Day': [{ 0: ['Win', 8, 17, 4], 40: ['Win', 14, 17, 4, true] }],
  Curse: [{ 0: ['GuardUp', 0, 3, 8] }, PB_BZ_CHARGES, { 0: ['FistsCharge', 2, 5, 5, true], 40: ['Landing', 2, 3, 5] }],
  Defog: [{ 0: ['LegUp', 2, 5, 5] }, { 0: ['BicycleKick', 0, 6, 4], 26: ['Landing', 0, 3, 5] }],
}; // prettier-ignore

/* ------------------------------------------------------------------------------------------------------- the effects added */

const pbBzGuardFire = (b, user) => pbBzFireOf(b, user, 'guard.fire', 'GuardUp', 0);
const pbBzRingFire = (b, user) => pbBzFireOf(b, user, 'ring.fire', 'FistRaise', 2, { life: 20 });
/** Fire shooting up out of the ground where it stamps. */
const pbBzStampFire = (b, user) => {
  const isLeft = Math.cos(user.ang) < 0;
  pbBzErupts(b, user.x + (isLeft ? -9 : 9) * user.scale, user.y + 2, pbBzSize(user) * 0.85, { from: 'plume', flip: isLeft });
};

/** The effects added to a move, by the tick of its playing they come at: (b, user, target) => void. */
const PB_BZ_ADDS = {
  Protect: { 2: pbBzGuardFire },
  'Focus Energy': { 23: pbBzRingFire },
  'Bulk Up': { 37: pbBzRingFire },
  'Heat Wave': { 32: (b, user) => pbBzFireOf(b, user, 'arc.fire', 'RisingKick', 2), 60: (b, user) => pbBzFireOf(b, user, 'round.fire', 'LegSweep', 2), 90: (b, user) => pbBzFireOf(b, user, 'arc.fire', 'RisingKick', 2) },
  'Temper Flare': { 10: pbBzStampFire, 23: pbBzStampFire, 36: pbBzStampFire, 46: (b, user, target) => pbLmDistance(user, target) < user.radius + target.radius + 20 && [-1, 1].forEach((side) => pbBzErupts(b, target.x + side * 5, target.y + 1, pbBzSize(user) * 1.3, { flip: side < 0 })) },
}; // prettier-ignore

/** Whether fighter `f` has every pose that `acts` name: Mega Blaziken has only some (it plays the engine's own anims then). */
const pbBzHasPoses = (acts) => {
  const poses = [...JSON.stringify(acts).matchAll(/\["(\w+)",/g)].map(([, pose]) => pose);
  return (f) => poses.every((pose) => f.sp?.anims?.[pose]);
};
for (const [name, acts] of Object.entries(PB_BZ_ACTS)) PB_BZ_LOOKS[name] = pbDcActing(acts, PB_BZ_ADDS[name], pbBzHasPoses(acts));

/** The look of a move the engine has it strike in with its back to the target, as a horse kicks: it turns round to it in its `poses`. */
function pbBzTurnsTo(poses, acted) {
  function* look(b, user, ...rest) {
    const run = acted(b, user, ...rest);
    try {
      while (!run.next().done) {
        const { ang, dir } = user;
        if (poses.includes(user.anim)) user.face(ang + Math.PI);
        yield;
        Object.assign(user, { ang, dir }); // (the playing goes on with its own way)
      }
    } finally {
      run.return();
    }
  }
  look.pbOwnSize = false;
  return look;
}
PB_BZ_LOOKS['Double Kick'] = pbBzTurnsTo(['SideKick', 'RisingKick'], PB_BZ_LOOKS['Double Kick']);
