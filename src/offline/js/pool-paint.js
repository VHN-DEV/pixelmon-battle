// Paints what stands still in the water arena (pool-plan.js): the stone deck with the pool's striped rim, the tiled shallows and the
// deep water, once into the arena's ground canvas; and the floating platforms, each on a canvas of its own, for pool-water.js to set
// on the water every frame. All drawn here, pixel by pixel, in the arena's pixel-art style.
import { hash, isCrack, mix, noise, smoothstep } from '/offline/js/field-paint.js';
import { deckAt, deepAt, shoreAt } from '/offline/js/pool-plan.js';

const PALETTE = {
  lip: [214, 222, 226], outline: [34, 30, 34], stripe: [232, 180, 54], stripeLit: [250, 208, 92], stripeDark: [44, 34, 32],
  kerb: [98, 98, 106], kerbLit: [124, 124, 132], joint: [54, 48, 48],
  stones: [[158, 148, 130], [168, 154, 130], [146, 143, 140], [138, 132, 126], [162, 150, 136]],
  line: [240, 238, 230], frame: [222, 216, 200], frameShade: [176, 168, 152],
  wall: [134, 142, 154], wallDark: [72, 82, 102], pipe: [186, 192, 202], pipeDark: [26, 28, 38],
  shallow: [62, 156, 206], shallowLit: [86, 176, 220], shallowTile: [48, 138, 190], shallowEdge: [38, 118, 176],
  deepEdge: [30, 98, 176], deep: [16, 62, 136], deepest: [11, 47, 114],
  red: [230, 80, 54], redLit: [244, 110, 78], redDark: [198, 58, 42], cream: [244, 239, 230], creamDark: [218, 211, 200], ink: [32, 28, 34],
  side: [222, 218, 212], sideDark: [160, 156, 158],
  plank: [204, 144, 78], plankLit: [220, 164, 98], plankDark: [186, 126, 66], groove: [148, 96, 48], bark: [100, 58, 30],
  raftSide: [122, 74, 36], raftSideDark: [86, 50, 26], stave: [130, 78, 40], staveDark: [104, 60, 32], wetWood: [62, 48, 36],
  hoop: [84, 74, 78], hoopLit: [138, 128, 132],
};

/** Outward from the pool's edge, px on a floor FINE_LONG long: where the lip, the stripes, the kerb and the deck's stones begin. */
const FINE_LONG = 720;
const EDGE = { lip: 1.3, stripes: 2.4, outline: 8.6, kerb: 9.6, stones: 15 };
const STRIPE_PX = 6;
/** The deck's stones: how high a course is, and how long a stone is on average, px. */
const COURSE_PX = 14;
const STONE_PX = 36;
/** The start line on each stand: how far inside the stand's edges, and from the arena's end, px. */
const START_LINE = { fromPool: 19, fromEnd: 5, width: 1.6 };
/** The deck goes on past the floor to the stadium's wall: this much of it, px, and the light frame along its edge. */
const FRAME_PX = { from: 24, to: 32 };
const TILE_PX = 9;
/** The deep water's colour falls in this many steps from its edge, over this part of the arena's length; its steps meet in a weave. */
const DEEP_STEPS = 7;
const DEEP_FALL = 0.17;
const WEAVE = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Half a pipe's mouth, px. */
export const PIPE_HALF_PX = 7;
/** How far a stand's shadow falls on the water, px. */
const SHADOW_PX = 7;

/** The stone at a place on the deck: its colour, lit on its top and left edges, dark in the joints, some cracked. */
function stoneColour(x, y) {
  const row = Math.floor(y / COURSE_PX), along = x + hash(row, 7, 1) * STONE_PX, down = y - row * COURSE_PX;
  const start = column => (column + (hash(column, row, 2) - 0.5) * 0.55) * STONE_PX;
  let column = Math.floor(along / STONE_PX);
  if (along < start(column)) column--; else if (along >= start(column + 1)) column++;
  const fromLeft = along - start(column), toRight = start(column + 1) - along;
  if (down < 1 || fromLeft < 1) return PALETTE.joint;
  let colour = PALETTE.stones[Math.floor(hash(column, row, 3) * PALETTE.stones.length)];
  if (down < 2 || fromLeft < 2) colour = mix(colour, [255, 250, 236], 0.2);
  else if (down > COURSE_PX - 1.5 || toRight < 1.5) colour = mix(colour, [40, 34, 34], 0.22);
  if (hash(column, row, 4) > 0.86 && isCrack(x, y, 24, 5, 0.012)) return mix(colour, PALETTE.joint, 0.5);
  return mix(colour, hash(x, y, 6) > 0.5 ? [255, 250, 240] : [40, 34, 34], noise(x, y, 5, 8) * 0.09 + (hash(x, y, 9) > 0.94 ? 0.1 : 0));
}

