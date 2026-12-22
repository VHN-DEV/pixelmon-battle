// The pit under the pitch of the water arena, seen while the field changes and before the water is in (pool-opening.js), after the one of
// the Pokémon Arena 2D trailer (Big Kid Nation): a far wall with two gears and a grate at its foot, a floor of dark steel plates between
// beams, and a strip of chevrons under the seam where the pitch parts. Painted once.
import { PIXEL } from '/offline/js/pool-pixels.js';

/** How deep the pit is, seen from above at a slant: its floor lies so much lower on the picture, part of the pool's shorter side. */
const DEPTH = 0.15;
/** px on an arena this long; a longer one's are bigger as much. */
const FINE_LONG = 1440;
/** The floor: plates so long, the first beam so far from the wall, the beams so far apart and so thick. */
const FLOOR = { plate: 139, first: 66, beams: 123, beam: 9 };
/** The strip: half so wide, a bar of a chevron on each side of its middle, from so far from it to so far, one every so many px, so thick, and
 *  so much farther down for each px nearer the middle. */
const STRIP = { half: 14, from: 2, to: 10, every: 12, bar: 7, slope: 0.7 };
/** The wall: how far the gears are along it, how high over its foot, their radius, how many teeth; the grate, part of the wall's length, how high, its bars. */
const WALL = { gears: [0.26, 0.74], gearHigh: 55, gear: 28, teeth: 12, grate: 0.417, grateHigh: 15, bars: 6 };
/** The dark along the sides, in steps this wide. */
const SIDE_SHADE = { steps: [0.5, 0.34, 0.18], wide: 10 };
const COLOURS = {
  plate: 'rgb(24, 31, 40)', under: 'rgb(27, 25, 34)', joint: 'rgb(15, 19, 26)', beam: 'rgb(10, 15, 23)',
  strip: 'rgb(20, 15, 14)', chevron: 'rgb(84, 76, 36)', wall: 'rgb(30, 34, 41)', wallShade: 'rgb(21, 24, 31)', wallJoint: 'rgb(24, 28, 35)', foot: 'rgb(82, 90, 100)',
  grate: 'rgb(11, 12, 15)', bar: 'rgb(37, 41, 48)', gear: 'rgb(76, 83, 90)', gearDark: 'rgb(26, 30, 36)', hub: 'rgb(108, 116, 124)',
};

/** How much lower the pit's floor lies on the picture than the pitch, px. */
export const pitDepth = ({ pool }) => Math.round(Math.min(pool.x1 - pool.x0, pool.y1 - pool.y0) * DEPTH);

/** A gear, pixel by pixel: a toothed ring on three spokes. */
function paintGear(put, x, y, radius) {
  for (let dy = -radius; dy <= radius; dy += PIXEL)
    for (let dx = -radius; dx <= radius; dx += PIXEL) {
      const out = Math.sqrt(dx * dx + dy * dy) / radius, angle = Math.atan2(dy, dx), tooth = Math.cos(angle * WALL.teeth) > 0;
      if (out > (tooth ? 1 : 0.86)) continue;
      const isSpoke = Math.abs(Math.sin((angle - 0.5) * 1.5)) < 0.09 / Math.max(out, 0.1);
      put(out < 0.17 ? COLOURS.hub : out > 0.6 || isSpoke ? COLOURS.gear : COLOURS.gearDark, x + dx, y + dy, x + dx + PIXEL, y + dy + PIXEL);
    }
}

/**
 * Paints the pit, the size of the pool: to be drawn where the pool is.
 * @param {import('/offline/js/pool-plan.js').PoolPlan} plan
 * @returns {HTMLCanvasElement}
 */
export function paintPit(plan) {
  const { pool, long } = plan, width = pool.x1 - pool.x0, height = pool.y1 - pool.y0, upright = plan.height > plan.width, scale = long / FINE_LONG, foot = pitDepth(plan);
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.ceil(width) + 1, height: Math.ceil(height) + 1 }), context = canvas.getContext('2d');
  const put = (colour, x0, y0, x1, y1) => {
    const left = Math.round(x0), top = Math.round(y0);
    context.fillStyle = colour;
    context.fillRect(left, top, Math.max(1, Math.round(x1) - left), Math.max(1, Math.round(y1) - top));
  };
  // a part of the floor, from the seam along the arena and from the far wall (upright: from the left) across it
  const middle = upright ? height / 2 + foot : width / 2, across = upright ? width : height - foot;
  const lay = (colour, along0, across0, along1, across1) => (upright ? put(colour, across0, middle + along0, across1, middle + along1) : put(colour, middle + along0, foot + across0, middle + along1, foot + across1));
  const reach = Math.max(width, height);

  put(COLOURS.plate, 0, foot, width, height);
  put(COLOURS.under, 0, foot, width, foot + FLOOR.first * scale);
  for (let at = STRIP.half * scale; at < reach; at += FLOOR.plate * scale) for (const along of [-at, at]) lay(COLOURS.joint, along, 0, along + 1, across);
  for (let at = upright ? (across / 2) % (FLOOR.beams * scale) : FLOOR.first * scale; at < across; at += FLOOR.beams * scale) lay(COLOURS.beam, -reach, at, reach, at + FLOOR.beam * scale);
  const half = STRIP.half * scale;
  lay(COLOURS.beam, -half - PIXEL, 0, half + PIXEL, across);
  lay(COLOURS.strip, -half, 0, half, across);
  for (let from = -half; from < across; from += STRIP.every * scale)
    for (let aside = STRIP.from * scale; aside < STRIP.to * scale; aside++) {
      const at = from + (STRIP.to * scale - aside) * STRIP.slope, end = Math.min(across, at + STRIP.bar * scale);
      if (end > 0) for (const along of [aside, -aside - 1]) lay(COLOURS.chevron, along, Math.max(0, at), along + 1, end);
    }

  put(COLOURS.wall, 0, 0, width, foot);
  put(COLOURS.wallShade, 0, 0, width, 14 * scale);
  for (let at = 0; at < width / 2; at += FLOOR.plate * scale) for (const x of [width / 2 - at, width / 2 + at]) put(COLOURS.wallJoint, x, 14 * scale, x + 1, foot);
  const grate = (width * WALL.grate) / 2;
  put(COLOURS.grate, width / 2 - grate, foot - WALL.grateHigh * scale, width / 2 + grate, foot);
  for (let at = 0; at < grate; at += WALL.bars * scale) for (const x of [width / 2 - at, width / 2 + at]) put(COLOURS.bar, x, foot - WALL.grateHigh * scale + 1, x + 1.5, foot - 1);
  put(COLOURS.foot, 0, foot - PIXEL, width / 2 - grate, foot);
  put(COLOURS.foot, width / 2 + grate, foot - PIXEL, width, foot);
  for (const part of WALL.gears) {
    const x = Math.round((width * part) / PIXEL) * PIXEL, y = Math.round((foot - WALL.gearHigh * scale) / PIXEL) * PIXEL;
    put(COLOURS.gear, x - PIXEL / 2, y, x + PIXEL * 1.5, foot - 8 * scale);
    paintGear(put, x, y, Math.round((WALL.gear * scale) / PIXEL) * PIXEL);
  }
  SIDE_SHADE.steps.forEach((alpha, i) => {
    const near = i * SIDE_SHADE.wide * scale, far = near + SIDE_SHADE.wide * scale, shade = `rgba(3, 5, 9, ${alpha})`;
    put(shade, near, 0, far, height); put(shade, width - far, 0, width - near, height); put(shade, 0, height - far, width, height - near);
  });
  return canvas;
}
