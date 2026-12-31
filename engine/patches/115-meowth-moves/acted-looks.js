// Engine patch 115-meowth-moves: Meowth's other moves are the engine's own playing, acted out in the poses of the Smash sheet (pbPkActing,
// patch 56, says how the table is read), some with its claws' lines added. The first ones the Kanto one has, the rest only the Alolan one.
// Rest and Sleep Talk stay as they are: it does them asleep.

/** @type {Object<number, PbPkPart>} */
const PB_NY_RUNS = { 0: ['Sprints', 0, 7, 2, true] }, PB_NY_CROUCHES = { 0: ['Crouches', 0, 2, 5] }, PB_NY_SMIRKS = { 0: ['HandsOnHips', 0, 1, 9, true] }, PB_NY_FOLDS = { 0: ['ArmsCrossed', 0, 1, 9, true] }; // prettier-ignore
/** It opens its mouth wide, at what it breathes, fires or sings. */
const PB_NY_YELLS = { 0: ['Shrieks', 1, 4, 5, true] };

const PB_NY_ACTS = {
  // its claws, its fists and its feet
  'Aerial Ace': [PB_NY_CROUCHES, { 0: ['Sprints', 0, 7, 2, true], 12: ['AceClaws', 0, 1, 2], 16: ['AceClaws', 2, 7, 5] }],
  Bite: [PB_NY_CROUCHES, { 0: ['Leaps', 0, 2, 5] }, { 0: ['Shrieks', 1, 3, 5], 15: ['Shrieks', 4, 5, 5] }, { 0: ['Leaps', 3, 4, 5] }],
  'Body Slam': [{ 0: ['BellyDrop', 0, 0], 8: ['BellyDrop', 1, 2, 10], 30: ['BellyDrop', 3, 4, 10], 66: ['BellyDrop', 5, 5] }],
  Facade: [{ 0: ['Reels', 0, 2, 8] }, { 0: ['LeapKick', 0, 0] }, { 0: ['LeapKick', 1, 2, 7], 16: ['Leaps', 3, 4, 6] }],
  'Fake Out': [PB_NY_RUNS, { 0: ['Grabs', 0, 1, 5] }, { 0: ['BackFist', 0, 0], 3: ['BackFist', 1, 3, 5] }, { 0: ['Tumbles', 0, 7, 2, true] }, PB_NY_SMIRKS],
  Feint: [PB_NY_RUNS, PB_NY_RUNS, { 0: ['Grabs', 1, 1], 2: ['Grabs', 2, 3, 8] }],
  'Night Slash': [{ 0: ['Crouches', 0, 4, 4] }, { 0: ['Rips', 1, 1], 3: ['Rips', 2, 5, 7] }],
  'Play Rough': [{ 0: ['Crouches', 0, 1, 7] }, { 0: ['Leaps', 0, 1, 3], 6: ['RollsUp', 0, 3, 2, true] }, { 0: ['Tumbles', 0, 7, 2, true] }, PB_NY_FOLDS],
  Slash: [{ 0: ['SlashRun', 0, 0] }, { 0: ['SlashRun', 2, 3, 2, true] }, { 0: ['SlashRun', 4, 5, 4] }, { 0: ['SlashRun', 6, 10, 6] }],
  // what it throws, fires or calls up
  Hypnosis: [{ 0: ['SitsBack', 0, 3, 6], 24: ['HandsOnHips', 0, 1, 10, true] }],
  'Power Gem': [PB_NY_SMIRKS, { 0: ['CoinThrow', 1, 2, 6], 30: ['HandsOnHips', 0, 1, 10, true] }],
  'Shadow Ball': [{ 0: ['CoinThrow', 0, 0] }, { 0: ['CoinThrow', 1, 2, 8] }],
  Swift: [{ 0: ['Crouches', 0, 1, 6] }, { 0: ['WildClaws', 0, 9, 3], 30: ['WildClaws', 0, 9, 4] }],
  Thunder: [{ 0: ['Crouches', 0, 1, 8], 16: ['Shrieks', 1, 4, 6, true], 70: ['Shrieks', 5, 5] }],
  Thunderbolt: [{ 0: ['Crouches', 0, 1, 12] }, PB_NY_YELLS, PB_NY_YELLS, { 0: ['Shrieks', 5, 5] }],
  // no blow
  Agility: [PB_NY_CROUCHES, PB_NY_RUNS],
  'Nasty Plot': [PB_NY_FOLDS, { 0: ['Leaps', 1, 4, 4] }],

  // (Alolan) its claws, its fists and its feet
  Cut: [{ 0: ['SlashRun', 0, 0] }, PB_NY_RUNS, PB_NY_RUNS, { 0: ['SlashRun', 0, 0], 5: ['SlashRun', 1, 2, 9] }],
  Dig: [{ 0: ['Leaps', 0, 2, 6] }, { 0: ['Tumbles', 0, 7, 2, true] }, { 0: ['PawUppercut', 2, 3, 9], 24: ['Leaps', 3, 4, 8] }],
  'Double-Edge': [{ 0: ['Crouches', 0, 2, 8] }, { 0: ['RollsUp', 0, 3, 2, true], 14: ['Reels', 0, 2, 6] }],
  Endeavor: [{ 0: ['Reels', 0, 2, 5] }, { 0: ['FlatOut', 0, 0] }, { 0: ['FlatOut', 2, 2] }, { 0: ['FlatOut', 0, 0] }, { 0: ['FlatOut', 2, 2] }, PB_NY_RUNS, PB_NY_CROUCHES, { 0: ['SmashClaw', 2, 2], 3: ['SmashClaw', 3, 4, 9] }],
  'Feint Attack': { Charge: { 0: ['Crouches', 0, 1, 3] }, Hop: { 0: ['Leaps', 0, 2, 4] }, Attack: { 0: ['PawJab', 0, 0], 4: ['PawJab', 1, 3, 5] } },
  'Foul Play': [PB_NY_SMIRKS, PB_NY_RUNS, { 0: ['Grabs', 1, 1], 3: ['Grabs', 2, 3, 9] }, { 0: ['Leaps', 1, 4, 4] }],
  Headbutt: [{ 0: ['Crouches', 0, 2, 3] }, PB_NY_RUNS, PB_NY_RUNS, { 0: ['BellyDrop', 2, 2] }, { 0: ['BellyDrop', 3, 3], 10: ['Leaps', 3, 4, 5] }],
  'Iron Tail': [PB_NY_CROUCHES, { 0: ['Sprints', 0, 7, 2, true], 14: ['LowTail', 0, 1, 3], 21: ['LowTail', 2, 3, 8] }],
  'Knock Off': [{ 0: ['ClawDown', 0, 0] }, PB_NY_RUNS, { 0: ['ClawDown', 0, 0], 4: ['ClawDown', 1, 2, 10], 26: ['HandsOnHips', 0, 1, 9, true] }],
  'Metal Claw': [{ 0: ['SmashClaw', 0, 1, 8] }, { 0: ['SmashClaw', 1, 2, 3] }, { 0: ['SmashClaw', 3, 4, 8] }],
  'Parting Shot': { Pose: PB_NY_FOLDS, Attack: { 0: ['Shrieks', 1, 4, 8, true] }, Hop: { 0: ['Leaps', 0, 4, 4] } },
  Payback: { Charge: PB_NY_CROUCHES, Hop: [{ 0: ['Leaps', 1, 2, 4] }, { 0: ['Leaps', 3, 4, 5] }], Attack: { 0: ['SmashClaw', 1, 2, 3], 6: ['SmashClaw', 3, 4, 9] } },
  Retaliate: [PB_NY_CROUCHES, PB_NY_RUNS, { 0: ['PawJab', 0, 0], 2: ['PawJab', 1, 2, 4] }, { 0: ['BackFist', 0, 0], 2: ['BackFist', 1, 3, 6] }],
  'Shadow Claw': [{ 0: ['Crouches', 0, 4, 6] }, { 0: ['Rips', 1, 1], 3: ['Rips', 2, 3, 8] }, { 0: ['Rips', 4, 5, 6] }],
  'Skull Bash': [{ 0: ['Crouches', 0, 4, 9] }, { 0: ['RollsUp', 0, 3, 2, true], 20: ['Leaps', 3, 4, 6] }],
  'Take Down': [PB_NY_CROUCHES, PB_NY_RUNS, PB_NY_RUNS, { 0: ['BellyDrop', 2, 3, 6] }, { 0: ['Reels', 0, 2, 4] }, { 0: ['Leaps', 3, 4, 6] }],
  'Throat Chop': [{ 0: ['PawUppercut', 0, 0] }, PB_NY_RUNS, { 0: ['PawUppercut', 0, 1, 2], 4: ['PawUppercut', 2, 3, 9] }],
  Trailblaze: [PB_NY_CROUCHES, PB_NY_RUNS, { 0: ['HopKick', 1, 3, 5] }],
  'U-turn': [{ 0: ['Crouches', 0, 1, 5] }, { 0: ['LeapKick', 0, 1, 6] }, { 0: ['LeapKick', 1, 2, 5], 10: ['Tumbles', 0, 7, 2, true], 38: ['Leaps', 3, 4, 5] }],
  // what it throws, fires or calls up
  'Bubble Beam': [{ 0: ['Crouches', 0, 1, 9] }, PB_NY_YELLS, { 0: ['Shrieks', 5, 5] }],
  'Confuse Ray': [{ 0: ['CoinThrow', 0, 0], 20: ['CoinThrow', 1, 2, 9] }],
  'Dark Pulse': [{ 0: ['Crouches', 0, 1, 12], 24: ['Shrieks', 1, 4, 6, true], 104: ['Shrieks', 5, 5] }],
  'Gunk Shot': [{ 0: ['CoinThrow', 0, 0] }, { 0: ['CoinThrow', 1, 1] }, { 0: ['CoinThrow', 2, 2], 14: ['HandsOnHips', 0, 1, 9, true] }],
  'Hyper Voice': [{ 0: ['Crouches', 0, 1, 12] }, PB_NY_YELLS],
  'Icy Wind': [{ 0: ['Crouches', 0, 1, 9] }, { 0: ['Shrieks', 1, 4, 6, true], 42: ['Shrieks', 5, 5] }],
  'Petal Dance': [{ 0: ['WildClaws', 0, 9, 3, true] }],
  'Seed Bomb': [{ 0: ['CoinThrow', 0, 0] }, { 0: ['CoinThrow', 0, 0], 3: ['CoinThrow', 1, 2, 5] }, { 0: ['CoinThrow', 0, 0], 3: ['CoinThrow', 1, 2, 5] }, { 0: ['CoinThrow', 0, 0], 3: ['CoinThrow', 1, 2, 5] }],
  'Shock Wave': [{ 0: ['Crouches', 0, 1, 6] }, { 0: ['Shrieks', 1, 4, 5] }],
  'Thunder Wave': [{ 0: ['Crouches', 0, 1, 9] }, { 0: ['CoinThrow', 1, 2, 9] }],
  Toxic: [PB_NY_CROUCHES, { 0: ['Shrieks', 1, 5, 7] }],
  'Water Gun': [{ 0: ['Crouches', 0, 1, 9] }, PB_NY_YELLS],
  'Water Pulse': [{ 0: ['Crouches', 0, 1, 9], 18: ['Shrieks', 1, 5, 6] }],
  'Zap Cannon': [{ 0: ['CoinThrow', 0, 0] }, { 0: ['CoinThrow', 0, 0] }, { 0: ['CoinThrow', 1, 1] }, { 0: ['CoinThrow', 2, 2] }, { 0: ['HandsOnHips', 0, 1, 9, true] }],
  // no blow
  Amnesia: [{ 0: ['SitsBack', 0, 3, 8] }],
  Charm: [{ 0: ['Bows', 0, 1, 10] }, { 0: ['SitsBack', 2, 3, 9] }],
  Curse: [{ 0: ['Crouches', 0, 4, 6] }, { 0: ['Shrieks', 1, 4, 8, true] }],
  'Double Team': [PB_NY_RUNS],
  'Dream Eater': [PB_NY_FOLDS, { 0: ['Shrieks', 1, 5, 4] }],
  'Fake Tears': [{ 0: ['Bows', 0, 3, 6] }, { 0: ['TurnsAway', 0, 1, 9] }],
  'Pain Split': [PB_NY_CROUCHES, { 0: ['Reels', 0, 2, 12] }],
  Protect: [{ 0: ['CoinShield', 0, 1, 10, true] }],
  'Rain Dance': [PB_NY_SMIRKS, { 0: ['Yells', 0, 1, 6, true] }, PB_NY_FOLDS],
  Sing: [{ 0: ['SitsBack', 0, 2, 6], 18: ['Shrieks', 1, 4, 9, true] }],
  Substitute: [{ 0: ['Crouches', 0, 1, 8], 14: ['Tumbles', 0, 7, 2] }, PB_NY_SMIRKS],
  'Sunny Day': [{ 0: ['HandsOnHips', 0, 1, 8], 16: ['Yells', 0, 1, 6, true], 56: ['ArmsCrossed', 0, 1, 9, true] }],
  Torment: [{ 0: ['TurnsAway', 0, 1, 10] }, PB_NY_SMIRKS],
}; // prettier-ignore

/** Its claws' lines across the foe as it is cut: `part` of the atlas, and the colour of the sparks. */
const pbNyCuts = (part, stops) =>
  pbTkAtBlow((b, user, target) => {
    const at = pbLmBody(target);
    pbNyBurst(b, `claw.${part}`, at, { k: pbNyCovers(user, target), ticks: 4, grow: 0.3, flip: Math.cos(user.ang) < 0 });
    pbLmSparks(b, at, stops, 10, [1.4, 4]);
  });

/** The effects added to a move, by the tick of its playing they come at: (b, user, target) => void. */
const PB_NY_ADDS = {
  'Aerial Ace': pbNyCuts('rake', PB_NY_STOPS.light),
  Slash: pbNyCuts('rake', PB_NY_STOPS.light),
  Cut: pbNyCuts('moon', PB_NY_STOPS.light),
  'Night Slash': pbNyCuts('night', PB_NY_STOPS.night),
  'Shadow Claw': pbNyCuts('shade', PB_NY_STOPS.shade),
};

for (const name in PB_NY_ACTS) PB_NY_LOOKS[name] = pbZrActing(PB_NY_ACTS[name], PB_NY_ADDS[name], '');
