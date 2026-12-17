// Strength (POST_GYM3.md step 8): where a pushed boulder ends up. Shared by the overworld (ow.js) and the tests / solver (node).
// A boulder moves one tile the way it is pushed; on ice ('i') it keeps sliding until the next tile is not free. Free: inside
// the map, not solid, not water or open sky, not a door, not another boulder, and not taken (people, items: the caller's test).
// the water tiles (w, q, h: crossed only by surfing); below, 'V' is open sky and 'D' a door
const WATER = new Set(['w', 'q', 'h']);
/** Can a boulder be at (x, y) on this map? boulders: a Set of 'x,y' keys; taken(x, y): true where a person or an item stands. */
export function freeForBoulder(map, x, y, boulders, taken = () => false) {
  if (x < 0 || y < 0 || x >= map.w || y >= map.h) return false;
  const tile = map.at(x, y);
  if (map.solid(x, y) || WATER.has(tile) || tile === 'V' || tile === 'D') return false;
  if ((map.warps || []).some((warp) => warp.x === x && warp.y === y)) return false;
  if (boulders.has(`${x},${y}`)) return false;
  return !taken(x, y);
}
// the tile a boulder at (bx, by) ends on when pushed by (dx, dy), or null when it can't move
export function pushTarget(map, boulders, bx, by, dx, dy, taken) {
  let x = bx + dx,
    y = by + dy;
  if (!freeForBoulder(map, x, y, boulders, taken)) return null;
  while (map.at(x, y) === 'i' && freeForBoulder(map, x + dx, y + dy, boulders, taken)) {
    x += dx;
    y += dy;
  } // (on ice it slides on)
  return [x, y];
}
