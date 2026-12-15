// Sets the default four moves of every Pokémon in public/adventure/species.json: the set the team picker starts from and the
// one bots fight with. Two layers:
//  1. Pokémon well known from the anime and the movies start from the moves they use there (tools/species/anime-moves.js),
//     or the closest moves the game has for them.
//  2. The rule fills the rest: the best move of each of its own types, a signature move (one few Pokémon have), one quick
//     move and one move of another type; at most two moves of a type and one slow heavy move. Hyper Beam, Giga Impact and Take Down are left to
//     Normal types: the old sets took the strongest move in the pool, which put Hyper Beam in a third of them.
// The hand-made sets of public/roster.json are not touched, nor the skins of those Pokémon. A skin of a species.json
// Pokémon gets its base's set. Run: node tools/species/set-defaults.js (writes species.json in place, prints a report).
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const SPECIES_FILE = path.join(ROOT, 'public', 'adventure', 'species.json');
const ROSTER_FILE = path.join(ROOT, 'public', 'roster.json');

const NORMAL_ONLY = new Set(['Hyper Beam', 'Giga Impact', 'Take Down']);
const NEVER = new Set(['Explosion', 'Self-Destruct', 'Splash']);   // faint the user, or do nothing
const SIGNATURE_MAX = 3;    // a move at most this many species (dex numbers) learn is that line's own
const QUICK_CD = 160;       // cooldown of a move quick enough to strike between the big ones
const POWER_CAP = 130;      // above this a move's power buys little: it is slow, and the rule prefers steady moves
// Status moves worth a slot when a Pokémon has too few attacks, best first
const USEFUL_STATUS = ['Swords Dance', 'Dragon Dance', 'Calm Mind', 'Nasty Plot', 'Quiver Dance', 'Bulk Up', 'Shell Smash',
  'Recover', 'Roost', 'Synthesis', 'Moonlight', 'Rest', 'Protect', 'Thunder Wave', 'Will-O-Wisp', 'Toxic', 'Leech Seed',
  'Spore', 'Sleep Powder', 'Hypnosis'];

const isAttack = (move) => move.cat !== 'status' && move.cat !== 'stat' && move.power > 0;
const isHeavy = (move) => move.power >= 120 || move.cd >= 540;

/**
 * Picks a Pokémon's default four moves.
 * @param {{types: string[], stats: {atk: number, spa: number}, pool: object[]}} species
 * @param {Map<string, number>} rarity  move name -> how many species (dex numbers) learn it
 * @param {string[]} [wanted]  move names to take first, in order (the anime set); those not in the pool are skipped
 * @returns {string[]} move ids from the pool
 */
function pickDefaults(species, rarity, wanted = []) {
  const byName = new Map();
  for (const move of species.pool) if (!byName.has(move.name)) byName.set(move.name, move);
  const chosen = [];
  const add = (move) => { if (move && chosen.length < 4 && !chosen.includes(move)) chosen.push(move); };
  for (const name of wanted) add(byName.get(name));

  const best = Math.max(species.stats.atk, species.stats.spa);
  const isStab = (move) => species.types.includes(move.type);
  const allowed = (move) => !NEVER.has(move.name) && (!NORMAL_ONLY.has(move.name) || species.types.includes('normal'));
  // Damage over time: power (capped) over the square root of the cooldown, more for its own type, less from its weaker stat
  const score = (move) => Math.min(move.power, POWER_CAP) / Math.sqrt(move.cd || 200) * (isStab(move) ? 1.5 : 1)
    * ((move.cat === 'phys' ? species.stats.atk : species.stats.spa) >= 0.85 * best ? 1 : 0.7);
  const attacks = [...byName.values()].filter((move) => isAttack(move) && allowed(move))
    .sort((a, b) => score(b) - score(a) || (a.name < b.name ? -1 : 1));
  const fits = (move) => !chosen.includes(move) && !(isHeavy(move) && chosen.some(isHeavy))
    && chosen.filter((other) => other.type === move.type).length < 2;
  const bestWhere = (test) => attacks.find((move) => fits(move) && test(move));
  const has = (test) => chosen.some((move) => isAttack(move) && test(move));

  for (const type of species.types) if (!has((move) => move.type === type)) add(bestWhere((move) => move.type === type));
  add(bestWhere((move) => rarity.get(move.name) <= SIGNATURE_MAX));
  if (!has((move) => move.cd <= QUICK_CD)) add(bestWhere((move) => move.cd <= QUICK_CD));
  if (!has((move) => !isStab(move))) add(bestWhere((move) => !isStab(move)));
  for (let move = bestWhere(() => true); move && chosen.length < 4; move = bestWhere(() => true)) add(move);
  // Too few attacks: useful status moves, then anything left (a pool may hold only a few moves)
  for (const name of USEFUL_STATUS) add(byName.get(name));
  for (const move of byName.values()) if (allowed(move)) add(move);
  for (const move of byName.values()) add(move);
  return chosen.map((move) => move.id);
}

