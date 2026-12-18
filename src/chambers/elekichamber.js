// The electric chamber (Regieleki's room): a puzzle room of plates and wires (rules in elekirules.js, floor plan and wiring in
// elekiroom.js) played by the lead Pokémon's walking sprite. Stepping on a plate lights it and sends pulses down its copper wires
// to the plates wired to it, which flip; a lit plate cannot be stepped on (it zaps the walker back). Once every plate is lit the
// exit opens: an exit in the top row is a door in the back wall. routeWires() lays the wires out on the tile grid, paintRoom()
// paints the whole room once as pixel art with the electric theme and hooks of roompaint2.js (floor, walls with copper pipes,
// wires and their terminals, Tesla coils and lamp mounds, stairs), paintSprites() the plates and glows; createElekiChamber()
// runs the game in a host element: keyboard, gamepad and touch pad input, animation, sounds, camera. lroom.js starts it with
// { room: { rows, wires } } and adds ELEKI_CSS.

import { parse, newState, tryMove, look, refusal, isOpen, isLit, restartState, DIRS } from './elekirules.js';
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
// The electric theme's colours and painting hooks (floor, rim, spike, mound). Room layout in pixels: tiles of TILE, margins around
// the plan (the top one shows the back wall), the front face of a wall (the bottom FACE_HEIGHT pixels of a wall tile with floor
// below it). A pulse runs along a wire at PULSE_SPEED px per ms (taking 180–520 ms); a plate lights up over LIGHT_ON_MS and goes
// dark over LIGHT_OFF_MS; a start-over fades out over RESTART_FADE_MS.
const THEME = THEMES2.electric,
  HOOKS = ROOMS2.electric,
  TILE = 24,
  MARGIN_X = 16,
  MARGIN_TOP = 34,
  MARGIN_BOTTOM = 2,
  ORIGIN_X = MARGIN_X,
  ORIGIN_Y = MARGIN_TOP,
  FACE_HEIGHT = 10,
  FACE_TOP = TILE - FACE_HEIGHT,
  WALK_MS = 165,
  PULSE_SPEED = 0.3,
  RESTART_FADE_MS = 340,
  LIGHT_ON_MS = 170,
  LIGHT_OFF_MS = 300,
  // The dark frame round the open back door, and the light behind it.
  OUTLINE = [5, 6, 10],
  GOLD = [255, 214, 96],
  BRIGHT = [255, 246, 196],
  // Copper and brass ramps (dark to light), the white core of lightning, and lamp light.
  COPPER = THEME.copper,
  BRASS = THEME.brass,
  ARC_CORE = THEME.arcCore,
  LAMP = THEME.lamp,
  // A plate's face, dark (steel) and lit (gold), dark to light.
  STEEL_RAMP = [
    [34, 37, 46],
    [46, 50, 60],
    [58, 62, 74],
    [72, 77, 90],
    [92, 98, 112],
  ],
  GOLD_RAMP = [
    [150, 118, 40],
    [196, 160, 58],
    [232, 200, 92],
    [250, 228, 140],
  ],
  // A wire's terminal sits TERMINAL_GAP + 1 px from its plate's centre, on the side the wire comes in.
  TERMINAL_GAP = 9,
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
/** Calls plot(x, y) for each pixel of the line from (x, y) to (endX, endY), rounded to whole pixels (Bresenham). */
function traceLine(x, y, endX, endY, plot) {
  ((x = Math.round(x)), (y = Math.round(y)), (endX = Math.round(endX)), (endY = Math.round(endY)));
  const dx = Math.abs(endX - x),
    dy = -Math.abs(endY - y),
    stepX = x < endX ? 1 : -1,
    stepY = y < endY ? 1 : -1;
  let error = dx + dy;
  for (; plot(x, y), !(x === endX && y === endY);) {
    const doubleError = 2 * error;
    (doubleError >= dy && ((error += dy), (x += stepX)), doubleError <= dx && ((error += dx), (y += stepY)));
  }
}
/**
 * One lightning arc from one point to another ([x, y]) as a canvas: a jagged line of 8 segments (midpoint displacement) that bows
 * up in the middle by sag × its length, half the time (when over 8 px long) with a 2–4 px fork, drawn with a 3 px glow of
 * THEME.arc at glowAlpha and a 1 px core of ARC_CORE. The same seed gives the same arc.
 * @returns {{c: HTMLCanvasElement, x: number, y: number}} the canvas and where to draw it
 */
function makeArc(from, to, seed, sag = 0.08, glowAlpha = 0.3) {
  const random = rng(seed),
    segments = 8,
    length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1,
    normalX = -(to[1] - from[1]) / length,
    normalY = (to[0] - from[0]) / length,
    offsets = new Array(segments + 1).fill(0);
  for (let span = segments; span > 1; span >>= 1)
    for (let i = span / 2; i < segments; i += span)
      offsets[i] = (offsets[i - span / 2] + offsets[i + span / 2]) / 2 + ((random.range(-1, 1) * length * 0.09 * span) / segments) * 2;
  const points = [];
  for (let i = 0; i <= segments; i++) {
    const along = i / segments;
    points.push([
      from[0] + (to[0] - from[0]) * along + normalX * offsets[i],
      from[1] + (to[1] - from[1]) * along + normalY * offsets[i] - Math.sin(along * Math.PI) * length * sag,
    ]);
  }
  const lines = [];
  for (let i = 0; i < segments; i++) lines.push([points[i], points[i + 1]]);
  if (length > 8 && random.chance(0.5)) {
    const forkIndex = random.int(2, segments - 2),
      [forkX, forkY] = points[forkIndex],
      angle = random.range(0, Math.PI * 2),
      branchLength = random.range(2, 4);
    lines.push([
      [forkX, forkY],
      [forkX + Math.cos(angle) * branchLength, forkY + Math.sin(angle) * branchLength],
    ]);
  }
  let minX = 1e9,
    minY = 1e9,
    maxX = -1e9,
    maxY = -1e9;
  for (const line of lines)
    for (const [x, y] of line)
      ((minX = Math.min(minX, x)), (minY = Math.min(minY, y)), (maxX = Math.max(maxX, x)), (maxY = Math.max(maxY, y)));
  ((minX = Math.floor(minX) - 2), (minY = Math.floor(minY) - 2));
  const canvas = makeCanvas(Math.ceil(maxX) - minX + 4, Math.ceil(maxY) - minY + 4),
    ctx = canvas.getContext('2d');
  ctx.fillStyle = `rgba(${THEME.arc},${glowAlpha})`;
  for (const [start, end] of lines)
    traceLine(start[0] - minX, start[1] - minY, end[0] - minX, end[1] - minY, (x, y) => ctx.fillRect(x - 1, y - 1, 3, 3));
  ctx.fillStyle = rgba(ARC_CORE);
  for (const [start, end] of lines)
    traceLine(start[0] - minX, start[1] - minY, end[0] - minX, end[1] - minY, (x, y) => ctx.fillRect(x, y, 1, 1));
  return {
    c: canvas,
    x: minX,
    y: minY,
  };
}
/**
 * Lays the room's wires (room.links) out on the tile grid, in order. Each takes the cheapest path from its first plate to its
 * second (Dijkstra over tile and heading): it keeps off other plates and the border tiles, and a wall tile, a tile other wires
 * already use, crossing a wire and turning all cost more. Wires that share a tile, or leave a plate on the same side, get
 * different lanes (shifted 0, -5 or 5 px).
 * @returns {object[]} per wire: a, b and two (from the link), tiles (the path), lane, corners and pts (its pixel path: the turns,
 *   and every pixel), len (pts.length - 1), endA and endB (its terminals at plate a and b: x, y, and dx, dy pointing into the plate)
 */
