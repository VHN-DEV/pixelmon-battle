// The steel chamber (Registeel's room): a mirror puzzle (rules in mirrorrules.js, floor plan and mirror groups in mirrorroom.js)
// played by the lead Pokémon's walking sprite. Beams from the sources A and B bounce off mirrors; walking into a mirror turns it
// a quarter, with every mirror of its group. The walker cannot step into a beam, nor turn a mirror when that would send a beam
// onto it. Stage 1 is solved when beam A lights crystal a and beam B lights crystal b; then the risers (mirrors sunk in the floor)
// come up, and beam A lighting c with beam B lighting d opens the exit E (a double door in the border wall). paintRoom() paints the
// room once as pixel art (steel floor plates, riveted walls, pipes and vents, the ornament panel, light shafts), paintSprites()
// the sources, crystals, mirrors, riser plates, the exit door and glows; createMirrorChamber() runs the game in a host element:
// keyboard, gamepad and touch pad input, animation, sounds, camera. lroom.js starts it with { rows, groups } and adds MIRROR_CSS.

import { parse, newState, tryMove, refusal, beams, bumpResult, standing, DIRS } from './mirrorrules.js';
import { actionOfKey, startPad, STEER } from '../shared/controls.js';
import { loadWalker, frameAt, paintPad, CHAMBER_CSS } from './chamber.js';
import {
  hash,
  smooth as valueNoise,
  fbm,
  clamp01,
  mix,
  mul as scaleColor,
  addc as addColor,
  ramp,
  dith as dither,
  md as wrap,
  ORNAMENT,
  ornamentLine,
  paintDotPanel,
  makeBeam,
} from './roompaint.js';
// The steel theme's colours (ramps run dark to light), laid out like the themes of roompaint.js, whose painters read it.
const STEEL = {
    dark: [8, 10, 14],
    floor: [
      [38, 44, 54],
      [46, 53, 64],
      [55, 63, 76],
      [66, 75, 89],
    ],
    worn: [32, 36, 44],
    grain: [140, 152, 170],
    crevice: [12, 14, 19],
    path: [
      [64, 74, 90],
      [74, 86, 104],
      [86, 99, 118],
      [100, 114, 134],
    ],
    pathEdge: [56, 66, 80],
    spark: [220, 232, 246],
    wall: [
      [9, 11, 15],
      [18, 21, 27],
      [29, 33, 41],
      [42, 48, 58],
      [58, 65, 78],
      [78, 87, 102],
      [102, 112, 128],
    ],
    lip: [140, 152, 170],
    block: [
      [44, 50, 60],
      [58, 66, 78],
      [74, 84, 98],
    ],
    panel: [
      [34, 40, 50],
      [42, 49, 60],
      [50, 58, 70],
    ],
    dotHi: [168, 182, 202],
    dot: [114, 126, 146],
    dotLo: [14, 16, 22],
    warm: [44, 58, 82],
    shaft: [196, 216, 255],
    dust: '#d6e4ff',
    glow: '150,190,255',
    dotGlow: [255, 206, 120],
    stain: [70, 52, 40],
  },
  // Room layout in pixels: tiles of TILE, margins around the plan (the top one shows the back wall), the front face of a wall
  // (the bottom FACE_HEIGHT pixels of a wall tile with floor below it). A mirror turns a quarter in TURN_MS; a start-over fades
  // out over RESTART_FADE_MS. Beams are drawn BEAM_LIFT px above the tile centres.
  THEME = STEEL,
  TILE = 24,
  MARGIN_X = 16,
  MARGIN_TOP = 34,
  MARGIN_BOTTOM = 2,
  ORIGIN_X = MARGIN_X,
  ORIGIN_Y = MARGIN_TOP,
  FACE_HEIGHT = 10,
  FACE_TOP = TILE - FACE_HEIGHT,
  WALK_MS = 165,
  TURN_MS = 230,
  RESTART_FADE_MS = 340,
  BEAM_LIFT = 4,
  // The dark outline round sprites and the exit's frame, and the light behind the open exit.
  OUTLINE = [8, 10, 16],
  GOLD = [255, 214, 120],
  BRIGHT = [255, 242, 204],
  // The colours of beam A (orange) and beam B (blue), and of the crystals they light: main, light, dark and the white-hot core.
  BEAM_COLORS = {
    A: {
      c: [255, 116, 52],
      hi: [255, 210, 160],
      lo: [140, 44, 18],
      core: [255, 236, 214],
    },
    B: {
      c: [60, 186, 255],
      hi: [180, 234, 255],
      lo: [18, 72, 140],
      core: [224, 248, 255],
    },
  },
  // The colour of a mirror group by its letter: r pink, g green, v violet; other letters get yellow or cyan by their char code.
  GROUP_COLORS = {
    r: [236, 84, 168],
    g: [104, 220, 124],
    v: [176, 132, 255],
  },
  EXTRA_GROUP_COLORS = [
    [240, 220, 90],
    [90, 230, 220],
  ],
  groupColor = (group) => GROUP_COLORS[group] || EXTRA_GROUP_COLORS[(group.charCodeAt(0) || 0) % EXTRA_GROUP_COLORS.length],
  // When stage 1 is solved, the risers' rise starts RISE_DELAY_MS after the turn ends and lasts RISE_MS.
  RISE_DELAY_MS = 520,
  RISE_MS = 1150,
  // The x and y step of each beam direction in mirrorrules.js (up, right, down, left). They go clockwise, so the same index is
  // also a number of quarter turns (see inwardTurns).
  RAY_VECTORS = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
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
/** Gives a canvas a 1 px outline: every clear pixel next to (left, right, above or below) a drawn one takes color. */
function addOutline(canvas, color = OUTLINE) {
  const ctx = canvas.getContext('2d'),
    image = ctx.getImageData(0, 0, canvas.width, canvas.height),
    pixels = image.data,
    outlined = new Uint8ClampedArray(pixels),
    width = canvas.width,
    height = canvas.height;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const index = (y * width + x) * 4;
      pixels[index + 3] ||
        (((x > 0 && pixels[index - 1]) ||
          (x < width - 1 && pixels[index + 7]) ||
          (y > 0 && pixels[index - width * 4 + 3]) ||
          (y < height - 1 && pixels[index + width * 4 + 3])) &&
          ((outlined[index] = color[0]), (outlined[index + 1] = color[1]), (outlined[index + 2] = color[2]), (outlined[index + 3] = 255)));
    }
  return (ctx.putImageData(new ImageData(outlined, width, height), 0, 0), canvas);
}
// For a tile in the border wall: how many quarter turns (clockwise) make a sprite drawn facing up face into the room. 2 in the
// top row, 0 in the bottom row, 1 in the left column, else 3.
const inwardTurns = (room, tile) => {
  const column = tile % room.W,
    row = Math.floor(tile / room.W);
  return row === 0 ? 2 : row === room.H - 1 ? 0 : column === 0 ? 1 : 3;
};
/**
 * Paints the room once: the steel floor (plates with seams and bolts, some tread plate, scratches, rust stains, the pools of
 * the light shafts, darker along the walls), wall faces and the back wall (riveted plates), the tops of walls (riveted 12 px
 * plates with a lip), the ornament panel on the back wall, two pipes down the back wall and vents on some wall tiles. Up to
 * three light shafts fall on the most open floor tiles. Returns the picture (canvas, W, H) and what createMirrorChamber
 * animates: the shafts and their beams (shaftPics), the ornament dots and their glow layer (dots, dotGlow), lightAt(x, y)
 * (0.74–1.2) and, per column, the floor line under the back wall (footY).
 */
