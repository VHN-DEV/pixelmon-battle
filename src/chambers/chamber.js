// The rock chamber: a boulder-pushing puzzle room (rules in chamberrules.js) played by the lead Pokémon's walking sprite.
// paintRoom() paints the whole room once as pixel art (floor, walls, back wall with an ornament panel, light shafts, stairs,
// decor), paintSprites() the boulders, holes, buttons and gates; createChamber() runs the game in a host element: keyboard,
// gamepad and touch pad input, animation, sounds, camera. lroom.js starts it; the other chambers reuse loadWalker, frameAt,
// paintPad and CHAMBER_CSS.

import { parseRoom, newState, tryMove, gatesOpen, isHoleOpen, DIRS } from './chamberrules.js';
import { actionOfKey, startPad, STEER } from '../shared/controls.js';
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
  paintSpike,
  paintMound,
  makeBeam,
} from './roompaint.js';
// Room layout in pixels: tiles of TILE, margins around the plan (the top one shows the back wall), the front face of a wall
// (the bottom FACE_HEIGHT pixels of a wall tile with floor below it), the height of a gate sprite, and animation times.
const THEME = THEMES.rock,
  TILE = 24,
  MARGIN_X = 16,
  MARGIN_TOP = 34,
  MARGIN_BOTTOM = 2,
  ORIGIN_X = MARGIN_X,
  ORIGIN_Y = MARGIN_TOP,
  FACE_HEIGHT = 10,
  FACE_TOP = TILE - FACE_HEIGHT,
  DOOR_HEIGHT = 30,
  WALK_MS = 165,
  PUSH_MS = 250,
  FALL_MS = 230,
  DOOR_MS = 560,
  // 4 × 4 ordered dithering threshold at a pixel, as in roompaint.js.
  BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5],
  bayer = (x, y) => (BAYER[(x & 3) + (y & 3) * 4] + 0.5) / 16,
  smoothstep = (value) => value * value * (3 - 2 * value),
  // Rounds a colour to even channel values, for a slightly posterised look.
  quantize = (color) => [Math.round(color[0] / 2) * 2, Math.round(color[1] / 2) * 2, Math.round(color[2] / 2) * 2],
  // The dark outline round sprites.
  OUTLINE = [36, 20, 13],
  // The colours of the button and gate groups 1–3 (light, main, dark): orange, green, violet.
  GROUP_COLORS = [
    {
      hi: [255, 214, 170],
      c: [236, 104, 58],
      lo: [128, 42, 22],
    },
    {
      hi: [196, 255, 228],
      c: [62, 204, 162],
      lo: [18, 92, 72],
    },
    {
      hi: [226, 210, 255],
      c: [158, 124, 250],
      lo: [62, 40, 128],
    },
  ],
  // Boulder shades, dark to light.
  BOULDER_RAMP = [
    [30, 26, 25],
    [54, 48, 46],
    [80, 74, 69],
    [108, 100, 92],
    [138, 129, 118],
    [170, 161, 146],
    [206, 197, 178],
  ],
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
 * The symbol of a group on a 7 × 7 grid, at (x, y): a diamond (group 0), a ring (1) or a triangle (2). 0 is outside, 1 the
 * edge, 2 the inside, 3 its highlight.
 */
function glyphShade(group, x, y) {
  const dx = x - 3,
    dy = y - 3,
    absX = Math.abs(dx),
    absY = Math.abs(dy);
  if (group === 0) {
    const distance = absX + absY;
    return distance > 3 ? 0 : distance === 3 ? 1 : dx + dy === -2 && distance === 2 ? 3 : 2;
  }
  if (group === 1) {
    const distanceSq = dx * dx + dy * dy;
    return distanceSq > 10 ? 0 : distanceSq >= 6 || distanceSq <= 1 ? 1 : (dx === -1 && dy === -2) || (dx === -2 && dy === -1) ? 3 : 2;
  }
  if (y < 0 || y > 6) return 0;
  const halfWidth = Math.floor(y / 2) + 0;
  return absX > halfWidth ? 0 : absX === halfWidth || y === 6 ? 1 : y === 3 && dx === -1 ? 3 : 2;
}
/**
 * Paints the room once. An exit in the top row with a gate just below it becomes a door in the back wall (door, see
 * paintBackDoor); another exit gets stairs down and a warm light (exitLight); stairs also lead down from the start when the tile
 * below it is wall (entrance). Up to three light shafts fall on the most open tiles, lighting a sandy pool on the floor. Returns
 * the picture (canvas, W, H) and what createChamber animates: shafts, beams, falling sand, the pool and ornament glows, the
 * ornament dots, lightAt(x, y) (0.72–1.2), the floor line under the back wall (footY) and the back wall's top (backTop).
 */
