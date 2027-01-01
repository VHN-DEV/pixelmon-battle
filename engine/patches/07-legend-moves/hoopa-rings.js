// Patch 07-legend-moves: Hoopa's golden rings and the arms it sends through them, for its two moves (hoopa-moves.js).
//
// As in the film "Hoopa and the Clash of Ages": a ring opens on a glowing magenta nebula; Hoopa Unbound's forearms come off its body, each
// before a ring of its own, and what goes into that ring comes out of its twin by the target, trailing bolts of blue light. Hoopa Confined
// has no such arms: large ones take shape round it first. Rings and arms are solid things in space, seen through one camera: a ring stands
// square to the arm that goes through it, an arm shortens as it points at the viewer, what is nearer is larger and hides what is behind it.
// All of it is drawn in the pixels of the sprites.
//
// The rings of the page's own mechanic are these too (battle.pbDrawRing, src/offline/js/hyperspace-hole.js).

/* --------------------------------------------------------------------------------------------------------------------------- The space */
// A place or a way in space is [x, y, z]: to the right, over the ground towards the camera, up.

/** How steeply the battle's camera looks down on the field. */
const PB_VIEW = { pitch: 0.44, ground: Math.sin(0.44), upright: Math.cos(0.44), leastTowards: 0.42 };
/** How much nearer to the camera a place is. */
const pbTowards = ([, y, z]) => y * PB_VIEW.upright + z * PB_VIEW.ground;
const pbUnit = (way) => way.map((at) => at / (Math.hypot(...way) || 1));
const pbFrom = (from, way, far) => from.map((at, i) => at + way[i] * far);
/** Where the camera shows a place, px from the middle of the scene; `focal`: how far the camera is from there. size: how large things are there. */
function pbShownAt(place, focal) {
  const size = focal / (focal - Math.min(focal / 2, pbTowards(place)));
  return { x: place[0] * size, y: (place[1] * PB_VIEW.ground - place[2] * PB_VIEW.upright) * size, size };
}
/** A way turned to the camera, or from it, until a ring across it is not seen edge on any more. */
function pbTurnedToSee(way) {
  const towards = pbTowards(way),
    least = PB_VIEW.leastTowards;
  if (Math.abs(towards) >= least) return way;
  const next = towards < 0 ? -least : least,
    rest = Math.sqrt((1 - next ** 2) / (1 - towards ** 2));
  return pbFrom(pbFrom(way, [0, PB_VIEW.upright, PB_VIEW.ground], -towards).map((at) => at * rest), [0, PB_VIEW.upright, PB_VIEW.ground], next); // prettier-ignore
}
/** Two ways square to `way` and to each other: one level, one upwards (pbCross: patch 37). */
function pbSquareTo(way) {
  const side = Math.hypot(way[0], way[1]) < 1e-3 ? [1, 0, 0] : pbUnit([-way[1], way[0], 0]);
  return [side, pbCross(way, side)];
}

/* --------------------------------------------------------------------------------------------------------------------------- The rings */

/**
 * Pixels to draw, as pbWaterPixels, but painted as one small picture: many times quicker for shapes of hundreds of pixels. Of two on the
 * same place the later one shows.
 */
function pbPixelPicture() {
  const list = [];
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  return {
    add(shade, x, y) {
      list.push(shade, x, y);
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    },
    /** Draws them `cell` px large, (0, 0) at (x, y): `styles` maps a shade to [colour, alpha]. */
    draw(ctx, styles, cell, x = 0, y = 0) {
      if (!list.length) return;
      const wide = right - left + 1,
        high = bottom - top + 1,
        image = new ImageData(wide, high);
      for (let i = 0; i < list.length; i += 3) {
        const [color, alpha] = styles[list[i]];
        image.data.set([...color, alpha * 255], ((list[i + 2] - top) * wide + list[i + 1] - left) * 4);
      }
      // (each picture of a frame on a sheet of its own: the 2.5D view paints them only once all are drawn)
      PB_PIXEL_SHEETS.next = (PB_PIXEL_SHEETS.next + 1) % PB_PIXEL_SHEETS.most;
      const sheet = (PB_PIXEL_SHEETS[PB_PIXEL_SHEETS.next] ||= document.createElement('canvas').getContext('2d', { willReadFrequently: true })), // prettier-ignore
        { canvas } = sheet;
      Object.assign(canvas, { width: wide, height: high });
      sheet.putImageData(image, 0, 0);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(canvas, x + left * cell, y + top * cell, wide * cell, high * cell);
      ctx.restore();
    },
  };
}
/** The sheets they are painted on, used in turn; most: more than a frame needs (two Hoopa at their moves: 50). */
const PB_PIXEL_SHEETS = { next: 0, most: 128 };