function paintRoom(room, rows) {
  const width = room.W * TILE + 2 * MARGIN_X,
    height = room.H * TILE + MARGIN_TOP + MARGIN_BOTTOM,
    size = width * height,
    // Plan lookups (outside is wall), pixel to tile; backRow is the first row with an open tile (at least 1). The sources, the
    // crystals a and b and the exit are painted as wall; the crystals c and d are not.
    charAt = (tx, ty) => (tx < 0 || ty < 0 || tx >= room.W || ty >= room.H ? '#' : (rows[ty][tx] ?? '#')),
    isWall = (tx, ty) => '#ABabE'.includes(charAt(tx, ty)),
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
    backTop = (px) => 3 + Math.round((valueNoise(px, 0, 23, 41) - 0.5) * 2);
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
  // Candidate shaft tiles: floor tiles without a mirror, scored by how many tiles of the 3 × 3 block round them are open (+0.5
  // in the top half, less away from the middle column).
  const openTiles = [];
  for (let ty = 0; ty < room.H; ty++)
    for (let tx = 0; tx < room.W; tx++)
      if (!isWall(tx, ty) && room.mIdx[ty * room.W + tx] < 0) {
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
      const x = ORIGIN_X + tile.tx * TILE + 12,
        y = ORIGIN_Y + tile.ty * TILE + 13;
      return {
        x: x,
        y: y,
        rx: i ? 15 : 18,
        ry: i ? 8 : 9,
        top: y,
        lean: -0.16,
        a: i ? 0.85 : 1,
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
    // A wall face or the back wall at a pixel: courses of steel plates (band px high: 9 on the back wall, 5 on faces; 24 px wide,
    // each course shifted 11 px), each plate shaded on its own, with horizontal streaks, dark seams with a light bevel, and a row
    // of rivets (every 6 px on the back wall, with a shadow down-right; every 8 px on faces). The back wall has some darker 4 px
    // strips and darkens towards its top; a face's top row is light; the bottom pixels are crevice-dark.
    wallColor = (px, py, depth, faceHeight, back) => {
      const share = depth / faceHeight,
        band = back ? 9 : 5,
        course = Math.floor(depth / band),
        inBand = depth - course * band,
        plateX = wrap(px - ORIGIN_X + course * 11, 24);
      let shade = back ? 0.6 - share * 0.55 : 0.55 - share * 0.2;
      ((shade +=
        (hash(course, Math.floor((px - ORIGIN_X + course * 11) / 24), 35) - 0.5) * 0.14 +
        (valueNoise(px * 0.3, py * 4, 5, 36) - 0.5) * 0.14),
        inBand === band - 1 ? (shade -= 0.22) : inBand === band - 2 ? (shade += 0.14) : inBand === 0 && (shade -= 0.06),
        plateX === 0 ? (shade -= 0.18) : plateX === 1 && (shade += 0.08),
        (back ? inBand === band - 4 && wrap(plateX, 6) === 3 : inBand === 2 && wrap(plateX, 8) === 4)
          ? (shade += 0.28)
          : back && inBand === band - 5 && wrap(plateX, 6) === 4 && (shade -= 0.12),
        back && hash(px >> 2, course, 37) < 0.05 && inBand < band - 2 && (shade -= 0.08));
      let color = ramp(THEME.wall, dither(clamp01(shade), 7, px, py) * 0.999);
      return (
        depth <= (back ? 2 : 1) && (color = mix(THEME.wall[1], THEME.crevice, 0.4)),
        back && share > 0.8 && (color = mix(color, THEME.dark, clamp01((share - 0.8) / 0.2))),
        !back && depth === faceHeight && (color = mix(color, THEME.wall[5], 0.55)),
        color
      );
    };
  // The base picture: the floor, wall faces and the back wall, and the tops of walls.
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const index = y * width + x,
        kind = kinds[index],
        edge = edgeDistance[index];
      let color;
      if (kind === FLOOR) {
        const tx = tileX(x),
          ty = tileY(y),
          xInTile = x - ORIGIN_X - tx * TILE,
          yInTile = y - ORIGIN_Y - ty * TILE,
          tileHash = hash(tx, ty, 11);
        // Each floor tile is a steel plate with its own shade and fine horizontal brush streaks.
        let shade =
          0.45 +
          (tileHash - 0.5) * 0.22 +
          (valueNoise(x * 0.15, y * 6, 4, 12) - 0.5) * 0.12 +
          (hash(y, Math.floor(x / 9), 13) - 0.5) * 0.06;
        // About 30% of the plates are tread plate: in a 6 px diagonal grid, short raised ribs whose direction alternates from cell
        // to cell, each with a shadow line beside it.
        if (tileHash < 0.3) {
          const rising = wrap(xInTile + yInTile, 6),
            falling = wrap(xInTile - yInTile + 60, 6),
            oddCell = (Math.floor((xInTile + yInTile) / 6) + Math.floor((xInTile - yInTile + 60) / 6)) & 1;
          (oddCell ? rising === 0 && falling >= 1 && falling <= 3 : falling === 0 && rising >= 1 && rising <= 3)
            ? (shade += 0.24)
            : (oddCell ? rising === 1 && falling >= 2 && falling <= 4 : falling === 1 && rising >= 2 && rising <= 4) && (shade -= 0.12);
        }
        // Faint bright scratches along slanted lines, here and there; rust stains; the plate's seams (a dark line at its top and
        // left with a light bevel inside, darker at its bottom and right) and its four bolts.
        ((color = ramp(THEME.floor, dither(clamp01(shade), 4, x, y) * 0.999)),
          wrap(x - y * 2, 37) === 0 && valueNoise(x, y, 5, 14) > 0.72 && (color = scaleColor(color, 1.14)));
        const stain = fbm(x * 1.3, y * 1.3, 15);
        (stain > 0.8 && (color = mix(color, THEME.stain, 0.18 * dither(clamp01((stain - 0.76) / 0.06), 3, x, y))),
          xInTile === 0 || yInTile === 0
            ? (color = mix(THEME.crevice, color, 0.25))
            : xInTile === 1 || yInTile === 1
              ? (color = mix(color, THEME.floor[3], 0.7))
              : (xInTile === TILE - 1 || yInTile === TILE - 1) && (color = scaleColor(color, 0.78)));
        for (const [boltX, boltY] of [
          [3, 3],
          [19, 3],
          [3, 19],
          [19, 19],
        ])
          xInTile === boltX && yInTile === boltY
            ? (color = THEME.lip)
            : (xInTile === boltX + 1 && yInTile === boltY) || (xInTile === boltX && yInTile === boltY + 1)
              ? (color = THEME.floor[3])
              : xInTile === boltX + 1 && yInTile === boltY + 1
                ? (color = THEME.floor[0])
                : xInTile === boltX + 2 && yInTile === boltY + 2 && (color = scaleColor(color, 0.75));
        // The shafts' light in three steps, then darker along the walls, with a crevice right at the edge.
        const light = shaftLight(x, y) + (valueNoise(x, y, 6, 47) - 0.5) * 0.08;
        if (light > 0) {
          const level = light > 0.5 ? 1 : light > 0.22 ? 0.62 : 0.3;
          color = addColor(scaleColor(color, 1 + 0.12 * level), THEME.warm, level * 0.7);
        }
        ((color = mix(color, THEME.wall[1], 0.66 * dither(clamp01(Math.exp(-edge / 8) * 1.1 - 0.06), 5, x, y))),
          edge < 1.4 && (color = THEME.crevice));
      } else if (kind === BACK || kind === FACE) {
        // A face is dark at its open ends, with a lighter column just inside the left end.
        if (((color = wallColor(x, y, faceDepth[index], faceSize[index], kind === BACK)), kind === FACE)) {
          const openLeft = kinds[index - 1] === FLOOR,
            openRight = kinds[index + 1] === FLOOR;
          openLeft || openRight ? (color = THEME.wall[1]) : kinds[index - 2] === FLOOR && (color = mix(color, THEME.wall[5], 0.4));
        }
      } else {
        // The top of a wall: 12 px riveted plates, fading to dark away from the floor; a lip above a face and on edges with floor
        // above or to the left (dark on the other edges), a light line inside it and a dark groove 5 px in from the edge. The
        // shafts' light reaches it faintly.
        const depthShade = Math.exp(-edge / 24),
          plateX = wrap(x - ORIGIN_X, 12),
          plateY = wrap(y - ORIGIN_Y, 12);
        let shade = 0.06 + 0.5 * depthShade + (hash(Math.floor((x - ORIGIN_X) / 12), Math.floor((y - ORIGIN_Y) / 12), 14) - 0.5) * 0.12;
        (plateX === 0 || plateY === 0 ? (shade -= 0.15) : (plateX === 1 || plateY === 1) && (shade += 0.08),
          (plateX === 3 || plateX === 9) && (plateY === 3 || plateY === 9)
            ? (shade += 0.24)
            : (plateX === 4 || plateX === 10) && (plateY === 4 || plateY === 10) && (shade -= 0.1),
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
                : edge < 2.6
                  ? (color = mix(color, THEME.wall[5], 0.35))
                  : edge >= 5 && edge < 6 && (color = scaleColor(color, 0.7)));
        const light = shaftLight(x, y);
        light > -0.4 && (color = addColor(color, THEME.warm, clamp01(light + 0.4) * 0.35 * depthShade));
      }
      setPixel(x, y, quantize(color));
    }
  // The ornament panel on the back wall (one line of the second ornament); its dot positions light up when the exit opens.
  const dots = paintDotPanel(
    {
      set: setPixel,
      get: getPixel,
      T: THEME,
      ox: 0,
      oy: 0,
    },
    Math.round(width / 2),
    ORIGIN_Y + 6,
    (px, py) => px >= 0 && py >= 0 && px < width && py < height && kinds[py * width + px] === BACK,
    [ornamentLine(ORNAMENT[1])],
  );
  // A 5 px pipe down the back wall in the second and the second-to-last column (when the top tile there is plain wall), shaded
  // round, with a collar every 15 px and darker at its foot.
  for (const column of [1, room.W - 2]) {
    if (charAt(column, 0) !== '#') continue;
    const pipeX = ORIGIN_X + column * TILE + 9;
    for (let y = backTop(pipeX) + 1; y < footY[pipeX + 2] - 1; y++)
      for (let dx = 0; dx < 5; dx++) {
        if (kinds[y * width + pipeX + dx] !== BACK) continue;
        const collar = wrap(y - 6, 15) < 2;
        let color = [THEME.wall[1], THEME.wall[4], THEME.wall[5], THEME.wall[3], THEME.wall[2]][dx];
        (collar && (color = dx === 0 ? THEME.wall[2] : dx === 4 ? THEME.wall[3] : wrap(y - 6, 15) === 0 ? THEME.lip : THEME.wall[5]),
          y > footY[pipeX] - 6 && (color = mix(color, THEME.dark, 0.4)),
          setPixel(pipeX + dx, y, quantize(color)),
          collar && (dx === 0 || dx === 4) && setPixel(pipeX + (dx ? 5 : -1), y, THEME.wall[1]));
      }
  }
  // A 10 × 7 vent grille on about a quarter of the inner wall tiles next to an open tile (higher up when the tile has a face).
  for (let ty = 1; ty < room.H; ty++)
    for (let tx = 0; tx < room.W; tx++) {
      if (charAt(tx, ty) !== '#' || tx === 0 || tx === room.W - 1 || ty === room.H - 1) continue;
      let open = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) isWall(tx + dx, ty + dy) || open++;
      if (!open || hash(tx, ty, 90) > 0.26) continue;
      const hasFace = !isWall(tx, ty + 1) && ty + 1 < room.H,
        ventX = ORIGIN_X + tx * TILE + 7,
        ventY = ORIGIN_Y + ty * TILE + (hasFace ? 3 : 8);
      for (let dy = 0; dy < 7; dy++)
        for (let dx = 0; dx < 10; dx++) {
          const border = dx === 0 || dy === 0 || dx === 9 || dy === 6;
          setPixel(
            ventX + dx,
            ventY + dy,
            border ? (dy === 0 || dx === 0 ? THEME.wall[1] : THEME.wall[5]) : dy % 2 ? THEME.dark : THEME.wall[4],
          );
        }
    }
  const canvas = makeCanvas(width, height);
  canvas.getContext('2d').putImageData(image, 0, 0);
  // The glow layer of the ornament dots, drawn additively.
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
  // Two beams per shaft (drawn shifted in time).
  const shaftPics = shafts.map((shaft) => [makeBeam(THEME, shaft, 0), makeBeam(THEME, shaft, 7)]);
  return {
    canvas: canvas,
    W: width,
    H: height,
    shafts: shafts,
    shaftPics: shaftPics,
    dotGlow: dotGlow,
    dots: dots,
    // How much light reaches a point (0.74–1.2): more in a shaft, less close to a wall. Sprites and the walker are tinted by it.
    lightAt: (px, py) => {
      ((px = Math.max(0, Math.min(width - 1, Math.round(px)))), (py = Math.max(0, Math.min(height - 1, Math.round(py)))));
      const index = py * width + px,
        distance = kinds[index] === FLOOR ? edgeDistance[index] : 0;
      return Math.max(0.74, Math.min(1.2, 1 + 0.16 * Math.max(0, shaftLight(px, py)) - 0.28 * Math.exp(-distance / 8)));
    },
    footY: footY,
  };
}
/**
 * Paints the sprites, mostly 24 × 24 tiles: mirror bases and riser plates (plain, and for each group letter r, g, v, x and y
 * in its colour: baseG, plateG), the base's shadow, the mirror slab in 32 turns (slab, with slabAt), the beam sources
 * (emitter), the crystals and the empty socket, the exit's door leaves and the passage behind them, the exit's light (spill,
 * fan, spillAt), round glows (glow(radius, color) and the ones made with it) and the walker's shadow in 4 sizes.
 */
