// Sets the moves a Pokémon fights with unless the player picks others: those it is known for in the anime (the user's rule,
// 2026-12-29), in public/roster.json, public/legends.json and public/adventure/species.json. Each entry gets
//  - `animeMoves`, when more than four are known: all of them (up to eight), its most telling one first. A battle draws four;
//  - `defaults`, four moves: the first of them, topped up with the ones it had before.
// Where they come from, the first that knows the Pokémon:
//  1. tools/species/anime-moves.js: lists made by hand, for the Pokémon of the main characters and the films;
//  2. tools/species/anime-usage.json: who used what in the whole anime (fetch-anime-usage.js), weighed by animeMovesOf.
// A Pokémon neither knows keeps the four it has. An attack it is known for that the game has, but not in its pool, joins the pool.
// A regional form goes by its own uses; a form of other types or of another way to attack (Mega Mewtwo X) keeps what it has; a skin
// takes its base's, unless it has a list of its own. Run: node tools/species/set-defaults.js (a second run changes nothing).
// pickDefaults, the rule of before, still picks for Pokémon new to the game (new-species.js).
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const SPECIES_FILE = path.join(ROOT, 'public', 'adventure', 'species.json');
const ROSTER_FILE = path.join(ROOT, 'public', 'roster.json');
const LEGENDS_FILE = path.join(ROOT, 'public', 'legends.json');

const NORMAL_ONLY = new Set(['Hyper Beam', 'Giga Impact', 'Take Down']);
const NEVER = new Set(['Explosion', 'Self-Destruct', 'Splash']);   // faint the user, or do nothing
// Moves that take their form's type, each its own in the pools, and those of one form alone: they join no other pool
const TYPED_BY_FORM = new Set(['Judgment', 'Multi-Attack', 'Hidden Power', 'Tera Blast']);
const ONE_FORMS_OWN = 'pbLegendMoves:';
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

/** How telling each move is of a Pokémon is worked out from these. */
const USES = {
  least: 0.8,             // below this a move is a chance use, not its own
  ownType: 1.4,
  weakerStat: 0.8,        // an attack of the category its stats do not favour
  status: 0.5,
  power: [[75, 1], [55, 0.85], [40, 0.6], [30, 0.5], [0, 0.7]],   // (under 30: a move of many strikes)
  rare: [[4, 2], [15, 1.3], [Infinity, 1]],                       // by how many Pokémon use it in the anime
  overused: 0.7,          // Hyper Beam, Giga Impact: every strong Pokémon has used one
};
const KNOWN_MAX = 8;
const GIVEN_FROM = 4;     // an attack used this much joins the pool; one of a list by hand: used at all
const FAVOURED = 1.2;     // an attack stat this many times the other
const NOT_IN_BATTLE = new Set([...NEVER, 'Transform', 'Teleport', 'Memento', 'Healing Wish']);

const favoured = ({ atk, spa }) => (atk >= spa * FAVOURED ? 'phys' : spa >= atk * FAVOURED ? 'spec' : null);

/**
 * The moves a Pokémon is known for by its uses in the anime, best first: the first four hold at most two of a type and one status
 * move, all eight at most three of a type and two status moves, and an attack comes first.
 * @param {{types: string[], stats: object, pool: object[]}} species
 * @param {Object<string, number>} uses  move name -> weight (anime-usage.json)
 * @param {Object<string, number>} users  move name -> how many Pokémon use it
 * @returns {string[]} move names
 */
function animeMovesOf(species, uses, users) {
  const category = favoured(species.stats);
  const score = (move) => (uses[move.name] || 0)
    * (isAttack(move) ? USES.power.find(([from]) => move.power >= from)[1] * (species.types.includes(move.type) ? USES.ownType : 1)
      * (category && move.cat !== category ? USES.weakerStat : 1) : USES.status)
    * USES.rare.find(([upTo]) => users[move.name] <= upTo || upTo === Infinity)[1] * (NORMAL_ONLY.has(move.name) ? USES.overused : 1);
  const ranked = species.pool.filter((move) => !NOT_IN_BATTLE.has(move.name) && score(move) >= USES.least)
    .sort((a, b) => score(b) - score(a) || (a.name < b.name ? -1 : 1));
  const known = [];
  const take = (upTo, ofType, ofStatus) => {
    for (const move of ranked) {
      if (known.length >= upTo || known.includes(move)) continue;
      const like = known.filter((other) => (isAttack(move) ? isAttack(other) && other.type === move.type : !isAttack(other)));
      if (like.length < (isAttack(move) ? ofType : ofStatus)) known.push(move);
    }
  };
  take(4, 2, 1);
  if (known.length === 4) take(KNOWN_MAX, 3, 2);
  const lead = known.findIndex(isAttack);
  if (lead > 0) known.unshift(...known.splice(lead, 1));
  return known.map((move) => move.name);
}