function routeWires(room) {
  // usage counts the wires on each tile; axes has bit 1 when one runs across it, bit 2 when one runs up-down.
  const { W: width, H: height, N: tileCount } = room,
    usage = new Float32Array(tileCount),
    axes = new Uint8Array(tileCount),
    tileSteps = [-width, width, -1, 1],
    isInner = (tile) => {
      const column = tile % width,
        row = Math.floor(tile / width);
      return column > 0 && row > 0 && column < width - 1 && row < height - 1;
    },
    routes = room.links.map((link) => {
      // A search state is tile * 4 + the direction it was entered by; the first plate starts in all four.
      const from = room.cell[link.a],
        to = room.cell[link.b],
        stateCount = tileCount * 4,
        cost = new Float64Array(stateCount).fill(1 / 0),
        previous = new Int32Array(stateCount).fill(-1),
        settled = new Uint8Array(stateCount);
      for (let dir = 0; dir < 4; dir++) cost[from * 4 + dir] = 0;
      let goal = -1;
      for (;;) {
        let best = -1,
          bestCost = 1 / 0;
        for (let candidate = 0; candidate < stateCount; candidate++)
          !settled[candidate] && cost[candidate] < bestCost && ((bestCost = cost[candidate]), (best = candidate));
        if (best < 0) break;
        settled[best] = 1;
        const tile = best >> 2,
          heading = best & 3;
        if (tile === to) {
          goal = best;
          break;
        }
        for (let dir = 0; dir < 4; dir++) {
          if ((dir === 2 && tile % width === 0) || (dir === 3 && tile % width === width - 1)) continue;
          const next = tile + tileSteps[dir];
          if (next < 0 || next >= tileCount || (next !== to && (room.pidx[next] >= 0 || !isInner(next)))) continue;
          // A step costs 1 on floor and 3.2 on wall, + 1.4 per wire already there, + 1.2 to cross a wire running the other way
          // (just 1 onto the second plate), and + 0.7 to turn (except on the first step).
          const axis = dir < 2 ? 2 : 1;
          let stepCost = next === to ? 1 : (room.wall[next] ? 3.2 : 1) + usage[next] * 1.4 + (axes[next] && !(axes[next] & axis) ? 1.2 : 0);
          tile !== from && dir !== heading && (stepCost += 0.7);
          const nextState = next * 4 + dir;
          cost[best] + stepCost < cost[nextState] && ((cost[nextState] = cost[best] + stepCost), (previous[nextState] = best));
        }
      }
      const path = [];
      for (let state = goal; state >= 0; state = previous[state]) path.push(state >> 2);
      path.reverse();
      // Marks the tiles between the plates as used, and which way the wire runs through them.
      for (let i = 1; i < path.length - 1; i++)
        (usage[path[i]]++,
          (axes[path[i]] |= (Math.abs(path[i + 1] - path[i]) === 1 ? 1 : 2) | (Math.abs(path[i] - path[i - 1]) === 1 ? 1 : 2)));
      return {
        a: link.a,
        b: link.b,
        two: link.two,
        tiles: path,
      };
    }),
    lanes = [0, -5, 5];
  // A wire takes the first lane not used by an earlier wire it meets (one sharing a tile between the plates, or an end: the same
  // plate left on the same side), else the lane those wires use least.
  routes.forEach((route, index) => {
    const innerTiles = new Set(route.tiles.slice(1, -1)),
      endKeys = new Set([
        route.tiles[0] * 8 + (route.tiles[1] - route.tiles[0] + width + 2),
        route.tiles.at(-1) * 8 + (route.tiles.at(-2) - route.tiles.at(-1) + width + 2),
      ]),
      takenLanes = routes
        .slice(0, index)
        .filter(
          (other) =>
            other.tiles.slice(1, -1).some((tile) => innerTiles.has(tile)) ||
            [
              other.tiles[0] * 8 + (other.tiles[1] - other.tiles[0] + width + 2),
              other.tiles.at(-1) * 8 + (other.tiles.at(-2) - other.tiles.at(-1) + width + 2),
            ].some((key) => endKeys.has(key)),
        )
        .map((other) => other.lane);
    route.lane =
      lanes.find((lane) => !takenLanes.includes(lane)) ??
      lanes.reduce(
        (best, lane) =>
          takenLanes.filter((taken) => taken === lane).length < takenLanes.filter((taken) => taken === best).length ? lane : best,
        0,
      );
  });
  // The pixel path: tile centres shifted by the lane (on both axes), kept where the wire turns, then every pixel between them.
  for (const route of routes) {
    const points = route.tiles.map((tile) => [
        ORIGIN_X + (tile % width) * TILE + 12 + route.lane,
        ORIGIN_Y + Math.floor(tile / width) * TILE + 12 + route.lane,
      ]),
      corners = points.filter(
        (point, i) => i === 0 || i === points.length - 1 || (points[i - 1][0] === point[0]) != (point[0] === points[i + 1][0]),
      );
    ((route.corners = corners), (route.pts = []));
    for (let i = 0; i < corners.length - 1; i++) {
      const [x0, y0] = corners[i],
        [x1, y1] = corners[i + 1],
        length = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
      for (let step = 0; step < length; step++) route.pts.push([x0 + Math.sign(x1 - x0) * step, y0 + Math.sign(y1 - y0) * step]);
    }
    route.pts.push(corners.at(-1));
    // The terminal at a wire end: on the wire, TERMINAL_GAP + 1 px from the plate's centre.
    const terminalAt = (end, next) => {
      const dx = Math.sign(end[0] - next[0]),
        dy = Math.sign(end[1] - next[1]),
        center = [end[0] - route.lane, end[1] - route.lane];
      return {
        x: dx ? center[0] - dx * (TERMINAL_GAP + 1) : end[0],
        y: dy ? center[1] - dy * (TERMINAL_GAP + 1) : end[1],
        dx: dx,
        dy: dy,
      };
    };
    ((route.endA = terminalAt(corners[0], corners[1])),
      (route.endB = terminalAt(corners.at(-1), corners.at(-2))),
      (route.len = route.pts.length - 1));
  }
  return routes;
}
/**
 * Paints the room once. An exit in the top row becomes a door in the back wall (door, see paintBackDoor); stairs lead down from
 * the start when it is in the bottom row or the tile below it is wall (entrance). The wires (routes) are painted as copper cables
 * on top, and their terminals on a layer of their own. One or two light shafts fall on the most open tiles. Returns the picture
 * (canvas, W, H) and what createElekiChamber animates: shafts, beams, the ornament dots and their glow, lightAt(x, y) (0.74–1.2),
 * the back door, the floor line under the back wall (footY) and its top (backTop), terms (the terminals), lamps (on the mounds),
 * knobs (the Tesla coil tops) and arcs (pairs of coils that arc).
 */