function paintRoom(room, rows) {
  const width = room.W * TILE + 2 * MARGIN_X,
    height = room.H * TILE + MARGIN_TOP + MARGIN_BOTTOM,
    size = width * height,
    exitRow = room.exit >= 0 ? Math.floor(room.exit / room.W) : -1,
    exitCol = room.exit >= 0 ? room.exit % room.W : -1,
    backExit =
      exitRow === 0 && room.exit + room.W < room.N && room.gate[room.exit + room.W] >= 0
        ? {
            tx: exitCol,
            gate: room.exit + room.W,
          }
        : null;
  backExit && (rows = rows.map((row, index) => (index < 2 ? row.slice(0, exitCol) + '#' + row.slice(exitCol + 1) : row)));
  // Plan lookups (outside is wall), pixel to tile; backRow is the first row with an open tile (at least 1).
  const charAt = (tx, ty) => (tx < 0 || ty < 0 || tx >= room.W || ty >= room.H ? '#' : (rows[ty][tx] ?? '#')),
    isWall = (tx, ty) => charAt(tx, ty) === '#',
    tileX = (px) => Math.floor((px - ORIGIN_X) / TILE),
    tileY = (py) => Math.floor((py - ORIGIN_Y) / TILE);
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
        yInTile = y - ORIGIN_Y - ty * TILE;
      if (!isWall(tx, ty)) {
        kinds[index] = FLOOR;
        continue;
      }
      if (((kinds[index] = ROCK), tx < 0 || tx >= room.W)) continue;
      const backBottom = isWall(tx, backRow) ? ORIGIN_Y + (backRow - 1) * TILE : ORIGIN_Y + backRow * TILE;
      if (y < backBottom) {
        const top = backTop(x);
        y >= top && ((kinds[index] = BACK), (faceDepth[index] = backBottom - y), (faceSize[index] = backBottom - top));
        continue;
      }
      ty >= 1 &&
        yInTile >= FACE_TOP &&
        !isWall(tx, ty + 1) &&
        ty + 1 < room.H &&
        ((kinds[index] = FACE), (faceDepth[index] = TILE - yInTile), (faceSize[index] = FACE_HEIGHT));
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
  const belowStart =
      room.start >= 0
        ? {
            tx: room.start % room.W,
            ty: Math.floor(room.start / room.W) + 1,
          }
        : null,
    entrance =
      belowStart && isWall(belowStart.tx, belowStart.ty) && !isWall(belowStart.tx, belowStart.ty - 1)
        ? {
            x: ORIGIN_X + belowStart.tx * TILE,
            y: ORIGIN_Y + belowStart.ty * TILE,
          }
        : null;
  // The back door: its slab in the back wall, 20 pixels wide, standing on the floor line.
  let door = null;
  if (backExit) {
    const x0 = ORIGIN_X + backExit.tx * TILE + 2,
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
      gate: backExit.gate,
    };
  }
  // Areas kept free of decor (round the back door and the entrance stairs); openTiles are candidate shaft tiles.
  const keepClear = [
      door && [door.x0 - 10, door.y0 - 6, door.x0 + door.w + 10, door.y1 + 4],
      entrance && [entrance.x - 8, entrance.y - 6, entrance.x + TILE + 8, height],
    ].filter(Boolean),
    isKept = (px, py) => keepClear.some(([left, top, right, bottom]) => px >= left && px <= right && py >= top && py <= bottom),
    openTiles = [];
  for (let ty = 0; ty < room.H; ty++)
    for (let tx = 0; tx < room.W; tx++)
      if (charAt(tx, ty) === ' ' || charAt(tx, ty) === '@') {
        let open = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) isWall(tx + dx, ty + dy) || open++;
        openTiles.push({
          tx: tx,
          ty: ty,
          n: open + (ty < room.H / 2 ? 0.5 : 0) - Math.abs(tx - room.W / 2) * 0.05,
        });
      }
  // The shafts: the most open tile first, then tiles as far as possible from the ones taken (1–3 by room size).
  const shaftTiles = [];
  {
    const count = Math.max(1, Math.min(3, Math.round((room.W * room.H) / 90)));
    let best = openTiles.reduce((a, b) => (b.n > a.n ? b : a), openTiles[0]);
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
      const x = ORIGIN_X + tile.tx * TILE + 12,
        y = ORIGIN_Y + tile.ty * TILE + 13;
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
    // How lit a pixel is by the shafts (0–1), and its signed distance to the shafts' pools (negative inside).
    shaftLight = (px, py) => {
      let light = 0;
      for (const shaft of shafts)
        light = Math.max(light, shaft.a * (1 - Math.hypot((px - shaft.x) / (shaft.rx * 1.35), (py - shaft.y) / (shaft.ry * 1.45))));
      return light;
    },
    poolDistance = (px, py) => {
      let distance = 1e9;
      for (const shaft of shafts)
        distance = Math.min(distance, (Math.hypot((px - shaft.x) / shaft.rx, (py - shaft.y) / shaft.ry) - 1) * shaft.ry * 1.2);
      return distance + (valueNoise(px, py, 6, 4) - 0.5) * 3 + (valueNoise(px, py, 2.5, 5) - 0.5) * 1.2;
    },
    exitLight =
      room.exit >= 0 && !backExit
        ? {
            x: ORIGIN_X + (room.exit % room.W) * TILE + 12,
            y: ORIGIN_Y + Math.floor(room.exit / room.W) * TILE + 16,
          }
        : null,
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
    // A wall face or the back wall at a pixel: rock strata (wider on the back wall), cracks, dark at the top of the back wall.
    wallColor = (px, py, depth, faceHeight, back) => {
      const share = depth / faceHeight,
        band = back ? 6 : 4,
        layer = depth + (valueNoise(px, 0, 31, 9) - 0.5) * (back ? 9 : 3) + (valueNoise(px, 0, 9, 10) - 0.5) * 2.4,
        stratum = Math.floor(layer / band),
        inBand = layer - stratum * band;
      let shade = back ? 0.68 - share * 0.62 : 0.62 - share * 0.22;
      ((shade += (hash(stratum, 0, 35) - 0.5) * 0.22 + (fbm(px * 1.5, py * 3, 36) - 0.5) * 0.18),
        inBand > band - 1.1 ? (shade += 0.13) : inBand < 0.9 && (shade -= 0.15),
        wrap(px + py, 4) === 0 && hash(Math.floor((px - py) / 5), stratum, 37) < 0.55 && (shade -= 0.07));
      const crack = valueNoise(px * 0.35, py * 0.08, 3, 38);
      back && Math.abs(crack - 0.5) < 0.012 && share > 0.08 && (shade -= 0.25);
      let color = ramp(THEME.wall, dither(clamp01(shade), 7, px, py) * 0.999);
      return (
        depth <= (back ? 2 : 1) && (color = mix(THEME.wall[1], THEME.crevice, 0.4)),
        back && share > 0.78 && (color = mix(color, THEME.dark, clamp01((share - 0.78) / 0.22))),
        !back && depth === faceHeight && (color = mix(color, THEME.wall[5], 0.55)),
        color
      );
    };
  // The base picture: the floor (worn patches, tile seams, specks, the sandy pools under the shafts with a glowing rim, warm
  // light, darker along the walls), wall faces, and the tops of walls (rock strata, a lip along their edges).
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const index = y * width + x,
        kind = kinds[index],
        edge = edgeDistance[index];
      let color;
      if (kind === FLOOR) {
        const floorTone = clamp01(fbm(x * 0.7, y * 0.7, 11) * 1.15 - 0.1);
        color = ramp(THEME.floor, dither(floorTone, 4, x, y) * 0.999);
        const wear = valueNoise(x, y, 30, 37) * 0.75 + valueNoise(x, y, 10, 38) * 0.25;
        wear > 0.62 && (color = mix(color, THEME.worn, 0.45 * dither(clamp01((wear - 0.62) / 0.16), 3, x, y)));
        const poolDist = poolDistance(x, y),
          seam = wrap(x + y, 5) === 0 && hash(Math.floor((x - y) / 6), Math.floor((x + y) / 5), 31) < 0.62;
        seam
          ? (color = scaleColor(color, poolDist < 0 ? 0.94 : 0.88))
          : wrap(x + y, 5) === 1 &&
            hash(Math.floor((x - y) / 6), Math.floor((x + y - 1) / 5), 31) < 0.62 &&
            (color = scaleColor(color, 1.03));
        const speck = hash(x, y, 30);
        if (
          (speck < 0.035 ? (color = scaleColor(color, 0.88)) : speck > 0.972 && (color = mix(color, THEME.grain, 0.6)),
          hash(x >> 1, y >> 1, 32) < 0.006 && poolDist > 4 && (color = y & 1 ? scaleColor(color, 0.7) : THEME.grain),
          poolDist < 0)
        ) {
          ((color = ramp(THEME.path, dither(0.25 + 0.7 * clamp01(-poolDist / 9) + (fbm(x, y, 61) - 0.5) * 0.3, 4, x, y) * 0.999)),
            seam && (color = scaleColor(color, 0.95)),
            poolDist > -1.3 && (color = THEME.pathEdge));
          const glint = hash(x, y, 62);
          glint < 0.022 ? (color = THEME.spark) : glint < 0.06 && (color = scaleColor(color, 0.95));
        } else poolDist < 6 && (color = mix(color, THEME.path[0], 0.3 * dither(1 - poolDist / 6, 3, x, y)));
        const light = shaftLight(x, y) + (valueNoise(x, y, 6, 47) - 0.5) * 0.08;
        if (light > 0) {
          const level = light > 0.5 ? 1 : light > 0.22 ? 0.62 : 0.3;
          color = addColor(scaleColor(color, 1 + 0.1 * level), THEME.warm, level * 0.55);
        }
        if (exitLight) {
          const distance = Math.hypot((x - exitLight.x) * 1.2, y - exitLight.y);
          distance < 40 && (color = addColor(color, THEME.warm, dither(clamp01(1 - distance / 40) * 1.1, 4, x, y) * 0.8));
        }
        ((color = mix(color, THEME.wall[1], 0.62 * dither(clamp01(Math.exp(-edge / 8) * 1.1 - 0.06), 5, x, y))),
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
          (y + 1 < height ? kinds[index + width] : ROCK) === FACE
            ? (color = mix(color, THEME.lip, 0.75))
            : y + 2 < height && kinds[index + 2 * width] === FACE
              ? (color = mix(color, THEME.lip, 0.25))
              : edge < 1.6
                ? (color =
                    (y > 0 && kinds[index - width] === FLOOR) ||
                    (x > 0 && kinds[index - 1] === FLOOR) ||
                    (y > 0 && x > 0 && kinds[index - width - 1] === FLOOR && kinds[index + 1] !== FLOOR && kinds[index + width] !== FLOOR)
                      ? THEME.lip
                      : THEME.wall[1])
                : edge < 2.6 && (color = mix(color, THEME.wall[5], 0.35)));
        const light = shaftLight(x, y);
        light > -0.4 && (color = addColor(color, THEME.warm, clamp01(light + 0.4) * 0.35 * depthShade));
      }
      setPixel(x, y, quantize(color));
    }
  // Stairs down into the exit.
  if (exitLight) {
    const x0 = ORIGIN_X + (room.exit % room.W) * TILE,
      y0 = ORIGIN_Y + Math.floor(room.exit / room.W) * TILE;
    for (let dy = 0; dy < TILE + MARGIN_BOTTOM; dy++)
      for (let dx = 0; dx < TILE; dx++) {
        const x = x0 + dx,
          y = y0 + dy;
        if (y >= height) continue;
        if (dx < 3 || dx > TILE - 4) {
          setPixel(x, y, dx === 2 || dx === TILE - 3 ? THEME.crevice : scaleColor(getPixel(x, y), 0.8));
          continue;
        }
        const step = Math.floor(dy / 5),
          stepRow = dy % 5,
          stepShade = [1, 0.8, 0.66, 0.58, 0.62, 0.7][Math.min(5, step)];
        let color = stepRow === 0 ? THEME.lip : stepRow === 1 ? THEME.floor[3] : stepRow === 4 ? THEME.wall[1] : THEME.floor[1];
        ((dx === 3 || dx === TILE - 4) && (color = THEME.wall[1]),
          (color = scaleColor(color, stepShade)),
          step >= 3 && (color = addColor(color, THEME.warm, (step - 2) * 0.5 * dither(0.6, 3, x, y))),
          setPixel(x, y, quantize(color)));
      }
  }
  // Stairs down from the start into the wall tile below it, fading to dark.
  if (entrance) {
    const { x: x0, y: y0 } = entrance;
    for (let dy = -1; dy < TILE + MARGIN_BOTTOM; dy++)
      for (let dx = 0; dx < TILE; dx++) {
        const x = x0 + dx,
          y = y0 + dy;
        if (y >= height) continue;
        if (dy < 0) {
          dx > 3 && dx < TILE - 4 && setPixel(x, y, mix(getPixel(x, y), THEME.floor[0], 0.6));
          continue;
        }
        if (dx < 3 || dx > TILE - 4) {
          setPixel(x, y, dx === 2 || dx === TILE - 3 ? THEME.crevice : scaleColor(getPixel(x, y), 0.7));
          continue;
        }
        const step = Math.floor(dy / 5),
          stepRow = dy % 5,
          stepShade = [0.96, 0.78, 0.6, 0.45, 0.32, 0.24][Math.min(5, step)];
        let color = stepRow === 0 ? THEME.lip : stepRow === 1 ? THEME.floor[3] : stepRow === 4 ? THEME.wall[1] : THEME.floor[1];
        (dx === 3 || dx === TILE - 4 ? (color = THEME.wall[1]) : dx === 4 && (color = scaleColor(color, 0.86)),
          (color = mix(scaleColor(color, stepShade), THEME.dark, step >= 4 ? 0.3 * dither(0.6, 3, x, y) : 0)),
          setPixel(x, y, quantize(color)));
      }
  }
  // The ornament panel on the back wall (its dot positions light up when the back door opens), then rock spikes and mounds
  // on wall tiles that border open ones, drawn from the back to the front.
  const painter = {
      set: setPixel,
      get: getPixel,
      T: THEME,
      ox: 0,
      oy: 0,
    },
    ornament = [ornamentLine(ORNAMENT[0])],
    dots = paintDotPanel(
      painter,
      Math.round(width / 2),
      ORIGIN_Y + 6,
      (px, py) => px >= 0 && py >= 0 && px < width && py < height && kinds[py * width + px] === BACK,
      ornament,
    ),
    decor = [];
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
        x = ORIGIN_X + tx * TILE + 12 + Math.round((hash(tx, ty, 92) - 0.5) * 8),
        y = ORIGIN_Y + ty * TILE + (hasFace ? FACE_TOP - 2 : TILE - 4);
      if (ORIGIN_Y + ty * TILE < footY[ORIGIN_X + tx * TILE + 12] - 2 || isKept(x, y)) continue;
      const space = y - (ORIGIN_Y + ty * TILE) + (openAbove ? 3 : 14);
      if (roll < 0.42) {
        const spikeHeight = Math.min(space, Math.round(14 + 8 * hash(seed, 2, 8))),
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
  decor.sort((a, b) => a.y - b.y);
  for (const item of decor) (item.kind === 'spike' ? paintSpike : paintMound)(painter, item);
  const canvas = makeCanvas(width, height);
  canvas.getContext('2d').putImageData(image, 0, 0);
  // Glow layers drawn additively: the pools under the shafts, and the ornament dots.
  const pool = makeCanvas(width, height);
  {
    const ctx = pool.getContext('2d'),
      poolImage = ctx.createImageData(width, height),
      poolPixels = poolImage.data,
      [red, green, blue] = THEME.glow.split(',').map(Number);
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        if (kinds[y * width + x] !== FLOOR) continue;
        const distance = poolDistance(x, y);
        if (distance > 4) continue;
        const alpha = distance < 0 ? 0.35 + 0.65 * clamp01(-distance / 10) : 0.3 * (1 - distance / 4);
        if (hash(x, y, 63) < 0.25 && distance < 0) continue;
        const index = (y * width + x) * 4;
        ((poolPixels[index] = red),
          (poolPixels[index + 1] = green),
          (poolPixels[index + 2] = blue),
          (poolPixels[index + 3] = Math.round(255 * alpha)));
      }
    ctx.putImageData(poolImage, 0, 0);
  }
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
  // Two beams per shaft (drawn shifted in time), and the sand motes that drift down them.
  const beams = shafts.map((shaft) => [makeBeam(THEME, shaft, 0), makeBeam(THEME, shaft, 7)]),
    random = rng(9090),
    sand = [];
  shafts.forEach((shaft, i) => {
    for (let n = 0; n < (i ? 16 : 26); n++)
      sand.push({
        s: i,
        u: random.range(-0.85, 0.85),
        ph: random.range(0, 1),
        p: random.int(800, 1700),
        sw: random.range(0.03, 0.12),
        sp: random.range(0.4, 1.1),
        big: random.chance(0.18),
      });
  });
  // How much light reaches a point (0.72–1.2): more in a shaft, less close to a wall. Sprites are tinted by it.
  const lightAt = (px, py) => {
    ((px = Math.max(0, Math.min(width - 1, Math.round(px)))), (py = Math.max(0, Math.min(height - 1, Math.round(py)))));
    const index = py * width + px,
      distance = kinds[index] === FLOOR ? edgeDistance[index] : 0;
    return Math.max(0.72, Math.min(1.2, 1 + 0.16 * Math.max(0, shaftLight(px, py)) - 0.3 * Math.exp(-distance / 8)));
  };
  return (
    door && paintBackDoor(door, image, width, height, kinds, FLOOR),
    {
      canvas: canvas,
      W: width,
      H: height,
      shafts: shafts,
      beams: beams,
      sand: sand,
      pool: pool,
      dotGlow: dotGlow,
      exitLight: exitLight,
      lightAt: lightAt,
      door: door,
      dots: dots,
      footY: footY,
      backTop: backTop,
    }
  );
}
/**
 * Adds the back door's pictures to door: slab (the closed stone, cut from the room picture) and slabCut (with lit edges, drawn
 * as it sinks), open (the passage behind: steps up to a bright light), and the light that spills onto the floor in front
 * (spill, a fan with ray texture; rays, its bright rays; fan(x, y, rays) its strength; placed at fx, fy, size fw × fh).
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
        ? THEME.lip
        : y === 1
          ? mix(color, THEME.lip, 0.35)
          : x === 0
            ? mix(color, THEME.lip, 0.3)
            : x === doorWidth - 1
              ? scaleColor(color, 0.6)
              : color;
    })));
  const GOLD = [255, 214, 120],
    BRIGHT = [255, 240, 196];
  door.open = paintCanvas(doorWidth + 2, doorHeight + 1, (x, y) => {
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
    let color = stepRow === 4 ? THEME.spark : stepRow === 3 ? THEME.path[3] : stepRow === 0 ? THEME.pathEdge : THEME.path[1];
    return (
      (color = mix(scaleColor(color, 0.55 + 0.45 * bright), GOLD, dither(clamp01(near * 0.9 - 0.15), 4, x, y) * 0.5)),
      hash(x, y, 102) < 0.06 && (color = scaleColor(color, 0.92)),
      (dx === 3 || dx === doorWidth - 4) && (color = scaleColor(color, 0.8)),
      quantize(color)
    );
  });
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
      light > 0 ? [...GOLD, Math.round(255 * Math.min(1, light) * 0.75)] : null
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
 * The tile sprites (24 × 24 unless noted): boulder and its shadow, pit (an open hole) and filled (a hole filled by a boulder),
 * plate[group][pressed] (buttons), plateRing (their glow ring), door (a closed gate, DOOR_HEIGHT tall),
 * doorOpen[group][side] (an open gate's floor slot, for passages running up-down or left-right), glow(radius, color),
 * exitGlow, gemGlow (a group's glow) and shadow[size] (the walker's shadow).
 */
