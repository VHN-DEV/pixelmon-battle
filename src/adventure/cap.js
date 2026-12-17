// The members playtest stops after Gym 3 (Sondre 2026-11-30: "a version of the current game ... where they can play up until
// gym 3"). ADVENTURE_CAP=gym3 on the server: the maps open are those reached from home without crossing the shut exits; past
// them the road is closed (the page says so), the server refuses battles, wild Pokémon, items and saves there, and beating the
// leader plays "to be continued". Read by web/adventure/ow.js and server/adventure.mjs.
export const CAPS = {
  gym3: {
    leader: 'leader_maris',
    badges: 3,
    shut: [
      ['saltreach', 'route6'],
      ['saltreach', 'route7'],
    ],
    closed: ['The road beyond Saltreach is closed for the playtest.', 'More of Asterra is coming soon!'],
  },
};
// the open maps: everything reached from home by edges and warps, never through a shut exit (a map's own rooms come with it)
export function capMaps(MAPS, name) {
  const C = CAPS[name];
  if (!C) return null;
  const shut = new Set(C.shut.flatMap(([a, b]) => [`${a}>${b}`, `${b}>${a}`])),
    seen = new Set(['home']),
    q = ['home'];
  while (q.length) {
    const id = q.shift(),
      m = MAPS[id];
    if (!m) continue;
    const next = [...['north', 'south', 'east', 'west'].map((e) => m[e]?.to).filter(Boolean), ...(m.warps || []).map((w) => w.to)];
    for (const to of next)
      if (MAPS[to] && !seen.has(to) && !shut.has(`${id}>${to}`)) {
        seen.add(to);
        q.push(to);
      }
  }
  return seen;
}