const PB_RING_SHADES = {
  glow: [[255, 150, 20], 0.45],
  dark: [[196, 128, 12], 1],
  gold: [[255, 206, 46], 1],
  light: [[255, 250, 170], 1],
  deep: [[74, 10, 104], 0.94],
  violet: [[138, 22, 146], 0.94],
  magenta: [[204, 34, 158], 0.95],
  pink: [[250, 92, 200], 0.96],
  core: [[255, 206, 246], 1],
  star: [[255, 255, 255], 1],
};
/** Where the light comes from, in the picture: right, up, towards the viewer. */
const PB_RING_LIGHT = pbUnit([-0.5, 0.75, 0.5]);

/**
 * A ring, its hole a way through hyperspace.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ x: number, y: number, r: number, facing?: number, way?: number[], open: number, cell?: number }} ring  x, y: its middle in the
 *   picture; r: its radius, px; way: the way in space that things go through it (or facing: the angle of that over the ground); open (0..1):
 *   how bright its hole is; cell: px of its pixels
 * @param {number} t  ticks, which its nebula turns by
 */
function pbDrawRing(
  ctx,
  { x, y, r, facing, way = pbTurnedToSee([Math.cos(facing), Math.sin(facing), 0]), open, cell = Math.max(1.2, r / 24) },
  t,
) {
  const R = r / cell;
  if (R < 1.5) return;
  // its face is spanned by two ways in space; (ax, ay) and (bx, by): how the picture shows them
  const [side, up] = pbSquareTo(way),
    [ax, ay] = [side[0], side[1] * PB_VIEW.ground],
    [bx, by] = [up[0], up[1] * PB_VIEW.ground - up[2] * PB_VIEW.upright],
    area = (ax * by - ay * bx) * R,
    rim = 0.8 + R * 0.035, // half as thick as its hoop, cells
    px = pbPixelPicture(),
    W = Math.ceil(R * Math.hypot(ax, bx) + rim + 2),
    H = Math.ceil(R * Math.hypot(ay, by) + rim + 2);
  for (let dy = -H; dy <= H; dy++)
    for (let dx = -W; dx <= W; dx++) {
      // where on the ring's own face this pixel is: (c, s), its hoop at 1 from the middle
      const c = (dx * by - dy * bx) / area,
        s = (dy * ax - dx * ay) / area,
        far = Math.hypot(c, s) || 1e-6,
        // (outwards in the picture, and how much further out the next pixel is)
        outX = (c * by - s * ay) / (far * area),
        outY = (s * ax - c * bx) / (far * area),
        steep = Math.hypot(outX, outY),
        off = (far - 1) / steep;
      if (off > rim + 1) continue;
      if (off > rim) px.add('glow', dx, dy);
      else if (off > -rim) {
        // (round as a tube, lit from the top left)
        const q = off / rim,
          lit = ((outX * PB_RING_LIGHT[0] - outY * PB_RING_LIGHT[1]) / steep) * q + Math.sqrt(1 - q * q) * PB_RING_LIGHT[2];
        px.add(lit > 0.68 ? 'light' : lit < 0.1 ? 'dark' : 'gold', dx, dy);
      } else if (open > 0.02) {
        const cloud = Math.sin(c * 5.1 + t * 0.05 + 1.6 * Math.sin(s * 4.3 - t * 0.07)) + Math.sin(s * 6.3 - t * 0.06 + 1.5 * Math.sin(c * 3.7 + t * 0.04)), // prettier-ignore
          speck = pbLmNoise(dx * 12.7 + dy * 31.1),
          heat = open * 1.14 - far * 0.98 + cloud * 0.08 + (speck - 0.5) * 0.2;
        px.add(speck > 0.965 && Math.sin(t * 0.2 + speck * 900) > -0.3 ? 'star' : heat > 0.86 ? 'core' : heat > 0.58 ? 'pink' : heat > 0.3 ? 'magenta' : heat > 0.08 ? 'violet' : 'deep', dx, dy); // prettier-ignore
      }
    }
  px.draw(ctx, PB_RING_SHADES, cell, Math.round(x), Math.round(y));
}