function paintSprites() {
  const sprites = {},
    // The base a mirror stands on: a turntable disc (a notched rim lit at the upper left, a groove, a pivot in the middle) over
    // a ribbed side band. With tint (a group colour) the rim and the band take that colour and a small gem sits on the front.
    paintBase = (tint) =>
      addOutline(
        paintCanvas(24, 24, (x, y) => {
          const nx = (x - 11.5) / 10,
            sideNy = (y - 12.5) / 7.2,
            sideDistanceSq = nx * nx + sideNy * sideNy,
            topNy = (y - 10.5) / 7.2,
            topDistanceSq = nx * nx + topNy * topNy;
          if (tint && x >= 10 && x <= 13 && y >= 16 && y <= 19 && Math.abs(x - 11.5) + Math.abs(y - 17.5) <= 2.5)
            return x <= 11 && y <= 17 ? mix(tint, [255, 255, 255], 0.55) : x >= 12 && y >= 18 ? scaleColor(tint, 0.55) : tint;
          if (topDistanceSq <= 1) {
            const angle = Math.atan2(topNy, nx),
              radius = Math.sqrt(topDistanceSq);
            if (tint && radius > 0.86)
              return wrap(Math.round(angle / (Math.PI / 8)), 2) === 0 && radius > 0.9
                ? scaleColor(tint, 0.45)
                : -nx - topNy > 0.2
                  ? mix(tint, [255, 255, 255], 0.3)
                  : scaleColor(tint, 0.8);
            if (radius > 0.86)
              return wrap(Math.round(angle / (Math.PI / 8)), 2) === 0 && radius > 0.9
                ? THEME.wall[2]
                : -nx - topNy > 0.2
                  ? THEME.lip
                  : THEME.block[1];
            if (radius > 0.74) return THEME.wall[2];
            if (radius < 0.2) return radius < 0.1 ? THEME.dotHi : THEME.wall[2];
            const shade = clamp01(0.5 - nx * 0.3 - topNy * 0.4 + (fbm(x * 3, y * 3, 120) - 0.5) * 0.3);
            return ramp(THEME.block, dither(shade, 3, x, y) * 0.999);
          }
          return sideDistanceSq <= 1 && tint
            ? wrap(x, 4) === 0
              ? scaleColor(tint, 0.3)
              : y > 18
                ? scaleColor(tint, 0.5)
                : scaleColor(tint, 0.78)
            : sideDistanceSq <= 1
              ? wrap(x, 4) === 0
                ? THEME.wall[1]
                : y > 18
                  ? THEME.wall[2]
                  : THEME.wall[3]
              : null;
        }),
      );
  ((sprites.base = paintBase(null)), (sprites.baseG = {}));
  for (const group of [...Object.keys(GROUP_COLORS), 'x', 'y']) sprites.baseG[group] = paintBase(groupColor(group));
  // groupGlow gets its keys here and its glows further down, once glow() exists.
  sprites.groupGlow = {};
  for (const group of [...Object.keys(GROUP_COLORS), 'x', 'y']) sprites.groupGlow[group] = null;
  // A riser's plate in the floor: an outlined frame of amber and dark hazard stripes round a grate of horizontal slats. With
  // tint (a group colour) its corners take that colour.
  const paintPlate = (tint) =>
    paintCanvas(24, 24, (x, y) => {
      if (x < 1 || y < 1 || x > 22 || y > 22) return null;
      const inset = Math.min(x - 1, y - 1, 22 - x, 22 - y);
      if (inset === 0) return OUTLINE;
      if (inset <= 2) {
        let frame = wrap(x + y, 6) < 3 ? [176, 132, 52] : [34, 30, 26];
        return (
          inset === 1 && (y === 2 || x === 2) && (frame = mix(frame, [255, 255, 255], 0.2)),
          (y === 21 || x === 21) && (frame = scaleColor(frame, 0.7)),
          tint &&
            (x <= 5 || x >= 18) &&
            (y <= 5 || y >= 18) &&
            (frame = (x === 2 || x === 18) && (y === 2 || y === 18) ? mix(tint, [255, 255, 255], 0.45) : tint),
          frame
        );
      }
      if (inset === 3) return y === 4 || x === 4 ? THEME.crevice : THEME.wall[3];
      let grate = wrap(y, 3) === 0 ? THEME.wall[0] : wrap(y, 3) === 1 ? THEME.wall[2] : THEME.wall[1];
      return (tint && inset >= 3 && (x <= 5 || x >= 18) && (y <= 5 || y >= 18) && (grate = scaleColor(tint, 0.6)), grate);
    });
  ((sprites.plate = paintPlate(null)), (sprites.plateG = {}));
  for (const group of [...Object.keys(GROUP_COLORS), 'x', 'y']) sprites.plateG[group] = paintPlate(groupColor(group));
  // A soft oval shadow under a mirror's base.
  sprites.baseShadow = paintCanvas(26, 10, (x, y) => {
    const nx = (x - 12.5) / 12,
      ny = (y - 4.5) / 4.4,
      distanceSq = nx * nx + ny * ny;
    return distanceSq <= 0.55 ? [4, 6, 10, 130] : distanceSq <= 1 && bayer(x, y) < 0.6 ? [4, 6, 10, 80] : null;
  });
  // The mirror itself in 32 turns (8 per quarter turn; frame f is turned f × 11.25° from frame 0): a slab about 19 px long and
  // 3 px thick standing slabHeight px tall, seen from the front and above. Its top edge, then its sides: the glass on one side
  // (bluish, lighter higher up, with slanted sheen stripes) and the riveted steel back on the other. slabAt is where the centre
  // of its footprint is in each canvas.
  const slabHeight = 8,
    slabCanvasWidth = 30,
    slabCanvasHeight = 34,
    slabCenterX = 15,
    slabCenterY = 23;
  ((sprites.slab = Array.from(
    {
      length: 32,
    },
    (_, frame) => {
      const angle = (-3 * Math.PI) / 4 + (frame / 8) * (Math.PI / 2),
        cos = Math.cos(angle),
        sin = Math.sin(angle),
        // A pixel in the slab's own axes: [along its length, across it (positive on the glass side)].
        toSlab = (x, y) => {
          const dx = x + 0.5 - slabCenterX,
            dy = y + 0.5 - slabCenterY;
          return [dx * -sin + dy * cos, dx * cos + dy * sin];
        },
        onFootprint = (x, y) => {
          const [along, across] = toSlab(x, y);
          return Math.abs(along) <= 9.6 && across >= -1.9 && across <= 1.5;
        },
        canvas = paintCanvas(slabCanvasWidth, slabCanvasHeight, (x, y) => {
          if (onFootprint(x, y + slabHeight)) {
            const [topAlong, topAcross] = toSlab(x, y + slabHeight);
            return topAcross > 0.2
              ? Math.abs(topAlong) > 8.6
                ? THEME.dotHi
                : [206, 222, 240]
              : Math.abs(topAlong) > 8.6
                ? THEME.wall[4]
                : THEME.wall[3];
          }
          // Below the top: the highest level of the slab's side that shows at this pixel.
          let height = -1;
          for (let level = slabHeight - 1; level >= 0; level--)
            if (onFootprint(x, y + level)) {
              height = level;
              break;
            }
          if (height < 0) return null;
          const [along, across] = toSlab(x, y + height),
            share = height / (slabHeight - 1);
          if (across > 0.1) {
            const stripe = wrap(Math.floor(along * 0.9 + height * 0.7 + 40), 9);
            let glass = mix([96, 114, 140], [196, 214, 236], 0.35 + share * 0.55);
            return (
              stripe < 2 ? (glass = mix(glass, [246, 252, 255], 0.75)) : stripe === 2 && (glass = mix(glass, [246, 252, 255], 0.3)),
              Math.abs(along) > 8.8 && (glass = scaleColor(glass, 0.8)),
              height === 0 && (glass = scaleColor(glass, 0.7)),
              glass
            );
          }
          let steel = mix(THEME.wall[1], THEME.wall[3], share * 0.8);
          return (
            height === 4 && wrap(Math.round(along + 20), 5) === 0 && Math.abs(along) < 8 && (steel = THEME.wall[5]),
            Math.abs(along) > 8.8 && (steel = scaleColor(steel, 1.3)),
            steel
          );
        });
      return addOutline(canvas);
    },
  )),
    (sprites.slabAt = {
      gx: slabCenterX,
      gy: slabCenterY,
    }));
  // The colour at (x, y) of the steel housing that sources and crystals sit in (null outside it): an outlined block with a
  // light top edge and left side, a darker right side and two bolts.
  const housingAt = (x, y) => {
    if (x < 2 || x > 21 || y < 1 || y > 22) return null;
    if (x === 2 || x === 21 || y === 22) return OUTLINE;
    if (y === 1) return THEME.lip;
    let color = ramp(THEME.block, dither(0.5 - y * 0.012 + (fbm(x * 3, y * 3, 121) - 0.5) * 0.4, 3, x, y) * 0.999);
    (x === 3 && (color = mix(color, THEME.lip, 0.5)), x === 20 && (color = scaleColor(color, 0.7)), y === 21 && (color = THEME.wall[2]));
    for (const [boltX, boltY] of [
      [5, 17],
      [18, 17],
    ]) {
      if (x === boltX && y === boltY) return THEME.dotHi;
      if (x === boltX + 1 && y === boltY + 1) return THEME.wall[1];
    }
    return color;
  };
  // The beam sources A and B, facing up: a lens of the beam's colour (white-hot in the middle) in a rim, at the top of the
  // housing, and a stripe of the beam's colour across it.
  sprites.emitter = {};
  for (const source of ['A', 'B']) {
    const colors = BEAM_COLORS[source];
    sprites.emitter[source] = addOutline(
      paintCanvas(24, 24, (x, y) => {
        const nx = (x - 11.5) / 6.5,
          ny = (y - 6) / 5,
          distanceSq = nx * nx + ny * ny;
        if (distanceSq <= 1) {
          if (distanceSq > 0.62) return y < 6 ? THEME.wall[1] : THEME.wall[4];
          const radius = Math.sqrt(distanceSq / 0.62);
          return radius < 0.35 ? colors.core : radius < 0.7 ? colors.hi : colors.c;
        }
        return y >= 13 && y <= 14 && x >= 4 && x <= 19 ? (y === 13 ? colors.c : colors.lo) : housingAt(x, y);
      }),
    );
  }
  // The crystals a–d (in beam A's colours for a and c, B's for b and d), dark and lit ([0] and [1]): a diamond 11 px wide and
  // 17 px tall with facets lit from the upper left (dim and greyish when dark, with a white glint when lit), between two prongs,
  // with a band below it (the beam's colour when lit, its dark shade when not). The socket is the holder with a grey band and
  // only the dark slot where a crystal would stand.
  sprites.crystal = {};
  for (const name of ['a', 'b', 'c', 'd', 'socket']) {
    const colors = BEAM_COLORS[name === 'a' || name === 'c' ? 'A' : 'B'],
      isSocket = name === 'socket';
    sprites.crystal[name] = [false, true].map((lit) =>
      addOutline(
        paintCanvas(24, 24, (x, y) => {
          const dx = x - 11.5,
            dy = y - 8.5,
            halfWidth = 5.6 * (1 - Math.abs(dy) / 8.5);
          if (isSocket && Math.abs(dy) <= 8.5 && Math.abs(dx) <= halfWidth)
            return y > 12 && Math.abs(dx) < halfWidth - 1 ? THEME.dark : null;
          if (Math.abs(dy) <= 8.5 && Math.abs(dx) <= halfWidth) {
            const left = dx < 0,
              upper = dy < 0,
              edge = Math.abs(dx) > halfWidth - 1.1;
            let color = left ? (upper ? colors.hi : colors.c) : upper ? colors.c : colors.lo;
            return (
              Math.abs(dx) < 0.6 && (color = upper ? colors.core : colors.c),
              edge && (color = mix(color, colors.lo, 0.6)),
              lit || (color = mix(scaleColor(color, 0.32), THEME.wall[2], 0.45)),
              lit && dx > -3.5 && dx < -1.5 && dy > -5 && dy < -3 && (color = [255, 255, 255]),
              color
            );
          }
          return y >= 11 && y <= 21 && (x === 5 || x === 6 || x === 17 || x === 18)
            ? x === 5 || x === 17
              ? THEME.lip
              : THEME.wall[3]
            : y < 12
              ? null
              : y >= 15 && y <= 16 && x >= 7 && x <= 16
                ? y === 15
                  ? isSocket
                    ? THEME.wall[2]
                    : lit
                      ? colors.c
                      : colors.lo
                  : THEME.wall[1]
                : housingAt(x, y);
        }),
      ),
    );
  }
  // The exit's two door leaves (left and right, 10 × 21 each, outlined in the dark colour): steel with a seam every 5 rows,
  // rivets and a light top edge, dark where they meet, with a round lock split between them. passage is what the open exit
  // shows (20 × 21, the room side at the top): steps going away towards a warm light, between lit jambs.
  ((sprites.leaf = [0, 1].map((side) =>
    addOutline(
      paintCanvas(10, 21, (x, y) => {
        const doorX = side ? x + 10 : x,
          dx = doorX - 9.5,
          dy = y - 10;
        if (Math.hypot(dx, dy) <= 6.6) {
          const distance = Math.hypot(dx, dy);
          return distance > 5.6 ? THEME.wall[1] : distance < 1.6 ? THEME.wall[2] : -dx - dy > 1 ? THEME.block[2] : THEME.block[1];
        }
        let color = ramp(THEME.block, dither(0.55 + (fbm(doorX * 3, y * 3, 122) - 0.5) * 0.4, 3, doorX, y) * 0.999);
        return (
          y === 0 && (color = THEME.lip),
          y === 20 && (color = THEME.wall[2]),
          wrap(y, 5) === 4 ? (color = THEME.wall[2]) : wrap(y, 5) === 0 && (color = mix(color, THEME.lip, 0.4)),
          (side ? x === 0 : x === 9) && (color = THEME.wall[1]),
          (side ? x === 9 : x === 0) && (color = side ? THEME.wall[2] : mix(color, THEME.lip, 0.5)),
          (doorX === 2 || doorX === 17) && wrap(y, 5) === 2 && (color = THEME.dotHi),
          color
        );
      }),
      THEME.dark,
    ),
  )),
    (sprites.passage = paintCanvas(20, 21, (x, y) => {
      const depth = y / 20,
        jamb = x < 2 ? 1 - x : x > 17 ? x - 18 : -1;
      if (y === 0) return OUTLINE;
      if (jamb >= 0) return mix(THEME.wall[2], GOLD, depth * 0.35 - jamb * 0.1);
      if (depth > 0.84) return mix(GOLD, BRIGHT, dither(clamp01((depth - 0.84) / 0.12), 3, x, y));
      const stepRow = wrap(y, 4),
        brightness = 0.3 + depth * 0.8;
      let color = stepRow === 1 ? THEME.path[3] : stepRow === 0 ? THEME.wall[2] : THEME.path[1];
      return (
        (color = mix(scaleColor(color, 0.5 + 0.5 * brightness), GOLD, dither(clamp01(depth - 0.1), 4, x, y) * 0.6)),
        (x === 2 || x === 17) && (color = scaleColor(color, 0.8)),
        quantize(color)
      );
    })));
  // The light that spills from the open exit into the room: fan(x, y) is its strength (0–1) in a spillWidth × spillHeight box,
  // widening from 18 px at the bottom (the door) with a ray texture, fading with distance and towards the sides; spill draws it
  // in GOLD in 5 dithered levels. glow(radius, color) is a round glow falling off in 6 dithered levels; the glows made with it
  // are for the beam sources and lit crystals (rayGlow), the end of a beam (raySmall), the exit, a refused turn (zap at the
  // mirror, burnGlow at the walker) and the mirror groups.
  const spillWidth = 96,
    spillHeight = 70,
    spillMid = spillWidth / 2;
  ((sprites.fan = (x, y) => {
    const reach = spillHeight - y - 0.5,
      across = x + 0.5 - spillMid,
      halfWidth = 9 + reach * 0.6;
    if (reach < 0 || Math.abs(across) >= halfWidth) return 0;
    const side = across / halfWidth,
      angle = Math.atan2(across, reach + 14),
      rays = 0.72 + 0.28 * valueNoise(angle * 60 + 50, 0, 3, 103);
    return Math.pow(clamp01(1 - reach / spillHeight), 1.5) * (1 - Math.pow(Math.abs(side), 3)) * rays;
  }),
    (sprites.spill = paintCanvas(spillWidth, spillHeight, (x, y) => {
      const level = Math.floor(sprites.fan(x, y) * 5 + bayer(x, y)) / 5;
      return level > 0 ? [...GOLD, Math.round(255 * Math.min(1, level) * 0.85)] : null;
    })),
    (sprites.spillAt = {
      w: spillWidth,
      h: spillHeight,
    }),
    (sprites.glow = (radius, color) =>
      paintCanvas(radius * 2, radius * 2, (x, y) => {
        const distance = Math.hypot(x - radius + 0.5, y - radius + 0.5) / radius;
        if (distance >= 1) return null;
        const level = Math.floor((1 - distance) * (1 - distance) * 6 + bayer(x, y)) / 6;
        return level > 0 ? [...color, level * 255] : null;
      })),
    (sprites.rayGlow = {
      A: sprites.glow(14, BEAM_COLORS.A.c),
      B: sprites.glow(14, BEAM_COLORS.B.c),
    }),
    (sprites.raySmall = {
      A: sprites.glow(6, BEAM_COLORS.A.hi),
      B: sprites.glow(6, BEAM_COLORS.B.hi),
    }),
    (sprites.doorGlow = sprites.glow(26, [255, 200, 110])),
    (sprites.zap = sprites.glow(12, [255, 150, 90])),
    (sprites.burnGlow = sprites.glow(16, [255, 80, 50])));
  for (const group of Object.keys(sprites.groupGlow)) sprites.groupGlow[group] = sprites.glow(13, groupColor(group));
  return (
    (sprites.dustPuff = sprites.glow(8, [150, 160, 176])),
    // The walker's shadow, by its shadow size 0–3.
    (sprites.shadow = [0, 1, 2, 3].map((size) => {
      const rx = 7 + 3 * size,
        ry = Math.max(3, Math.round(rx * 0.4));
      return paintCanvas(rx * 2 + 3, ry * 2 + 3, (x, y) => {
        const nx = (x - rx - 1) / (rx + 1),
          ny = (y - ry - 1) / (ry + 1),
          distanceSq = nx * nx + ny * ny;
        return distanceSq <= 0.45 ? [4, 6, 12, 120] : distanceSq <= 1 && bayer(x, y) < 1.15 - distanceSq ? [4, 6, 12, 70] : null;
      });
    })),
    sprites
  );
}
// Sound effects made with Web Audio: the context starts on the first direction input.
let audio = null;
const startAudio = () => {
  try {
    ((audio ||= new (window.AudioContext || window.webkitAudioContext)()), audio.state === 'suspended' && audio.resume());
  } catch {}
  return audio;
};
/** A burst of filtered noise that fades out over duration seconds. */
function noise(ctx, duration, cutoff, volume, q = 0.7, type = 'lowpass') {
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
    source.start());
}
/** A tone gliding from one frequency to another and fading out over duration seconds, starting after delay seconds. */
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
// The chamber sounds (silent until the audio context has started): a mirror turning, a bump, the buzz of a refused turn, the
// sizzle of walking into a beam, a crystal lighting (higher for beam B's), the quake and swell of the exit's first opening, a
// chime per ornament dot, the door's clank (also when the risers are up) and slide, the fanfare when solved, pings for the
// mirrors of a group, the risers' rumble and rise, and the chords when the sockets fill (second: the higher one).
const SOUNDS = {
    turn() {
      const ctx = audio;
      ctx &&
        (noise(ctx, 0.18, 1400, 0.08, 3, 'bandpass'),
        tone(ctx, 240, 200, 0.12, 0.08, 'square'),
        tone(ctx, 1180, 1120, 0.2, 0.025, 'triangle', 0.08));
    },
    bump() {
      const ctx = audio;
      ctx && tone(ctx, 120, 90, 0.06, 0.12, 'square');
    },
    buzz() {
      const ctx = audio;
      ctx && (tone(ctx, 92, 80, 0.22, 0.09, 'sawtooth'), noise(ctx, 0.2, 3e3, 0.12, 1, 'highpass'));
    },
    sizzle() {
      const ctx = audio;
      ctx && noise(ctx, 0.16, 4e3, 0.1, 1, 'highpass');
    },
    lit(high) {
      const ctx = audio;
      if (!ctx) return;
      const base = high ? 880 : 660;
      [base, base * 1.5].forEach((frequency, i) => tone(ctx, frequency, frequency, 0.5, 0.05, 'triangle', i * 0.09));
    },
    quake() {
      const ctx = audio;
      ctx && (noise(ctx, 1.2, 95, 0.8), tone(ctx, 50, 36, 1.1, 0.3, 'triangle'));
    },
    chime(note) {
      const ctx = audio;
      if (!ctx) return;
      const frequency = 660 * Math.pow(2, (note % 12) / 12);
      tone(ctx, frequency, frequency * 1.01, 0.18, 0.025, 'triangle');
    },
    clank() {
      const ctx = audio;
      ctx && (noise(ctx, 0.3, 600, 0.4, 2, 'bandpass'), tone(ctx, 110, 70, 0.3, 0.25, 'square'));
    },
    slide() {
      const ctx = audio;
      ctx && (noise(ctx, 0.8, 500, 0.15, 1.5), noise(ctx, 0.8, 140, 0.4));
    },
    swell() {
      const ctx = audio;
      ctx && [392, 494, 587, 784].forEach((frequency, i) => tone(ctx, frequency, frequency, 1.1, 0.045, 'sine', i * 0.07));
    },
    open() {
      const ctx = audio;
      ctx && [523, 659, 784, 1047].forEach((frequency, i) => tone(ctx, frequency, frequency, 0.5, 0.06, 'triangle', i * 0.12));
    },
    link(count) {
      const ctx = audio;
      if (ctx) for (let i = 0; i < count; i++) tone(ctx, 990 + i * 250, 990 + i * 250, 0.16, 0.03, 'triangle', 0.03 + i * 0.05);
    },
    rumble() {
      const ctx = audio;
      ctx && (noise(ctx, 1.6, 80, 0.7), noise(ctx, 1.2, 300, 0.12, 1.2), tone(ctx, 46, 34, 1.5, 0.25, 'triangle'));
    },
    rise() {
      const ctx = audio;
      ctx && (noise(ctx, 1, 900, 0.09, 2.5, 'bandpass'), tone(ctx, 140, 260, 1, 0.05, 'square'));
    },
    socket(second) {
      const ctx = audio;
      if (!ctx) return;
      const base = second ? 1175 : 988;
      [base, base * 1.25, base * 1.5].forEach((frequency, i) => tone(ctx, frequency, frequency, 0.6, 0.045, 'triangle', i * 0.08));
    },
  },
  // The sprite sheet row for each direction (up, down, left, right).
  FACING_ROW = {
    0: 4,
    1: 0,
    2: 6,
    3: 2,
  };
