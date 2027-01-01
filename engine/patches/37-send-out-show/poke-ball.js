// The Poké Ball of a send-out (engine patch 37-send-out-show, prelude.js): a round, glossy ball that spins as it flies, and opens on the
// hinge at its back, its mouth towards the Pokémon and full of white light, as in the anime. The engine's own was a flat disc of 7 px
// whose lower half slid down a little to show it open.
//
// It is two half spheres looked at from a little in front of the hinge, worked out ray by ray (pbPokeBallPixels) and kept as pictures
// (pbPokeBallPicture), one for each way it is turned and each step of its lid.

/**
 * The ball, radians: how far each half swings back when open; how far its front is turned to the viewer, shut (its marks show) and open;
 * and how far an open ball leans, its coloured half to the viewer: that one is seen from outside, the other from inside.
 */
const PB_BALL_SHAPE = { swing: 0.47, facing: 1.08, facingOpen: 0.08, leanOpen: 0.5 };
/** Its parts, as shares of its radius: the dark band along the edge of each half, the button; and the dark ring round the button (a cosine). */
const PB_BALL_PARTS = { band: 0.09, button: 0.2, ring: 0.945 };
/** The colours of the light inside it [r, g, b]: at the bottom of a half, and at its edge. Those outside are its kind's (ball-kinds.js). */
const PB_BALL_INSIDE = { deep: [255, 255, 255], lip: [74, 140, 226] };
/** How much of its light an open ball's outside catches, most at the front. */
const PB_BALL_SHINE = 0.4;
/** The light falls on it from the upper left, in front (x right, y down, z to the viewer; length 1). */
const PB_BALL_LIGHT = [-0.42, -0.66, 0.62];
/** Its pictures: the radius it is drawn at and rays a pixel each way; ways it is turned and steps of the lid; and how many are kept. */
const PB_BALL_PICTURE = { radius: 20, rays: 2, turns: 32, lids: 8, kept: 240 };
/** The picture's half width in radii: an open ball reaches further than a shut one. */
const PB_BALL_REACH = 1.95;

const pbDot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const pbMix3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const pbCross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** k1 * a + k2 * b. */
const pbAlong = (a, k1, b, k2) => [a[0] * k1 + b[0] * k2, a[1] * k1 + b[1] * k2, a[2] * k1 + b[2] * k2];

/** A colour of the ball's outside, lit: matt light, a gloss, and a darker edge that sets it off from the ground. */
function pbBallLit(rgb, normal) {
  const lit = pbDot(normal, PB_BALL_LIGHT),
    gloss = Math.max(0, 2 * lit * normal[2] - PB_BALL_LIGHT[2]) ** 22,
    shade = (0.56 + 0.54 * Math.max(0, lit)) * Math.min(1, 0.45 + normal[2] * 1.7);
  return pbMix3([rgb[0] * shade, rgb[1] * shade, rgb[2] * shade], [255, 255, 255], 0.85 * gloss);
}

/**
 * The ball as pixels.
 * @param {number} angle  where its mouth points on the screen, radians (0 right, a quarter turn down)
 * @param {boolean} isFlipped  its coloured half on the other side of the mouth: a ball that opens to the left keeps it on top
 * @param {number} lid  0 shut to 1 open
 * @param {string} kind  a key of PB_BALL_KINDS
 * @param {{ radius: number, rays: number }} [picture]  px, and rays a pixel each way
 * @returns {{ size: number, data: Uint8ClampedArray }} size × size pixels, RGBA, the shut ball's middle in the middle
 */