/* ---------------------------------------------------------------------------------------------------------------------------- The arms */

const PB_ARM_SHADES = {
  line: [[20, 12, 26], 1],
  light: [[204, 212, 234], 1],
  mid: [[151, 156, 193], 1],
  dark: [[96, 106, 150], 1],
  goldLight: [[255, 250, 120], 1],
  gold: [[226, 190, 50], 1],
  goldDark: [[168, 128, 10], 1],
  spikeLight: [[92, 82, 148], 1],
  spike: [[46, 36, 92], 1],
  // the same with power in the fist
  hotLine: [[206, 30, 160], 1],
  hotDark: [[236, 66, 180], 1],
  hotMid: [[255, 190, 238], 1],
  hotLight: [[255, 255, 255], 1],
  bolt: [[124, 196, 255], 0.9],
  boltCore: [[236, 248, 255], 1],
  boltPink: [[255, 96, 214], 0.85],
};
/** How long an arm is, in its pixels: a spike behind a golden band, the forearm, a band at the wrist, the fist. */
const PB_ARM_LONG = 24;
/** How far from its middle line an arm reaches, `u` px from its elbow; 0 past its ends. */
function pbArmWide(u) {
  if (u < 0 || u > PB_ARM_LONG) return 0;
  if (u < 4) return 0.5 + u * 0.75;
  if (u < 6.4) return 4.2;
  if (u < 15) return 2.5 + 1.1 * Math.sin(((u - 4.6) / 10.4) * Math.PI) ** 1.5;
  if (u < 16.4) return 3.2;
  return (u < 20 ? 4.9 * (1 - ((20 - u) / 3.9) ** 3) ** 0.33 : 4.9 * (1 - ((u - 20) / 4) ** 7) ** 0.143) || 0; // (its front flat)
}
/** An arm's skin from the elbow to the knuckles, every half pixel: how far along the arm, how far from its middle, and which way it looks there. */
const PB_ARM_SKIN = (() => {
  const line = [],
    skin = [];
  for (let u = 0; u <= PB_ARM_LONG + 0.001; u += 0.02) line.push([u, pbArmWide(u)]);
  let last = line[0];
  for (const point of line) {
    const far = Math.hypot(point[0] - last[0], point[1] - last[1]);
    for (let k = 1; k <= Math.floor(far / 0.45); k++) {
      const along = (point[0] - last[0]) / far,
        out = (point[1] - last[1]) / far;
      skin.push({
        u: pbLmLerp(last[0], point[0], (k * 0.45) / far),
        wide: pbLmLerp(last[1], point[1], (k * 0.45) / far),
        along: -out,
        out: along,
      });
    }
    if (far >= 0.45) last = point;
  }
  return skin;
})();
/** What shade an arm has there, `u` px from its elbow, v to the side and h up from its middle line; lit: how much light falls on it. */
function pbArmShade(u, v, h, lit) {
  if (u < 4) return lit > 0.45 ? 'spikeLight' : 'spike';
  if (u < 6.4 || (u >= 15 && u < 16.4)) return lit > 0.72 ? 'goldLight' : lit < 0.12 ? 'goldDark' : 'gold';
  const plain = lit > 0.66 ? 'light' : lit < 0.1 ? 'dark' : 'mid';
  if (u < 17.6) return plain;
  // the thumb, bent round the fist from its inner side, under the fingers
  if (h < -1.9 && v > -1.6) return h > -2.7 || v < -0.8 ? 'dark' : lit > 0.3 ? 'light' : 'mid';
  // the fingers: a fold between each two, and one where they bend
  if (u > 19.4 && [-2.5, 0, 2.5].some((at) => Math.abs(v - at) < 0.5)) return 'dark';
  if (u > 23 && Math.abs(h - 0.2) < 0.5) return 'dark';
  return plain;
}

