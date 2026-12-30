// Engine patch 110-purrloin-moves: Purrloin's other moves are the engine's own playing, acted out in the poses of the Smash sheet
// (pbPkActing, patch 56, says how the table is read), some with an effect of the sheet's added. Rest and Sleep Talk stay as they are: it
// does them asleep.

/** @type {Object<number, PbPkPart>} */
const PB_PL_RUNS = { 0: ['Sprints', 0, 5, 2, true] }, PB_PL_CROUCHES = { 0: ['Stalks', 0, 3, 4] }, PB_PL_SNEAKS = { 0: ['Sneaks', 0, 3, 4] }; // prettier-ignore

const PB_PL_ACTS = {
  // its claws, its tail and its feet
  'Aerial Ace': [PB_PL_CROUCHES, { 0: ['DuskSweep', 0, 1, 4], 8: ['DuskSweep', 2, 9, 4] }],
  Cut: [{ 0: ['PawSwipe', 0, 1, 6] }, PB_PL_RUNS, PB_PL_RUNS, { 0: ['PawSwipe', 0, 1, 2], 5: ['PawSwipe', 2, 3, 7] }],
  Slash: [{ 0: ['HighRake', 0, 1, 7] }, PB_PL_RUNS, { 0: ['HighRake', 2, 2], 3: ['HighRake', 3, 3] }, { 0: ['HighRake', 3, 3], 6: ['HighRake', 4, 6, 6] }],
  Facade: [{ 0: ['Reels', 0, 2, 8] }, { 0: ['TailWhirl', 0, 2, 3] }, { 0: ['TailWhirl', 3, 13, 3] }],
  'Feint Attack': { Charge: { 0: ['Sneaks', 1, 3, 2] }, Hop: { 0: ['Pounces', 0, 3, 3] }, Attack: { 0: ['JabClaw', 0, 0], 4: ['JabClaw', 1, 1], 10: ['JabClaw', 2, 5, 4] } },
  Pursuit: [{ 0: ['Sneaks', 1, 3, 3], 10: ['LowScoop', 3, 3], 15: ['LowScoop', 4, 8, 5] }],
  'Foul Play': [{ 0: ['SitsPretty', 0, 6, 5], 35: ['Stalks', 0, 3, 5] }, PB_PL_RUNS, { 0: ['HandsOut', 3, 3], 3: ['HandsOut', 4, 4], 10: ['HandsOut', 5, 7, 5] }, { 0: ['LeapsOff', 2, 7, 3] }],
  'Iron Tail': [PB_PL_CROUCHES, { 0: ['Sprints', 0, 5, 2, true], 9: ['SteelTail', 0, 3, 3], 20: ['SteelTail', 4, 4], 28: ['SteelTail', 5, 8, 5] }],
  'Knock Off': [{ 0: ['BackSwipe', 0, 0] }, PB_PL_RUNS, { 0: ['BackSwipe', 0, 0], 3: ['BackSwipe', 1, 1], 10: ['BackSwipe', 2, 3, 6], 24: ['Giggles', 0, 5, 5] }],
  Payback: { Charge: PB_PL_SNEAKS, Hop: [{ 0: ['LeapsUp', 1, 4, 2] }, { 0: ['LeapsOff', 4, 7, 3] }], Attack: { 0: ['TailLash', 0, 1, 3], 6: ['TailLash', 2, 5, 5] } },
  'Quick Attack': [{ 0: ['Sprints', 0, 5, 2, true], 13: ['JabClaw', 1, 5, 4] }, { 0: ['Sprints', 0, 5, 2, true], 3: ['JabClaw', 1, 3, 3] }, { 0: ['BackSwipe', 0, 0], 3: ['BackSwipe', 1, 3, 4] }, { 0: ['TurnClaw', 2, 2], 3: ['TurnClaw', 3, 6, 5] }],
  'U-turn': [{ 0: ['TurnsGreen', 0, 1, 4] }, { 0: ['Springs', 1, 3, 4] }, { 0: ['TailWhirl', 3, 10, 2, true], 21: ['Tumbles', 3, 6, 3], 33: ['LandsLow', 2, 4, 4] }],
  // what it throws, fires or calls up
  'Grass Knot': [{ 0: ['LowScoop', 0, 2, 2] }, { 0: ['LowScoop', 3, 5, 2] }, { 0: ['Wiggles', 0, 7, 5, true] }],
  'Gunk Shot': [{ 0: ['HandsOut', 0, 3, 12] }, { 0: ['HandsOut', 4, 4] }, { 0: ['HandsOut', 4, 4], 12: ['HandsOut', 5, 7, 6] }],
  'Hyper Voice': [{ 0: ['Yowls', 0, 2, 8] }, { 0: ['Yowls', 3, 5, 5, true], 48: ['Yowls', 5, 7, 6], 66: ['SitsPretty', 0, 6, 6] }],
  'Pay Day': [{ 0: ['PawOut', 0, 3, 5] }, { 0: ['PawSwipe', 0, 1, 4], 8: ['PawSwipe', 2, 3, 6] }, { 0: ['ShowsLoot', 0, 3, 4] }],
  'Seed Bomb': [{ 0: ['CallsOut', 0, 1, 4] }, { 0: ['PawSwipe', 0, 1, 5] }, { 0: ['PawSwipe', 1, 1], 3: ['PawSwipe', 2, 3, 6] }, { 0: ['BackSwipe', 0, 0], 3: ['BackSwipe', 1, 3, 5] }, { 0: ['PawSwipe', 1, 1], 3: ['PawSwipe', 2, 3, 6] }],
  'Shadow Ball': [{ 0: ['HandsOut', 0, 3, 9] }, { 0: ['HandsOut', 4, 5, 6] }, { 0: ['HandsOut', 5, 7, 7] }],
  Swift: [{ 0: ['Stalks', 0, 3, 3] }, { 0: ['TailWhirl', 3, 10, 2, true], 40: ['TailWhirl', 11, 13, 5] }],
  'Thunder Wave': [PB_PL_SNEAKS, { 0: ['PawOut', 0, 5, 7] }],
  Toxic: [PB_PL_SNEAKS, { 0: ['Yowls', 3, 5, 6], 20: ['Yowls', 5, 7, 7] }],
  // no blow
  'Double Team': [PB_PL_RUNS],
  'Dream Eater': [{ 0: ['Grooms', 0, 3, 7] }, { 0: ['Stalks', 0, 3, 5] }],
  Encore: [{ 0: ['Struts', 0, 7, 6] }],
  'Nasty Plot': [{ 0: ['Grooms', 0, 6, 6] }, { 0: ['Giggles', 0, 5, 4] }],
  Protect: [{ 0: ['GuardPaws', 0, 1, 10, true] }],
  'Rain Dance': [{ 0: ['Struts', 0, 7, 5] }, { 0: ['CallsOut', 0, 6, 5] }, { 0: ['CallsOut', 1, 6, 4] }],
  Substitute: [{ 0: ['GuardPaws', 0, 0], 12: ['Tumbles', 0, 4, 3] }, { 0: ['LandsLow', 2, 4, 5] }],
  'Sunny Day': [{ 0: ['CallsOut', 0, 1, 8], 16: ['Yowls', 3, 5, 7], 40: ['Struts', 0, 7, 5] }],
  Torment: [{ 0: ['BlowsKiss', 0, 1, 10] }, { 0: ['Giggles', 0, 5, 3] }],
  Yawn: [{ 0: ['SitsPretty', 0, 1, 5] }, { 0: ['Grooms', 0, 6, 8] }, { 0: ['SitsPretty', 0, 6, 7] }],
}; // prettier-ignore

