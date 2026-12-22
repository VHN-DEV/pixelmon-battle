// The plan of the arena with two fields (pool-change.js): a stadium's pool with a stone deck round it, closed at first by a grass pitch
// (pool-pitch.js), and under that shallows along its sides, deep water in the middle, and platforms floating on it: a Poké Ball for each
// trainer's Pokémon to come out on, wooden rafts and a barrel. The idea is the arena of the Pokémon Arena 2D trailer (Big Kid Nation),
// planned for our arena's sizes and for a phone held upright. Pure: no DOM, no engine, so it is testable. pool-grid.js makes the
// battle's floor of the water, pool-paint.js paints it all, pool.js runs the water.

// Places are fractions of the arena along it (0: the first trainer's end, 1: the other's) and across it; sizes are parts of its long
// side. The floor is seen at a slant: what lies flat on it is this much shorter up and down.
const SLANT = 0.62;
/** The stone between the arena's ends (or its long sides) and the pool, the pool's round corners, the wall that shows below its far edge. */
const RIM = { ends: 0.055, sides: 0.016, corner: 0.08, wall: 0.0085 };
/** The shallows along the sides, and the corners of the deep water inside them. */
const SHALLOWS = { width: 0.055, corner: 0.055 };
/** The trainers' stands, built out into the pool but not to the deep water: how far along the arena (the shallows are narrower at the ends of
 *  an upright one), and how wide to each side of its middle (across). */
const STANDS = { reach: { wide: 0.099, upright: 0.08 }, half: 0.134 };
/** How far along the arena a side's balls float, in their order across it, for one, two or three Pokémon out at once. */
const BALLS_ALONG = [[0.27], [0.235, 0.235], [0.2, 0.28, 0.2]];
/** The platforms' half widths, and how high they stand out of the water. The rafts are stepping stones between the balls and the barrel. */
const BALL = { radius: 0.0555, wall: 0.0065 };
const BARREL = { along: 0.5, across: 0.5, radius: 0.052, wall: 0.0195 };
const RAFTS = [
  { along: 0.385, across: 0.29, radius: 0.045 },
  { along: 0.615, across: 0.71, radius: 0.045 },
  { along: 0.395, across: 0.745, radius: 0.037 },
  { along: 0.605, across: 0.255, radius: 0.037 },
  { along: 0.505, across: 0.2, radius: 0.035 },
  { along: 0.495, across: 0.8, radius: 0.035 },
];
const RAFT_WALL = 0.0055;
/** Every platform floats at least this far inside the deep water. */
const CLEAR_OF_SHALLOWS = 0.006;
/** The pipes in the far wall that filled the pool, across the picture (clear of the far trainer's stand on an upright arena). */
const PIPES = { wide: [0.2, 0.4, 0.6, 0.8], upright: [0.17, 0.31, 0.69, 0.83] };
/** The farthest leap from platform to platform: the balls and the barrel are in reach of each other. */
const HOP_RANGE = 0.2;

/**
 * @typedef {object} Platform  floats on the water; its top is an ellipse
 * @property {'ball'|'barrel'|'raft'} kind
 * @property {number} x, y     the middle of its top, px
 * @property {number} rx, ry   the top's half width and height, px
 * @property {number} wall     how high it stands out of the water, px: its side shows below its top
 */
/**
 * @typedef {object} PoolPlan  all in floor px
 * @property {number} width, height, long  the floor; long: its longer side
 * @property {{ x0: number, y0: number, x1: number, y1: number }} pool   the hole in the deck; corner: how round
 * @property {{ x0: number, y0: number, x1: number, y1: number }} deep   the deep water; deepCorner: how round
 * @property {{ x0: number, y0: number, x1: number, y1: number }[]} stands  the two trainers' stands
 * @property {number} wall     how much of the pool's wall shows below its far edge
 * @property {Platform[]} platforms  a ball for each seat, in the seats' order, then the barrel and the rafts
 * @property {{ x: number, y: number }[]} pipes  their mouths
 * @property {number} hopRange
 */

/**
 * The plan for an arena of a size.
 * @param {number} width the floor's width, px
 * @param {number} height px; more than the width: the arena held upright, the first trainer at the bottom
 * @param {{ side: number, across: number }[]} [seats] a ball for each: the trainer's side (0, 1) and place across the arena (0 to 1)
 * @returns {PoolPlan}
 */
