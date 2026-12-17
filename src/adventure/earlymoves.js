// The adventure's EARLY MOVES (Sondre 2026-11-28: "All the preevolved and middle evolution starters should have personalized moves
// that they have access to that fit them specifically"): the personal, weaker level-up moves of first and middle stages, drawn on
// their own sprites (tools/pbr_advmoves.js, holders adv<Line> in the engine). Read by data.js learnset() and added to each species'
// pool by addEarlyMoves() (server/adventure.mjs and species.js call it once, on species.json as loaded).
//   table: [level, move id] learned first, at the games' levels (a middle stage knows its line's first moves from level 1)
//   stage 0 first / 1 middle; evolve: its evolve level. A pool move stronger than CAP[stage] comes no earlier than that level.
import { GEN_EARLY, GEN_LINES } from './earlytables.js'; // the later lines (tools/advgenearly.mjs, from the games' level-up data)
export const CAP = { 0: 60, 1: 90 };
// the new moves as roster pool entries (numbers as in tools/pbr_advmoves.js; cd in ticks, as roster.json)
const M = (line, name, type, cat, power, cd, reach, desc) => ({ id: `adv${line}:${name}`, name, type, cat, power, cd, reach, desc });
const MOVE = {
  Scratch: (l) => M(l, 'Scratch', 'normal', 'phys', 40, 100, 'close', 'Hops in and rakes the target with its claws.'),
  Tackle: (l) => M(l, 'Tackle', 'normal', 'phys', 40, 150, 'mid', 'A short full-body charge, its whole weight behind it.'),
  Pound: (l) => M(l, 'Pound', 'normal', 'phys', 40, 100, 'close', 'Hops in and slaps the target with a forepaw.'),
  Ember: (l) =>
    M(l, 'Ember', 'fire', 'spec', 40, 120, 'mid', 'Its flame flares and three small embers are spat at the target. 10% chance to burn.'),
  'Water Gun': (l) => M(l, 'Water Gun', 'water', 'spec', 40, 110, 'mid', 'Three quick squirts of water from its mouth.'),
  'Razor Leaf': (l) =>
    M(l, 'Razor Leaf', 'grass', 'phys', 55, 150, 'mid', 'Two sharp leaves thrown from its leaf, curving in. High critical-hit ratio.'),
  'Vine Whip': (l) => M(l, 'Vine Whip', 'grass', 'phys', 45, 140, 'mid', 'Two vines lash down across the target.'),
  Leafage: (l) => M(l, 'Leafage', 'grass', 'phys', 40, 110, 'mid', 'One big leaf flung, spinning, at the target.'),
  'Branch Poke': (l) => M(l, 'Branch Poke', 'grass', 'phys', 40, 110, 'close', 'Jabs the target with the stick from its head.'),
  Absorb: (l) => M(l, 'Absorb', 'grass', 'spec', 20, 130, 'mid', "Drains the target's energy: the user heals half the damage dealt."),
  Growl: (l) => M(l, 'Growl', 'normal', 'status', 0, 300, 'mid', "A cute cry that lowers the target's Attack."),
  Leer: (l) => M(l, 'Leer', 'normal', 'status', 0, 300, 'mid', "A cold glare that lowers the target's Defense."),
  'Tail Whip': (l) => M(l, 'Tail Whip', 'normal', 'status', 0, 300, 'mid', "Wags its tail cutely, lowering the target's Defense."),
  Withdraw: (l) => M(l, 'Withdraw', 'water', 'status', 0, 360, 'mid', 'Pulls into its shell, raising its Defense.'),
  // the later lines (2026-11-28 afternoon; tools/advmoves/<move>.js)
  Bubble: (l) =>
    M(
      l,
      'Bubble',
      'water',
      'spec',
      40,
      120,
      'mid',
      'Five wobbling bubbles float out and pop on the target. 10% chance to lower its Speed.',
    ),
  Peck: (l) => M(l, 'Peck', 'flying', 'phys', 35, 100, 'close', 'Hops in and jabs the target with its beak.'),
  'Fury Attack': (l) => M(l, 'Fury Attack', 'normal', 'phys', 15, 130, 'close', 'Hops in and pecks the target two to five times.'),
  Astonish: (l) =>
    M(l, 'Astonish', 'ghost', 'phys', 30, 110, 'close', "Creeps in low and pops up in the target's face. 30% chance to make it flinch."),
  Lick: (l) => M(l, 'Lick', 'ghost', 'phys', 30, 110, 'close', 'A long tongue swipe. 30% chance to paralyze.'),
  'Sand Attack': (l) => M(l, 'Sand Attack', 'ground', 'status', 0, 300, 'mid', "Kicks sand into the target's eyes, lowering its accuracy."),
  'Mud-Slap': (l) => M(l, 'Mud-Slap', 'ground', 'spec', 20, 120, 'mid', "Flings mud in the target's face, lowering its accuracy."),
  Smokescreen: (l) =>
    M(l, 'Smokescreen', 'normal', 'status', 0, 300, 'mid', 'A puff of black smoke over the target, lowering its accuracy.'),
  Gust: (l) => M(l, 'Gust', 'flying', 'spec', 40, 120, 'mid', 'Beats its wings and sends a small whirlwind at the target.'),
  'Poison Sting': (l) =>
    M(l, 'Poison Sting', 'poison', 'phys', 15, 100, 'mid', 'Flicks a poison barb at the target. 30% chance to poison.'),
  Acid: (l) => M(l, 'Acid', 'poison', 'spec', 40, 120, 'mid', "Spits three globs of acid. 10% chance to lower the target's Sp. Def."),
  Smog: (l) => M(l, 'Smog', 'poison', 'spec', 30, 130, 'mid', 'A slow cloud of poison gas rolls over the target. 40% chance to poison.'),
  Harden: (l) => M(l, 'Harden', 'normal', 'status', 0, 360, 'mid', 'Stiffens its whole body, raising its Defense.'),
  'Defense Curl': (l) => M(l, 'Defense Curl', 'normal', 'status', 0, 360, 'mid', 'Curls up into a ball, raising its Defense.'),
  'Thunder Shock': (l) =>
    M(
      l,
      'Thunder Shock',
      'electric',
      'spec',
      40,
      110,
      'mid',
      'Sparks crackle on its body and a small bolt jumps to the target. 10% chance to paralyze.',
    ),
  'Powder Snow': (l) =>
    M(l, 'Powder Snow', 'ice', 'spec', 40, 120, 'mid', "A cold breath of snow. 10% chance to lower the target's Speed."),
  Confusion: (l) => M(l, 'Confusion', 'psychic', 'spec', 50, 130, 'mid', 'Psychic rings close round the target. 10% chance to confuse it.'),
  'String Shot': (l) => M(l, 'String Shot', 'bug', 'status', 0, 300, 'mid', 'Wraps the target in sticky silk, sharply lowering its Speed.'),
  Howl: (l) => M(l, 'Howl', 'normal', 'status', 0, 360, 'mid', 'A long howl that raises its Attack.'),
  'Mega Drain': (l) =>
    M(l, 'Mega Drain', 'grass', 'spec', 40, 150, 'mid', "Drains the target's energy: the user heals half the damage dealt."),
  'Fury Swipes': (l) => M(l, 'Fury Swipes', 'normal', 'phys', 18, 130, 'close', 'Hops in and rakes the target two to five times.'),
  Charm: (l) => M(l, 'Charm', 'fairy', 'status', 0, 300, 'mid', "A sweet, charming cry that sharply lowers the target's Attack."),
  'Disarming Voice': (l) => M(l, 'Disarming Voice', 'fairy', 'spec', 40, 120, 'mid', 'A charming cry that hurts. Never misses.'),
  'Scary Face': (l) => M(l, 'Scary Face', 'normal', 'status', 0, 300, 'mid', "A frightening face that sharply lowers the target's Speed."),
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
const LINES = {
  ...GEN_LINES,
  Charmander: ['Scratch', 'Growl', 'Ember'],
  Totodile: ['Scratch', 'Leer', 'Water Gun'],
  Chikorita: ['Tackle', 'Growl', 'Razor Leaf'],
  ...Object.fromEntries(Object.entries(SPEC).map(([l, x]) => [l, x[4].map(([, n]) => n)])),
};
export const EARLY_MOVES = Object.fromEntries(
  Object.entries(LINES).flatMap(([l, ns]) =>
    ns.map((n) => {
      const m = MOVE[n](l);
      return [m.id, m];
    }),
  ),
);
const A = (l, n) => `adv${l}:${n}`;
export const EARLY = {
  charmander: {
    stage: 0,
    evolve: 16,
    table: [
      [1, A('Charmander', 'Scratch')],
      [1, A('Charmander', 'Growl')],
      [4, A('Charmander', 'Ember')],
      [12, 'charizardAB42:Dragon Breath'],
    ],
  },
  charmeleon: {
    stage: 1,
    evolve: 36,
    table: [
      [1, A('Charmander', 'Scratch')],
      [1, A('Charmander', 'Growl')],
      [1, A('Charmander', 'Ember')],
      [12, 'charizardAB42:Dragon Breath'],
      [19, 'mightyenaH:Fire Fang'],
      [24, 'persian:Slash'],
    ],
  },
  totodile: {
    stage: 0,
    evolve: 18,
    table: [
      [1, A('Totodile', 'Scratch')],
      [1, A('Totodile', 'Leer')],
      [6, A('Totodile', 'Water Gun')],
      [13, 'persian:Bite'],
    ],
  },
  croconaw: {
    stage: 1,
    evolve: 30,
    table: [
      [1, A('Totodile', 'Scratch')],
      [1, A('Totodile', 'Leer')],
      [1, A('Totodile', 'Water Gun')],
      [13, 'persian:Bite'],
      [21, 'feraligatrMM50:Ice Fang'],
      [26, 'persian:Slash'],
    ],
  },
  chikorita: {
    stage: 0,
    evolve: 16,
    table: [
      [1, A('Chikorita', 'Tackle')],
      [1, A('Chikorita', 'Growl')],
      [6, A('Chikorita', 'Razor Leaf')],
      [9, 'gourgeistM8:Synthesis'],
      [12, 'ribombee:Reflect'],
    ],
  },
  bayleef: {
    stage: 1,
    evolve: 32,
    table: [
      [1, A('Chikorita', 'Tackle')],
      [1, A('Chikorita', 'Growl')],
      [1, A('Chikorita', 'Razor Leaf')],
      [12, 'ribombee:Reflect'],
      [18, 'cradilyM8:Leech Seed'],
      [22, 'claydol:Ancient Power'],
    ],
  },
};
for (const [l, [k0, e0, k1, e1, tab]] of Object.entries(SPEC)) {
  if (k0) EARLY[k0] = { stage: 0, evolve: e0, table: tab.map(([lv, n]) => [lv, A(l, n)]) };
  if (k1) EARLY[k1] = { stage: 1, evolve: e1, table: tab.map(([, n]) => [1, A(l, n)]) };
}
// the later lines (generated; a hand-written table above wins)
for (const [k, E] of Object.entries(GEN_EARLY)) if (!EARLY[k]) EARLY[k] = { stage: E.stage, evolve: E.evolve, table: E.table };