function paintRoom(room, rows, routes) {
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
  // The entrance stairs: from halfway down the start tile when it is in the bottom row, else down into the wall tile below it.
  const startCol = room.start % room.W,
    startRow = Math.floor(room.start / room.W),
    entrance =
      startRow === room.H - 1
        ? {
            x: ORIGIN_X + startCol * TILE,
            y: ORIGIN_Y + startRow * TILE + 13,
            own: true,
          }
        : isWall(startCol, startRow + 1)
          ? {
              x: ORIGIN_X + startCol * TILE,
              y: ORIGIN_Y + (startRow + 1) * TILE,
              own: false,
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
  // Areas kept free of decor (round the back door and the entrance stairs); decor also keeps off wall tiles with a wire.
  // openTiles are candidate shaft tiles, scored by their open neighbours (more in the top half and near the middle column, less
  // on a plate).
  const keepClear = [
      door && [door.x0 - 10, door.y0 - 6, door.x0 + door.w + 10, door.y1 + 4],
      entrance && [entrance.x - 8, entrance.y - 10, entrance.x + TILE + 8, height],
    ].filter(Boolean),
    isKept = (px, py) => keepClear.some(([left, top, right, bottom]) => px >= left && px <= right && py >= top && py <= bottom),
    wireTiles = new Set(routes.flatMap((route) => route.tiles)),
    openTiles = [];
  for (let ty = 0; ty < room.H; ty++)
    for (let tx = 0; tx < room.W; tx++)
      if (!isWall(tx, ty)) {
        let open = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) isWall(tx + dx, ty + dy) || open++;
        openTiles.push({
          tx: tx,
          ty: ty,
          n: open + (ty < room.H / 2 ? 0.5 : 0) - Math.abs(tx - room.W / 2) * 0.05 - (room.pidx[ty * room.W + tx] >= 0 ? 2 : 0),
        });
      }
  // The shafts: the best scored tile, then the open tile (score 7 or more) farthest from it, if it is at least 4 tiles away.
  const shaftTiles = [];
  {
    const best = openTiles.reduce((a, b) => (b.n > a.n ? b : a), openTiles[0]);
    best && shaftTiles.push(best);
    let farthest = null,
      farthestGap = -1;
    for (const tile of openTiles) {
      if (tile.n < 7) continue;
      const gap = Math.hypot(shaftTiles[0].tx - tile.tx, shaftTiles[0].ty - tile.ty);
      gap > farthestGap && ((farthestGap = gap), (farthest = tile));
    }
    farthest && farthestGap >= 4 && shaftTiles.push(farthest);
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
        a: (i ? 0.8 : 1) * 0.75,
      };
    }),
    // How lit a pixel is by the shafts (0–0.75).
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
    // Upright pipes on the back wall: 4 px wide every pipeSpacing px, more than 82 px from the middle and 20 px from the door.
    midX = Math.round(width / 2),
    pipeSpacing = 52,
    isPipeColumn = (px) => Math.abs(px - midX) > 82 && (!door || Math.abs(px - door.cx) > 20) && wrap(px + 17, pipeSpacing) <= 3,
    // A wall face or the back wall at a pixel: rock strata (wider on the back wall), diagonal marks, dark at the top of the back wall.
    // On the back wall (below 86% of its height) the upright pipes with brass collars every 11 px, and elsewhere (more than
    // 78 px from the middle and 16 px from the door) a level copper pipe at 34% of the height; both fade into the dark above 60%.
    wallColor = (px, py, depth, faceHeight, back) => {
      const share = depth / faceHeight,
        band = back ? 6 : 4,
        layer = depth + (valueNoise(px, 0, 31, 9) - 0.5) * (back ? 9 : 3) + (valueNoise(px, 0, 9, 10) - 0.5) * 2.4,
        stratum = Math.floor(layer / band),
        inBand = layer - stratum * band;
      let shade = back ? 0.64 - share * 0.6 : 0.6 - share * 0.22;
      ((shade += (hash(stratum, 0, 35) - 0.5) * 0.22 + (fbm(px * 1.5, py * 3, 36) - 0.5) * 0.18),
        inBand > band - 1.1 ? (shade += 0.12) : inBand < 0.9 && (shade -= 0.15),
        wrap(px + depth, 4) === 0 && hash(Math.floor((px - depth) / 5), stratum, 37) < 0.55 && (shade -= 0.07));
      let color = ramp(THEME.wall, dither(clamp01(shade), 7, px, py) * 0.999);
      if (
        (inBand > band - 1.1 && hash(px >> 1, stratum, 87) < 0.5 && (color = mix(color, THEME.lip, back ? 0.22 * (1 - share) : 0.28)),
        back && share < 0.86 && depth > 1)
      ) {
        const fadeTop = (base) => (share > 0.6 ? mix(base, THEME.dark, clamp01((share - 0.6) / 0.24)) : base),
          pipeRow = Math.round(faceHeight * 0.34);
        if (isPipeColumn(px)) {
          const pipeColumn = wrap(px + 17, pipeSpacing);
          ((color =
            wrap(depth, 11) === 5 ? (pipeColumn === 1 ? BRASS[2] : BRASS[1]) : [COPPER[1], COPPER[3], COPPER[2], COPPER[0]][pipeColumn]),
            (color = fadeTop(color)));
        } else
          Math.abs(px - midX) > 78 &&
            (!door || Math.abs(px - door.cx) > 16) &&
            depth >= pipeRow - 1 &&
            depth <= pipeRow + 2 &&
            (color = fadeTop([COPPER[0], COPPER[1], COPPER[3], COPPER[0]][depth - pipeRow + 1]));
      }
      return (
        depth <= (back ? 2 : 1) && (color = mix(THEME.wall[1], THEME.crevice, 0.4)),
        back && share > 0.78 && (color = mix(color, THEME.dark, clamp01((share - 0.78) / 0.22))),
        !back && depth === faceHeight && (color = mix(color, THEME.lip, 0.55)),
        color
      );
    },
    // The pixel passed to HOOKS.floor: x, y (its position) and X, Y (for dithering) are both the room pixel; p is its distance from
    // a path's edge, which this room has none of, so it is set to pick the look (see below).
    floorPixel = {
      T: THEME,
      x: 0,
      y: 0,
      X: 0,
      Y: 0,
      p: 2,
    };
  // The base picture: the floor (worn patches, specks, flagstones with copper seams near the walls, tile seams, light under the
  // shafts, darker along the walls), wall faces, and the tops of walls (rock strata with the theme's copper seams, a lip along
  // their edges).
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
          floorTone = clamp01(fbm(x * 0.7, y * 0.7, 11) * 1.15 - 0.1);
        color = ramp(THEME.floor, dither(floorTone, 4, x, y) * 0.999);
        const wear = valueNoise(x, y, 30, 37) * 0.75 + valueNoise(x, y, 10, 38) * 0.25;
        wear > 0.62 && (color = mix(color, THEME.worn, 0.45 * dither(clamp01((wear - 0.62) / 0.16), 3, x, y)));
        const speck = hash(x, y, 30);
        (speck < 0.035 ? (color = scaleColor(color, 0.88)) : speck > 0.975 && (color = mix(color, THEME.grain, 0.5)),
          (floorPixel.x = x),
          (floorPixel.y = y),
          (floorPixel.X = x),
          (floorPixel.Y = y),
          (floorPixel.p = 2));
        // The flagstones as 2 px from a path (no copper) and as 10 px from one (copper seams in patches); the seams are kept only
        // within 9 px of a wall, darkened. Then lines along the tile grid.
        const plainColor = HOOKS.floor(color, floorPixel);
        floorPixel.p = 10;
        const seamColor = HOOKS.floor(color, floorPixel);
        ((color = plainColor),
          (seamColor[0] !== plainColor[0] || seamColor[1] !== plainColor[1]) &&
            edge < 9 &&
            (color = mix(plainColor, mix(seamColor, THEME.crevice, 0.35), 0.75)),
          (xInTile === 0 || yInTile === 0) && (color = scaleColor(color, 0.94)));
        const light = shaftLight(x, y) + (valueNoise(x, y, 6, 47) - 0.5) * 0.08;
        if (light > 0) {
          const level = light > 0.5 ? 1 : light > 0.22 ? 0.62 : 0.3;
          color = addColor(scaleColor(color, 1 + 0.06 * level), THEME.warm, level * 0.8);
        }
        ((color = mix(color, THEME.wall[1], 0.55 * dither(clamp01(Math.exp(-edge / 8) * 1.1 - 0.06), 5, x, y))),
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
          (color = mix(
            color,
            HOOKS.rim(color, {
              T: THEME,
              Xv: x,
              Yv: y,
              lc: inBand,
              bi: stratum,
              near: depthShade,
            }),
            0.4,
          )),
          (y + 1 < height ? kinds[index + width] : ROCK) === FACE
            ? (color = mix(color, THEME.lip, 0.7))
            : y + 2 < height && kinds[index + 2 * width] === FACE
              ? (color = mix(color, THEME.lip, 0.3))
              : edge < 1.6 &&
                (color =
                  (y > 0 && kinds[index - width] === FLOOR) ||
                  (x > 0 && kinds[index - 1] === FLOOR) ||
                  (y > 0 && x > 0 && kinds[index - width - 1] === FLOOR && kinds[index + 1] !== FLOOR && kinds[index + width] !== FLOOR)
                    ? THEME.lip
                    : THEME.wall[1]));
        const light = shaftLight(x, y);
        light > -0.4 && (color = addColor(color, THEME.warm, clamp01(light + 0.4) * 0.35 * depthShade));
      }
      setPixel(x, y, quantize(color));
    }
  // The wires, as cables 5 px wide with a dark edge, coloured by each pixel's Chebyshev distance (cheb) to the nearest straight
  // run; the top or left side (litSide) is lighter. A two-way wire has a dark groove down the middle and brass studs every 6 px;
  // a one-way wire has a bright middle and brass chevrons every 16 px pointing from plate a to plate b (none within 14 px of the
  // ends). Studs and chevrons keep off the corners.
  for (const route of routes) {
    const segments = [];
    let wireLength = 0;
    for (let i = 0; i < route.corners.length - 1; i++) {
      const [x0, y0] = route.corners[i],
        [x1, y1] = route.corners[i + 1],
        segmentLength = Math.abs(x1 - x0) + Math.abs(y1 - y0);
      (segments.push({
        x0: x0,
        y0: y0,
        x1: x1,
        y1: y1,
        h: y0 === y1,
        s0: wireLength,
        n: segmentLength,
        dir: Math.sign(x1 - x0 + y1 - y0),
      }),
        (wireLength += segmentLength));
    }
    let minX = 1e9,
      minY = 1e9,
      maxX = -1e9,
      maxY = -1e9;
    for (const [x, y] of route.corners)
      ((minX = Math.min(minX, x)), (minY = Math.min(minY, y)), (maxX = Math.max(maxX, x)), (maxY = Math.max(maxY, y)));
    const totalLength = wireLength;
    for (let y = minY - 4; y <= maxY + 4; y++)
      for (let x = minX - 4; x <= maxX + 4; x++) {
        let nearest = null;
        for (const segment of segments) {
          const low = segment.h ? Math.min(segment.x0, segment.x1) : Math.min(segment.y0, segment.y1),
            high = segment.h ? Math.max(segment.x0, segment.x1) : Math.max(segment.y0, segment.y1),
            coord = segment.h ? x : y,
            offset = segment.h ? y - segment.y0 : x - segment.x0,
            beyond = Math.max(low - coord, 0, coord - high),
            distance = Math.max(beyond, Math.abs(offset));
          if (distance > 3) continue;
          const position = segment.s0 + Math.abs(Math.max(low, Math.min(high, coord)) - (segment.h ? segment.x0 : segment.y0));
          (!nearest || distance < nearest.cheb) &&
            (nearest = {
              cheb: distance,
              perp: offset,
              s: position,
              g: segment,
              inner: Math.min(position - segment.s0, segment.s0 + segment.n - position),
            });
        }
        if (!nearest) continue;
        const { cheb: cheb, perp: perp, s: alongWire, g: nearestSegment } = nearest,
          litSide = perp < 0;
        let color;
        if (cheb === 3) color = mix(getPixel(x, y), THEME.crevice, 0.55);
        else if (route.two)
          ((color =
            cheb === 0
              ? mix(THEME.crevice, COPPER[0], 0.5)
              : cheb === 1
                ? litSide
                  ? COPPER[3]
                  : COPPER[2]
                : litSide
                  ? COPPER[1]
                  : COPPER[0]),
            cheb <= 1 && wrap(alongWire, 6) === 0 && nearest.inner >= 2 && (color = cheb === 0 ? BRASS[1] : BRASS[2]));
        else {
          color = cheb === 0 ? COPPER[2] : cheb === 1 ? (litSide ? COPPER[3] : COPPER[1]) : COPPER[0];
          const chevron = wrap(alongWire - 4, 16) - 8,
            offAxis = Math.abs(perp);
          nearest.inner >= 4 &&
            alongWire > 14 &&
            alongWire < totalLength - 14 &&
            offAxis <= 2 &&
            (chevron + offAxis === 1
              ? (color = BRASS[2])
              : chevron + offAxis === 0
                ? (color = BRASS[1])
                : chevron + offAxis === -1 && (color = COPPER[0]));
        }
        setPixel(x, y, quantize(color));
      }
  }
  // The entrance stairs, fading to dark.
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
          setPixel(x, y, dx === 2 || dx === TILE - 3 ? THEME.crevice : scaleColor(getPixel(x, y), 0.7));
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
  // The ornament panel on the back wall (its dot positions light up when the back door opens), then on wall tiles that border
  // open ones (not those with a wire) Tesla coils and lamp mounds (HOOKS.spike and HOOKS.mound), drawn from the back to the front.
  const painter = {
      set: setPixel,
      get: getPixel,
      T: THEME,
      ox: 0,
      oy: 0,
    },
    dots = paintDotPanel(
      painter,
      midX,
      ORIGIN_Y + 6,
      (px, py) => px >= 0 && py >= 0 && px < width && py < height && kinds[py * width + px] === BACK,
      [ornamentLine(ORNAMENT[0])],
    ),
    decor = [];
  for (let ty = 1; ty < room.H; ty++)
    for (let tx = 0; tx < room.W; tx++) {
      if (!isWall(tx, ty) || wireTiles.has(ty * room.W + tx)) continue;
      let open = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) isWall(tx + dx, ty + dy) || open++;
      if (!open) continue;
      const hasFace = !isWall(tx, ty + 1) && ty + 1 < room.H,
        openAbove = !isWall(tx, ty - 1),
        roll = hash(tx, ty, 90),
        seed = Math.round(hash(tx, ty, 91) * 1e3),
        x = ORIGIN_X + tx * TILE + 12 + Math.round((hash(tx, ty, 92) - 0.5) * 6),
        y = ORIGIN_Y + ty * TILE + (hasFace ? FACE_TOP - 2 : TILE - 4);
      if (ORIGIN_Y + ty * TILE < footY[ORIGIN_X + tx * TILE + 12] - 2 || isKept(x, y)) continue;
      // 24% of these tiles get a Tesla coil (16–25 px tall, less where there is no room, none under 9 px), 14% a lamp mound.
      const space = y - (ORIGIN_Y + ty * TILE) + (openAbove ? 3 : 14);
      if (roll < 0.24) {
        const spikeHeight = Math.min(space, Math.round((13 + 8 * hash(seed, 2, 8)) * 1.2)),
          spikeWidth = (4 + 2 * hash(seed, 3, 8)) * 1.2;
        spikeHeight >= 9 &&
          decor.push({
            kind: 'spike',
            x: x,
            y: y,
            h: spikeHeight,
            w: spikeWidth,
            n: seed,
          });
      } else if (roll < 0.38) {
        const radius = 5 + Math.round(2 * hash(seed, 4, 8));
        decor.push({
          kind: 'mound',
          x: x,
          y: y,
          rw: radius,
          rh: Math.min(Math.round(radius * 0.7), Math.floor(space / 2)),
          n: seed,
        });
      }
    }
  decor.sort((a, b) => a.y - b.y);
  for (const item of decor) (item.kind === 'spike' ? HOOKS.spike : HOOKS.mound)(painter, item);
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
  // Two beams per shaft (drawn shifted in time); the lamps on the mounds and the coil tops the hooks stored. Arcs pair coil tops
  // 16–90 px apart, nearest first, each coil in one arc at most, 4 arcs at most; each has 3 drawings to flicker between, a period
  // P (200–359 ticks) and a phase ph.
  const beams = shafts.map((shaft) => [makeBeam(THEME, shaft, 0), makeBeam(THEME, shaft, 7)]),
    lamps = decor.filter((item) => item.lamp).map((item) => item.lamp),
    knobs = decor.filter((item) => item.top).map((item) => item.top),
    arcs = [];
  {
    const paired = new Map(),
      pairs = [];
    for (let i = 0; i < knobs.length; i++)
      for (let j = i + 1; j < knobs.length; j++) {
        const distance = Math.hypot(knobs[i][0] - knobs[j][0], knobs[i][1] - knobs[j][1]);
        distance > 16 && distance < 90 && pairs.push([distance, i, j]);
      }
    pairs.sort((first, second) => first[0] - second[0]);
    for (const [, i, j] of pairs)
      (paired.get(i) || 0) > 0 ||
        (paired.get(j) || 0) > 0 ||
        arcs.length >= 4 ||
        (paired.set(i, 1),
        paired.set(j, 1),
        arcs.push({
          A: knobs[i],
          B: knobs[j],
          v: [0, 1, 2].map((variant) => makeArc(knobs[i], knobs[j], 9100 + i * 31 + j * 7 + variant * 101, 0.1)),
          P: 200 + ((i * 53 + j * 29) % 160),
          ph: (i * 97) % 300,
        }));
  }
  // How much light reaches a point (0.74–1.2): more in a shaft, less close to a wall. The walker is tinted by it.
  const lightAt = (px, py) => {
    ((px = Math.max(0, Math.min(width - 1, Math.round(px)))), (py = Math.max(0, Math.min(height - 1, Math.round(py)))));
    const index = py * width + px,
      distance = kinds[index] === FLOOR ? edgeDistance[index] : 0;
    return Math.max(0.74, Math.min(1.2, 1 + 0.16 * Math.max(0, shaftLight(px, py)) - 0.28 * Math.exp(-distance / 8)));
  };
  door && paintBackDoor(door, image, width, height, kinds, FLOOR);
  // The wire terminals, drawn over the plates: a round brass stud 5 px across at each end of a two-way wire and at the start of
  // a one-way wire, and a brass arrow head pointing into the plate at its end.
  const terminals = makeCanvas(width, height);
  {
    const ctx = terminals.getContext('2d'),
      plot = (x, y, color) => {
        ((ctx.fillStyle = rgba(color)), ctx.fillRect(x, y, 1, 1));
      },
      paintTerminal = (end) => {
        const x = Math.round(end.x),
          y = Math.round(end.y);
        for (let dy = -2; dy <= 2; dy++)
          for (let dx = -2; dx <= 2; dx++) {
            const distSq = dx * dx + dy * dy;
            distSq > 5 || plot(x + dx, y + dy, distSq >= 4 ? THEME.dark : distSq === 0 ? THEME.dotLo : dx + dy < 0 ? BRASS[2] : BRASS[0]);
          }
      },
      paintArrow = (end) => {
        const x = Math.round(end.x),
          y = Math.round(end.y),
          inHead = (along, across) => along >= -1 && along <= 2 && Math.abs(across) <= 2 - along,
          toPixel = (along, across) => (end.dx ? [x + end.dx * along, y + across] : [x + across, y + end.dy * along]);
        for (let along = -2; along <= 3; along++)
          for (let across = -4; across <= 4; across++) {
            const inside = inHead(along, across),
              outline =
                !inside &&
                (inHead(along + 1, across) || inHead(along - 1, across) || inHead(along, across + 1) || inHead(along, across - 1));
            if (!inside && !outline) continue;
            const [px, py] = toPixel(along, across);
            plot(
              px,
              py,
              outline
                ? THEME.dark
                : Math.abs(across) === 2 - along
                  ? across <= 0
                    ? BRASS[2]
                    : BRASS[0]
                  : along === 2
                    ? ARC_CORE
                    : BRASS[1],
            );
          }
      };
    for (const route of routes) (paintTerminal(route.endA), route.two ? paintTerminal(route.endB) : paintArrow(route.endB));
  }
  return {
    canvas: canvas,
    W: width,
    H: height,
    shafts: shafts,
    beams: beams,
    dotGlow: dotGlow,
    dots: dots,
    lightAt: lightAt,
    door: door,
    footY: footY,
    backTop: backTop,
    terms: terminals,
    lamps: lamps,
    knobs: knobs,
    arcs: arcs,
  };
}
/**
 * Adds the back door's pictures to door: slab (the closed door, cut from the room picture) and slabCut (with lit edges, drawn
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
      let color = stepRow === 4 ? THEME.lip : stepRow === 3 ? THEME.floor[3] : stepRow === 0 ? THEME.wall[2] : THEME.floor[1];
      return (
        (color = mix(scaleColor(color, 0.55 + 0.45 * bright), GOLD, dither(clamp01(near * 0.9 - 0.15), 4, x, y) * 0.5)),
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
 * A plate (24 × 24), dark or lit: a steel face (gold when lit) with diagonal lines, a bevelled frame, a rivet near each corner,
 * short marks on the middle row and column, and a round lamp with a rim in the middle (glowing when lit).
 */
