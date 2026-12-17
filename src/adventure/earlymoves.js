// The adventure's EARLY MOVES (Sondre 2026-11-28: "All the preevolved and middle evolution starters should have personalized moves
// that they have access to that fit them specifically"): the personal, weaker level-up moves of first and middle stages, drawn on
// their own sprites (tools/pbr_advmoves.js, holders adv<Line> in the engine). Read by data.js learnset() and added to each species'
// pool by addEarlyMoves() (server/adventure.mjs and species.js call it once, on species.json as loaded).
//   table: [level, move id] learned first, at the games' levels (a middle stage knows its line's first moves from level 1)
//   stage 0 first / 1 middle; evolve: its evolve level. A pool move stronger than CAP[stage] comes no earlier than that level.
import { GEN_EARLY, GEN_LINES } from './earlytables.js'; // the later lines (tools/advgenearly.mjs, from the games' level-up data)
export const CAP = { 0: 60, 1: 90 };
// the new moves as roster pool entries (numbers as in tools/pbr_advmoves.js; cd in ticks, as roster.json)
const poolMove = (line, name, type, cat, power, cd, reach, desc) => ({ id: `adv${line}:${name}`, name, type, cat, power, cd, reach, desc });
const MOVE = {
  Scratch: (line) => poolMove(line, 'Scratch', 'normal', 'phys', 40, 100, 'close', 'Hops in and rakes the target with its claws.'),
  Tackle: (line) => poolMove(line, 'Tackle', 'normal', 'phys', 40, 150, 'mid', 'A short full-body charge, its whole weight behind it.'),
  Pound: (line) => poolMove(line, 'Pound', 'normal', 'phys', 40, 100, 'close', 'Hops in and slaps the target with a forepaw.'),
  Ember: (line) =>
    poolMove(
      line,
      'Ember',
      'fire',
      'spec',
      40,
      120,
      'mid',
      'Its flame flares and three small embers are spat at the target. 10% chance to burn.',
    ),
  'Water Gun': (line) => poolMove(line, 'Water Gun', 'water', 'spec', 40, 110, 'mid', 'Three quick squirts of water from its mouth.'),
  'Razor Leaf': (line) =>
    poolMove(
      line,
      'Razor Leaf',
      'grass',
      'phys',
      55,
      150,
      'mid',
      'Two sharp leaves thrown from its leaf, curving in. High critical-hit ratio.',
    ),
  'Vine Whip': (line) => poolMove(line, 'Vine Whip', 'grass', 'phys', 45, 140, 'mid', 'Two vines lash down across the target.'),
  Leafage: (line) => poolMove(line, 'Leafage', 'grass', 'phys', 40, 110, 'mid', 'One big leaf flung, spinning, at the target.'),
  'Branch Poke': (line) =>
    poolMove(line, 'Branch Poke', 'grass', 'phys', 40, 110, 'close', 'Jabs the target with the stick from its head.'),
  Absorb: (line) =>
    poolMove(line, 'Absorb', 'grass', 'spec', 20, 130, 'mid', "Drains the target's energy: the user heals half the damage dealt."),
  Growl: (line) => poolMove(line, 'Growl', 'normal', 'status', 0, 300, 'mid', "A cute cry that lowers the target's Attack."),
  Leer: (line) => poolMove(line, 'Leer', 'normal', 'status', 0, 300, 'mid', "A cold glare that lowers the target's Defense."),
  'Tail Whip': (line) =>
    poolMove(line, 'Tail Whip', 'normal', 'status', 0, 300, 'mid', "Wags its tail cutely, lowering the target's Defense."),
  Withdraw: (line) => poolMove(line, 'Withdraw', 'water', 'status', 0, 360, 'mid', 'Pulls into its shell, raising its Defense.'),
  // the later lines (2026-11-28 afternoon; tools/advmoves/<move>.js)
  Bubble: (line) =>
    poolMove(
      line,
      'Bubble',
      'water',
      'spec',
      40,
      120,
      'mid',
      'Five wobbling bubbles float out and pop on the target. 10% chance to lower its Speed.',
    ),
  Peck: (line) => poolMove(line, 'Peck', 'flying', 'phys', 35, 100, 'close', 'Hops in and jabs the target with its beak.'),
  'Fury Attack': (line) =>
    poolMove(line, 'Fury Attack', 'normal', 'phys', 15, 130, 'close', 'Hops in and pecks the target two to five times.'),
  Astonish: (line) =>
    poolMove(
      line,
      'Astonish',
      'ghost',
      'phys',
      30,
      110,
      'close',
      "Creeps in low and pops up in the target's face. 30% chance to make it flinch.",
    ),
  Lick: (line) => poolMove(line, 'Lick', 'ghost', 'phys', 30, 110, 'close', 'A long tongue swipe. 30% chance to paralyze.'),
  'Sand Attack': (line) =>
    poolMove(line, 'Sand Attack', 'ground', 'status', 0, 300, 'mid', "Kicks sand into the target's eyes, lowering its accuracy."),
  'Mud-Slap': (line) =>
    poolMove(line, 'Mud-Slap', 'ground', 'spec', 20, 120, 'mid', "Flings mud in the target's face, lowering its accuracy."),
  Smokescreen: (line) =>
    poolMove(line, 'Smokescreen', 'normal', 'status', 0, 300, 'mid', 'A puff of black smoke over the target, lowering its accuracy.'),
  Gust: (line) => poolMove(line, 'Gust', 'flying', 'spec', 40, 120, 'mid', 'Beats its wings and sends a small whirlwind at the target.'),
  'Poison Sting': (line) =>
    poolMove(line, 'Poison Sting', 'poison', 'phys', 15, 100, 'mid', 'Flicks a poison barb at the target. 30% chance to poison.'),
  Acid: (line) =>
    poolMove(line, 'Acid', 'poison', 'spec', 40, 120, 'mid', "Spits three globs of acid. 10% chance to lower the target's Sp. Def."),
  Smog: (line) =>
    poolMove(line, 'Smog', 'poison', 'spec', 30, 130, 'mid', 'A slow cloud of poison gas rolls over the target. 40% chance to poison.'),
  Harden: (line) => poolMove(line, 'Harden', 'normal', 'status', 0, 360, 'mid', 'Stiffens its whole body, raising its Defense.'),
  'Defense Curl': (line) => poolMove(line, 'Defense Curl', 'normal', 'status', 0, 360, 'mid', 'Curls up into a ball, raising its Defense.'),
  'Thunder Shock': (line) =>
    poolMove(
      line,
      'Thunder Shock',
      'electric',
      'spec',
      40,
      110,
      'mid',
      'Sparks crackle on its body and a small bolt jumps to the target. 10% chance to paralyze.',
    ),
  'Powder Snow': (line) =>
    poolMove(line, 'Powder Snow', 'ice', 'spec', 40, 120, 'mid', "A cold breath of snow. 10% chance to lower the target's Speed."),
  Confusion: (line) =>
    poolMove(line, 'Confusion', 'psychic', 'spec', 50, 130, 'mid', 'Psychic rings close round the target. 10% chance to confuse it.'),
  'String Shot': (line) =>
    poolMove(line, 'String Shot', 'bug', 'status', 0, 300, 'mid', 'Wraps the target in sticky silk, sharply lowering its Speed.'),
  Howl: (line) => poolMove(line, 'Howl', 'normal', 'status', 0, 360, 'mid', 'A long howl that raises its Attack.'),
  'Mega Drain': (line) =>
    poolMove(line, 'Mega Drain', 'grass', 'spec', 40, 150, 'mid', "Drains the target's energy: the user heals half the damage dealt."),
  'Fury Swipes': (line) =>
    poolMove(line, 'Fury Swipes', 'normal', 'phys', 18, 130, 'close', 'Hops in and rakes the target two to five times.'),
  Charm: (line) =>
    poolMove(line, 'Charm', 'fairy', 'status', 0, 300, 'mid', "A sweet, charming cry that sharply lowers the target's Attack."),
  'Disarming Voice': (line) =>
    poolMove(line, 'Disarming Voice', 'fairy', 'spec', 40, 120, 'mid', 'A charming cry that hurts. Never misses.'),
  'Scary Face': (line) =>
    poolMove(line, 'Scary Face', 'normal', 'status', 0, 300, 'mid', "A frightening face that sharply lowers the target's Speed."),
};
// line: [first stage key, its evolve level, middle stage key, its evolve level, [[level, own move]...] at the first stage]
// (the middle stage knows its line's moves from level 1; the games' first level-up moves and levels)
const SPEC = {
  Bulbasaur: [
    null,
    0,
    'ivysaur',
    32,
    [
      [1, 'Tackle'],
      [1, 'Growl'],
    ],
  ],
  Squirtle: [
    null,
    0,
    'wartortle',
    36,
    [
      [1, 'Tackle'],
      [1, 'Tail Whip'],
      [3, 'Water Gun'],
      [7, 'Withdraw'],
    ],
  ],
  Cyndaquil: [
    'cyndaquil',
    14,
    'quilava',
    36,
    [
      [1, 'Tackle'],
      [1, 'Leer'],
      [6, 'Ember'],
    ],
  ],
  Treecko: [
    'treecko',
    16,
    'grovyle',
    36,
    [
      [1, 'Pound'],
      [1, 'Leer'],
      [5, 'Absorb'],
    ],
  ],
  Torchic: [
    'torchic',
    16,
    'combusken',
    36,
    [
      [1, 'Scratch'],
      [1, 'Growl'],
      [3, 'Ember'],
    ],
  ],
  Mudkip: [
    'mudkip',
    16,
    'marshtomp',
    36,
    [
      [1, 'Tackle'],
      [1, 'Growl'],
      [3, 'Water Gun'],
    ],
  ],
  Turtwig: [
    'turtwig',
    18,
    'grotle',
    32,
    [
      [1, 'Tackle'],
      [3, 'Withdraw'],
      [5, 'Absorb'],
    ],
  ],
  Chimchar: [
    'chimchar',
    14,
    'monferno',
    36,
    [
      [1, 'Scratch'],
      [1, 'Leer'],
      [7, 'Ember'],
    ],
  ],
  Piplup: [
    'piplup',
    16,
    'prinplup',
    36,
    [
      [1, 'Pound'],
      [1, 'Growl'],
      [4, 'Water Gun'],
    ],
  ],
  Snivy: [
    'snivy',
    17,
    'servine',
    36,
    [
      [1, 'Tackle'],
      [1, 'Leer'],
      [4, 'Vine Whip'],
    ],
  ],
  Oshawott: [
    'oshawott',
    17,
    'dewott',
    36,
    [
      [1, 'Tackle'],
      [1, 'Tail Whip'],
      [5, 'Water Gun'],
    ],
  ],
  Chespin: [
    'chespin',
    16,
    'quilladin',
    36,
    [
      [1, 'Tackle'],
      [1, 'Growl'],
      [4, 'Vine Whip'],
    ],
  ],
  Fennekin: [
    'fennekin',
    16,
    'braixen',
    36,
    [
      [1, 'Scratch'],
      [1, 'Tail Whip'],
      [5, 'Ember'],
    ],
  ],
  Froakie: [
    'froakie',
    16,
    'frogadier',
    36,
    [
      [1, 'Pound'],
      [1, 'Growl'],
      [5, 'Water Gun'],
    ],
  ],
  Rowlet: [
    'rowlet',
    17,
    'dartrix',
    34,
    [
      [1, 'Tackle'],
      [1, 'Growl'],
      [3, 'Leafage'],
    ],
  ],
  Litten: [
    'litten',
    17,
    'torracat',
    34,
    [
      [1, 'Scratch'],
      [1, 'Growl'],
      [5, 'Ember'],
    ],
  ],
  Grookey: [
    'grookey',
    16,
    'thwackey',
    35,
    [
      [1, 'Scratch'],
      [1, 'Growl'],
      [6, 'Branch Poke'],
    ],
  ],
  Scorbunny: [
    'scorbunny',
    16,
    'raboot',
    35,
    [
      [1, 'Tackle'],
      [1, 'Growl'],
      [3, 'Ember'],
    ],
  ],
  Sobble: [
    'sobble',
    16,
    'drizzile',
    35,
    [
      [1, 'Pound'],
      [1, 'Growl'],
      [3, 'Water Gun'],
    ],
  ],
};
// the new moves of each line, by name (keys of MOVE), keyed by line name
const LINES = {
  ...GEN_LINES,
  Charmander: ['Scratch', 'Growl', 'Ember'],
  Totodile: ['Scratch', 'Leer', 'Water Gun'],
  Chikorita: ['Tackle', 'Growl', 'Razor Leaf'],
  ...Object.fromEntries(Object.entries(SPEC).map(([line, spec]) => [line, spec[4].map(([, moveName]) => moveName)])),
};
// every new move as a pool entry, by id (one per line that has it)
export const EARLY_MOVES = Object.fromEntries(
  Object.entries(LINES).flatMap(([line, moveNames]) =>
    moveNames.map((moveName) => {
      const move = MOVE[moveName](line);
      return [move.id, move];
    }),
  ),
);
// a new move's pool id: adv<Line>:<Move name>
const moveId = (line, moveName) => `adv${line}:${moveName}`;
// species key -> { stage, evolve, table } (as in the header). Charmander, Totodile, Chikorita and their middle stages are written
// out by hand: their tables go on with moves from other species' pools.
export const EARLY = {
  charmander: {
    stage: 0,
    evolve: 16,
    table: [
      [1, moveId('Charmander', 'Scratch')],
      [1, moveId('Charmander', 'Growl')],
      [4, moveId('Charmander', 'Ember')],
      [12, 'charizardAB42:Dragon Breath'],
    ],
  },
  charmeleon: {
    stage: 1,
    evolve: 36,
    table: [
      [1, moveId('Charmander', 'Scratch')],
      [1, moveId('Charmander', 'Growl')],
      [1, moveId('Charmander', 'Ember')],
      [12, 'charizardAB42:Dragon Breath'],
      [19, 'mightyenaH:Fire Fang'],
      [24, 'persian:Slash'],
    ],
  },
  totodile: {
    stage: 0,
    evolve: 18,
    table: [
      [1, moveId('Totodile', 'Scratch')],
      [1, moveId('Totodile', 'Leer')],
      [6, moveId('Totodile', 'Water Gun')],
      [13, 'persian:Bite'],
    ],
  },
  croconaw: {
    stage: 1,
    evolve: 30,
    table: [
      [1, moveId('Totodile', 'Scratch')],
      [1, moveId('Totodile', 'Leer')],
      [1, moveId('Totodile', 'Water Gun')],
      [13, 'persian:Bite'],
      [21, 'feraligatrMM50:Ice Fang'],
      [26, 'persian:Slash'],
    ],
  },
  chikorita: {
    stage: 0,
    evolve: 16,
    table: [
      [1, moveId('Chikorita', 'Tackle')],
      [1, moveId('Chikorita', 'Growl')],
      [6, moveId('Chikorita', 'Razor Leaf')],
      [9, 'gourgeistM8:Synthesis'],
      [12, 'ribombee:Reflect'],
    ],
  },
  bayleef: {
    stage: 1,
    evolve: 32,
    table: [
      [1, moveId('Chikorita', 'Tackle')],
      [1, moveId('Chikorita', 'Growl')],
      [1, moveId('Chikorita', 'Razor Leaf')],
      [12, 'ribombee:Reflect'],
      [18, 'cradilyM8:Leech Seed'],
      [22, 'claydol:Ancient Power'],
    ],
  },
};
// the SPEC lines: the first stage learns its moves at their levels, the middle stage all of them at level 1
for (const [line, [firstKey, firstEvolve, middleKey, middleEvolve, table]] of Object.entries(SPEC)) {
  if (firstKey)
    EARLY[firstKey] = { stage: 0, evolve: firstEvolve, table: table.map(([level, moveName]) => [level, moveId(line, moveName)]) };
  if (middleKey) EARLY[middleKey] = { stage: 1, evolve: middleEvolve, table: table.map(([, moveName]) => [1, moveId(line, moveName)]) };
}
// the later lines (generated; a hand-written table above wins)
for (const [key, entry] of Object.entries(GEN_EARLY))
  if (!EARLY[key]) EARLY[key] = { stage: entry.stage, evolve: entry.evolve, table: entry.table };