/**
 * An arm, solid, as the camera shows it, into `px`.
 * @param {{ x: number, y: number }} middle  where the middle of the scene is in the picture
 * @param {number[]} tip  its knuckles, from there
 * @param {number[]} way  the way it points
 * @param {{ focal: number, from?: number, to?: number, hot?: number, form?: number, hand?: number }} look  focal: pbShownAt's; from, to:
 *   only what lies between them is there, px from the elbow (the rest is beyond a ring); hot (0..1): the power in the fist; form (0..1): how
 *   much of it has taken shape; hand: 1 or -1, a right or a left one
 */
function pbAddArm(px, middle, tip, way, { focal, from = -1, to = PB_ARM_LONG + 1, hot = 0, form = 1, hand = 1 }) {
  // what each of its own ways is in the picture: right, down, towards the viewer, and how much light falls on what looks there
  const shownWay = (axis) => {
      const [x, y, towards] = [axis[0], axis[1] * PB_VIEW.ground - axis[2] * PB_VIEW.upright, pbTowards(axis)];
      return [x, y, towards, x * PB_RING_LIGHT[0] - y * PB_RING_LIGHT[1] + towards * PB_RING_LIGHT[2]];
    },
    [side, up, ahead, knuckles] = [...pbSquareTo(way), way, tip].map(shownWay),
    shown = new Map();
  for (const { u, wide, along, out } of PB_ARM_SKIN) {
    if (u < from || u > to) continue;
    const turns = Math.ceil(wide * 12) + 1,
      isFist = u > 16.4;
    for (let n = 0; n < turns; n++) {
      const a = (n / turns) * Math.PI * 2,
        // (round, but a fist has sides, a back and a palm)
        square = isFist ? (Math.cos(a) ** 4 + Math.sin(a) ** 4) ** -0.25 : 1,
        cos = (Math.cos(a) * square) ** (isFist ? 3 : 1) * out,
        sin = (Math.sin(a) * square) ** (isFist ? 3 : 1) * out;
      if (side[2] * cos + up[2] * sin + ahead[2] * along <= 0) continue; // (its far side)
      const v = wide * Math.cos(a) * square,
        h = wide * Math.sin(a) * square * (isFist ? 0.86 : 1),
        at = (i) => knuckles[i] + ahead[i] * (u - PB_ARM_LONG) + side[i] * v + up[i] * h,
        towards = at(2),
        size = focal / (focal - towards),
        key = Math.round(middle.y + at(1) * size) * 65536 + Math.round(middle.x + at(0) * size),
        lit = side[3] * cos + up[3] * sin + ahead[3] * along;
      // (a pixel shows the mean of what is nearest to the viewer there)
      let pixel = shown.get(key);
      if (pixel && pixel.towards > towards + 0.8) continue;
      if (!pixel || pixel.towards < towards - 0.8) shown.set(key, (pixel = { towards, count: 0, u: 0, v: 0, h: 0, lit: 0 }));
      pixel.count++;
      pixel.u += u;
      pixel.v += v;
      pixel.h += h;
      pixel.lit += lit;
    }
  }
  for (const [key, pixel] of shown) {
    const [u, v, h, lit] = [pixel.u, pixel.v, pixel.h, pixel.lit].map((sum) => sum / pixel.count),
      late = form < 1 ? pbLmNoise(Math.round(u) * 3.7 + Math.round(v) * 17.3 + Math.round(h) * 5.9) : 0;
    if (late > form) {
      shown.delete(key);
      continue;
    }
    pixel.isSeam = (to <= PB_ARM_LONG && u > to - 1.1) || (from >= 0 && u < from + 1.1); // (light where it is in the ring)
    pixel.isHot = hot > 0.05 && u > pbLmLerp(23, 11, hot) + 1.5 * Math.sin(v * 1.9 + h);
    pixel.shade = pbArmShade(u, v * hand, h, lit);
    if (pixel.isSeam || (form < 1 && late > form - 0.25)) pixel.shade = 'hotMid';
    else if (pixel.isHot && !/gold|spike/.test(pixel.shade)) pixel.shade = { dark: 'hotDark', mid: 'hotMid', light: 'hotLight' }[pixel.shade]; // prettier-ignore
  }
  const BESIDE = [1, -1, 65536, -65536],
    place = (key) => [key - Math.round(key / 65536) * 65536, Math.round(key / 65536)];
  for (const [key, { isHot, isSeam }] of shown) for (const by of BESIDE) if (!isSeam && !shown.has(key + by)) px.add(isHot ? 'hotLine' : 'line', ...place(key + by)); // prettier-ignore
  for (const [key, { towards, shade, isHot }] of shown) {
    // (a line too where a nearer part of it stands out against what is behind)
    const isBehind = BESIDE.some((by) => shown.get(key + by)?.towards > towards + 3.2);
    px.add(isBehind ? (isHot ? 'hotLine' : 'line') : shade, ...place(key));
  }
}

