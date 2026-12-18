// The dragon chamber (Regidrago's room): a snake puzzle (rules in dragorules.js, floor plan and keys in dragoroom.js). The lead
// Pokémon's walking sprite is the snake's head and a drawn body trails behind it; eating an orb makes the snake one tile longer.
// Flames block it unless the team has a type that passes them, gates are open while the snake lies on a plate, and the exit opens
// once every orb is eaten and the snake covers every twin tile (it closes again if the snake leaves one); an exit in the top row
// is a door in the back wall. paintRoom() paints the whole room once as pixel art with the dragon theme and hooks of roompaint2.js
// (floor, walls, runes, dragon pillars, bone tusks and rib mounds, plates, twin tiles, flame vents, stairs), paintSprites() the
// orb, gate bars, flames, wisps, glows and shadows; createDragoChamber() runs the game in a host element: keyboard, gamepad and
// touch pad input, animation (the snake's body is painted pixel by pixel each frame), sounds, camera. lroom.js starts it with
// { room: { rows, keys }, types } and adds DRAGO_CSS.

import { parse, newState, tryMove, look, isOpen, gateOpen, restartState, passKinds, typesOfDex, DIRS } from './dragorules.js';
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
  ORNAMENT,
  ornamentLine,
  paintDotPanel,
  makeBeam,
} from './roompaint.js';
import { THEMES2, ROOMS2 } from './roompaint2.js';
// The dragon theme's colours and painting hooks (floor, face, rim, spike, mound). Room layout in pixels: tiles of TILE, margins
// around the plan (the top one shows the back wall), the front face of a wall (the bottom FACE_HEIGHT pixels of a wall tile with
// floor below it). A move takes WALK_MS; a flame that blocks a move jolts the head over SHOVE_MS; an eaten orb flies into the head
// over EAT_MS; a start-over fades out over RESTART_FADE_MS.
const THEME = THEMES2.dragon,
  HOOKS = ROOMS2.dragon,
  TILE = 24,
  MARGIN_X = 16,
  MARGIN_TOP = 34,
  MARGIN_BOTTOM = 2,
  ORIGIN_X = MARGIN_X,
  ORIGIN_Y = MARGIN_TOP,
  FACE_HEIGHT = 10,
  FACE_TOP = TILE - FACE_HEIGHT,
  WALK_MS = 175,
  RESTART_FADE_MS = 340,
  SHOVE_MS = 260,
  EAT_MS = 520,
  // The dark frame round the open back door; the teal light (the door's light, glints, sparks) and its pale core.
  OUTLINE = [7, 5, 9],
  TEAL = [104, 255, 212],
  BRIGHT = [206, 255, 238],
  // Violet for the twin tiles, sparks and the snake's spines, a deep violet for the shading on its sides, and the dark outline of
  // the orb, gate bars, lintel and snake.
  VIOLET = [168, 112, 255],
  DEEP_VIOLET = [70, 34, 130],
  SPRITE_OUTLINE = [18, 8, 30],
  // The snake's scales and the iron of the gates and flame grates, dark to light.
  SCALE_RAMP = [
    [30, 92, 104],
    [38, 140, 136],
    [62, 196, 172],
    [120, 240, 208],
    [196, 255, 236],
  ],
  IRON_RAMP = [
    [22, 22, 28],
    [40, 42, 50],
    [62, 66, 76],
    [96, 102, 114],
    [140, 146, 156],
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
 * A random rune on a grid 5 cells wide and 7 tall, like the wall runes of roompaint2.js (which sometimes add a second foot
 * stroke): a stem down the middle (sometimes broken), a tick at the top, a bar or two halfway down, a foot stroke and a dot at
 * one side. The same seed gives the same rune.
 * @returns {number[][]} its cells as [column, row]
 */
function runeGlyph(seed) {
  const cells = [];
  for (let i = 0; i < 7; i++) (i === 4 && hash(seed, 0, 280) < 0.4) || cells.push([2, i]);
  hash(seed, 1, 280) < 0.5 ? cells.push([0, 0], [1, 1]) : cells.push([4, 0], [3, 1]);
  const barRoll = hash(seed, 2, 280);
  return (
    barRoll < 0.4 ? cells.push([0, 3], [1, 3]) : barRoll < 0.8 ? cells.push([3, 3], [4, 3]) : cells.push([0, 3], [1, 3], [3, 3], [4, 3]),
    hash(seed, 3, 280) < 0.5 ? cells.push([1, 6], [0, 5]) : cells.push([3, 6], [4, 5]),
    hash(seed, 4, 280) < 0.5 ? cells.push([4, 2]) : cells.push([0, 2]),
    cells
  );
}
/**
 * Paints the room once. An exit in the top row becomes a door in the back wall (door, see paintBackDoor); stairs lead down from
 * the snake's tail tile when it is in the bottom row or the tile below it is wall (entrance). Plates and twin tiles get a carved
 * panel with a mark (a dragon's eye on a plate, two linked rings on a twin tile), flame tiles a round vent with a grate. Returns
 * the picture (canvas, W, H) and what createDragoChamber animates: shafts, beams and motes (dust in the shafts), wisps, the
 * ornament dots and their glow, runeGlow (the wall runes), plateGlow (tile → its mark's glow), eyes (the dragon pillars' eyes),
 * lightAt(x, y) (0.74–1.15) and the back door; also the floor line under the back wall (footY) and its top (backTop), which it
 * does not use.
 */
function paintRoom(room, rows) {
  const width = room.W * TILE + 2 * MARGIN_X,
    height = room.H * TILE + MARGIN_TOP + MARGIN_BOTTOM,
    size = width * height,
    exitRow = room.exit >= 0 ? Math.floor(room.exit / room.W) : -1,
    exitCol = room.exit >= 0 ? room.exit % room.W : -1,
    backExit = exitRow === 0;
  backExit && (rows = rows.map((row, index) => (index === 0 ? row.slice(0, exitCol) + '#' + row.slice(exitCol + 1) : row)));
  // Plan lookups (outside and the exit are wall), pixel to tile; backRow is the first row with an open tile (at least 1).
  const charAt = (tx, ty) => (tx < 0 || ty < 0 || tx >= room.W || ty >= room.H ? '#' : (rows[ty][tx] ?? '#')),
    isWall = (tx, ty) => charAt(tx, ty) === '#' || charAt(tx, ty) === 'E',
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
  // The entrance stairs, at the tile of the snake's last body part (or its head when it has no body): from halfway down that tile
  // when it is in the bottom row, else down into the wall tile below it.
  const tailTile = room.body0.length ? room.body0[room.body0.length - 1] : room.start,
    tailCol = tailTile % room.W,
    tailRow = Math.floor(tailTile / room.W),
    entrance =
      tailRow === room.H - 1
        ? {
            x: ORIGIN_X + tailCol * TILE,
            y: ORIGIN_Y + tailRow * TILE + 13,
          }
        : isWall(tailCol, tailRow + 1)
          ? {
              x: ORIGIN_X + tailCol * TILE,
              y: ORIGIN_Y + (tailRow + 1) * TILE,
            }
          : null;
  // The back door: its slab in the back wall, 20 pixels wide, standing on the floor line.
  let door = null;
  if (backExit) {
    const x0 = ORIGIN_X + exitCol * TILE + 2,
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
  // Two big dragon pillars stand 84 px either side of the middle, at the foot of the back wall. Areas kept free of decor (round
  // the back door and the entrance stairs). openTiles are candidate shaft tiles, scored by their open neighbours (more in the top
  // half and near the middle column).
  const midX = Math.round(width / 2),
    pillarXs = [midX - 84, midX + 84],
    keepClear = [
      door && [door.x0 - 10, door.y0 - 6, door.x0 + door.w + 10, door.y1 + 4],
      entrance && [entrance.x - 8, entrance.y - 10, entrance.x + TILE + 8, height],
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
          n: open + (ty < room.H / 2 ? 0.5 : 0) - Math.abs(tx - room.W / 2) * 0.05,
        });
      }
  // The shafts: one per 90 tiles of the plan, rounded (1 or 2). The best scored tile first, then each time the open tile (score
  // 7 or more) farthest from those chosen, if it is at least 4 tiles away.
  const shaftTiles = [];
  {
    const shaftCount = Math.max(1, Math.min(2, Math.round((room.W * room.H) / 90))),
      best = openTiles.reduce((a, b) => (b.n > a.n ? b : a), openTiles[0]);
    for (best && shaftTiles.push(best); shaftTiles.length < shaftCount;) {
      let farthest = null,
        farthestGap = -1;
      for (const tile of openTiles) {
        if (tile.n < 7) continue;
        const gap = Math.min(...shaftTiles.map((chosen) => Math.hypot(chosen.tx - tile.tx, chosen.ty - tile.ty)));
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
        rx: i ? 14 : 17,
        ry: i ? 7 : 9,
        top: y,
        lean: -0.16,
        a: i ? 0.55 : 0.7,
      };
    }),
    // How lit a pixel is by the shafts (0–0.7).
    shaftLight = (px, py) => {
      let light = 0;
      for (const shaft of shafts)
        light = Math.max(light, shaft.a * (1 - Math.hypot((px - shaft.x) / (shaft.rx * 1.35), (py - shaft.y) / (shaft.ry * 1.45))));
      return light;
    },
    image = new ImageData(width, height),
    pixels = image.data,
    // Painter access to the room picture, at rounded positions (outside it reads as the dark colour).
    setPixel = (px, py, color) => {
      if (((px = Math.round(px)), (py = Math.round(py)), px < 0 || py < 0 || px >= width || py >= height)) return;
      const index = (py * width + px) * 4;
      ((pixels[index] = color[0]), (pixels[index + 1] = color[1]), (pixels[index + 2] = color[2]), (pixels[index + 3] = 255));
    },
    getPixel = (px, py) => {
      if (((px = Math.round(px)), (py = Math.round(py)), px < 0 || py < 0 || px >= width || py >= height)) return THEME.dark;
      const index = (py * width + px) * 4;
      return [pixels[index], pixels[index + 1], pixels[index + 2]];
    },
    // A wall face or the back wall at a pixel: rock strata (wider on the back wall) with the theme's jade veins (HOOKS.face), a
    // dark line at the foot; on the back wall a red band 3–5 px up from its foot and its top 20% fading into the dark; the top
    // row of a face is mostly red.
    wallColor = (px, py, depth, faceHeight, back) => {
      const share = depth / faceHeight,
        band = back ? 6 : 4,
        layer = depth + (valueNoise(px, 0, 31, 9) - 0.5) * (back ? 9 : 3) + (valueNoise(px, 0, 9, 10) - 0.5) * 2.4,
        stratum = Math.floor(layer / band),
        inBand = layer - stratum * band;
      let shade = back ? 0.62 - share * 0.6 : 0.56 - share * 0.22;
      ((shade += (hash(stratum, 0, 35) - 0.5) * 0.2 + (fbm(px * 1.5, py * 3, 36) - 0.5) * 0.16),
        inBand > band - 1.1 ? (shade += 0.12) : inBand < 0.9 && (shade -= 0.14));
      let color = ramp(THEME.wall, dither(clamp01(shade), 7, px, py) * 0.999);
      return (
        (color = HOOKS.face(color, {
          T: THEME,
          vx: px,
          vy: py,
          f: share,
          kk: depth,
        })),
        depth <= (back ? 2 : 1)
          ? (color = mix(THEME.wall[1], THEME.crevice, 0.4))
          : back && depth <= 5 && (color = depth === 5 ? THEME.red[0] : depth === 4 ? THEME.red[px & 3 ? 2 : 3] : THEME.red[1]),
        back && share > 0.8 && (color = mix(color, THEME.dark, clamp01((share - 0.8) / 0.2))),
        !back && depth === faceHeight && (color = mix(THEME.red[1], color, 0.35)),
        color
      );
    },
    // Not used.
    kindAt = (tile) => room.kind[tile];
  // The base picture: the floor (the theme's flagstones and jade veins, rare jade specks, a cool light under the shafts, darker
  // along the walls), wall faces and the back wall, and the tops of walls (rock strata with jade veins, red edges above faces
  // and along the floor, brighter red on the plan's border tiles).
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const index = y * width + x,
        kind = kinds[index],
        edge = edgeDistance[index];
      let color;
      if (kind === FLOOR) {
        // tx and ty are not used. p: 99 tells HOOKS.floor the pixel is far from a path (this room has none).
        const tx = tileX(x),
          ty = tileY(y);
        let floorTone = 0.45 + (fbm(x * 0.8, y * 0.8, 120) - 0.5) * 0.7 + (valueNoise(x, y, 9, 121) - 0.5) * 0.2;
        ((color = ramp(THEME.floor, dither(clamp01(floorTone), 4, x, y) * 0.999)),
          (color = HOOKS.floor(color, {
            T: THEME,
            x: x,
            y: y,
            X: x,
            Y: y,
            p: 99,
            a: edge,
          })),
          hash(x, y, 123) < 0.004 && (color = mix(color, THEME.jade[2], 0.5)));
        const light = shaftLight(x, y) + (valueNoise(x, y, 6, 47) - 0.5) * 0.08;
        if (light > 0) {
          const level = light > 0.5 ? 1 : light > 0.22 ? 0.62 : 0.3;
          color = addColor(scaleColor(color, 1 + 0.06 * level), [10, 34, 30], level);
        }
        ((color = mix(color, THEME.wall[1], 0.55 * dither(clamp01(Math.exp(-edge / 8) * 1.1 - 0.06), 5, x, y))),
          edge < 1.4 && (color = THEME.crevice));
      } else if (kind === BACK || kind === FACE) {
        if (((color = wallColor(x, y, faceDepth[index], faceSize[index], kind === BACK)), kind === FACE)) {
          // A face's end columns next to floor are dark; the second column from a left end is lighter.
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
          (color = HOOKS.rim(color, {
            T: THEME,
            vx: x,
            vy: y,
            near: depthShade,
            lc: inBand,
            bi: stratum,
          })));
        const kindBelow = y + 1 < height ? kinds[index + width] : ROCK,
          onBorder = tileX(x) <= 0 || tileX(x) >= room.W - 1 || tileY(y) >= room.H - 1 || tileY(y) <= 0;
        kindBelow === FACE
          ? (color = onBorder ? THEME.red[2] : mix(THEME.red[1], THEME.wall[3], 0.25))
          : y + 2 < height && kinds[index + 2 * width] === FACE
            ? (color = mix(color, THEME.red[0], 0.45))
            : edge < 1.6 &&
              (color =
                (y > 0 && kinds[index - width] === FLOOR) ||
                (x > 0 && kinds[index - 1] === FLOOR) ||
                (y > 0 && x > 0 && kinds[index - width - 1] === FLOOR && kinds[index + 1] !== FLOOR && kinds[index + width] !== FLOOR)
                  ? onBorder
                    ? THEME.red[2]
                    : mix(THEME.red[1], THEME.lip, 0.15)
                  : mix(THEME.red[0], THEME.wall[1], 0.3));
      }
      setPixel(x, y, quantize(color));
    }
  // The entrance stairs (steps of 4 px between red-lined sides), fading to dark.
  if (entrance) {
    const { x: x0, y: y0 } = entrance;
    for (let dy = -1; dy < height - y0; dy++)
      for (let dx = 0; dx < TILE; dx++) {
        const x = x0 + dx,
          y = y0 + dy;
        if (y >= height) continue;
        if (dy < 0) {
          dx > 3 && dx < TILE - 4 && setPixel(x, y, mix(getPixel(x, y), THEME.floor[1], 0.6));
          continue;
        }
        if (dx < 3 || dx > TILE - 4) {
          setPixel(x, y, dx === 2 || dx === TILE - 3 ? THEME.red[1] : scaleColor(getPixel(x, y), 0.7));
          continue;
        }
        const step = Math.floor(dy / 4),
          stepRow = dy % 4,
          stepShade = [0.96, 0.78, 0.6, 0.45, 0.32, 0.24][Math.min(5, step)];
        let color = stepRow === 0 ? THEME.lip : stepRow === 1 ? THEME.floor[3] : stepRow === 3 ? THEME.wall[1] : THEME.floor[1];
        (dx === 3 || dx === TILE - 4 ? (color = THEME.wall[1]) : dx === 4 && (color = scaleColor(color, 0.86)),
          (color = mix(scaleColor(color, stepShade), THEME.dark, step >= 4 ? 0.3 * dither(0.6, 3, x, y) : 0)),
          setPixel(x, y, quantize(color)));
      }
  }
  // The ornament panel on the back wall (its dot positions light up when the back door opens). Then jade runes on the back wall
  // every 15 px from 96 px either side of the middle out to the room's edges, their foot 9 px above the floor line, not within
  // 10 px of a big pillar and only where the pixel just above its top-left cell and its bottom-right cell are back wall; their
  // pixels are kept to glow.
  const painter = {
      set: setPixel,
      get: getPixel,
      T: THEME,
      ox: 0,
      oy: 0,
    },
    isBackWall = (px, py) => px >= 0 && py >= 0 && px < width && py < height && kinds[py * width + px] === BACK,
    dots = paintDotPanel(painter, midX, ORIGIN_Y + 6, isBackWall, [ornamentLine(ORNAMENT[0])]),
    runePixels = [];
  for (const side of [-1, 1])
    for (let viewX = side * 96; ; viewX += side * 15) {
      const left = midX + viewX - 2;
      if (left < 4 || left > width - 9) break;
      if (pillarXs.some((pillarX) => Math.abs(left + 2 - pillarX) < 10)) continue;
      const bottomY = footY[left + 2] - 9;
      if (!(!isBackWall(left, bottomY - 7) || !isBackWall(left + 4, bottomY)))
        for (const [dx, dy] of runeGlyph(viewX)) {
          const x = left + dx,
            y = bottomY - 6 + dy;
          (setPixel(x, y, THEME.jade[1]), setPixel(x + 1, y + 1, mix(THEME.wall[0], THEME.dark, 0.5)), runePixels.push([x, y]));
        }
    }
  // The decor, drawn from the back to the front with HOOKS.spike (a dragon pillar, or a bone tusk when under 30 px tall) and
  // HOOKS.mound (a rib mound): the two big pillars (44 px, each only where the pixel just below the back wall is floor), then on
  // wall tiles below the top row that border open ones (not those whose top is over 2 px above the floor line under the back
  // wall, nor in a kept area): 30% get a pillar up to 40 px tall on the left, right or bottom border (55% of those, when there
  // are 34 px of room) or else a tusk 11–18 px tall (less where there is no room), with a smaller tusk 7 px to one side leaning
  // that way 60% of the time; 16% get a rib mound.
  const decor = [];
  for (const [i, x] of pillarXs.entries()) {
    const y = footY[x];
    y < height &&
      kinds[y * width + x] === FLOOR &&
      decor.push({
        kind: 'pillar',
        x: x,
        y: y - 1,
        h: 44,
        w: 7,
        n: 900 + i,
      });
  }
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
      const space = y - (ORIGIN_Y + ty * TILE) + (openAbove ? 3 : 14) + (!openAbove && isWall(tx, ty - 2) ? 22 : 0);
      if (roll < 0.3) {
        if (space >= 34 && (tx === 0 || tx === room.W - 1 || ty === room.H - 1) && hash(tx, ty, 93) < 0.55) {
          decor.push({
            kind: 'pillar',
            x: x,
            y: y,
            h: Math.min(space - 2, 34 + Math.round(6 * hash(seed, 2, 8))),
            w: 6,
            n: seed,
          });
          continue;
        }
        const tuskHeight = Math.min(space, Math.round(11 + 7 * hash(seed, 2, 8))),
          tuskWidth = 3 + 1.5 * hash(seed, 3, 8);
        decor.push({
          kind: 'claw',
          x: x,
          y: y,
          h: tuskHeight,
          w: tuskWidth,
          n: seed,
        });
        const lean = hash(seed, 5, 9) < 0.5 ? -1 : 1,
          smallTuskHeight = Math.round(tuskHeight * (0.55 + 0.2 * hash(seed, 7, 9)));
        hash(seed, 6, 9) < 0.6 &&
          !isKept(x + lean * 7, y) &&
          decor.push({
            kind: 'claw',
            x: x + lean * 7,
            y: y + 1,
            h: smallTuskHeight,
            w: 2.5,
            n: seed + 17,
            lean: lean,
          });
      } else if (roll < 0.46) {
        const radius = 5 + Math.round(2 * hash(seed, 4, 8));
        decor.push({
          kind: 'mound',
          x: x,
          y: y,
          rw: radius,
          rh: Math.min(Math.round(radius * 0.72), Math.floor(space / 2)),
          n: seed,
        });
      }
    }
  decor.sort((a, b) => a.y - b.y);
  // The hooks get x measured from the middle of the room (the pillars turn their heads towards it); the pillars' eyes are kept
  // (in room pixels) to glow.
  const centeredPainter = {
      set: setPixel,
      get: getPixel,
      T: THEME,
      ox: -midX,
      oy: 0,
    },
    eyes = [];
  for (const item of decor) {
    const centered = {
      ...item,
      x: item.x - midX,
    };
    item.kind === 'mound'
      ? HOOKS.mound(centeredPainter, centered)
      : (HOOKS.spike(centeredPainter, centered), centered.eye && eyes.push([centered.eye[0] + midX, centered.eye[1]]));
  }
  // Plates and twin tiles: a carved panel (a dark gap, a bevel lit on the top and left, a red ring, then stone) with a mark cut
  // in it, each mark pixel with a dark pixel below right. markPixels keeps each tile's mark pixels, to glow.
  const markPixels = new Map(),
    twinTiles = new Set(room.twins);
  for (const tile of [...room.plates, ...room.twins]) {
    const left = ORIGIN_X + (tile % room.W) * TILE,
      top = ORIGIN_Y + Math.floor(tile / room.W) * TILE,
      marks = [];
    for (let dy = 2; dy < TILE - 1; dy++)
      for (let dx = 2; dx < TILE - 2; dx++) {
        const x = left + dx,
          y = top + dy,
          inset = Math.min(dx - 2, dy - 2, TILE - 3 - dx, TILE - 2 - dy);
        let color = ramp(THEME.panel, dither(0.5 + (fbm(x * 2, y * 2, 160) - 0.5) * 0.6, 3, x, y) * 0.999);
        (inset === 0
          ? (color = THEME.crevice)
          : inset === 1
            ? (color = dx === 3 || dy === 3 ? THEME.lip : scaleColor(THEME.panel[0], 0.8))
            : inset === 2
              ? (color = mix(color, THEME.red[1], 0.55))
              : hash(x, y, 161) < 0.05 && (color = scaleColor(color, 0.9)),
          setPixel(x, y, quantize(color)));
      }
    const centerX = left + 11.5,
      centerY = top + 11.5;
    // A twin tile's mark: two linked rings with a short bar above and below, in jade and violet.
    if (twinTiles.has(tile)) {
      for (let dy = -6; dy <= 6; dy++)
        for (let dx = -7; dx <= 7; dx++) {
          const distLeft = Math.hypot(dx + 2.5, dy),
            distRight = Math.hypot(dx - 2.5, dy);
          if (!(Math.abs(distLeft - 3.6) < 0.55 || Math.abs(distRight - 3.6) < 0.55 || (Math.abs(dy) === 6 && Math.abs(dx) <= 1))) continue;
          const x = Math.round(centerX + dx),
            y = Math.round(centerY + dy);
          (setPixel(x, y, mix(THEME.jade[0], VIOLET, 0.6)),
            setPixel(x + 1, y + 1, mix(THEME.panel[0], THEME.dark, 0.5)),
            marks.push([x, y]));
        }
      markPixels.set(tile, marks);
      continue;
    }
    // A plate's mark: a dragon's eye (an almond outline with an upright slit), with a two-pixel tick at each corner.
    for (let dy = -6; dy <= 6; dy++)
      for (let dx = -6; dx <= 6; dx++) {
        const curve = 3.6 * (1 - (dx / 6.5) ** 2),
          onCurve = Math.abs(dx) <= 6 && Math.abs(Math.abs(dy) - curve) < 0.6,
          onStem = Math.abs(dx) < 0.6 && Math.abs(dy) < 2.4,
          onCorner = (Math.abs(dx) === 6 && Math.abs(dy) === 5) || (Math.abs(dx) === 5 && Math.abs(dy) === 6);
        if (!(onCurve || onStem || onCorner)) continue;
        const x = Math.round(centerX + dx),
          y = Math.round(centerY + dy);
        (setPixel(x, y, THEME.jade[0]), setPixel(x + 1, y + 1, mix(THEME.panel[0], THEME.dark, 0.5)), marks.push([x, y]));
      }
    markPixels.set(tile, marks);
  }
  // Flame tiles: a round vent a little wider than tall, with a speckled shadow round it, a stone rim lit from the top left with
  // a red ring and notches, and inside an iron grate (every third row and the middle column) over a teal-to-violet glow.
  for (const tile of room.flames) {
    const centerX = ORIGIN_X + (tile % room.W) * TILE + 11.5,
      centerY = ORIGIN_Y + Math.floor(tile / room.W) * TILE + 13;
    for (let dy = -11; dy <= 11; dy++)
      for (let dx = -11; dx <= 11; dx++) {
        const x = Math.round(centerX + dx),
          y = Math.round(centerY + dy),
          radius = Math.hypot(dx / 1.08, dy);
        if (radius > 10.6) {
          radius < 12 && hash(x, y, 170) < 0.5 && setPixel(x, y, scaleColor(getPixel(x, y), 0.8));
          continue;
        }
        let color;
        if (radius > 9.6) color = THEME.crevice;
        else if (radius > 6.6) {
          const towardLight = (-dx - dy) / (radius || 1);
          ((color = ramp(THEME.rock.slice(1, 5), clamp01(0.5 + towardLight * 0.35) * 0.999)),
            radius > 7.6 && radius < 8.4 && (color = mix(color, THEME.red[1], 0.6)),
            wrap(Math.round(Math.atan2(dy, dx) * 6), 3) === 0 && radius > 8.4 && (color = scaleColor(color, 0.75)));
        } else if (radius > 5.8) color = THEME.crevice;
        else {
          const onBar = wrap(y, 3) === 0 || Math.abs(dx) < 0.6;
          ((color = onBar
            ? wrap(y, 3) === 0 && dy < 0
              ? IRON_RAMP[2]
              : IRON_RAMP[1]
            : mix([30, 90, 90], [60, 30, 100], clamp01(0.5 + dx / 10))),
            !onBar && radius < 3.5 && (color = mix(color, TEAL, 0.35)));
        }
        setPixel(x, y, quantize(color));
      }
  }
  const canvas = makeCanvas(width, height);
  canvas.getContext('2d').putImageData(image, 0, 0);
  // A room-sized layer with a pixel of color at each point and a 3 × 3 halo at haloAlpha, drawn additively as a glow.
  const paintGlowDots = (points, color, haloAlpha) => {
      const layer = makeCanvas(width, height),
        ctx = layer.getContext('2d');
      for (const [x, y] of points)
        ((ctx.fillStyle = rgba(color, haloAlpha)),
          ctx.fillRect(x - 1, y - 1, 3, 3),
          (ctx.fillStyle = rgba(color)),
          ctx.fillRect(x, y, 1, 1));
      return layer;
    },
    // The ornament dots' glow, drawn additively.
    dotGlow = makeCanvas(width, height);
  {
    const ctx = dotGlow.getContext('2d'),
      [red, green, blue] = THEME.dotGlow;
    for (const [x, y] of dots)
      ((ctx.fillStyle = `rgba(${red},${green},${blue},0.35)`),
        ctx.fillRect(x - 1, y - 1, 4, 4),
        (ctx.fillStyle = `rgb(${red},${green},${blue})`),
        ctx.fillRect(x, y, 2, 2));
  }
  // The glows of the runes and of each plate's and twin tile's mark (violet on twin tiles); two beams per shaft (drawn shifted in
  // time); dust motes in the shafts (16 in the first, 10 in the second): s is the shaft, u where across it, ph and p the phase and
  // period (ticks) of the fall, sw and sp the sway (big is not used).
  const runeGlow = paintGlowDots(runePixels, THEME.rune, 0.28),
    plateGlow = new Map(
      [...markPixels].map(([tile, marks]) => [tile, paintGlowDots(marks, twinTiles.has(tile) ? VIOLET : THEME.rune, 0.35)]),
    ),
    beams = shafts.map((shaft) => [makeBeam(THEME, shaft, 0), makeBeam(THEME, shaft, 7)]),
    moteRandom = rng(9191),
    motes = [];
  shafts.forEach((shaft, shaftIndex) => {
    for (let i = 0; i < (shaftIndex ? 10 : 16); i++)
      motes.push({
        s: shaftIndex,
        u: moteRandom.range(-0.85, 0.85),
        ph: moteRandom.range(0, 1),
        p: moteRandom.int(900, 1900),
        sw: moteRandom.range(0.05, 0.16),
        sp: moteRandom.range(0.4, 1.1),
        big: moteRandom.chance(0.2),
      });
  });
  // Up to 14 wisps, at least 40 px apart, on the tops of walls 2–6 px from the floor: s is the sprite, p and ph the period
  // (ticks) and phase of the rise, sp and amp the speed and width (px) of the sway, rise how high it drifts (px).
  const wisps = [];
  {
    const wispRandom = rng(4242);
    for (let attempt = 0; attempt < 3e3 && wisps.length < 14; attempt++) {
      const x = wispRandom.int(ORIGIN_X, width - ORIGIN_X),
        y = wispRandom.int(ORIGIN_Y + 8, height - 6),
        index = y * width + x;
      kinds[index] !== ROCK ||
        edgeDistance[index] > 6 ||
        edgeDistance[index] < 2 ||
        wisps.some((other) => Math.hypot(other.x - x, other.y - y) < 40) ||
        wisps.push({
          x: x,
          y: y,
          s: wispRandom.int(0, 3),
          p: wispRandom.int(200, 420),
          ph: wispRandom.range(0, 1),
          sp: wispRandom.range(0.4, 0.9),
          amp: wispRandom.range(2, 5),
          rise: wispRandom.range(14, 26),
        });
    }
  }
  // How much light reaches a point (0.74–1.15): more in a shaft, less close to a wall. The walker is tinted by it.
  const lightAt = (px, py) => {
    ((px = Math.max(0, Math.min(width - 1, Math.round(px)))), (py = Math.max(0, Math.min(height - 1, Math.round(py)))));
    const index = py * width + px,
      distance = kinds[index] === FLOOR ? edgeDistance[index] : 0;
    return Math.max(0.74, Math.min(1.15, 0.98 + 0.14 * Math.max(0, shaftLight(px, py)) - 0.26 * Math.exp(-distance / 8)));
  };
  return (
    door && paintBackDoor(door, image, width, height, kinds, FLOOR),
    {
      canvas: canvas,
      W: width,
      H: height,
      shafts: shafts,
      beams: beams,
      motes: motes,
      wisps: wisps,
      dotGlow: dotGlow,
      dots: dots,
      runeGlow: runeGlow,
      plateGlow: plateGlow,
      eyes: eyes,
      lightAt: lightAt,
      door: door,
      footY: footY,
      backTop: backTop,
    }
  );
}
/**
 * Adds the back door's pictures to door: slab (the closed door, cut from the room picture; not drawn) and slabCut (with a red
 * top edge and lit edges, drawn as it sinks), open (the passage behind: jambs and steps up to a teal light), and the light that
 * spills onto the floor in front (spill, a fan with ray texture; rays, its bright rays; fan(x, y, rays) its strength; placed at
 * fx, fy, size fw × fh).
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
        ? THEME.red[2]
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
      if (dy < 2) return dy === 0 ? mix(THEME.wall[1], TEAL, 0.25) : mix(THEME.wall[2], TEAL, 0.4);
      if (jamb >= 0) {
        let shade = 0.15 + near * 0.75 - jamb * 0.12 + (hash(dx, dy >> 1, 101) - 0.5) * 0.15;
        wrap(dy, 6) === 0 && (shade -= 0.12);
        let jambColor = ramp(THEME.wall, dither(clamp01(shade), 6, x, y) * 0.999);
        return (
          (jambColor = mix(jambColor, TEAL, near * 0.3)),
          (dx === 0 || dx === doorWidth - 1) && (jambColor = scaleColor(jambColor, 0.7)),
          jambColor
        );
      }
      if (near > 0.82) return mix(TEAL, BRIGHT, dither(clamp01((near - 0.82) / 0.14), 3, x, y));
      const stepRow = wrap(doorHeight - 1 - dy, 5),
        bright = 0.3 + near * 0.85;
      let color = stepRow === 4 ? THEME.lip : stepRow === 3 ? THEME.floor[3] : stepRow === 0 ? THEME.wall[2] : THEME.floor[1];
      return (
        (color = mix(scaleColor(color, 0.55 + 0.45 * bright), TEAL, dither(clamp01(near * 0.9 - 0.15), 4, x, y) * 0.45)),
        hash(x, y, 102) < 0.06 && (color = scaleColor(color, 0.92)),
        (dx === 3 || dx === doorWidth - 4) && (color = scaleColor(color, 0.8)),
        quantize(color)
      );
    })));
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
      light > 0 ? [...TEAL, Math.round(255 * Math.min(1, light) * 0.6)] : null
    );
  })),
    (door.rays = paintCanvas(FAN_W, FAN_H, (x, y) => {
      const light = fan(x, y, true) * 0.5;
      return light > 0.02 ? [...BRIGHT, Math.round(255 * Math.min(1, light))] : null;
    })),
    (door.fx = door.cx - FAN_HALF),
    (door.fy = fanY),
    (door.fan = fan),
    (door.fw = FAN_W),
    (door.fh = FAN_H));
}
/**
 * A wisp ((2 × radius + 1) × (3 × radius + 1) px): a dithered teardrop of color, round at the bottom and tapering up to a point,
 * half see-through, with a nearly opaque core whitened halfway, as in roompaint2.js.
 */
