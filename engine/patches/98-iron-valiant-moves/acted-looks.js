// Engine patch 98-iron-valiant-moves: Iron Valiant's other moves are the engine's own playing, acted out in the poses of the Smash sheet
// (pbPkActing, patch 56, says how the table is read), some with its effects added. Sleep Talk stays as it is: it does it asleep; and
// Spirit Break, Close Combat and Psycho Cut, which the engine drew for Iron Valiant itself, blades of light on both arms of its own sprite.

/** @type {Object<number, PbPkPart>} */
const PB_IV_RUNS = { 0: ['LeanRun', 0, 7, 2, true] }, PB_IV_DASHES = { 0: ['LineDash', 0, 1, 2, true] }, PB_IV_REACHES = { 0: ['PalmHold', 0, 2, 5], 15: ['PalmHold', 1, 2, 9, true] }; // prettier-ignore
const PB_IV_PALM_UP = { 0: ['HandHigh', 0, 1, 9] }, PB_IV_PUSHES = { 0: ['PalmOut', 1, 2, 4] }, PB_IV_FIST_BACK = { 0: ['PalmOut', 0, 0] }, PB_IV_FIST_UP = { 0: ['PalmOut', 1, 1] }, PB_IV_FIST = { 0: ['PalmOut', 2, 2] }; // prettier-ignore
/** It holds what it gathers before its palm, its arm stretched out, so that it lies clear of its head. */
const PB_IV_HOLDS_BALL = { 0: ['PalmOut', 0, 2, 4] }; // prettier-ignore
/** It drives its glaive into the ground, and the ground changes. */
const PB_IV_PLANTS = [{ 0: ['DropCleave', 0, 2, 8] }, { 0: ['DropCleave', 3, 5, 6] }];

