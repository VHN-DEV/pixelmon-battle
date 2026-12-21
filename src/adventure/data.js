// The solo adventure's shared rules (docs/ADVENTURE.md, docs/adventure/CONTRACT.md). Pure functions and small tables with no
// imports, so the server (server/adventure.mjs) and the page (web/adventure/ow.js) compute the very same things. The region's
// content (areas, trainers, gyms, NPCs, items, Pokédex) is web/adventure/world.js.

import { EARLY, EARLY_MOVES, CAP } from './earlymoves.js';
export const ADV_VERSION = 2;
export const PARTY_MAX = 6,
  BOX_MAX = 240;
export const SHINY_ODDS = 1 / 512; // (placeholder: higher than the games so players see some)

// ---------------------------------------------------------------- levels and XP
// Levels: the battle gets the boon `lv:N` per Pokémon and fights at that true level (web/rk.js atLevel: the games' stat and damage
// formulas; Speed alone keeps x (N + 50) / 100, Sondre 2026-11-29). XP: the medium-fast curve (N^3); a defeated Pokémon yields its stage's base x its level / 7 (the games'
// formula), x1.5 from a trainer's Pokémon. Those who fought get it all; the rest of the party half (a modern Exp. Share).
// the XP total a level needs, and the level an XP total reaches (1 to 100)
export const xpForLevel = (level) => (level <= 1 ? 0 : level ** 3);
export const levelOf = (xp) => {
  let level = 1;
  while (level < 100 && xpForLevel(level + 1) <= xp) level++;
  return level;
};
export const STAGE_XP = [64, 142, 236];
// XP_SCALE (balance 2026-11-27, tools/advbalance.mjs): with the games' full yield a player who beats every trainer arrives 7-10
// levels over the leaders mid-game; at 0.75 the lead is level with each leader to 3 over, and a little short of the Champion.
export const XP_SCALE = 0.75;
// XP_BOOST (Sondre 2026-12-16: "increase xp gain by 20% making it less reliable on grinding"): every battle's XP x1.2, wild and
// trainer, casual and Nuzlocke (the Nuzlocke level cap still clamps it in server giveXp); the Rare Candy does not come through here.
export const XP_BOOST = 1.2;
export const xpYield = (foeLevel, stage = 0, trainer = false) =>
  Math.max(1, Math.floor(((STAGE_XP[stage] * foeLevel) / 7) * (trainer ? 1.5 : 1) * XP_SCALE * XP_BOOST));

// ---------------------------------------------------------------- evolution stages
// stage of a species: 0 first, 1 middle, 2 final (from EVOLVE: who evolves into whom)
export function stageOf(key, EVOLVE = {}) {
  const parentOf = (child) => Object.keys(EVOLVE).find((parent) => EVOLVE[parent]?.to === child);
  let depth = 0,
    current = key;
  while ((current = parentOf(current)) && depth < 3) depth++;
  if (depth) return Math.min(2, depth);
  return EVOLVE[key] ? 0 : 2;
}

// ---------------------------------------------------------------- moves learned by level
// Ranked species have a move pool (web/roster.json `pool`), not a level table. A table is made from it: two moves at level 1,
// then the rest spread to level 52, weaker moves first and status moves mixed in. A Pokémon knows the last four it learned.
// EARLY MOVES (web/adventure/earlymoves.js; Sondre 2026-11-28): a species there learns its own early table first, at its levels;
// the rest of the pool follows from the table's last level, and a move stronger than CAP[stage] comes no earlier than its evolve
// level. addEarlyMoves() (called once on species.json where it is loaded) puts the new moves in those pools and tags each pool
// with its species (pool.advKey, not enumerable), so learnset / movesAt / newMovesAt keep their (pool, ...) calls.
export function addEarlyMoves(list) {
  for (const [key, early] of Object.entries(EARLY)) {
    const species = list?.[key];
    if (!species) continue;
    const pool = (species.pool = [...(species.pool || [])]);
    for (const [, id] of early.table) if (!pool.some((move) => move.id === id) && EARLY_MOVES[id]) pool.push({ ...EARLY_MOVES[id] });
    Object.defineProperty(pool, 'advKey', { value: key, enumerable: false });
    if (species.defaults)
      species.defaults = early.table
        .filter(([level]) => level <= 1)
        .map(([, id]) => id)
        .slice(-4);
  }
  return list;
}
// the pool in learning order: attacks weakest first, a status move after every second attack, the other status moves last
// (from and to are not used)
function baseLearnset(pool, from = 4, to = 52) {
  const attacks = pool.filter((move) => move.cat !== 'status' && move.power).sort((a, b) => a.power - b.power || (a.id < b.id ? -1 : 1));
  const statusMoves = pool.filter((move) => !(move.cat !== 'status' && move.power));
  const order = [];
  let statusIndex = 0;
  attacks.forEach((move, i) => {
    order.push(move);
    if (statusMoves[statusIndex] && i % 2 === 1) order.push(statusMoves[statusIndex++]);
  });
  while (statusIndex < statusMoves.length) order.push(statusMoves[statusIndex++]);
  return order;
}
/** The level table [[level, move id], ...] for a pool, in level order. Without an EARLY entry: two moves at level 1, the rest
 *  spread from level 4 towards 52. With one: its own table first, then the rest of the pool spread from two levels after the
 *  table's last level to 52, a move stronger than CAP[stage] no earlier than the evolve level. */