/** The white line round the place where a trainer stands, worn here and there. */
function isStartLine({ stands, width, height }, x, y, scale) {
  const inset = START_LINE.fromPool * scale, end = START_LINE.fromEnd * scale;
  return stands.some(({ x0, y0, x1, y1 }) => {
    const inside = Math.min(x - (x0 < 0 ? end : x0 + inset), (x1 > width ? width - end : x1 - inset) - x, y - (y0 < 0 ? end : y0 + inset), (y1 > height ? height - end : y1 - inset) - y);
    return inside >= 0 && inside < START_LINE.width && hash(x, y, 13) > 0.1;
  });
}

/** The deck: the pool's lip, its yellow and black stripes, a kerb of dark slabs, then the stones and the start line on each stand. */
function deckColour(plan, x, y, fromPool, scale) {
  const out = fromPool / scale;
  if (out < EDGE.lip) return PALETTE.lip;
  if (out < EDGE.stripes) return PALETTE.outline;
  if (out < EDGE.outline) {
    const at = (((x + y) / STRIPE_PX) % 2 + 2) % 2;
    return at < 1 ? (out > EDGE.outline - 1.6 ? PALETTE.stripeLit : hash(x, y, 11) > 0.95 ? PALETTE.stripeDark : PALETTE.stripe) : PALETTE.stripeDark;
  }
  if (out < EDGE.kerb) return PALETTE.outline;
  if (out < EDGE.stones) {
    if (out > EDGE.stones - 1) return PALETTE.joint;
    // (the slabs' joints run across the kerb: where the edge runs up and down they are level, round a corner they turn with it)
    const gapX = Math.abs(x - plan.width / 2) - (plan.width / 2 - plan.pool.x0 - plan.corner), gapY = Math.abs(y - plan.height / 2) - (plan.height / 2 - plan.pool.y0 - plan.corner);
    const along = gapX > 0 && gapY > 0 ? Math.atan2(gapY, gapX) * plan.corner : gapX > gapY ? y : x;
    return ((along % 17) + 17) % 17 < 1 ? PALETTE.joint : mix(PALETTE.kerb, PALETTE.kerbLit, out < EDGE.kerb + 1.2 ? 1 : noise(x, y, 6, 12) * 0.5);
  }
  return isStartLine(plan, x, y, scale) ? PALETTE.line : stoneColour(x, y);
}

/** The pool's wall below its far edge: slabs, wet at the bottom, and the mouths of the pipes that filled the pool. */
function wallColour(plan, x, y) {
  const down = deckAt(plan, x, y - plan.wall) / plan.wall;   // (1 under the edge, 0 at the water)
  for (const pipe of plan.pipes) {
    const aside = Math.abs(x - pipe.x);
    if (aside < PIPE_HALF_PX && y < pipe.y + plan.wall) return aside > PIPE_HALF_PX - 1.2 || down > 0.8 ? PALETTE.pipe : PALETTE.pipeDark;
  }
  return Math.floor(x) % 15 === 0 ? PALETTE.wallDark : mix(PALETTE.wallDark, PALETTE.wall, smoothstep(down * 1.2) * 0.9 + noise(x, y, 5, 14) * 0.1);
}

/** The water as it lies still: light over the tiles of the shallows, blue going down to navy in the middle. */
function waterColour(plan, x, y, fromDeep) {
  if (fromDeep >= 0) {
    if (fromDeep < 1.5) return PALETTE.shallowEdge;
    const onJoint = Math.floor(x) % TILE_PX === 0 || Math.floor(y) % Math.round(TILE_PX * 0.7) === 0;
    return onJoint ? PALETTE.shallowTile : mix(PALETTE.shallow, PALETTE.shallowLit, noise(x, y, 14, 21) * 0.8);
  }
  const fall = Math.min(1, -fromDeep / (plan.long * DEEP_FALL)) * 0.85 + (noise(x, y, 60, 22) - 0.5) * 0.3 + 0.08;
  const weave = (WEAVE[(Math.floor(y) & 3) * 4 + (Math.floor(x) & 3)] + 0.5) / 16, step = Math.min(DEEP_STEPS, Math.max(0, Math.floor(fall * DEEP_STEPS + weave))) / DEEP_STEPS;
  return step < 0.6 ? mix(PALETTE.deepEdge, PALETTE.deep, step / 0.6) : mix(PALETTE.deep, PALETTE.deepest, (step - 0.6) / 0.4);
}

