// Paints what stands still in the arena with two fields (pool-plan.js): the stone deck with the pool's striped rim, and inside it the
// grass pitch that closes the pool at first, or the tiled shallows and the deep water; and the floating platforms, each on a canvas of
// its own, for pool.js to set on the water every frame. All drawn here, pixel by pixel, in the arena's pixel-art style.
import { hash, isCrack, mix, noise, smoothstep } from '/offline/js/field-paint.js';
import { PIXEL } from '/offline/js/pool-pixels.js';
import { deckAt, deepAt, holeAt, shoreAt, standAt } from '/offline/js/pool-plan.js';

const PALETTE = {
  lip: [214, 222, 226], outline: [34, 30, 34], stripe: [232, 180, 54], stripeLit: [250, 208, 92], stripeDark: [44, 34, 32],
  kerb: [98, 98, 106], kerbLit: [124, 124, 132], joint: [54, 48, 48],
  stones: [[158, 148, 130], [168, 154, 130], [146, 143, 140], [138, 132, 126], [162, 150, 136]],
  line: [240, 238, 230], frame: [222, 216, 200], frameShade: [176, 168, 152],
  wall: [134, 142, 154], wallDark: [72, 82, 102], pipe: [186, 192, 202], pipeDark: [26, 28, 38],
  shallow: [66, 156, 210], shallowLit: [80, 172, 222], shallowTile: [54, 140, 198], shallowEdge: [38, 118, 182],
  deepEdge: [30, 98, 176], deep: [16, 62, 136], deepest: [11, 47, 114],
  red: [230, 80, 54], redLit: [244, 110, 78], redDark: [198, 58, 42], cream: [244, 239, 230], creamDark: [218, 211, 200], ink: [32, 28, 34],
  side: [222, 218, 212], sideDark: [160, 156, 158],
  plank: [204, 144, 78], plankLit: [220, 164, 98], plankDark: [186, 126, 66], groove: [148, 96, 48], bark: [100, 58, 30],
  staves: [[134, 84, 48], [112, 68, 38], [124, 76, 42], [98, 58, 32]], staveGap: [70, 42, 26], wetWood: [58, 44, 32],
  hoop: [66, 58, 66], hoopLit: [142, 134, 144],
  // (the pitch: a stripe mown towards you, then one mown away; single dark blades, then tufts from dark to light)
  grassLight: [[38, 72, 36], [47, 86, 41], [55, 95, 48], [62, 102, 54], [70, 111, 61]], grassDark: [[32, 60, 30], [41, 73, 35], [47, 80, 41], [52, 87, 46], [59, 95, 53]],
  chalk: [216, 240, 208], chalkWorn: [196, 214, 184], flowers: [[250, 252, 248], [250, 252, 248], [250, 252, 248], [238, 178, 112], [236, 160, 180]],
};

/** Outward from the pool's edge, px on a floor FINE_LONG long: where the lip, the stripes, the kerb and the deck's stones begin. */
const FINE_LONG = 720;
const EDGE = { lip: 1.3, stripes: 2.4, outline: 8.6, kerb: 9.6, stones: 15 };
const STRIPE_PX = 6;
/** The deck's stones: how high a course is, and how long a stone is on average, px. */
const COURSE_PX = 23;
const STONE_PX = 50;
/** The start line on each stand: how far inside the stand's edges, and from the arena's end, px. */
const START_LINE = { fromPool: 19, fromEnd: 5, width: 1.6 };
/** The deck goes on past the floor to the stadium's wall: this much of it, px, and the light frame along its edge. */
const FRAME_PX = { from: 24, to: 32 };
const TILE_PX = 9;
/** The deep water's colour falls from its edge over this part of the arena's length. */
const DEEP_FALL = 0.17;
/** Half a pipe's mouth, px. */
export const PIPE_HALF_PX = 7;
/** How far a stand's shadow falls on the water, px, and on the grass, which lies as high as the deck. */
const SHADOW_PX = 7;
const LOW_SHADOW_PX = 3;
/** The pitch: mown in so many stripes along the pool; its circle and the spot in it, part of the pool's length; half its lines' width, px.
 *  The chalk is worn: along a line, by a loose value (0..1) that changes every so many px, it is whole, then only every other pixel is
 *  left from `dots` on, and none from `gone` on. A flower here and there. */