/** White claws' arcs across the foe as it is cut: `part` of the atlas. */
const pbPlCuts = (part, px) =>
  pbTkAtBlow((b, user, target) =>
    pbPlBurst(b, part, pbLmBody(target), { k: pbPlCovers(user, target, px), ticks: 7, grow: 0.3, flip: Math.cos(user.ang) < 0 }),
  );
/** Three rings of sound rise off its head, one with each of the engine's waves. */
const pbPlRingsOut = (b, user) =>
  pbPlVisual(b, {
    layer: 'top',
    life: 30,
    draw: (ctx, t, age, { voice: { rings } }) => {
      const { x, y } = pbLmBody(user), u = age / 30, size = pbEffectScale(user.spec, {}); // prettier-ignore
      pbFxPieceAt(ctx, pbFxOnce(rings, u), { x, y: y - user.bodyH * 0.5 - (6 + 30 * u) * size }, size * (0.9 + 0.5 * u), { alpha: 3 * (1 - u) });
    },
  });
/** It turns to a disc of green light, and out of it. */
const pbPlTurnsToLight = (b, user) =>
  pbPlVisual(b, {
    layer: 'top',
    life: 14,
    draw: (ctx, t, age, { turn }) => {
      const at = pbTfMiddle(user), k = pbPlSize(user) * 1.15; // prettier-ignore
      if (age >= 12) pbFxPieceAt(ctx, turn.bubbles[0], at, k * 1.2);
      else pbFxPieceAt(ctx, turn.flashes[Math.floor(age / 2)], at, k);
    },
  });

/** The effects added to a move, by the tick of its playing they come at: (b, user, target) => void. */
const PB_PL_ADDS = {
  Cut: pbPlCuts('claw.scoop', 42),
  Slash: pbPlCuts('claw.white', 27),
  Pursuit: pbPlCuts('claw.night', 27),
  'Feint Attack': pbPlCuts('spark.paw', 22),
  Payback: pbPlCuts('back.sweep', 33),
  'Hyper Voice': { 25: pbPlRingsOut, 39: pbPlRingsOut, 53: pbPlRingsOut },
  'U-turn': { 3: pbPlTurnsToLight },
};

for (const name in PB_PL_ACTS) PB_PL_LOOKS[name] = pbZrActing(PB_PL_ACTS[name], PB_PL_ADDS[name], '');