/** Whether a stand's shadow falls on the water at a point (the light comes from the upper left). */
const isShaded = (plan, x, y, reach) => plan.stands.some(({ x0, y0, x1, y1 }) => x > x0 && x < x1 + reach && y > y0 + reach && y < y1 + plan.wall + reach);

/**
 * Paints the still pool and its deck into the arena's ground canvas, over the floor and out to the stadium's wall.
 * @param {HTMLCanvasElement} ground the arena's ground (b.ground): the floor plus an equal margin on every side
 * @param {import('/offline/js/pool-plan.js').PoolPlan} plan
 * @param {(x: number, y: number) => number} beyondAt how far a point is past the floor, px of the stadium's track (0 on the floor)
 */
export function paintPool(ground, plan, beyondAt) {
  const pad = Math.round((ground.width - plan.width) / 2), scale = plan.long / FINE_LONG, reach = Math.ceil(FRAME_PX.to) + 12;
  const width = Math.ceil(plan.width) + 2 * reach, height = Math.ceil(plan.height) + 2 * reach, context = ground.getContext('2d');
  const image = context.getImageData(pad - reach, pad - reach, width, height), { data } = image, shadow = SHADOW_PX * scale;
  for (let row = 0, i = 0; row < height; row++)
    for (let column = 0; column < width; column++, i += 4) {
      const x = column - reach + 0.5, y = row - reach + 0.5, fromDeep = deepAt(plan, x, y);
      // (the deep water first: most of the picture, and none of the rest to look for there)
      const isOff = fromDeep > 0 && (x < 0 || y < 0 || x > plan.width || y > plan.height), beyond = isOff ? beyondAt(x, y) : 0;
      if (beyond > FRAME_PX.to) continue;
      const fromPool = fromDeep < 0 ? -1 : deckAt(plan, x, y);
      let colour;
      if (beyond > FRAME_PX.from) colour = beyond < FRAME_PX.from + 1.5 ? PALETTE.outline : beyond > FRAME_PX.to - 2 ? PALETTE.frameShade : PALETTE.frame;
      else if (fromPool >= 0) colour = deckColour(plan, x, y, fromPool, scale);
      else if (fromDeep >= 0 && shoreAt(plan, x, y) >= 0) colour = wallColour(plan, x, y);
      else {
        colour = waterColour(plan, x, y, fromDeep);
        if (isShaded(plan, x, y, shadow)) colour = mix(colour, [8, 30, 84], 0.4);
      }
      data[i] = colour[0]; data[i + 1] = colour[1]; data[i + 2] = colour[2]; data[i + 3] = 255;
    }
  context.putImageData(image, pad - reach, pad - reach);
}

// ---------- the platforms ----------

/** Platforms are drawn this much finer than the floor, so their round edges stay clean when the camera is close. */
export const PLATFORM_FINE = 2;
/** The outline round a platform, and the rim of its wood, floor px. */
const OUTLINE_PX = 1;
const PLANK_PX = 8;
/** The dark notches in a Poké Ball's side, by where they are across it (-1 to 1), and how wide. */
const NOTCHES = [-0.76, 0, 0.76];
const NOTCH_HALF = 0.07;
const STAVE_PX = 7.5;

/** The top of a Poké Ball platform at a point of it (across, down: -1 to 1; out: 0 in the middle, 1 at its edge). */
function ballTop(across, down, out, pixelsDown) {
  if (out < 0.2) return PALETTE.cream;
  if (out < 0.31 || Math.abs(pixelsDown) < OUTLINE_PX) return PALETTE.ink;
  const lit = Math.hypot(across + 0.35, down + 0.4);
  if (down < 0) return lit < 0.42 ? PALETTE.redLit : out > 0.93 ? PALETTE.redDark : PALETTE.red;
  return out > 0.93 ? PALETTE.creamDark : PALETTE.cream;
}