const PITCH = { stripes: 15, circle: 0.15, spot: 0.03, line: 2, wear: 9, dots: 0.68, gone: 0.75, flowers: 0.0016 };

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
  const fall = Math.min(1, Math.min(1, -fromDeep / (plan.long * DEEP_FALL)) * 0.85 + (noise(x, y, 70, 22) - 0.5) * 0.3 + 0.08);
  return fall < 0.6 ? mix(PALETTE.deepEdge, PALETTE.deep, Math.max(0, fall) / 0.6) : mix(PALETTE.deep, PALETTE.deepest, (fall - 0.6) / 0.4);
}

/** Whether a stand's shadow falls on what lies inside the pool's edge at a point (the light comes from the upper left). */
const isShaded = (plan, x, y, reach, wall = plan.wall) => plan.stands.some(({ x0, y0, x1, y1 }) => x > x0 && x < x1 + reach && y > y0 + reach && y < y1 + wall + reach);

/** The chalk at a place on the pitch, from its middle along and across it, px, or null: a line half way, a circle and a spot, worn. */
function chalkAt(length, along, across, column, row) {
  const away = Math.sqrt(along * along + across * across), circle = length * PITCH.circle, spot = length * PITCH.spot;
  const line = Math.abs(along) < PITCH.line && away > spot ? 0 : Math.abs(away - circle) < PITCH.line ? 1 : Math.abs(away - spot) < PITCH.line ? 2 : -1;
  if (line < 0) return null;
  const worn = noise(line ? Math.atan2(across, along) * away + length : across + length, line * 40, PITCH.wear, 96);
  if (worn > PITCH.gone || (worn > PITCH.dots && (column + row) % 2)) return null;
  return hash(column, row, 97) > 0.82 ? PALETTE.chalkWorn : PALETTE.chalk;
}

/** The pitch's colour in one of its PIXELs: mown stripes across it, their grass in tufts and single blades, the chalk lines, a few flowers. */
function pitchColour({ pool, width, height }, column, row) {
  const x = (column + 0.5) * PIXEL - width / 2, y = (row + 0.5) * PIXEL - height / 2, upright = height > width;
  const [along, across, length] = upright ? [y, x, pool.y1 - pool.y0] : [x, y, pool.x1 - pool.x0], chalk = chalkAt(length, along, across, column, row);
  if (chalk) return chalk;
  // (a flower: one pixel, or another beside it, one further on or one lower)
  const flower = hash(column >> 2, row >> 1, 94) / PITCH.flowers;
  if (flower < 1 && [0, flower < 0.4 ? 2 : flower < 0.7 ? 5 : 0].includes((column & 3) + 4 * (row & 1))) return PALETTE.flowers[Math.floor(hash(column >> 2, row >> 1, 95) * PALETTE.flowers.length)];
  const shades = Math.floor((along / length + 0.5) * PITCH.stripes) % 2 ? PALETTE.grassLight : PALETTE.grassDark;
  const blade = hash(column, row, 93), tuft = noise(column, row, 17, 91) * 0.32 + noise(column, row, 3.4, 92) * 0.52 + blade * 0.16;
  if (hash(column, row, 90) < 0.2 * (1.25 - tuft * 2)) return shades[0];
  return shades[tuft < 0.36 ? 1 : tuft < 0.49 ? 2 : tuft > 0.7 || blade > 0.96 ? 4 : 3];
}

