// The way round a foe under the water: where one that dives comes up beside or behind it, and how it swims there, round islands and
// platforms. Pure search (field.js asks it, pbWayRound); who does so, and when: engine patch 77-ways-of-fighting, ambush.js.

/** The water is looked over in steps this wide, px. */
const STEP = 16;
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
/** What a place is worth: the further round from where the foe looks (radians, times this), the better; the way there (part of the longest)
 *  and how far it is from the best distance (part of the farthest) take from it. */
const WORTH = { behind: 0.7, way: 1, distance: 0.5 };
/** The best distance from the foe: this part of the way from the least to the farthest. */
const BEST_DISTANCE = 0.4;

const turnBetween = (one, other) => Math.abs(Math.atan2(Math.sin(one - other), Math.cos(one - other)));

/** Whether the water is deep all along a straight line. */
function isOpen(isDeep, from, to) {
  const far = Math.hypot(to.x - from.x, to.y - from.y), steps = Math.ceil(far / (STEP / 2));
  for (let i = 1; i <= steps; i++) if (!isDeep(from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps)) return false;
  return true;
}

/**
 * @param {object} water
 * @param {(x: number, y: number) => boolean} water.isDeep deep enough to dive there
 * @param {number} water.width
 * @param {number} water.height
 * @param {{ x: number, y: number }} from the diver
 * @param {{ x: number, y: number, ang: number }} foe ang: where it looks
 * @param {object} wants
 * @param {[number, number]} wants.range how far from the foe, at least and at most, px
 * @param {number} wants.round how far round from where the foe looks, at least, radians
 * @param {number} wants.longest the longest way, px
 * @returns {?{ spots: { x: number, y: number }[], far: number }} the corners of the way, the last one where it comes up, and its length
 */
export function wayRound({ isDeep, width, height }, from, foe, { range: [least, most], round, longest }) {
  const best = least + (most - least) * BEST_DISTANCE, seen = new Map(), start = { ...from, far: 0, before: null }, queue = [start];
  let found = null, foundWorth = -Infinity;
  seen.set('0,0', start);
  start.cell = [0, 0];
  for (let i = 0; i < queue.length; i++) {   // (from the diver outward: the first way to a place is close to the shortest)
    const at = queue[i], gap = Math.hypot(at.x - foe.x, at.y - foe.y), turned = turnBetween(Math.atan2(at.y - foe.y, at.x - foe.x), foe.ang);
    if (gap >= least && gap <= most && turned >= round && (i || isDeep(at.x, at.y))) {
      const worth = turned * WORTH.behind - (at.far / longest) * WORTH.way - (Math.abs(gap - best) / most) * WORTH.distance;
      if (worth > foundWorth) { foundWorth = worth; found = at; }
    }
    for (const [dx, dy] of AROUND) {
      const cell = [at.cell[0] + dx, at.cell[1] + dy], key = cell.join(), x = from.x + cell[0] * STEP, y = from.y + cell[1] * STEP, far = at.far + STEP * Math.hypot(dx, dy);
      if (seen.has(key) || far > longest || x < 0 || y < 0 || x >= width || y >= height || !isDeep(x, y)) continue;
      const next = { x, y, cell, far, before: at };
      seen.set(key, next);
      queue.push(next);
    }
  }
  if (!found) return null;
  // straight from corner to corner
  const way = [];
  for (let at = found; at; at = at.before) way.unshift({ x: at.x, y: at.y });
  const spots = [];
  let far = 0;
  for (let at = 0; at < way.length - 1;) {
    let to = way.length - 1;
    while (to > at + 1 && !isOpen(isDeep, way[at], way[to])) to--;
    far += Math.hypot(way[to].x - way[at].x, way[to].y - way[at].y);
    spots.push(way[to]);
    at = to;
  }
  return { spots: spots.length ? spots : [{ x: from.x, y: from.y }], far };
}
