// Engine patch 71-mawile-moves: Mawile's other moves are the engine's own playing, acted out in the poses of the Smash sheet (pbPkActing,
// patch 56, says how the table is read).

/** @type {Object<number, PbPkPart>} */
const PB_MW_CROUCHES = { 0: ['LowStance', 0, 1, 6] }, PB_MW_RUNS = { 0: ['JawRun', 0, 2, 3, true] }, PB_MW_BOUNDS = { 0: ['Bound', 2, 4, 5] }, PB_MW_IS_SPENT = { 0: ['WornOut', 0, 0, 40], 40: ['WornOut', 1, 1] }; // prettier-ignore
const PB_MW_OPENS = { 0: ['JawCannon', 0, 3, 3], 12: ['JawCannon', 4, 4] }, PB_MW_SPITS = { 0: ['JawCannon', 5, 7, 4, true] }, PB_MW_SHUTS = { 0: ['JawCannon', 8, 8] }; // prettier-ignore
const PB_MW_GIGGLES = { 0: ['Giggle', 0, 3, 5, true] }, PB_MW_GUARDS = { 0: ['JawGuard', 0, 1, 6], 12: ['JawGuard', 2, 2] }, PB_MW_BECKONS = { 0: ['Beckon', 0, 1, 7] };
const PB_MW_TO_THE_SKY = { 0: ['UpBite', 0, 4, 5], 25: ['UpBite', 3, 4, 9, true] }, PB_MW_STILL_TO_THE_SKY = { 0: ['UpBite', 3, 4, 9, true] };
const PB_MW_BITES = { 0: ['JawSnap', 4, 7, 5] }, PB_MW_CLUBS = { 0: ['JawSlam', 4, 5, 9] }, PB_MW_SWATS = { 0: ['JawSwing', 1, 4, 4] };

