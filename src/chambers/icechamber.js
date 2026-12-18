// The ice chamber: a sliding-on-ice puzzle room (rules in icerules.js) played by the lead Pokémon's walking sprite. The player
// slides on ice until something stops them and must break every thin ice tile (it breaks when walked off) to open the exit;
// stepping onto broken ice is a fall back to the start. paintRoom() paints the whole room once as pixel art (snow, ice and thin
// ice floor, frozen walls, the back wall with an ornament panel and the back door, icicles, crystals, snow mounds, light shafts,
// entrance stairs), paintSprites() the holes, crack overlays, glows and shadows; createIceChamber() runs the game in a host
// element: keyboard, gamepad and touch pad input, animation, sounds, camera. lroom.js starts it with ICE_CSS; the walker loader,
// screen styles and touch pad come from chamber.js.

import { parse, newState, tryMove, look, isOpen, restartState, DIRS, TILE } from './icerules.js';
import { actionOfKey, startPad, STEER } from '../shared/controls.js';
import { loadWalker, frameAt, paintPad, CHAMBER_CSS } from './chamber.js';
import {
  hash,
  smooth as valueNoise,
  fbm,
  rng,
  clamp01,
  mix,
  mul as scaleColor,
  addc as addColor,
  ramp,
  dith as dither,
  md as wrap,
  THEMES,
  ORNAMENT,
  ornamentLine,
  paintDotPanel,
  paintCrystal,
  paintSnowMound,
  paintIcicle,
  makeBeam,
} from './roompaint.js';
// Room layout in pixels: tiles of TILE_SIZE (TILE is the tile kinds of icerules.js), margins around the plan (the top one shows
// the back wall), the front face of a wall (the bottom FACE_HEIGHT pixels of a wall tile with floor below it), and animation
// times: a walk, a slide (30 ms plus SLIDE_TILE_MS per tile slid, at least SLIDE_MIN_MS), thin ice breaking, a fall through a
// hole and the fade to dark before the room restarts.
const THEME = THEMES.ice,
  TILE_SIZE = 24,
  MARGIN_X = 16,
  MARGIN_TOP = 34,
  MARGIN_BOTTOM = 2,
  ORIGIN_X = MARGIN_X,
  ORIGIN_Y = MARGIN_TOP,
  FACE_HEIGHT = 10,
  FACE_TOP = TILE_SIZE - FACE_HEIGHT,
  WALK_MS = 165,
  SLIDE_TILE_MS = 58,
  SLIDE_MIN_MS = 110,
  BREAK_MS = 520,
  FALL_MS = 560,
  FADE_MS = 340,
  // The dark frame round the open back door picture.
  OUTLINE = [10, 16, 30],
  // The warm light behind the back door, and its brightest part.
  GOLD = [255, 214, 120],
  BRIGHT = [255, 242, 204],
  // Floor colours: snow (shades, dark to light, and its shadow tone), clear ice and its glints and deep patches, thin ice with
  // its cracks and edge, and the dark water seen through a hole (dark to light).
  SNOW_RAMP = [
    [204, 218, 234],
    [220, 231, 243],
    [233, 241, 249],
    [244, 248, 253],
  ],
  SNOW_SHADE = [164, 186, 212],
  WHITE = [255, 255, 255],
  ICE_RAMP = [
    [40, 98, 158],
    [58, 122, 182],
    [80, 148, 204],
    [108, 174, 222],
    [146, 202, 238],
  ],
  ICE_SHINE = [232, 248, 255],
  ICE_DEEP = [22, 58, 104],
  THIN_RAMP = [
    [150, 194, 224],
    [168, 208, 234],
    [186, 222, 242],
    [204, 234, 248],
  ],
  CRACK_COLOR = [26, 52, 88],
  THIN_EDGE = [84, 132, 176],
  HOLE_RAMP = [
    [4, 8, 18],
    [8, 16, 32],
    [16, 32, 58],
    [30, 60, 98],
    [56, 104, 150],
    [100, 160, 204],
  ],
  // 4 × 4 ordered dithering threshold at a pixel, as in roompaint.js.
  BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5],
  bayer = (x, y) => (BAYER[(x & 3) + (y & 3) * 4] + 0.5) / 16,
  smoothstep = (value) => value * value * (3 - 2 * value),
  // Rounds a colour to even channel values, for a slightly posterised look.
  quantize = (color) => [Math.round(color[0] / 2) * 2, Math.round(color[1] / 2) * 2, Math.round(color[2] / 2) * 2],
  rgba = (color, alpha = 1) => `rgba(${color[0] | 0},${color[1] | 0},${color[2] | 0},${alpha})`,
  makeCanvas = (width, height) => {
    const canvas = document.createElement('canvas');
    return ((canvas.width = width), (canvas.height = height), canvas);
  };
/** A canvas painted pixel by pixel: colorAt(x, y) gives [r, g, b] or [r, g, b, a], or nothing to leave it clear. */
function paintCanvas(width, height, colorAt) {
  const canvas = makeCanvas(width, height),
    ctx = canvas.getContext('2d'),
    image = ctx.createImageData(width, height),
    pixels = image.data;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const color = colorAt(x, y);
      if (!color) continue;
      const index = (y * width + x) * 4;
      ((pixels[index] = color[0]), (pixels[index + 1] = color[1]), (pixels[index + 2] = color[2]), (pixels[index + 3] = color[3] ?? 255));
    }
  return (ctx.putImageData(image, 0, 0), canvas);
}
/**
 * The cracks of a thin ice tile as a TILE_SIZE × TILE_SIZE mask (1 on a crack), seeded by the tile: cracks run out from a point
 * near the middle, each bent once, and a ring of lines joins them. The stressed pattern (drawn over thin ice under the walker
 * and as it breaks) has 4 cracks, most of them drawn, with short forks and more ring links. Cracks stay 3 pixels inside the
 * tile's edge.
 */
function crackMask(tile, stressed = false) {
  const mask = new Uint8Array(TILE_SIZE * TILE_SIZE),
    random = rng(tile * 7919 + (stressed ? 71 : 13)),
    mark = (x, y) => {
      x >= 3 && y >= 3 && x <= 20 && y <= 20 && (mask[y * TILE_SIZE + x] = 1);
    },
    // A one-pixel line (Bresenham).
    line = (x, y, toX, toY) => {
      ((x = Math.round(x)), (y = Math.round(y)), (toX = Math.round(toX)), (toY = Math.round(toY)));
      const dx = Math.abs(toX - x),
        dy = -Math.abs(toY - y),
        stepX = x < toX ? 1 : -1,
        stepY = y < toY ? 1 : -1;
      let error = dx + dy;
      for (; mark(x, y), !(x === toX && y === toY);) {
        const doubled = 2 * error;
        (doubled >= dy && ((error += dy), (x += stepX)), doubled <= dx && ((error += dx), (y += stepY)));
      }
    },
    centerX = 11.5 + random.range(-2.5, 2.5),
    centerY = 11.5 + random.range(-2.5, 2.5),
    branches = stressed ? 4 : 5 + random.int(0, 2),
    startAngle = random.range(0, Math.PI * 2),
    ringPoints = [];
  for (let i = 0; i < branches; i++) {
    const angle = startAngle + (i / branches) * Math.PI * 2 + random.range(-0.35, 0.35),
      length = random.range(9, 14),
      bendAngle = angle + random.range(-0.5, 0.5),
      bendRadius = length * random.range(0.35, 0.6),
      bendX = centerX + Math.cos(bendAngle) * bendRadius,
      bendY = centerY + Math.sin(bendAngle) * bendRadius;
    (!stressed || random.chance(0.8)) &&
      (line(centerX, centerY, bendX, bendY), line(bendX, bendY, centerX + Math.cos(angle) * length, centerY + Math.sin(angle) * length));
    // A point on each crack for the ring, and sometimes a short fork from the bend.
    const ringRadius = random.range(4.5, 7);
    if (
      (ringPoints.push([centerX + Math.cos(angle) * ringRadius, centerY + Math.sin(angle) * ringRadius]), stressed && random.chance(0.7))
    ) {
      const forkAngle = angle + random.range(-1, 1);
      line(bendX, bendY, bendX + Math.cos(forkAngle) * 5, bendY + Math.sin(forkAngle) * 5);
    }
  }
  for (let i = 0; i < ringPoints.length; i++)
    if (random.chance(stressed ? 0.9 : 0.55)) {
      const [fromX, fromY] = ringPoints[i],
        [toX, toY] = ringPoints[(i + 1) % ringPoints.length];
      line(fromX, fromY, toX, toY);
    }
  return mask;
}
/**
 * Paints the room once. An exit in the top row becomes a door in the back wall (door, see paintBackDoor); stairs lead down
 * from the start when it is in the bottom row or the tile below it is wall (entrance). Up to three light shafts fall on the
 * most open tiles. Returns the picture (canvas, W, H) and what createIceChamber animates: shafts, beams, snow flakes in the
 * shafts, the ornament dots and their glow, lightAt(x, y) (0.74–1.2), the door, the floor line under the back wall (footY), the
 * back wall's top (backTop) and panes (a copy of each thin ice tile's picture, for its breaking animation).
 */