/** A bolt of light from one place to another, that is another one every three ticks, into `px`. */
function pbAddArmBolt(px, from, to, t, seed, shade) {
  const far = pbLmDistance(from, to),
    way = pbLmAngle(from, to),
    turn = Math.floor(t / 3) * 7.1 + seed,
    offAt = (k) => (pbLmNoise(k * 5.3 + turn) - 0.5) * 7;
  for (let along = 0; along < far; along += 0.7) {
    const k = along / 6,
      off = pbLmLerp(offAt(Math.floor(k)), offAt(Math.floor(k) + 1), k % 1) * Math.min(1, along / 5, (far - along) / 5);
    px.add(shade, Math.round(from.x + Math.cos(way) * along - Math.sin(way) * off), Math.round(from.y + Math.sin(way) * along + Math.cos(way) * off)); // prettier-ignore
  }
}

/* ------------------------------------------------------------------------------------------------------------------------ Its own body */

/**
 * Where the Attack shows Hoopa Unbound with its arms clear of the body, a [frame, row] for each of the eight directions. (Seen from the
 * front and a little aside they never are: there it turns to the front.)
 */
const PB_ARMS_CLEAR = [[5, 0], [5, 0], [5, 2], [5, 3], [0, 4], [5, 5], [5, 6], [5, 0]]; // prettier-ignore

/**
 * Gives Hoopa Unbound's sheets a pose with no arms, 'Armless': its Idle with the body of its Attack, whose arms float clear of it.
 * @returns {boolean} whether it has one
 */
