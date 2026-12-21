// The DexNav and the Pokédex's area map (Sondre 2026-12-19: "a dexnav device where people can search the area and see how many
// pokemon they have caught there and the ones they haven't caught yet will have a black silhouette. Look at what the dex nav was
// in ORAS. It should also add the chain mechanic that increased shiny odds. Player should also be able to look in the pokedex at
// pokemon they have encountered ... and be able to see on a map where that pokemon can be found. Similar to how it is done in Gen 3.")
// His answers (through the overview): the Professor gives it once 10 Pokémon are caught (he says so the first time you talk to him
// after the starter); a search is ORAS's: pick a species you have met in this area, it hides in the grass (a ripple on water, dust
// in a cave), sneak up, running scares it off; the chain as ORAS's: the same species found in a row, broken when it flees, when you
// leave the area, or when you run from or lose the battle; the chain raises the shiny odds and gives ORAS's other bonuses, mapped
// onto what Asterra has. The map shows only places the player has been.
//
// Shared by the server (server/adventure.mjs: the gift, the search, the encounter's bonuses, the chain) and the page (ow.js: the
// hidden Pokémon and the sneaking; dexnavui.js: the screen; menu.js: the Pokédex's map). Plain data and arithmetic only.
//
// ORAS's bonuses, and what they are in Asterra:
//   shiny odds      yes: extra shiny rolls with the chain, ORAS's shape (more each step, a burst at every 50th and 100th) scaled to
//                   Asterra's base rate (1 in 512, web/adventure/data.js SHINY_ODDS)
//   held items      yes: a chance it holds an item, kept when caught (berries and herbs first, battle items deeper in a chain)
//   egg moves       as "a move from later": one move it would only learn at a higher level (Asterra has no eggs)
//   higher level    yes (ORAS's search level): a few levels over the area's usual, more with the chain
//   hidden ability  no: every Asterra species has its one ability
//   better stats    no: Asterra has no IVs or potential (the level bonus stands in for it)

export const DEXNAV = {
  gift: 10, // species caught (the Pokédex's caught count) before the Professor hands it over
  kinds: ['grass', 'cave', 'surf', 'sky', 'dive'], // the tables it searches (not fishing: a rod's bite is its own thing)
  near: [4, 9], // the hidden Pokémon appears this many tiles away (a range, as the games')
  scare: 6, // running or riding within this many tiles of it scares it off
  sneak: 4, // within this many tiles, walking slows to a creep (the games' sneaking)
  lastMs: 45e3, // it stays hidden this long, then it moves away (the chain breaks)
  searchMs: 120e3, // the server keeps a search open this long for the encounter
  chainMax: 999, // as ORAS
};

/** The species of an area the DexNav lists: every kind it searches, after the League its post-game ones too, in table order. */
export function areaSpecies(A, { champion = false, have = () => true } = {}) {
  const out = new Map();
  for (const kind of DEXNAV.kinds)
    for (const e of [...(A?.[kind] || []), ...(champion ? A?.post?.[kind] || [] : [])]) {
      const key = have(e.key) ? e.key : have(e.alt) ? e.alt : null;
      if (!key) continue;
      const o = out.get(key) || { key, kinds: [], min: e.min, max: e.max ?? e.min, w: 0 };
      if (!o.kinds.includes(kind)) o.kinds.push(kind);
      o.min = Math.min(o.min, e.min);
      o.max = Math.max(o.max, e.max ?? e.min);
      o.w += e.w || 1;
      out.set(key, o);
    }
  return [...out.values()];
}

/** The areas a species lives in (the wild tables, after the League the post-game ones too): [{ area, kinds }] */
export function areasOf(key, AREAS, { champion = false } = {}) {
  const out = [];
  for (const [id, A] of Object.entries(AREAS || {})) {
    const kinds = [];
    for (const kind of [...DEXNAV.kinds, 'mons'])
      if ([...(A[kind] || []), ...(champion ? A.post?.[kind] || [] : [])].some((e) => e.key === key || e.alt === key)) kinds.push(kind);
    if (kinds.length) out.push({ area: id, kinds });
  }
  return out;
}