const PB_MW_ACTS = {
  // its jaws bite
  Bite: [{ 0: ['JawSnap', 0, 2, 4] }, { 0: ['JawSnap', 3, 3] }, PB_MW_BITES, PB_MW_BOUNDS],
  'Ice Fang': [{ 0: ['JawHold', 0, 3, 4] }, { 0: ['JawHold', 3, 3], 17: ['JawHold', 4, 5, 9] }],
  'Thunder Fang': [{ 0: ['JawHold', 0, 2, 7] }, { 0: ['JawHold', 3, 3] }, { 0: ['JawHold', 3, 3], 2: ['JawHold', 4, 5, 9] }],
  'Poison Fang': [{ 0: ['JawSnap', 0, 2, 6] }, { 0: ['JawSnap', 3, 3] }, PB_MW_BITES],
  'Psychic Fangs': [{ 0: ['JawSnap', 0, 3, 6], 48: ['JawSnap', 4, 6, 7] }, PB_MW_BOUNDS],
  'Super Fang': [{ 0: ['JawHold', 0, 2, 7] }, { 0: ['JawHold', 3, 3] }, { 0: ['JawHold', 3, 3], 2: ['JawHold', 4, 5, 9] }],
  'Seismic Toss': [{ 0: ['JawHold', 0, 3, 3] }, { 0: ['JawHold', 4, 4] }, { 0: ['SkyFlip', 0, 1, 7, true] }, { 0: ['DropBite', 0, 2, 4] }, PB_MW_BOUNDS],
  Strength: [PB_MW_CROUCHES, PB_MW_RUNS, { 0: ['JawHold', 0, 3, 2] }, { 0: ['JawHold', 4, 5, 7], 14: ['UpBite', 5, 5] }, { 0: ['JawSlam', 3, 3, 4], 4: ['JawSlam', 4, 5, 8] }, PB_MW_GIGGLES],
  // they swing, and club
  'Brick Break': [PB_MW_RUNS, { 0: ['JawSlam', 0, 2, 5] }, { 0: ['JawSlam', 3, 3] }, PB_MW_CLUBS],
  'Dynamic Punch': [{ 0: ['JawSlam', 0, 2, 11] }, PB_MW_RUNS, { 0: ['JawSlam', 3, 3], 4: ['JawSlam', 4, 5, 9] }],
  'Focus Punch': [{ 0: ['JawSlam', 0, 2, 15] }, PB_MW_RUNS, { 0: ['JawSlam', 3, 3], 4: ['JawSlam', 4, 5, 9] }, PB_MW_GIGGLES],
  'Rock Smash': [{ 0: ['JawSlam', 0, 2, 6] }, { 0: ['JawSlam', 2, 2] }, { 0: ['JawSlam', 2, 3, 12], 25: ['JawSlam', 4, 5, 6] }],
  Slam: [{ 0: ['JawSlam', 0, 2, 7] }, { 0: ['JawSlam', 2, 3, 10], 21: ['JawSlam', 4, 5, 9] }],
  'Stone Edge': [{ 0: ['JawSlam', 0, 3, 9] }, { 0: ['JawSlam', 4, 4], 4: ['JawQuake', 2, 3, 20] }],
  'Ice Punch': [{ 0: ['JawSwing', 0, 1, 11] }, { 0: ['JawSwing', 2, 2] }, { 0: ['JawSwing', 3, 5, 7] }],
  'Thunder Punch': [{ 0: ['JawSwing', 0, 1, 9] }, PB_MW_RUNS, { 0: ['JawSwing', 2, 2], 2: ['JawSwing', 3, 5, 7] }],
  'Knock Off': [{ 0: ['JawSwing', 0, 1, 6] }, PB_MW_RUNS, { 0: ['JawSwing', 2, 2], 4: ['JawSwing', 3, 5, 6] }],
  'Brutal Swing': { Hop: PB_MW_CROUCHES, Swing: { 0: ['JawSweep', 0, 2, 9], 27: ['JawSweep', 3, 7, 3], 42: ['JawSweep', 1, 2, 6], 54: ['JawSweep', 3, 8, 4] } },
  'Foul Play': [PB_MW_GIGGLES, PB_MW_RUNS, { 0: ['JawSweep', 2, 8, 4] }, PB_MW_BOUNDS],
  Counter: { Charge: PB_MW_GUARDS, Walk: PB_MW_RUNS, Hop: PB_MW_BOUNDS, Attack: PB_MW_CLUBS, Swing: PB_MW_CLUBS },
  Payback: { Charge: PB_MW_GIGGLES, Hop: [{ 0: ['Pounce', 1, 2, 4] }, PB_MW_BOUNDS], Attack: { 0: ['JawSlam', 3, 3], 5: ['JawSlam', 4, 5, 8] } },
  'Feint Attack': { Charge: PB_MW_GIGGLES, Hop: PB_MW_RUNS, Attack: { 0: ['BackBite', 1, 1], 4: ['BackBite', 2, 4, 8] } },
  // all of it
  'Body Slam': [{ 0: ['LowStance', 0, 1, 5], 10: ['SkyFlip', 0, 1, 10], 30: ['JawRoll', 3, 6, 5] }],
  'Double-Edge': [{ 0: ['LowStance', 0, 1, 8], 18: ['JawRoll', 0, 2, 4] }, { 0: ['JawRoll', 3, 3], 5: ['JawRoll', 4, 6, 7] }],
  'Giga Impact': [{ 0: ['LowStance', 0, 1, 8], 16: ['Whirling', 0, 3, 2, true] }, { 0: ['JawRoll', 3, 6, 5] }, PB_MW_IS_SPENT],
  Facade: [PB_MW_RUNS, { 0: ['JawSnap', 1, 3, 3], 9: ['JawSnap', 4, 4] }, { 0: ['JawSnap', 4, 5, 5], 10: ['Bound', 2, 4, 5] }],
  'Mega Kick': { Charge: { 0: ['LowStance', 0, 1, 14] }, Walk: PB_MW_RUNS, Attack: { 0: ['Bound', 0, 1, 4], 8: ['Bound', 2, 4, 9] } },
  Headbutt: [PB_MW_CROUCHES, PB_MW_CROUCHES, PB_MW_RUNS, { 0: ['LowRam', 0, 2, 4] }, { 0: ['LowRam', 2, 3, 7], 14: ['Bound', 3, 4, 5] }],
  // what they shoot, spit and breathe
  'Charge Beam': [{ 0: ['JawCannon', 0, 1, 2] }, { 0: ['JawCannon', 2, 3, 4], 8: ['JawCannon', 4, 4] }, PB_MW_SPITS, PB_MW_SPITS, PB_MW_SHUTS],
  'Dark Pulse': [{ 0: ['JawCannon', 0, 3, 3], 12: ['JawCannon', 4, 4], 38: ['JawCannon', 5, 7, 4, true], 116: ['JawCannon', 8, 8] }],
  'Fire Blast': [PB_MW_OPENS, PB_MW_SPITS],
  Flamethrower: [{ 0: ['JawCannon', 0, 3, 3], 12: ['JawCannon', 4, 4], 18: ['JawCannon', 5, 7, 4, true], 130: ['JawCannon', 8, 8] }],
  'Focus Blast': [PB_MW_OPENS, { 0: ['JawCannon', 5, 8, 6] }],
  'Hyper Beam': [{ 0: ['LowStance', 0, 1, 20], 40: ['JawCannon', 0, 3, 4], 56: ['JawCannon', 4, 4] }, PB_MW_SPITS, PB_MW_IS_SPENT],
  'Icy Wind': [PB_MW_OPENS, PB_MW_SPITS],
  'Shadow Ball': [PB_MW_OPENS, { 0: ['JawCannon', 5, 8, 6] }],
  'Sludge Bomb': [PB_MW_OPENS, PB_MW_SPITS],
  'Solar Beam': [{ 0: ['UpBite', 0, 4, 6], 40: ['JawCannon', 0, 3, 4], 56: ['JawCannon', 4, 4] }, PB_MW_SPITS],
  'Spit Up': [PB_MW_GUARDS, { 0: ['JawGuard', 2, 2] }, PB_MW_OPENS, PB_MW_SPITS, PB_MW_SPITS],
  Toxic: [PB_MW_OPENS, PB_MW_SPITS],
  // what it calls up
  'Ancient Power': [{ 0: ['UpBite', 0, 4, 6], 30: ['UpBite', 3, 4, 8], 46: ['JawSwing', 1, 4, 3, true], 108: ['JawSwing', 4, 5, 8] }],
  'Grass Knot': [{ 0: ['JawQuake', 0, 0] }, { 0: ['JawQuake', 1, 1] }, { 0: ['JawQuake', 2, 3, 12] }],
  'Misty Terrain': [PB_MW_CROUCHES, { 0: ['JawGape', 1, 2, 12] }],
  'Rain Dance': [PB_MW_TO_THE_SKY, PB_MW_STILL_TO_THE_SKY, PB_MW_STILL_TO_THE_SKY],
  'Sunny Day': [PB_MW_TO_THE_SKY],
  'Rock Slide': [{ 0: ['UpBite', 0, 2, 6] }, { 0: ['UpBite', 3, 5, 12] }, { 0: ['UpBite', 6, 7, 12] }],
  'Rock Tomb': [PB_MW_CROUCHES, PB_MW_RUNS, PB_MW_BOUNDS, { 0: ['JawSlam', 3, 5, 5] }, PB_MW_STILL_TO_THE_SKY, PB_MW_BOUNDS, PB_MW_RUNS, PB_MW_GUARDS],
  'Stealth Rock': [{ 0: ['JawSlam', 0, 3, 5] }, { 0: ['JawSlam', 4, 4], 4: ['JawQuake', 2, 3, 12] }, PB_MW_SWATS, PB_MW_SWATS, PB_MW_SWATS, PB_MW_SWATS],
  Sandstorm: [{ 0: ['Whirling', 0, 3, 2, true] }, { 0: ['JawSweep', 5, 8, 6] }],
  // no blow
  'Double Team': [PB_MW_RUNS],
  'Draining Kiss': [PB_MW_GIGGLES, PB_MW_BECKONS, { 0: ['Win', 0, 3, 9, true] }],
  'Fake Tears': [{ 0: ['Weep', 0, 2, 7, true] }, PB_MW_GIGGLES],
  'Iron Defense': [PB_MW_GUARDS],
  'Magnet Rise': [{ 0: ['LowStance', 0, 1, 7], 14: ['Bound', 1, 3, 9, true] }],
  'Metal Burst': [PB_MW_GUARDS, PB_MW_SPITS, PB_MW_SHUTS],
  'Pain Split': [{ 0: ['Wince', 0, 1, 7] }, { 0: ['JawGape', 1, 2, 14] }],
  Protect: [PB_MW_GUARDS],
  Sing: [{ 0: ['Win', 0, 3, 9, true] }],
  Stockpile: [PB_MW_GUARDS],
  Swallow: [{ 0: ['UpBite', 3, 7, 5] }],
  Torment: [PB_MW_GIGGLES, PB_MW_BECKONS],
}; // prettier-ignore

/** The effects added to a move, by the tick of its playing they come at: the sheet's jets of fire, that are Typhlosion's too (patch 91). */
const PB_MW_ADDS = { Flamethrower: { 18: (...on) => pbTyJets('JawCannon', 112)(...on) } };
for (const [name, acts] of Object.entries(PB_MW_ACTS)) PB_MW_LOOKS[name] = pbDcActing(acts, PB_MW_ADDS[name], pbBzHasPoses(acts));