function main() {
  const lists = require('./anime-moves.js'), usage = require('./anime-usage.json');
  const files = [ROSTER_FILE, LEGENDS_FILE, SPECIES_FILE].map((file) => [file, JSON.parse(fs.readFileSync(file, 'utf8'))]);
  const entries = files.flatMap(([, data]) => Object.values(data));
  const users = {}, held = new Map();
  for (const uses of Object.values(usage)) for (const name of Object.keys(uses)) users[name] = (users[name] || 0) + 1;
  // Move name -> the move as most pools have it
  for (const move of entries.flatMap((entry) => entry.pool)) {
    if (!held.has(move.name)) held.set(move.name, new Map());
    const same = held.get(move.name);
    same.set(move.id, { move, count: (same.get(move.id)?.count || 0) + 1 });
  }
  const usual = (name) => [...(held.get(name)?.values() || [])].sort((a, b) => b.count - a.count)[0]?.move;

  const regionOf = (entry) => /\((Alola|Galar|Hisui|Paldea)/.exec(entry.name)?.[1].toLowerCase() || /(alola|galar|hisui|paldea)/i.exec(entry.key)?.[1].toLowerCase();
  const usageKey = (entry) => (regionOf(entry) ? `${entry.num}-${regionOf(entry)}` : String(entry.num));
  // The form a Pokémon's uses are those of: its first entry without a region's name
  const plain = new Map();
  for (const entry of entries) if (!entry.skinOf && !regionOf(entry) && !plain.has(entry.num)) plain.set(entry.num, entry);
  const like = (entry, other) => entry.types.join() === other.types.join() && favoured(entry.stats) === favoured(other.stats);
  const byKey = new Map(entries.filter((entry) => !entry.skinOf).map((entry) => [entry.key, entry]));
  // (a form without a list of its own takes that of a form of its Pokémon that is like it)
  const listFor = (entry) => lists[entry.key]
    || (!regionOf(entry) && Object.entries(lists).find(([key]) => byKey.get(key)?.num === entry.num && !regionOf(byKey.get(key)) && like(entry, byKey.get(key)))?.[1]);

  const nameOf = (entry, id) => entry.pool.find((move) => move.id === id)?.name;
  const set = (entry, known) => {
    const ids = known.map((name) => entry.pool.find((move) => move.name === name)?.id).filter(Boolean);
    entry.defaults = [...new Set([...ids, ...entry.defaults])].slice(0, 4);
    if (ids.length > 4) entry.animeMoves = ids;
    else delete entry.animeMoves;
  };
  let given = 0, changed = 0;
  const missing = [], knownOf = new Map();
  for (const entry of entries.filter((entry) => !entry.skinOf)) {
    const list = listFor(entry), uses = regionOf(entry) || like(entry, plain.get(entry.num)) ? usage[usageKey(entry)] : null;
    if (!list && !uses) continue;
    for (const name of list || Object.keys(uses)) {
      if (entry.pool.some((move) => move.name === name)) continue;
      const move = usual(name), used = uses?.[name] || 0;
      if (used >= (list ? 1 : GIVEN_FROM) && move && isAttack(move) && !TYPED_BY_FORM.has(name) && !move.id.startsWith(ONE_FORMS_OWN)) { entry.pool.push({ ...move }); given++; }
      else if (list) missing.push(`${entry.key}: ${name}`);
    }
    const known = (list || animeMovesOf(entry, uses, users)).filter((name) => entry.pool.some((move) => move.name === name)).slice(0, KNOWN_MAX);
    const before = entry.defaults.map((id) => nameOf(entry, id));
    set(entry, known);
    knownOf.set(entry.key, known);
    if (entry.defaults.some((id) => !before.includes(nameOf(entry, id)))) changed++;
    if (process.argv.includes('--show')) console.log(`${entry.key}: ${before.join(', ')} => ${entry.defaults.map((id) => nameOf(entry, id)).join(', ')}${known.length > 4 ? ` | ${known.slice(4).join(', ')}` : ''}`);
  }
  // A skin has its base's pool and moves, unless a list says what it is known for itself
  for (const skin of entries.filter((entry) => knownOf.has(entry.skinOf))) {
    const base = byKey.get(skin.skinOf), known = lists[skin.key] || knownOf.get(skin.skinOf);
    for (const move of base.pool) if (!skin.pool.some((other) => other.name === move.name)) skin.pool.push({ ...move });
    set(skin, [...new Set([...known, ...base.defaults.map((id) => nameOf(base, id))])].slice(0, Math.max(4, known.length)));
  }

  for (const [file, data] of files) fs.writeFileSync(file, JSON.stringify(data));
  for (const key of Object.keys(lists)) if (!entries.some((entry) => entry.key === key)) missing.push(`${key}: no such Pokémon`);
  console.log(`${knownOf.size} Pokémon by the anime, ${changed} with other default moves than before; ${given} moves given to pools`);
  console.log(`Listed moves not in the pool, skipped (${missing.length}):\n  ${missing.join('\n  ')}`);
}

module.exports = { pickDefaults, moveRarity, animeMovesOf };
if (require.main === module) main();