export function learnset(pool = []) {
  const early = pool.advKey && EARLY[pool.advKey];
  if (!early) {
    const order = baseLearnset(pool),
      count = order.length;
    return order.map((move, i) => [i < 2 ? 1 : Math.round(4 + (i - 2) * (48 / Math.max(1, count - 2))), move.id]);
  }
  // (a move the adventure fixed for this species, web/adventure/legalfix.js: its replacement in the table, or left out; once per name)
  const fixes = pool.fix,
    moveName = (id) => id.slice(id.indexOf(':') + 1),
    seen = new Set();
  const table = !fixes
    ? early.table
    : early.table
        .map(([level, id]) => [level, moveName(id) in fixes ? fixes[moveName(id)] : id])
        .filter(([, id]) => id && !seen.has(moveName(id)) && seen.add(moveName(id)));
  const ownIds = new Set(table.map(([, id]) => id)),
    ownNames = new Set(table.map(([, id]) => moveName(id))),
    cap = CAP[early.stage] ?? Infinity;
  const rest = baseLearnset(pool.filter((move) => !ownIds.has(move.id) && !ownNames.has(move.name))),
    lastLevel = Math.max(...table.map(([level]) => level)),
    count = rest.length; // (its own version replaces the pool's of the same name)
  const spread = rest.map((move, i) => {
    const level = Math.round(lastLevel + 2 + i * ((52 - lastLevel - 2) / Math.max(1, count - 1)));
    return [move.power > cap ? Math.max(level, early.evolve) : level, move.id];
  });
  return [...table, ...spread].sort((a, b) => a[0] - b[0]);
}
// the moves known at a level (the last four learned), and the moves learned going from one level up to another
export const movesAt = (pool, level) =>
  learnset(pool)
    .filter(([learnedAt]) => learnedAt <= level)
    .map(([, id]) => id)
    .slice(-4);
export const newMovesAt = (pool, from, to) =>
  learnset(pool)
    .filter(([learnedAt]) => learnedAt > from && learnedAt <= to)
    .map(([, id]) => id);
// the Move Relearner (Sondre 2026-12-18, forum): every move of its own level-up list at or below its level that it doesn't know
// now (by name: each species has its own version of a move), lowest level first
export function relearnable(pool, level, known = []) {
  const nm = (id) => String(id).slice(String(id).indexOf(':') + 1),
    had = new Set(known.map(nm)),
    out = [];
  for (const [l, id] of learnset(pool))
    if (l <= level && !had.has(nm(id))) {
      had.add(nm(id));
      out.push(id);
    }
  return out;
}