function makeWispSprite(color, radius) {
  const width = radius * 2 + 1,
    height = radius * 3 + 1;
  return paintCanvas(width, height, (x, y) => {
    const nx = (x + 0.5 - width / 2) / (radius + 0.5),
      ny = (y + 0.5 - 2 * radius) / (radius + 0.5),
      distance = ny >= 0 ? Math.hypot(nx, ny) : Math.abs(nx) / Math.max(0.01, Math.pow(1 + ny / 2, 1.5));
    if (distance > 1) return null;
    const density = dither(clamp01(1.15 - distance) * 1.1, 3, x, y);
    if (!density) return null;
    const isCore = distance < 0.45 && ny > -0.6;
    return [...(isCore ? mix(color, [255, 255, 255], 0.55) : color), Math.round(255 * (isCore ? 0.95 : 0.55 * density))];
  });
}
/**
 * One frame of a flame (width × height): a tongue that narrows to the top and sways more the higher it gets, flickering with
 * noise (more at the top). Its strength picks the colour, from pale and teal in the middle to violet at the edges, more violet
 * above 45% of its height. frame (0–7) animates it; seed sets it apart from other flames.
 */
function paintFlame(width, height, frame, seed) {
  const center = (width - 1) / 2;
  return paintCanvas(width, height, (x, y) => {
    const up = (height - 1 - y) / (height - 1),
      sway = Math.sin(up * 5.5 - frame * 0.8 + seed) * 2 * up + Math.sin(up * 11 + frame * 1.6 + seed * 2) * 0.8 * up,
      halfWidth = (width / 2) * Math.pow(1 - up, 0.7) * (0.75 + 0.25 * Math.sin(frame * 0.9 + seed)) + 0.4;
    let strength = 1 - Math.abs(x - center - sway) / halfWidth;
    if (
      ((strength -= (hash(x, Math.floor(y + frame * 2.5), seed * 7 + 3) - 0.5) * 0.5 * up),
      up > 0.55 && (strength -= (valueNoise(x * 3, y + frame * 4, 3, seed + 5) - 0.4) * 0.8 * (up - 0.55)),
      strength <= 0)
    )
      return null;
    const level = dither(clamp01(strength * (1.2 - up * 0.4)), 5, x, y);
    if (level <= 0) return null;
    let color = level > 0.8 ? BRIGHT : level > 0.6 ? TEAL : level > 0.4 ? [64, 180, 196] : level > 0.2 ? [132, 92, 236] : [88, 48, 170];
    return (
      up > 0.45 && level < 0.85 && (color = mix(color, VIOLET, clamp01((up - 0.45) * 1.8) * 0.8)),
      [...color, level > 0.2 ? 255 : 200]
    );
  });
}
/**
 * The sprites: glow(radius, color) (a dithered round glow) and the glows made with it (exitGlow, tealGlow, vioGlow, ventGlow),
 * shadow[size] (the walker's shadow), orbShadow and orb, bars and lintel (a gate), flames and small (8 frames each of a flame and
 * a small flame) and wisps (two colours, two sizes).
 */