function paintSprites(room) {
  const sprites = {},
    pick = (list, index) => list[Math.max(0, Math.min(list.length - 1, index))];
  ((sprites.boulder = paintCanvas(24, 24, (x, y) => {
    const angle = Math.atan2(y - 12, x - 11.5),
      radius = 10.4 + (valueNoise(angle * 3 + 10, 0, 1, 57) - 0.5) * 1.2,
      nx = (x - 11.5) / radius,
      ny = (y - 12) / (radius * 0.96),
      r2 = nx * nx + ny * ny;
    if (r2 > 1) return null;
    if (r2 > 0.83) return OUTLINE;
    const nz = Math.sqrt(1 - r2),
      light = clamp01(-nx * 0.5 - ny * 0.62 + nz * 0.55);
    let level = Math.floor(light * 5.4 + bayer(x, y) * 0.8);
    const grain = fbm(x * 2.6, y * 2.6, 52);
    return (
      grain < 0.4 ? (level -= 1) : grain > 0.62 && (level += 1),
      hash(x, y, 53) < 0.05 && (level -= 1),
      Math.abs(y - 13 - nx * 2.5 - Math.sin(x * 0.9) * 0.6) < 0.55 && x > 3 && x < 21 && (level -= 1),
      (Math.abs(x - 8 - (y - 6) * 0.35) < 0.6 && y > 7 && y < 12) ||
      (Math.abs(y - 17 - (x - 13) * 0.3) < 0.55 && x > 13 && x < 19) ||
      (Math.abs(x - 15 + (y - 4) * 0.5) < 0.5 && y > 3 && y < 8)
        ? BOULDER_RAMP[1]
        : ((x === 7 || x === 8) && y === 5) || (x === 6 && y === 6)
          ? BOULDER_RAMP[6]
          : pick(BOULDER_RAMP, Math.max(1, Math.min(6, level)))
    );
  })),
    (sprites.bshadow = paintCanvas(26, 8, (x, y) => {
      const nx = (x - 13.5) / 12,
        ny = (y - 3.5) / 3.6,
        r2 = nx * nx + ny * ny;
      return r2 <= 0.5 ? [30, 16, 8, 120] : r2 <= 1 && bayer(x, y) < 0.6 ? [30, 16, 8, 80] : null;
    })));
  // Inside the hole outline (a rounded square with a wobbly edge), shrunk by inset.
  const inPit = (x, y, inset = 0) => {
    const angle = Math.atan2(y - 12.5, x - 11.5),
      wobble = 1 + (valueNoise(angle * 2.2 + 20, 3, 1, 61) - 0.5) * 0.16,
      nx = Math.abs(x - 11.5) / (9.6 * wobble - inset),
      ny = Math.abs(y - 12.5) / (8.8 * wobble - inset);
    return Math.pow(nx, 3) + Math.pow(ny, 3) <= 1;
  };
  ((sprites.pit = paintCanvas(24, 24, (x, y) => {
    if (!inPit(x, y))
      return inPit(x, y, -1.4)
        ? hash(x, y, 62) < 0.55
          ? scaleColor(THEME.floor[0], 0.82)
          : THEME.worn
        : inPit(x, y, -2.6) && hash(x, y, 63) < 0.3
          ? THEME.worn
          : null;
    if (!inPit(x, y, 1)) return y > 14 ? THEME.lip : THEME.crevice;
    let depth = 0;
    for (; inPit(x, y - depth - 1) && depth < 30;) depth++;
    if (depth < 7) {
      let level = 5 - Math.floor(depth * 0.75);
      return (depth % 3 === 2 && level--, hash(x, y, 64) < 0.15 && level--, pick(THEME.wall, level));
    }
    return depth < 9 && bayer(x, y) < 0.5 - (depth - 7) * 0.25 ? THEME.wall[1] : [14, 8, 6];
  })),
    (sprites.filled = paintCanvas(24, 24, (x, y) => {
      if (!inPit(x, y, -0.6)) return inPit(x, y, -1.6) && hash(x, y, 68) < 0.5 ? THEME.worn : null;
      if (!inPit(x, y, 0.6)) return hash(x, y, 63) < 0.5 ? THEME.crevice : THEME.worn;
      const cx = 11.5,
        cy = 12.5,
        angle = Math.atan2(y - cy, x - cx),
        radius = Math.hypot(x - cx, y - cy);
      if (
        (Math.abs(Math.sin(angle * 2.5 + 0.7)) < 0.13 && radius > 3) ||
        (Math.abs(radius - 4.5) < 0.5 && hash(Math.round(angle * 3), 0, 64) < 0.7)
      )
        return THEME.floor[0];
      let level = 3 + (fbm(x * 2, y * 2, 66) > 0.55 ? 1 : 0) + (y < cy - radius * 0.4 ? 1 : 0) - (y > cy + radius * 0.5 ? 1 : 0);
      hash(x, y, 67) < 0.08 && level--;
      const stone = pick(BOULDER_RAMP, level),
        floor = pick(THEME.floor, level - 2);
      return fbm(x * 2, y * 2, 69) > 0.5 ? mix(stone, floor, 0.6) : mix(stone, floor, 0.35);
    })));
  // The colour of a glyphShade level in a group colour, brighter when lit.
  const glyphColor = (colors, level, lit) =>
    level === 1
      ? lit
        ? colors.c
        : colors.lo
      : level === 3
        ? lit
          ? [255, 255, 236]
          : colors.c
        : lit
          ? colors.hi
          : mix(colors.lo, colors.c, 0.55);
  return (
    (sprites.plate = GROUP_COLORS.map((colors, group) =>
      [false, true].map((pressed) =>
        paintCanvas(24, 24, (x, y) => {
          const top = 4 + (pressed ? 1 : 0),
            bottom = 18 + (pressed ? 1 : 0);
          for (const [cornerX, cornerY] of [
            [1, 1],
            [21, 1],
            [1, 21],
            [21, 21],
          ])
            if (x >= cornerX && x <= cornerX + 1 && y >= cornerY && y <= cornerY + 1)
              return x === cornerX && y === cornerY
                ? pressed
                  ? colors.hi
                  : colors.c
                : x === cornerX + 1 && y === cornerY + 1
                  ? colors.lo
                  : pressed
                    ? colors.c
                    : mix(colors.lo, colors.c, 0.6);
          if (x < 2 || x > 21 || y < 2 || y > 21) return null;
          if (x === 2 || x === 21 || y === 2 || y === 21) return THEME.crevice;
          if (x === 3 || x === 20 || y === 3 || y === 20) return pressed ? colors.c : mix(colors.lo, THEME.crevice, 0.3);
          if (y > bottom && !pressed) return y === bottom + 1 ? THEME.block[0] : scaleColor(THEME.block[0], 0.8);
          if (y < top) return THEME.wall[1];
          if (x === 4 || y === top) return THEME.lip;
          if (x === 19 || y === bottom) return THEME.block[0];
          let color = ramp(THEME.block, dither(0.55 + (fbm(x * 3, y * 3, 70) - 0.5) * 0.6, 3, x, y) * 0.999);
          (hash(x, y, 71) < 0.06 && (color = scaleColor(color, 0.9)), pressed && (color = scaleColor(color, 0.92)));
          const glyph = glyphShade(group, x - 8, (y - (top + bottom) / 2 + 3.5) | 0);
          return x >= 8 && x <= 14 && glyph ? glyphColor(colors, glyph, pressed) : color;
        }),
      ),
    )),
    (sprites.plateRing = GROUP_COLORS.map((colors) =>
      paintCanvas(36, 30, (x, y) => {
        const r = Math.hypot((x - 17.5) / 17, (y - 14.5) / 14);
        if (r > 1 || r < 0.62) return null;
        const ring = 1 - Math.abs(r - 0.82) / 0.2;
        return ring > bayer(x, y) * 0.9 ? [...colors.c, 255 * clamp01(ring) * 0.9] : null;
      }),
    )),
    (sprites.door = GROUP_COLORS.map((colors, group) =>
      paintCanvas(24, DOOR_HEIGHT, (x, y) => {
        if (x === 0 || x === 23 || y === 0 || y === DOOR_HEIGHT - 1) return OUTLINE;
        const capHeight = 9;
        if (y < capHeight) {
          if (y === 1 || x === 1) return THEME.lip;
          if (y === capHeight - 1) return mix(THEME.lip, THEME.block[2], 0.4);
          let capColor = ramp(THEME.block, dither(0.7 + (fbm(x * 3, y * 3, 72) - 0.5) * 0.5, 3, x, y) * 0.999);
          return (hash(x, y, 73) < 0.06 && (capColor = scaleColor(capColor, 0.9)), capColor);
        }
        const bodyY = y - capHeight;
        if (x >= 7 && x <= 16 && bodyY >= 3 && bodyY <= 13) {
          if (x === 7 || x === 16 || bodyY === 3 || bodyY === 13) return bodyY === 3 || x === 7 ? colors.lo : colors.c;
          const glyph = glyphShade(group, x - 8, bodyY - 4 - 0);
          return x >= 8 && x <= 14 && bodyY >= 4 && bodyY <= 10 && glyph ? glyphColor(colors, glyph, false) : THEME.wall[1];
        }
        const course = Math.floor(bodyY / 5),
          joint = wrap(x + (course & 1) * 6, 12) === 0;
        if (bodyY % 5 === 4 || joint) return THEME.wall[2];
        let color = ramp(THEME.block, dither(0.35 - bodyY * 0.012 + (fbm(x * 3, y * 3, 74) - 0.5) * 0.4, 3, x, y) * 0.999);
        return (
          bodyY % 5 === 0 && (color = mix(color, THEME.lip, 0.4)),
          x === 1 && (color = mix(color, THEME.lip, 0.35)),
          x === 22 && (color = scaleColor(color, 0.82)),
          hash(x, y, 75) < 0.06 && (color = scaleColor(color, 0.88)),
          bodyY === 0 && (color = colors.c),
          color
        );
      }),
    )),
    (sprites.doorOpen = GROUP_COLORS.map((colors, group) =>
      [0, 1].map((vertical) =>
        paintCanvas(24, 24, (x, y) => {
          const across = vertical ? y : x,
            along = vertical ? x : y;
          if (across <= 2 || across >= 21) return across === 2 || across === 21 ? THEME.crevice : null;
          if (across === 3 || across === 20) return colors.c;
          if (across === 4 || across === 19) return mix(colors.lo, THEME.crevice, 0.3);
          if (along === 0 || along === 23) return THEME.crevice;
          let color = ramp(THEME.block, dither(0.5 + (fbm(x * 3, y * 3, 76) - 0.5) * 0.5, 3, x, y) * 0.999);
          (hash(x, y, 77) < 0.06 && (color = scaleColor(color, 0.9)),
            wrap(along, 8) === 0 && (color = THEME.block[0]),
            along === 1 && (color = mix(color, THEME.lip, 0.5)));
          const glyph = glyphShade(group, x - 8, y - 8);
          return x >= 8 && x <= 14 && y >= 8 && y <= 14 && glyph ? mix(glyphColor(colors, glyph, false), color, 0.25) : color;
        }),
      ),
    )),
    (sprites.glow = (radius, color) =>
      paintCanvas(radius * 2, radius * 2, (x, y) => {
        const distance = Math.hypot(x - radius + 0.5, y - radius + 0.5) / radius;
        if (distance >= 1) return null;
        const level = Math.floor((1 - distance) * (1 - distance) * 6 + bayer(x, y)) / 6;
        return level > 0 ? [...color, level * 255] : null;
      })),
    (sprites.exitGlow = sprites.glow(26, [255, 200, 110])),
    (sprites.gemGlow = GROUP_COLORS.map((colors) => sprites.glow(10, colors.c))),
    (sprites.shadow = [0, 1, 2, 3].map((size) => {
      const rx = 7 + 3 * size,
        ry = Math.max(3, Math.round(rx * 0.4));
      return paintCanvas(rx * 2 + 3, ry * 2 + 3, (x, y) => {
        const nx = (x - rx - 1) / (rx + 1),
          ny = (y - ry - 1) / (ry + 1),
          r2 = nx * nx + ny * ny;
        return r2 <= 0.45 ? [34, 18, 8, 120] : r2 <= 1 && bayer(x, y) < 1.15 - r2 ? [34, 18, 8, 70] : null;
      });
    })),
    sprites
  );
}
// The sprite sheet row for each direction (up, down, left, right).
const FACING_ROW = {
  0: 4,
  1: 0,
  2: 6,
  3: 2,
};
/**
 * Loads the walking sprite of a Pokémon (assets/sprites/<dex>/): its Walk, Idle and push (Attack, else Charge, else Walk)
 * animations, each with an outline added and the feet position of every frame (from the Shadow sheet), and its shadow size.
 */
