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
export const xpForLevel = (n) => (n <= 1 ? 0 : n ** 3);
export const levelOf = (xp) => {
  let n = 1;
  while (n < 100 && xpForLevel(n + 1) <= xp) n++;
  return n;
};
export const STAGE_XP = [64, 142, 236];
// XP_SCALE (balance 2026-11-27, tools/advbalance.mjs): with the games' full yield a player who beats every trainer arrives 7-10
// levels over the leaders mid-game; at 0.75 the lead is level with each leader to 3 over, and a little short of the Champion.
export const XP_SCALE = 0.75;
export const xpYield = (foeLevel, stage = 0, trainer = false) =>
  Math.max(1, Math.floor(((STAGE_XP[stage] * foeLevel) / 7) * (trainer ? 1.5 : 1) * XP_SCALE));

// ---------------------------------------------------------------- evolution stages
// stage of a species: 0 first, 1 middle, 2 final (from EVOLVE: who evolves into whom)
export function stageOf(key, EVOLVE = {}) {
  const from = (k) => Object.keys(EVOLVE).find((x) => EVOLVE[x]?.to === k);
  let n = 0,
    k = key;
  while ((k = from(k)) && n < 3) n++;
  if (n) return Math.min(2, n);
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
  for (const [key, E] of Object.entries(EARLY)) {
    const r = list?.[key];
    if (!r) continue;
    const pool = (r.pool = [...(r.pool || [])]);
    for (const [, id] of E.table) if (!pool.some((m) => m.id === id) && EARLY_MOVES[id]) pool.push({ ...EARLY_MOVES[id] });
    Object.defineProperty(pool, 'advKey', { value: key, enumerable: false });
    if (r.defaults)
      r.defaults = E.table
        .filter(([l]) => l <= 1)
        .map(([, id]) => id)
        .slice(-4);
  }
  return list;
}
function baseLearnset(pool, from = 4, to = 52) {
  const atk = pool.filter((m) => m.cat !== 'status' && m.power).sort((a, b) => a.power - b.power || (a.id < b.id ? -1 : 1));
  const st = pool.filter((m) => !(m.cat !== 'status' && m.power));
  const order = [];
  let si = 0;
  atk.forEach((m, i) => {
    order.push(m);
    if (st[si] && i % 2 === 1) order.push(st[si++]);
  });
  while (si < st.length) order.push(st[si++]);
  return order;
}
export function learnset(pool = []) {
  const E = pool.advKey && EARLY[pool.advKey];
  if (!E) {
    const order = baseLearnset(pool),
      n = order.length;
    return order.map((m, i) => [i < 2 ? 1 : Math.round(4 + (i - 2) * (48 / Math.max(1, n - 2))), m.id]);
  }
  // (a move the adventure fixed for this species, web/adventure/legalfix.js: its replacement in the table, or left out; once per name)
  const F = pool.fix,
    nm = (id) => id.slice(id.indexOf(':') + 1),
    seen = new Set();
  const table = !F
    ? E.table
    : E.table.map(([l, id]) => [l, nm(id) in F ? F[nm(id)] : id]).filter(([, id]) => id && !seen.has(nm(id)) && seen.add(nm(id)));
  const own = new Set(table.map(([, id]) => id)),
    names = new Set(table.map(([, id]) => nm(id))),
    cap = CAP[E.stage] ?? Infinity;
  const rest = baseLearnset(pool.filter((m) => !own.has(m.id) && !names.has(m.name))),
    last = Math.max(...table.map(([l]) => l)),
    n = rest.length; // (its own version replaces the pool's of the same name)
  const spread = rest.map((m, i) => {
    const l = Math.round(last + 2 + i * ((52 - last - 2) / Math.max(1, n - 1)));
    return [m.power > cap ? Math.max(l, E.evolve) : l, m.id];
  });
  return [...table, ...spread].sort((a, b) => a[0] - b[0]);
}
export const movesAt = (pool, level) =>
  learnset(pool)
    .filter(([l]) => l <= level)
    .map(([, id]) => id)
    .slice(-4);
export const newMovesAt = (pool, from, to) =>
  learnset(pool)
    .filter(([l]) => l > from && l <= to)
    .map(([, id]) => id);

// ---------------------------------------------------------------- catching (the games' formula, Gen III/IV)
// a = (3 x maxHP - 2 x HP) x rate x ball / (3 x maxHP) x status; caught at once if a >= 255; else four shake checks, each
// passing with b / 65536 where b = 1048560 / sqrt(sqrt(16711680 / a)).
export const STATUS_CATCH = { slp: 2.5, frz: 2.5, par: 1.5, psn: 1.5, tox: 1.5, brn: 1.5 };
export function catchRoll({ rate, hp, ball = 1, status = null }, rnd) {
  if (ball >= 255) return { shakes: 3, caught: true };
  const a = Math.floor((((3 - 2 * Math.max(0, Math.min(1, hp))) * rate * ball) / 3) * (STATUS_CATCH[status] || 1));
  if (a >= 255) return { shakes: 3, caught: true };
  const b = Math.floor(1048560 / Math.sqrt(Math.sqrt(16711680 / Math.max(1, a))));
  let shakes = 0;
  for (let i = 0; i < 4; i++) {
    if (rnd() * 65536 >= b) return { shakes: Math.min(3, shakes), caught: false };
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
  void map;
  return item.ball || 1;
}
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
export const STARTER_ELEMENT = (i) => ['grass', 'fire', 'water'][i % 3];
export const starterLine = (key) => STARTER_LINES.findIndex((L) => L.includes(key));
// the rival's line: the one in the same generation whose element beats the player's (another generation's if that one is missing)
export function rivalLine(playerKey, have = () => true) {
  const i = starterLine(playerKey);
  if (i < 0) return STARTER_LINES[1];
  const beats = { grass: 'fire', fire: 'water', water: 'grass' }[STARTER_ELEMENT(i)],
    g = Math.floor(i / 3) * 3;
  const same = STARTER_LINES[g + ['grass', 'fire', 'water'].indexOf(beats)];
  if (same?.[0] && same.some(have)) return same;
  return STARTER_LINES.find((L, j) => L[0] && STARTER_ELEMENT(j) === beats && L.some(have)) || STARTER_LINES[1];
}

// ---------------------------------------------------------------- a new save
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