function paintPlate(lit) {
  return paintCanvas(TILE, TILE, (x, y) => {
    if (x < 2 || y < 2 || x > 21 || y > 21) return null;
    // The dark gap round the plate, warmed by the light when lit.
    if (x === 2 || y === 2 || x === 21 || y === 21) return lit ? mix(THEME.crevice, LAMP, 0.3) : THEME.crevice;
    const radius = Math.hypot(x - 11.5, y - 11.5),
      plateRamp = lit ? GOLD_RAMP : STEEL_RAMP;
    // The lamp: its rim (lighter at the top left), then the bulb.
    if (radius < 4.6)
      return radius >= 3.4
        ? lit
          ? x + y < 23
            ? BRIGHT
            : GOLD_RAMP[2]
          : x + y < 23
            ? BRASS[1]
            : BRASS[0]
        : lit
          ? radius < 1.8
            ? ARC_CORE
            : radius < 2.6
              ? BRIGHT
              : LAMP
          : radius < 1.3
            ? [92, 70, 30]
            : THEME.dotLo;
    // 2 × 2 rivets near the corners, each with a dark pixel diagonally below and right of it.
    for (const [cornerX, cornerY] of [
      [5, 5],
      [17, 5],
      [5, 17],
      [17, 17],
    ]) {
      const dx = x - cornerX,
        dy = y - cornerY;
      if (dx >= 0 && dx <= 1 && dy >= 0 && dy <= 1)
        return dx + dy === 0 ? (lit ? BRIGHT : BRASS[2]) : dx + dy === 2 ? (lit ? GOLD_RAMP[0] : BRASS[0]) : lit ? GOLD_RAMP[3] : BRASS[1];
      if (dx === 2 && dy === 2) return lit ? GOLD_RAMP[0] : STEEL_RAMP[0];
    }
    // The bevel (light top and left, dark bottom and right), the marks 6–9 px from the centre, then the face, darker towards
    // the bottom right.
    if (x === 3 || y === 3) return lit ? BRIGHT : STEEL_RAMP[4];
    if (x === 20 || y === 20) return lit ? GOLD_RAMP[0] : STEEL_RAMP[0];
    if (x === 4 || y === 4) return lit ? GOLD_RAMP[3] : STEEL_RAMP[3];
    if ((Math.abs(x - 11.5) < 1 && radius > 6 && radius < 9) || (Math.abs(y - 11.5) < 1 && radius > 6 && radius < 9))
      return lit ? GOLD_RAMP[3] : STEEL_RAMP[0];
    let shade = 0.45 + (hash(x, y, 160) - 0.5) * 0.25 + (wrap(x + y, 4) === 0 ? -0.15 : 0) - (x + y - 23) * 0.012;
    return ramp(plateRamp, clamp01(shade) * 0.999);
  });
}
/**
 * The sprites: dark and lit (the plate), glow(radius, color, alpha) (a dithered round glow), hum (a lit plate's glow), pulse (a
 * pulse on a wire), knob (a coil top's glow), exitGlow, crackle[plate] (6 small arcs from 3 px off the plate's centre out to 9–13
 * px, in tile pixels) and shadow[size] (the walker's shadow).
 */