async function loadWalker(dex) {
  const info = (await (await fetch('/assets/sprites/anims.json')).json())[dex];
  if (!info) throw new Error('no sprite ' + dex);
  const loadImage = (url) =>
      new Promise((resolve) => {
        const image = new Image();
        ((image.onload = () => resolve(image)), (image.onerror = () => resolve(null)), (image.src = url));
      }),
    loadAnim = async (name) => {
      const anim = info.anims[name];
      if (!anim?.file) return null;
      const base = anim.file.replace('-Anim.png', ''),
        [sheet, shadowSheet] = await Promise.all([
          loadImage(`/assets/sprites/${dex}/${anim.file}`),
          loadImage(`/assets/sprites/${dex}/${base}-Shadow.png`),
        ]);
      if (!sheet) return null;
      const cols = sheet.width / anim.w,
        rowCount = sheet.height / anim.h,
        canvas = makeCanvas(sheet.width, sheet.height),
        ctx = canvas.getContext('2d');
      ctx.drawImage(sheet, 0, 0);
      const image = ctx.getImageData(0, 0, canvas.width, canvas.height),
        pixels = image.data,
        outlined = new Uint8ClampedArray(pixels),
        width = canvas.width,
        height = canvas.height,
        opaque = (x, y) => pixels[(y * width + x) * 4 + 3] > 0;
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
          if (opaque(x, y)) continue;
          const cellX = x % anim.w,
            cellY = y % anim.h;
          if (
            (cellX > 0 && opaque(x - 1, y)) ||
            (cellX < anim.w - 1 && opaque(x + 1, y)) ||
            (cellY > 0 && opaque(x, y - 1)) ||
            (cellY < anim.h - 1 && opaque(x, y + 1))
          ) {
            const index = (y * width + x) * 4;
            ((outlined[index] = OUTLINE[0]),
              (outlined[index + 1] = OUTLINE[1]),
              (outlined[index + 2] = OUTLINE[2]),
              (outlined[index + 3] = 255));
          }
        }
      ctx.putImageData(new ImageData(outlined, width, height), 0, 0);
      let feet = null;
      if (shadowSheet) {
        const shadowCanvas = makeCanvas(shadowSheet.width, shadowSheet.height),
          shadowCtx = shadowCanvas.getContext('2d');
        shadowCtx.drawImage(shadowSheet, 0, 0);
        const shadowPixels = shadowCtx.getImageData(0, 0, shadowCanvas.width, shadowCanvas.height).data;
        feet = [];
        for (let row = 0; row < rowCount; row++) {
          const rowFeet = [];
          for (let col = 0; col < cols; col++) {
            let sumX = 0,
              sumY = 0,
              count = 0;
            for (let py = 0; py < anim.h; py++)
              for (let px = 0; px < anim.w; px++)
                shadowPixels[((row * anim.h + py) * shadowCanvas.width + col * anim.w + px) * 4 + 3] &&
                  ((sumX += px), (sumY += py), count++);
            rowFeet.push(
              count
                ? {
                    x: sumX / count,
                    y: sumY / count,
                  }
                : null,
            );
          }
          feet.push(rowFeet);
        }
      }
      return {
        ...anim,
        sheet: canvas,
        cols: cols,
        rows: rowCount,
        feet: feet,
        total: anim.durations.reduce((sum, duration) => sum + duration, 0),
      };
    },
    [walk, idle, attack, charge] = await Promise.all(['Walk', 'Idle', 'Attack', 'Charge'].map(loadAnim));
  return {
    dex: dex,
    shadowSize: info.shadowSize ?? 1,
    walk: walk,
    idle: idle || walk,
    push: attack || charge || walk,
  };
}
/** The frame of an animation at time (in 60 Hz ticks), from its frame durations; without loop it stops on the last frame. */
function frameAt(anim, time, loop = true) {
  let left = loop ? time % anim.total : Math.min(time, anim.total - 1),
    frame = 0;
  for (; frame < anim.durations.length - 1 && left >= anim.durations[frame];) ((left -= anim.durations[frame]), frame++);
  return frame;
}
// Sound effects made with Web Audio: the context starts on the first direction input; noise() is a filtered noise burst and
// tone() a gliding tone.
let audio = null;
const startAudio = () => {
  try {
    ((audio ||= new (window.AudioContext || window.webkitAudioContext)()), audio.state === 'suspended' && audio.resume());
  } catch {}
  return audio;
};
function noise(ctx, duration, cutoff, volume, q = 0.7) {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate),
    samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / samples.length, 2);
  const source = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter(),
    gain = ctx.createGain();
  ((source.buffer = buffer),
    (filter.type = 'lowpass'),
    (filter.frequency.value = cutoff),
    (filter.Q.value = q),
    (gain.gain.value = volume),
    source.connect(filter).connect(gain).connect(ctx.destination),
    source.start());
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
// The chamber sounds (silent until the audio context has started).
const SOUNDS = {
  thud() {
    const ctx = audio;
    ctx && (noise(ctx, 0.16, 260, 0.5), tone(ctx, 95, 45, 0.16, 0.35));
  },
  fall() {
    const ctx = audio;
    ctx && (noise(ctx, 0.4, 180, 0.6), tone(ctx, 70, 30, 0.35, 0.45));
  },
  grind() {
    const ctx = audio;
    ctx && noise(ctx, 0.22, 900, 0.07, 2);
  },
  rumble() {
    const ctx = audio;
    ctx && (noise(ctx, 0.8, 110, 0.7), tone(ctx, 55, 40, 0.7, 0.3, 'triangle'), tone(ctx, 660, 990, 0.25, 0.05, 'sine', 0.45));
  },
  bump() {
    const ctx = audio;
    ctx && tone(ctx, 120, 90, 0.06, 0.12, 'square');
  },
  open() {
    const ctx = audio;
    ctx && [523, 659, 784, 1047].forEach((frequency, i) => tone(ctx, frequency, frequency, 0.5, 0.06, 'triangle', i * 0.12));
  },
  quake() {
    const ctx = audio;
    ctx && (noise(ctx, 1.9, 95, 0.9), tone(ctx, 50, 34, 1.7, 0.35, 'triangle'));
  },
  chime(note) {
    const ctx = audio;
    if (!ctx) return;
    const frequency = 660 * Math.pow(2, (note % 12) / 12);
    tone(ctx, frequency, frequency * 1.01, 0.18, 0.025, 'triangle');
  },
  slide() {
    const ctx = audio;
    ctx && (noise(ctx, 1.2, 420, 0.18, 1.5), noise(ctx, 1.2, 120, 0.5));
  },
  swell() {
    const ctx = audio;
    ctx && [392, 494, 587, 784].forEach((frequency, i) => tone(ctx, frequency, frequency, 1.1, 0.045, 'sine', i * 0.07));
  },
};
/**
 * Runs a rock chamber in host. options: rows (the floor plan), push (false: boulders cannot be pushed), dex (the walker, default
 * Lucario), touch (show the touch pad; by default on coarse pointers), endText (the end card), prefix (moves already played,
 * replayed silently at the start and on restart), onLeave() and onSolved({ moves, steps, pushes }). Returns moves, state,
 * restart(), applyMoves(moves) (false if one fails), destroy() and _isHoleOpen(tile).
 */