const PB_IV_ACTS = {
  // its glaive
  'Fury Cutter': [PB_IV_RUNS, { 0: ['WideCut', 0, 0] }, { 0: ['WideCut', 1, 3, 3] }, { 0: ['SweepingCut', 1, 1] }, { 0: ['SweepingCut', 2, 4, 4] }, PB_IV_RUNS],
  'Icy Wind': [{ 0: ['BladeGuard', 0, 0] }, { 0: ['WideCut', 0, 4, 5] }],
  'Knock Off': [{ 0: ['HighSweep', 0, 1, 6] }, PB_IV_RUNS, { 0: ['HighSweep', 1, 4, 4] }],
  'Leaf Blade': [{ 0: ['SweepingCut', 0, 1, 7] }, { 0: ['SweepingCut', 1, 4, 5] }, { 0: ['RisingCut', 2, 5, 4] }],
  Liquidation: [{ 0: ['UnderCut', 0, 1, 11] }, PB_IV_DASHES, { 0: ['UnderCut', 2, 5, 5] }],
  'Poison Jab': [{ 0: ['LongThrust', 0, 1, 8] }, { 0: ['LongThrust', 1, 1], 5: ['LongThrust', 2, 2] }, { 0: ['LongThrust', 0, 0] }],
  'Shadow Claw': [{ 0: ['HighSweep', 0, 1, 14] }, { 0: ['HighSweep', 1, 3, 3] }, { 0: ['HighSweep', 3, 4, 6] }],
  'Throat Chop': [{ 0: ['AirCleave', 0, 1, 9] }, PB_IV_RUNS, { 0: ['AirCleave', 2, 5, 4] }],
  'X-Scissor': [{ 0: ['BladeGuard', 0, 0] }, PB_IV_RUNS, { 0: ['SweepingCut', 2, 4, 6] }],
  'Swords Dance': [{ 0: ['BladeCast', 0, 1, 4], 8: ['BladeCast', 2, 3, 4] }, { 0: ['BladeCast', 3, 4, 8, true] }, { 0: ['BladeCast', 5, 5], 9: ['BladeCast', 6, 7, 8] }],
  'Magical Leaf': [{ 0: ['UpperWhirl', 0, 2, 6], 18: ['UpperWhirl', 4, 5, 3, true] }, { 0: ['UpperWhirl', 4, 5, 2, true] }, { 0: ['LongThrust', 1, 2, 5] }, { 0: ['UpperWhirl', 4, 5, 2, true] }, { 0: ['LongThrust', 1, 2, 5] }],
  'Grass Knot': [PB_IV_FIST_BACK, PB_IV_PUSHES, { 0: ['BladePoints', 0, 3, 6] }],
  'Electric Terrain': PB_IV_PLANTS,
  'Misty Terrain': PB_IV_PLANTS,
  'Psychic Terrain': PB_IV_PLANTS,
  // its fists and its feet
  'Brick Break': [PB_IV_RUNS, PB_IV_FIST_BACK, PB_IV_FIST_UP, PB_IV_FIST],
  'Drain Punch': [PB_IV_FIST_BACK, PB_IV_RUNS, { 0: ['PalmOut', 2, 2], 40: ['PalmHold', 1, 2, 9, true] }],
  'Fire Punch': [{ 0: ['PalmOut', 0, 0], 16: ['PalmOut', 1, 1], 23: ['PalmOut', 2, 2] }],
  'Ice Punch': [PB_IV_FIST_BACK, PB_IV_FIST_UP, PB_IV_FIST],
  Feint: [PB_IV_RUNS, PB_IV_DASHES, { 0: ['ShinKick', 0, 2, 2] }],
  'Low Kick': [{ 0: ['LongKick', 0, 0] }, { 0: ['LongKick', 1, 1], 4: ['LongKick', 2, 4, 8] }],
  'Shadow Sneak': [{ 0: ['Descends', 1, 3, 6] }, { 0: ['RisingCut', 3, 5, 6] }],
  'Zen Headbutt': [{ 0: ['FoldsArms', 0, 1, 9, true] }, { 0: ['FliesFlat', 0, 0], 14: ['Descends', 1, 3, 8] }],
  // out of its palm
  'Aura Sphere': [PB_IV_HOLDS_BALL, PB_IV_PUSHES],
  'Charge Beam': [PB_IV_FIST_BACK, PB_IV_FIST_UP, PB_IV_FIST, PB_IV_FIST, PB_IV_FIST, PB_IV_FIST_BACK],
  'Energy Ball': [PB_IV_HOLDS_BALL, PB_IV_PUSHES],
  'Expanding Force': [PB_IV_PALM_UP, PB_IV_PUSHES],
  'Focus Blast': [PB_IV_HOLDS_BALL, PB_IV_PUSHES],
  'Hyper Beam': [PB_IV_HOLDS_BALL, PB_IV_FIST],
  'Shadow Ball': [PB_IV_HOLDS_BALL, PB_IV_PUSHES],
  Swift: [PB_IV_PALM_UP, PB_IV_PUSHES],
  'Thunder Wave': [PB_IV_PALM_UP, PB_IV_PUSHES],
  // by the power of its mind
  'Calm Mind': [{ 0: ['FoldsArms', 0, 1, 12, true] }],
  'Confuse Ray': [PB_IV_REACHES],
  'Dazzling Gleam': [{ 0: ['HandHigh', 0, 1, 10], 34: ['HandHigh', 2, 2] }],
  'Destiny Bond': [{ 0: ['Winces', 0, 1, 7] }, { 0: ['FoldsArms', 0, 1, 12, true] }],
  'Future Sight': [{ 0: ['FrontStand', 0, 0], 12: ['HandHigh', 1, 2, 10] }],
  Hex: [{ 0: ['Descends', 0, 1, 8] }, PB_IV_REACHES, PB_IV_PUSHES],
  'Hyper Voice': [{ 0: ['Descends', 0, 3, 6] }, { 0: ['FrontStand', 1, 1] }],
  'Light Screen': [PB_IV_REACHES],
  Metronome: [{ 0: ['HandsLow', 0, 3, 10] }, { 0: ['HandHigh', 0, 1, 7, true] }, PB_IV_PUSHES],
  Psychic: [PB_IV_REACHES, PB_IV_PUSHES],
  Reflect: [PB_IV_REACHES],
  'Trick Room': [{ 0: ['FrontStand', 0, 0], 10: ['HandHigh', 1, 1] }, { 0: ['HandHigh', 2, 2] }, PB_IV_PUSHES],
  // no blow
  Agility: [{ 0: ['BladeGuard', 1, 1], 14: ['LeanRun', 0, 7, 1, true] }],
  'Double Team': [PB_IV_RUNS],
  Encore: [{ 0: ['PalmHold', 0, 2, 5, true] }],
  Taunt: [PB_IV_RUNS, { 0: ['Win', 0, 4, 5] }, { 0: ['Win', 5, 6, 9] }, { 0: ['Win', 7, 8, 6, true] }],
}; // prettier-ignore