function paintSprites() {
  const sprites = {};
  return (
    (sprites.glow = (radius, color) =>
      paintCanvas(radius * 2, radius * 2, (x, y) => {
        const distance = Math.hypot(x - radius + 0.5, y - radius + 0.5) / radius;
        if (distance >= 1) return null;
        const level = Math.floor((1 - distance) * (1 - distance) * 6 + bayer(x, y)) / 6;
        return level > 0 ? [...color, level * 255] : null;
      })),
    (sprites.exitGlow = sprites.glow(26, TEAL)),
    (sprites.tealGlow = sprites.glow(14, [80, 230, 200])),
    (sprites.vioGlow = sprites.glow(12, [150, 100, 255])),
    (sprites.ventGlow = sprites.glow(18, [70, 200, 190])),
    (sprites.shadow = [0, 1, 2, 3].map((size) => {
      const rx = 7 + 3 * size,
        ry = Math.max(3, Math.round(rx * 0.4));
      return paintCanvas(rx * 2 + 3, ry * 2 + 3, (x, y) => {
        const nx = (x - rx - 1) / (rx + 1),
          ny = (y - ry - 1) / (ry + 1),
          r2 = nx * nx + ny * ny;
        return r2 <= 0.45 ? [6, 4, 10, 120] : r2 <= 1 && bayer(x, y) < 1.15 - r2 ? [6, 4, 10, 60] : null;
      });
    })),
    (sprites.orbShadow = paintCanvas(11, 5, (x, y) => {
      const r2 = ((x - 5) / 5.5) ** 2 + ((y - 2) / 2.5) ** 2;
      return r2 <= 0.5 ? [6, 4, 10, 110] : r2 <= 1 && bayer(x, y) < 1.1 - r2 ? [6, 4, 10, 60] : null;
    })),
    // The orb: a violet ball lit from the top left, with a dark outline, a teal swirl of two arms, a teal rim at the bottom right
    // and a white highlight.
    (sprites.orb = paintCanvas(13, 13, (x, y) => {
      const dx = x - 6,
        dy = y - 6,
        radius = Math.hypot(dx, dy);
      if (radius > 6.2) return null;
      if (radius > 5.3) return SPRITE_OUTLINE;
      const dome = Math.sqrt(Math.max(0, 1 - (radius / 5.3) ** 2)),
        shade = clamp01(0.5 + ((-dx * 0.55 - dy * 0.65) / 5.3) * 0.6 + dome * 0.35);
      let color = ramp(
        [
          [46, 20, 92],
          [80, 40, 150],
          [122, 76, 220],
          [168, 124, 255],
          [214, 186, 255],
        ],
        dither(shade, 4, x, y) * 0.999,
      );
      const angle = Math.atan2(dy, dx),
        swirl = wrap((angle / (Math.PI * 2)) * 2 + radius * 0.22, 1);
      return (
        radius < 4.4 && radius > 1.2 && swirl < 0.18 && (color = mix(color, TEAL, 0.7)),
        dx > 1 && dy > 1 && radius > 4.2 && (color = mix(color, TEAL, 0.45)),
        (x === 4 && y === 3) || (x === 3 && y === 4) ? (color = [240, 232, 255]) : x === 4 && y === 4 && (color = [200, 180, 255]),
        color
      );
    })),
    // A gate's bars: four iron bars 2 px wide (light left, dark right, brighter every 6 rows) that end in points, held by two
    // jade rails (rows 7–8 and 15–16) with dark ends. The dark pixels it would set beside the bars on rail rows are never
    // reached, as rail rows return first.
    (sprites.bars = paintCanvas(24, 23, (x, y) => {
      const barColumn = wrap(x - 2, 5),
        onBar = x >= 2 && x <= 21 && barColumn < 2,
        onRail = y === 7 || y === 8 || y === 15 || y === 16;
      if (onRail && x >= 1 && x <= 22) return x === 1 || x === 22 ? SPRITE_OUTLINE : y === 7 || y === 15 ? THEME.jade[2] : THEME.jade[1];
      if (!onBar) return x >= 2 && x <= 21 && wrap(x - 2, 5) === 2 && (onRail || (y > 0 && (y - 1) % 8 === 7)) ? SPRITE_OUTLINE : null;
      if (y >= 20) {
        const toBottom = 22 - y;
        return barColumn === 0 && toBottom >= 0 ? IRON_RAMP[3] : barColumn === 1 && y < 22 ? IRON_RAMP[1] : null;
      }
      return barColumn === 0 ? (y % 6 === 0 ? IRON_RAMP[4] : IRON_RAMP[3]) : IRON_RAMP[1];
    })),
    // A gate's lintel: an outlined iron beam with a red stripe, a jade stud near each end and a jade plaque in the middle.
    (sprites.lintel = paintCanvas(28, 7, (x, y) => {
      if (y === 0 || y === 6 || x === 0 || x === 27) return SPRITE_OUTLINE;
      let color = y === 1 ? IRON_RAMP[3] : y === 5 ? IRON_RAMP[1] : IRON_RAMP[2];
      return (
        y === 3 && (color = THEME.red[2]),
        y === 4 && (color = THEME.red[1]),
        (x === 3 || x === 24) && y >= 2 && y <= 4 && (color = THEME.jade[2]),
        x >= 11 &&
          x <= 16 &&
          y >= 1 &&
          y <= 5 &&
          (color = x === 11 || x === 16 || y === 1 || y === 5 ? IRON_RAMP[1] : THEME.jade[y === 2 ? 2 : 1]),
        color
      );
    })),
    (sprites.flames = Array.from(
      {
        length: 8,
      },
      (_, frame) => paintFlame(16, 24, frame, 1.7),
    )),
    (sprites.small = Array.from(
      {
        length: 8,
      },
      (_, frame) => paintFlame(9, 13, frame, 4.1),
    )),
    (sprites.wisps = [
      makeWispSprite(THEME.wispA, 3),
      makeWispSprite(THEME.wispA, 4),
      makeWispSprite(THEME.wispB, 3),
      makeWispSprite(THEME.wispB, 4),
    ]),
    sprites
  );
}
// Sound effects made with Web Audio: the context starts on the first direction input; noise() is a filtered noise burst and
// tone() a gliding tone, both optionally delayed.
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
// The chamber sounds (silent until the audio context has started). gate(opening) glides up when the gate opens and down when it
// closes; plate(pressed) adds a rising note when a plate or twin tile is covered; chime(note) climbs a five-note scale from 587 Hz,
// an octave per five notes.
const SOUNDS = {
    step() {
      const ctx = audio;
      ctx && (noise(ctx, 0.06, 900, 0.06, 1, 'bandpass'), tone(ctx, 180, 150, 0.08, 0.012, 'triangle'));
    },
    eat() {
      const ctx = audio;
      ctx &&
        (tone(ctx, 330, 990, 0.28, 0.04, 'triangle'),
        tone(ctx, 660, 1320, 0.22, 0.02, 'sine', 0.08),
        noise(ctx, 0.3, 1800, 0.04, 2, 'bandpass'));
    },
    grow() {
      const ctx = audio;
      ctx && tone(ctx, 110, 165, 0.35, 0.08, 'triangle');
    },
    bump() {
      const ctx = audio;
      ctx && tone(ctx, 120, 90, 0.06, 0.12, 'square');
    },
    hiss() {
      const ctx = audio;
      ctx && (noise(ctx, 0.22, 5200, 0.08, 0.8, 'highpass'), tone(ctx, 140, 80, 0.12, 0.08, 'square'));
    },
    gate(opening) {
      const ctx = audio;
      ctx &&
        (noise(ctx, 0.4, 700, 0.1, 2, 'bandpass'),
        tone(ctx, opening ? 160 : 240, opening ? 240 : 120, 0.35, 0.03, 'sawtooth'),
        noise(ctx, 0.08, 400, 0.25, 1, 'lowpass', 0.36));
    },
    plate(pressed) {
      const ctx = audio;
      ctx && (noise(ctx, 0.08, 300, 0.25), pressed && tone(ctx, 523, 784, 0.25, 0.02, 'triangle', 0.04));
    },
    quake() {
      const ctx = audio;
      ctx && (noise(ctx, 1.9, 95, 0.9), tone(ctx, 50, 34, 1.7, 0.35, 'triangle'));
    },
    chime(note) {
      const ctx = audio;
      if (!ctx) return;
      const frequency = 587 * Math.pow(2, ([0, 3, 5, 7, 10][note % 5] + 12 * Math.floor(note / 5)) / 12);
      tone(ctx, frequency, frequency * 1.01, 0.22, 0.025, 'triangle');
    },
    slide() {
      const ctx = audio;
      ctx && (noise(ctx, 1.2, 420, 0.18, 1.5), noise(ctx, 1.2, 120, 0.5));
    },
    swell() {
      const ctx = audio;
      ctx && [294, 349, 440, 587].forEach((frequency, i) => tone(ctx, frequency, frequency, 1.1, 0.045, 'sine', i * 0.07));
    },
    open() {
      const ctx = audio;
      ctx && [440, 523, 659, 880].forEach((frequency, i) => tone(ctx, frequency, frequency, 0.5, 0.06, 'triangle', i * 0.12));
    },
  },
  // The sprite sheet row for each direction (up, down, left, right), and each direction's step in x and y. The snake's body runs
  // BODY_Y px below the top of the tiles it lies on (and 12 px in from their left).
  FACING_ROW = {
    0: 4,
    1: 0,
    2: 6,
    3: 2,
  },
  DIR_VECTORS = [
    [0, -1],
    [0, 1],
    [-1, 0],
    [1, 0],
  ],
  BODY_Y = 14;