async function createChamber(host, options) {
  const rows = options.rows,
    room = parseRoom(rows, {
      push: options.push,
    });
  let state = newState(room),
    moves = '';
  const sprites = paintSprites(room),
    art = paintRoom(room, rows),
    walker = await loadWalker(options.dex || '0448');
  try {
    const font = new FontFace('Pixel', 'url(/assets/fonts/PressStart2P.ttf)');
    (await font.load(), document.fonts.add(font));
  } catch {}
  (host.classList.add('chamber'),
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
  // A tile's top-left pixel; doorSide is 1 for a gate in a left-right passage (walls above and below it).
  const tileXY = (tile) => [ORIGIN_X + (tile % room.W) * TILE, ORIGIN_Y + Math.floor(tile / room.W) * TILE],
    doorSide = (tile) => (room.wall[tile - room.W] && room.wall[tile + room.W] && !(room.wall[tile - 1] && room.wall[tile + 1]) ? 1 : 0),
    door = art.door,
    backGroup = door ? room.gate[door.gate] : -1;
  let backOpened = false,
    quake = null,
    grains = [],
    endStage = 0,
    view;
  /** Rebuilds what is drawn from the game state: boulders, buttons, gates (height 1 closed, 0 open) and the walker. */
  function resetView(dir = 1) {
    const open = gatesOpen(room, state);
    view = {
      blocks: [],
      plates: new Map(),
      doors: new Map(),
      filled: state.filled,
      me: {
        x: 0,
        y: 0,
        dir: dir,
        anim: null,
        mode: 'idle',
        clock: 0,
        alpha: 1,
      },
      fx: [],
      shake: 0,
      flash: 0,
      done: 0,
    };
    for (let tile = 0; tile < room.N; tile++) {
      if (state.bAt[tile]) {
        const [blockX, blockY] = tileXY(tile);
        view.blocks.push({
          tile: tile,
          x: blockX,
          y: blockY,
          anim: null,
          fall: 0,
        });
      }
      (room.btn[tile] >= 0 && view.plates.set(tile, state.bAt[tile] ? 1 : 0),
        room.gate[tile] >= 0 &&
          view.doors.set(tile, {
            h: open[room.gate[tile]] ? 0 : 1,
            to: open[room.gate[tile]] ? 0 : 1,
            g: room.gate[tile],
            hidden: !!door && tile === door.gate,
          }));
    }
    const [x, y] = tileXY(state.p);
    ((view.me.x = x), (view.me.y = y), (stepsLabel.textContent = state.steps));
  }
  resetView();
  // Input: held directions (the last one held repeats) and a tapped one that is played once.
  const held = [];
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
      const action = actionOfKey((event.key || '').toLowerCase());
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
  const padImages = [-1, 0, 1, 2, 3].map((dir) => paintPad(dir)),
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
      (event.currentTarget.blur(), restart());
    }));
  let zoom = 2,
    viewW = art.W,
    viewH = art.H,
    camX = 0,
    camY = 0;
  /** Sizes the canvas to the stage at a whole zoom (a tile at least 22 CSS pixels) and centres the camera. */
  function fit() {
    const ratio = window.devicePixelRatio || 1,
      rect = stage.getBoundingClientRect(),
      availableHeight = touch ? host.clientHeight - bar.offsetHeight - pad.offsetHeight : rect.height,
      maxWidth = Math.max(100, rect.width) * ratio,
      maxHeight = Math.max(100, availableHeight) * ratio;
    let scale = Math.floor(Math.min(maxWidth / art.W, maxHeight / art.H));
    const minTile = 22 * ratio;
    (scale * TILE < minTile && (scale = Math.ceil(minTile / TILE)),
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
  const clampCam = (value, max) => (max <= 0 ? max / 2 : Math.max(0, Math.min(max, value))),
    resizer = new ResizeObserver(fit);
  (resizer.observe(touch ? host : stage), fit());
  let busyUntil = 0,
    lastBump = 0,
    hint = null,
    hintTimer = 0;
  /** The hint shown when a boulder cannot be pushed. */
  function showHint() {
    (hint ||
      ((hint = document.createElement('div')),
      (hint.style.cssText =
        'position:absolute;left:50%;bottom:12px;transform:translateX(-50%);max-width:90%;padding:6px 12px;border-radius:8px;background:rgba(10,8,20,.85);color:#f4ecd8;font:600 13px/1.35 system-ui,sans-serif;text-align:center;pointer-events:none;transition:opacity .3s;z-index:5'),
      getComputedStyle(stage).position === 'static' && (stage.style.position = 'relative'),
      stage.appendChild(hint)),
      (hint.textContent = "The boulder won't budge. A lead that knows Strength could move it."),
      (hint.style.opacity = '1'),
      clearTimeout(hintTimer),
      (hintTimer = setTimeout(() => {
        hint.style.opacity = '0';
      }, 2600)));
  }
  /**
   * Plays one move: walks or pushes (a bump sound when blocked), animates the walker and the boulder, then updates the gates
   * once the push is done; a gate that opens shakes the room. The first opening of the back door starts the quake instead.
   */
  function step(dir, now) {
    const result = tryMove(room, state, dir);
    if ((result && (moves += DIRS[dir]), (view.me.dir = dir), !result))
      return (
        now - lastBump > 260 && (SOUNDS.bump(), (lastBump = now)),
        room.noPush && state.bAt[state.p + room.D[dir]] && showHint(),
        false
      );
    const duration = result.push ? PUSH_MS : WALK_MS,
      [fromX, fromY] = tileXY(result.from),
      [toX, toY] = tileXY(result.to);
    if (
      ((view.me.anim = {
        fx: fromX,
        fy: fromY,
        tx: toX,
        ty: toY,
        t0: now,
        dur: duration,
      }),
      (view.me.mode = result.push ? 'push' : 'walk'),
      result.push && (view.me.pushT0 = now),
      (busyUntil = now + duration),
      (stepsLabel.textContent = state.steps),
      result.push)
    ) {
      const block = view.blocks.find((candidate) => candidate.tile === result.push.from),
        [blockFromX, blockFromY] = tileXY(result.push.from),
        [blockToX, blockToY] = tileXY(result.push.to);
      (room.btn[result.push.from] >= 0 && view.plates.set(result.push.from, 0),
        (block.tile = result.push.to),
        (block.anim = {
          fx: blockFromX,
          fy: blockFromY,
          tx: blockToX,
          ty: blockToY,
          t0: now,
          dur: duration,
          fell: result.push.fell,
          to: result.push.to,
        }),
        SOUNDS.grind());
    }
    const open = gatesOpen(room, state);
    return (
      after(result.push ? duration : 0, () => {
        for (const [tile, doorState] of view.doors) {
          const target = open[doorState.g] ? 0 : 1;
          if (target !== doorState.to) {
            if (
              ((doorState.to = target),
              (doorState.t0 = performance.now()),
              (doorState.from = doorState.h),
              (doorState.dur = null),
              doorState.hidden)
            ) {
              !target && !backOpened
                ? openBackDoor(doorState)
                : ((doorState.dur = target ? 650 : 900), (view.shake = target ? 14 : 18), SOUNDS.slide());
              continue;
            }
            target || ((view.shake = 22), (view.flash = 1), SOUNDS.rumble(), dustAt(tile, 14));
          }
        }
      }),
      result.solved &&
        after(duration, () => {
          ((view.done = performance.now()), (view.doneAt = [view.me.x, view.me.y]), SOUNDS.open());
        }),
      true
    );
  }
  /** The back door opens: a quake, sand streams from the back wall, the ornament dots light up, then the slab sinks out of sight. */
  function openBackDoor(doorState) {
    const now = performance.now();
    ((backOpened = true),
      (quake = {
        t0: now,
        streams: [],
      }),
      (doorState.from = 1),
      (doorState.t0 = now + 1300),
      (doorState.dur = 1100),
      (busyUntil = Math.max(busyUntil, now + 1250)),
      SOUNDS.quake(),
      after(1300, SOUNDS.slide),
      after(2300, SOUNDS.swell));
    const random = rng(4242);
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
  // Delayed calls; puff() and dustAt() throw dust particles.
  const timers = [],
    after = (delay, callback) =>
      timers.push({
        at: performance.now() + delay,
        f: callback,
      }),
    GRAIN = THEME.grain;
  function puff(x, y, count, speed = 1, color = GRAIN) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2,
        velocity = (0.15 + Math.random() * 0.5) * speed;
      view.fx.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * velocity * 1.4,
        vy: Math.sin(angle) * velocity * 0.6 - 0.15,
        life: 26 + Math.random() * 20,
        t: 0,
        col: color,
      });
    }
  }
  function dustAt(tile, count) {
    const [x, y] = tileXY(tile);
    for (let i = 0; i < count; i++) puff(x + 2 + Math.random() * 20, y + 15 + Math.random() * 3, 1, 1.4);
  }
  // Dust floating in the air.
  const motes = Array.from(
    {
      length: 40,
    },
    (_, i) => ({
      x: Math.random() * art.W,
      y: ORIGIN_Y + Math.random() * (art.H - ORIGIN_Y),
      ph: Math.random() * 2e3,
      p: 900 + Math.random() * 1100,
      dx: (10 + Math.random() * 16) * (Math.random() < 0.5 ? 1 : -1),
      rise: 3 + Math.random() * 7,
      k: i,
    }),
  );
  let fadeStart = 0;
  /** Starts over and silently replays options.prefix (pushing allowed); returns the direction the walker faces. */
  function replayPrefix() {
    ((state = newState(room)), (moves = ''), (backOpened = false));
    let dir = 1;
    if (options.prefix) {
      const noPush = room.noPush;
      room.noPush = false;
      for (const move of options.prefix) {
        const index = DIRS.indexOf(move),
          result = index < 0 ? null : tryMove(room, state, index);
        if (!result) break;
        ((dir = index), (moves += move), result.opened.includes(backGroup) && (backOpened = true));
      }
      ((room.noPush = noPush), (state.steps = 0), (state.pushes = 0));
    }
    return dir;
  }
  function restart() {
    const dir = replayPrefix();
    ((quake = null),
      (grains = []),
      (endStage = 0),
      (endScreen.className = 'ch-end'),
      resetView(dir),
      (busyUntil = 0),
      (held.length = 0),
      (tapped = -1),
      (fadeStart = performance.now()),
      (timers.length = 0));
  }
  let frameId = 0,
    lastTime = performance.now();
  function tick(now) {
    frameId = requestAnimationFrame(tick);
    const dt = Math.min(50, now - lastTime);
    lastTime = now;
    for (let i = timers.length - 1; i >= 0; i--) now >= timers[i].at && timers.splice(i, 1)[0].f();
    if (!state.solved && now >= busyUntil) {
      const dir = held.length ? held[held.length - 1] : tapped;
      ((tapped = -1), dir >= 0 && step(dir, now));
    }
    (update(now, dt), draw(now));
  }
  /**
   * Advances the animations: the walker (walking out of the exit once solved, then the end screen and onSolved), boulders
   * sliding and falling into holes, gates, the quake's sand streams, dust, and the camera.
   */
  function update(now, dt) {
    const me = view.me;
    if (me.anim) {
      const progress = clamp01((now - me.anim.t0) / me.anim.dur);
      ((me.x = me.anim.fx + (me.anim.tx - me.anim.fx) * progress),
        (me.y = me.anim.fy + (me.anim.ty - me.anim.fy) * progress),
        progress >= 1 && ((me.anim = null), (held.length && !state.solved) || (me.mode = 'idle')));
    }
    if ((me.mode !== 'idle' ? (me.clock += dt * 0.06) : (me.clock = 0), state.solved && view.done)) {
      const elapsed = now - view.done,
        progress = clamp01(elapsed / 1e3),
        heading = room.D[me.dir] === -room.W ? [0, -1] : room.D[me.dir] === room.W ? [0, 1] : [Math.sign(room.D[me.dir]), 0];
      if (
        ((me.mode = 'walk'),
        (me.clock += dt * 0.06),
        (me.x = view.doneAt[0] + heading[0] * 12 * progress),
        (me.y = view.doneAt[1] + heading[1] * 12 * progress),
        (me.alpha = 1 - clamp01((elapsed - 250) / 650)),
        elapsed > 700 && endStage < 1 && ((endStage = 1), endScreen.classList.add('on')),
        elapsed > 1500 && endStage < 2)
      ) {
        ((endStage = 2), endScreen.classList.add('card'));
        try {
          options.onSolved?.({
            moves: moves,
            steps: state.steps,
            pushes: state.pushes,
          });
        } catch (error) {
          console.error(error);
        }
      }
    }
    for (const block of view.blocks) {
      if (block.anim) {
        const progress = clamp01((now - block.anim.t0) / block.anim.dur),
          eased = progress < 0.15 ? 0 : smoothstep((progress - 0.15) / 0.85);
        if (
          ((block.x = block.anim.fx + (block.anim.tx - block.anim.fx) * eased),
          (block.y = block.anim.fy + (block.anim.ty - block.anim.fy) * eased),
          progress >= 1)
        ) {
          const anim = block.anim;
          ((block.anim = null),
            anim.fell
              ? ((block.falling = now), SOUNDS.fall())
              : (SOUNDS.thud(),
                puff(block.x + 12, block.y + 22, 6),
                room.btn[anim.to] >= 0 && (view.plates.set(anim.to, 1), (view.flash = Math.max(view.flash, 0.35)))));
        }
      }
      if (block.falling) {
        const fall = clamp01((now - block.falling) / FALL_MS);
        ((block.fall = fall),
          fall >= 1 &&
            ((block.gone = true),
            (view.filled = state.filled),
            puff(block.x + 12, block.y + 14, 16, 1.6),
            (view.shake = Math.max(view.shake, 10))));
      }
    }
    view.blocks = view.blocks.filter((block) => !block.gone);
    for (const [tile, doorState] of view.doors)
      if (doorState.t0 != null) {
        const progress = clamp01((now - doorState.t0) / (doorState.dur || (doorState.to ? DOOR_MS * 0.6 : DOOR_MS)));
        if (
          ((doorState.h =
            doorState.from +
            (doorState.to - doorState.from) * (doorState.to || doorState.hidden ? smoothstep(progress) : progress * progress)),
          doorState.hidden &&
            progress > 0 &&
            progress < 1 &&
            Math.random() < dt * 0.03 &&
            puff(door.x0 + Math.random() * door.w, door.y1 - 1, 1, 1.2),
          progress >= 1 && ((doorState.h = doorState.to), (doorState.t0 = null), doorState.hidden))
        ) {
          view.shake = Math.max(view.shake, 8);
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
              col: Math.random() < 0.3 ? THEME.spark : THEME.grain,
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
          col: THEME.grain,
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
        (particle.vy = particle.vy * 0.94 - 0.004));
    ((view.fx = view.fx.filter((particle) => particle.t < particle.life)),
      (view.shake = Math.max(0, view.shake - dt * 0.06)),
      (view.flash = Math.max(0, view.flash - dt * 0.0015)));
    const targetX = clampCam(me.x + 12 - viewW / 2, art.W - viewW),
      targetY = clampCam(me.y + 4 - viewH / 2, art.H - viewH);
    ((camX += (targetX - camX) * Math.min(1, dt * 0.008)), (camY += (targetY - camY) * Math.min(1, dt * 0.008)));
  }
  /**
   * Draws a frame into the scene canvas: the room, hole, button and open gate tiles, the back door, glows (pools, ornament
   * dots, exit, buttons, gates), boulders, closed gates and the walker in depth order, beams, sand, dust, the restart fade;
   * then copies the camera's view to the screen, shaken.
   */
  function draw(now) {
    const ctx = sceneCtx,
      seconds = now / 1e3,
      ticks = now / 16.67;
    ((ctx.globalCompositeOperation = 'source-over'), (ctx.globalAlpha = 1), ctx.drawImage(art.canvas, 0, 0));
    const light = (px, py) => art.lightAt(px, py),
      backDoor = door && view.doors.get(door.gate),
      sinceQuake = quake ? now - quake.t0 : 1e9,
      openness = backDoor && backOpened ? 1 - backDoor.h : 0;
    if (backDoor && backOpened && (backDoor.h < 1 || sinceQuake > 1300)) {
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
    for (let tile = 0; tile < room.N; tile++) {
      const [x, y] = tileXY(tile);
      (door && tile === door.gate) ||
        (room.holeIdx[tile] >= 0
          ? drawLit(ctx, (view.filled >> room.holeIdx[tile]) & 1 ? sprites.filled : sprites.pit, x, y, light(x + 12, y + 12))
          : room.btn[tile] >= 0
            ? drawLit(ctx, sprites.plate[room.btn[tile]][view.plates.get(tile) ? 1 : 0], x, y, light(x + 12, y + 12))
            : room.gate[tile] >= 0 && drawLit(ctx, sprites.doorOpen[room.gate[tile]][doorSide(tile)], x, y, light(x + 12, y + 12)));
    }
    if (
      ((ctx.globalCompositeOperation = 'lighter'),
      (ctx.globalAlpha = 0.1 + 0.03 * Math.sin(seconds * 0.9)),
      ctx.drawImage(art.pool, 0, 0),
      (ctx.globalAlpha = 0.22 + 0.04 * Math.sin(seconds * 0.7) + (view.done ? 0.4 : 0)),
      ctx.drawImage(art.dotGlow, 0, 0),
      backDoor && backOpened)
    ) {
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
          (ctx.fillStyle = 'rgb(255,190,90)'),
          ctx.fillRect(dotX - 1, dotY - 1, 4, 4),
          (ctx.globalAlpha = (0.75 + 0.25 * flash) * dim),
          (ctx.fillStyle = 'rgb(255,214,120)'),
          ctx.fillRect(dotX, dotY, 2, 2),
          flash > 0 && ((ctx.globalAlpha = flash * 0.3), (ctx.fillStyle = 'rgb(255,200,110)'), ctx.fillRect(dotX - 3, dotY - 3, 8, 8)));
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
        ((ctx.globalAlpha = Math.min(1, openness * (0.85 + 0.08 * Math.sin(seconds * 1.3)) + solvedGlow * 0.4)),
          ctx.drawImage(door.spill, door.fx, door.fy),
          (ctx.globalAlpha = Math.min(1, openness * (0.45 + 0.05 * Math.sin(seconds * 1.1)) + solvedGlow)),
          ctx.drawImage(sprites.exitGlow, Math.round(door.cx - 26), door.y1 - 30));
      }
    }
    art.exitLight &&
      ((ctx.globalAlpha = 0.2 + 0.05 * Math.sin(seconds * 1.2) + (view.done ? 0.5 : 0)),
      ctx.drawImage(sprites.exitGlow, art.exitLight.x - 26, art.exitLight.y - 20));
    for (const [tile, pressed] of view.plates) {
      const [x, y] = tileXY(tile),
        group = room.btn[tile];
      ((ctx.globalAlpha = pressed ? 0.42 + 0.1 * Math.sin(seconds * 2.4 + tile) : 0.1 + 0.04 * Math.sin(seconds * 1.3 + tile)),
        ctx.drawImage(sprites.plateRing[group], x - 6, y - 3));
    }
    for (const [tile, doorState] of view.doors)
      if (!doorState.hidden && (doorState.h < 1 || view.flash > 0)) {
        const [x, y] = tileXY(tile),
          glow = (1 - doorState.h) * (0.3 + 0.08 * Math.sin(seconds * 2 + tile)) + view.flash * 0.4;
        glow > 0.02 && ((ctx.globalAlpha = Math.min(1, glow)), ctx.drawImage(sprites.gemGlow[doorState.g], x + 1, y + 1));
      }
    ((ctx.globalAlpha = 1), (ctx.globalCompositeOperation = 'source-over'));
    const drawList = [];
    for (const block of view.blocks)
      drawList.push({
        y: block.y + 22,
        f: () => drawBoulder(ctx, block),
      });
    for (const [tile, doorState] of view.doors)
      if (doorState.h > 0 && !doorState.hidden) {
        const [x, y] = tileXY(tile);
        drawList.push({
          y: y + 23.5,
          f: () => drawDoor(ctx, doorState, x, y),
        });
      }
    (drawList.push({
      y: view.me.y + 16,
      f: () => drawWalker(ctx, now),
    }),
      drawList.sort((a, b) => a.y - b.y));
    for (const item of drawList) item.f();
    ((ctx.globalCompositeOperation = 'lighter'),
      art.beams.forEach(([beamA, beamB], i) => {
        ((ctx.globalAlpha = Math.min(1, 1.3 * (0.82 + 0.1 * Math.sin(seconds * 0.5 + i)))),
          ctx.drawImage(beamA.c, Math.round(beamA.x), Math.round(beamA.y)),
          (ctx.globalAlpha = Math.min(1, 1.2 * (0.5 + 0.4 * Math.sin(seconds * 0.31 + 1.7 + i * 2)))),
          ctx.drawImage(beamB.c, Math.round(beamB.x + Math.sin(seconds * 0.23 + i) * 2), Math.round(beamB.y)));
      }),
      (ctx.fillStyle = THEME.dust));
    for (let i = 0; i < art.sand.length; i++) {
      const mote = art.sand[i],
        shaft = art.shafts[mote.s],
        phase = (mote.ph + ticks / mote.p) % 1,
        rise = shaft.top * (1 - phase) * 0.92 - shaft.ry * 0.3,
        height = Math.max(0, rise),
        spread = shaft.rx * (1 - (0.38 * height) / shaft.top),
        moteX = shaft.x + shaft.lean * height + spread * (mote.u + mote.sw * Math.sin(seconds * mote.sp + i)),
        twinkle = 0.5 + 0.5 * Math.sin(seconds * (1.2 + mote.sp) + i * 2.1);
      ((ctx.globalAlpha = (0.22 + 0.5 * twinkle) * Math.min(1, phase * 8, (1 - phase) * 8) * (1 - 0.5 * Math.abs(mote.u)) * shaft.a),
        ctx.fillRect(Math.round(moteX), Math.round(shaft.y - rise), mote.big && twinkle > 0.6 ? 2 : 1, 1));
    }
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
        ((ctx.globalAlpha = fade * 0.22),
        ctx.fillRect(
          Math.round(mote.x + phase * mote.dx),
          Math.round(mote.y - phase * mote.rise + Math.sin(phase * 7 + mote.k) * 1.5),
          1,
          1,
        ));
    }
    ctx.globalCompositeOperation = 'source-over';
    for (const grain of grains)
      ((ctx.fillStyle = rgba(grain.col, 0.9)), ctx.fillRect(grain.x, Math.round(grain.y), 1, grain.vy > 1.4 ? 2 : 1));
    for (const particle of view.fx) {
      const fade = 1 - particle.t / particle.life;
      ((ctx.fillStyle = rgba(particle.col, fade * 0.85)),
        ctx.fillRect(Math.round(particle.x), Math.round(particle.y), particle.t < 8 ? 2 : 1, particle.t < 8 ? 2 : 1));
    }
    if (((ctx.globalAlpha = 1), fadeStart)) {
      const fade = 1 - clamp01((now - fadeStart) / 420);
      fade <= 0 ? (fadeStart = 0) : ((ctx.fillStyle = `rgba(16,9,7,${fade})`), ctx.fillRect(0, 0, art.W, art.H));
    }
    let shakeX = view.shake > 0 ? Math.round(Math.sin(now * 0.09) * Math.min(2, view.shake / 8)) : 0,
      shakeY = 0;
    if (sinceQuake < 2500) {
      const strength =
          sinceQuake < 1300 ? 1.6 * clamp01(sinceQuake / 120) * (1 - (0.4 * sinceQuake) / 1300) : 1.3 * (1 - (sinceQuake - 1300) / 1200),
        beat = Math.floor(now / 45);
      ((shakeX += Math.round((hash(beat, 1, 7) - 0.5) * 2 * strength)), (shakeY = Math.round((hash(beat, 2, 7) - 0.5) * 1.6 * strength)));
    }
    ((screenCtx.fillStyle = `rgb(${THEME.dark})`), screenCtx.fillRect(0, 0, canvas.width, canvas.height));
    const sx = Math.round(camX) + shakeX,
      sy = Math.round(camY) + shakeY;
    screenCtx.drawImage(scene, sx, sy, viewW, viewH, 0, 0, viewW * zoom, viewH * zoom);
  }
  // Sprites tinted by light level (cached).
  const tintCache = new Map();
  function tinted(image, light) {
    const level = Math.round(light * 20) / 20;
    if (level === 1) return image;
    let byLevel = tintCache.get(image);
    byLevel || tintCache.set(image, (byLevel = new Map()));
    let copy = byLevel.get(level);
    if (!copy) {
      copy = makeCanvas(image.width, image.height);
      const ctx = copy.getContext('2d');
      ctx.drawImage(image, 0, 0);
      const data = ctx.getImageData(0, 0, copy.width, copy.height),
        pixels = data.data,
        red = level < 1 ? level : 1 + (level - 1) * 1.1,
        green = level < 1 ? level * 0.97 : 1 + (level - 1) * 0.85,
        blue = level < 1 ? level * 0.9 : 1 + (level - 1) * 0.4;
      for (let i = 0; i < pixels.length; i += 4) ((pixels[i] *= red), (pixels[i + 1] *= green), (pixels[i + 2] *= blue));
      (ctx.putImageData(data, 0, 0), byLevel.set(level, copy));
    }
    return copy;
  }
  const drawLit = (ctx, image, x, y, light) => ctx.drawImage(tinted(image, light), x, y);
  function drawBoulder(ctx, block) {
    const x = Math.round(block.x),
      y = Math.round(block.y),
      light = art.lightAt(x + 12, y + 12);
    if (block.fall > 0) {
      const scale = 1 - block.fall * 0.45,
        size = Math.round(24 * scale);
      (ctx.save(),
        ctx.beginPath(),
        ctx.rect(x + 2, y + 3, 20, 19),
        ctx.clip(),
        (ctx.globalAlpha = 1 - block.fall * 0.5),
        ctx.drawImage(
          tinted(sprites.boulder, light * (1 - block.fall * 0.6)),
          (x + (24 - size) / 2) | 0,
          (y + Math.round(block.fall * 9) + (24 - size) / 2) | 0,
          size,
          size,
        ),
        ctx.restore(),
        (ctx.globalAlpha = 1));
      return;
    }
    (ctx.drawImage(sprites.bshadow, x - 1, y + 18), drawLit(ctx, sprites.boulder, x, y - 1, light));
  }
  function drawDoor(ctx, doorState, x, y) {
    const height = Math.round(doorState.h * DOOR_HEIGHT),
      light = art.lightAt(x + 12, y + 12);
    (ctx.save(),
      ctx.beginPath(),
      ctx.rect(x, y + 24 - DOOR_HEIGHT, 24, DOOR_HEIGHT),
      ctx.clip(),
      drawLit(ctx, sprites.door[doorState.g], x, y + 24 - height, light),
      ctx.restore(),
      doorState.t0 != null && Math.random() < 0.5 && puff(x + 2 + Math.random() * 20, y + 22, 1, 0.8));
  }
  function drawWalker(ctx, now) {
    const me = view.me,
      facing = FACING_ROW[me.dir];
    let anim = walker.idle,
      time = now / 16.67,
      loop = true;
    if (me.mode === 'walk') ((anim = walker.walk), (time = me.clock * 1.25));
    else if (me.mode === 'push') {
      ((anim = walker.push), (loop = false));
      const pushLength =
        anim === walker.walk
          ? anim.total
          : anim.hit != null
            ? anim.durations.slice(0, anim.hit + 1).reduce((sum, duration) => sum + duration, 0)
            : anim.total;
      ((time = clamp01((now - me.pushT0) / PUSH_MS) * pushLength * 0.999), anim === walker.walk && (loop = true));
    }
    const frame = frameAt(anim, time, loop),
      row = Math.min(facing, anim.rows - 1),
      foot = anim.feet?.[row]?.[frame] || {
        x: anim.w / 2,
        y: anim.h * 0.75,
      },
      x = Math.round(me.x + 12),
      y = Math.round(me.y + 16),
      shadow = sprites.shadow[Math.min(3, walker.shadowSize)];
    ((ctx.globalAlpha = me.alpha), ctx.drawImage(shadow, x - (shadow.width >> 1), y - (shadow.height >> 1) + 1));
    const clipped = door && state.solved && y < door.y1 - 4 && Math.abs(x - door.cx) < 14;
    clipped && (ctx.save(), ctx.beginPath(), ctx.rect(x - 60, door.y0 + 1, 120, 200), ctx.clip());
    const backDoor = door && view.doors.get(door.gate),
      openness = backDoor && backOpened ? 1 - backDoor.h : 0,
      glow =
        (openness ? openness * 0.5 * clamp01(1 - Math.hypot(x - door.cx, (y - door.y1) * 1.3) / 60) : 0) +
        (view.done ? clamp01((now - view.done) / 700) * 0.6 : 0),
      sheet = litSheet(anim, art.lightAt(x, y - 6) + glow);
    (ctx.drawImage(sheet, frame * anim.w, row * anim.h, anim.w, anim.h, x - Math.round(foot.x), y - Math.round(foot.y), anim.w, anim.h),
      clipped && ctx.restore(),
      (ctx.globalAlpha = 1));
  }
  // The walker sheet tinted warm by light level (cached).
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
      factor = level * 0.94;
    for (let i = 0; i < pixels.length; i += 4)
      pixels[i + 3] &&
        ((pixels[i] = pixels[i] * factor * 1 + 6),
        (pixels[i + 1] = pixels[i + 1] * factor * 0.92 + 3),
        (pixels[i + 2] = pixels[i + 2] * factor * 0.8));
    return (ctx.putImageData(data, 0, 0), byLevel.set(level, copy), copy);
  }
  return (
    options.prefix && resetView(replayPrefix()),
    (frameId = requestAnimationFrame(tick)),
    {
      get moves() {
        return moves;
      },
      get state() {
        return {
          p: state.p,
          steps: state.steps,
          pushes: state.pushes,
          solved: state.solved,
          filled: state.filled,
          open: gatesOpen(room, state),
        };
      },
      restart: restart,
      applyMoves(list) {
        let dir = 1,
          ok = true;
        for (const move of list) {
          const index = DIRS.indexOf(move),
            result = index < 0 ? null : tryMove(room, state, index);
          if (!result) {
            ok = false;
            break;
          }
          ((dir = index), (moves += move), result.opened.includes(backGroup) && (backOpened = true));
        }
        return (resetView(dir), fit(), ok);
      },
      destroy() {
        (cancelAnimationFrame(frameId),
          resizer.disconnect(),
          removeEventListener('keydown', onKey),
          removeEventListener('keyup', onKey),
          removeEventListener('blur', releaseAll),
          (host.innerHTML = ''));
      },
      _isHoleOpen: (tile) => isHoleOpen(room, state, tile),
    }
  );
}
/** The 52 × 52 touch pad picture, with the active direction (0–3: up, down, left, right; -1: none) pressed in. */
function paintPad(active, theme = THEMES.rock) {
  const image = new ImageData(52, 52),
    pixels = image.data,
    inCross = (x, y) =>
      x >= 0 &&
      y >= 0 &&
      x < 52 &&
      y < 49 &&
      ((x >= 17 && x <= 34) || (y >= 17 && y <= 34)) &&
      !((x === 17 || x === 34) && (y === 0 || y === 48)) &&
      !((y === 17 || y === 34) && (x === 0 || x === 51)),
    armOf = (x, y) => (y < 17 ? 0 : y > 34 ? 1 : x < 17 ? 2 : x > 34 ? 3 : -1),
    setPixel = (x, y, color) => {
      const index = (y * 52 + x) * 4;
      ((pixels[index] = color[0]), (pixels[index + 1] = color[1]), (pixels[index + 2] = color[2]), (pixels[index + 3] = 255));
    },
    inArrow = (arm, x, y) => {
      const cx = arm === 2 ? 8 : arm === 3 ? 43 : 25.5,
        cy = arm === 0 ? 8 : arm === 1 ? 40 : 25.5,
        dx = x + 0.5 - cx,
        dy = y + 0.5 - cy,
        along = arm === 0 ? -dy : arm === 1 ? dy : arm === 2 ? -dx : dx,
        across = arm < 2 ? dx : dy;
      return along >= -3 && along <= 4 && Math.abs(across) <= (4 - along) * 0.85;
    };
  for (let y = 0; y < 52; y++)
    for (let x = 0; x < 52; x++) {
      const arm = armOf(x, y),
        pressed = arm >= 0 && arm === active,
        py = pressed ? y - 1 : y;
      if (inCross(x, py)) {
        const topEdge = !inCross(x, py - 1),
          leftEdge = !inCross(x - 1, py),
          rightEdge = !inCross(x + 1, py),
          bottomEdge = !inCross(x, py + 1);
        let color = ramp(theme.block, dither(0.55 + (fbm(x * 3, y * 3, 80) - 0.5) * 0.5 - (pressed ? 0.25 : 0), 3, x, y) * 0.999);
        if (
          (wrap(x + y, 5) === 0 && hash(Math.floor((x - y) / 6), Math.floor((x + y) / 5), 31) < 0.6 && (color = scaleColor(color, 0.92)),
          hash(x, y, 81) < 0.05 && (color = scaleColor(color, 0.9)),
          topEdge || leftEdge ? (color = pressed ? theme.block[2] : theme.lip) : (rightEdge || bottomEdge) && (color = theme.block[0]),
          arm >= 0 && inArrow(arm, x, py))
        ) {
          const inner = inArrow(arm, x - 1, py - 1) && inArrow(arm, x + 1, py + 1);
          ((color = pressed ? (inner ? theme.spark : theme.dotGlow) : inner ? theme.dot : theme.dotLo),
            !pressed && !inArrow(arm, x - 1, py - 1) && (color = theme.dotLo));
        }
        const hub = Math.hypot(x + 0.5 - 26, py + 0.5 - 26);
        (arm < 0 && hub < 5.5 && (color = hub > 4.5 ? theme.block[0] : hub < 1.6 ? theme.dotHi : scaleColor(color, 0.85)),
          setPixel(x, y, color));
        continue;
      }
      for (let depth = 1; depth <= 3; depth++)
        if (inCross(x, py - depth) && !(pressed && depth === 3)) {
          setPixel(x, y, depth === 1 ? theme.wall[3] : depth === 3 || (pressed && depth === 2) ? theme.wall[1] : theme.wall[2]);
          break;
        }
    }
  const outlined = new Uint8ClampedArray(pixels);
  for (let y = 0; y < 52; y++)
    for (let x = 0; x < 52; x++) {
      const index = (y * 52 + x) * 4;
      pixels[index + 3] ||
        ([
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].some(([dx, dy]) => {
          const nx = x + dx,
            ny = y + dy;
          return nx >= 0 && ny >= 0 && nx < 52 && ny < 52 && pixels[(ny * 52 + nx) * 4 + 3];
        }) &&
          ((outlined[index] = theme.dark[0]),
          (outlined[index + 1] = theme.dark[1]),
          (outlined[index + 2] = theme.dark[2]),
          (outlined[index + 3] = 255)));
    }
  return new ImageData(outlined, 52, 52);
}
// The styles of the chamber screens.
const CHAMBER_CSS = `
.chamber{position:fixed;inset:0;display:flex;flex-direction:column;background:rgb(16,9,7);color:#ecd6aa;font:12px/1.2 Pixel,monospace;user-select:none;-webkit-user-select:none;touch-action:none}
.ch-bar{display:flex;justify-content:space-between;align-items:center;padding:10px 16px;gap:12px}
.ch-btns{display:flex;gap:10px}
.ch-leave{font:inherit;color:#f6e2b8;background:rgb(104,70,44);border:2px solid rgb(30,17,12);box-shadow:inset 0 -3px 0 rgb(74,46,30),inset 0 2px 0 rgb(154,108,68);padding:8px 12px;cursor:pointer;image-rendering:pixelated}
.ch-leave:active{transform:translateY(1px);box-shadow:inset 0 3px 0 rgb(74,46,30)}
.ch-steps{opacity:.55;font-size:10px}
.ch-steps::before{content:'Steps ';}
.ch-stage{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;overflow:hidden;padding:0 16px}
.ch-touch .ch-stage{flex:0 0 auto;margin-top:auto}
.ch-touch .ch-pad{margin-bottom:auto}
.ch-cv{image-rendering:pixelated;image-rendering:crisp-edges;display:block}
.ch-pad{display:flex;justify-content:center;padding:12px 0 calc(16px + env(safe-area-inset-bottom))}
.ch-pad[hidden]{display:none}
.ch-pad-ring{position:relative;width:156px;height:156px;touch-action:none}
.ch-pad-cv{width:156px;height:156px;display:block;image-rendering:pixelated;image-rendering:crisp-edges}
.ch-end{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:#000;opacity:0;pointer-events:none;transition:opacity .7s}
.ch-end.on{opacity:1;pointer-events:auto}
.ch-card{opacity:0;transition:opacity .6s;font-size:16px;letter-spacing:4px;color:#ecd6aa;padding:18px 28px;background:rgb(16,9,7);border:2px solid rgb(30,17,12);box-shadow:inset 0 0 0 2px rgb(104,70,44)}
.ch-end.card .ch-card{opacity:1}
`;
export { CHAMBER_CSS, createChamber, frameAt, loadWalker, paintPad };