/** What the arena's floor shows at a point once the pool is open: the deck, the pool's wall or its still water. */
function openFloor(plan, scale) {
  return (x, y, fromDeep) => {
    // (the deep water first: most of the picture, and none of the rest to look for there)
    const fromPool = fromDeep < 0 ? -1 : deckAt(plan, x, y);
    if (fromPool >= 0) return deckColour(plan, x, y, fromPool, scale);
    if (fromDeep >= 0 && shoreAt(plan, x, y) >= 0) return wallColour(plan, x, y);
    const colour = waterColour(plan, x, y, fromDeep);
    return isShaded(plan, x, y, SHADOW_PX * scale) ? mix(colour, [8, 30, 84], 0.4) : colour;
  };
}

/** What it shows while the pitch closes the pool: the grass lies level with the deck, and the trainers' stands over it and over the rim. */
function closedFloor(plan, scale) {
  let painted = -1, line = [];   // (a row of the pitch's PIXELs is made once for the rows of pixels it is)
  return (x, y, fromDeep) => {
    if (fromDeep >= 0) {
      const inStand = standAt(plan, x, y), fromHole = holeAt(plan, x, y);
      if (inStand >= 0) return inStand < scale && fromHole < EDGE.stones * scale ? PALETTE.joint : isStartLine(plan, x, y, scale) ? PALETTE.line : stoneColour(x, y);
      if (fromHole >= 0) return fromHole < EDGE.lip * scale ? PALETTE.outline : deckColour(plan, x, y, fromHole, scale);
    }
    const column = Math.floor(x / PIXEL), row = Math.floor(y / PIXEL);
    if (row !== painted) { painted = row; line = []; }
    const colour = (line[column] ??= pitchColour(plan, column, row));
    return fromDeep >= 0 && isShaded(plan, x, y, LOW_SHADOW_PX * scale, 0) ? mix(colour, [18, 26, 20], 0.45) : colour;
  };
}

/** A painting of the floor goes this far past it, px, over the deck and out to the stadium's wall, and is made so many rows at a time. */
const PAINTED_PX = FRAME_PX.to + 12;
const ROWS_AT_A_TIME = 4;

/**
 * Paints the arena's floor on a canvas of its own, in small steps, so that it can be done while a battle goes on.
 * @param {import('/offline/js/pool-plan.js').PoolPlan} plan
 * @param {(x: number, y: number) => number} beyondAt how far a point is past the floor, px of the stadium's track (0 on the floor)
 * @param {boolean} isOpen the pool shows, or the pitch over it
 * @yields {undefined} after each step
 * @returns {Generator<undefined, HTMLCanvasElement>} the painting, for layFloor
 */