export function planPool(width, height, seats = [{ side: 0, across: 0.5 }, { side: 1, across: 0.5 }]) {
  const upright = height > width, long = Math.max(width, height);
  const place = (along, across) => (upright ? { x: across * width, y: (1 - along) * height } : { x: along * width, y: across * height });
  const boxBetween = (a, b) => ({ x0: Math.min(a.x, b.x), y0: Math.min(a.y, b.y), x1: Math.max(a.x, b.x), y1: Math.max(a.y, b.y) });
  const [rimX, rimY] = upright ? [RIM.sides * long, RIM.ends * long] : [RIM.ends * long, RIM.sides * long];
  const pool = { x0: rimX, y0: rimY, x1: width - rimX, y1: height - rimY }, wall = RIM.wall * long;
  const reach = STANDS.reach[upright ? 'upright' : 'wide'], shallowX = SHALLOWS.width * long, shallowY = shallowX * SLANT;
  const deep = { x0: pool.x0 + shallowX, y0: pool.y0 + wall + shallowY, x1: pool.x1 - shallowX, y1: pool.y1 - shallowY };
  const platform = (kind, along, across, radius, high) => {
    const { x, y } = place(along, across), rx = radius * long, ry = rx * SLANT, clear = CLEAR_OF_SHALLOWS * long;
    // (three side by side on an upright arena: the outer two a little further in)
    return { kind, x: Math.min(Math.max(x, deep.x0 + rx + clear), deep.x1 - rx - clear), y, rx, ry, wall: high * long };
  };
  const balls = seats.map(({ side, across }) => {
    const beside = seats.filter(seat => seat.side === side), along = BALLS_ALONG[beside.length - 1][beside.filter(seat => seat.across < across).length];
    return platform('ball', side ? 1 - along : along, across, BALL.radius, BALL.wall);
  });
  return {
    width, height, long, pool, wall,
    corner: RIM.corner * long,
    deep, deepCorner: SHALLOWS.corner * long,
    stands: [0, 1].map(side => boxBetween(place(side ? 1.02 : -0.02, 0.5 - STANDS.half), place(side ? 1 - reach : reach, 0.5 + STANDS.half))),
    platforms: [...balls, platform('barrel', BARREL.along, BARREL.across, BARREL.radius, BARREL.wall),
      ...RAFTS.map(({ along, across, radius }) => platform('raft', along, across, radius, RAFT_WALL))],
    pipes: PIPES[upright ? 'upright' : 'wide'].map(across => ({ x: across * width, y: pool.y0 })),
    hopRange: HOP_RANGE * long,
  };
}

/** How far a point is from the edge of a box with round corners, px: below 0 inside it. */
function outsideBox(x, y, { x0, y0, x1, y1 }, corner = 0) {
  const dx = Math.abs(x - (x0 + x1) / 2) - (x1 - x0) / 2 + corner, dy = Math.abs(y - (y0 + y1) / 2) - (y1 - y0) / 2 + corner;
  return (dx > 0 && dy > 0 ? Math.sqrt(dx * dx + dy * dy) : Math.max(dx, dy)) - corner;
}

/** How far a point is from the hole in the deck, the trainers' stands over it left out, px: below 0 in the hole. */
export const holeAt = (plan, x, y) => outsideBox(x, y, plan.pool, plan.corner);
/** How far a point is inside the edge of a trainer's stand, px: below 0 off them. */
export function standAt({ stands }, x, y) {
  let outside = Infinity;
  for (const stand of stands) outside = Math.min(outside, outsideBox(x, y, stand));
  return -outside;
}
/** How far a point is up on the deck from the pool's edge, px: below 0 out over the pool. */
export const deckAt = (plan, x, y) => Math.max(holeAt(plan, x, y), standAt(plan, x, y));
/** The same from the water's edge, which is lower than the deck's where the pool's wall shows: below 0 in the water. */
export const shoreAt = (plan, x, y) => Math.max(deckAt(plan, x, y), deckAt(plan, x, y - plan.wall));
/** How far a point is from the edge of the deep water, px: below 0 in it. */
export const deepAt = (plan, x, y) => outsideBox(x, y, plan.deep, plan.deepCorner);

/** How much room there is between a point and a platform's outline, px: below 0 on it (its top or its side). */
export function roomBeside({ x: middleX, y: middleY, rx, ry, wall }, x, y) {
  const dx = x - middleX, dy = y - middleY - wall / 2, away = Math.hypot(dx, dy), part = Math.hypot(dx / rx, dy / (ry + wall / 2));
  return part ? away * (1 - 1 / part) : -ry;
}

/** Where one that lives in the water comes out beside a ball (COME_OUT): how far from it at least and at most, px over its own radius, how
 *  much room it wants beside that radius (its body is drawn wider), and the ways looked, from the one to the pool's middle outward, radians. */
const COME_OUT = { near: 10, far: 90, step: 10, room: 1.6, turns: [0, 1, -1, 2, -2, 3, -3, 4, -4].map(n => (n * Math.PI) / 8) };

/**
 * A place in the deep water beside a ball with the most room for a body, near the ball and towards the middle of the pool rather than not.
 * @param {PoolPlan} plan
 * @param {Platform} ball
 * @param {number} radius the body's, px
 * @returns {{ x: number, y: number }}
 */
export function waterBeside(plan, ball, radius) {
  const inward = Math.atan2(plan.height / 2 - ball.y, plan.width / 2 - ball.x);
  let best = null, most = -Infinity;
  COME_OUT.turns.forEach((turn, i) => {
    const dx = Math.cos(inward + turn), dy = Math.sin(inward + turn), edge = 1 / Math.hypot(dx / ball.rx, dy / ball.ry);
    for (let more = COME_OUT.near; more <= COME_OUT.far; more += COME_OUT.step) {
      const x = ball.x + dx * (edge + radius * 0.6 + more), y = ball.y + dy * (edge + radius * 0.6 + more);
      const room = Math.min(-deepAt(plan, x, y), ...plan.platforms.map(platform => roomBeside(platform, x, y)));
      const worth = Math.min(room, radius * COME_OUT.room + 4) - more * 0.1 - i * 2;
      if (worth > most) { most = worth; best = { x, y }; }
    }
  });
  return best;
}

/** Where a point is on a platform: 'top', 'wall' (its side, above the water), or null off it. */
export function partOfPlatform({ x: middleX, y: middleY, rx, ry, wall }, x, y) {
  const across = (x - middleX) / rx;
  if (Math.abs(across) >= 1) return null;
  const half = ry * Math.sqrt(1 - across * across), down = y - middleY;
  return down <= -half ? null : down < half ? 'top' : down < half + wall ? 'wall' : null;
}
