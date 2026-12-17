// The members playtest stops after Gym 3 (Sondre 2026-11-30: "a version of the current game ... where they can play up until
// gym 3"). ADVENTURE_CAP=gym3 on the server: the maps open are those reached from home without crossing the shut exits; past
// them the road is closed (the page says so), the server refuses battles, wild Pokémon, items and saves there, and beating the
// leader plays "to be continued". Read by web/adventure/ow.js and server/adventure.mjs.
// each cap: leader (beating them plays "to be continued", ow.js), badges, shut (the exits closed both ways, as [map, map]) and
// closed (the lines said at a shut road)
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
  // (null for an unknown cap name; a breadth-first walk from home)
  const cap = CAPS[name];
  if (!cap) return null;
  const shut = new Set(cap.shut.flatMap(([mapA, mapB]) => [`${mapA}>${mapB}`, `${mapB}>${mapA}`])),
    seen = new Set(['home']),
    queue = ['home'];
  while (queue.length) {
    const id = queue.shift(),
      map = MAPS[id];
    if (!map) continue;
    const next = [
      ...['north', 'south', 'east', 'west'].map((side) => map[side]?.to).filter(Boolean),
      ...(map.warps || []).map((warp) => warp.to),
    ];
    for (const to of next)
      if (MAPS[to] && !seen.has(to) && !shut.has(`${id}>${to}`)) {
        seen.add(to);
        queue.push(to);
      }
  }
  return seen;
}
