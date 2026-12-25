// Engine patch 51-arena-sizes: every arena looks right in each of its three sizes (PB_ARENA_SIZES, patch 02). Most of the engine's
// arenas are painted from the floor's size; the ones here set their things (desks, lamps, fossils, cracks, a stadium) at fixed places
// for the size they were drawn at, so on a bigger floor all of it stayed in the top left corner. Their things keep their own size,
// as big beside a trainer as ever, and are spread over the bigger floor. And Rapid Spin, which bounces off the walls back to its target
// half of the time, no longer needs them close by.

/** Things this near the floor's edge keep their distance to it: what stands along a wall stays along it, px. */
var PB_SPREAD_MARGIN = 50;
/** A thing this near one of a plan's anchors keeps its place beside it (the chair of a desk), px. */
var PB_ANCHOR_REACH = 50;
/** A thing up to this long keeps its length (a panel, a carpet, a doorway); a longer one is part of the floor (a court) and grows with it, px. */
var PB_THING_LENGTH = 80;
/**
 * How much harder Rapid Spin's bouncing kind turns to its target each tick, radians a tick. The engine's own turn (0.035) is so wide that
 * without a wall on its way it was over before it came round: Squirtle never hit with it on a medium or large floor.
 */
var PB_BOUNCE_TURN = 0.001;

/**
 * The Silver Conference's boulders, as the engine has its own five (KXa): how far along the floor (0-1), how far off its middle line (-1 to
 * 1), radius px. A floor longer than `from` px gets `more` as well: five alone leave a rock field that long with hardly any cover.
 */
var PB_BOULDERS = {
  from: 1000,
  more: [
    [0.12, 0.5, 21],
    [0.4, -0.2, 23],
    [0.5, 0.8, 20],
    [0.62, -0.16, 22],
    [0.9, 0.34, 21],
  ],
};
/** The boulders of a floor of W x H px. own: the engine's. */
var pbBoulders = (own, W, H) => (Math.max(W, H) > PB_BOULDERS.from ? [...own, ...PB_BOULDERS.more] : own);

/**
 * Where a coordinate of a floor drawn at one size is on a floor of another.
 * @param {number} at    the coordinate, px; outside the floor it keeps its distance to the edge
 * @param {number} drawn  the length of the floor it was drawn for
 * @param {number} now    the length of the floor as it is
 * @returns {number}
 */
function pbSpread(at, drawn, now) {
  if (drawn === now || at <= PB_SPREAD_MARGIN) return at;
  if (at >= drawn - PB_SPREAD_MARGIN) return at - drawn + now;
  return Math.round(PB_SPREAD_MARGIN + ((at - PB_SPREAD_MARGIN) * (now - 2 * PB_SPREAD_MARGIN)) / (drawn - 2 * PB_SPREAD_MARGIN));
}

/**
 * Spreads places over a battle's floor, for an arena whose code mixes fixed places with ones measured from the floor as it is.
 * @param {string} arena  the arena's key
 * @param {number} W      the floor's size, px
 * @param {number} H
 * @returns {(x: number, y: number) => [number, number]} where a place is on it; one past its far edge was measured from there already
 */
function pbSpreadOver(arena, W, H) {
  let { worldW, worldH } = (F0.landscape ? XP : pbUprightLayouts)[arena];
  return (x, y) => [x >= W ? x : pbSpread(x, worldW, W), y >= H ? y : pbSpread(y, worldH, H)];
}

/** The lists of a plan whose numbers all are places from left to right. */
var PB_PLAN_ACROSS = new Set(['windows', 'floorPipes']);

/**
 * The plan of an arena (the places of its things) for the floor as it is: the plan it has at its own size, spread.
 * @param {string} arena    the arena's key
 * @param {{ W: number, H: number, plan: () => object }} floor  the engine's object of the arena
 * @param {string[]} [anchors]  the plan's things that others stand beside: those keep their places by them
 * @returns {object}
 */
function pbSpreadPlan(arena, floor, anchors = []) {
  let { W, H } = floor,
    { worldW, worldH } = (F0.landscape ? XP : pbUprightLayouts)[arena];
  Object.assign(floor, { W: worldW, H: worldH });
  let plan = floor.plan();
  Object.assign(floor, { W, H });
  let acrossTo = (x) => pbSpread(x, worldW, W),
    downTo = (y) => pbSpread(y, worldH, H),
    posts = anchors.flatMap((name) => plan[name]).map(({ x, y, w = 0 }) => ({ x, y, half: w / 2 }));
  let place = (x, y) => {
    let distance = (post) => Math.hypot(Math.max(0, Math.abs(x - post.x) - post.half), y - post.y);
    let near = posts.filter((post) => distance(post) <= PB_ANCHOR_REACH).sort((a, b) => distance(a) - distance(b))[0];
    return near ? [x + acrossTo(near.x) - near.x, y + downTo(near.y) - near.y] : [acrossTo(x), downTo(y)];
  };
  let across = (value) => (Array.isArray(value) ? value.map(across) : acrossTo(value));
  let moved = (value, name) => {
    if (PB_PLAN_ACROSS.has(name)) return across(value);
    if (Array.isArray(value))
      return typeof value[0] === 'number' && value.length > 1
        ? [...place(value[0], value[1]), ...value.slice(2)]
        : value.map((item) => moved(item));
    if (!value || typeof value !== 'object') return value;
    let copy = {};
    for (let [key, item] of Object.entries(value)) {
      let isAcross = /^(c?x|east)/.test(key) || (key === 'at' && value.axis === 'x'),
        isDown = /^(c?y|south)|Y$/.test(key) || (key === 'at' && value.axis === 'y');
      copy[key] = typeof item !== 'number' ? moved(item, key) : isAcross ? acrossTo(item) : isDown ? downTo(item) : item;
    }
    for (let [from, to, move] of [
      ['x0', 'x1', acrossTo],
      ['y0', 'y1', downTo],
    ]) {
      let length = value[to] - value[from],
        middle = (value[to] + value[from]) / 2;
      if (length <= PB_THING_LENGTH)
        [copy[from], copy[to]] = [value[from], value[to]].map((end) => Math.round(end + move(middle) - middle));
    }
    if (Number.isFinite(value.x) && Number.isFinite(value.y)) [copy.x, copy.y] = place(value.x, value.y);
    return copy;
  };
  return moved(plan);
}