/** How many shiny rolls a DexNav encounter gets with `chain` found before it (ORAS's shape: one more for every 10 in the chain
 *  up to 100, and a burst on every 50th and 100th find). With Asterra's 1 in 512: the first find 1 in 512, at chain 10 1 in 256,
 *  at chain 98 1 in 52; the 50th find 1 in 57, the 100th 1 in 27; past 100, 1 in 47 (the 150th 1 in 35, the 200th 1 in 26). */
export function shinyRolls(chain) {
  const c = Math.max(0, chain | 0),
    n = c + 1; // (n: the encounter's place in the chain, this one counted)
  return 1 + Math.floor(Math.min(c, 100) / 10) + (n % 100 === 0 ? 9 : n % 50 === 0 ? 4 : 0);
}
export const shinyChance = (chain, base) => 1 - Math.pow(1 - base, shinyRolls(chain));

// held items: by how deep the chain is (only items Asterra already has; the species must be able to hold it: the server checks)
export const DEXNAV_ITEMS = [
  { from: 0, items: ['sitrusberry', 'lumberry', 'whiteherb'] },
  { from: 10, items: ['expertbelt', 'shedshell', 'eviolite', 'flameorb', 'toxicorb'] },
  { from: 30, items: ['lifeorb', 'assaultvest', 'choiceband', 'choicespecs', 'choicescarf'] },
];
/** The bonuses of a DexNav encounter, from `r` (a roller: () => [0, 1)) and the chain before it.
 *  -> { item: id | null, later: true when it should know a move from later, plus: levels over the area's } */
export function bonuses(r, chain, { canHold = () => true } = {}) {
  const c = Math.max(0, chain | 0);
  const itemP = Math.min(0.4, 0.08 + c * 0.01),
    laterP = Math.min(0.5, 0.15 + c * 0.01),
    plusMax = Math.min(5, 1 + Math.floor(c / 10));
  let item = null;
  if (r() < itemP) {
    const tiers = DEXNAV_ITEMS.filter((t) => c >= t.from),
      deep = r(); // (the deepest tier reached is the rarest: 1 in 4 of the items)
    const tier = tiers.length > 1 && deep < 0.25 ? tiers[tiers.length - 1] : tiers.length > 2 && deep < 0.55 ? tiers[1] : tiers[0];
    const ok = tier.items.filter(canHold);
    if (ok.length) item = ok[Math.min(ok.length - 1, Math.floor(r() * ok.length))];
  }
  const later = r() < laterP,
    plus = Math.floor(r() * (plusMax + 1));
  return { item, later, plus };
}

/** A move from later: the first move of its level-up list (data.js learnset: [[level, id]]) it learns above `level`, or null */
export function laterMove(list, level, has = []) {
  const nm = (id) => String(id).slice(String(id).indexOf(':') + 1),
    had = new Set(has.map(nm));
  const up = (list || []).filter(([l, id]) => l > level && !had.has(nm(id))).sort((a, b) => a[0] - b[0]);
  return up[0]?.[1] || null;
}

/** The DexNav's data per area in a save: s.dexAt[area][key] = how many caught there (0: met there, not caught). A save from
 *  before it gets one from what it holds: the Pokédex's seen species in each area they live in, the catches by where they were caught. */
export function backfill(s, AREAS, { champion = false, have = () => true } = {}) {
  if (s.dexAt) return false;
  const at = {},
    seen = s.dex?.seen || {},
    caught = s.dex?.caught || {};
  for (const [id, A] of Object.entries(AREAS || {}))
    for (const sp of areaSpecies(A, { champion, have })) if (seen[sp.key] || caught[sp.key]) (at[id] ||= {})[sp.key] = 0;
  for (const m of [...(s.party || []), ...(s.box || [])])
    if (m?.caughtAt && AREAS?.[m.caughtAt]) {
      const a = (at[m.caughtAt] ||= {});
      a[m.key] = (a[m.key] || 0) + 1;
    }
  s.dexAt = at;
  return true;
}