/* ---------------------------------------------------------------------------------------------- What of the sheet it adds */

/** Its glaive circles it, thrown, and comes back to its hand. */
function pbIvGlaiveCircles(b, user) {
  const LASTS = 56, TURNS = 2.5;
  for (const isFront of [false, true])
    pbIvVisual(b, {
      layer: 'depth',
      y: () => user.y + (isFront ? 0.7 : -0.7),
      life: LASTS,
      draw: (ctx, t, age, { glaive }) => {
        const u = age / LASTS, turn = u * TURNS * Math.PI * 2, far = Math.sin(Math.PI * u) ** 0.5 * 30 * user.scale;
        if (user.hidden || user.anim !== 'BladeCast' || Math.sin(turn) >= 0 !== isFront) return;
        const { x, y } = pbLmBody(user);
        pbFxPieceAt(ctx, pbFxFrame(glaive.spin, age, 2), { x: x + Math.cos(turn) * far, y: y - 6 * user.scale + Math.sin(turn) * far * 0.4 }, pbIvSize(user), { angle: age * 0.9 });
      },
    });
}

/** A flower of light opens round the target, held in the air. */
function pbIvFlower(b, user, target) {
  if (!pbLmCanHit(target)) return;
  const LASTS = 44;
  pbIvVisual(b, {
    layer: 'top',
    life: LASTS,
    draw: (ctx, t, age, { flower }) => {
      if (target.hidden || user.action === null) return;
      pbFxPieceAt(ctx, pbFxOnce(flower.open, age / LASTS), pbLmBody(target), pbIvCovers(user, target, 48) * (1 + 0.03 * Math.sin(t * 0.5)), { alpha: 0.85 });
    },
  });
}

/** `draws` its effect the moment the move takes something of the target's HP: how soon that is depends on how far off it stood. */
const pbIvAtBlow = (draws) => ({
  1(b, user, target) {
    const { hp } = target;
    b.visual({ owner: 'arena', life: 90, update: () => target.hp < hp && (draws(b, user, target), true) });
  },
});

/** The effects added to a move, by the tick of its playing they come at: (b, user, target) => void. */
const PB_IV_ADDS = {
  'Swords Dance': { 9: pbIvGlaiveCircles },
  Psychic: { 16: pbIvFlower },
  'Dazzling Gleam': { 6: (b, user) => pbIvBurst(b, 'star.glint', { x: user.x, y: user.pt('head').y - 20 * user.scale }, { k: pbIvSize(user) * 0.8, ticks: 5 }) },
  'Low Kick': pbIvAtBlow((b, user, target) => {
    pbIvBurst(b, 'foot.ring', pbIvTip(user), { k: pbIvSize(user) * 1.2, ticks: 3, ...pbFxToward(user.ang) });
    pbIvBurst(b, 'foot.burst', pbIvUnder(target), { k: pbIvCovers(user, target, 64, 1.4), ticks: 4 });
  }),
  'Throat Chop': pbIvAtBlow((b, user, target) => pbIvBurst(b, 'blast.dark', { x: target.x, y: target.y - target.z - target.bodyH * 0.75 }, { k: pbIvCovers(user, target, 90, 1.4), ticks: 5 })),
  Liquidation: pbIvAtBlow((b, user, target) => pbIvBurst(b, 'water.cut', pbIvUnder(target), { k: pbIvCovers(user, target, 56), ticks: 4, flip: Math.cos(user.ang) < 0 })),
  'Thunder Wave': { 34: (b, user, target) => pbLmCanHit(target) && pbIvStrikes(b, user, target, 'thin') },
}; // prettier-ignore

for (const name in PB_IV_ACTS) PB_IV_LOOKS[name] = pbZrActing(PB_IV_ACTS[name], PB_IV_ADDS[name], 'LineDash');