function paintRoom(room, rows) {
  const width = room.W * TILE_SIZE + 2 * MARGIN_X,
    height = room.H * TILE_SIZE + MARGIN_TOP + MARGIN_BOTTOM,
    size = width * height,
    exitRow = room.exit >= 0 ? Math.floor(room.exit / room.W) : -1,
    exitCol = room.exit >= 0 ? room.exit % room.W : -1,
    hasBackDoor = exitRow === 0;
  hasBackDoor && (rows = rows.map((row, index) => (index === 0 ? row.slice(0, exitCol) + '#' + row.slice(exitCol + 1) : row)));
  // Plan lookups (outside is wall; the exit is painted as wall), pixel to tile; backRow is the first row with an open tile (at
  // least 1).
  const charAt = (tx, ty) => (tx < 0 || ty < 0 || tx >= room.W || ty >= room.H ? '#' : (rows[ty][tx] ?? '#')),
    isWall = (tx, ty) => charAt(tx, ty) === '#' || charAt(tx, ty) === 'E',
    tileAt = (tx, ty) => {
      const char = charAt(tx, ty);
      return char === '~' ? TILE.ICE : char === 'x' ? TILE.THIN : char === '#' || char === 'E' ? TILE.WALL : TILE.SNOW;
    },
    tileX = (px) => Math.floor((px - ORIGIN_X) / TILE_SIZE),
    tileY = (py) => Math.floor((py - ORIGIN_Y) / TILE_SIZE);
  let backRow = 0;
  for (
    ;
    backRow < room.H - 1 &&
    Array.from(
      {
        length: room.W,
      },
      (_, tx) => isWall(tx, backRow),
    ).every(Boolean);
  )
    backRow++;
  backRow = Math.max(1, backRow);
  // What each pixel is: floor, the top of a wall, the front face of a wall, or the back wall (the tall wall at the top of the
  // room, with a ragged top edge backTop). For faces and the back wall, faceDepth is how far up from the bottom the pixel is
  // and faceSize the whole height.
  const FLOOR = 0,
    ROCK = 1,
    FACE = 2,
    BACK = 3,
    kinds = new Uint8Array(size),
    faceDepth = new Int16Array(size),
    faceSize = new Int16Array(size),
    backTop = (px) => 3 + Math.round((valueNoise(px, 0, 23, 41) - 0.5) * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const index = y * width + x,
        tx = tileX(x),
        ty = tileY(y),
        yInTile = y - ORIGIN_Y - ty * TILE_SIZE;
      if (!isWall(tx, ty)) {
        kinds[index] = FLOOR;
        continue;
      }
      if (((kinds[index] = ROCK), tx < 0 || tx >= room.W)) continue;
      const backBottom = isWall(tx, backRow) ? ORIGIN_Y + (backRow - 1) * TILE_SIZE : ORIGIN_Y + backRow * TILE_SIZE;
      if (y < backBottom) {
        const top = backTop(x);
        y >= top && ((kinds[index] = BACK), (faceDepth[index] = backBottom - y), (faceSize[index] = backBottom - top));
        continue;
      }
      ty >= 1 &&
        yInTile >= FACE_TOP &&
        !isWall(tx, ty + 1) &&
        ty + 1 < room.H &&
        ((kinds[index] = FACE), (faceDepth[index] = TILE_SIZE - yInTile), (faceSize[index] = FACE_HEIGHT));
    }
  // Distance of each pixel to the nearest floor / wall boundary (two-pass chamfer), for shading along the edges.
  const edgeDistance = new Float32Array(size);
  {
    const isSolid = (index) => kinds[index] !== FLOOR;
    for (let index = 0; index < size; index++) edgeDistance[index] = 1e4;
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const index = y * width + x,
          solid = isSolid(index);
        ((x > 0 && isSolid(index - 1) !== solid) ||
          (y > 0 && isSolid(index - width) !== solid) ||
          (x < width - 1 && isSolid(index + 1) !== solid) ||
          (y < height - 1 && isSolid(index + width) !== solid)) &&
          (edgeDistance[index] = 1);
      }
    const relax = (index, from, cost) => {
      edgeDistance[from] + cost < edgeDistance[index] &&
        isSolid(index) === isSolid(from) &&
        (edgeDistance[index] = edgeDistance[from] + cost);
    };
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const index = y * width + x;
        (x > 0 && relax(index, index - 1, 1),
          y > 0 &&
            (relax(index, index - width, 1),
            x > 0 && relax(index, index - width - 1, 1.4),
            x < width - 1 && relax(index, index - width + 1, 1.4)));
      }
    for (let y = height - 1; y >= 0; y--)
      for (let x = width - 1; x >= 0; x--) {
        const index = y * width + x;
        (x < width - 1 && relax(index, index + 1, 1),
          y < height - 1 &&
            (relax(index, index + width, 1),
            x < width - 1 && relax(index, index + width + 1, 1.4),
            x > 0 && relax(index, index + width - 1, 1.4)));
      }
  }
  // Per column, the first row below the back wall.
  const footY = new Int16Array(width);
  for (let x = 0; x < width; x++) {
    let y = 0;
    for (; y < height && kinds[y * width + x] !== BACK;) y++;
    for (; y < height && kinds[y * width + x] === BACK;) y++;
    footY[x] = y;
  }
  // The entrance stairs: from 13 pixels into the start tile when it is in the bottom row (own), else in the tile below it if
  // that is wall.
  const startCol = room.start % room.W,
    startRow = Math.floor(room.start / room.W),
    entrance =
      startRow === room.H - 1
        ? {
            x: ORIGIN_X + startCol * TILE_SIZE,
            y: ORIGIN_Y + startRow * TILE_SIZE + 13,
            own: true,
          }
        : isWall(startCol, startRow + 1)
          ? {
              x: ORIGIN_X + startCol * TILE_SIZE,
              y: ORIGIN_Y + (startRow + 1) * TILE_SIZE,
              own: false,
            }
          : null;
  // The back door: its slab in the back wall, 20 pixels wide, standing on the floor line.
  let door = null;
  if (hasBackDoor) {
    const x0 = ORIGIN_X + exitCol * TILE_SIZE + 2,
      doorWidth = 20,
      bottom = footY[x0 + 10],
      y0 = Math.max(ORIGIN_Y + 2, bottom - 40);
    door = {
      x0: x0,
      w: doorWidth,
      y0: y0,
      h: bottom - y0,
      cx: x0 + doorWidth / 2,
      y1: bottom,
    };
  }
  // Areas kept free of decor (round the back door and the entrance stairs); openTiles are candidate shaft tiles.
  const keepClear = [
      door && [door.x0 - 10, door.y0 - 6, door.x0 + door.w + 10, door.y1 + 4],
      entrance && [entrance.x - 8, entrance.y - 10, entrance.x + TILE_SIZE + 8, height],
    ].filter(Boolean),
    isKept = (px, py) => keepClear.some(([left, top, right, bottom]) => px >= left && px <= right && py >= top && py <= bottom),
    openTiles = [];
  for (let ty = 0; ty < room.H; ty++)
    for (let tx = 0; tx < room.W; tx++)
      if (!isWall(tx, ty)) {
        let open = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) isWall(tx + dx, ty + dy) || open++;
        openTiles.push({
          tx: tx,
          ty: ty,
          n: open + (ty < room.H / 2 ? 0.5 : 0) - Math.abs(tx - room.W / 2) * 0.05 + (tileAt(tx, ty) === TILE.SNOW ? 0.4 : 0),
        });
      }
  // The shafts: the most open tile first (snow tiles score a little higher), then tiles as far as possible from the ones taken
  // (1–3 by room size).
  const shaftTiles = [];
  {
    const count = Math.max(1, Math.min(3, Math.round((room.W * room.H) / 90))),
      best = openTiles.reduce((a, b) => (b.n > a.n ? b : a), openTiles[0]);
    for (best && shaftTiles.push(best); shaftTiles.length < count;) {
      let farthest = null,
        farthestGap = -1;
      for (const tile of openTiles) {
        if (tile.n < 7) continue;
        const gap = Math.min(...shaftTiles.map((other) => Math.hypot(other.tx - tile.tx, other.ty - tile.ty)));
        gap > farthestGap && ((farthestGap = gap), (farthest = tile));
      }
      if (!farthest || farthestGap < 4) break;
      shaftTiles.push(farthest);
    }
  }
  const shafts = shaftTiles.map((tile, i) => {
      const x = ORIGIN_X + tile.tx * TILE_SIZE + 12,
        y = ORIGIN_Y + tile.ty * TILE_SIZE + 13;
      return {
        x: x,
        y: y,
        rx: i ? 15 : 18,
        ry: i ? 8 : 9,
        top: y,
        lean: -0.16,
        a: i ? 0.8 : 1,
      };
    }),
    // How lit a pixel is by the shafts (0–1).
    shaftLight = (px, py) => {
      let light = 0;
      for (const shaft of shafts)
        light = Math.max(light, shaft.a * (1 - Math.hypot((px - shaft.x) / (shaft.rx * 1.35), (py - shaft.y) / (shaft.ry * 1.45))));
      return light;
    },
    image = new ImageData(width, height),
    pixels = image.data,
    // Painter access to the room picture (outside it reads as the dark colour).
    setPixel = (px, py, color) => {
      if (px < 0 || py < 0 || px >= width || py >= height) return;
      const index = (py * width + px) * 4;
      ((pixels[index] = color[0]), (pixels[index + 1] = color[1]), (pixels[index + 2] = color[2]), (pixels[index + 3] = 255));
    },
    getPixel = (px, py) => {
      if (px < 0 || py < 0 || px >= width || py >= height) return THEME.dark;
      const index = (py * width + px) * 4;
      return [pixels[index], pixels[index + 1], pixels[index + 2]];
    },
    // A wall face or the back wall at a pixel: rock strata (wider on the back wall) with frost along their tops, glazed streaks,
    // dark at the top of the back wall, frost on the top edge of a face.
    wallColor = (px, py, depth, faceHeight, back) => {
      const share = depth / faceHeight,
        band = back ? 6 : 4,
        layer = depth + (valueNoise(px, 0, 31, 9) - 0.5) * (back ? 9 : 3) + (valueNoise(px, 0, 9, 10) - 0.5) * 2.4,
        stratum = Math.floor(layer / band),
        inBand = layer - stratum * band;
      let shade = back ? 0.68 - share * 0.62 : 0.62 - share * 0.22;
      ((shade += (hash(stratum, 0, 35) - 0.5) * 0.22 + (fbm(px * 1.5, py * 3, 36) - 0.5) * 0.18),
        inBand > band - 1.1 ? (shade += 0.13) : inBand < 0.9 && (shade -= 0.15));
      const glaze = valueNoise(px * 0.5, 0, 3, 39);
      glaze > 0.66 && (shade += (0.1 * (glaze - 0.66)) / 0.34);
      let color = ramp(THEME.wall, dither(clamp01(shade), 7, px, py) * 0.999);
      return (
        inBand > band - 1.1 && hash(px >> 1, stratum, 87) < 0.7 && (color = mix(color, THEME.frost, back ? 0.4 * (1 - share) : 0.45)),
        glaze > 0.72 && wrap(px, 2) === 0 && (color = mix(color, THEME.glaze, 0.25)),
        depth <= (back ? 2 : 1) && (color = mix(THEME.wall[1], THEME.crevice, 0.4)),
        back && share > 0.78 && (color = mix(color, THEME.dark, clamp01((share - 0.78) / 0.22))),
        !back && depth === faceHeight && (color = mix(color, THEME.frost, 0.7)),
        color
      );
    },
    crackMasks = new Map();
  for (const tile of room.thin) crackMasks.set(tile, crackMask(tile));
  // 1 where snow from a neighbouring snow tile spills over the edge of an ice or thin ice tile (a ragged border 1–3 pixels wide),
  // else 0.
  const snowFringe = (px, py, tx, ty, xInTile, yInTile) => {
    if (tileAt(tx, ty) === TILE.SNOW) return 0;
    const coin = (x, y) => (hash(x, y, 140) < 0.5 ? 1 : 0);
    let fringe = 0;
    return (
      tileAt(tx - 1, ty) === TILE.SNOW && xInTile < 1 + coin(py >> 1, 1) + (hash(py, 2, 141) < 0.2 ? 1 : 0) && (fringe = 1),
      tileAt(tx + 1, ty) === TILE.SNOW && TILE_SIZE - 1 - xInTile < 1 + coin(py >> 1, 3) && (fringe = 1),
      tileAt(tx, ty - 1) === TILE.SNOW && yInTile < 1 + coin(px >> 1, 5) + (hash(px, 6, 141) < 0.2 ? 1 : 0) && (fringe = 1),
      tileAt(tx, ty + 1) === TILE.SNOW && TILE_SIZE - 1 - yInTile < 1 + coin(px >> 1, 7) && (fringe = 1),
      fringe
    );
  };
  // The base picture: the floor (snow, ice or thin ice, lit by the shafts, darker along the walls), wall faces, and the tops of
  // walls (rock strata, frost and a lip along their edges).
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const index = y * width + x,
        kind = kinds[index],
        edge = edgeDistance[index];
      let color;
      if (kind === FLOOR) {
        const tx = tileX(x),
          ty = tileY(y),
          xInTile = x - ORIGIN_X - tx * TILE_SIZE,
          yInTile = y - ORIGIN_Y - ty * TILE_SIZE,
          surface = tileAt(tx, ty),
          fringe = snowFringe(x, y, tx, ty, xInTile, yInTile);
        if (surface === TILE.SNOW || fringe) {
          // Snow: drifts of shade, a light emboss from the noise, specks, tile seams and shading where it meets ice.
          const snowTone = clamp01(0.42 + (fbm(x * 0.9, y * 0.9, 120) - 0.5) * 0.9 + (valueNoise(x, y, 7, 121) - 0.5) * 0.25);
          color = ramp(SNOW_RAMP, dither(snowTone, 4, x, y) * 0.999);
          const drift = valueNoise(x + y * 0.4, y, 9, 122);
          drift > 0.6 && (color = mix(color, SNOW_SHADE, 0.38 * dither(clamp01((drift - 0.6) / 0.2), 3, x, y)));
          const bump = valueNoise(x, y, 5, 132),
            bumpNext = valueNoise(x + 1, y + 1, 5, 132);
          bumpNext - bump > 0.07 ? (color = mix(color, SNOW_SHADE, 0.22)) : bump - bumpNext > 0.07 && (color = mix(color, WHITE, 0.5));
          const speck = hash(x, y, 123);
          (speck < 0.012 ? (color = WHITE) : speck > 0.985 && (color = mix(color, SNOW_SHADE, 0.5)),
            fringe
              ? (color = mix(color, SNOW_SHADE, 0.15))
              : (xInTile === 0 &&
                  tileAt(tx - 1, ty) !== TILE.SNOW &&
                  tileAt(tx - 1, ty) !== TILE.WALL &&
                  (color = mix(color, SNOW_SHADE, 0.3)),
                yInTile === TILE_SIZE - 1 &&
                  tileAt(tx, ty + 1) !== TILE.SNOW &&
                  tileAt(tx, ty + 1) !== TILE.WALL &&
                  (color = mix(color, SNOW_SHADE, 0.45)),
                (xInTile === 0 || yInTile === 0) && (color = mix(color, SNOW_SHADE, 0.12))));
        } else if (surface === TILE.ICE) {
          // Ice: deep patches, diagonal shine streaks every 34 pixels, glints, hairlines, a bevel on the tile edges and a shadow
          // just right of and below the snow fringe.
          let iceTone = 0.5 + (valueNoise(x, y, 16, 124) - 0.5) * 0.55 + (valueNoise(x, y, 6, 125) - 0.5) * 0.18;
          color = ramp(ICE_RAMP, dither(clamp01(iceTone), 5, x, y) * 0.999);
          const deep = fbm(x * 1.1, y * 1.1, 126);
          deep < 0.36 && (color = mix(color, ICE_DEEP, 0.35 * dither(clamp01((0.36 - deep) / 0.1), 3, x, y)));
          const streakPos = x + y * 0.55 + (valueNoise(x, y, 11, 127) - 0.5) * 10,
            streak = wrap(Math.floor(streakPos), 34);
          (streak < 2
            ? (color = mix(color, ICE_SHINE, 0.55))
            : streak < 4
              ? (color = mix(color, ICE_SHINE, 0.22))
              : streak === 9 && (color = mix(color, ICE_SHINE, 0.18)),
            hash(x, y, 128) < 0.006 && (color = ICE_SHINE),
            Math.abs(valueNoise(x * 0.4, y * 0.4, 4, 129) - 0.5) < 0.008 && (color = mix(color, ICE_SHINE, 0.4)),
            xInTile === 0 || yInTile === 0
              ? (color = scaleColor(color, 0.9))
              : (xInTile === 1 || yInTile === 1) && (color = mix(color, ICE_SHINE, 0.12)),
            (snowFringe(x - 1, y, tx, ty, xInTile - 1, yInTile) || snowFringe(x, y - 1, tx, ty, xInTile, yInTile - 1)) &&
              (color = scaleColor(color, 0.78)));
        } else {
          // Thin ice: pale, with its cracks (lit on their lower right) and a framed edge.
          const cracks = crackMasks.get(ty * room.W + tx);
          let thinTone = 0.5 + (fbm(x * 1.6, y * 1.6, 130) - 0.5) * 0.6;
          ((color = ramp(THIN_RAMP, dither(clamp01(thinTone), 4, x, y) * 0.999)), hash(x, y, 131) < 0.03 && (color = WHITE));
          const onCrack =
              xInTile >= 0 && yInTile >= 0 && xInTile < TILE_SIZE && yInTile < TILE_SIZE ? cracks[yInTile * TILE_SIZE + xInTile] : 0,
            crackLight = xInTile > 0 && yInTile > 0 ? cracks[(yInTile - 1) * TILE_SIZE + xInTile - 1] : 0,
            nearCrack =
              !onCrack &&
              ((xInTile > 0 && cracks[yInTile * TILE_SIZE + xInTile - 1]) ||
                (xInTile < TILE_SIZE - 1 && cracks[yInTile * TILE_SIZE + xInTile + 1]) ||
                (yInTile > 0 && cracks[(yInTile - 1) * TILE_SIZE + xInTile]) ||
                (yInTile < TILE_SIZE - 1 && cracks[(yInTile + 1) * TILE_SIZE + xInTile]));
          (onCrack ? (color = CRACK_COLOR) : crackLight ? (color = ICE_SHINE) : nearCrack && (color = mix(color, THIN_EDGE, 0.45)),
            xInTile === 0 || yInTile === 0 || xInTile === TILE_SIZE - 1 || yInTile === TILE_SIZE - 1
              ? (color = THIN_EDGE)
              : xInTile === 1 || yInTile === 1
                ? (color = ICE_SHINE)
                : (xInTile === TILE_SIZE - 2 || yInTile === TILE_SIZE - 2) && (color = mix(color, THIN_EDGE, 0.5)),
            fringe && (color = mix(SNOW_RAMP[2], SNOW_SHADE, 0.2)));
        }
        // Shaft light in three steps, then darker towards the walls and a crevice right at them.
        const light = shaftLight(x, y) + (valueNoise(x, y, 6, 47) - 0.5) * 0.08;
        if (light > 0) {
          const level = light > 0.5 ? 1 : light > 0.22 ? 0.62 : 0.3;
          color = addColor(scaleColor(color, 1 + 0.08 * level), THEME.warm, level * 0.6);
        }
        ((color = mix(
          color,
          THEME.wall[1],
          (surface === TILE.SNOW ? 0.42 : 0.6) * dither(clamp01(Math.exp(-edge / 8) * 1.1 - 0.06), 5, x, y),
        )),
          edge < 1.4 && (color = THEME.crevice));
      } else if (kind === BACK || kind === FACE) {
        if (((color = wallColor(x, y, faceDepth[index], faceSize[index], kind === BACK)), kind === FACE)) {
          const openLeft = kinds[index - 1] === FLOOR,
            openRight = kinds[index + 1] === FLOOR;
          openLeft || openRight ? (color = THEME.wall[1]) : kinds[index - 2] === FLOOR && (color = mix(color, THEME.wall[5], 0.4));
        }
      } else {
        const depthShade = Math.exp(-edge / 15),
          layer = edge + (valueNoise(x, y, 13, 12) - 0.5) * 8 + (valueNoise(x, y, 4, 13) - 0.5) * 1.6,
          stratum = Math.floor(layer / 6.5),
          inBand = layer - stratum * 6.5;
        let shade = 0.02 + 0.5 * depthShade + (hash(stratum, 0, 14) - 0.5) * 0.16;
        (inBand < 1.1 ? (shade += 0.14) : inBand > 5.6 && (shade -= 0.12),
          wrap(x + y, 3) === 0 && hash(Math.floor((x - y) / 4), stratum, 15) < 0.6 && (shade -= 0.08),
          (color = mix(THEME.dark, ramp(THEME.wall, dither(clamp01(shade), 7, x, y) * 0.999), clamp01(depthShade * 1.7))),
          inBand < 1.1 &&
            hash(Math.floor((x + y) / 3), stratum, 87) < 0.6 &&
            (color = mix(color, THEME.frost, 0.4 * clamp01(depthShade * 1.6))),
          (y + 1 < height ? kinds[index + width] : ROCK) === FACE
            ? (color = mix(color, THEME.frost, 0.85))
            : y + 2 < height && kinds[index + 2 * width] === FACE
              ? (color = mix(color, THEME.lip, 0.45))
              : edge < 1.6
                ? (color =
                    (y > 0 && kinds[index - width] === FLOOR) ||
                    (x > 0 && kinds[index - 1] === FLOOR) ||
                    (y > 0 && x > 0 && kinds[index - width - 1] === FLOOR && kinds[index + 1] !== FLOOR && kinds[index + width] !== FLOOR)
                      ? THEME.lip
                      : THEME.wall[1])
                : edge < 3.2 && hash(x >> 1, y >> 1, 142) < 0.7 && (color = mix(color, THEME.frost, 0.5 * depthShade)));
        const light = shaftLight(x, y);
        light > -0.4 && (color = addColor(color, THEME.warm, clamp01(light + 0.4) * 0.35 * depthShade));
      }
      setPixel(x, y, quantize(color));
    }
  // Stairs down from the start to the bottom of the picture, fading to dark.
  if (entrance) {
    const { x: x0, y: y0 } = entrance;
    for (let dy = -1; dy < height - y0; dy++)
      for (let dx = 0; dx < TILE_SIZE; dx++) {
        const x = x0 + dx,
          y = y0 + dy;
        if (y >= height) continue;
        if (dy < 0) {
          dx > 3 && dx < TILE_SIZE - 4 && setPixel(x, y, mix(getPixel(x, y), SNOW_RAMP[1], 0.6));
          continue;
        }
        if (dx < 3 || dx > TILE_SIZE - 4) {
          setPixel(x, y, dx === 2 || dx === TILE_SIZE - 3 ? THEME.crevice : scaleColor(getPixel(x, y), 0.7));
          continue;
        }
        const step = Math.floor(dy / 4),
          stepRow = dy % 4,
          stepShade = [0.96, 0.78, 0.6, 0.45, 0.32, 0.24][Math.min(5, step)];
        let color = stepRow === 0 ? THEME.frost : stepRow === 1 ? THEME.floor[3] : stepRow === 3 ? THEME.wall[1] : THEME.floor[1];
        (dx === 3 || dx === TILE_SIZE - 4 ? (color = THEME.wall[1]) : dx === 4 && (color = scaleColor(color, 0.86)),
          (color = mix(scaleColor(color, stepShade), THEME.dark, step >= 4 ? 0.3 * dither(0.6, 3, x, y) : 0)),
          setPixel(x, y, quantize(color)));
      }
  }
  // The ornament panel on the back wall (its dots light up when the back door opens), icicles along the foot of the back wall
  // and from the top of wall faces, then ice crystals and snow mounds on wall tiles that border open ones, drawn from the back
  // to the front.
  const painter = {
      set: setPixel,
      get: getPixel,
      T: THEME,
      ox: 0,
      oy: 0,
    },
    dots = paintDotPanel(
      painter,
      Math.round(width / 2),
      ORIGIN_Y + 6,
      (px, py) => px >= 0 && py >= 0 && px < width && py < height && kinds[py * width + px] === BACK,
      [ornamentLine(ORNAMENT[0])],
    );
  for (let x = ORIGIN_X; x < width - ORIGIN_X; x++) {
    const floorY = footY[x];
    if (floorY >= height || kinds[floorY * width + x] !== FLOOR) continue;
    const roll = hash(x, 1, 143);
    roll > 0.2 ||
      isKept(x, floorY) ||
      (paintIcicle(
        painter,
        x,
        floorY - 7,
        3 + Math.round(5 * hash(x, 2, 143)),
        roll < 0.08 ? 2 : 1,
        (px, py) => kinds[py * width + px] === BACK,
      ),
      (x += 2));
  }
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const index = y * width + x;
      if (kinds[index] !== FACE || faceDepth[index] !== FACE_HEIGHT) continue;
      const roll = hash(x, y, 144);
      roll > 0.16 ||
        paintIcicle(painter, x, y, 2 + Math.round(5 * hash(x, y, 145)), roll < 0.05 ? 2 : 1, (px, py) => kinds[py * width + px] === FACE);
    }
  const decor = [];
  for (let ty = 1; ty < room.H; ty++)
    for (let tx = 0; tx < room.W; tx++) {
      if (!isWall(tx, ty)) continue;
      let open = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) isWall(tx + dx, ty + dy) || open++;
      if (!open) continue;
      const hasFace = !isWall(tx, ty + 1) && ty + 1 < room.H,
        openAbove = !isWall(tx, ty - 1),
        roll = hash(tx, ty, 90),
        seed = Math.round(hash(tx, ty, 91) * 1e3),
        x = ORIGIN_X + tx * TILE_SIZE + 12 + Math.round((hash(tx, ty, 92) - 0.5) * 8),
        y = ORIGIN_Y + ty * TILE_SIZE + (hasFace ? FACE_TOP - 2 : TILE_SIZE - 4);
      if (ORIGIN_Y + ty * TILE_SIZE < footY[ORIGIN_X + tx * TILE_SIZE + 12] - 2 || isKept(x, y)) continue;
      const space = y - (ORIGIN_Y + ty * TILE_SIZE) + (openAbove ? 3 : 14);
      if (roll < 0.4) {
        const spikeHeight = Math.min(space, Math.round(13 + 8 * hash(seed, 2, 8))),
          spikeWidth = 4 + 2.5 * hash(seed, 3, 8);
        decor.push({
          kind: 'spike',
          x: x,
          y: y,
          h: spikeHeight,
          w: spikeWidth,
          n: seed,
        });
        const side = hash(seed, 5, 9) < 0.5 ? -1 : 1,
          smallHeight = Math.round(spikeHeight * (0.4 + 0.2 * hash(seed, 7, 9)));
        hash(seed, 6, 9) < 0.7 &&
          !isKept(x + side * Math.round(spikeWidth + 3), y) &&
          decor.push({
            kind: 'spike',
            x: x + side * Math.round(spikeWidth + 3),
            y: y + 1,
            h: smallHeight,
            w: 2.5 + smallHeight * 0.12,
            n: seed + 17,
            lean: side * 0.18,
          });
      } else if (roll < 0.56) {
        const radius = 5 + Math.round(2 * hash(seed, 4, 8));
        decor.push({
          kind: 'mound',
          x: x,
          y: y,
          rw: radius,
          rh: Math.min(Math.round(radius * 0.78), Math.floor(space / 2)),
          n: seed,
        });
      }
    }
  // A 'spike' is painted as an ice crystal, a 'mound' as a snow mound.
  decor.sort((a, b) => a.y - b.y);
  for (const item of decor) (item.kind === 'spike' ? paintCrystal : paintSnowMound)(painter, item);
  const canvas = makeCanvas(width, height);
  canvas.getContext('2d').putImageData(image, 0, 0);
  // The ornament dots' glow, drawn additively.
  const dotGlow = makeCanvas(width, height);
  {
    const ctx = dotGlow.getContext('2d'),
      [red, green, blue] = THEME.dotGlow;
    for (const [x, y] of dots)
      ((ctx.fillStyle = `rgba(${red},${green},${blue},0.35)`),
        ctx.fillRect(x - 1, y - 1, 4, 4),
        (ctx.fillStyle = `rgb(${red},${green},${blue})`),
        ctx.fillRect(x, y, 2, 2));
  }
  // Two beams per shaft (drawn shifted in time), and the snow flakes that drift down them.
  const beams = shafts.map((shaft) => [makeBeam(THEME, shaft, 0), makeBeam(THEME, shaft, 7)]),
    random = rng(9191),
    flakes = [];
  shafts.forEach((shaft, i) => {
    for (let n = 0; n < (i ? 14 : 22); n++)
      flakes.push({
        s: i,
        u: random.range(-0.85, 0.85),
        ph: random.range(0, 1),
        p: random.int(900, 1900),
        sw: random.range(0.05, 0.16),
        sp: random.range(0.4, 1.1),
        big: random.chance(0.2),
      });
  });
  // How much light reaches a point (0.74–1.2): more in a shaft, less close to a wall. The walker is tinted by it.
  const lightAt = (px, py) => {
    ((px = Math.max(0, Math.min(width - 1, Math.round(px)))), (py = Math.max(0, Math.min(height - 1, Math.round(py)))));
    const index = py * width + px,
      distance = kinds[index] === FLOOR ? edgeDistance[index] : 0;
    return Math.max(0.74, Math.min(1.2, 1 + 0.16 * Math.max(0, shaftLight(px, py)) - 0.28 * Math.exp(-distance / 8)));
  };
  door && paintBackDoor(door, image, width, height, kinds, FLOOR);
  // Each thin ice tile's picture, cut from the room.
  const panes = new Map();
  for (const tile of room.thin) {
    const x0 = ORIGIN_X + (tile % room.W) * TILE_SIZE,
      y0 = ORIGIN_Y + Math.floor(tile / room.W) * TILE_SIZE;
    panes.set(
      tile,
      paintCanvas(TILE_SIZE, TILE_SIZE, (x, y) => {
        const index = ((y0 + y) * width + x0 + x) * 4;
        return [pixels[index], pixels[index + 1], pixels[index + 2]];
      }),
    );
  }
  return {
    canvas: canvas,
    W: width,
    H: height,
    shafts: shafts,
    beams: beams,
    flakes: flakes,
    dotGlow: dotGlow,
    dots: dots,
    lightAt: lightAt,
    door: door,
    footY: footY,
    backTop: backTop,
    panes: panes,
  };
}
/**
 * Adds the back door's pictures to door: slab (the closed slab, cut from the room picture) and slabCut (with a frosted top and
 * lit edges, drawn as it sinks), open (the passage behind: steps up to a bright light), and the light that spills onto the
 * floor in front (spill, a fan with ray texture; rays, its bright rays; fan(x, y, rays) its strength; placed at fx, fy, size
 * fw × fh).
 */