function pbAddArmless({ anims }) {
  const { Idle, Attack } = anims;
  if (anims.Armless || !Attack || !Idle) return !!anims.Armless;
  const canvas = Object.assign(document.createElement('canvas'), { width: Idle.sheet.width, height: Idle.sheet.height }),
    ctx = canvas.getContext('2d'),
    /** The body alone on a frame: the largest thing on it; top: the tip of its hair. */
    bodyOf = ({ sheet, w, h }, col, row) => {
      const image = pbReadPixels(sheet, col * w, row * h, w, h),
        px = image.data,
        left = new Set(Array.from({ length: w * h }, (_, i) => i).filter((i) => px[i * 4 + 3]));
      let body = [];
      for (const start of left) {
        const part = [start];
        left.delete(start);
        for (const i of part)
          for (const [next, isBeside] of [[i - 1, i % w > 0], [i + 1, i % w < w - 1], [i - w, true], [i + w, true]]) if (isBeside && left.delete(next)) part.push(next); // prettier-ignore
        if (part.length > body.length) body = part;
      }
      const isBody = new Set(body);
      for (let i = 0; i < w * h; i++) if (!isBody.has(i)) px[i * 4 + 3] = 0;
      const first = Math.min(...body.map((i) => Math.floor(i / w))),
        tip = body.filter((i) => Math.floor(i / w) === first).map((i) => i % w);
      return { image, top: { x: Math.round(tip.reduce((sum, x) => sum + x, 0) / tip.length), y: first } };
    };
  try {
    for (let row = 0; row < PB_ARMS_CLEAR.length; row++) {
      const strike = bodyOf(Attack, ...PB_ARMS_CLEAR[row]),
        cut = Object.assign(document.createElement('canvas'), { width: Attack.w, height: Attack.h });
      cut.getContext('2d').putImageData(strike.image, 0, 0);
      for (let col = 0; col < Idle.durations.length; col++) {
        const { top } = bodyOf(Idle, col, row);
        ctx.save();
        ctx.beginPath();
        ctx.rect(col * Idle.w, row * Idle.h, Idle.w, Idle.h);
        ctx.clip();
        ctx.drawImage(cut, col * Idle.w + top.x - strike.top.x, row * Idle.h + top.y - strike.top.y);
        ctx.restore();
      }
    }
  } catch {
    return false; // (a browser that gives no pixels: its arms stay on)
  }
  anims.Armless = { ...Idle, sheet: canvas };
  return true;
}

/* ------------------------------------------------------------------------------------------------------ The rings by Hoopa and its target */

/**
 * How the arms stand round Hoopa's way to the target: in a circle round Unbound, in an arch over one that is small. first: where on it the
 * first one is (0: level with it, to its right), step: to the next; wide: how far from Hoopa's middle they start, in its height and in their px.
 */
const PB_ARM_CIRCLE = { own: { first: -0.88, step: Math.PI / 3, wide: [0.34, 0] }, called: { first: -0.2, step: 0.71, wide: [0.34, 18] } };
/** How far outwards they point. */
const PB_ARM_SPREAD = 0.6;
/** In what order the six strike, by their place on a circle: no two next to each other. */
const PB_ARM_ORDER = [0, 3, 1, 4, 2, 5];
/** How the circle of rings round the target leans to the camera. */
const PB_RINGS_LEAN = 0.36;
/** Where an arm is between two blows: its knuckles that many of its px before its ring. */
const PB_ARM_RESTS = -4;

/**
 * Arms round Hoopa, each before a ring, and the twins of the rings round the target. An arm's `out` is how far its knuckles are past its
 * ring, in its own px: what is past it is not by Hoopa any more but by the target.
 * @param {{ many: number, grows?: number, behind?: boolean }} how many: the arms; grows: how large they are, 1 their own size; behind: the
 *   one ring opens at the target's back, not all round it
 * @returns {{ arms: object[], cell: number, isUnbound: boolean, nearOf: (arm: object) => object, farOf: (arm: object) => object,
 *   reach: (arm: object) => number, follow: () => void, end: () => void }} the arms (ring: how far its two rings are open, 0..1; form, hot:
 *   pbAddArm's; fly: how far the rings have got from Hoopa to the target); nearOf, farOf: an arm's ring by Hoopa and by the target, x and y
 *   in the picture; reach: an arm's `out` with its fist in the target
 */