// ---------------------------------------------------------------- catching (the games' formula, Gen III/IV)
// a = (3 x maxHP - 2 x HP) x rate x ball / (3 x maxHP) x status; caught at once if a >= 255; else four shake checks, each
// passing with b / 65536 where b = 1048560 / sqrt(sqrt(16711680 / a)).
export const STATUS_CATCH = { slp: 2.5, frz: 2.5, par: 1.5, psn: 1.5, tox: 1.5, brn: 1.5 };
export function catchRoll({ rate, hp, ball = 1, status = null }, random) {
  if (ball >= 255) return { shakes: 3, caught: true };
  const a = Math.floor((((3 - 2 * Math.max(0, Math.min(1, hp))) * rate * ball) / 3) * (STATUS_CATCH[status] || 1));
  if (a >= 255) return { shakes: 3, caught: true };
  const b = Math.floor(1048560 / Math.sqrt(Math.sqrt(16711680 / Math.max(1, a))));
  let shakes = 0;
  for (let i = 0; i < 4; i++) {
    if (random() * 65536 >= b) return { shakes: Math.min(3, shakes), caught: false };
    shakes++;
  }
  return { shakes: 3, caught: true };
}
// what a ball is worth in this battle (the special balls look at the place, the foe and the time)
export function ballMult(item, { types = [], biome = '', frame = 0, caughtBefore = false, map = '' } = {}) {
  if (!item) return 1;
  const id = item.id || '';
  if (id === 'masterball') return 255;
  if (id === 'netball') return types.includes('water') || types.includes('bug') ? 3.5 : 1;
  if (id === 'diveball') return biome === 'underwater' || biome === 'ocean' ? 3.5 : 1;
  if (id === 'duskball') return biome === 'cave' ? 3 : 1;
  if (id === 'quickball') return frame < 60 * 6 ? 5 : 1;
  if (id === 'timerball') return Math.min(4, 1 + (frame / 60 / 10) * 0.3);
  if (id === 'repeatball') return caughtBefore ? 3.5 : 1;
  // (map is not used yet)
  void map;
  return item.ball || 1;
}
// a species' catch rate: its own, else 190 / 90 / 45 by evolution stage
export const catchRateOf = (key, CATCH = {}, EVOLVE = {}) => CATCH[key] || [190, 90, 45][stageOf(key, EVOLVE)];

// ---------------------------------------------------------------- starters
// Sondre 2026-11-26: the player picks the first stage of ANY starter line whose final form is a ranked fighter. In generation
// order, grass / fire / water: the rival takes the one that beats the player's (fire > grass > water > fire).
export const STARTER_LINES = [
  ['bulbasaur', 'ivysaur', 'venusaur'],
  ['charmander', 'charmeleon', 'charizard'],
  ['squirtle', 'wartortle', 'blastoise'],
  ['chikorita', 'bayleef', 'meganium'],
  ['cyndaquil', 'quilava', 'typhlosion'],
  ['totodile', 'croconaw', 'feraligatrD'],
  ['treecko', 'grovyle', 'sceptile'],
  ['torchic', 'combusken', 'blazikenNM'],
  ['mudkip', 'marshtomp', 'swampertNM'],
  ['turtwig', 'grotle', 'torterra'],
  ['chimchar', 'monferno', 'infernape'],
  ['piplup', 'prinplup', 'empoleon'],
  ['snivy', 'servine', 'serperior'],
  [null, null, null],
  ['oshawott', 'dewott', 'samurott'],
  ['chespin', 'quilladin', 'chesnaughtM8N'],
  ['fennekin', 'braixen', 'delphox'],
  ['froakie', 'frogadier', 'greninja'],
  ['rowlet', 'dartrix', 'decidueye'],
  ['litten', 'torracat', 'incineroar'],
  [null, null, null],
  ['grookey', 'thwackey', 'rillaboomL'],
  ['scorbunny', 'raboot', 'cinderace'],
  ['sobble', 'drizzile', 'inteleonM8'],
];
// the element of STARTER_LINES[i] (grass, fire, water in turn), and the index of the line a species is in (-1: none)
export const STARTER_ELEMENT = (lineIndex) => ['grass', 'fire', 'water'][lineIndex % 3];
export const starterLine = (key) => STARTER_LINES.findIndex((line) => line.includes(key));
// the rival's line: the one in the same generation whose element beats the player's (another generation's if that one is missing)
export function rivalLine(playerKey, have = () => true) {
  const lineIndex = starterLine(playerKey);
  if (lineIndex < 0) return STARTER_LINES[1];
  const beats = { grass: 'fire', fire: 'water', water: 'grass' }[STARTER_ELEMENT(lineIndex)],
    generationStart = Math.floor(lineIndex / 3) * 3;
  const same = STARTER_LINES[generationStart + ['grass', 'fire', 'water'].indexOf(beats)];
  if (same?.[0] && same.some(have)) return same;
  return STARTER_LINES.find((line, index) => line[0] && STARTER_ELEMENT(index) === beats && line.some(have)) || STARTER_LINES[1];
}

// ---------------------------------------------------------------- a new save
// a fresh save: at home, 3000 money, three Potions, no Pokémon yet
export const newSave = () => ({
  v: ADV_VERSION,
  map: 'home',
  x: 6,
  y: 6,
  face: 'up',
  money: 3000,
  steps: 0,
  playMs: 0,
  party: [],
  box: [],
  nextId: 1,
  bag: { potion: 3 },
  flags: {},
  dex: { seen: {}, caught: {} },
  badges: [],
  beaten: {},
  starter: null,
  lastCenter: { map: 'home', x: 6, y: 6 },
  last: null,
});