function paintBackDoor(door, image, width, height, kinds, FLOOR) {
  const { x0: x0, y0: y0, w: doorWidth, h: doorHeight } = door,
    pixels = image.data,
    pixelAt = (px, py) => {
      const index = (py * width + px) * 4;
      return [pixels[index], pixels[index + 1], pixels[index + 2]];
    };
  ((door.slab = paintCanvas(doorWidth, doorHeight, (x, y) => pixelAt(x0 + x, y0 + y))),
    (door.slabCut = paintCanvas(doorWidth, doorHeight, (x, y) => {
      const color = pixelAt(x0 + x, y0 + y);
      return y === 0
        ? THEME.frost
        : y === 1
          ? mix(color, THEME.lip, 0.35)
          : x === 0
            ? mix(color, THEME.lip, 0.3)
            : x === doorWidth - 1
              ? scaleColor(color, 0.6)
              : color;
    })),
    (door.open = paintCanvas(doorWidth + 2, doorHeight + 1, (x, y) => {
      const dx = x - 1,
        dy = y - 1;
      if (dx < 0 || dx >= doorWidth || dy < 0) return OUTLINE;
      const depth = dy / (doorHeight - 1),
        near = 1 - depth,
        jamb = dx < 3 ? 2 - dx : dx > doorWidth - 4 ? dx - (doorWidth - 3) : -1;
      if (dy < 2) return dy === 0 ? mix(THEME.wall[1], GOLD, 0.25) : mix(THEME.wall[2], GOLD, 0.4);
      if (jamb >= 0) {
        let shade = 0.15 + near * 0.75 - jamb * 0.12 + (hash(dx, dy >> 1, 101) - 0.5) * 0.15;
        wrap(dy, 6) === 0 && (shade -= 0.12);
        let jambColor = ramp(THEME.wall, dither(clamp01(shade), 6, x, y) * 0.999);
        return (
          (jambColor = mix(jambColor, GOLD, near * 0.35)),
          (dx === 0 || dx === doorWidth - 1) && (jambColor = scaleColor(jambColor, 0.7)),
          jambColor
        );
      }
      if (near > 0.82) return mix(GOLD, BRIGHT, dither(clamp01((near - 0.82) / 0.14), 3, x, y));
      const stepRow = wrap(doorHeight - 1 - dy, 5),
        bright = 0.3 + near * 0.85;
      let color = stepRow === 4 ? THEME.frost : stepRow === 3 ? THEME.floor[3] : stepRow === 0 ? THEME.wall[2] : THEME.floor[1];
      return (
        (color = mix(scaleColor(color, 0.55 + 0.45 * bright), GOLD, dither(clamp01(near * 0.9 - 0.15), 4, x, y) * 0.5)),
        hash(x, y, 102) < 0.06 && (color = scaleColor(color, 0.92)),
        (dx === 3 || dx === doorWidth - 4) && (color = scaleColor(color, 0.8)),
        quantize(color)
      );
    })));
  // The light fan: FAN_W × FAN_H pixels, centred under the door and starting 2 pixels above its foot; it widens and fades as it
  // goes down, and is weaker where it falls on walls.
  const FAN_W = 120,
    FAN_H = 76,
    FAN_HALF = FAN_W / 2,
    fanY = door.y1 - 2,
    fan = (x, y, rays) => {
      const down = y + 0.5,
        across = x + 0.5 - FAN_HALF,
        halfWidth = doorWidth * 0.5 + down * 0.62;
      if (Math.abs(across) >= halfWidth) return 0;
      const side = across / halfWidth,
        angle = Math.atan2(across, down + 14),
        texture = rays
          ? Math.pow(
              Math.max(0, valueNoise(angle * 60 + 50, 0, 3, 103) * 0.65 + valueNoise(angle * 60 + 50, 0, 1.3, 104) * 0.35 - 0.35) / 0.65,
              1.3,
            ) * 2
          : 0.75 + 0.25 * valueNoise(angle * 60 + 50, 0, 3, 103);
      return Math.pow(clamp01(1 - down / FAN_H), 1.5) * (1 - Math.pow(Math.abs(side), 3)) * texture;
    },
    onFloor = (x, y) => {
      const px = door.cx - FAN_HALF + x,
        py = fanY + y;
      return px >= 0 && py >= 0 && px < width && py < height && kinds[py * width + px] === FLOOR;
    };
  ((door.spill = paintCanvas(FAN_W, FAN_H, (x, y) => {
    let light = fan(x, y, false);
    return (
      onFloor(x, y) || (light *= 0.35),
      (light = Math.floor(light * 5 + bayer(x, y)) / 5),
      light > 0 ? [...GOLD, Math.round(255 * Math.min(1, light) * 0.7)] : null
    );
  })),
    (door.rays = paintCanvas(FAN_W, FAN_H, (x, y) => {
      const light = fan(x, y, true) * 0.55;
      return light > 0.02 ? [...BRIGHT, Math.round(255 * Math.min(1, light))] : null;
    })),
    (door.fx = door.cx - FAN_HALF),
    (door.fy = fanY),
    (door.fan = fan),
    (door.fw = FAN_W),
    (door.fh = FAN_H));
}
/**
 * The tile sprites (TILE_SIZE square unless noted): hole (broken thin ice: open water under a rim, with three small icicles),
 * stress (per thin tile, the stressed crack pattern drawn over it), glow(radius, color), exitGlow, coldGlow and shadow[size]
 * (the walker's shadow).
 */