function pbPokeBallPixels(angle, isFlipped, lid, kind, { radius, rays } = PB_BALL_PICTURE) {
  const size = Math.ceil(radius * PB_BALL_REACH) * 2,
    data = new Uint8ClampedArray(size * size * 4);
  const { swing, facing: shut, facingOpen, leanOpen } = PB_BALL_SHAPE,
    facing = shut + (facingOpen - shut) * Math.min(1, lid),
    lean = leanOpen * Math.min(1, lid),
    side = isFlipped ? -1 : 1;
  // front: where the mouth and the button are; up: to the coloured half; across: the hinge's line
  const front = [Math.cos(facing) * Math.cos(angle), Math.cos(facing) * Math.sin(angle), Math.sin(facing)],
    level = [side * Math.sin(angle), -side * Math.cos(angle), 0],
    up = pbAlong(level, Math.cos(lean), pbCross(front, level), -side * Math.sin(lean)),
    across = pbCross(front, up);
  const cos = Math.cos(swing * lid),
    sin = Math.sin(swing * lid);
  const { top, bottom, band, button: buttonRgb, marks } = PB_BALL_KINDS[kind];
  // each half turned about the hinge (front * -1): its pole, its own front, and its middle
  const halves = [1, -1].map((way) => {
    const ownFront = pbAlong(front, cos, up, way * sin);
    return { way, pole: pbAlong(up, way * cos, front, -sin), ownFront, middle: pbAlong(front, -1, ownFront, 1) };
  });
  const button = { middle: pbAlong(halves[0].middle, 1, halves[0].ownFront, 0.88) };

  /** What the ray at (x, y), in radii, meets first: its colour, or null. */
  const colourAt = (x, y) => {
    let nearest = -Infinity,
      met = null, // the half it meets, where on it, and how high over the half's edge
      at = null,
      height = 0;
    for (const half of halves) {
      const { pole, middle } = half,
        dx = x - middle[0],
        dy = y - middle[1],
        left = 1 - dx * dx - dy * dy;
      if (left < 0) continue;
      const depth = Math.sqrt(left),
        flat = dx * pole[0] + dy * pole[1];
      // the near side of the ball, or, where that is the other half's, this half's inside
      const z = flat + depth * pole[2] >= 0 ? depth : flat - depth * pole[2] >= 0 ? -depth : null;
      if (z === null || middle[2] + z <= nearest) continue;
      nearest = middle[2] + z;
      met = half;
      at = [dx, dy, z];
      height = flat + z * pole[2];
    }
    const bx = (x - button.middle[0]) / PB_BALL_PARTS.button,
      by = (y - button.middle[1]) / PB_BALL_PARTS.button,
      left = 1 - bx * bx - by * by;
    if (left >= 0 && button.middle[2] + Math.sqrt(left) * PB_BALL_PARTS.button > nearest) {
      const normal = [bx, by, Math.sqrt(left)];
      return pbBallLit(buttonRgb, normal);
    }
    if (!met) return null;
    if (at[2] < 0) return height < PB_BALL_PARTS.band ? band : pbMix3(PB_BALL_INSIDE.lip, PB_BALL_INSIDE.deep, Math.min(1, height * 1.4)); // inside: its light
    const forward = pbDot(at, met.ownFront);
    if (height < PB_BALL_PARTS.band || forward > PB_BALL_PARTS.ring) return pbBallLit(band, at);
    let rgb = met.way > 0 ? top : bottom;
    if (marks.length) {
      const side = pbDot(at, across);
      for (const [markRgb, isOn] of marks) if (isOn(side, met.way * height, forward)) rgb = markRgb;
    }
    return pbMix3(pbBallLit(rgb, at), PB_SEND_OUT_LIGHT.glow, PB_BALL_SHINE * Math.min(1, lid) * Math.max(0, forward));
  };

  for (let row = 0; row < size; row++)
    for (let column = 0; column < size; column++) {
      let met = 0,
        red = 0,
        green = 0,
        blue = 0;
      for (let ray = 0; ray < rays * rays; ray++) {
        const colour = colourAt(
          (column + ((ray % rays) + 0.5) / rays - size / 2) / radius,
          (row + (Math.floor(ray / rays) + 0.5) / rays - size / 2) / radius,
        );
        if (colour) (met++, (red += colour[0]), (green += colour[1]), (blue += colour[2]));
      }
      if (!met) continue;
      const at = (row * size + column) * 4;
      data[at] = red / met;
      data[at + 1] = green / met;
      data[at + 2] = blue / met;
      data[at + 3] = (255 * met) / (rays * rays);
    }
  return { size, data };
}

/** The ball's pictures made so far, by what they show. */
const pbBallPictures = new Map();

/** The ball's picture nearest to the way it is turned and its lid (as pbPokeBallPixels). */
function pbPokeBallPicture(angle, isFlipped, lid, kind) {
  const { turns, lids, kept } = PB_BALL_PICTURE,
    turn = ((Math.round((angle / (Math.PI * 2)) * turns) % turns) + turns) % turns,
    step = Math.round(lid * lids),
    key = [turn, isFlipped, step, kind].join();
  let picture = pbBallPictures.get(key);
  if (!picture) {
    if (pbBallPictures.size >= kept) pbBallPictures.clear();
    const { size, data } = pbPokeBallPixels((turn / turns) * Math.PI * 2, isFlipped, step / lids, kind);
    picture = Object.assign(document.createElement('canvas'), { width: size, height: size });
    picture.getContext('2d').putImageData(new ImageData(data, size, size), 0, 0);
    pbBallPictures.set(key, picture);
  }
  return picture;
}

/**
 * Moves the ball's lid on, each tick, towards open or shut (ball.open): it springs open, a little too far, and settles.
 * @param {{ open: boolean, lid?: number, swing?: number }} ball
 */
function pbPokeBallStep(ball) {
  ball.lid ??= 0;
  ball.swing = ((ball.swing ?? 0) + ((ball.open ? 1 : 0) - ball.lid) * 0.3) * 0.66;
  ball.lid = Math.max(0, ball.lid + ball.swing);
}

/**
 * Draws the ball, in the glow of its light while it is open.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ x: number, y: number, z: number, rot: number, isFlipped?: boolean, lid?: number, radius?: number }} ball  arena px
 * @param {string} kind  a key of PB_BALL_KINDS
 */
function pbDrawPokeBall(ctx, { x, y, z, rot, isFlipped = false, lid = 0, radius = 3 }, kind) {
  const half = radius * PB_BALL_REACH;
  ctx.save();
  ctx.imageSmoothingEnabled = true; // (a round, smooth ball at any zoom)
  pbRecallHalo(ctx, x, y - z, radius * 2.9, PB_SEND_OUT_LIGHT.glow, 1.15 * Math.min(1, lid));
  ctx.drawImage(pbPokeBallPicture(rot, isFlipped, Math.min(1.1, lid), kind), x - half, y - z - half, half * 2, half * 2);
  ctx.restore();
}