/** Move name -> how many species learn it, counting each dex number once (forms and skins are the same species). */
function moveRarity(entries) {
  const learners = new Map();
  for (const entry of entries) {
    for (const move of entry.pool) {
      if (!learners.has(move.name)) learners.set(move.name, new Set());
      learners.get(move.name).add(entry.num);
    }
  }
  return new Map([...learners].map(([name, nums]) => [name, nums.size]));
}

function main() {
  const anime = require('./anime-moves.js');
  const species = JSON.parse(fs.readFileSync(SPECIES_FILE, 'utf8'));
  const roster = JSON.parse(fs.readFileSync(ROSTER_FILE, 'utf8'));
  const entries = Object.values(species);
  const rarity = moveRarity([...roster, ...entries.filter((entry) => !entry.skinOf)]);
  const nameOf = (entry, id) => entry.pool.find((move) => move.id === id)?.name;
  const countMove = (name) => entries.filter((entry) => entry.defaults.some((id) => nameOf(entry, id) === name)).length;
  const before = countMove('Hyper Beam');

  // A form (Mega, Primal, Origin, ...) that shares a type with a listed Pokémon of its dex number takes that Pokémon's list
  const listedByNum = new Map(Object.keys(anime).filter((key) => species[key]).map((key) => [species[key].num, key]));
  const animeList = (entry) => {
    if (anime[entry.key]) return anime[entry.key];
    const base = species[listedByNum.get(entry.num)];
    return base && entry.types.some((type) => base.types.includes(type)) ? anime[base.key] : [];
  };

  const missing = [];
  for (const entry of entries.filter((entry) => !entry.skinOf)) {
    for (const name of anime[entry.key] || []) if (!entry.pool.some((move) => move.name === name)) missing.push(`${entry.key}: ${name}`);
    entry.defaults = pickDefaults(entry, rarity, animeList(entry));
  }
  // Skins of species.json Pokémon take their base's set (skins of roster Pokémon already match the roster)
  for (const skin of entries.filter((entry) => entry.skinOf && species[entry.skinOf])) {
    const base = species[skin.skinOf];
    const names = base.defaults.map((id) => nameOf(base, id));
    skin.defaults = pickDefaults(skin, rarity, names);
  }
  for (const key of Object.keys(anime)) if (!species[key] || species[key].skinOf) missing.push(`${key}: not a species.json Pokémon`);

  fs.writeFileSync(SPECIES_FILE, JSON.stringify(species));
  console.log(`Hyper Beam in default sets: ${before} -> ${countMove('Hyper Beam')} (of ${entries.length})`);
  console.log(`Listed moves not in that Pokémon's pool, skipped (${missing.length}):\n  ${missing.join('\n  ')}`);
}

module.exports = { pickDefaults, moveRarity };
if (require.main === module) main();