function paintSprites(room) {
  const sprites = {},
    // Whether a pixel is inside the hole: a rounded square with a wobbly edge; inset shrinks it (negative grows it).
    inHole = (x, y, inset = 0) => {
      const angle = Math.atan2(y - 12, x - 11.5),
        wobble = 1 + (hash(Math.round(angle * 5 + 20), 3, 150) - 0.5) * 0.12,
        nx = Math.abs(x - 11.5) / (9.8 * wobble - inset),
        ny = Math.abs(y - 12) / (9.6 * wobble - inset);
      return Math.pow(nx, 4) + Math.pow(ny, 4) <= 1;
    };
  sprites.hole = paintCanvas(TILE_SIZE, TILE_SIZE, (x, y) => {
    if (!inHole(x, y)) return inHole(x, y, -1.2) ? (y < 12 ? THIN_EDGE : mix(THIN_RAMP[0], THIN_EDGE, 0.5)) : null;
    if (!inHole(x, y, 1)) return y > 15 ? ICE_SHINE : y < 8 ? THIN_RAMP[1] : THIN_EDGE;
    // The water: brightest just under the top edge, darkest from 12 pixels below it.
    let depth = 0;
    for (; inHole(x, y - depth - 1) && depth < 30;) depth++;
    if (depth < 10) {
      let level = 5 - Math.floor(depth * 0.5);
      return (depth % 3 === 2 && level--, hash(x, y, 151) < 0.12 && level--, HOLE_RAMP[Math.max(1, level)]);
    }
    return depth < 12 && bayer(x, y) < 0.5 - (depth - 10) * 0.25 ? HOLE_RAMP[1] : HOLE_RAMP[0];
  });
  // Icicles (column, length) hanging from the hole's top edge.
  {
    const ctx = sprites.hole.getContext('2d');
    for (const [x, length] of [
      [7, 3],
      [12, 5],
      [16, 2],
    ]) {
      let top = 0;
      for (; top < TILE_SIZE && !inHole(x, top, 1);) top++;
      ((ctx.fillStyle = rgba(THIN_RAMP[2])),
        ctx.fillRect(x, top, 1, length),
        (ctx.fillStyle = rgba(ICE_SHINE)),
        ctx.fillRect(x, top + length - 1, 1, 1));
    }
  }
  sprites.stress = new Map();
  for (const tile of room.thin) {
    const cracks = crackMask(tile, true);
    sprites.stress.set(
      tile,
      paintCanvas(TILE_SIZE, TILE_SIZE, (x, y) =>
        cracks[y * TILE_SIZE + x] ? CRACK_COLOR : x > 0 && y > 0 && cracks[(y - 1) * TILE_SIZE + x - 1] ? ICE_SHINE : null,
      ),
    );
  }
  return (
    (sprites.glow = (radius, color) =>
      paintCanvas(radius * 2, radius * 2, (x, y) => {
        const distance = Math.hypot(x - radius + 0.5, y - radius + 0.5) / radius;
        if (distance >= 1) return null;
        const level = Math.floor((1 - distance) * (1 - distance) * 6 + bayer(x, y)) / 6;
        return level > 0 ? [...color, level * 255] : null;
      })),
    (sprites.exitGlow = sprites.glow(26, [255, 200, 110])),
    (sprites.coldGlow = sprites.glow(12, [150, 220, 255])),
    (sprites.shadow = [0, 1, 2, 3].map((size) => {
      const radiusX = 7 + 3 * size,
        radiusY = Math.max(3, Math.round(radiusX * 0.4));
      return paintCanvas(radiusX * 2 + 3, radiusY * 2 + 3, (x, y) => {
        const nx = (x - radiusX - 1) / (radiusX + 1),
          ny = (y - radiusY - 1) / (radiusY + 1),
          distanceSq = nx * nx + ny * ny;
        return distanceSq <= 0.45 ? [10, 26, 52, 110] : distanceSq <= 1 && bayer(x, y) < 1.15 - distanceSq ? [10, 26, 52, 60] : null;
      });
    })),
    sprites
  );
}
// Sound effects made with Web Audio: the context starts on the first direction input; noise() is a filtered noise burst and
// tone() a gliding tone, each optionally delayed (in seconds).
let audio = null;
const startAudio = () => {
  try {
    ((audio ||= new (window.AudioContext || window.webkitAudioContext)()), audio.state === 'suspended' && audio.resume());
  } catch {}
  return audio;
};
function noise(ctx, duration, cutoff, volume, q = 0.7, type = 'lowpass', delay = 0) {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate),
    samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / samples.length, 2);
  const source = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter(),
    gain = ctx.createGain();
  ((source.buffer = buffer),
    (filter.type = type),
    (filter.frequency.value = cutoff),
    (filter.Q.value = q),
    (gain.gain.value = volume),
    source.connect(filter).connect(gain).connect(ctx.destination),
    source.start(ctx.currentTime + delay));
}
function tone(ctx, from, to, duration, volume, type = 'sine', delay = 0) {
  const oscillator = ctx.createOscillator(),
    gain = ctx.createGain(),
    start = ctx.currentTime + delay;
  ((oscillator.type = type),
    oscillator.frequency.setValueAtTime(from, start),
    oscillator.frequency.exponentialRampToValueAtTime(to, start + duration),
    gain.gain.setValueAtTime(volume, start),
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration),
    oscillator.connect(gain).connect(ctx.destination),
    oscillator.start(start),
    oscillator.stop(start + duration + 0.02));
}
// The chamber sounds (silent until the audio context has started). skid() is longer for a longer slide.
const SOUNDS = {
    step() {
      const ctx = audio;
      ctx && noise(ctx, 0.07, 2400, 0.05, 1, 'bandpass');
    },
    skid(tiles) {
      const ctx = audio;
      ctx && (noise(ctx, 0.12 + tiles * 0.05, 5200, 0.05, 0.8, 'highpass'), tone(ctx, 1500, 1300, 0.1 + tiles * 0.04, 0.012, 'triangle'));
    },
    creak() {
      const ctx = audio;
      ctx && (tone(ctx, 2600, 2100, 0.06, 0.02, 'square'), noise(ctx, 0.08, 3e3, 0.06, 2, 'bandpass'));
    },
    crack() {
      const ctx = audio;
      ctx &&
        (noise(ctx, 0.05, 4200, 0.25, 1, 'highpass'),
        noise(ctx, 0.05, 3e3, 0.2, 1, 'highpass', 0.06),
        noise(ctx, 0.3, 700, 0.12, 1, 'lowpass', 0.12),
        tone(ctx, 1900, 900, 0.18, 0.02, 'triangle', 0.1));
    },
    bump() {
      const ctx = audio;
      ctx && tone(ctx, 120, 90, 0.06, 0.12, 'square');
    },
    thunk() {
      const ctx = audio;
      ctx && noise(ctx, 0.1, 500, 0.15);
    },
    fall() {
      const ctx = audio;
      ctx && (tone(ctx, 520, 90, 0.5, 0.06, 'triangle'), noise(ctx, 0.4, 900, 0.12, 1, 'lowpass', 0.25));
    },
    quake() {
      const ctx = audio;
      ctx && (noise(ctx, 1.9, 95, 0.9), tone(ctx, 50, 34, 1.7, 0.35, 'triangle'));
    },
    chime(note) {
      const ctx = audio;
      if (!ctx) return;
      const frequency = 880 * Math.pow(2, (note % 12) / 12);
      tone(ctx, frequency, frequency * 1.01, 0.22, 0.025, 'triangle');
    },
    slide() {
      const ctx = audio;
      ctx && (noise(ctx, 1.2, 420, 0.18, 1.5), noise(ctx, 1.2, 120, 0.5));
    },
    swell() {
      const ctx = audio;
      ctx && [392, 494, 587, 784].forEach((frequency, i) => tone(ctx, frequency, frequency, 1.1, 0.045, 'sine', i * 0.07));
    },
    open() {
      const ctx = audio;
      ctx && [523, 659, 784, 1047].forEach((frequency, i) => tone(ctx, frequency, frequency, 0.5, 0.06, 'triangle', i * 0.12));
    },
  },
  // The sprite sheet row for each direction (up, down, left, right).
  FACING_ROW = {
    0: 4,
    1: 0,
    2: 6,
    3: 2,
  },
  // The x, y step of each direction (up, down, left, right).
  DIR_VECTORS = [
    [0, -1],
    [0, 1],
    [-1, 0],
    [1, 0],
  ];