/** Planks side by side, a groove between each two, no two of one shade, the grain running along them. */
function woodTop(x, y, seed) {
  const plank = Math.floor(x / PLANK_PX), into = x - plank * PLANK_PX;
  if (into < 0.75) return PALETTE.groove;
  const shade = hash(plank, seed, 31), colour = shade < 0.33 ? PALETTE.plankDark : shade > 0.7 ? PALETTE.plankLit : PALETTE.plank;
  if (into < 1.5) return mix(colour, [255, 226, 170], 0.25);
  return noise(x * 3, y * 0.5, 4, seed + 32) > 0.72 ? mix(colour, PALETTE.groove, 0.28) : colour;
}

/** The side of a platform below its top (down: 0 at the top's edge, 1 at the water). */
function sideColour(kind, x, across, down) {
  const turned = Math.abs(across);   // (the side turns away from you to the left and the right)
  if (kind === 'ball') return NOTCHES.some(at => Math.abs(across - at) < NOTCH_HALF * Math.sqrt(1 - at * at)) ? PALETTE.ink : mix(PALETTE.side, PALETTE.sideDark, turned ** 3 + (down > 0.75 ? 0.4 : 0));
  if (kind === 'raft') return down < 0.2 ? PALETTE.stave : mix(PALETTE.raftSide, PALETTE.raftSideDark, turned ** 3 + (down > 0.7 ? 0.5 : 0));
  // (a barrel: staves, two hoops round it, dark where it is wet)
  for (const hoop of [0.14, 0.66]) if (down > hoop && down < hoop + 0.13) return down < hoop + 0.05 ? PALETTE.hoopLit : PALETTE.hoop;
  const stave = Math.floor(Math.asin(across) * 45 / STAVE_PX), colour = hash(stave, 3, 41) > 0.5 ? PALETTE.stave : PALETTE.staveDark;
  return down > 0.84 ? PALETTE.wetWood : mix(colour, PALETTE.staveDark, turned ** 4 * 0.8);
}

/**
 * A platform's picture, PLATFORM_FINE pixels a floor px.
 * @param {import('/offline/js/pool-plan.js').Platform} platform
 * @param {number} seed for its wood
 * @returns {{ canvas: HTMLCanvasElement, x: number, y: number }} x, y: from the picture's upper left corner to the middle of its top, floor px
 */
export function drawPlatform({ kind, rx, ry, wall }, seed) {
  const middleX = Math.ceil(rx) + 2, middleY = Math.ceil(ry) + 2, canvas = document.createElement('canvas');
  canvas.width = 2 * middleX * PLATFORM_FINE;
  canvas.height = Math.ceil(2 * middleY + wall) * PLATFORM_FINE;
  const context = canvas.getContext('2d'), image = context.createImageData(canvas.width, canvas.height), { data } = image;
  const top = kind === 'ball' ? ballTop : (across, down) => woodTop(across * rx + rx, down * ry, seed), rim = kind === 'ball' ? PALETTE.ink : PALETTE.bark;
  for (let row = 0, i = 0; row < canvas.height; row++)
    for (let column = 0; column < canvas.width; column++, i += 4) {
      const x = (column + 0.5) / PLATFORM_FINE - middleX, y = (row + 0.5) / PLATFORM_FINE - middleY, across = x / rx;
      if (Math.abs(across) >= 1) continue;
      const half = ry * Math.sqrt(1 - across * across);
      if (y < -half || y > half + wall) continue;
      const out = Math.hypot(across, y / ry), fromEdge = (1 - out) * (rx * ry) / Math.hypot(ry * across, rx * (y / ry) || 1e-6);   // (px, near enough at the edge)
      let colour;
      if (y < half) colour = fromEdge < OUTLINE_PX * (kind === 'ball' ? 1 : 1.5) ? rim : top(across, y / ry, out, y);
      else if (y > half + wall - 0.5 || rx - Math.abs(x) < 0.5) colour = rim;
      else colour = sideColour(kind, x, across, (y - half) / wall);
      data[i] = colour[0]; data[i + 1] = colour[1]; data[i + 2] = colour[2]; data[i + 3] = 255;
    }
  context.putImageData(image, 0, 0);
  return { canvas, x: middleX, y: middleY };
}