function pbArmsThroughRings(b, user, target, { many, grows = 1, behind = false }, glow) {
  const isUnbound = user.spec.dex === '0720-0001',
    isArmless = isUnbound && pbAddArmless(user.sp),
    // (Unbound's are as large as its own; those that take shape round another, a good deal larger than itself)
    cell = grows * (isUnbound ? user.scale : Math.max(1.35, user.scale * 0.8)),
    long = PB_ARM_LONG * cell,
    r = 8.5 * cell,
    focal = long * 6,
    rig = { facing: pbLmAngle(user, target), at: pbLmBody(target) },
    start = b.vrng.range(0, Math.PI * 2);
  const arms = Array.from({ length: many }, (_, n) => {
    return { n, round: PB_ARM_ORDER[n], ring: 0, fly: 0, out: PB_ARM_RESTS, form: isUnbound ? 1 : 0, hot: 0 };
  });
  /** A ring in the scene round `middle` (in the picture; `floor`: the ground under it): as the camera shows it. */
  const seen = (middle, floor, place, way) => {
    const { x, y, size } = pbShownAt(place, focal);
    return { middle, place, way, x: middle.x + x, y: middle.y + y, r: r * size, floor: floor + place[1] * PB_VIEW.ground };
  };
  /** An arm's ring by Hoopa. They stand in a circle before it, its arms beside its body, each pointing forwards and a little outwards. */
  const circle = isUnbound ? PB_ARM_CIRCLE.own : PB_ARM_CIRCLE.called,
    wide = many > 1 ? user.bodyH * circle.wide[0] + circle.wide[1] * cell : 0;
  const nearOf = ({ round, n }) => {
    const ahead = [Math.cos(rig.facing), Math.sin(rig.facing), 0],
      a = circle.first + round * circle.step,
      outwards = pbFrom([-ahead[1] * Math.cos(a), ahead[0] * Math.cos(a), 0], [0, 0, 1], Math.sin(a)),
      spread = many > 1 ? PB_ARM_SPREAD : 0,
      way = pbTurnedToSee(pbFrom(ahead.map((at) => at * Math.cos(spread)), outwards, Math.sin(spread))), // prettier-ignore
      body = pbLmBody(user),
      // (a target close by: its rings are not past it)
      far = Math.min(long + 9 * cell, pbLmDistance(user, target) * 0.6) + 1.5 * cell * Math.sin(b.tick * 0.09 + n * 2),
      place = pbFrom(outwards.map((at) => at * wide), way, far); // prettier-ignore
    if (many === 1) place[2] += user.bodyH * 0.1;
    place[2] = Math.max(place[2], r - (user.z + user.bodyH * 0.5)); // (not in the ground)
    return seen(body, user.y, place, way);
  };
  /** Its twin by the target, looking at it: they stand in a circle round it that leans to the camera. */
  const farOf = ({ round }) => {
    const a = behind ? rig.facing : start + (round * Math.PI) / 3,
      lean = behind ? 0 : PB_RINGS_LEAN,
      far = target.radius + long + 5 * cell,
      least = (r - target.z - target.bodyH * 0.5) / far, // (not in the ground)
      z = Math.max(-Math.sin(a) * Math.sin(lean), Math.min(0.9, least)),
      level = Math.sqrt(1 - z * z),
      way = pbTurnedToSee([-Math.cos(a) * level, -Math.sin(a) * level, -z]);
    return { ...seen(rig.at, target.y, pbFrom([0, 0, 0], way, -far), way), far, push: a + Math.PI };
  };
  /** The arm on its side of a ring: what is before the one by Hoopa, or what has come out of the one by the target. */
  const drawArm = (ctx, t, arm, { middle, place, way, x, y }, isFar) => {
    const px = pbPixelPicture(),
      inCells = ({ x, y }) => ({ x: x / cell, y: y / cell }),
      passes = PB_ARM_LONG - arm.out, // px from its elbow where its ring is
      tip = pbFrom(place, way, arm.out * cell),
      shownAt = (at) => {
        const shown = pbShownAt(at, focal);
        return { x: middle.x + shown.x, y: middle.y + shown.y };
      };
    if (isFar && passes < -2)
      for (const [seed, shade] of [[1, 'bolt'], [5, 'boltPink'], [9, 'bolt'], [13, 'boltCore']]) pbAddArmBolt(px, inCells({ x, y }), inCells(shownAt(pbFrom(tip, way, -long))), t, seed + arm.n * 3, shade); // prettier-ignore
    pbAddArm(px, inCells(middle), tip.map((at) => at / cell), way, { ...arm, focal: focal / cell, from: isFar ? passes : -1, to: isFar ? PB_ARM_LONG + 1 : passes, hand: Math.cos(circle.first + arm.round * circle.step) < 0 ? 1 : -1 }); // prettier-ignore
    if (arm.hot > 0.05 && isFar === arm.out > 0) {
      const fist = shownAt(pbFrom(tip, way, -4 * cell));
      glow(ctx, fist.x, fist.y, 11 * cell, [255, 110, 214], 0.5 * arm.hot);
    }
    px.draw(ctx, PB_ARM_SHADES, cell);
  };
  const drawOpen = (ctx, t, at, open) => {
    if (open <= 0.01) return;
    const grown = pbLmEaseOut(Math.min(1, open * 1.15));
    glow(ctx, at.x, at.y, at.r * 2.1 * grown, [255, 60, 190], 0.42 * open);
    pbDrawRing(ctx, { ...at, r: at.r * grown, open, cell }, t);
  };
  /** A ring and its arm, whichever is nearer to the camera over the other. */
  const drawBoth = (ctx, t, arm, at, isFar, isArmThere) => {
    const isArmBehind = pbTowards(at.way) > 0 !== isFar;
    if (isArmThere && isArmBehind) drawArm(ctx, t, arm, at, isFar);
    if (!isFar || arm.fly >= 1) drawOpen(ctx, t, at, arm.ring);
    if (isArmThere && !isArmBehind) drawArm(ctx, t, arm, at, isFar);
  };
  const layer = (y, draw) => b.visual({ layer: 'depth', owner: 'arena', y, draw });
  const visuals = arms.flatMap((arm) => [
    layer(
      () => nearOf(arm).floor,
      (ctx, t) => !user.hidden && drawBoth(ctx, t, arm, nearOf(arm), false, arm.form > 0 && arm.out < PB_ARM_LONG + 1 && (isArmless || !isUnbound)), // prettier-ignore
    ),
    layer(
      () => farOf(arm).floor,
      (ctx, t) => {
        if (target.hidden) return;
        const at = farOf(arm);
        // (on its way there: a small empty hoop of gold, turning over in an arc)
        if (arm.fly > 0 && arm.fly < 1) {
          const from = nearOf(arm),
            u = arm.fly;
          pbDrawRing(ctx, { x: pbLmLerp(from.x, at.x, u), y: pbLmLerp(from.y, at.y, u) - Math.sin(u * Math.PI) * 40, r: pbLmLerp(from.r * 0.5, at.r * 0.8, u), facing: rig.facing + u * 9, open: 0, cell }, t); // prettier-ignore
        }
        drawBoth(ctx, t, arm, at, true, arm.out > 0);
      },
    ),
  ]);
  const action = user.action,
    end = () => {
      for (const visual of visuals) visual.dead = true;
      user.pbHoopsAway = false;
      if (user.anim === 'Armless') user.play('Idle', { loop: true });
    };
  // (broken off, the engine drops the action, and nothing of it runs on)
  b.visual({
    layer: 'ground',
    owner: 'arena',
    update() {
      if (user.action === action && !user.fainted) return false;
      end();
      return true;
    },
  });
  user.pbHoopsAway = true; // (its aura's rings are these now: patch 92)
  if (isArmless) user.play('Armless', { loop: true });
  return {
    arms,
    cell,
    farOf,
    nearOf,
    isUnbound,
    reach: (arm) => (farOf(arm).far - target.radius * 0.3) / cell,
    /** Where its fist is, by the target. */
    fistOf(arm) {
      const { middle, place, way } = farOf(arm),
        { x, y } = pbShownAt(pbFrom(place, way, arm.out * cell), focal);
      return { x: middle.x + x, y: middle.y + y };
    },
    /** The rings keep to the target, and Hoopa to it, once a tick. */
    follow() {
      const body = pbLmBody(target);
      rig.at = { x: pbLmLerp(rig.at.x, body.x, 0.5), y: pbLmLerp(rig.at.y, body.y, 0.5) };
      rig.facing = pbLmTurnTo(user, target, rig.facing, 0.2);
    },
    end,
  };
}