/**
 * Runs an ice chamber in host. options: rows (the floor plan), dex (the walker, default Regice), touch (show the touch pad; by
 * default on coarse pointers), endText (the end card), onLeave() and onSolved({ moves, steps, falls }). Returns moves, state,
 * restart() (a fresh room), startOver() (fade out and restart the room, keeping the fall count), applyMoves(moves) (false if
 * one fails; 'X' restarts), view (the walker's position and animation), look(dir) (where a move would end) and destroy().
 */
async function createIceChamber(host, options) {
  const rows = options.rows,
    room = parse(rows);
  let state = newState(room),
    moves = '';
  const sprites = paintSprites(room),
    art = paintRoom(room, rows),
    walker = await loadWalker(options.dex || '0378');
  try {
    const font = new FontFace('Pixel', 'url(/assets/fonts/PressStart2P.ttf)');
    (await font.load(), document.fonts.add(font));
  } catch {}
  (host.classList.add('chamber', 'ice'),
    (host.innerHTML = `<div class="ch-bar"><span class="ch-btns"><button type="button" class="ch-leave">Leave</button><button type="button" class="ch-leave ch-restart">Restart</button></span><span class="ch-steps">0</span></div>
    <div class="ch-stage"><canvas class="ch-cv"></canvas></div>
    <div class="ch-pad" hidden><div class="ch-pad-ring"><canvas class="ch-pad-cv" width="52" height="52"></canvas></div></div>
    <div class="ch-end"><div class="ch-card"></div></div>`));
  const endScreen = host.querySelector('.ch-end');
  endScreen.querySelector('.ch-card').textContent = options.endText ?? '…';
  const canvas = host.querySelector('.ch-cv'),
    screenCtx = canvas.getContext('2d'),
    stage = host.querySelector('.ch-stage'),
    stepsLabel = host.querySelector('.ch-steps'),
    bar = host.querySelector('.ch-bar'),
    pad = host.querySelector('.ch-pad'),
    scene = makeCanvas(art.W, art.H),
    sceneCtx = scene.getContext('2d'),
    touch = options.touch ?? (matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window);
  ((pad.hidden = !touch), host.classList.toggle('ch-touch', !!touch));
  // A tile's top-left pixel.
  const tileXY = (tile) => [ORIGIN_X + (tile % room.W) * TILE_SIZE, ORIGIN_Y + Math.floor(tile / room.W) * TILE_SIZE],
    door = art.door;
  let view,
    quake = null,
    backOpened = false,
    endStage = 0,
    grains = [];
  /**
   * Rebuilds what is drawn from the game state: the thin ice drawn broken (m, which keeps its holes during a fall until the
   * room restarts), breaking tiles (tile to start time), the walker, particles and the back door (height 1 closed, 0 open).
   */
  function resetView(dir = 1) {
    const open = isOpen(room, state);
    ((view = {
      m: state.m,
      breaking: new Map(),
      me: {
        x: 0,
        y: 0,
        dir: dir,
        anim: null,
        mode: 'idle',
        clock: 0,
        alpha: 1,
        fall: null,
      },
      fx: [],
      shake: 0,
      flash: 0,
      done: 0,
      door: {
        h: open ? 0 : 1,
        from: 0,
        to: open ? 0 : 1,
        t0: null,
        dur: 0,
      },
    }),
      (backOpened = open));
    const [x, y] = tileXY(state.p);
    ((view.me.x = x), (view.me.y = y), (stepsLabel.textContent = state.steps));
  }
  resetView();
  // Whether a thin ice tile is broken in the drawn mask. Input: held directions (the last one held repeats) and a tapped one
  // that is played once; R starts the room over unless it is bound to an action.
  const isBroken = (tile, mask = view.m) => room.thinIdx[tile] >= 0 && ((mask >> room.thinIdx[tile]) & 1) === 1,
    held = [];
  let tapped = -1;
  const press = (dir) => {
      const index = held.indexOf(dir);
      (index >= 0 && held.splice(index, 1), held.push(dir), (tapped = dir), startAudio());
    },
    release = (dir) => {
      const index = held.indexOf(dir);
      index >= 0 && held.splice(index, 1);
    },
    DIR_INDEX = {
      up: 0,
      down: 1,
      left: 2,
      right: 3,
    },
    onKey = (event) => {
      const key = (event.key || '').toLowerCase();
      if (key === 'r' && event.type === 'keydown' && !event.repeat && !actionOfKey(key)) {
        (event.preventDefault(), startOver());
        return;
      }
      const action = actionOfKey(key);
      STEER.includes(action) &&
        (event.preventDefault(), event.type === 'keydown' ? event.repeat || press(DIR_INDEX[action]) : release(DIR_INDEX[action]));
    };
  (addEventListener('keydown', onKey), addEventListener('keyup', onKey));
  const releaseAll = () => (held.length = 0);
  addEventListener('blur', releaseAll);
  let steerDir = -1;
  startPad({
    press() {},
    steer(x, y) {
      const dir = Math.hypot(x, y) < 0.4 ? -1 : Math.abs(x) > Math.abs(y) ? (x < 0 ? 2 : 3) : y < 0 ? 0 : 1;
      (steerDir >= 0 && release(steerDir), (steerDir = dir), dir >= 0 && press(dir));
    },
  });
  const padRing = host.querySelector('.ch-pad-ring'),
    padCanvas = host.querySelector('.ch-pad-cv');
  let padDir = -1;
  const padImages = [-1, 0, 1, 2, 3].map((dir) => paintPad(dir, THEME)),
    showPad = (dir) => padCanvas.getContext('2d').putImageData(padImages[dir + 1], 0, 0);
  showPad(-1);
  const padDirAt = (event) => {
      const rect = padRing.getBoundingClientRect(),
        dx = event.clientX - (rect.left + rect.width / 2),
        dy = event.clientY - (rect.top + rect.height / 2);
      return Math.hypot(dx, dy) < rect.width * 0.12 ? -1 : Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 2 : 3) : dy < 0 ? 0 : 1;
    },
    setPadDir = (dir) => {
      dir !== padDir && (padDir >= 0 && release(padDir), (padDir = dir), dir >= 0 && press(dir), (padRing.dataset.on = dir), showPad(dir));
    };
  (padRing.addEventListener('pointerdown', (event) => {
    (event.preventDefault(), padRing.setPointerCapture(event.pointerId), setPadDir(padDirAt(event)));
  }),
    padRing.addEventListener('pointermove', (event) => {
      padRing.hasPointerCapture(event.pointerId) && setPadDir(padDirAt(event));
    }));
  for (const type of ['pointerup', 'pointercancel']) padRing.addEventListener(type, () => setPadDir(-1));
  ((host.querySelector('.ch-leave').onclick = () => (options.onLeave ? options.onLeave() : restart())),
    (host.querySelector('.ch-restart').onclick = (event) => {
      (event.currentTarget.blur(), startOver());
    }));
  let zoom = 2,
    viewW = art.W,
    viewH = art.H,
    camX = 0,
    camY = 0;
  // A camera position kept inside the room (centred when the room is smaller than the view).
  const clampCam = (value, max) => (max <= 0 ? max / 2 : Math.max(0, Math.min(max, value)));
  /** Sizes the canvas to the stage at a whole zoom (a tile at least 22 CSS pixels) and centres the camera. */
  function fit() {
    const ratio = window.devicePixelRatio || 1,
      rect = stage.getBoundingClientRect(),
      availableHeight = touch ? host.clientHeight - bar.offsetHeight - pad.offsetHeight : rect.height,
      maxWidth = Math.max(100, rect.width) * ratio,
      maxHeight = Math.max(100, availableHeight) * ratio;
    let scale = Math.floor(Math.min(maxWidth / art.W, maxHeight / art.H));
    const minTile = 22 * ratio;
    (scale * TILE_SIZE < minTile && (scale = Math.ceil(minTile / TILE_SIZE)),
      (zoom = Math.max(1, scale)),
      (viewW = Math.min(art.W, Math.floor(maxWidth / zoom))),
      (viewH = Math.min(art.H, Math.floor(maxHeight / zoom))),
      (canvas.width = viewW * zoom),
      (canvas.height = viewH * zoom),
      (canvas.style.width = canvas.width / ratio + 'px'),
      (canvas.style.height = canvas.height / ratio + 'px'),
      (screenCtx.imageSmoothingEnabled = false),
      touch && (stage.style.height = canvas.style.height),
      (camX = clampCam(view.me.x + 12 - viewW / 2, art.W - viewW)),
      (camY = clampCam(view.me.y + 12 - viewH / 2, art.H - viewH)));
  }
  const resizer = new ResizeObserver(fit);
  (resizer.observe(touch ? host : stage), fit());
  // Delayed calls.
  const timers = [],
    after = (delay, callback) =>
      timers.push({
        at: performance.now() + delay,
        f: callback,
      });
  let busyUntil = 0,
    lastBump = 0;
  /**
   * Plays one move (a bump sound when blocked): a walk onto snow or thin ice, or a slide over ice that takes longer the further
   * it goes. Thin ice left behind starts breaking. A fall through a hole sinks the walker, fades to dark and restarts the room
   * (the steps label counts the fatal move until then); otherwise the landing throws snow or ice, or creaks on thin ice. The
   * move that breaks the last thin ice opens the back door.
   */
  function step(dir, now) {
    view.me.dir = dir;
    const result = tryMove(room, state, dir);
    if ((result && (moves += DIRS[dir]), !result)) return (now - lastBump > 260 && (SOUNDS.bump(), (lastBump = now)), false);
    const pathLength = result.path.length,
      sliding = room.t[result.path[0]] === TILE.ICE,
      duration = sliding ? Math.max(SLIDE_MIN_MS, 30 + pathLength * SLIDE_TILE_MS) : WALK_MS,
      [fromX, fromY] = tileXY(result.from),
      [toX, toY] = tileXY(result.to);
    return (
      (view.me.anim = {
        fx: fromX,
        fy: fromY,
        tx: toX,
        ty: toY,
        t0: now,
        dur: duration,
        slide: sliding,
        n: pathLength,
      }),
      (view.me.mode = sliding ? 'slide' : 'walk'),
      sliding ? SOUNDS.skid(pathLength) : SOUNDS.step(),
      result.broke >= 0 &&
        ((view.m |= 1 << room.thinIdx[result.broke]), view.breaking.set(result.broke, now + 60), after(60, SOUNDS.crack)),
      (busyUntil = now + duration),
      result.fell
        ? (after(duration, () => {
            ((view.me.fall = {
              t0: performance.now(),
              tile: result.to,
            }),
              (view.me.anim = null),
              (view.me.x = toX),
              (view.me.y = toY),
              SOUNDS.fall(),
              splash(toX + 12, toY + 12));
          }),
          after(duration + FALL_MS, () => {
            fadeOutStart = performance.now();
          }),
          after(duration + FALL_MS + FADE_MS, () => {
            (resetView(),
              (stepsLabel.textContent = state.steps),
              (fadeInStart = performance.now()),
              (fadeOutStart = 0),
              (held.length = 0),
              (tapped = -1));
          }),
          (busyUntil = now + duration + FALL_MS + FADE_MS + 60),
          (stepsLabel.textContent = +stepsLabel.textContent + 1),
          true)
        : ((stepsLabel.textContent = state.steps),
          after(duration, () => {
            const [x, y] = [toX + 12, toY + 18],
              landing = room.t[result.to];
            if (sliding && landing === TILE.ICE) {
              ((view.shake = Math.max(view.shake, 3)), SOUNDS.thunk());
              for (let i = 0; i < 4; i++) spray(x, y, dir, 1.2);
            } else
              landing === TILE.SNOW
                ? puff(x, y, sliding ? 7 : 2, sliding ? 1.2 : 0.6)
                : landing === TILE.THIN &&
                  (SOUNDS.creak(),
                  (view.creak = {
                    tile: result.to,
                    t0: performance.now(),
                  }));
          }),
          result.opened && after(result.broke >= 0 ? BREAK_MS * 0.7 : duration, () => openBackDoor()),
          result.solved &&
            after(duration, () => {
              ((view.done = performance.now()), (view.doneAt = [view.me.x, view.me.y]), SOUNDS.open());
            }),
          true)
    );
  }
  /** The back door opens: a quake, frost streams from the back wall, the ornament dots light up, then the slab sinks out of sight. */
  function openBackDoor() {
    const now = performance.now();
    if (!door) return;
    ((backOpened = true),
      (quake = {
        t0: now,
        streams: [],
      }));
    const doorState = view.door;
    ((doorState.from = 1),
      (doorState.to = 0),
      (doorState.t0 = now + 1300),
      (doorState.dur = 1100),
      (busyUntil = Math.max(busyUntil, now + 1250)),
      SOUNDS.quake(),
      after(1300, SOUNDS.slide),
      after(2300, SOUNDS.swell));
    const random = rng(4343);
    for (let i = 0; i < 11; i++) {
      const x = Math.round(i < 4 ? door.cx + random.range(-16, 16) : random.range(ORIGIN_X + 8, art.W - ORIGIN_X - 8)),
        start = now + random.range(0, 600);
      quake.streams.push({
        x: x,
        a: start,
        b: start + random.range(700, 1600),
        rate: random.range(1.2, 2.6),
        wide: i < 6 ? 0.5 : 0.15,
      });
    }
  }
  // Particles: puff() throws snow, spray() ice chips flying back against the direction of travel (drawn bright), splash() water
  // drops from a hole. g is a particle's gravity (0: it drifts slowly up).
  function puff(x, y, count, speed = 1) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2,
        velocity = (0.15 + Math.random() * 0.5) * speed;
      view.fx.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * velocity * 1.4,
        vy: Math.sin(angle) * velocity * 0.6 - 0.15,
        life: 22 + Math.random() * 18,
        t: 0,
        col: Math.random() < 0.5 ? WHITE : SNOW_RAMP[1],
        g: 0,
      });
    }
  }
  function spray(x, y, dir, speed = 1) {
    const [dx, dy] = DIR_VECTORS[dir],
      velocity = (0.3 + Math.random() * 0.6) * speed;
    view.fx.push({
      x: x + (Math.random() - 0.5) * 8,
      y: y + (Math.random() - 0.5) * 3,
      vx: -dx * velocity + (Math.random() - 0.5) * 0.4,
      vy: -dy * velocity * 0.6 - 0.2 - Math.random() * 0.3,
      life: 10 + Math.random() * 10,
      t: 0,
      col: Math.random() < 0.6 ? ICE_SHINE : [150, 220, 255],
      hot: true,
      g: 0.03,
    });
  }
  function splash(x, y) {
    for (let i = 0; i < 10; i++) {
      const angle = -Math.PI * Math.random(),
        velocity = 0.4 + Math.random() * 0.8;
      view.fx.push({
        x: x + (Math.random() - 0.5) * 12,
        y: y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity * 1.3,
        life: 16 + Math.random() * 12,
        t: 0,
        col: Math.random() < 0.5 ? ICE_SHINE : THIN_RAMP[1],
        g: 0.06,
      });
    }
  }
  // Snow motes floating down through the air.
  const motes = Array.from(
    {
      length: 40,
    },
    (_, i) => ({
      x: Math.random() * art.W,
      y: ORIGIN_Y + Math.random() * (art.H - ORIGIN_Y),
      ph: Math.random() * 2e3,
      p: 1100 + Math.random() * 1300,
      dx: (6 + Math.random() * 12) * (Math.random() < 0.5 ? 1 : -1),
      fall: 4 + Math.random() * 8,
      k: i,
    }),
  );
  // The fade from dark after a restart, and the fade to dark before one (0 when not fading).
  let fadeInStart = 0,
    fadeOutStart = 0;
  /** Starts the room afresh (counters reset too). */
  function restart() {
    ((state = newState(room)),
      (moves = ''),
      (quake = null),
      (grains = []),
      (endStage = 0),
      (endScreen.className = 'ch-end'),
      resetView(),
      (busyUntil = 0),
      (held.length = 0),
      (tapped = -1),
      (fadeInStart = performance.now()),
      (fadeOutStart = 0),
      (timers.length = 0));
  }
  /**
   * The Restart button and the R key: fades to dark, then puts the walker back at the start with all thin ice whole, keeping
   * the fall count. Ignored once solved, while fading out, or while more than 1.5 s of animation remain.
   */
  function startOver() {
    const now = performance.now();
    state.solved ||
      fadeOutStart ||
      now < busyUntil - 1500 ||
      ((fadeOutStart = now),
      (busyUntil = now + FADE_MS + 60),
      (timers.length = 0),
      after(FADE_MS, () => {
        const falls = state.falls;
        (restartState(room, state),
          (moves = ''),
          (state.falls = falls),
          (quake = null),
          (grains = []),
          resetView(),
          (fadeInStart = performance.now()),
          (fadeOutStart = 0),
          (held.length = 0),
          (tapped = -1));
      }));
  }
  let frameId = 0,
    lastTime = performance.now();
  /** One animation frame: runs due timers, plays the next input move when idle, then updates and draws. */
  function tick(now) {
    frameId = requestAnimationFrame(tick);
    const dt = Math.min(50, now - lastTime);
    lastTime = now;
    for (let i = timers.length - 1; i >= 0; i--) now >= timers[i].at && timers.splice(i, 1)[0].f();
    if (!state.solved && now >= busyUntil && !fadeOutStart) {
      const dir = held.length ? held[held.length - 1] : tapped;
      ((tapped = -1), dir >= 0 && step(dir, now));
    }
    (update(now, dt), draw(now));
  }
  /**
   * Advances the animations: the walker (once solved it walks on 12 pixels and fades, then the end screen and onSolved), the
   * back door, the quake's frost streams, particles, breaking tiles, the shake and the camera.
   */
  function update(now, dt) {
    const me = view.me;
    if (me.anim) {
      // A slide covers 93% of the way at a steady speed in 85% of its time, then eases to a stop; it throws ice chips.
      const anim = me.anim,
        progress = clamp01((now - anim.t0) / anim.dur),
        eased = anim.slide ? (progress < 0.85 ? (progress / 0.85) * 0.93 : 0.93 + 0.07 * smoothstep((progress - 0.85) / 0.15)) : progress;
      if (((me.x = anim.fx + (anim.tx - anim.fx) * eased), (me.y = anim.fy + (anim.ty - anim.fy) * eased), anim.slide && progress < 1)) {
        const count = dt * 0.12 + Math.random() - 0.5;
        for (let i = 0; i < count; i++) spray(me.x + 12, me.y + 17, me.dir);
      }
      progress >= 1 && ((me.anim = null), (held.length && !state.solved) || (me.mode = 'idle'));
    }
    if ((me.mode === 'walk' ? (me.clock += dt * 0.06) : me.mode === 'idle' && (me.clock = 0), state.solved && view.done)) {
      const elapsed = now - view.done,
        progress = clamp01(elapsed / 1e3),
        [headingX, headingY] = DIR_VECTORS[me.dir];
      if (
        ((me.mode = 'walk'),
        (me.clock += dt * 0.06),
        (me.x = view.doneAt[0] + headingX * 12 * progress),
        (me.y = view.doneAt[1] + headingY * 12 * progress),
        (me.alpha = 1 - clamp01((elapsed - 250) / 650)),
        elapsed > 700 && endStage < 1 && ((endStage = 1), endScreen.classList.add('on')),
        elapsed > 1500 && endStage < 2)
      ) {
        ((endStage = 2), endScreen.classList.add('card'));
        try {
          options.onSolved?.({
            moves: moves,
            steps: state.steps,
            falls: state.falls,
          });
        } catch (error) {
          console.error(error);
        }
      }
    }
    const doorState = view.door;
    if (doorState.t0 != null && now >= doorState.t0) {
      const progress = clamp01((now - doorState.t0) / doorState.dur);
      if (
        ((doorState.h = doorState.from + (doorState.to - doorState.from) * smoothstep(progress)),
        progress > 0 && progress < 1 && Math.random() < dt * 0.03 && puff(door.x0 + Math.random() * door.w, door.y1 - 1, 1, 1.2),
        progress >= 1)
      ) {
        ((doorState.h = doorState.to), (doorState.t0 = null), (view.shake = Math.max(view.shake, 8)));
        for (let i = 0; i < 8; i++) puff(door.x0 + Math.random() * door.w, door.y1, 1, 1.4);
      }
    }
    if (quake) {
      for (const stream of quake.streams)
        if (now >= stream.a && now < stream.b) {
          const count = (stream.rate * dt) / 16.67 + Math.random() - 0.5;
          for (let i = 0; i < count; i++) {
            const x = stream.x + (Math.random() < stream.wide ? 1 : 0);
            grains.push({
              x: x,
              y: art.backTop(x) + 1,
              vy: 0.2 + Math.random() * 0.3,
              end: art.footY[x] - 1,
              col: Math.random() < 0.4 ? WHITE : THEME.frost,
            });
          }
          Math.random() < dt * 0.012 && puff(stream.x, art.footY[stream.x] - 1, 1, 0.9);
        }
      if (now - quake.t0 < 1600 && Math.random() < dt * 0.02) {
        const x = Math.round(ORIGIN_X + Math.random() * (art.W - 2 * ORIGIN_X));
        grains.push({
          x: x,
          y: art.backTop(x) + 1,
          vy: 0.3,
          end: art.footY[x] - 1,
          col: THEME.frost,
        });
      }
      now - quake.t0 > 3200 && !grains.length && (quake = null);
    }
    for (const grain of grains)
      ((grain.vy += (0.09 * dt) / 16.67),
        (grain.y += (grain.vy * dt) / 16.67),
        grain.y >= grain.end && ((grain.gone = true), Math.random() < 0.12 && puff(grain.x, grain.end, 1, 0.6)));
    grains.length && (grains = grains.filter((grain) => !grain.gone));
    for (const particle of view.fx)
      ((particle.t += dt * 0.06),
        (particle.x += particle.vx),
        (particle.y += particle.vy),
        (particle.vx *= 0.94),
        (particle.vy = particle.vy * 0.94 + (particle.g || -0.004)));
    view.fx = view.fx.filter((particle) => particle.t < particle.life);
    for (const [tile, start] of view.breaking) now - start > BREAK_MS && view.breaking.delete(tile);
    ((view.shake = Math.max(0, view.shake - dt * 0.06)), (view.flash = Math.max(0, view.flash - dt * 0.0015)));
    const targetX = clampCam(me.x + 12 - viewW / 2, art.W - viewW),
      targetY = clampCam(me.y + 4 - viewH / 2, art.H - viewH);
    ((camX += (targetX - camX) * Math.min(1, dt * 0.008)), (camY += (targetY - camY) * Math.min(1, dt * 0.008)));
  }
  /**
   * Draws a frame into the scene canvas: the room, the back door, holes and breaking thin ice, cracks under the walker on thin
   * ice, glows (ornament dots, door light), the walker, beams, snow flakes, the door's rays, motes, particles, frost streams,
   * the restart fades; then copies the camera's view to the screen, shaken.
   */
  function draw(now) {
    const ctx = sceneCtx,
      seconds = now / 1e3,
      ticks = now / 16.67;
    ((ctx.globalCompositeOperation = 'source-over'), (ctx.globalAlpha = 1), ctx.drawImage(art.canvas, 0, 0));
    const backDoor = view.door,
      sinceQuake = quake ? now - quake.t0 : 1e9,
      openness = door && backOpened ? 1 - backDoor.h : 0;
    if (door && backOpened && (backDoor.h < 1 || sinceQuake > 1300)) {
      ctx.drawImage(door.open, door.x0 - 1, door.y0 - 1);
      const slide = Math.round((1 - backDoor.h) * door.h);
      slide < door.h &&
        (ctx.save(),
        ctx.beginPath(),
        ctx.rect(door.x0, door.y0, door.w, door.h),
        ctx.clip(),
        ctx.drawImage(door.slabCut, door.x0, door.y0 + slide),
        ctx.restore());
    }
    // Broken thin ice. A breaking tile shows its cracks until the break starts, then shakes with stressed cracks and a cold glow,
    // then splits into four pieces that shrink, drift together and sink into the hole.
    for (const tile of room.thin) {
      if (!isBroken(tile)) continue;
      const [x, y] = tileXY(tile),
        breakStart = view.breaking.get(tile);
      if (breakStart == null || now >= breakStart + BREAK_MS) {
        ctx.drawImage(sprites.hole, x, y);
        continue;
      }
      const progress = (now - breakStart) / BREAK_MS;
      if (progress < 0) {
        drawStress(ctx, tile, x, y, 0.6);
        continue;
      }
      if (progress < 0.28) {
        const jitter = Math.floor(now / 40) % 2 ? 1 : 0;
        (ctx.drawImage(art.panes.get(tile), x + jitter, y),
          ctx.drawImage(sprites.stress.get(tile), x + jitter, y),
          (ctx.globalCompositeOperation = 'lighter'),
          (ctx.globalAlpha = 0.35 * (1 - progress / 0.28)),
          ctx.drawImage(sprites.coldGlow, x, y),
          (ctx.globalCompositeOperation = 'source-over'),
          (ctx.globalAlpha = 1));
        continue;
      }
      ctx.drawImage(sprites.hole, x, y);
      const sink = (progress - 0.28) / 0.72,
        pane = art.panes.get(tile);
      (ctx.save(), ctx.beginPath(), ctx.rect(x + 1, y + 1, 22, 22), ctx.clip());
      for (let i = 0; i < 4; i++) {
        const col = i & 1,
          row = i >> 1,
          scale = 1 - sink * (0.55 + 0.1 * i),
          size = Math.max(1, Math.round(12 * scale)),
          drop = sink * sink * (8 + i * 2),
          centerX = x + 6 + col * 12 + (6 - col * 12) * sink * 0.5,
          centerY = y + 6 + row * 12 + (6 - row * 12) * sink * 0.35 + drop;
        ((ctx.globalAlpha = clamp01(1.15 - sink * 1.1)),
          ctx.drawImage(pane, col * 12, row * 12, 12, 12, Math.round(centerX - size / 2), Math.round(centerY - size / 2), size, size));
      }
      (ctx.restore(), (ctx.globalAlpha = 1));
    }
    // Faint cracks under a walker standing on thin ice (fading in over 200 ms after a creak).
    if (room.thinIdx[state.p] >= 0 && !view.me.anim && !view.me.fall && !state.solved) {
      const [x, y] = tileXY(state.p),
        creakIn = view.creak?.tile === state.p ? clamp01((now - view.creak.t0) / 200) : 1;
      drawStress(ctx, state.p, x, y, 0.35 * creakIn);
    }
    if (
      ((ctx.globalCompositeOperation = 'lighter'),
      (ctx.globalAlpha = 0.2 + 0.04 * Math.sin(seconds * 0.7) + (view.done ? 0.4 : 0)),
      ctx.drawImage(art.dotGlow, 0, 0),
      door && backOpened)
    ) {
      // Once the door opens, the ornament dots light up one by one (a chime every second dot), then a gold outline flickers
      // round the slab and its light spills onto the floor.
      const count = art.dots.length,
        spacing = 1100 / count,
        settled = 0.55 + 0.45 * openness;
      for (let i = 0; i < count; i++) {
        const [dotX, dotY] = art.dots[i],
          age = sinceQuake - 250 - i * spacing;
        if (age < 0) continue;
        quake && age < 30 && !quake['c' + i] && ((quake['c' + i] = 1), i % 2 === 0 && SOUNDS.chime(i >> 1));
        const flash = clamp01(1 - age / 300),
          dim = sinceQuake < 2600 ? 1 : settled;
        ((ctx.globalAlpha = (0.16 + 0.3 * flash) * dim),
          (ctx.fillStyle = 'rgb(140,220,255)'),
          ctx.fillRect(dotX - 1, dotY - 1, 4, 4),
          (ctx.globalAlpha = (0.75 + 0.25 * flash) * dim),
          (ctx.fillStyle = 'rgb(200,244,255)'),
          ctx.fillRect(dotX, dotY, 2, 2),
          flash > 0 && ((ctx.globalAlpha = flash * 0.3), (ctx.fillStyle = 'rgb(150,230,255)'), ctx.fillRect(dotX - 3, dotY - 3, 8, 8)));
      }
      if (
        (sinceQuake > 800 &&
          sinceQuake < 1500 &&
          backDoor.h > 0.98 &&
          ((ctx.globalAlpha = clamp01((sinceQuake - 800) / 400) * (0.7 + 0.3 * Math.sin(now * 0.05))),
          (ctx.fillStyle = 'rgb(255,214,120)'),
          ctx.fillRect(door.x0 - 1, door.y0 - 1, door.w + 2, 1),
          ctx.fillRect(door.x0 - 1, door.y0, 1, door.h),
          ctx.fillRect(door.x0 + door.w, door.y0, 1, door.h)),
        openness > 0)
      ) {
        const solvedGlow = view.done ? clamp01((now - view.done) / 600) : 0;
        ((ctx.globalAlpha = Math.min(1, openness * (0.8 + 0.08 * Math.sin(seconds * 1.3)) + solvedGlow * 0.4)),
          ctx.drawImage(door.spill, door.fx, door.fy),
          (ctx.globalAlpha = Math.min(1, openness * (0.45 + 0.05 * Math.sin(seconds * 1.1)) + solvedGlow)),
          ctx.drawImage(sprites.exitGlow, Math.round(door.cx - 26), door.y1 - 30));
      }
    }
    ((ctx.globalAlpha = 1),
      (ctx.globalCompositeOperation = 'source-over'),
      drawWalker(ctx, now),
      (ctx.globalCompositeOperation = 'lighter'),
      art.beams.forEach(([beamA, beamB], i) => {
        ((ctx.globalAlpha = Math.min(1, 1.2 * (0.82 + 0.1 * Math.sin(seconds * 0.5 + i)))),
          ctx.drawImage(beamA.c, Math.round(beamA.x), Math.round(beamA.y)),
          (ctx.globalAlpha = Math.min(1, 1.1 * (0.5 + 0.4 * Math.sin(seconds * 0.31 + 1.7 + i * 2)))),
          ctx.drawImage(beamB.c, Math.round(beamB.x + Math.sin(seconds * 0.23 + i) * 2), Math.round(beamB.y)));
      }),
      (ctx.fillStyle = THEME.dust));
    // Snow flakes sinking down the shafts, twinkling; big ones show a small cross.
    for (let i = 0; i < art.flakes.length; i++) {
      const flake = art.flakes[i],
        shaft = art.shafts[flake.s],
        phase = (flake.ph + ticks / flake.p) % 1,
        rise = shaft.top * (1 - phase) * 0.92 - shaft.ry * 0.3,
        height = Math.max(0, rise),
        spread = shaft.rx * (1 - (0.38 * height) / shaft.top),
        flakeX = shaft.x + shaft.lean * height + spread * (flake.u + flake.sw * Math.sin(seconds * flake.sp + i)),
        twinkle = 0.5 + 0.5 * Math.sin(seconds * (1.2 + flake.sp) + i * 2.1);
      ctx.globalAlpha = (0.3 + 0.5 * twinkle) * Math.min(1, phase * 8, (1 - phase) * 8) * (1 - 0.5 * Math.abs(flake.u)) * shaft.a;
      const px = Math.round(flakeX),
        py = Math.round(shaft.y - rise);
      (ctx.fillRect(px, py, 1, 1), flake.big && twinkle > 0.8 && (ctx.fillRect(px - 1, py, 3, 1), ctx.fillRect(px, py - 1, 1, 3)));
    }
    // The door's rays, with dust drifting out along them.
    if (openness > 0) {
      ((ctx.globalAlpha = openness * (0.75 + 0.15 * Math.sin(seconds * 0.8))),
        ctx.drawImage(door.rays, door.fx + Math.round(Math.sin(seconds * 0.37) * 1), door.fy),
        (ctx.fillStyle = THEME.dust));
      for (let i = 0; i < 30; i++) {
        const phase = (ticks * (0.0016 + (i % 5) * 4e-4) + hash(i, 1, 7)) % 1,
          across = (hash(i, 2, 7) - 0.5) * 1.6 + Math.sin(seconds * 0.7 + i) * 0.08,
          down = phase * door.fh * 0.8,
          fanX = door.fw / 2 + across * (door.w * 0.5 + down * 0.62) * 0.9,
          fanLight = door.fan(fanX, down, false);
        fanLight <= 0.05 ||
          ((ctx.globalAlpha =
            openness * Math.min(1, fanLight * 1.6) * (0.4 + 0.4 * Math.sin(seconds * 2 + i * 1.7)) * Math.min(1, phase * 6)),
          ctx.fillRect(Math.round(door.fx + fanX), Math.round(door.fy + down - Math.sin(phase * 3 + i) * 3), 1, 1));
      }
    }
    for (const mote of motes) {
      const phase = ((ticks + mote.ph) % mote.p) / mote.p,
        fade = Math.sin(phase * Math.PI);
      fade < 0.15 ||
        ((ctx.globalAlpha = fade * 0.3),
        ctx.fillRect(
          Math.round(mote.x + phase * mote.dx + Math.sin(phase * 9 + mote.k) * 2),
          Math.round(mote.y + phase * mote.fall),
          1,
          1,
        ));
    }
    // Bright (hot) particles add light; the others, and the frost streams, are drawn over.
    for (const particle of view.fx) {
      if (!particle.hot) continue;
      const fade = 1 - particle.t / particle.life;
      ((ctx.globalAlpha = fade),
        (ctx.fillStyle = rgba(particle.col)),
        ctx.fillRect(Math.round(particle.x), Math.round(particle.y), particle.t < 5 ? 2 : 1, 1),
        particle.t < 4 && ctx.fillRect(Math.round(particle.x), Math.round(particle.y) - 1, 1, 3));
    }
    ctx.globalCompositeOperation = 'source-over';
    for (const grain of grains)
      ((ctx.fillStyle = rgba(grain.col, 0.9)), ctx.fillRect(grain.x, Math.round(grain.y), 1, grain.vy > 1.4 ? 2 : 1));
    for (const particle of view.fx) {
      if (particle.hot) continue;
      const fade = 1 - particle.t / particle.life;
      ((ctx.globalAlpha = 1),
        (ctx.fillStyle = rgba(particle.col, fade * 0.85)),
        ctx.fillRect(Math.round(particle.x), Math.round(particle.y), particle.t < 8 ? 2 : 1, particle.t < 8 ? 2 : 1));
    }
    // A pale flash (view.flash), then the fade to dark before a restart or from dark after one.
    if (
      ((ctx.globalAlpha = 1),
      view.flash > 0 &&
        ((ctx.globalCompositeOperation = 'lighter'),
        (ctx.globalAlpha = view.flash * 0.12),
        (ctx.fillStyle = 'rgb(200,236,255)'),
        ctx.fillRect(0, 0, art.W, art.H),
        (ctx.globalCompositeOperation = 'source-over'),
        (ctx.globalAlpha = 1)),
      fadeOutStart)
    ) {
      const fade = clamp01((now - fadeOutStart) / FADE_MS);
      ((ctx.fillStyle = `rgba(6,10,20,${fade})`), ctx.fillRect(0, 0, art.W, art.H));
    } else if (fadeInStart) {
      const fade = 1 - clamp01((now - fadeInStart) / 420);
      fade <= 0 ? (fadeInStart = 0) : ((ctx.fillStyle = `rgba(6,10,20,${fade})`), ctx.fillRect(0, 0, art.W, art.H));
    }
    // Shake: up to 2 pixels from view.shake, plus a rumble for 2.5 s after the quake starts.
    let shakeX = view.shake > 0 ? Math.round(Math.sin(now * 0.09) * Math.min(2, view.shake / 8)) : 0,
      shakeY = 0;
    if (sinceQuake < 2500) {
      const strength =
          sinceQuake < 1300 ? 1.6 * clamp01(sinceQuake / 120) * (1 - (0.4 * sinceQuake) / 1300) : 1.3 * (1 - (sinceQuake - 1300) / 1200),
        beat = Math.floor(now / 45);
      ((shakeX += Math.round((hash(beat, 1, 7) - 0.5) * 2 * strength)), (shakeY = Math.round((hash(beat, 2, 7) - 0.5) * 1.6 * strength)));
    }
    ((screenCtx.fillStyle = `rgb(${THEME.dark})`),
      screenCtx.fillRect(0, 0, canvas.width, canvas.height),
      screenCtx.drawImage(scene, Math.round(camX) + shakeX, Math.round(camY) + shakeY, viewW, viewH, 0, 0, viewW * zoom, viewH * zoom));
  }
  // A thin ice tile's stressed cracks at (x, y), see-through by alpha.
  function drawStress(ctx, tile, x, y, alpha) {
    ((ctx.globalAlpha = alpha), ctx.drawImage(sprites.stress.get(tile), x, y), (ctx.globalAlpha = 1));
  }
  /**
   * Draws the walker with its shadow, lit by the light where it stands (brighter near the open door and once solved). Walking
   * plays the walk animation; a slide holds one walk frame. Falling, it sinks into the hole, darkening and fading, clipped round
   * the hole. Leaving through the door once solved, it is clipped to below the door's top.
   */
  function drawWalker(ctx, now) {
    const me = view.me,
      facing = FACING_ROW[me.dir];
    let anim = walker.idle,
      time = now / 16.67;
    me.mode === 'walk'
      ? ((anim = walker.walk), (time = me.clock * 1.25))
      : me.mode === 'slide' && ((anim = walker.walk), (time = (anim.durations[0] || 1) + 0.5));
    const frame = frameAt(anim, time, true),
      row = Math.min(facing, anim.rows - 1),
      foot = anim.feet?.[row]?.[frame] || {
        x: anim.w / 2,
        y: anim.h * 0.75,
      },
      x = Math.round(me.x + 12),
      y = Math.round(me.y + 16),
      shadow = sprites.shadow[Math.min(3, walker.shadowSize)];
    let sheet = null,
      drop = 0,
      alpha = 1;
    if (me.fall) {
      const fall = clamp01((now - me.fall.t0) / FALL_MS);
      ((drop = Math.round(4 + Math.pow(fall, 1.4) * 36)), (alpha = 1 - fall * 0.7));
      const [holeX, holeY] = tileXY(me.fall.tile);
      (ctx.save(),
        ctx.beginPath(),
        ctx.rect(holeX - 20, holeY - 60, TILE_SIZE + 40, 79),
        ctx.clip(),
        (sheet = litSheet(anim, art.lightAt(x, y - 6) * (1 - fall * 0.6))),
        (ctx.globalAlpha = clamp01(alpha * 1.2)),
        ctx.drawImage(
          sheet,
          frame * anim.w,
          row * anim.h,
          anim.w,
          anim.h,
          x - Math.round(foot.x),
          y - Math.round(foot.y) + drop,
          anim.w,
          anim.h,
        ),
        ctx.restore(),
        (ctx.globalAlpha = 1));
      return;
    }
    ((ctx.globalAlpha = me.alpha), ctx.drawImage(shadow, x - (shadow.width >> 1), y - (shadow.height >> 1) + 1));
    const clipped = door && state.solved && y < door.y1 - 4 && Math.abs(x - door.cx) < 14;
    clipped && (ctx.save(), ctx.beginPath(), ctx.rect(x - 60, door.y0 + 1, 120, 200), ctx.clip());
    const openness = door && backOpened ? 1 - view.door.h : 0,
      glow =
        (openness ? openness * 0.5 * clamp01(1 - Math.hypot(x - door.cx, (y - door.y1) * 1.3) / 60) : 0) +
        (view.done ? clamp01((now - view.done) / 700) * 0.6 : 0);
    ((sheet = litSheet(anim, art.lightAt(x, y - 6) + glow)),
      ctx.drawImage(sheet, frame * anim.w, row * anim.h, anim.w, anim.h, x - Math.round(foot.x), y - Math.round(foot.y), anim.w, anim.h),
      clipped && ctx.restore(),
      (ctx.globalAlpha = 1));
  }
  // The walker sheet tinted cold by light level (cached).
  const litCache = new Map();
  function litSheet(anim, light) {
    const level = Math.round(light * 10) / 10,
      sheet = anim.sheet;
    let byLevel = litCache.get(sheet);
    byLevel || litCache.set(sheet, (byLevel = new Map()));
    let copy = byLevel.get(level);
    if (copy) return copy;
    copy = makeCanvas(anim.sheet.width, anim.sheet.height);
    const ctx = copy.getContext('2d');
    ctx.drawImage(anim.sheet, 0, 0);
    const data = ctx.getImageData(0, 0, copy.width, copy.height),
      pixels = data.data,
      factor = level * 0.95;
    for (let i = 0; i < pixels.length; i += 4)
      pixels[i + 3] &&
        ((pixels[i] = pixels[i] * factor * 0.9 + 2),
        (pixels[i + 1] = pixels[i + 1] * factor * 0.96 + 4),
        (pixels[i + 2] = pixels[i + 2] * factor + 10));
    return (ctx.putImageData(data, 0, 0), byLevel.set(level, copy), copy);
  }
  return (
    (frameId = requestAnimationFrame(tick)),
    {
      get moves() {
        return moves;
      },
      get state() {
        return {
          p: state.p,
          steps: state.steps,
          falls: state.falls,
          solved: state.solved,
          open: isOpen(room, state),
          m: state.m,
          broken: room.thin.filter((tile) => (state.m >> room.thinIdx[tile]) & 1).length,
          busy: performance.now() < busyUntil || !!fadeOutStart,
        };
      },
      restart: restart,
      startOver: startOver,
      applyMoves(list) {
        let dir = 1,
          ok = true;
        for (const move of list) {
          if (move === 'X') {
            (restartState(room, state), (moves = ''));
            continue;
          }
          const index = DIRS.indexOf(move);
          if (!(index < 0 ? null : tryMove(room, state, index))) {
            ok = false;
            break;
          }
          ((dir = index), (moves += move));
        }
        return (resetView(dir), fit(), ok);
      },
      get view() {
        const me = view.me,
          anim = me.anim;
        return {
          x: me.x,
          y: me.y,
          mode: me.mode,
          t: anim ? (performance.now() - anim.t0) / anim.dur : 1,
          fall: me.fall ? (performance.now() - me.fall.t0) / FALL_MS : -1,
        };
      },
      look: (dir) => look(room, state.p, dir, state.m),
      destroy() {
        (cancelAnimationFrame(frameId),
          resizer.disconnect(),
          removeEventListener('keydown', onKey),
          removeEventListener('keyup', onKey),
          removeEventListener('blur', releaseAll),
          (host.innerHTML = ''));
      },
    }
  );
}
// The chamber styles with the ice colours.
const ICE_CSS =
  CHAMBER_CSS +
  `
.chamber.ice{background:rgb(6,10,20);color:#d8eaf8}
.ice .ch-btns{display:flex;gap:10px}
.ice .ch-leave{color:#eef8ff;background:rgb(76,96,124);border-color:rgb(10,16,30);box-shadow:inset 0 -3px 0 rgb(52,70,98),inset 0 2px 0 rgb(130,154,182)}
.ice .ch-leave:active{box-shadow:inset 0 3px 0 rgb(52,70,98)}
.ice .ch-restart{background:rgb(58,122,182);box-shadow:inset 0 -3px 0 rgb(40,98,158),inset 0 2px 0 rgb(146,202,238)}
.ice .ch-restart:active{box-shadow:inset 0 3px 0 rgb(40,98,158)}
.ice .ch-card{color:#eef8ff;background:rgb(6,10,20);border-color:rgb(10,16,30);box-shadow:inset 0 0 0 2px rgb(76,96,124)}
`;
export { ICE_CSS, createIceChamber };
