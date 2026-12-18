// Legal moves only, in the adventure (Sondre 2026-12-01: "no pokemon that you can encounter or is owned by a trainer can learn moves
// they dont usually learn"). tools/advlegalmoves.mjs checks every Pokemon you can meet or own against the main games' learnsets
// (Showdown's data, Gen 1-9: level-up, TM/HM/TR, tutor, egg; its earlier stages' moves count). What it found is fixed here, for the
// adventure only (ranked's pools are not touched): per species, a move's name -> the move it learns instead (a move id our game has,
// legal for it, of the same type and kind where one exists), or null: dropped (nothing legal of that role in our game, or its pool
// already has one). The first stages that borrowed their evolved form's whole pool (Caterpie, Metapod, Burmy, Tynamo, Wimpod) keep
// only what they learn in the games, as there.
// Applied by advPoolFix() to the species list the adventure's server reads (here src/offline/js/adventure-offline.js; on the site
// server/adventure.mjs) and to ow.js's own copy, so wild and trainer Pokemon, level-ups, evolutions, tutors and the menus all see it;
// a fixed name in a species' early-move table (earlymoves.js) is swapped the same way by data.js learnset(); and a Pokemon in a save
// that already knows a dropped move gets the replacement on load (legalizeMon).
// Pulled from the site 2026-12-18 (the first pull missed it: no page imported it yet).
import { EARLY_MOVES } from './earlymoves.js';
const DROP = (names) => Object.fromEntries(names.map((name) => [name, null]));
export const LEGAL_FIX = {
  // first stages with their evolved form's pool: only what they learn in the games
  caterpie: DROP([
    'Silver Wind',
    'Aerial Ace',
    'Iron Defense',
    'Air Slash',
    'Shadow Ball',
    'Quiver Dance',
    'Bug Buzz',
    'Energy Ball',
    'Sleep Powder',
    'Psychic',
    'Giga Impact',
    'Supersonic',
    'Solar Beam',
    'Hyper Beam',
    'Tailwind',
  ]),
  metapod: DROP([
    'Silver Wind',
    'Aerial Ace',
    'Air Slash',
    'Shadow Ball',
    'Quiver Dance',
    'Bug Buzz',
    'Energy Ball',
    'Sleep Powder',
    'Psychic',
    'Giga Impact',
    'Supersonic',
    'Solar Beam',
    'Hyper Beam',
    'Tailwind',
  ]),
  burmy: {
    ...DROP([
      'Razor Leaf',
      'Sucker Punch',
      'Giga Drain',
      'Shadow Ball',
      'Rain Dance',
      'Psychic',
      'Bug Buzz',
      'Substitute',
      'Leaf Storm',
      'Giga Impact',
      'Synthesis',
      'Solar Beam',
      'Hyper Beam',
      'Toxic',
    ]),
    'Quiver Dance': 'advCaterpie:String Shot',
  },
  tynamo: {
    ...DROP([
      'Headbutt',
      'Giga Drain',
      'Crush Claw',
      'Drain Punch',
      'Flash Cannon',
      'Dragon Claw',
      'Dragon Pulse',
      'Body Slam',
      'Wild Charge',
      'Thunderbolt',
      'Flamethrower',
      'Acrobatics',
      'Thunder',
      'Close Combat',
      'Outrage',
      'Giga Impact',
      'Hyper Beam',
    ]),
    'Bulk Up': 'magnezoneD:Magnet Rise',
    Crunch: 'rillaboomL:Knock Off',
    Discharge: 'meowstic:Charge Beam',
  },
  wimpod: {
    ...DROP(['Tackle', 'Fury Cutter', 'Iron Head', 'First Impression', 'Blizzard', 'Close Combat', 'Giga Impact', 'Hyper Beam']),
    'Rock Smash': 'golemAG:Rollout',
    'Iron Defense': 'weavile:Protect',
    'Aerial Ace': 'metagrossA:Metal Claw',
    'Swords Dance': 'goodraA:Rain Dance',
    Slash: 'swellow:Facade',
    'Sucker Punch': 'crawdauntYT:Taunt',
    'Pin Missile': 'crawdauntH:Aqua Jet',
    'X-Scissor': 'butterfree:Bug Buzz',
    Liquidation: 'gyarados:Waterfall',
    'Sludge Bomb': 'miloticM8:Scald',
    'Ice Beam': 'blastoiseD:Surf',
  },
  // Tackle at Lv1 in the early tables, which these lines never learn: their own first move in the games where our game has it, else the nearest legal one
  abra: { Tackle: 'advAbra:Confusion' }, // (an egg move; Teleport, its only level-up move, is not in our game)
  kadabra: { Tackle: null }, // (it has Confusion from Lv1)
  seel: { Tackle: 'bayleefAG:Headbutt' }, // (Seel's Lv1 move in the games)
  omanyte: { Tackle: 'advOmanyte:Water Gun' },
  dratini: { Tackle: 'crawdauntH:Aqua Jet' }, // (an egg move; Wrap is not in our game)
  sandile: { Tackle: 'weavileM8:Pursuit' },
  krokorok: { Tackle: 'weavileM8:Pursuit' }, // (an egg move; Power Trip is not in our game)
  impidimp: { Tackle: 'ludicoloNM:Fake Out' },
  morgrem: { Tackle: 'ludicoloNM:Fake Out' }, // (their Lv1 move in the games)
  // one move each on the fighters ranked shares with the adventure
  pikachu: { 'Extreme Speed': 'taurosAG:Take Down' }, // (event only)
  lapras: { 'Calm Mind': 'snorlax:Rest' },
  spiritomb: { Extrasensory: 'gardevoirM8:Psyshock' },
  staraptor: { 'Blaze Kick': null }, // (no physical Fire move it learns in our game)
  manectric: { 'Volt Tackle': null }, // (Wild Charge in its pool already)
  meowstic: { 'Dazzling Gleam': 'advCleffa:Disarming Voice' },
  togekiss: { Moonblast: 'jynx:Draining Kiss' },
  riolu: { 'Aura Sphere': null }, // (Lucario's; Focus Blast is the only legal special Fighting move here, far stronger)
  ivysaur: { 'Frenzy Plant': 'butterfree:Energy Ball' },
  charmander: { 'Blast Burn': null },
  charmeleon: { 'Blast Burn': null }, // (Charizard's only; Flamethrower and Fire Blast in their pools already)
  sceptile: { 'Earth Power': null }, // (Mud-Slap is the only legal special Ground move here)
  swampertNM: { 'Wave Crash': 'sharpedoH:Liquidation' },
  empoleon: { 'Calm Mind': null, 'Aqua Cutter': 'gyarados:Waterfall' },
  moltresRG: { 'Morning Sun': null, Extrasensory: null }, // (Roost and its Fire and Flying moves stay)
  articunoRG: { Extrasensory: null },
  unfezant: { 'Wing Attack': 'aerodactylM8:Dual Wingbeat' },
};
// the species list with the fixes (new entries for the fixed species; the others, and ranked's own objects, untouched)
export function advPoolFix(INFO) {
  // every move by id, for the replacements: the early moves, then the first pool that has it
  const movesById = new Map(Object.entries(EARLY_MOVES));
  for (const species of Object.values(INFO))
    for (const move of species?.pool || []) if (!movesById.has(move.id)) movesById.set(move.id, move);
  const fixed = { ...INFO };
  for (const [key, fixes] of Object.entries(LEGAL_FIX)) {
    const species = INFO[key];
    if (!species) continue;
    const pool = (species.pool || []).filter((move) => !(move.name in fixes));
    for (const id of Object.values(fixes)) {
      const replacement = id && movesById.get(id);
      if (replacement && !pool.some((move) => move.name === replacement.name)) pool.push({ ...replacement });
    }
    if (species.pool?.advKey) Object.defineProperty(pool, 'advKey', { value: species.pool.advKey, enumerable: false });
    Object.defineProperty(pool, 'fix', { value: fixes, enumerable: false }); // (read by data.js learnset())
    const fixId = (id) => {
      const name = id.slice(id.indexOf(':') + 1);
      return name in fixes ? fixes[name] : id;
    };
    fixed[key] = { ...species, pool, defaults: [...new Set((species.defaults || []).map(fixId).filter(Boolean))] };
  }
  return fixed;
}
// a Pokemon that already knows a fixed move: the replacement instead (or the move dropped); never left with none
export function legalizeMon(mon, fallback) {
  const fixes = mon && LEGAL_FIX[mon.key];
  if (!fixes || !Array.isArray(mon.moves)) return false;
  const before = mon.moves.join('|'),
    moves = [];
  for (const id of mon.moves) {
    const name = String(id).slice(String(id).indexOf(':') + 1),
      replacement = name in fixes ? fixes[name] : id;
    if (replacement && !moves.includes(replacement)) moves.push(replacement);
  }
  mon.moves = moves.length ? moves : fallback?.(mon) || moves;
  return mon.moves.join('|') !== before;
}