function paintSprites(room) {
  const sprites = {};
  return (
    (sprites.dark = paintPlate(false)),
    (sprites.lit = paintPlate(true)),
    (sprites.glow = (radius, color, alpha = 1) =>
      paintCanvas(radius * 2, radius * 2, (x, y) => {
        const distance = Math.hypot(x - radius + 0.5, y - radius + 0.5) / radius;
        if (distance >= 1) return null;
        const level = Math.floor((1 - distance) * (1 - distance) * 6 + bayer(x, y)) / 6;
        return level > 0 ? [...color, level * 255 * alpha] : null;
      })),
    (sprites.hum = sprites.glow(22, [255, 214, 72])),
    (sprites.pulse = sprites.glow(7, [255, 226, 110])),
    (sprites.knob = sprites.glow(7, [255, 236, 120])),
    (sprites.exitGlow = sprites.glow(26, [255, 200, 110])),
    (sprites.crackle = room.cell.map((cell, plate) =>
      Array.from(
        {
          length: 6,
        },
        (_, i) => {
          const random = rng(plate * 131 + i * 17 + 5),
            angle = random.range(0, Math.PI * 2),
            reach = random.range(9, 13);
          return makeArc(
            [12 + Math.cos(angle) * 3, 12 + Math.sin(angle) * 3],
            [12 + Math.cos(angle) * reach, 12 + Math.sin(angle) * reach],
            plate * 977 + i * 41,
            0.05,
            0.28,
          );
        },
      ),
    )),
    (sprites.shadow = [0, 1, 2, 3].map((size) => {
      const rx = 7 + 3 * size,
        ry = Math.max(3, Math.round(rx * 0.4));
      return paintCanvas(rx * 2 + 3, ry * 2 + 3, (x, y) => {
        const nx = (x - rx - 1) / (rx + 1),
          ny = (y - ry - 1) / (ry + 1),
          r2 = nx * nx + ny * ny;
        return r2 <= 0.45 ? [4, 4, 8, 120] : r2 <= 1 && bayer(x, y) < 1.15 - r2 ? [4, 4, 8, 64] : null;
      });
    })),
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
// The chamber sounds (silent until the audio context has started). zip(order) rises with the order of the pulse sent.
const SOUNDS = {
    step() {
      const ctx = audio;
      ctx && noise(ctx, 0.06, 1800, 0.05, 1, 'bandpass');
    },
    clank() {
      const ctx = audio;
      ctx && (tone(ctx, 340, 300, 0.08, 0.05, 'square'), noise(ctx, 0.05, 2600, 0.05, 2, 'bandpass'));
    },
    spark() {
      const ctx = audio;
      ctx && (noise(ctx, 0.12, 5200, 0.12, 0.8, 'highpass'), tone(ctx, 120, 118, 0.22, 0.03, 'sawtooth', 0.02));
    },
    zip(order) {
      const ctx = audio;
      ctx && tone(ctx, 900, 1500 + order * 120, 0.12, 0.014, 'square');
    },
    on() {
      const ctx = audio;
      ctx && (noise(ctx, 0.08, 4200, 0.07, 1, 'highpass'), tone(ctx, 110, 112, 0.18, 0.025, 'sawtooth'));
    },
    off() {
      const ctx = audio;
      ctx && (tone(ctx, 240, 70, 0.22, 0.03, 'sawtooth'), noise(ctx, 0.1, 1200, 0.04));
    },
    zap() {
      const ctx = audio;
      ctx &&
        (noise(ctx, 0.16, 3600, 0.16, 0.7, 'highpass'),
        tone(ctx, 92, 88, 0.2, 0.06, 'sawtooth'),
        tone(ctx, 60, 50, 0.12, 0.08, 'square', 0.02));
    },
    bump() {
      const ctx = audio;
      ctx && tone(ctx, 120, 90, 0.06, 0.12, 'square');
    },
    quake() {
      const ctx = audio;
      ctx && (noise(ctx, 1.9, 95, 0.9), tone(ctx, 50, 34, 1.7, 0.35, 'triangle'));
    },
    chime(note) {
      const ctx = audio;
      if (!ctx) return;
      const frequency = 660 * Math.pow(2, (note % 12) / 12);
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
  // The sprite sheet row for each direction (up, down, left, right), and each direction's step in x and y.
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
  ];
/**
 * Runs an electric chamber in host. options: room ({ rows, wires }, the floor plan and wiring), dex (the walker, default
 * Regieleki), touch (show the touch pad; by default on coarse pointers), endText (the end card), onLeave() and onSolved({ moves,
 * steps, presses, restarts }). The R key (when not bound to an action) and the Restart button start over with a fade; Leave
 * without onLeave restarts at once. Returns moves, state, restart(), startOver(), applyMoves(moves) (false if one fails; 'X'
 * restarts), view (the walker, and how many pulses, zaps and lit plates are shown), look(dir), routes (the wire layout by plate
 * name) and destroy().
 */
async function createElekiChamber(host, options) {
  const roomPlan = options.room,
    rows = roomPlan.rows,
    room = parse(roomPlan);
  let state = newState(room),
    moves = '';
  const routes = routeWires(room),
    sprites = paintSprites(room),
    art = paintRoom(room, rows, routes),
    walker = await loadWalker(options.dex || '0894');
  try {
    const font = new FontFace('Pixel', 'url(/assets/fonts/PressStart2P.ttf)');
    (await font.load(), document.fonts.add(font));
  } catch {}
  (host.classList.add('chamber', 'eleki'),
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
  const tileXY = (tile) => [ORIGIN_X + (tile % room.W) * TILE, ORIGIN_Y + Math.floor(tile / room.W) * TILE],
    door = art.door;
  let view,
    quake = null,
    backOpened = false,
    endStage = 0,
    grains = [];
  /**
   * Rebuilds what is drawn from the game state: each plate lit or dark (vis), pulses, bursts and the zap, the walker, and the
   * back door (height 1 closed, 0 open; already open when every plate is lit).
   */
  function resetView(dir = 1) {
    const open = isOpen(room, state);
    ((view = {
      vis: room.cell.map((_, plate) => ({
        lit: isLit(room, state.m, plate),
        t: -1e9,
      })),
      pulses: [],
      bursts: [],
      zap: null,
      me: {
        x: 0,
        y: 0,
        dir: dir,
        anim: null,
        mode: 'idle',
        clock: 0,
        alpha: 1,
        nudge: null,
      },
      fx: [],
      shake: 0,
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
  // The wires a pressed plate sends pulses down: [route, reversed (the pulse runs from b to a), the plate at the other end].
  const wiresFrom = (plate) =>
    routes.flatMap((route) =>
      route.a === plate ? [[route, false, route.b]] : route.two && route.b === plate ? [[route, true, route.a]] : [],
    );
  /**
   * Plays one move: walks (a bump sound when blocked; stepping at a lit plate zaps). A pressed plate lights when the walker
   * arrives, then pulses start down its wires 25 ms apart (each taking 180–520 ms, by length) and flip the plate at the other
   * end. Input waits until the pulses are done; when the move opened the exit, the back door opens 260 ms after that.
   */
  function step(dir, now) {
    view.me.dir = dir;
    const result = tryMove(room, state, dir);
    if ((result && (moves += DIRS[dir]), !result))
      return refusal(room, state.p, dir, state.m) === 'lit'
        ? (zap(state.p + room.MD[dir], dir, now), false)
        : (now - lastBump > 260 && (SOUNDS.bump(), (lastBump = now)), false);
    const [fromX, fromY] = tileXY(result.from),
      [toX, toY] = tileXY(result.to);
    if (
      ((view.me.anim = {
        fx: fromX,
        fy: fromY,
        tx: toX,
        ty: toY,
        t0: now,
        dur: WALK_MS,
      }),
      (view.me.mode = 'walk'),
      SOUNDS.step(),
      (busyUntil = now + WALK_MS),
      (stepsLabel.textContent = state.steps),
      result.press >= 0)
    ) {
      const plate = result.press;
      let settleMs = WALK_MS;
      (after(WALK_MS, () => {
        const time = performance.now();
        ((view.vis[plate] = {
          lit: true,
          t: time,
        }),
          view.bursts.push({
            k: plate,
            t0: time,
            big: true,
          }),
          SOUNDS.clank(),
          SOUNDS.spark(),
          sparks(...plateCenter(plate), 9, 1.3));
      }),
        wiresFrom(plate).forEach(([route, reversed, target], i) => {
          const delay = WALK_MS + 70 + i * 25,
            travelMs = Math.max(180, Math.min(520, route.len / PULSE_SPEED));
          (after(delay, () => {
            (view.pulses.push({
              rt: route,
              rev: reversed,
              t0: performance.now(),
              dur: travelMs,
            }),
              SOUNDS.zip(i));
          }),
            after(delay + travelMs, () => {
              const time = performance.now(),
                nowLit = !view.vis[target].lit;
              ((view.vis[target] = {
                lit: nowLit,
                t: time,
              }),
                view.bursts.push({
                  k: target,
                  t0: time,
                  big: false,
                  off: !nowLit,
                }),
                (nowLit ? SOUNDS.on : SOUNDS.off)(),
                sparks(...plateCenter(target), nowLit ? 6 : 4, nowLit ? 1 : 0.6, !nowLit));
            }),
            (settleMs = Math.max(settleMs, delay + travelMs + 40)));
        }),
        (busyUntil = now + settleMs),
        result.opened && after(settleMs + 260, () => openBackDoor()));
    }
    return (
      result.solved &&
        after(WALK_MS, () => {
          ((view.done = performance.now()), (view.doneAt = [view.me.x, view.me.y]), SOUNDS.open());
        }),
      true
    );
  }
  const plateCenter = (plate) => {
    const [x, y] = tileXY(room.cell[plate]);
    return [x + 12, y + 12];
  };
  /**
   * The walker tried to step onto the lit plate at tile: three flickering arcs jump from the plate to the walker, who is jolted
   * (towards the plate, then back), with sparks and a small shake. Held input is dropped and new input waits 340 ms.
   */
  function zap(tile, dir, now) {
    const plate = room.pidx[tile],
      [plateX, plateY] = plateCenter(plate),
      [meX, meY] = [view.me.x + 12, view.me.y + 8];
    ((view.zap = {
      k: plate,
      t0: now,
      arcs: [0, 1, 2].map((i) =>
        makeArc(
          [plateX - DIR_VECTORS[dir][0] * 6, plateY - DIR_VECTORS[dir][1] * 6 - 2],
          [meX + (i - 1) * 3, meY + (i - 1) * 2],
          Math.floor(now) + i * 7,
          0.05,
          0.35,
        ),
      ),
    }),
      (view.me.nudge = {
        t0: now,
        dir: dir,
      }),
      (view.shake = Math.max(view.shake, 3)),
      sparks(plateX - DIR_VECTORS[dir][0] * 8, plateY - DIR_VECTORS[dir][1] * 8, 8, 1.2),
      SOUNDS.zap(),
      (busyUntil = now + 340),
      (held.length = 0),
      (tapped = -1));
  }
  /** The back door opens: a quake, sand streams from the back wall, the ornament dots light up, then the slab sinks out of sight. */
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
    for (let i = 0; i < 9; i++) {
      const x = Math.round(i < 4 ? door.cx + random.range(-16, 16) : random.range(ORIGIN_X + 8, art.W - ORIGIN_X - 8)),
        start = now + random.range(0, 600);
      quake.streams.push({
        x: x,
        a: start,
        b: start + random.range(600, 1400),
        rate: random.range(0.8, 1.8),
        wide: i < 6 ? 0.5 : 0.15,
      });
    }
  }
  /** Throws hot sparks from a point, all round or (falling) downwards; puff() throws dust. */
  function sparks(x, y, count, speed = 1, falling = false) {
    for (let i = 0; i < count; i++) {
      const angle = falling ? Math.PI * (0.15 + Math.random() * 0.7) : Math.random() * Math.PI * 2,
        velocity = (0.4 + Math.random() * 0.9) * speed;
      view.fx.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity * (falling ? 0.5 : 1) - (falling ? 0 : 0.5),
        life: 10 + Math.random() * 12,
        t: 0,
        col: Math.random() < 0.5 ? ARC_CORE : LAMP,
        hot: true,
        g: 0.08,
      });
    }
  }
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
        col: Math.random() < 0.5 ? THEME.grain : THEME.rock[3],
        g: 0,
      });
    }
  }
  // Dust drifting down through the air.
  const motes = Array.from(
    {
      length: 34,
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
  let fadeInStart = 0,
    fadeOutStart = 0;
  /** Starts a new game at once (the restart count back to 0), fading in. */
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
  /**
   * Advances the animations: the walker (walking out of the exit once solved, then the end screen and onSolved), the back door,
   * the quake's sand streams, sparks and dust, pulses, bursts, the zap, the shake, and the camera.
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
    if ((me.mode === 'walk' ? (me.clock += dt * 0.06) : me.mode === 'idle' && (me.clock = 0), state.solved && view.done)) {
      const elapsed = now - view.done,
        progress = clamp01(elapsed / 1e3),
        [dx, dy] = DIR_VECTORS[me.dir];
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
            presses: state.presses,
            restarts: state.restarts,
          });
        } catch (error) {
          console.error(error);
        }
      }
    }
    // The back door moves (eased), puffing dust at its foot; when it stops the room shakes.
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
    // Each sand stream pours grains from the top of the back wall, which fall to its foot.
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
              col: Math.random() < 0.4 ? THEME.grain : THEME.rock[3],
            });
          }
          Math.random() < dt * 0.012 && puff(stream.x, art.footY[stream.x] - 1, 1, 0.9);
        }
      now - quake.t0 > 3200 && !grains.length && (quake = null);
    }
    for (const grain of grains)
      ((grain.vy += (0.09 * dt) / 16.67),
        (grain.y += (grain.vy * dt) / 16.67),
        grain.y >= grain.end && ((grain.gone = true), Math.random() < 0.12 && puff(grain.x, grain.end, 1, 0.6)));
    grains.length && (grains = grains.filter((grain) => !grain.gone));
    // Sparks fall (g 0.08); dust (g 0) rises very slowly.
    for (const particle of view.fx)
      ((particle.t += dt * 0.06),
        (particle.x += particle.vx),
        (particle.y += particle.vy),
        (particle.vx *= 0.93),
        (particle.vy = particle.vy * 0.93 + (particle.g || -0.004)));
    ((view.fx = view.fx.filter((particle) => particle.t < particle.life)),
      (view.pulses = view.pulses.filter((pulse) => now - pulse.t0 < pulse.dur + 140)),
      (view.bursts = view.bursts.filter((burst) => now - burst.t0 < 420)),
      view.zap && now - view.zap.t0 > 420 && (view.zap = null),
      (view.shake = Math.max(0, view.shake - dt * 0.06)));
    // The camera eases towards the walker.
    const targetX = clampCam(me.x + 12 - viewW / 2, art.W - viewW),
      targetY = clampCam(me.y + 4 - viewH / 2, art.H - viewH);
    ((camX += (targetX - camX) * Math.min(1, dt * 0.008)), (camY += (targetY - camY) * Math.min(1, dt * 0.008)));
  }
  // The pixel a share (0–1) of the way along a wire, from plate b when reversed.
  const pointAlong = (route, progress, reversed) =>
    route.pts[Math.max(0, Math.min(route.len, Math.round((reversed ? 1 - progress : progress) * route.len)))];
  /**
   * Draws a frame into the scene canvas: the room, the back door, sparks of current trickling along the one-way wires, pulses,
   * the plates (fading between dark and lit) and the wire terminals, glows and crackles on lit plates, bursts, lamps, coil glows
   * and arcs, the ornament dots, the back door's light, the walker, the zap, beams, dust, sparks, sand, the restart fades; then
   * copies the camera's view to the screen, shaken.
   */
  function draw(now) {
    const ctx = sceneCtx,
      seconds = now / 1e3,
      ticks = now / 16.67;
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
    // Faint sparks every 24 px creep along each one-way wire, from plate a to plate b (not within 10 px of the ends).
    ((ctx.globalCompositeOperation = 'lighter'), (ctx.fillStyle = rgba(ARC_CORE)));
    for (const route of routes)
      if (!route.two)
        for (let along = wrap(ticks * 0.35, 24); along < route.len; along += 24) {
          const [px, py] = route.pts[Math.floor(along)];
          along < 10 ||
            along > route.len - 10 ||
            ((ctx.globalAlpha = 0.22),
            ctx.drawImage(sprites.pulse, px - 4, py - 4, 8, 8),
            (ctx.globalAlpha = 0.5),
            ctx.fillRect(px, py, 1, 1));
        }
    // A pulse: a bright head with a fading tail of up to 46 px; the tail fades out over 120 ms once the head has arrived.
    for (const pulse of view.pulses) {
      const progress = (now - pulse.t0) / pulse.dur;
      if (progress < 0) continue;
      const head = Math.round(Math.min(1, progress) * pulse.rt.len),
        tail = 46,
        fade = progress > 1 ? 1 - clamp01(((progress - 1) * pulse.dur) / 120) : 1;
      for (let i = 0; i <= Math.min(head, tail); i++) {
        const [px, py] = pointAlong(pulse.rt, (head - i) / pulse.rt.len, pulse.rev),
          alpha = (1 - i / tail) * fade;
        ((ctx.globalAlpha = alpha * 0.3),
          (ctx.fillStyle = `rgb(${THEME.arc})`),
          ctx.fillRect(px - 1, py - 1, 3, 3),
          (ctx.globalAlpha = alpha * 0.9),
          (ctx.fillStyle = rgba(ARC_CORE)),
          ctx.fillRect(px, py, 1, 1));
      }
      if (progress <= 1) {
        const [px, py] = pointAlong(pulse.rt, progress, pulse.rev);
        ((ctx.globalAlpha = 0.9),
          ctx.drawImage(sprites.pulse, px - 10, py - 10, 20, 20),
          (ctx.globalAlpha = 1),
          (ctx.fillStyle = rgba(ARC_CORE)),
          ctx.fillRect(px - 1, py - 1, 3, 3));
      }
    }
    ((ctx.globalCompositeOperation = 'source-over'), (ctx.globalAlpha = 1));
    for (let plate = 0; plate < room.np; plate++) {
      const [x, y] = tileXY(room.cell[plate]),
        shown = view.vis[plate],
        age = now - shown.t,
        litLevel = shown.lit ? clamp01(age / LIGHT_ON_MS) : 1 - clamp01(age / LIGHT_OFF_MS);
      (ctx.drawImage(sprites.dark, x, y),
        litLevel > 0 && ((ctx.globalAlpha = litLevel), ctx.drawImage(sprites.lit, x, y), (ctx.globalAlpha = 1)));
    }
    // Lit plates hum: a pulsing glow, two flickering crackles, and now and then a spark on the top or bottom edge.
    (ctx.drawImage(art.terms, 0, 0), (ctx.globalCompositeOperation = 'lighter'));
    for (let plate = 0; plate < room.np; plate++) {
      const shown = view.vis[plate],
        age = now - shown.t,
        litLevel = shown.lit ? clamp01(age / LIGHT_ON_MS) : 1 - clamp01(age / LIGHT_OFF_MS);
      if (litLevel <= 0) continue;
      const [x, y] = tileXY(room.cell[plate]);
      ((ctx.globalAlpha = litLevel * (0.32 + 0.06 * Math.sin(seconds * 2.4 + plate * 1.3))), ctx.drawImage(sprites.hum, x - 10, y - 10));
      const crackles = sprites.crackle[plate],
        frame = Math.floor(ticks / 5 + plate * 3);
      for (let i = 0; i < 2; i++) {
        const arc = crackles[(frame + i * 3) % crackles.length];
        ((ctx.globalAlpha = litLevel * (i ? 0.55 : 0.85)), ctx.drawImage(arc.c, x + arc.x, y + arc.y));
      }
      if (hash(Math.floor(ticks / 9), plate, 77) < 0.12 && litLevel > 0.9) {
        ((ctx.globalAlpha = 0.9), (ctx.fillStyle = rgba(ARC_CORE)));
        const spot = hash(Math.floor(ticks / 9), plate, 78) * 4;
        ctx.fillRect(x + 2 + Math.round(spot * 5), y + (spot < 2 ? 1 : 22), 1, 1);
      }
    }
    // A plate that lights flares with a fading glow and crackles (3 for the pressed plate, else 2); one going dark flickers a
    // fading crackle.
    for (const burst of view.bursts) {
      const progress = clamp01((now - burst.t0) / 420),
        [x, y] = tileXY(room.cell[burst.k]);
      if (burst.off) {
        ctx.globalAlpha = 0.5 * (1 - progress);
        const arc = sprites.crackle[burst.k][Math.floor(now / 70) % 6];
        ctx.drawImage(arc.c, x + arc.x, y + arc.y);
        continue;
      }
      ((ctx.globalAlpha = (burst.big ? 0.55 : 0.4) * (1 - progress) * (1 - progress)), ctx.drawImage(sprites.hum, x - 10, y - 10));
      for (let i = 0; i < (burst.big ? 3 : 2); i++) {
        const arc = sprites.crackle[burst.k][(i * 2 + Math.floor(progress * 4)) % 6];
        ((ctx.globalAlpha = (1 - progress) * 0.9), ctx.drawImage(arc.c, x + arc.x, y + arc.y));
      }
    }
    // The lamps and coil tops glow; an arc fires in about half of its cycles, for 9 ticks, flickering between its 3 drawings.
    ((ctx.globalAlpha = 0.35 + 0.08 * Math.sin(seconds * 1.7)), (ctx.fillStyle = rgba(LAMP)));
    for (const [x, y] of art.lamps) ctx.fillRect(x - 1, y - 1, 3, 3);
    for (const [x, y] of art.knobs) ((ctx.globalAlpha = 0.16), ctx.drawImage(sprites.knob, x - 7, y - 7));
    if (
      (art.arcs.forEach((arc, i) => {
        const cycle = Math.floor((ticks + arc.ph) / arc.P),
          phase = ticks + arc.ph - cycle * arc.P;
        if (phase >= 9 || hash(cycle, i, 252) > 0.55) return;
        const drawing = arc.v[(cycle + Math.floor(phase / 3)) % 3];
        ((ctx.globalAlpha = phase < 2 ? 0.55 : phase > 6 ? 0.45 : 0.75),
          ctx.drawImage(drawing.c, drawing.x, drawing.y),
          (ctx.globalAlpha = 0.4),
          ctx.drawImage(sprites.knob, arc.A[0] - 7, arc.A[1] - 7),
          ctx.drawImage(sprites.knob, arc.B[0] - 7, arc.B[1] - 7));
      }),
      (ctx.globalAlpha = 0.18 + 0.04 * Math.sin(seconds * 0.7) + (view.done ? 0.4 : 0)),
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
          (ctx.fillStyle = 'rgb(255,200,60)'),
          ctx.fillRect(dotX - 1, dotY - 1, 4, 4),
          (ctx.globalAlpha = (0.75 + 0.25 * flash) * dim),
          (ctx.fillStyle = 'rgb(255,240,160)'),
          ctx.fillRect(dotX, dotY, 2, 2),
          flash > 0 && ((ctx.globalAlpha = flash * 0.3), (ctx.fillStyle = 'rgb(255,220,90)'), ctx.fillRect(dotX - 3, dotY - 3, 8, 8)));
      }
      if (
        (sinceQuake > 800 &&
          sinceQuake < 1500 &&
          doorState.h > 0.98 &&
          ((ctx.globalAlpha = clamp01((sinceQuake - 800) / 400) * 0.8),
          (ctx.fillStyle = 'rgb(255,214,96)'),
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
    // The walker, then the zap over it: its arcs switch drawing every 60 ms and fade out over the last 40% of 420 ms.
    if (((ctx.globalAlpha = 1), (ctx.globalCompositeOperation = 'source-over'), drawWalker(ctx, now), view.zap)) {
      const progress = (now - view.zap.t0) / 420;
      ctx.globalCompositeOperation = 'lighter';
      const arc = view.zap.arcs[Math.floor((now - view.zap.t0) / 60) % 3];
      ((ctx.globalAlpha = progress < 0.6 ? 0.95 : 0.95 * (1 - (progress - 0.6) / 0.4)), ctx.drawImage(arc.c, arc.x, arc.y));
      const [x, y] = plateCenter(view.zap.k);
      ((ctx.globalAlpha = 0.5 * (1 - progress)),
        ctx.drawImage(sprites.hum, x - 22, y - 22),
        (ctx.globalCompositeOperation = 'source-over'));
    }
    if (
      ((ctx.globalCompositeOperation = 'lighter'),
      art.beams.forEach(([beamA, beamB], i) => {
        ((ctx.globalAlpha = Math.min(1, 1.1 * (0.82 + 0.1 * Math.sin(seconds * 0.5 + i)))),
          ctx.drawImage(beamA.c, Math.round(beamA.x), Math.round(beamA.y)),
          (ctx.globalAlpha = Math.min(1, 1 * (0.5 + 0.4 * Math.sin(seconds * 0.31 + 1.7 + i * 2)))),
          ctx.drawImage(beamB.c, Math.round(beamB.x + Math.sin(seconds * 0.23 + i) * 2), Math.round(beamB.y)));
      }),
      (ctx.fillStyle = THEME.dust),
      openness > 0)
    ) {
      // The open door's rays, with 30 motes drifting out along them.
      ((ctx.globalAlpha = openness * (0.75 + 0.15 * Math.sin(seconds * 0.8))),
        ctx.drawImage(door.rays, door.fx + Math.round(Math.sin(seconds * 0.37) * 1), door.fy));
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
        ((ctx.globalAlpha = fade * 0.25),
        ctx.fillRect(
          Math.round(mote.x + phase * mote.dx + Math.sin(phase * 9 + mote.k) * 2),
          Math.round(mote.y + phase * mote.fall),
          1,
          1,
        ));
    }
    // Hot sparks are drawn additively, dust and sand normally.
    for (const particle of view.fx) {
      if (!particle.hot) continue;
      const fade = 1 - particle.t / particle.life;
      ((ctx.globalAlpha = fade),
        (ctx.fillStyle = rgba(particle.col)),
        ctx.fillRect(Math.round(particle.x), Math.round(particle.y), particle.t < 4 ? 2 : 1, 1));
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
    // The start-over fade to dark, or the fade in (420 ms) after a restart.
    if (((ctx.globalAlpha = 1), fadeOutStart)) {
      const fade = clamp01((now - fadeOutStart) / RESTART_FADE_MS);
      ((ctx.fillStyle = `rgba(5,6,10,${fade})`), ctx.fillRect(0, 0, art.W, art.H));
    } else if (fadeInStart) {
      const fade = 1 - clamp01((now - fadeInStart) / 420);
      fade <= 0 ? (fadeInStart = 0) : ((ctx.fillStyle = `rgba(5,6,10,${fade})`), ctx.fillRect(0, 0, art.W, art.H));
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
    ((screenCtx.fillStyle = `rgb(${THEME.dark})`),
      screenCtx.fillRect(0, 0, canvas.width, canvas.height),
      screenCtx.drawImage(scene, Math.round(camX) + shakeX, Math.round(camY) + shakeY, viewW, viewH, 0, 0, viewW * zoom, viewH * zoom));
  }
  /**
   * Draws the walker and its shadow, idle or walking, tinted by the light where it stands (brighter near the open back door, once
   * solved, and for a moment when zapped). A zap jolts it 4 px towards the plate, then 2 px back, over 300 ms; walking out
   * through the back door it is clipped at the door's top.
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
      };
    let nudgeX = 0,
      nudgeY = 0,
      nudgeGlow = 0;
    if (me.nudge) {
      const progress = (now - me.nudge.t0) / 300;
      if (progress >= 1) me.nudge = null;
      else {
        const amount = progress < 0.25 ? progress / 0.25 : 1 - (progress - 0.25) / 0.75,
          reach = progress < 0.25 ? 4 : -2;
        ((nudgeX = DIR_VECTORS[me.nudge.dir][0] * reach * amount),
          (nudgeY = DIR_VECTORS[me.nudge.dir][1] * reach * amount),
          (nudgeGlow = progress < 0.5 ? 1 - progress * 2 : 0));
      }
    }
    const x = Math.round(me.x + 12 + nudgeX),
      y = Math.round(me.y + 16 + nudgeY),
      shadow = sprites.shadow[Math.min(3, walker.shadowSize)];
    ((ctx.globalAlpha = me.alpha), ctx.drawImage(shadow, x - (shadow.width >> 1), y - (shadow.height >> 1) + 1));
    const clipped = door && state.solved && y < door.y1 - 4 && Math.abs(x - door.cx) < 14;
    clipped && (ctx.save(), ctx.beginPath(), ctx.rect(x - 60, door.y0 + 1, 120, 200), ctx.clip());
    const openness = door && backOpened ? 1 - view.door.h : 0,
      glow =
        (openness ? openness * 0.5 * clamp01(1 - Math.hypot(x - door.cx, (y - door.y1) * 1.3) / 60) : 0) +
        (view.done ? clamp01((now - view.done) / 700) * 0.6 : 0) +
        nudgeGlow * 0.6,
      sheet = litSheet(anim, art.lightAt(x, y - 6) + glow);
    (ctx.drawImage(sheet, frame * anim.w, row * anim.h, anim.w, anim.h, x - Math.round(foot.x), y - Math.round(foot.y), anim.w, anim.h),
      clipped && ctx.restore(),
      (ctx.globalAlpha = 1));
  }
  // The walker sheet tinted slightly warm by light level (cached per tenth).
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
        ((pixels[i] = pixels[i] * factor + 4),
        (pixels[i + 1] = pixels[i + 1] * factor * 0.98 + 3),
        (pixels[i + 2] = pixels[i + 2] * factor * 0.92));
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
          presses: state.presses,
          restarts: state.restarts,
          solved: state.solved,
          open: isOpen(room, state),
          m: state.m,
          lit: room.cell.filter((_, plate) => isLit(room, state.m, plate)).length,
          busy: performance.now() < busyUntil || !!fadeOutStart,
        };
      },
      restart: restart,
      startOver: startOver,
      // Plays moves at once, without animation ('X' restarts), then shows the result facing the last move's direction.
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
          pulses: view.pulses.filter((pulse) => performance.now() - pulse.t0 < pulse.dur).length,
          zap: !!view.zap,
          lit: view.vis.filter((shown) => shown.lit).length,
        };
      },
      look: (dir) => look(room, state.p, dir, state.m),
      routes: routes.map((route) => ({
        a: room.name[route.a],
        b: room.name[route.b],
        two: route.two,
        lane: route.lane,
        tiles: route.tiles,
      })),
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
// The electric chamber's colours, on top of the shared chamber styles.
const ELEKI_CSS =
  CHAMBER_CSS +
  `
.chamber.eleki{background:rgb(5,6,10);color:#f2e6b8}
.eleki .ch-btns{display:flex;gap:10px}
.eleki .ch-leave{color:#fff4d0;background:rgb(58,62,74);border-color:rgb(7,8,12);box-shadow:inset 0 -3px 0 rgb(36,38,47),inset 0 2px 0 rgb(98,104,118)}
.eleki .ch-leave:active{box-shadow:inset 0 3px 0 rgb(36,38,47)}
.eleki .ch-restart{background:rgb(138,74,34);box-shadow:inset 0 -3px 0 rgb(78,38,18),inset 0 2px 0 rgb(236,164,96)}
.eleki .ch-restart:active{box-shadow:inset 0 3px 0 rgb(78,38,18)}
.eleki .ch-card{color:#fff4d0;background:rgb(5,6,10);border-color:rgb(7,8,12);box-shadow:inset 0 0 0 2px rgb(166,132,52)}
`;
export { ELEKI_CSS, createElekiChamber };