export function* floorPainting(plan, beyondAt, isOpen) {
  const width = Math.ceil(plan.width) + 2 * PAINTED_PX, height = Math.ceil(plan.height) + 2 * PAINTED_PX, scale = plan.long / FINE_LONG;
  const canvas = Object.assign(document.createElement('canvas'), { width, height }), context = canvas.getContext('2d'), image = context.createImageData(width, height), { data } = image;
  const colourAt = (isOpen ? openFloor : closedFloor)(plan, scale);
  for (let row = 0, i = 0; row < height; row++) {
    for (let column = 0; column < width; column++, i += 4) {
      const x = column - PAINTED_PX + 0.5, y = row - PAINTED_PX + 0.5, fromDeep = deepAt(plan, x, y);
      const isOff = fromDeep > 0 && (x < 0 || y < 0 || x > plan.width || y > plan.height), beyond = isOff ? beyondAt(x, y) : 0;
      if (beyond > FRAME_PX.to) continue;
      const colour = beyond <= FRAME_PX.from ? colourAt(x, y, fromDeep) : beyond < FRAME_PX.from + 1.5 ? PALETTE.outline : beyond > FRAME_PX.to - 2 ? PALETTE.frameShade : PALETTE.frame;
      data[i] = colour[0]; data[i + 1] = colour[1]; data[i + 2] = colour[2]; data[i + 3] = 255;
    }
    if (row % ROWS_AT_A_TIME === 0) yield;
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

/** The pool's still water in a box of the floor, also where a trainer's stand is over it: it shows there while it lies lower than the deck (pool-opening.js). */
export function stillWater(plan, left, top, width, height) {
  const canvas = Object.assign(document.createElement('canvas'), { width, height }), context = canvas.getContext('2d'), image = context.createImageData(width, height), { data } = image;
  for (let row = 0, i = 0; row < height; row++)
    for (let column = 0; column < width; column++, i += 4) {
      const x = left + column + 0.5, y = top + row + 0.5, colour = waterColour(plan, x, y, deepAt(plan, x, y));
      data[i] = colour[0]; data[i + 1] = colour[1]; data[i + 2] = colour[2]; data[i + 3] = 255;
    }
  context.putImageData(image, 0, 0);
  return canvas;
}

/** Runs a job made in steps to its end at once. */
export function atOnce(steps) {
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}

/**
 * Lays a painting of the floor into the arena's ground.
 * @param {HTMLCanvasElement} ground b.ground: the floor plus an equal margin on every side
 */
export function layFloor(ground, painting) {
  ground.getContext('2d').drawImage(painting, Math.round((ground.width - painting.width) / 2), Math.round((ground.height - painting.height) / 2));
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
/** A barrel's side, or a raft's: staves this wide, px, on the round of it; two hoops, this far below its top's edge and above its foot, and
 *  how wide, px; the wood is wet this far up. A side lower than this has no hoops. */
const STAVE_PX = 14;
const HOOP = { below: 4, above: 9, wide: 3, leastSide: 14 };
const WET_PX = 4;
/** How many flat faces a Poké Ball's side is drawn in. */
const BALL_FACES = 24;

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

const css = ([r, g, b]) => `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;

/**
 * A platform's side, from its top's edge down to the water: its foot lies level there however its top leans, so the side is drawn out where
 * the top stands higher. Stave by stave, each going up and down by itself: the hoop under the top's edge breaks into steps when it leans.
 * @param {CanvasRenderingContext2D} context in px from the middle of its top as it lies still
 * @param {import('/offline/js/pool-plan.js').Platform} platform
 * @param {number} seed for its wood
 * @param {{ sink: number, roll: number, pitch: number }} [lean] how far its top is down, px, and lower for each px to the right and towards you
 */
export function drawSide(context, { kind, rx, ry, wall }, seed, { sink, roll, pitch } = { sink: 0, roll: 0, pitch: 0 }) {
  const isBall = kind === 'ball', count = isBall ? BALL_FACES : Math.max(7, Math.round((Math.PI * rx) / STAVE_PX));
  const across = i => Math.sin((i / count - 0.5) * Math.PI) * rx, edge = i => Math.sin((i / count) * Math.PI) * ry;
  const lower = i => sink + roll * across(i) + pitch * edge(i);
  /** What lies between two heights on a stave: a height is [px down, whether from its foot (or its top's edge)]. */
  const strip = (i, colour, [from, isFromFoot], [to, isToFoot]) => {
    const down = lower(i + 0.5), y = (at, isFoot, side) => edge(i + side) + at + (isFoot ? wall : down);
    context.fillStyle = css(colour);
    context.beginPath();
    context.moveTo(across(i), y(from, isFromFoot, 0));
    context.lineTo(across(i + 1), y(from, isFromFoot, 1));
    context.lineTo(across(i + 1) + 0.15, y(to, isToFoot, 1));
    context.lineTo(across(i) - 0.15, y(to, isToFoot, 0));
    context.fill();
  };
  for (let i = 0; i < count; i++) {
    const at = across(i + 0.5) / rx, turned = Math.abs(at), high = wall - lower(i + 0.5);   // (the side turns away from you to the left and the right)
    if (high <= 0) continue;
    const isNotch = isBall && NOTCHES.some(notch => Math.abs(at - notch) < NOTCH_HALF * Math.sqrt(1 - notch * notch) + 0.02);
    const plain = isBall ? (isNotch ? PALETTE.ink : mix(PALETTE.side, PALETTE.sideDark, turned ** 3)) : mix(PALETTE.staves[Math.floor(hash(i, seed, 41) * PALETTE.staves.length)], PALETTE.staveGap, turned ** 4 * 0.6);
    // (from a little under its top, whose own edge lies over it)
    strip(i, isBall ? plain : PALETTE.staveGap, [-2, false], [0, true]);
    if (!isBall) {
      context.save();
      context.translate(0.35, 0);
      strip(i, plain, [-2, false], [0, true]);
      context.restore();
    }
    if (!isNotch) strip(i, isBall ? mix(plain, PALETTE.sideDark, 0.45) : PALETTE.wetWood, [-Math.min(WET_PX, high * 0.3), true], [0, true]);
    if (isBall || high < HOOP.leastSide) continue;
    strip(i, PALETTE.hoop, [HOOP.below, false], [HOOP.below + HOOP.wide, false]);
    strip(i, PALETTE.hoopLit, [HOOP.below, false], [HOOP.below + 1, false]);
    if (high < HOOP.leastSide + HOOP.above) continue;
    strip(i, PALETTE.hoop, [-HOOP.above, true], [HOOP.wide - HOOP.above, true]);
    strip(i, PALETTE.hoopLit, [-HOOP.above, true], [1 - HOOP.above, true]);
  }
}

/**
 * A platform's pictures, PLATFORM_FINE pixels a floor px: its top alone, and all of it as it lies still.
 * @param {import('/offline/js/pool-plan.js').Platform} platform
 * @param {number} seed for its wood
 * @returns {{ top: HTMLCanvasElement, whole: HTMLCanvasElement, x: number, y: number }} x, y: from a picture's upper left corner to the middle of its top, floor px
 */
export function drawPlatform(platform, seed) {
  const { kind, rx, ry, wall } = platform, middleX = Math.ceil(rx) + 2, middleY = Math.ceil(ry) + 2;
  const [top, whole] = [0, wall].map(more => Object.assign(document.createElement('canvas'), { width: 2 * middleX * PLATFORM_FINE, height: Math.ceil(2 * middleY + more) * PLATFORM_FINE }));
  const context = top.getContext('2d'), image = context.createImageData(top.width, top.height), { data } = image;
  const colourAt = kind === 'ball' ? ballTop : (across, down) => woodTop(across * rx + rx, down * ry, seed), rim = kind === 'ball' ? PALETTE.ink : PALETTE.bark;
  for (let row = 0, i = 0; row < top.height; row++)
    for (let column = 0; column < top.width; column++, i += 4) {
      const x = (column + 0.5) / PLATFORM_FINE - middleX, y = (row + 0.5) / PLATFORM_FINE - middleY, across = x / rx, down = y / ry, out = Math.hypot(across, down);
      if (out >= 1) continue;
      const fromEdge = (1 - out) * (rx * ry) / Math.hypot(ry * across, rx * down || 1e-6);   // (px, near enough at the edge)
      const colour = fromEdge < OUTLINE_PX * (kind === 'ball' ? 1 : 1.5) ? rim : colourAt(across, down, out, y);
      data[i] = colour[0]; data[i + 1] = colour[1]; data[i + 2] = colour[2]; data[i + 3] = 255;
    }
  context.putImageData(image, 0, 0);
  const all = whole.getContext('2d');
  all.scale(PLATFORM_FINE, PLATFORM_FINE);
  all.translate(middleX, middleY);
  drawSide(all, platform, seed);
  all.drawImage(top, -middleX, -middleY, top.width / PLATFORM_FINE, top.height / PLATFORM_FINE);
  return { top, whole, x: middleX, y: middleY };
}