/**
 * Runs a mirror chamber in host. options: rows and groups (the floor plan and the mirror groups, see parse), dex (the walker,
 * default '0376'), touch (show the touch pad; by default on coarse pointers), endText (the end card), onLeave() and
 * onSolved({ moves, steps, turns }). The R key (when not bound to an action) and the Restart button start over with a fade;
 * Leave without onLeave restarts at once. Returns moves, state, restart(), startOver(), applyMoves(moves) (false if one fails)
 * and destroy().
 */
async function createMirrorChamber(host, options) {
  const rows = options.rows,
    room = parse(rows, options.groups);
  let state = newState(room),
    moves = '';
  const sprites = paintSprites(),
    art = paintRoom(room, rows),
    walker = await loadWalker(options.dex || '0376');
  try {
    const font = new FontFace('Pixel', 'url(/assets/fonts/PressStart2P.ttf)');
    (await font.load(), document.fonts.add(font));
  } catch {}
  (host.classList.add('chamber', 'steel'),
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
  // A tile's top-left pixel and its centre; how the exit's sprites are turned to face into the room.
  const tileXY = (tile) => [ORIGIN_X + (tile % room.W) * TILE, ORIGIN_Y + Math.floor(tile / room.W) * TILE],
    tileCenter = (tile) => {
      const [x, y] = tileXY(tile);
      return [x + 12, y + 12];
    },
    exitTurns = room.exit >= 0 ? inwardTurns(room, room.exit) : 0;
  // view: what is drawn (see resetView); quake: the exit's first opening while it plays (its start, and which ornament dots
  // have chimed).
  let view,
    quake = null;
  /**
   * Rebuilds what is drawn from the game state, facing dir: the mirrors' shown orientations (o) and angles (ang, in eighths of a
   * quarter turn), turning and shuddering mirrors, the walker, particles, the exit door (door: 0 shut to 1 open, easing from
   * doorFrom to doorTo; shown once its first opening has been shown, or when it starts open), when each crystal last changed
   * (litAt), the shown stage (st), each riser's height (up: 0 sunk to 1 standing), the beams' opacity (rayA) and when the
   * sockets filled (socketAt).
   */
  function resetView(dir = 1) {
    view = {
      o: state.o.slice(),
      ang: state.o.map((orientation) => orientation * 8),
      turning: new Map(),
      shudder: new Map(),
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
      ghost: null,
      link: null,
      door: state.open ? 1 : 0,
      doorTo: state.open ? 1 : 0,
      doorT0: null,
      doorFrom: 0,
      doorDur: 0,
      shown: state.open,
      litAt: {
        a: 0,
        b: 0,
        c: 0,
        d: 0,
      },
      st: state.st,
      up: room.mirrors.map((_, mirror) => (standing(room, mirror, state.st) ? 1 : 0)),
      rise: null,
      rayA: 1,
      socketAt: state.st === 2 ? -1e9 : 0,
    };
    const [x, y] = tileXY(state.p);
    ((view.me.x = x), (view.me.y = y), (stepsLabel.textContent = state.steps), (beamCache = null));
  }
  let beamCache = null;
  /**
   * The beams as drawn now, from the shown orientations and stage (cached until they change): the lit tiles, which crystals
   * are lit (on) and each beam's path for drawing (list, see beamPath).
   */
  function currentBeams() {
    const key = view.o.join('') + view.st;
    if (beamCache?.key === key) return beamCache;
    const traced = beams(room, view.o, view.st),
      result = {
        key: key,
        lit: traced.lit,
        on: traced.on,
        list: [],
      };
    for (const source of ['A', 'B']) traced.path[source] && result.list.push(beamPath(source, traced.path[source]));
    return (beamCache = result);
  }
  /**
   * A beam's path for drawing, from the path beams() gives ([tile, direction in, direction out] per tile): its points (9 px out
   * from the source, the centre of each mirror that turns it, and its end: 3 px before a mirror's centre, 6 px before a
   * crystal's, 12 px (the tile's edge) before a wall's), the straight segments between them (from s0 along the beam, l long),
   * its length, its source letter (s) and colours (R), the tiles it crosses and where it stops (stop).
   */
  function beamPath(source, path) {
    const points = [],
      [sourceTile, , direction] = path[0],
      [startX, startY] = tileCenter(sourceTile);
    points.push([startX + RAY_VECTORS[direction][0] * 9, startY + RAY_VECTORS[direction][1] * 9]);
    let stop = null;
    for (let i = 1; i < path.length; i++) {
      const [tile, inDir, outDir] = path[i],
        [x, y] = tileCenter(tile);
      if (outDir === inDir) continue;
      if (outDir >= 0) {
        points.push([x, y]);
        continue;
      }
      const isCrystal = room.cryAt[tile] > 0,
        gap = room.mIdx[tile] >= 0 ? 3 : isCrystal ? 6 : 12;
      (points.push([x - RAY_VECTORS[inDir][0] * gap, y - RAY_VECTORS[inDir][1] * gap]),
        (stop = {
          x: points.at(-1)[0],
          y: points.at(-1)[1],
          tile: tile,
          mirror: room.mIdx[tile] >= 0,
          crystal: isCrystal,
        }));
    }
    const segments = [];
    let length = 0;
    for (let i = 1; i < points.length; i++) {
      const [x0, y0] = points[i - 1],
        [x1, y1] = points[i],
        segmentLength = Math.abs(x1 - x0) + Math.abs(y1 - y0);
      (segments.push({
        x0: x0,
        y0: y0,
        x1: x1,
        y1: y1,
        s0: length,
        l: segmentLength,
      }),
        (length += segmentLength));
    }
    return {
      s: source,
      R: BEAM_COLORS[source],
      pts: points,
      segs: segments,
      len: length,
      tiles: path.map((entry) => entry[0]),
      stop: stop,
    };
  }
  resetView();
  // Input: held directions (the last one held repeats) and a tapped one that is played once. R starts over.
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
  // A gamepad's stick holds a direction while pushed past 0.4.
  let steerDir = -1;
  startPad({
    press() {},
    steer(x, y) {
      const dir = Math.hypot(x, y) < 0.4 ? -1 : Math.abs(x) > Math.abs(y) ? (x < 0 ? 2 : 3) : y < 0 ? 0 : 1;
      (steerDir >= 0 && release(steerDir), (steerDir = dir), dir >= 0 && press(dir));
    },
  });
  // The touch pad: a pointer on the ring holds the direction it is in from the centre (none close to the centre).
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
  // The camera's position, kept within the picture (centred when the picture is smaller than the view).
  const clampCam = (value, max) => (max <= 0 ? max / 2 : Math.max(0, Math.min(max, value)));
  /** Sizes the canvas to the stage at a whole zoom (a tile at least 22 CSS pixels) and centres the camera on the walker. */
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
  const resizer = new ResizeObserver(fit);
  (resizer.observe(touch ? host : stage), fit());
  // Delayed calls. Input waits until busyUntil; feedback for a refused move comes at most every 260 ms (lastBump).
  const timers = [],
    after = (delay, callback) =>
      timers.push({
        at: performance.now() + delay,
        f: callback,
      });
  let busyUntil = 0,
    lastBump = 0;
  /**
   * Plays one move. A refused move gives feedback: 'burn' (the turn would send a beam onto the walker) makes the mirror's group
   * shudder, shows the beams that would hit as flickering ghosts, throws sparks and zaps (input waits 260 ms); 'beam' sizzles
   * with sparks of the beam's colour; 'plate' (a sunk riser) bumps with amber sparks; the rest bump. Walking into a mirror
   * turns its group a quarter over TURN_MS (the beams change when the turn ends; when it solves stage 1 the risers come up);
   * else the walker walks one tile, and walks out when that tile is the open exit. Returns whether the move was played.
   */
  function step(dir, now) {
    view.me.dir = dir;
    const reason = refusal(room, state, dir);
    if (reason) {
      if (now - lastBump < 260) return false;
      lastBump = now;
      const target = state.p + room.MD[dir],
        [meX, meY] = tileCenter(state.p),
        [targetX, targetY] = tileCenter(target);
      if (reason === 'burn') {
        const mirror = room.mIdx[target];
        for (const other of room.linked[mirror]) view.shudder.set(other, now);
        SOUNDS.buzz();
        const bump = bumpResult(room, state, mirror),
          ghosts = [];
        for (const beamStage of bump.rise ? [1, 2] : [bump.st]) {
          const traced = beams(room, bump.o, beamStage);
          for (const source of ['A', 'B'])
            traced.path[source]?.some((entry) => entry[0] === state.p) && ghosts.push(beamPath(source, traced.path[source]));
        }
        if (
          ((view.ghost = {
            t0: now,
            list: ghosts,
          }),
          sparks(targetX, targetY - BEAM_LIFT - 2, 26, [255, 226, 150], 2.2),
          (view.zap = {
            t0: now,
            x: targetX,
            y: targetY - BEAM_LIFT - 2,
            px: meX,
            py: meY,
          }),
          room.group[mirror])
        ) {
          for (const other of room.linked[mirror])
            if (other !== mirror) {
              const [x, y] = tileCenter(room.mirrors[other]);
              sparks(x, y - BEAM_LIFT - 2, 8, groupColor(room.group[mirror]), 1);
            }
        }
        busyUntil = now + 260;
      } else if (reason === 'beam') {
        SOUNDS.sizzle();
        const shownBeams = currentBeams(),
          blocker = shownBeams.list.find((beam) => beam.tiles.includes(target)),
          color = blocker ? blocker.R.hi : [255, 255, 255];
        sparks((meX + targetX) / 2, (meY + targetY) / 2 - BEAM_LIFT, 8, color, 1);
      } else if (reason === 'plate') {
        SOUNDS.bump();
        const [x, y] = tileCenter(target);
        sparks(x, y, 5, [176, 132, 52], 0.6);
      } else SOUNDS.bump();
      return false;
    }
    const result = tryMove(room, state, dir);
    if ((result && (moves += DIRS[dir]), (stepsLabel.textContent = state.steps), result.turn)) {
      // The group's mirrors turn a quarter (8 of their 32 angles); when the turn ends their shown orientations change, so the
      // beams, crystals and exit update.
      const turned = result.turn.ks,
        fromAngles = turned.map((mirror) => view.ang[mirror]),
        toOrientations = turned.map((mirror) => state.o[mirror]),
        rose = result.rise;
      (turned.forEach((mirror, i) =>
        view.turning.set(mirror, {
          t0: now,
          from: fromAngles[i],
          to: fromAngles[i] + 8,
        }),
      ),
        SOUNDS.turn(),
        (busyUntil = now + TURN_MS),
        after(TURN_MS, () => {
          (turned.forEach((mirror, i) => {
            ((view.ang[mirror] = (fromAngles[i] + 8) % 32), (view.o[mirror] = toOrientations[i]), view.turning.delete(mirror));
          }),
            (beamCache = null),
            updateCrystals(),
            rose && raiseRisers(performance.now()));
        }));
      // A few sparks at the mirror walked into; a group turning together also shows the link between its mirrors, pings once
      // per mirror (up to 3) and throws sparks of the group's colour at each.
      const [x, y] = tileCenter(result.turn.tile);
      if ((sparks(x, y - 2, 4, THEME.grain, 0.6), turned.length > 1)) {
        const group = room.group[result.turn.k],
          color = groupColor(group);
        ((view.link = {
          t0: now,
          ks: turned,
          g: group,
          k: result.turn.k,
        }),
          SOUNDS.link(Math.min(3, turned.length)));
        for (const mirror of turned) {
          const [mirrorX, mirrorY] = tileCenter(room.mirrors[mirror]);
          sparks(mirrorX, mirrorY + 4, mirror === result.turn.k ? 4 : 9, color, 0.9);
        }
      }
      // When the turn solves stage 1, input waits until the risers are up, and 500 ms more.
      return (rose && (busyUntil = now + TURN_MS + RISE_DELAY_MS + RISE_MS + 500), true);
    }
    const [fromX, fromY] = tileXY(result.from),
      [toX, toY] = tileXY(result.to);
    return (
      (view.me.anim = {
        fx: fromX,
        fy: fromY,
        tx: toX,
        ty: toY,
        t0: now,
        dur: WALK_MS,
      }),
      (view.me.mode = 'walk'),
      (busyUntil = now + WALK_MS),
      result.solved &&
        after(WALK_MS, () => {
          ((view.done = performance.now()), (view.doneAt = [view.me.x, view.me.y]), SOUNDS.open());
        }),
      true
    );
  }
  // Which crystals were lit when updateCrystals last ran.
  let litBefore = {
    ...currentBeams().on,
  };
  /**
   * Called when the shown beams change: a crystal that lights up rings and throws sparks. The exit opens when stage 2 shows c
   * and d lit (the first time with openExit's show, later sliding open over 500 ms) and closes over 380 ms when they go dark.
   */
  function updateCrystals() {
    const shownBeams = currentBeams(),
      now = performance.now();
    for (const crystal of 'abcd')
      if (
        room.cry[crystal] != null &&
        shownBeams.on[crystal] !== litBefore[crystal] &&
        ((view.litAt[crystal] = now), shownBeams.on[crystal])
      ) {
        SOUNDS.lit(crystal === 'b' || crystal === 'd');
        const [x, y] = tileCenter(room.cry[crystal]);
        sparks(x, y, 10, BEAM_COLORS[crystal === 'a' || crystal === 'c' ? 'A' : 'B'].hi, 1);
      }
    litBefore = {
      ...shownBeams.on,
    };
    const open = view.st === 2 && shownBeams.on.c && shownBeams.on.d ? 1 : 0;
    open !== view.doorTo &&
      ((view.doorTo = open),
      (view.doorFrom = view.door),
      (view.doorT0 = now),
      open && !view.shown ? openExit(now) : ((view.doorDur = open ? 500 : 380), SOUNDS.slide(), (view.shake = 8)));
  }
  /**
   * Stage 1 is solved: RISE_DELAY_MS later the room rumbles and shakes, dust puffs at each riser, and the risers rise over
   * RISE_MS while the beams fade out (see update). At 86% of the rise the shown stage becomes 2: the sockets fill with the
   * crystals c and d (two chords, sparks) and the beams are traced again. At the end every mirror stands and it clanks.
   */
  function raiseRisers(now) {
    const start = now + RISE_DELAY_MS;
    ((view.rise = {
      t0: start,
    }),
      after(RISE_DELAY_MS, () => {
        (SOUNDS.rumble(),
          (view.shake = 14),
          (view.flash = 0.5),
          room.mirrors.forEach((tile, mirror) => {
            if (room.riser[mirror]) {
              const [x, y] = tileCenter(tile);
              for (let i = 0; i < 5; i++) puff(x, y + 6);
            }
          }));
      }),
      after(RISE_DELAY_MS + 250, SOUNDS.rise),
      after(RISE_DELAY_MS + RISE_MS * 0.86, () => {
        ((view.st = 2), (beamCache = null), (view.socketAt = performance.now()), SOUNDS.socket(0), after(160, () => SOUNDS.socket(1)));
        for (const crystal of 'cd')
          if (room.cry[crystal] != null) {
            const [x, y] = tileCenter(room.cry[crystal]);
            sparks(x, y, 14, BEAM_COLORS[crystal === 'c' ? 'A' : 'B'].hi, 1.3);
          }
        updateCrystals();
      }),
      after(RISE_DELAY_MS + RISE_MS, () => {
        (room.mirrors.forEach((_, mirror) => (view.up[mirror] = 1)), (view.rise = null), (view.shake = 6), SOUNDS.clank());
      }));
  }
  /**
   * The exit's first opening: a flash and a quake while the ornament dots and the six lights on the door light up one by one;
   * after 1150 ms the door clanks, dust puffs out 10 px beyond its centre (away from the room) and the leaves slide apart over
   * 800 ms. Input waits at least 1100 ms.
   */
  function openExit(now) {
    ((view.shown = true),
      (quake = {
        t0: now,
      }),
      (view.doorT0 = now + 1150),
      (view.doorDur = 800),
      (view.doorFrom = 0),
      (busyUntil = Math.max(busyUntil, now + 1100)),
      (view.flash = 1),
      SOUNDS.quake(),
      after(1150, SOUNDS.clank),
      after(1250, SOUNDS.slide),
      after(1900, SOUNDS.swell),
      after(1150, () => {
        const [x, y] = tileCenter(room.exit);
        for (let i = 0; i < 14; i++) puff(x - RAY_VECTORS[exitTurns][0] * 10, y - RAY_VECTORS[exitTurns][1] * 10);
        view.shake = 10;
      }));
  }
  /** Throws hot sparks of a colour from a point, all round (they fall); puff() adds one dust mote that drifts up slowly. */
  function sparks(x, y, count, color, speed = 1) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2,
        velocity = (0.4 + Math.random() * 0.9) * speed;
      view.fx.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity - 0.5,
        g: 0.06,
        life: 14 + Math.random() * 12,
        t: 0,
        col: color,
        hot: true,
      });
    }
  }
  function puff(x, y) {
    const angle = Math.random() * Math.PI * 2,
      velocity = 0.2 + Math.random() * 0.5;
    view.fx.push({
      x: x + (Math.random() - 0.5) * 16,
      y: y,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity * 0.5 - 0.25,
      g: -0.004,
      life: 30 + Math.random() * 24,
      t: 0,
      col: [190, 200, 214],
    });
  }
  // Dust in the air: each mote drifts sideways and up as it fades in and out, over and over.
  const motes = Array.from(
    {
      length: 34,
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
  // When the restart fades started, and how far the end screen is (1: shown, 2: with its card).
  let fadeInStart = 0,
    fadeOutStart = 0,
    endStage = 0;
  /**
   * Starts over: fades out over RESTART_FADE_MS, restarts, fades in. Ignored once solved, while fading, or while more than 1.5 s
   * of animation is still to play (such as the risers coming up).
   */
  function startOver() {
    const now = performance.now();
    state.solved ||
      fadeOutStart ||
      now < busyUntil - 1500 ||
      ((fadeOutStart = now),
      (busyUntil = now + RESTART_FADE_MS + 60),
      (timers.length = 0),
      after(RESTART_FADE_MS, () => {
        (restart(), (fadeOutStart = 0));
      }));
  }
  /** Starts a new game at once, fading in. */
  function restart() {
    ((state = newState(room)),
      (moves = ''),
      (quake = null),
      (endStage = 0),
      (endScreen.className = 'ch-end'),
      resetView(),
      (litBefore = {
        ...currentBeams().on,
      }),
      (busyUntil = 0),
      (held.length = 0),
      (tapped = -1),
      (fadeInStart = performance.now()),
      (timers.length = 0));
  }
  let frameId = 0,
    lastTime = performance.now();
  /** One animation frame: runs due timers, plays the held or tapped direction when not busy, then updates and draws. */
  function tick(now) {
    frameId = requestAnimationFrame(tick);
    const dt = Math.min(50, now - lastTime);
    lastTime = now;
    for (let i = timers.length - 1; i >= 0; i--) timers[i] && now >= timers[i].at && timers.splice(i, 1)[0].f();
    if (!state.solved && now >= busyUntil && !fadeOutStart) {
      const dir = held.length ? held[held.length - 1] : tapped;
      ((tapped = -1), dir >= 0 && step(dir, now));
    }
    (update(now, dt), draw(now));
  }
  /**
   * Advances the animations: the walker (walking out of the exit once solved, then the end screen and onSolved), turning
   * mirrors, the exit door, the risers and the beams' fade while they rise, particles, the shake and the flash, and the camera.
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
        [dx, dy] = [
          [0, -1],
          [0, 1],
          [-1, 0],
          [1, 0],
        ][me.dir];
      if (
        ((me.mode = 'walk'),
        (me.clock += dt * 0.06),
        (me.x = view.doneAt[0] + dx * 12 * progress),
        (me.y = view.doneAt[1] + dy * 12 * progress),
        (me.alpha = 1 - clamp01((elapsed - 250) / 650)),
        elapsed > 700 && endStage < 1 && ((endStage = 1), endScreen.classList.add('on')),
        elapsed > 1500 && endStage < 2)
      ) {
        ((endStage = 2), endScreen.classList.add('card'));
        try {
          options.onSolved?.({
            moves: moves,
            steps: state.steps,
            turns: state.turns,
          });
        } catch (error) {
          console.error(error);
        }
      }
    }
    // Turning mirrors ease to their new angle; the exit door eases from doorFrom to doorTo.
    for (const [mirror, turn] of view.turning) {
      const progress = clamp01((now - turn.t0) / TURN_MS);
      turn.cur = turn.from + (turn.to - turn.from) * smoothstep(progress);
    }
    if (view.doorT0 != null && now >= view.doorT0) {
      const progress = clamp01((now - view.doorT0) / view.doorDur);
      ((view.door = view.doorFrom + (view.doorTo - view.doorFrom) * smoothstep(progress)),
        progress >= 1 && ((view.door = view.doorTo), (view.doorT0 = null)));
    }
    // The quake ends after 3.2 s. While the risers rise, they come up between 12% and 88% of RISE_MS; the beams fade out over
    // the first 12% and back in over the last 14%.
    if ((quake && now - quake.t0 > 3200 && (quake = null), (view.rayA = 1), view.rise)) {
      const progress = clamp01((now - view.rise.t0) / RISE_MS);
      (room.mirrors.forEach((_, mirror) => {
        room.riser[mirror] && (view.up[mirror] = smoothstep(clamp01((progress - 0.12) / 0.76)));
      }),
        (view.rayA = progress < 0.12 ? 1 - progress / 0.12 : progress > 0.86 ? (progress - 0.86) / 0.14 : 0));
    }
    // Particles move (g pulls sparks down and lifts dust) and slow sideways; the shake and the flash die down.
    for (const particle of view.fx)
      ((particle.t += dt * 0.06),
        (particle.x += particle.vx),
        (particle.y += particle.vy),
        (particle.vy += particle.g),
        (particle.vx *= 0.95));
    ((view.fx = view.fx.filter((particle) => particle.t < particle.life)),
      (view.shake = Math.max(0, view.shake - dt * 0.06)),
      (view.flash = Math.max(0, view.flash - dt * 0.0015)));
    // The camera eases towards the walker.
    const targetX = clampCam(me.x + 12 - viewW / 2, art.W - viewW),
      targetY = clampCam(me.y + 4 - viewH / 2, art.H - viewH);
    ((camX += (targetX - camX) * Math.min(1, dt * 0.008)), (camY += (targetY - camY) * Math.min(1, dt * 0.008)));
  }
  /**
   * Draws a tile sprite (painted facing up) on a tile, turned by turns quarter turns. With lift, a sprite on a side wall (odd
   * turns) is drawn BEAM_LIFT px higher, at the height of its horizontal beam.
   */
  function drawTurned(ctx, image, tile, turns, lift = false) {
    const [x, y] = tileXY(tile),
      raise = lift && turns % 2 ? BEAM_LIFT : 0;
    (ctx.save(), ctx.translate(x + 12, y + 12 - raise), ctx.rotate((turns * Math.PI) / 2), ctx.drawImage(image, -12, -12), ctx.restore());
  }
  /**
   * Draws a beam BEAM_LIFT px up: along each segment a soft glow (2 px out, 3 when it flickers, changing every 70 ms), a body
   * (1 px out) and a core line, the glow and body pulsing a little; then white sparkles every 11 px running along it at 90 px/s.
   * alpha fades all of it; clip ([left, top, right, bottom]) skips the segments and sparkles away from that box.
   */
  function drawBeam(ctx, beam, now, alpha = 1, clip = null) {
    const seconds = now / 1e3,
      pulse = 0.85 + 0.15 * Math.sin(seconds * 7 + (beam.s === 'B' ? 1.7 : 0)),
      flickerFrame = Math.floor(now / 70);
    for (const segment of beam.segs) {
      const left = Math.min(segment.x0, segment.x1),
        right = Math.max(segment.x0, segment.x1),
        top = Math.min(segment.y0, segment.y1) - BEAM_LIFT,
        bottom = Math.max(segment.y0, segment.y1) - BEAM_LIFT,
        horizontal = segment.y0 === segment.y1;
      if (clip && (right < clip[0] - 4 || left > clip[2] + 4 || bottom < clip[1] - 4 || top > clip[3] + 4)) continue;
      const rectOf = (spread) =>
          horizontal ? [left, top - spread, right - left + 1, 2 * spread + 1] : [left - spread, top, 2 * spread + 1, bottom - top + 1],
        flicker = hash(flickerFrame, segment.s0, 5) < 0.5 ? 1 : 0;
      ((ctx.globalAlpha = 0.16 * alpha * pulse),
        (ctx.fillStyle = rgba(beam.R.c)),
        ctx.fillRect(...rectOf(2 + flicker)),
        (ctx.globalAlpha = 0.55 * alpha * pulse),
        (ctx.fillStyle = rgba(beam.R.c)),
        ctx.fillRect(...rectOf(1)),
        (ctx.globalAlpha = 0.95 * alpha),
        (ctx.fillStyle = rgba(beam.R.core)),
        ctx.fillRect(...rectOf(0)));
    }
    ctx.fillStyle = 'rgb(255,255,255)';
    for (let along = (seconds * 90) % 11; along < beam.len; along += 11) {
      let segment = beam.segs.find((candidate) => along >= candidate.s0 && along < candidate.s0 + candidate.l);
      if (!segment) continue;
      const share = (along - segment.s0) / segment.l,
        x = Math.round(segment.x0 + (segment.x1 - segment.x0) * share),
        y = Math.round(segment.y0 + (segment.y1 - segment.y0) * share) - BEAM_LIFT;
      (clip && (x < clip[0] - 2 || x > clip[2] + 2 || y < clip[1] - 2 || y > clip[3] + 2)) ||
        ((ctx.globalAlpha = 0.55 * alpha), ctx.fillRect(x, y, 1, 1));
    }
  }
  /**
   * Draws a frame into the scene canvas: the room, the sources and crystals, the exit door, riser plates and mirror bases; then
   * additively the ornament glow, the beams' glow on the floor and at their ends, lit crystals and the sockets filling, the
   * exit's light and the ornament dots. Then, sorted by depth, the mirror slabs, the walker and the beams (piece by piece per
   * tile); then the ghost beams of a refused turn, the group link, the zap, the light shafts, dust, sparks, the flash and the
   * restart fades; then copies the camera's view to the screen, shaken.
   */
  function draw(now) {
    const ctx = sceneCtx,
      seconds = now / 1e3,
      ticks = now / 16.67,
      shownBeams = currentBeams();
    ((ctx.globalCompositeOperation = 'source-over'), (ctx.globalAlpha = 1), ctx.drawImage(art.canvas, 0, 0));
    const light = (x, y) => art.lightAt(x, y);
    // The sources and crystals face into the room (raised to their beam's height on the side walls); c and d are empty sockets
    // in stage 1. A crystal shows lit while its beam reaches it and the beams are not faded out.
    for (const source of ['A', 'B'])
      room.src[source] && drawTurned(ctx, sprites.emitter[source], room.src[source][0], room.src[source][1], true);
    for (const crystal of 'abcd')
      if (room.cry[crystal] != null) {
        const sprite =
          (crystal === 'c' || crystal === 'd') && view.st === 1
            ? sprites.crystal.socket[0]
            : sprites.crystal[crystal][shownBeams.on[crystal] && view.rayA > 0.5 ? 1 : 0];
        drawTurned(ctx, sprite, room.cry[crystal], inwardTurns(room, room.cry[crystal]), true);
      }
    // The exit, turned to face into the room: its dark frame, the passage once it opens, and the two leaves sliding apart (up to
    // 10 px each) inside a clip. Once its opening has been shown, six gold lights ring the lock while it is not fully open
    // (during the quake they come on one by one); each moves with the leaf it sits on.
    const sinceQuake = quake ? now - quake.t0 : 1e9;
    if (room.exit >= 0) {
      const [x, y] = tileXY(room.exit),
        gap = Math.round(view.door * 10);
      if (
        (ctx.save(),
        ctx.translate(x + 12, y + 12),
        ctx.rotate((exitTurns * Math.PI) / 2),
        (ctx.fillStyle = rgba(OUTLINE)),
        ctx.fillRect(-11, -11, 22, 22),
        view.door > 0 && ctx.drawImage(sprites.passage, -10, -10),
        ctx.beginPath(),
        ctx.rect(-10, -10, 20, 21),
        ctx.clip(),
        ctx.drawImage(sprites.leaf[0], -10 - gap, -10),
        ctx.drawImage(sprites.leaf[1], gap, -10),
        view.shown && view.door < 1)
      )
        for (let i = 0; i < 6; i++) {
          if (sinceQuake - 150 - i * 140 < 0 && sinceQuake < 1e8) continue;
          const angle = -Math.PI / 2 + (i * Math.PI) / 3,
            dx = Math.round(Math.cos(angle) * 3.6),
            dy = Math.round(Math.sin(angle) * 3.6),
            shift = dx < 0 || (dx === 0 && i > 3) ? -gap : gap;
          ((ctx.fillStyle = rgba(GOLD, 0.9)), ctx.fillRect(-1 + dx + shift, -1 + dy, 2, 2));
        }
      ctx.restore();
    }
    // Riser plates (with the mark of the sunk mirror while it is down and still, a dark pit while it rises) and the bases of
    // standing mirrors with their shadow, tinted by the light.
    for (let mirror = 0; mirror < room.mirrors.length; mirror++) {
      const [x, y] = tileXY(room.mirrors[mirror]),
        group = room.group[mirror];
      (room.riser[mirror] &&
        (ctx.drawImage(tinted((group && sprites.plateG[group]) || sprites.plate, light(x + 12, y + 12)), x, y),
        view.up[mirror] === 0 && !view.rise
          ? drawSunkenMirror(ctx, mirror)
          : view.up[mirror] < 1 && ((ctx.fillStyle = rgba(THEME.dark)), ctx.fillRect(x + 4, y + 4, 16, 16))),
        (!room.riser[mirror] || view.up[mirror] >= 1) &&
          (ctx.drawImage(sprites.baseShadow, x - 1, y + 13),
          ctx.drawImage(tinted((group && sprites.baseG[group]) || sprites.base, light(x + 12, y + 12)), x, y + 2)));
    }
    // Additive from here: the ornament dots' faint glow (brighter once solved), then each beam's soft glow on the floor, a
    // sparkle where it stops and a glow at its source.
    ((ctx.globalCompositeOperation = 'lighter'),
      (ctx.globalAlpha = 0.18 + 0.04 * Math.sin(seconds * 0.7) + (view.done ? 0.4 : 0)),
      ctx.drawImage(art.dotGlow, 0, 0));
    const rayAlpha = view.rayA;
    if (rayAlpha > 0)
      for (const beam of shownBeams.list) {
        for (const segment of beam.segs) {
          const left = Math.min(segment.x0, segment.x1),
            right = Math.max(segment.x0, segment.x1),
            top = Math.min(segment.y0, segment.y1),
            bottom = Math.max(segment.y0, segment.y1),
            horizontal = segment.y0 === segment.y1;
          ((ctx.fillStyle = rgba(beam.R.c)),
            (ctx.globalAlpha = 0.07 * rayAlpha),
            horizontal ? ctx.fillRect(left, top - 5 + 3, right - left, 9) : ctx.fillRect(left - 5, top, 11, bottom - top),
            (ctx.globalAlpha = 0.1 * rayAlpha),
            horizontal ? ctx.fillRect(left, top - 1 + 3, right - left, 3) : ctx.fillRect(left - 2, top, 5, bottom - top));
        }
        beam.stop &&
          ((ctx.globalAlpha = (0.5 + 0.2 * Math.sin(seconds * 9)) * rayAlpha),
          ctx.drawImage(sprites.raySmall[beam.s], beam.stop.x - 6, beam.stop.y - BEAM_LIFT - 6));
        const [x, y] = beam.pts[0];
        ((ctx.globalAlpha = (0.55 + 0.1 * Math.sin(seconds * 5)) * rayAlpha),
          ctx.drawImage(sprites.rayGlow[beam.s], x - 14, y - BEAM_LIFT - 14));
      }
    // Lit crystals glow, flaring for 600 ms after they light and with the room's flash. For 1.1 s after the sockets fill, c and
    // d flash, flickering and fading.
    for (const crystal of 'abcd')
      if (shownBeams.on[crystal] && room.cry[crystal] != null) {
        const [x, y] = tileCenter(room.cry[crystal]),
          age = now - view.litAt[crystal],
          flash = clamp01(1 - age / 600);
        ((ctx.globalAlpha = Math.min(1, 0.65 + 0.15 * Math.sin(seconds * 3) + flash * 0.8 + view.flash * 0.5) * rayAlpha),
          ctx.drawImage(sprites.rayGlow[crystal === 'a' || crystal === 'c' ? 'A' : 'B'], x - 14, y - 14));
      }
    if (view.st === 2 && now - view.socketAt < 1100) {
      for (const crystal of 'cd')
        if (room.cry[crystal] != null) {
          const [x, y] = tileCenter(room.cry[crystal]),
            progress = (now - view.socketAt) / 1100;
          ((ctx.globalAlpha = (1 - progress) * (Math.floor(now / 60) % 2 ? 0.8 : 1)),
            ctx.drawImage(sprites.rayGlow[crystal === 'c' ? 'A' : 'B'], x - 14, y - 14),
            ctx.drawImage(sprites.rayGlow[crystal === 'c' ? 'A' : 'B'], x - 14, y - 14));
        }
    }
    // The open exit's light: the spill into the room and a glow, brighter once solved.
    if (view.door > 0) {
      const [x, y] = tileCenter(room.exit),
        solvedGlow = view.done ? clamp01((now - view.done) / 600) : 0;
      (ctx.save(),
        ctx.translate(x, y),
        ctx.rotate((exitTurns * Math.PI) / 2),
        (ctx.globalAlpha = Math.min(1, view.door * (1 + 0.08 * Math.sin(seconds * 1.3)) + solvedGlow * 0.4)),
        ctx.drawImage(sprites.spill, -sprites.spillAt.w / 2, -10 - sprites.spillAt.h),
        (ctx.globalAlpha = Math.min(1, view.door * 0.5 + solvedGlow)),
        ctx.drawImage(sprites.doorGlow, -26, -34),
        ctx.restore());
    }
    // During the exit's first opening the ornament dots light up one by one over 1 s, each with a fading flash (a chime every
    // other dot); after that they glow steadily.
    if (view.shown && sinceQuake < 1e8) {
      const count = art.dots.length,
        spacing = 1e3 / count;
      for (let i = 0; i < count; i++) {
        const [dotX, dotY] = art.dots[i],
          age = sinceQuake - 100 - i * spacing;
        if (age < 0) continue;
        quake && age < 30 && !quake['c' + i] && ((quake['c' + i] = 1), i % 2 === 0 && SOUNDS.chime(i >> 1));
        const flash = clamp01(1 - age / 300);
        ((ctx.globalAlpha = 0.16 + 0.3 * flash),
          (ctx.fillStyle = 'rgb(255,190,90)'),
          ctx.fillRect(dotX - 1, dotY - 1, 4, 4),
          (ctx.globalAlpha = 0.8 + 0.2 * flash),
          (ctx.fillStyle = 'rgb(255,214,120)'),
          ctx.fillRect(dotX, dotY, 2, 2));
      }
    } else view.shown && ((ctx.globalAlpha = 0.75), ctx.drawImage(art.dotGlow, 0, 0));
    // Sorted by depth (a y near their foot): standing (or rising) mirrors' slabs, the walker, and the beams tile by tile (each
    // piece clipped to its tile and drawn additively; on a standing mirror's tile it comes just after the slab).
    ((ctx.globalAlpha = 1), (ctx.globalCompositeOperation = 'source-over'));
    const drawList = [];
    for (let mirror = 0; mirror < room.mirrors.length; mirror++) {
      if (!view.up[mirror]) continue;
      const tile = room.mirrors[mirror],
        [, y] = tileXY(tile);
      drawList.push({
        y: y + 20,
        f: () => drawMirror(ctx, mirror, now),
      });
    }
    drawList.push({
      y: view.me.y + 16,
      f: () => drawWalker(ctx, now),
    });
    const beamsAt = new Map();
    for (const beam of shownBeams.list)
      for (const tile of beam.tiles)
        (beamsAt.has(tile) || beamsAt.set(tile, []), beamsAt.get(tile).includes(beam) || beamsAt.get(tile).push(beam));
    if (rayAlpha > 0)
      for (const [tile, tileBeams] of beamsAt) {
        const [x, y] = tileXY(tile),
          sortY = room.mIdx[tile] >= 0 && view.up[room.mIdx[tile]] ? y + 21 : y + 12;
        drawList.push({
          y: sortY,
          f: () => {
            (ctx.save(),
              ctx.beginPath(),
              ctx.rect(x, y - BEAM_LIFT - 6, TILE, TILE),
              ctx.clip(),
              (ctx.globalCompositeOperation = 'lighter'));
            for (const beam of tileBeams) drawBeam(ctx, beam, now, rayAlpha, [x, y - BEAM_LIFT - 6, x + TILE, y - BEAM_LIFT - 6 + TILE]);
            ctx.restore();
          },
        });
      }
    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) item.f();
    // The beams that a refused turn would send onto the walker, flickering and fading for 600 ms.
    if (((ctx.globalCompositeOperation = 'lighter'), view.ghost)) {
      const age = now - view.ghost.t0;
      if (age > 600) view.ghost = null;
      else for (const beam of view.ghost.list) drawBeam(ctx, beam, now, (Math.floor(age / 50) % 2 ? 0.5 : 0.85) * (1 - (0.6 * age) / 600));
    }
    // A group turning together (600 ms): each mirror flickers with the group's glow (the one walked into first, the others
    // 200 ms later) inside a ring of 36 dots that grows by 35%, and trails of 6 dots run from the mirror walked into to the
    // others in 220 ms.
    if (view.link) {
      const age = now - view.link.t0,
        glow = sprites.groupGlow[view.link.g] || sprites.groupGlow.r,
        color = groupColor(view.link.g);
      if (age > 600) view.link = null;
      else {
        for (const mirror of view.link.ks) {
          const [x, y] = tileCenter(room.mirrors[mirror]),
            delay = mirror === view.link.k ? 0 : 200,
            strength = clamp01((age - delay) / 60) * (1 - clamp01((age - delay) / 400));
          if (strength <= 0) continue;
          ((ctx.globalAlpha = strength * (Math.floor(age / 70) % 2 ? 0.7 : 1)),
            ctx.drawImage(glow, x - 13, y - 13 + 4),
            ctx.drawImage(glow, x - 13, y - 13 - 4));
          const scale = 1 + 0.35 * clamp01((age - delay) / 400);
          ctx.fillStyle = rgba(mix(color, [255, 255, 255], 0.35));
          for (let i = 0; i < 36; i++) {
            const angle = (i / 36) * Math.PI * 2;
            ctx.fillRect(Math.round(x + Math.cos(angle) * 12 * scale), Math.round(y + 5 + Math.sin(angle) * 6.5 * scale), 1, 1);
          }
        }
        const [fromX, fromY] = tileCenter(room.mirrors[view.link.k]);
        ctx.fillStyle = rgba(mix(color, [255, 255, 255], 0.5));
        for (const mirror of view.link.ks) {
          if (mirror === view.link.k) continue;
          const [x, y] = tileCenter(room.mirrors[mirror]);
          for (let i = 0; i < 6; i++) {
            const progress = clamp01(age / 220) - i * 0.05;
            progress <= 0 ||
              age > 320 ||
              ((ctx.globalAlpha = (1 - i / 6) * 0.9),
              ctx.fillRect(
                Math.round(fromX + (x - fromX) * progress) - 1,
                Math.round(fromY + (y - fromY) * progress) - 1 - BEAM_LIFT,
                i ? 2 : 3,
                i ? 2 : 3,
              ));
          }
        }
      }
    }
    // A refused turn's zap (420 ms): a flickering flash at the mirror and a red glow on the walker.
    if (view.zap) {
      const age = now - view.zap.t0;
      if (age > 420) view.zap = null;
      else {
        const alpha = (1 - age / 420) * (Math.floor(age / 50) % 2 ? 0.7 : 1);
        ((ctx.globalAlpha = alpha),
          ctx.drawImage(sprites.zap, view.zap.x - 12, view.zap.y - 12),
          ctx.drawImage(sprites.zap, view.zap.x - 12, view.zap.y - 12),
          (ctx.globalAlpha = alpha * 0.8),
          ctx.drawImage(sprites.burnGlow, view.zap.px - 16, view.zap.py - 16 - BEAM_LIFT));
      }
    }
    // The light shafts (two beams each, flickering slowly), the dust motes, hot sparks (additive) and dust (normal).
    (art.shaftPics.forEach(([beamA, beamB], i) => {
      ((ctx.globalAlpha = Math.min(1, 0.9 + 0.1 * Math.sin(seconds * 0.5 + i))),
        ctx.drawImage(beamA.c, Math.round(beamA.x), Math.round(beamA.y)),
        (ctx.globalAlpha = Math.min(1, 0.4 + 0.35 * Math.sin(seconds * 0.31 + 1.7 + i * 2))),
        ctx.drawImage(beamB.c, Math.round(beamB.x + Math.sin(seconds * 0.23 + i) * 2), Math.round(beamB.y)));
    }),
      (ctx.fillStyle = THEME.dust));
    for (const mote of motes) {
      const phase = ((ticks + mote.ph) % mote.p) / mote.p,
        fade = Math.sin(phase * Math.PI);
      fade < 0.15 ||
        ((ctx.globalAlpha = fade * 0.16),
        ctx.fillRect(
          Math.round(mote.x + phase * mote.dx),
          Math.round(mote.y - phase * mote.rise + Math.sin(phase * 7 + mote.k) * 1.5),
          1,
          1,
        ));
    }
    for (const particle of view.fx) {
      const fade = 1 - particle.t / particle.life;
      particle.hot &&
        ((ctx.globalAlpha = fade),
        (ctx.fillStyle = rgba(particle.col)),
        ctx.fillRect(Math.round(particle.x), Math.round(particle.y), particle.t < 6 ? 2 : 1, particle.t < 6 ? 2 : 1));
    }
    ctx.globalCompositeOperation = 'source-over';
    for (const particle of view.fx) {
      if (particle.hot) continue;
      const fade = 1 - particle.t / particle.life;
      ((ctx.globalAlpha = 1),
        (ctx.fillStyle = rgba(particle.col, fade * 0.55)),
        ctx.fillRect(Math.round(particle.x), Math.round(particle.y), particle.t < 12 ? 2 : 1, particle.t < 12 ? 2 : 1));
    }
    // The flash, the start-over fade to dark, and the fade in (420 ms) after a restart.
    if (
      ((ctx.globalAlpha = 1),
      view.flash > 0 &&
        ((ctx.globalCompositeOperation = 'lighter'),
        (ctx.globalAlpha = view.flash * 0.12),
        (ctx.fillStyle = 'rgb(255,220,160)'),
        ctx.fillRect(0, 0, art.W, art.H),
        (ctx.globalCompositeOperation = 'source-over'),
        (ctx.globalAlpha = 1)),
      fadeOutStart)
    ) {
      const fade = clamp01((now - fadeOutStart) / RESTART_FADE_MS);
      ((ctx.fillStyle = `rgba(8,10,14,${fade})`), ctx.fillRect(0, 0, art.W, art.H));
    }
    if (fadeInStart) {
      const fade = 1 - clamp01((now - fadeInStart) / 420);
      fade <= 0 ? (fadeInStart = 0) : ((ctx.fillStyle = `rgba(8,10,14,${fade})`), ctx.fillRect(0, 0, art.W, art.H));
    }
    // The shake (up to 2 px across), plus the quake's rumble for 2 s.
    let shakeX = view.shake > 0 ? Math.round(Math.sin(now * 0.09) * Math.min(2, view.shake / 8)) : 0,
      shakeY = 0;
    if (sinceQuake < 2e3) {
      const strength =
          sinceQuake < 1150 ? 1.4 * clamp01(sinceQuake / 120) * (1 - (0.4 * sinceQuake) / 1150) : 1.1 * (1 - (sinceQuake - 1150) / 850),
        beat = Math.floor(now / 45);
      ((shakeX += Math.round((hash(beat, 1, 7) - 0.5) * 2 * strength)), (shakeY = Math.round((hash(beat, 2, 7) - 0.5) * 1.6 * strength)));
    }
    ((screenCtx.fillStyle = `rgb(${THEME.dark})`),
      screenCtx.fillRect(0, 0, canvas.width, canvas.height),
      screenCtx.drawImage(scene, Math.round(camX) + shakeX, Math.round(camY) + shakeY, viewW, viewH, 0, 0, viewW * zoom, viewH * zoom));
  }
  /**
   * Draws a mirror's slab at its shown angle, tinted by the light: easing while it turns, and for 320 ms after a refused turn
   * wobbling and jolting sideways. A riser on its way up is drawn with its base, (1 − up) × 27 px lower and clipped 21 px
   * below the tile's top, so it comes up out of the floor, jittering until it is 95% up.
   */
  function drawMirror(ctx, mirror, now) {
    const tile = room.mirrors[mirror],
      [x, y] = tileXY(tile);
    let angle = view.turning.get(mirror)?.cur ?? view.ang[mirror];
    const shudderStart = view.shudder.get(mirror);
    let joltX = 0;
    if (shudderStart != null) {
      const age = now - shudderStart;
      if (age > 320) view.shudder.delete(mirror);
      else {
        const wobble = Math.sin(age * 0.11) * (1 - age / 320);
        ((angle += wobble * 1.6), (joltX = Math.round(wobble * 2)));
      }
    }
    const frame = wrap(Math.round(angle), 32),
      slab = sprites.slab[frame];
    if (room.riser[mirror] && view.up[mirror] < 1) {
      const sink = Math.round((1 - view.up[mirror]) * 27),
        group = room.group[mirror],
        jitter = view.up[mirror] < 0.95 ? Math.round(Math.sin(now * 0.08 + mirror) * 1) : 0;
      (ctx.save(),
        ctx.beginPath(),
        ctx.rect(x - 8, y - 34, TILE + 16, 55),
        ctx.clip(),
        ctx.drawImage(tinted((group && sprites.baseG[group]) || sprites.base, art.lightAt(x + 12, y + 12)), x + jitter, y + 2 + sink),
        ctx.drawImage(tinted(slab, art.lightAt(x + 12, y + 12)), x + 12 - sprites.slabAt.gx + jitter, y + 12 - sprites.slabAt.gy + sink),
        ctx.restore());
      return;
    }
    ctx.drawImage(tinted(slab, art.lightAt(x + 12, y + 12)), x + 12 - sprites.slabAt.gx + joltX, y + 12 - sprites.slabAt.gy);
  }
  /** On the plate of a sunk riser, shows how its mirror is turned: a dark line along the mirror, light on its glass side. */
  function drawSunkenMirror(ctx, mirror) {
    const [x, y] = tileXY(room.mirrors[mirror]),
      turn = view.turning.get(mirror),
      angle = turn?.cur ?? view.ang[mirror],
      radians = (-3 * Math.PI) / 4 + (angle / 8) * (Math.PI / 2),
      cos = Math.cos(radians),
      sin = Math.sin(radians),
      centerX = x + 12,
      centerY = y + 12;
    for (let along = -7; along <= 7; along++) {
      const px = Math.round(centerX - sin * along - 0.5),
        py = Math.round(centerY + cos * along - 0.5);
      ((ctx.fillStyle = rgba(THEME.dark)),
        ctx.fillRect(px, py, 1, 1),
        Math.abs(along) < 7 &&
          ((ctx.fillStyle = rgba([206, 222, 240])), ctx.fillRect(Math.round(px + cos * 1.5), Math.round(py + sin * 1.5), 1, 1)));
    }
  }
  // Sprites tinted by light level (cached per twentieth), a little bluer in the shade.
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
        pixels = data.data;
      for (let i = 0; i < pixels.length; i += 4)
        ((pixels[i] *= level), (pixels[i + 1] *= level), (pixels[i + 2] *= level < 1 ? level * 1.02 : level));
      (ctx.putImageData(data, 0, 0), byLevel.set(level, copy));
    }
    return copy;
  }
  /**
   * Draws the walker and its shadow, idle or walking, tinted by the light where it stands (brighter near the open exit, and
   * once solved).
   */
  function drawWalker(ctx, now) {
    const me = view.me,
      facing = FACING_ROW[me.dir];
    let anim = walker.idle,
      time = now / 16.67;
    me.mode === 'walk' && ((anim = walker.walk), (time = me.clock * 1.25));
    const frame = frameAt(anim, time, true),
      row = Math.min(facing, anim.rows - 1),
      foot = anim.feet?.[row]?.[frame] || {
        x: anim.w / 2,
        y: anim.h * 0.75,
      },
      x = Math.round(me.x + 12),
      y = Math.round(me.y + 16),
      shadow = sprites.shadow[Math.min(3, walker.shadowSize)];
    ((ctx.globalAlpha = me.alpha), ctx.drawImage(shadow, x - (shadow.width >> 1), y - (shadow.height >> 1) + 1));
    const [exitX, exitY] = room.exit >= 0 ? tileCenter(room.exit) : [0, 0],
      glow =
        (view.door ? view.door * 0.45 * clamp01(1 - Math.hypot(x - exitX, y - exitY) / 60) : 0) +
        (view.done ? clamp01((now - view.done) / 700) * 0.6 : 0),
      sheet = litSheet(anim, art.lightAt(x, y - 6) + glow);
    (ctx.drawImage(sheet, frame * anim.w, row * anim.h, anim.w, anim.h, x - Math.round(foot.x), y - Math.round(foot.y), anim.w, anim.h),
      (ctx.globalAlpha = 1));
  }
  // The walker sheet tinted slightly cool by light level (cached per tenth).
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
        ((pixels[i] = pixels[i] * factor * 0.9 + 2),
        (pixels[i + 1] = pixels[i + 1] * factor * 0.95 + 3),
        (pixels[i + 2] = pixels[i + 2] * factor + 6));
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
          st: state.st,
          steps: state.steps,
          turns: state.turns,
          solved: state.solved,
          open: state.open,
          o: state.o.slice(),
        };
      },
      restart: restart,
      startOver: startOver,
      // Plays moves at once, without animation, then shows the result facing the last move's direction (the exit's opening
      // counts as shown when a move opened it).
      applyMoves(list) {
        let dir = 1,
          ok = true,
          shown = view.shown;
        for (const move of list) {
          const index = DIRS.indexOf(move),
            result = index < 0 ? null : tryMove(room, state, index);
          if (!result) {
            ok = false;
            break;
          }
          ((dir = index), (moves += move), result.opened && (shown = true));
        }
        return (
          resetView(dir),
          (view.shown = shown || state.open),
          (litBefore = {
            ...currentBeams().on,
          }),
          fit(),
          ok
        );
      },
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
// The steel chamber's colours, on top of the shared chamber styles.
const MIRROR_CSS =
  CHAMBER_CSS +
  `
.chamber.steel{background:rgb(8,10,14);color:#d4deec}
.steel .ch-leave{color:#e4ecf8;background:rgb(58,66,78);border-color:rgb(9,11,15);box-shadow:inset 0 -3px 0 rgb(34,39,48),inset 0 2px 0 rgb(102,112,128)}
.steel .ch-leave:active{box-shadow:inset 0 3px 0 rgb(34,39,48)}
.steel .ch-btns{display:flex;gap:10px}
.steel .ch-restart{background:rgb(92,104,124);box-shadow:inset 0 -3px 0 rgb(58,66,78),inset 0 2px 0 rgb(150,162,182)}
.steel .ch-restart:active{box-shadow:inset 0 3px 0 rgb(58,66,78)}
.steel .ch-card{color:#e4ecf8;background:rgb(8,10,14);border-color:rgb(9,11,15);box-shadow:inset 0 0 0 2px rgb(58,66,78)}
`;
export { MIRROR_CSS, STEEL, createMirrorChamber };