/**
 * Runs a dragon chamber in host. options: room ({ rows, keys }, the floor plan and the keys of the passable tile kinds; rows and
 * keys may also be given directly), types (the team's Pokémon types, which decide the kinds it may pass; when missing, the types
 * of dex in /roster.json), dex (the walker, default '0700'), touch (show the touch pad; by default on coarse pointers), endText
 * (the end card), onLeave() and onSolved({ moves, steps, restarts }). The R key (when not bound to an action) and the Restart
 * button start over with a fade; Leave without onLeave restarts at once. Returns moves, state, restart(), startOver(),
 * applyMoves(moves) (false if one fails; 'X' restarts), view (the walker, its shove and the gate bars), look(dir) and destroy().
 */
async function createDragoChamber(host, options) {
  const rows = options.room?.rows || options.rows,
    keys = options.room?.keys || options.keys || {},
    dex = options.dex || '0700';
  let types = options.types;
  if (!types)
    try {
      types = typesOfDex(await (await fetch('/roster.json')).json(), dex);
    } catch {
      types = [];
    }
  const room = parse(rows, {
    pass: passKinds(types, keys),
  });
  let state = newState(room),
    moves = '';
  const sprites = paintSprites(),
    art = paintRoom(room, rows),
    walker = await loadWalker(dex);
  try {
    const font = new FontFace('Pixel', 'url(/assets/fonts/PressStart2P.ttf)');
    (await font.load(), document.fonts.add(font));
  } catch {}
  (host.classList.add('chamber', 'drago'),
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
    sceneCtx = scene.getContext('2d');
  sceneCtx.imageSmoothingEnabled = false;
  // A scratch canvas the snake's body is painted into each frame before it is drawn into the scene.
  const snakeBuffer = makeCanvas(art.W, art.H),
    bufferCtx = snakeBuffer.getContext('2d'),
    touch = options.touch ?? (matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window);
  ((pad.hidden = !touch), host.classList.toggle('ch-touch', !!touch));
  // A tile's top-left pixel, and the point where a part of the snake, an orb or a flame on it is drawn.
  const tileXY = (tile) => [ORIGIN_X + (tile % room.W) * TILE, ORIGIN_Y + Math.floor(tile / room.W) * TILE],
    tileAnchor = (tile) => {
      const [x, y] = tileXY(tile);
      return {
        x: x + 12,
        y: y + BODY_Y,
      };
    },
    door = art.door;
  let view,
    quake = null,
    backOpened = false,
    endStage = 0;
  // Levels that ease towards a target each frame, by key: 'p' + tile for how lit a plate or twin tile is, 'f' + tile for how far
  // a flame parts round the snake.
  const eased = new Map();
  /**
   * Rebuilds what is drawn from the game state: the orbs still shown (m, the eaten-orb bits), the snake's points (chain; from and
   * to while it moves, grow, eating and pulse while it eats), the walker (its head), sparks, the flames' flares, the back door
   * (height 1 closed, 0 open; already open when the exit is) and the gate bars (1 closed, 0 open; open while a plate is covered or
   * the snake lies in a gate).
   */
  function resetView(dir = 0) {
    const open = isOpen(room, state);
    ((view = {
      m: state.m,
      from: null,
      to: null,
      chain: [state.head, ...state.body].map(tileAnchor),
      grow: null,
      eating: null,
      pulse: null,
      me: {
        x: 0,
        y: 0,
        dir: dir,
        anim: null,
        mode: 'idle',
        clock: 0,
        alpha: 1,
        shove: null,
      },
      fx: [],
      shake: 0,
      done: 0,
      flare: new Map(),
      door: {
        h: open ? 0 : 1,
        from: 0,
        to: open ? 0 : 1,
        t0: null,
        dur: 0,
      },
      gate: gateOpen(room, state) || room.gates.some((tile) => state.head === tile || state.body.includes(tile)) ? 0 : 1,
    }),
      eased.clear(),
      (backOpened = open));
    const [x, y] = tileXY(state.head);
    ((view.me.x = x), (view.me.y = y), (stepsLabel.textContent = state.steps));
  }
  resetView();
  // Whether the orb on a tile is still shown. Input: held directions (the last one held repeats) and a tapped one that is played
  // once. R starts over.
  const orbShown = (tile) => room.orbIdx[tile] >= 0 && !((view.m >> room.orbIdx[tile]) & 1),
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
   * Plays one move. Blocked by a flame, the head jolts towards it, the flame flares and hisses, six sparks fly and input waits
   * SHOVE_MS; blocked otherwise, a bump sound (at most every 260 ms). A move slides every part of the snake one place along over
   * WALK_MS. Eating an orb, the old tail stays where it is as a new last part that grows in, the orb flies into the head and a
   * pulse then runs down the body. A click when the gates' plates go from free to covered or back, or the number of covered twin
   * tiles changes; when the exit opens, the back door opens 200 ms after the move (with a quake the first time, see
   * openBackDoor), and when it closes, the door slides shut.
   */
  function step(dir, now) {
    view.me.dir = dir;
    const oldTiles = [state.head, ...state.body],
      ahead = look(room, state, dir),
      result = tryMove(room, state, dir);
    if ((result && (moves += DIRS[dir]), !result)) {
      if (ahead.why === 'flame') {
        ((view.me.shove = {
          t0: now,
          dir: dir,
        }),
          view.flare.set(ahead.to, now),
          SOUNDS.hiss(),
          (busyUntil = now + SHOVE_MS));
        const flamePoint = tileAnchor(ahead.to);
        for (let i = 0; i < 6; i++)
          spark(flamePoint.x + (Math.random() - 0.5) * 10, flamePoint.y - 2 - Math.random() * 8, -DIR_VECTORS[dir][0] * 0.6, -0.5);
      } else now - lastBump > 260 && (SOUNDS.bump(), (lastBump = now));
      return false;
    }
    // The walker moves tile to tile; the body's points move from fromChain to toChain (each to where the part ahead of it was).
    const [fromX, fromY] = tileXY(result.from),
      [toX, toY] = tileXY(result.to),
      duration = WALK_MS,
      fromChain = oldTiles.map(tileAnchor),
      toChain = [tileAnchor(result.to), ...fromChain.slice(0, -1)];
    return (
      result.ate >= 0 &&
        (fromChain.push(fromChain[fromChain.length - 1]),
        toChain.push(fromChain[fromChain.length - 1]),
        (view.grow = {
          t0: now,
        })),
      (view.from = fromChain),
      (view.to = toChain),
      (view.me.anim = {
        fx: fromX,
        fy: fromY,
        tx: toX,
        ty: toY,
        t0: now,
        dur: duration,
      }),
      (view.me.mode = 'walk'),
      SOUNDS.step(),
      (busyUntil = now + duration),
      (stepsLabel.textContent = state.steps),
      result.ate >= 0 &&
        ((view.eating = {
          tile: result.ate,
          t0: now,
        }),
        (view.m = state.m),
        after(duration * 0.6, SOUNDS.eat),
        after(duration, () => {
          ((view.pulse = {
            t0: performance.now(),
          }),
            SOUNDS.grow());
        })),
      result.gateWas !== result.gateNow && after(duration * 0.8, () => SOUNDS.plate(result.gateNow)),
      after(duration, () => {
        ((view.from = null), (view.to = null), (view.chain = [state.head, ...state.body].map(tileAnchor)));
      }),
      result.twinsWas !== result.twinsNow && after(duration * 0.8, () => SOUNDS.plate(result.twinsNow > result.twinsWas)),
      result.opened && after(duration + 200, () => (quake || view.revealed ? slideBackDoor(true) : openBackDoor())),
      result.closed && after(duration * 0.8, () => slideBackDoor(false)),
      result.solved &&
        after(duration, () => {
          ((view.done = performance.now()), (view.doneAt = [view.me.x, view.me.y]), (view.doneChain = view.chain.slice()), SOUNDS.open());
        }),
      true
    );
  }
  /** Moves the back door from where it is to open (the slab sinks out of sight) or shut, over 600 ms. */
  function slideBackDoor(open) {
    const now = performance.now(),
      doorState = view.door;
    door &&
      ((backOpened = true),
      (doorState.from = doorState.h),
      (doorState.to = open ? 0 : 1),
      (doorState.t0 = now),
      (doorState.dur = 600),
      SOUNDS.slide());
  }
  /**
   * The back door opens for the first time: a quake, the ornament dots light up, then from 1.3 s the slab sinks out of sight over
   * 1.1 s. Input waits 1.25 s.
   */
  function openBackDoor() {
    const now = performance.now();
    if (!door) return;
    ((backOpened = true),
      (quake = {
        t0: now,
      }),
      (view.revealed = true));
    const doorState = view.door;
    ((doorState.from = 1),
      (doorState.to = 0),
      (doorState.t0 = now + 1300),
      (doorState.dur = 1100),
      (busyUntil = Math.max(busyUntil, now + 1250)),
      SOUNDS.quake(),
      after(1300, SOUNDS.slide),
      after(2300, SOUNDS.swell));
  }
  /** Throws one hot spark (teal or violet) from a point at about (vx, vy) px per frame; it drifts up and fades. */
  function spark(x, y, vx, vy) {
    view.fx.push({
      x: x,
      y: y,
      vx: vx + (Math.random() - 0.5) * 0.6,
      vy: vy - Math.random() * 0.5,
      life: 14 + Math.random() * 12,
      t: 0,
      col: Math.random() < 0.5 ? TEAL : VIOLET,
      g: -0.02,
      hot: true,
    });
  }
  // Dust drifting up and sideways through the air.
  const motes = Array.from(
    {
      length: 36,
    },
    (_, i) => ({
      x: Math.random() * art.W,
      y: ORIGIN_Y + Math.random() * (art.H - ORIGIN_Y),
      ph: Math.random() * 2e3,
      p: 1100 + Math.random() * 1300,
      dx: (6 + Math.random() * 12) * (Math.random() < 0.5 ? 1 : -1),
      rise: 4 + Math.random() * 8,
      k: i,
    }),
  );
  let fadeInStart = 0,
    fadeOutStart = 0;
  /** Starts a new game at once (the restart count back to 0), fading in. */
  function restart() {
    ((state = newState(room)),
      (moves = ''),
      (quake = null),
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
   * Starts over (counted in state.restarts): fades out over RESTART_FADE_MS, resets, fades in. Ignored once solved, while
   * fading, or while more than 1.5 s of animation is still to play (such as the back door opening).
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
        (restartState(room, state),
          (moves = ''),
          (quake = null),
          resetView(),
          (fadeInStart = performance.now()),
          (fadeOutStart = 0),
          (held.length = 0),
          (tapped = -1));
      }));
  }
  let frameId = 0,
    lastTime = performance.now();
  /** One animation frame: runs due timers, plays the held or tapped direction when not busy, then updates and draws. */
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
  // Moves the level stored under key towards target by a share dt × rate of the gap (snapping when within 0.002) and returns it;
  // a new key starts at its target.
  const easeLevel = (key, target, dt, rate) => {
    const current = eased.get(key) ?? target,
      next = current + (target - current) * Math.min(1, dt * rate);
    return (eased.set(key, Math.abs(next - target) < 0.002 ? target : next), eased.get(key));
  };
  /** The points of the snake's parts now (head first): between from and to while a move plays, else at rest. A copy. */
  function chainPoints(now) {
    const me = view.me;
    if (view.from && me.anim) {
      const progress = clamp01((now - me.anim.t0) / me.anim.dur);
      return view.from.map((point, i) => ({
        x: point.x + (view.to[i].x - point.x) * progress,
        y: point.y + (view.to[i].y - point.y) * progress,
      }));
    }
    return view.chain.map((point) => ({
      ...point,
    }));
  }
  /**
   * Advances the animations: the walker (once solved it walks 12 px on through the exit and fades, then the end screen and
   * onSolved), the back door, the light of plates and twin tiles, the gate bars, how far each flame parts round the snake,
   * sparks, the shake, and the camera.
   */
  function update(now, dt) {
    const me = view.me;
    if (me.anim) {
      const anim = me.anim,
        progress = clamp01((now - anim.t0) / anim.dur);
      ((me.x = anim.fx + (anim.tx - anim.fx) * progress),
        (me.y = anim.fy + (anim.ty - anim.fy) * progress),
        progress >= 1 && ((me.anim = null), (held.length && !state.solved) || (me.mode = 'idle')));
    }
    if (
      (me.shove && now - me.shove.t0 > SHOVE_MS && (me.shove = null),
      me.mode === 'walk' ? (me.clock += dt * 0.06) : me.mode === 'idle' && (me.clock = 0),
      state.solved && view.done)
    ) {
      const elapsed = now - view.done,
        progress = clamp01(elapsed / 1e3),
        [dx, dy] = DIR_VECTORS[me.dir];
      if (
        ((me.mode = 'walk'),
        (me.clock += dt * 0.06),
        (me.x = view.doneAt[0] + dx * 12 * progress),
        (me.y = view.doneAt[1] + dy * 12 * progress),
        (me.alpha = 1 - clamp01((elapsed - 450) / 650)),
        elapsed > 900 && endStage < 1 && ((endStage = 1), endScreen.classList.add('on')),
        elapsed > 1700 && endStage < 2)
      ) {
        ((endStage = 2), endScreen.classList.add('card'));
        try {
          options.onSolved?.({
            moves: moves,
            steps: state.steps,
            restarts: state.restarts,
          });
        } catch (error) {
          console.error(error);
        }
      }
    }
    // The back door moves (eased); when it stops the room shakes. The quake is over after 3.6 s.
    const doorState = view.door;
    if (doorState.t0 != null && now >= doorState.t0) {
      const progress = clamp01((now - doorState.t0) / doorState.dur);
      ((doorState.h = doorState.from + (doorState.to - doorState.from) * smoothstep(progress)),
        progress >= 1 && ((doorState.h = doorState.to), (doorState.t0 = null), (view.shake = Math.max(view.shake, 8))));
    }
    quake && now - quake.t0 > 3600 && (quake = null);
    // A plate lights while a part of the snake (within 9 px) is on it; twin tiles glow half while covered and fully once all are.
    const chain = chainPoints(now),
      isCovered = (tile) => {
        const point = tileAnchor(tile);
        return chain.some((segment) => Math.abs(segment.x - point.x) < 9 && Math.abs(segment.y - point.y) < 9);
      };
    for (const plate of room.plates) easeLevel('p' + plate, isCovered(plate) ? 1 : 0, dt, 0.02);
    {
      const twinsCovered = room.twins.filter(isCovered).length;
      for (const twin of room.twins) easeLevel('p' + twin, twinsCovered === room.twins.length ? 1 : isCovered(twin) ? 0.5 : 0, dt, 0.02);
    }
    // Once the walker stands still, the gates are to close when no plate is covered and no part of the snake is in a gate (with
    // a sound when that changes); the bars move towards it, all the way in 300 ms.
    if (!me.anim && room.gates[0] != null) {
      const closed = !gateOpen(room, state) && !room.gates.some((gate) => state.head === gate || state.body.includes(gate)) ? 1 : 0;
      closed !== view.gateTo && (view.gateTo != null && SOUNDS.gate(!closed), (view.gateTo = closed));
    }
    if (view.gateTo != null) {
      const stepSize = dt / 300;
      view.gate = view.gate < view.gateTo ? Math.min(view.gateTo, view.gate + stepSize) : Math.max(view.gateTo, view.gate - stepSize);
    }
    // A flame parts fully when a part of the snake is within 5.6 px of it, not at all from 19.6 px.
    for (const flame of room.flames) {
      const point = tileAnchor(flame),
        distance = chain.reduce((nearest, segment) => Math.min(nearest, Math.hypot(segment.x - point.x, (segment.y - point.y) * 1.2)), 99);
      easeLevel('f' + flame, clamp01(1.4 - distance / 14), dt, 0.012);
    }
    // Particles slow down and drift by g; those with a target (to) are pulled towards it.
    for (const particle of view.fx)
      if (
        ((particle.t += dt * 0.06),
        (particle.x += particle.vx),
        (particle.y += particle.vy),
        (particle.vx *= 0.93),
        (particle.vy = particle.vy * 0.93 + (particle.g || 0)),
        particle.to)
      ) {
        const target = particle.to();
        ((particle.x += (target.x - particle.x) * 0.12), (particle.y += (target.y - particle.y) * 0.12));
      }
    ((view.fx = view.fx.filter((particle) => particle.t < particle.life)), (view.shake = Math.max(0, view.shake - dt * 0.06)));
    // The camera eases towards the walker.
    const targetX = clampCam(me.x + 12 - viewW / 2, art.W - viewW),
      targetY = clampCam(me.y + 4 - viewH / 2, art.H - viewH);
    ((camX += (targetX - camX) * Math.min(1, dt * 0.008)), (camY += (targetY - camY) * Math.min(1, dt * 0.008)));
  }
  /**
   * Paints the snake's body along chain (its parts' points, head first) at alpha, skipping pixels above clipTop (null: none):
   * a round body that tapers from the head to a pointed tail tip 8 px past the last part, with a glow round it, teal scales
   * shaded from the top left, violet flanks and bands, a dashed pale line down its back, a shimmer that runs along it, and the
   * swallow pulse. Then a violet cross on each part after the head, with a small spine on each side.
   */
  function drawSnake(ctx, chain, now, alpha, clipTop) {
    const count = chain.length;
    if (count < 2) return;
    const last = chain[count - 1],
      beforeLast = chain[count - 2],
      tailDx = last.x - beforeLast.x,
      tailDy = last.y - beforeLast.y,
      tailStep = Math.hypot(tailDx, tailDy),
      points =
        tailStep > 0.5
          ? [
              ...chain,
              {
                x: last.x + (tailDx / tailStep) * 8,
                y: last.y + (tailDy / tailStep) * 8,
              },
            ]
          : chain.slice(),
      tailIndex = count - 1,
      growth = view.grow ? clamp01((now - view.grow.t0) / WALK_MS) : 1,
      pulseSegment = view.pulse ? (now - view.pulse.t0) / 55 : -9;
    // The swallow pulse runs down the body one part per 55 ms and ends 3 parts past the tail.
    pulseSegment > tailIndex + 3 && (view.pulse = null);
    // The body's radius at a position along it, in parts (0 at the head): 6 px at the head, thinner towards the tail and between
    // parts, shrinking to a point past the last part; the last part grows in (35% to full) after eating, and the body swells
    // round the pulse.
    const radiusAt = (along) => {
      const share = clamp01(along / (tailIndex + 0.35));
      let radius = 1.6 + 4.4 * Math.pow(1 - share, 0.9);
      const offset = along - Math.round(along);
      return (
        (radius *= 0.8 + 0.2 * Math.cos(offset * Math.PI * 2)),
        along > tailIndex && (radius *= Math.max(0.15, 1 - (along - tailIndex) * 1.05)),
        view.grow && along > tailIndex - 1 && (radius *= 0.35 + 0.65 * growth),
        (radius *= 1 + 0.28 * Math.exp(-((along - pulseSegment) ** 2) / 0.7)),
        radius
      );
    };
    let minX = 1e9,
      minY = 1e9,
      maxX = -1e9,
      maxY = -1e9;
    for (const point of points)
      ((minX = Math.min(minX, point.x)),
        (minY = Math.min(minY, point.y)),
        (maxX = Math.max(maxX, point.x)),
        (maxY = Math.max(maxY, point.y)));
    ((minX = Math.floor(minX - 12)), (minY = Math.floor(minY - 12)), (maxX = Math.ceil(maxX + 12)), (maxY = Math.ceil(maxY + 12)));
    // A disc of radiusAt sweeps along the points in steps of at most 0.6 px. Per pixel of the box (12 px round the points) the
    // deepest disc wins: depthMap is how far inside it the pixel is (negative outside), alongMap its distance along the body
    // (px from the head), radiusMap the radius there and acrossMap its signed offset across the body.
    const boxWidth = maxX - minX + 1,
      boxHeight = maxY - minY + 1,
      depthMap = new Float32Array(boxWidth * boxHeight).fill(-9),
      alongMap = new Float32Array(boxWidth * boxHeight),
      radiusMap = new Float32Array(boxWidth * boxHeight),
      acrossMap = new Float32Array(boxWidth * boxHeight);
    let lengthSoFar = 0;
    for (let i = 0; i < points.length - 1; i++) {
      const start = points[i],
        end = points[i + 1],
        segmentLength = Math.hypot(end.x - start.x, end.y - start.y),
        steps = Math.max(1, Math.ceil(segmentLength / 0.6)),
        normalX = segmentLength ? -(end.y - start.y) / segmentLength : 0,
        normalY = segmentLength ? (end.x - start.x) / segmentLength : 1;
      for (let j = 0; j < steps; j++) {
        const fraction = j / steps,
          centerX = start.x + (end.x - start.x) * fraction,
          centerY = start.y + (end.y - start.y) * fraction,
          position = i + fraction,
          radius = radiusAt(position),
          along = lengthSoFar + segmentLength * fraction,
          left = Math.floor(centerX - radius - 4),
          right = Math.ceil(centerX + radius + 4),
          top = Math.floor(centerY - radius - 4),
          bottom = Math.ceil(centerY + radius + 4);
        for (let y = top; y <= bottom; y++)
          for (let x = left; x <= right; x++) {
            const index = (y - minY) * boxWidth + (x - minX),
              dx = x + 0.5 - centerX,
              dy = y + 0.5 - centerY,
              depth = radius - Math.hypot(dx, dy);
            depth > depthMap[index] &&
              ((depthMap[index] = depth),
              (alongMap[index] = along),
              (radiusMap[index] = radius),
              (acrossMap[index] = dx * normalX + dy * normalY));
          }
      }
      lengthSoFar += segmentLength;
    }
    // The pixels: up to 4.5 px outside the body a dithered glow (teal along the first 40 px, then violet), 1 px of outline, and
    // inside the scales: lighter deeper in and on edges facing the top left, darker on edges facing the bottom right, deep violet
    // on the flanks and in slanted bands every 5 px, a dashed pale line down the middle where the radius is over 2.6 px, a pale
    // shimmer every 26 px moving towards the tail, and the pulse (24 px per part).
    const bodyImage = bufferCtx.createImageData(boxWidth, boxHeight),
      bodyPixels = bodyImage.data,
      glowImage = bufferCtx.createImageData(boxWidth, boxHeight),
      glowPixels = glowImage.data,
      flow = now * 0.0012,
      depthAt = (x, y) => (x < 0 || y < 0 || x >= boxWidth || y >= boxHeight ? -9 : depthMap[y * boxWidth + x]);
    for (let y = 0; y < boxHeight; y++)
      for (let x = 0; x < boxWidth; x++) {
        const index = y * boxWidth + x,
          depth = depthMap[index];
        if (depth <= -4.5) continue;
        const px = x + minX,
          py = y + minY;
        if (clipTop != null && py < clipTop) continue;
        const byte = index * 4;
        if (depth <= -1) {
          const strength = 1 + (depth + 1) / 3.5;
          if (bayer(px, py) > strength * 0.8) continue;
          const glowColor = alongMap[index] < 40 ? [40, 150, 130] : [80, 56, 170];
          ((glowPixels[byte] = glowColor[0]),
            (glowPixels[byte + 1] = glowColor[1]),
            (glowPixels[byte + 2] = glowColor[2]),
            (glowPixels[byte + 3] = Math.round(140 * strength * alpha)));
          continue;
        }
        let color;
        if (depth <= 0) color = SPRITE_OUTLINE;
        else {
          const depthShare = clamp01(depth / Math.max(1.2, radiusMap[index])),
            across = Math.abs(acrossMap[index]),
            litEdge = depthAt(x - 1, y - 1) < depth - 0.6,
            shadedEdge = depthAt(x + 1, y + 1) < depth - 0.6;
          let shade = 0.12 + depthShare * 0.78 + (litEdge ? 0.25 : 0) - (shadedEdge ? 0.22 : 0);
          ((color = ramp(SCALE_RAMP, dither(clamp01(shade), 5, px, py) * 0.999)),
            depthShare < 0.4 && !litEdge && (color = mix(color, DEEP_VIOLET, 0.62 - depthShare)),
            depthShare < 0.85 && wrap((alongMap[index] + across * 1.1) / 5, 1) < 0.2 && (color = mix(color, DEEP_VIOLET, 0.4)),
            across < 0.7 && wrap(alongMap[index], 4) < 2 && radiusMap[index] > 2.6 && (color = mix(color, BRIGHT, 0.7)));
          const shimmer = wrap(alongMap[index] / 26 - flow * 2.2, 1);
          shimmer < 0.14 && (color = mix(color, BRIGHT, 0.3 * (1 - shimmer / 0.14)));
          const pulseGlow = Math.exp(-((alongMap[index] / 24 - pulseSegment) ** 2) / 0.5);
          pulseGlow > 0.05 && (color = mix(color, BRIGHT, 0.6 * pulseGlow));
        }
        ((bodyPixels[byte] = color[0]),
          (bodyPixels[byte + 1] = color[1]),
          (bodyPixels[byte + 2] = color[2]),
          (bodyPixels[byte + 3] = Math.round(255 * alpha)));
      }
    // The glow is drawn additively, then the body over it, both through the scratch canvas.
    (bufferCtx.clearRect(0, 0, boxWidth, boxHeight),
      bufferCtx.putImageData(glowImage, 0, 0),
      (ctx.globalCompositeOperation = 'lighter'),
      ctx.drawImage(snakeBuffer, 0, 0, boxWidth, boxHeight, minX, minY, boxWidth, boxHeight),
      (ctx.globalCompositeOperation = 'source-over'),
      bufferCtx.clearRect(0, 0, boxWidth, boxHeight),
      bufferCtx.putImageData(bodyImage, 0, 0),
      ctx.drawImage(snakeBuffer, 0, 0, boxWidth, boxHeight, minX, minY, boxWidth, boxHeight));
    // Each part after the head, fainter towards the tail: a spine on each side (two violet pixels and a dark tip, sweeping back
    // towards the tail; not on the last part), and a violet cross with a pale centre.
    for (let i = 1; i < count; i++) {
      const point = chain[i];
      if (clipTop != null && point.y < clipTop) continue;
      const nodeAlpha = (1 - i / (count + 1)) * alpha * (view.grow && i === count - 1 ? growth : 1),
        x = Math.round(point.x),
        y = Math.round(point.y),
        previous = chain[i - 1],
        next = chain[Math.min(count - 1, i + 1)],
        dx = next.x - previous.x,
        dy = next.y - previous.y,
        length = Math.hypot(dx, dy);
      if (length > 1 && i < count - 1) {
        const ux = dx / length,
          uy = dy / length,
          radius = radiusAt(i) + 0.5;
        for (const side of [-1, 1]) {
          const edgeX = point.x - uy * side * radius,
            edgeY = point.y + ux * side * radius;
          ((ctx.globalAlpha = nodeAlpha),
            (ctx.fillStyle = rgba(VIOLET)),
            ctx.fillRect(Math.round(edgeX), Math.round(edgeY), 1, 1),
            ctx.fillRect(Math.round(edgeX + ux * 1.5 - uy * side), Math.round(edgeY + uy * 1.5 + ux * side), 1, 1),
            (ctx.fillStyle = rgba(SPRITE_OUTLINE)),
            ctx.fillRect(Math.round(edgeX + ux * 3 - uy * side * 1.6), Math.round(edgeY + uy * 3 + ux * side * 1.6), 1, 1));
        }
      }
      ((ctx.globalAlpha = nodeAlpha * 0.9),
        (ctx.fillStyle = rgba(VIOLET)),
        ctx.fillRect(x - 1, y, 3, 1),
        ctx.fillRect(x, y - 1, 1, 3),
        (ctx.globalAlpha = nodeAlpha),
        (ctx.fillStyle = rgba(BRIGHT)),
        ctx.fillRect(x, y, 1, 1));
    }
    ctx.globalAlpha = 1;
  }
  /**
   * Draws a frame into the scene canvas: the room, the back door, the glows of the runes, pillar eyes and ornament dots, the back
   * door's light, the glows of plates and twin tiles, flame vents and orbs, orb shadows, the shade of covered plates, the snake,
   * the gates, then flames, orbs and the walker from the back to the front, beams, dust in the shafts, the door's rays, wisps,
   * dust, sparks and the restart fades; then copies the camera's view to the screen, shaken.
   */
  function draw(now) {
    const ctx = sceneCtx,
      seconds = now / 1e3,
      ticks = now / 16.67,
      me = view.me;
    ((ctx.globalCompositeOperation = 'source-over'), (ctx.globalAlpha = 1), ctx.drawImage(art.canvas, 0, 0));
    const doorState = view.door,
      sinceQuake = quake ? now - quake.t0 : 1e9,
      openness = door && backOpened ? 1 - doorState.h : 0;
    if (door && backOpened && (doorState.h < 1 || sinceQuake > 1300)) {
      ctx.drawImage(door.open, door.x0 - 1, door.y0 - 1);
      const slide = Math.round((1 - doorState.h) * door.h);
      slide < door.h &&
        (ctx.save(),
        ctx.beginPath(),
        ctx.rect(door.x0, door.y0, door.w, door.h),
        ctx.clip(),
        ctx.drawImage(door.slabCut, door.x0, door.y0 + slide),
        ctx.restore());
    }
    // The runes glow, brighter during the quake (from 200 ms), as the door opens and once solved; the pillars' eyes glow too,
    // brighter during the quake.
    ctx.globalCompositeOperation = 'lighter';
    const quakeGlow = quake ? clamp01((sinceQuake - 200) / 900) * (sinceQuake < 2600 ? 1 : 0.6) : 0;
    ((ctx.globalAlpha = clamp01(0.22 + 0.06 * Math.sin(seconds * 2.1) + quakeGlow * 0.8 + openness * 0.35 + (view.done ? 0.3 : 0))),
      ctx.drawImage(art.runeGlow, 0, 0));
    for (const [x, y] of art.eyes)
      ((ctx.globalAlpha = 0.3 + 0.12 * Math.sin(seconds * 1.7 + x) + quakeGlow * 0.5), ctx.drawImage(sprites.tealGlow, x - 14, y - 14));
    if (
      ((ctx.globalAlpha = 0.16 + 0.04 * Math.sin(seconds * 0.7) + (view.done ? 0.4 : 0)),
      ctx.drawImage(art.dotGlow, 0, 0),
      door && backOpened)
    ) {
      // Once the back door opens, the ornament dots light up one by one over 1.1 s, each with a flash (a chime every other dot);
      // the door's outline glows before it moves, then its light spills out onto the floor.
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
          (ctx.fillStyle = rgba(TEAL)),
          ctx.fillRect(dotX - 1, dotY - 1, 4, 4),
          (ctx.globalAlpha = (0.75 + 0.25 * flash) * dim),
          (ctx.fillStyle = rgba(BRIGHT)),
          ctx.fillRect(dotX, dotY, 2, 2),
          flash > 0 && ((ctx.globalAlpha = flash * 0.3), (ctx.fillStyle = rgba(TEAL)), ctx.fillRect(dotX - 3, dotY - 3, 8, 8)));
      }
      if (
        (sinceQuake > 800 &&
          sinceQuake < 1500 &&
          doorState.h > 0.98 &&
          ((ctx.globalAlpha = clamp01((sinceQuake - 800) / 400) * (0.7 + 0.3 * Math.sin(now * 0.05))),
          (ctx.fillStyle = rgba(TEAL)),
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
    // Plate and twin tile marks glow faintly, and brightly with a round glow while covered; flame vents flicker (more when a
    // flame flares, over 400 ms); orbs glow violet.
    for (const tile of [...room.plates, ...room.twins]) {
      const level = eased.get('p' + tile) ?? 0,
        [x, y] = tileXY(tile);
      ((ctx.globalAlpha = Math.min(1, 0.12 + 0.05 * Math.sin(seconds * 1.4 + tile) + level * 0.85)),
        ctx.drawImage(art.plateGlow.get(tile), 0, 0),
        level > 0.02 &&
          ((ctx.globalAlpha = level * (0.45 + 0.1 * Math.sin(seconds * 3))),
          ctx.drawImage(room.twins.includes(tile) ? sprites.vioGlow : sprites.tealGlow, x - 2, y - 2)));
    }
    for (const tile of room.flames) {
      const point = tileAnchor(tile),
        flaredAt = view.flare.get(tile),
        flare = flaredAt ? clamp01(1 - (now - flaredAt) / 400) : 0;
      ((ctx.globalAlpha = 0.35 + 0.12 * Math.sin(seconds * 7 + tile) + 0.08 * Math.sin(seconds * 13 + tile * 2) + flare * 0.5),
        ctx.drawImage(sprites.ventGlow, Math.round(point.x - 18), Math.round(point.y - 20)));
    }
    for (const tile of room.orbs) {
      if (!orbShown(tile)) continue;
      const point = tileAnchor(tile);
      ((ctx.globalAlpha = 0.35 + 0.12 * Math.sin(seconds * 2 + tile)),
        ctx.drawImage(sprites.vioGlow, Math.round(point.x - 12), Math.round(point.y - 12)));
    }
    ((ctx.globalAlpha = 1), (ctx.globalCompositeOperation = 'source-over'));
    for (const tile of room.orbs) {
      if (!orbShown(tile)) continue;
      const point = tileAnchor(tile);
      ctx.drawImage(sprites.orbShadow, Math.round(point.x - 5), Math.round(point.y + 3));
    }
    // A covered plate or twin tile gets a faint shade inside its top and left edges.
    for (const tile of [...room.plates, ...room.twins]) {
      const level = eased.get('p' + tile) ?? 0;
      if (level < 0.3) continue;
      const [x, y] = tileXY(tile);
      ((ctx.globalAlpha = 0.35 * level),
        (ctx.fillStyle = rgba(THEME.dark)),
        ctx.fillRect(x + 4, y + 4, 16, 1),
        ctx.fillRect(x + 4, y + 5, 1, 15),
        (ctx.globalAlpha = 1));
    }
    // The snake (its head follows the walker and its jolt; once solved it follows the head out instead), then the gates.
    // Flames, orbs (and an orb being eaten) and the walker are drawn by row, back to front.
    const chain = chainPoints(now),
      drawnChain = chain.slice();
    ((drawnChain[0] = {
      x: me.x + 12 + shoveOffset(now)[0],
      y: me.y + BODY_Y + shoveOffset(now)[1],
    }),
      state.solved && view.done ? drawLeavingSnake(ctx, now) : drawSnake(ctx, drawnChain, now, 1),
      drawGates(ctx, now));
    const walkerRow = Math.round((me.y - ORIGIN_Y) / TILE),
      drawList = [];
    for (const tile of room.flames)
      drawList.push({
        row: Math.floor(tile / room.W) + 0.1,
        f: () => drawFlame(ctx, tile, now),
      });
    for (const tile of room.orbs)
      (orbShown(tile) || (view.eating?.tile === tile && now - view.eating.t0 < EAT_MS)) &&
        drawList.push({
          row: Math.floor(tile / room.W) + 0.1,
          f: () => drawOrb(ctx, tile, now),
        });
    (drawList.push({
      row: walkerRow + 0.5,
      f: () => drawWalker(ctx, now),
    }),
      drawList.sort((a, b) => a.row - b.row));
    for (const item of drawList) item.f();
    // Additively: the beams, and dust falling through each shaft (narrower and leaning towards the top), fading in and out.
    ((ctx.globalCompositeOperation = 'lighter'),
      art.beams.forEach(([beamA, beamB], i) => {
        ((ctx.globalAlpha = 0.85 + 0.1 * Math.sin(seconds * 0.5 + i)),
          ctx.drawImage(beamA.c, Math.round(beamA.x), Math.round(beamA.y)),
          (ctx.globalAlpha = 0.45 + 0.35 * Math.sin(seconds * 0.31 + 1.7 + i * 2)),
          ctx.drawImage(beamB.c, Math.round(beamB.x + Math.sin(seconds * 0.23 + i) * 2), Math.round(beamB.y)));
      }),
      (ctx.fillStyle = THEME.dust));
    for (let i = 0; i < art.motes.length; i++) {
      const mote = art.motes[i],
        shaft = art.shafts[mote.s],
        phase = (mote.ph + ticks / mote.p) % 1,
        height = shaft.top * (1 - phase) * 0.92 - shaft.ry * 0.3,
        rise = Math.max(0, height),
        halfWidth = shaft.rx * (1 - (0.38 * rise) / shaft.top),
        x = shaft.x + shaft.lean * rise + halfWidth * (mote.u + mote.sw * Math.sin(seconds * mote.sp + i)),
        twinkle = 0.5 + 0.5 * Math.sin(seconds * (1.2 + mote.sp) + i * 2.1);
      ((ctx.globalAlpha = (0.25 + 0.4 * twinkle) * Math.min(1, phase * 8, (1 - phase) * 8) * (1 - 0.5 * Math.abs(mote.u)) * shaft.a),
        ctx.fillRect(Math.round(x), Math.round(shaft.y - height), 1, 1));
    }
    // The open door's rays, with 26 motes drifting out along them.
    if (openness > 0) {
      ((ctx.globalAlpha = openness * (0.7 + 0.15 * Math.sin(seconds * 0.8))),
        ctx.drawImage(door.rays, door.fx + Math.round(Math.sin(seconds * 0.37) * 1), door.fy),
        (ctx.fillStyle = THEME.dust));
      for (let i = 0; i < 26; i++) {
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
    // Wisps rise and sway, fading in and out (brighter during the quake); then dust and sparks.
    for (const wisp of art.wisps) {
      const phase = (wisp.ph + ticks / wisp.p) % 1,
        alpha = Math.sin(phase * Math.PI) * (0.55 + quakeGlow * 0.4),
        sprite = sprites.wisps[wisp.s];
      alpha < 0.03 ||
        ((ctx.globalAlpha = Math.min(1, alpha)),
        ctx.drawImage(
          sprite,
          Math.round(wisp.x - sprite.width / 2 + Math.sin(seconds * wisp.sp + wisp.ph * 6) * wisp.amp),
          Math.round(wisp.y - sprite.height + 4 - phase * wisp.rise),
        ));
    }
    ctx.fillStyle = THEME.dust;
    for (const mote of motes) {
      const phase = ((ticks + mote.ph) % mote.p) / mote.p,
        fade = Math.sin(phase * Math.PI);
      fade < 0.15 ||
        ((ctx.globalAlpha = fade * 0.22),
        ctx.fillRect(
          Math.round(mote.x + phase * mote.dx + Math.sin(phase * 9 + mote.k) * 2),
          Math.round(mote.y - phase * mote.rise),
          1,
          1,
        ));
    }
    for (const particle of view.fx) {
      const fade = 1 - particle.t / particle.life;
      ((ctx.globalAlpha = fade),
        (ctx.fillStyle = rgba(particle.col)),
        ctx.fillRect(Math.round(particle.x), Math.round(particle.y), particle.t < 5 ? 2 : 1, 1),
        particle.t < 4 && ctx.fillRect(Math.round(particle.x), Math.round(particle.y) - 1, 1, 2));
    }
    // The start-over fade to dark, or the fade in (420 ms) after a restart.
    if (((ctx.globalAlpha = 1), (ctx.globalCompositeOperation = 'source-over'), fadeOutStart)) {
      const fade = clamp01((now - fadeOutStart) / RESTART_FADE_MS);
      ((ctx.fillStyle = `rgba(7,5,9,${fade})`), ctx.fillRect(0, 0, art.W, art.H));
    } else if (fadeInStart) {
      const fade = 1 - clamp01((now - fadeInStart) / 420);
      fade <= 0 ? (fadeInStart = 0) : ((ctx.fillStyle = `rgba(7,5,9,${fade})`), ctx.fillRect(0, 0, art.W, art.H));
    }
    // The shake (up to 2 px across), plus the quake's rumble for 2.5 s.
    let shakeX = view.shake > 0 ? Math.round(Math.sin(now * 0.09) * Math.min(2, view.shake / 8)) : 0,
      shakeY = 0;
    if (sinceQuake < 2500) {
      const strength =
          sinceQuake < 1300 ? 1.6 * clamp01(sinceQuake / 120) * (1 - (0.4 * sinceQuake) / 1300) : 1.3 * (1 - (sinceQuake - 1300) / 1200),
        beat = Math.floor(now / 45);
      ((shakeX += Math.round((hash(beat, 1, 7) - 0.5) * 2 * strength)), (shakeY = Math.round((hash(beat, 2, 7) - 0.5) * 1.6 * strength)));
    }
    ((screenCtx.fillStyle = rgba(THEME.dark)),
      screenCtx.fillRect(0, 0, canvas.width, canvas.height),
      screenCtx.drawImage(scene, Math.round(camX) + shakeX, Math.round(camY) + shakeY, viewW, viewH, 0, 0, viewW * zoom, viewH * zoom));
  }
  /**
   * Once solved, the snake follows its head out: its parts slide along a path that runs from 60 px above where the head was back
   * through where its parts were, 24 px apart, moving on (eased) over 1.4 s by 90% of parts × 24 px. The first part stays at
   * the walker; the body fades over the last 40% and is clipped at the top of the back door, if there is one. totalLength is
   * not used.
   */
  function drawLeavingSnake(ctx, now) {
    const progress = clamp01((now - view.done) / 1400),
      chain = view.doneChain,
      aheadPoint = {
        x: chain[0].x,
        y: chain[0].y - 60,
      },
      path = [aheadPoint, ...chain],
      lengths = [];
    let totalLength = 0;
    for (let i = 0; i < path.length - 1; i++) {
      const length = Math.hypot(path[i + 1].x - path[i].x, path[i + 1].y - path[i].y);
      (lengths.push(length), (totalLength += length));
    }
    // The point a distance along the path (clamped to its ends).
    const pointAt = (distance) => {
        let remaining = Math.max(0, distance);
        for (let i = 0; i < lengths.length; i++) {
          if (remaining <= lengths[i] || i === lengths.length - 1) {
            const share = lengths[i] ? Math.min(1, remaining / lengths[i]) : 0;
            return {
              x: path[i].x + (path[i + 1].x - path[i].x) * share,
              y: path[i].y + (path[i + 1].y - path[i].y) * share,
            };
          }
          remaining -= lengths[i];
        }
        return path[0];
      },
      advance = smoothstep(progress) * (chain.length * TILE * 0.9),
      points = chain.map((_, i) => pointAt(60 + i * TILE - advance));
    ((points[0] = {
      x: view.me.x + 12,
      y: view.me.y + BODY_Y,
    }),
      drawSnake(ctx, points, now, 1 - clamp01((progress - 0.6) / 0.4), door ? door.y0 + 1 : null));
  }
  /**
   * The head's jolt when a flame blocks it, as [dx, dy]: 4 px towards the flame over the first 30% of SHOVE_MS, then back to rest,
   * dipping a little past it on the way.
   */
  function shoveOffset(now) {
    const shove = view.me.shove;
    if (!shove) return [0, 0];
    const progress = clamp01((now - shove.t0) / SHOVE_MS),
      amount = progress < 0.3 ? (progress / 0.3) * 4 : 4 * (1 - (progress - 0.3) / 0.7) - Math.sin(((progress - 0.3) / 0.7) * Math.PI) * 2;
    return [DIR_VECTORS[shove.dir][0] * amount, DIR_VECTORS[shove.dir][1] * amount];
  }
  /**
   * Draws each gate: its bars (closed, they hang below the lintel; opening, they rise into it, clipped, until only their tips
   * show), its lintel, and while open a teal glint and glow on the lintel.
   */
  function drawGates(ctx, now) {
    for (const gate of room.gates) {
      const [x, y] = tileXY(gate),
        closed = view.gate;
      if (closed > 0.01) {
        const raised = Math.round((1 - closed) * 19);
        (ctx.save(),
          ctx.beginPath(),
          ctx.rect(x - 2, y + 3, TILE + 4, TILE),
          ctx.clip(),
          ctx.drawImage(sprites.bars, x, y + 2 - raised),
          ctx.restore());
      } else ctx.drawImage(sprites.bars, 0, 19, 24, 4, x, y + 2, 24, 4);
      ctx.drawImage(sprites.lintel, x - 2, y - 2);
      const openness = 1 - closed;
      openness > 0.05 &&
        ((ctx.globalCompositeOperation = 'lighter'),
        (ctx.globalAlpha = openness * (0.6 + 0.15 * Math.sin(now * 0.004))),
        (ctx.fillStyle = rgba(TEAL)),
        ctx.fillRect(x + 11, y + 1, 2, 2),
        (ctx.globalAlpha = openness * 0.3),
        ctx.drawImage(sprites.tealGlow, x - 2, y - 13),
        (ctx.globalAlpha = 1),
        (ctx.globalCompositeOperation = 'source-over'));
    }
  }
  /**
   * Draws the flame on a tile (8 frames, the next every 85 ms): as the snake comes near, the big flame shrinks and fades and two
   * small flames move out to its sides. A flare (when the flame blocked the head) makes it taller and wider and blinks its glow,
   * fading over 380 ms.
   */
  function drawFlame(ctx, tile, now) {
    const point = tileAnchor(tile),
      parted = eased.get('f' + tile) ?? 0,
      flaredAt = view.flare.get(tile),
      flare = flaredAt ? clamp01(1 - (now - flaredAt) / 380) : 0;
    flaredAt && !flare && view.flare.delete(tile);
    const frame = (Math.floor(now / 85) + tile * 3) % 8,
      x = Math.round(point.x),
      y = Math.round(point.y + 4);
    if (parted < 0.98) {
      const sprite = sprites.flames[frame],
        height = Math.round(sprite.height * (1 - parted * 0.6) * (1 + flare * 0.35)),
        width = Math.round(sprite.width * (1 + flare * 0.2));
      ((ctx.globalAlpha = 1 - parted), ctx.drawImage(sprite, x - (width >> 1), y - height, width, height));
    }
    if (parted > 0.02)
      for (const side of [-1, 1]) {
        const sprite = sprites.small[(frame + (side > 0 ? 4 : 0)) % 8];
        ((ctx.globalAlpha = parted * 0.85),
          ctx.drawImage(sprite, x - (sprite.width >> 1) + side * Math.round(4 + 4 * parted), y - sprite.height + 1));
      }
    (flare > 0 &&
      Math.floor(now / 50) % 2 &&
      ((ctx.globalCompositeOperation = 'lighter'),
      (ctx.globalAlpha = flare * 0.6),
      ctx.drawImage(sprites.ventGlow, x - 18, y - 26),
      (ctx.globalCompositeOperation = 'source-over')),
      (ctx.globalAlpha = 1));
  }
  /**
   * Draws the orb on a tile, bobbing, with a teal glow. The orb being eaten instead swirls into the head over EAT_MS, shrinking
   * and fading, and sheds sparks that are pulled to the head.
   */
  function drawOrb(ctx, tile, now) {
    const point = tileAnchor(tile),
      bob = Math.round(Math.sin(now * 0.003 + tile) * 1.5);
    if (view.eating?.tile === tile) {
      const progress = clamp01((now - view.eating.t0) / EAT_MS),
        me = view.me,
        mouthX = me.x + 12,
        mouthY = me.y + BODY_Y - 6;
      if (progress >= 1) return;
      const swirlRadius = (1 - progress) * 7,
        angle = now * 0.02,
        x = point.x + (mouthX - point.x) * smoothstep(progress) + Math.cos(angle) * swirlRadius,
        y = point.y - 6 + (mouthY - point.y + 6) * smoothstep(progress) + Math.sin(angle) * swirlRadius * 0.5;
      ctx.globalAlpha = 1 - progress * 0.7;
      const size = Math.max(3, Math.round(13 * (1 - progress * 0.75)));
      (ctx.drawImage(sprites.orb, Math.round(x - size / 2), Math.round(y - size / 2), size, size),
        Math.random() < 0.7 &&
          view.fx.push({
            x: x + (Math.random() - 0.5) * 8,
            y: y + (Math.random() - 0.5) * 8,
            vx: 0,
            vy: 0,
            life: 12 + Math.random() * 8,
            t: 0,
            col: Math.random() < 0.5 ? TEAL : VIOLET,
            to: () => ({
              x: view.me.x + 12,
              y: view.me.y + BODY_Y - 4,
            }),
          }),
        (ctx.globalAlpha = 1));
      return;
    }
    ((ctx.globalCompositeOperation = 'lighter'),
      (ctx.globalAlpha = 0.25 + 0.08 * Math.sin(now * 0.004 + tile)),
      ctx.drawImage(sprites.tealGlow, Math.round(point.x - 14), Math.round(point.y - 20) + bob),
      (ctx.globalCompositeOperation = 'source-over'),
      (ctx.globalAlpha = 1),
      ctx.drawImage(sprites.orb, Math.round(point.x - 6), Math.round(point.y - 13) + bob));
  }
  /**
   * Draws the walker (the snake's head) and its shadow, idle or walking, tinted by the light where it stands (brighter near the
   * open back door and once solved). A flame's jolt moves it, and it blinks every 45 ms for the first 80% of the jolt; walking
   * out through the back door it is clipped at the door's top.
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
      [shoveX, shoveY] = shoveOffset(now),
      x = Math.round(me.x + 12 + shoveX),
      y = Math.round(me.y + 16 + shoveY),
      shadow = sprites.shadow[Math.min(3, walker.shadowSize)];
    let alpha = me.alpha;
    (me.shove && now - me.shove.t0 < SHOVE_MS * 0.8 && Math.floor((now - me.shove.t0) / 45) % 2 === 0 && (alpha *= 0.45),
      (ctx.globalAlpha = me.alpha),
      ctx.drawImage(shadow, x - (shadow.width >> 1), y - (shadow.height >> 1) + 1));
    const clipped = door && state.solved && y < door.y1 - 4 && Math.abs(x - door.cx) < 14;
    clipped && (ctx.save(), ctx.beginPath(), ctx.rect(x - 60, door.y0 + 1, 120, 200), ctx.clip());
    const openness = door && backOpened ? 1 - view.door.h : 0,
      glow =
        (openness ? openness * 0.5 * clamp01(1 - Math.hypot(x - door.cx, (y - door.y1) * 1.3) / 60) : 0) +
        (view.done ? clamp01((now - view.done) / 700) * 0.6 : 0),
      sheet = litSheet(anim, art.lightAt(x, y - 6) + glow);
    ((ctx.globalAlpha = alpha),
      ctx.drawImage(sheet, frame * anim.w, row * anim.h, anim.w, anim.h, x - Math.round(foot.x), y - Math.round(foot.y), anim.w, anim.h),
      clipped && ctx.restore(),
      (ctx.globalAlpha = 1));
  }
  // The walker sheet scaled by light level and tinted slightly teal (cached per tenth).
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
        ((pixels[i] = pixels[i] * factor * 0.92 + 2),
        (pixels[i + 1] = pixels[i + 1] * factor * 0.98 + 5),
        (pixels[i + 2] = pixels[i + 2] * factor * 0.98 + 6));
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
          head: state.head,
          body: state.body.slice(),
          len: state.body.length,
          steps: state.steps,
          restarts: state.restarts,
          solved: state.solved,
          open: isOpen(room, state),
          gate: gateOpen(room, state),
          eaten: room.orbs.filter((tile) => (state.m >> room.orbIdx[tile]) & 1).length,
          busy: performance.now() < busyUntil || !!fadeOutStart,
        };
      },
      restart: restart,
      startOver: startOver,
      // Plays moves at once, without animation ('X' restarts), then shows the result facing the last move's direction (up if
      // none).
      applyMoves(list) {
        let dir = 0,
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
          shove: me.shove ? (performance.now() - me.shove.t0) / SHOVE_MS : -1,
          gate: view.gate,
        };
      },
      look: (dir) => look(room, state, dir),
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
// The dragon chamber's colours, on top of the shared chamber styles.
const DRAGO_CSS =
  CHAMBER_CSS +
  `
.chamber.drago{background:rgb(7,5,9);color:#cfe8de}
.drago .ch-btns{display:flex;gap:10px}
.drago .ch-leave{color:#eef8f4;background:rgb(60,56,63);border-color:rgb(9,7,11);box-shadow:inset 0 -3px 0 rgb(44,40,47),inset 0 2px 0 rgb(100,96,103)}
.drago .ch-leave:active{box-shadow:inset 0 3px 0 rgb(44,40,47)}
.drago .ch-restart{background:rgb(38,108,86);box-shadow:inset 0 -3px 0 rgb(22,66,54),inset 0 2px 0 rgb(66,158,126)}
.drago .ch-restart:active{box-shadow:inset 0 3px 0 rgb(22,66,54)}
.drago .ch-card{color:#eef8f4;background:rgb(7,5,9);border-color:rgb(9,7,11);box-shadow:inset 0 0 0 2px rgb(124,24,30)}
`;
export { DRAGO_CSS, createDragoChamber };
