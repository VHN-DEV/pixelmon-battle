import southMaps from './maps_south.js'; // the region's south and west (Route 3 to Thornwick)
import northMaps from './maps_north.js';
import { MEGA_SPOTS } from './megaspots.js'; // Mega Stones and Max Soup lying in the world (Sondre 2026-12-19)
import * as SIDE from './side.js'; // side content placed below: rod givers, the Day-Care, berry trees, hidden items   // the north and east (Route 8 to the League)
import * as HOOKS from './hooks.js'; // the area hooks (docs/adventure/HOOKS.md): their people, finds and spots, placed below in final tiles
import { BRAND } from './brand.js'; // (which main-game designs this build shows)
import { mapDef, paintTiles, mapPeople } from './editlayer.js'; // (Asterra Maker: Sondre's edits from tools/maker, web/adventure/edits.js)
const LAB_TABLE = BRAND.pokeBalls
  ? ['Three Poké Balls on the table, a Pokémon inside each. One of them will be yours!']
  : ['Three glass jars on the table, a seed glowing in each. One of them will be yours!']; // (the lab table's sign, as brand.js says)
// The adventure's maps (docs/ADVENTURE.md "Release 1 map list"). A map is a grid of 16 px tiles, built here from filled
// rectangles (easier to read and change than rows of letters), plus objects (houses, furniture), warps, signs and NPC lines.
// Tiles:  . grass   , flowers   p path   g tall grass   s sand   w water   T tree   f fence   b hedge   S sign   M mailbox
//         W inside wall   _ inside floor   D door / exit mat (a warp)
// The prototype has the home town (the style slice) and the player's house. Names are placeholders for Sondre.

const SOLID = new Set(['T', 'f', 'S', 'M', 'W', 'b', 'P', 'k', 'R', 't', 'x', 'l', 'C', 'O', 'F', '~', 'V']); // (V: open sky inside a gym: only a running fan's wind lane crosses it, web/adventure/ow.js)   // (F: a waterfall, ~: open sky beyond the edge: Sparkfield)   // (water w/q/h: blocked unless surfing, web/adventure/ow.js)

// how many rows behind a tall structure its sprite covers you (tools/advwalkbehind.mjs: standing there, half of you or more was
// behind it, and it turned see-through over you: as if you walked through it. Discord 2026-12-01, "can go through house")
const BEHIND = {
  lighthouse: 2,
  windmill: 1,
  stall: 1,
  stallflowers: 1,
  tank: 2,
  bigpylon: 2,
  pylon: 2,
  forge: 1,
  mistraltower: 2,
  gym: 1,
  center: 1,
  bighouse: 1,
}; // (center, bighouse: the Asterra kit's healing house and big houses, their roofs over the row behind them, 2026-12-03)
const HOUSES = new Set(['house', 'bighouse', 'center', 'mart', 'gym', 'lab']);
/**
 * Tidies the ground round an outdoor map's buildings, in place: a plank deck round a house standing in water, no trees in
 * front of a house or beside its front, and a path from every door to the nearest road (a breadth-first search over open
 * ground; a door with no way to a road stops the build with an error).
 * @param {object} def the map definition (its objects, w, h)
 * @param {string[][]} grid the map's rows of tile letters
 */
function tidy(def, grid) {
  const height = def.h,
    width = def.w,
    at = (x, y) => grid[y]?.[x],
    set = (x, y, tile) => {
      if (grid[y]?.[x] !== undefined) grid[y][x] = tile;
    };
  const footprint = new Set();
  for (const object of def.objects || [])
    if (!object.flat && !['vent', 'lilypads', 'cavemouth', 'lightshaft', 'bird', 'cat', 'wateringcan'].includes(object.kind))
      for (let j = object.y; j < object.y + (object.h || 1); j++)
        for (let i = object.x; i < object.x + (object.w || 1); i++) footprint.add(j * width + i);
  const houses = (def.objects || []).filter((object) => HOUSES.has(object.kind));
  // a house standing in water gets a plank deck round it (Pearlcove's lagoon house, the harbour)
  for (const house of houses)
    for (let j = house.y - 1; j <= house.y + house.h; j++)
      for (let i = house.x - 1; i <= house.x + house.w; i++) if ('wq'.includes(at(i, j) || '')) set(i, j, 'B');
  // trees whose crowns would cover a building: none in the two rows in front of it, none at its sides
  for (const house of houses) {
    for (let j = house.y + house.h; j <= house.y + house.h + 3; j++)
      for (let i = house.x - 1; i <= house.x + house.w; i++) if (at(i, j) === 'T') set(i, j, '.');
    for (let j = house.y + house.h - 2; j < house.y + house.h; j++)
      for (const i of [house.x - 1, house.x + house.w]) if (at(i, j) === 'T') set(i, j, '.');
  } // (beside its front only: trees behind the roof hide nothing)
  // a road from every door: the doorstep, then the shortest walk to the nearest road
  const road = new Set();
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if ('pBQ='.includes(at(x, y))) road.add(y * width + x);
  const canWalk = (x, y) =>
    x >= 0 && y >= 0 && x < width && y < height && !footprint.has(y * width + x) && !SOLID.has(at(x, y)) && !'wqh'.includes(at(x, y));
  for (const house of houses) {
    if (house.door == null) continue;
    const stepX = house.x + house.door,
      stepY = house.y + house.h;
    if (!canWalk(stepX, stepY) && !footprint.has(stepY * width + stepX)) set(stepX, stepY, '.');
    const cameFrom = new Map([[stepY * width + stepX, -1]]),
      queue = [[stepX, stepY]];
    let roadTile = null;
    while (queue.length && roadTile == null) {
      const [x, y] = queue.shift();
      for (const [dx, dy] of [
        [0, 1],
        [1, 0],
        [-1, 0],
        [0, -1],
      ]) {
        const X = x + dx,
          Y = y + dy,
          tileIndex = Y * width + X;
        if (cameFrom.has(tileIndex) || !canWalk(X, Y)) continue;
        cameFrom.set(tileIndex, y * width + x);
        if (road.has(tileIndex)) {
          roadTile = tileIndex;
          break;
        }
        queue.push([X, Y]);
      }
    }
    if (roadTile == null) throw new Error(`${def.id}: the door at ${stepX},${stepY - 1} has no way to a road`);
    for (let tileIndex = cameFrom.get(roadTile); tileIndex !== -1 && tileIndex != null; tileIndex = cameFrom.get(tileIndex)) {
      const x = tileIndex % width,
        y = Math.floor(tileIndex / width);
      if ('.,g'.includes(at(x, y))) set(x, y, 'p');
    }
  }
}
// Spacing (docs/adventure/SPACING.md, Sondre 2026-11-28: "scaled up a bit so that there are some more space inbetween assets"):
// def.scale grows a map's layout by that factor while every object keeps its size, so the room between things grows. Painted
// shapes and positions scale; a door, a one-row ledge, a signpost stay one tile (a sign grown to 2x2 showed four boards, one with text: Sondre 2026-11-29); anything standing in or next to an object (its sign, its
// door warp, the person at its counter) moves with that object. The maps that lead in follow in the pass after MAPS is built.
function scaleDef(def, factor) {
  const scaled = (value) => Math.round(value * factor),
    objects = def.objects || [];
  // pt: a tile point inside or next to an object (one tile round it; objects that grow with the room are left out) moves with that
  // object, any other point is scaled. fractionalPt does the same for points between tiles, with a wider reach round the object.
  const pt = (x, y) => {
    const anchor = objects.find(
      (object) =>
        !object.grow && x >= object.x - 1 && x <= object.x + (object.w || 1) && y >= object.y - 1 && y <= object.y + (object.h || 1),
    );
    return anchor ? [scaled(anchor.x) + x - anchor.x, scaled(anchor.y) + y - anchor.y] : [scaled(x), scaled(y)];
  };
  const fractionalPt = (x, y) => {
    const anchor = objects.find(
      (object) =>
        x >= object.x - 1.5 && x <= object.x + (object.w || 1) + 1.5 && y >= object.y - 2.5 && y <= object.y + (object.h || 1) + 1,
    );
    return anchor ? [scaled(anchor.x) + x - anchor.x, scaled(anchor.y) + y - anchor.y] : [x * factor, y * factor];
  };
  // [start, length] along one axis, scaled; a one-tile ledge, door or signpost (L, D, S) stays one tile long
  const span = (tile, start, length) => {
    const scaledStart = scaled(start);
    return [scaledStart, length === 1 && 'LDS'.includes(tile) ? 1 : Math.max(1, scaled(start + length) - scaledStart)];
  };
  // the def's paint() draws with these: rect() and the shapes take unscaled tiles and paint the scaled map
  const scaledRect =
    (rect) =>
    (tile, x, y, w = 1, h = 1) => {
      if ((tile === 'S' || tile === 'D') && w <= 1 && h <= 1) {
        const [X, Y] = pt(Math.round(x), Math.round(y));
        rect(tile, X, Y, 1, 1);
        return;
      } // (a signpost goes where its text goes, a one-tile door where its warp goes: with the object they stand by; Echo Hollow's crack was drawn a tile from its warp, Sondre 2026-11-29: "This leads nowhere")
      const [X, W] = span(tile, x, w),
        [Y, H] = span(tile, y, h);
      rect(tile, X, Y, W, H);
    };
  // a person, sign, item or warp, moved with the layout
  const scaledPoint = (entry) => {
    const [x, y] = pt(entry.x, entry.y);
    return { ...entry, x, y };
  };
  return {
    ...def,
    w: scaled(def.w),
    h: scaled(def.h),
    scaledBy: factor,
    pt,
    paint(rect, shapes) {
      def.paint(scaledRect(rect), {
        blob: (tile, cx, cy, rx, ry, seed, rough) => shapes.blob(tile, cx * factor, cy * factor, rx * factor, ry * factor, seed, rough),
        line: (tile, pts, w = 2, only) =>
          shapes.line(
            tile,
            pts.map(([x, y]) => [x * factor, y * factor]),
            Math.max(1, Math.round(w * factor)),
            only,
          ),
        ring: (tile, cx, cy, rx, ry, thickness, seed) =>
          shapes.ring(tile, cx * factor, cy * factor, rx * factor, ry * factor, Math.max(1, Math.round(thickness * factor)), seed),
        onto: (tile, x, y, w, h, only) => {
          const [X, W] = span(tile, x, w),
            [Y, H] = span(tile, y, h);
          shapes.onto(tile, X, Y, W, H, only);
        },
      });
    },
    carve: (def.carve || []).map(([tile, x, y, w = 1, h = 1]) => {
      const [X, W] = span(tile, x, w),
        [Y, H] = span(tile, y, h);
      return [tile, X, Y, W, H];
    }),
    // (grow: architecture that scales with the room, a gym's fans and stairs)
    objects: objects.map((object) =>
      object.grow
        ? {
            ...object,
            x: scaled(object.x),
            y: scaled(object.y),
            w: scaled(object.x + (object.w || 1)) - scaled(object.x),
            h: scaled(object.y + (object.h || 1)) - scaled(object.y),
          }
        : { ...object, x: scaled(object.x), y: scaled(object.y) },
    ),
    npcs: (def.npcs || []).map(scaledPoint),
    signs: (def.signs || []).map(scaledPoint),
    items: (def.items || []).map(scaledPoint),
    warps: (def.warps || []).map(scaledPoint),
    ...(def.fly ? { fly: scaledPoint(def.fly) } : {}),
    // a gym's machinery (Corriden Gym, the Gemini replica): wind lanes keep one tile across and stretch along their way
    ...(def.fans
      ? {
          fans: Object.fromEntries(
            Object.entries(def.fans).map(([fanId, fan]) => [
              fanId,
              {
                ...fan,
                lanes: fan.lanes.map(([dir, x, y, w = 1, h = 1]) => {
                  const [X, W] = dir === '<' || dir === '>' ? span('_', x, w) : [scaled(x), 1],
                    [Y, H] = dir === '^' || dir === 'v' ? span('_', y, h) : [scaled(y), 1];
                  return [dir, X, Y, W, H];
                }),
              },
            ]),
          ),
        }
      : {}),
    ...(def.vents ? { vents: def.vents.map(scaledPoint) } : {}),
    ...(def.vanes ? { vanes: def.vanes.map(scaled) } : {}),
    // Fenmoor Gym's vine bridges keep their stroke (points and width grow with the room) and its bell flowers move with the layout
    ...(def.vines
      ? {
          vines: Object.fromEntries(
            Object.entries(def.vines).map(([vineId, vine]) => [
              vineId,
              { ...vine, pts: vine.pts.map(([x, y]) => [x * factor, y * factor]), w: (vine.w || 2) * factor },
            ]),
          ),
        }
      : {}),
    ...(def.bells ? { bells: def.bells.map(scaledPoint) } : {}),
    // Saltreach Gym's basins (their areas grow as painted rectangles), the crates along their walkways and the sluice wheels
    ...(def.pools
      ? {
          pools: Object.fromEntries(
            Object.entries(def.pools).map(([poolId, pool]) => {
              const [x, y, w, h] = pool.area,
                [X, W] = span('_', x, w),
                [Y, H] = span('_', y, h);
              return [poolId, { ...pool, area: [X, Y, W, H] }];
            }),
          ),
        }
      : {}),
    ...(def.crates ? { crates: def.crates.map(([x, y]) => [scaled(x), scaled(y)]) } : {}),
    ...(def.wheels ? { wheels: def.wheels.map(scaledPoint) } : {}),
    ...(def.well ? { well: def.well.map((value) => value * factor) } : {}), // (the round well: [cx, cy, rx, ry] in tiles, drawn as a true ellipse)
    ...(def.piers
      ? {
          piers: def.piers.map(([x, y, w, h]) => {
            const [X, W] = span('_', x, w),
              [Y, H] = span('_', y, h);
            return [X, Y, W, H];
          }),
        }
      : {}),
    // Thornwick Gym's pressure stones (each with the pits it opens, rectangles that grow with the room) and its switch-stones
    ...(def.stones
      ? {
          stones: def.stones.map((stone) => ({
            ...scaledPoint(stone),
            opens: stone.opens.map(([x, y, w, h]) => {
              const [X, W] = span('_', x, w),
                [Y, H] = span('_', y, h);
              return [X, Y, W, H];
            }),
          })),
        }
      : {}),
    ...(def.switches ? { switches: def.switches.map(scaledPoint) } : {}),
    // a gym's stages (POST_GYM3.md section 4): rectangles in tiles with the tile a soft fail sends you back to
    ...(def.stages
      ? {
          stages: def.stages.map((stage) => {
            const [X, W] = span('_', stage.x, stage.w),
              [Y, H] = span('_', stage.y, stage.h);
            return { ...stage, x: X, y: Y, w: W, h: H, start: pt(...stage.start) };
          }),
        }
      : {}),
    ...(def.gymStart ? { gymStart: pt(...def.gymStart) } : {}),
    ...(def.gymGoal ? { gymGoal: pt(...def.gymGoal) } : {}),
    ...(def.upper
      ? {
          upper: def.upper.map(([x, y, w, h]) => {
            const [X, W] = span('_', x, w),
              [Y, H] = span('_', y, h);
            return [X, Y, W, H];
          }),
        }
      : {}), // (the type homes' upper terraces)
    // fractional tile points (Sparkfield's cables, its overhead wires in pixels) follow the object they hang from
    ...(def.cables ? { cables: def.cables.map((cable) => cable.map(([x, y]) => fractionalPt(x, y))) } : {}),
    ...(def.wires
      ? {
          wires: def.wires.map(([x1, y1, x2, y2]) => [
            ...fractionalPt(x1 / 16, y1 / 16).map((value) => value * 16),
            ...fractionalPt(x2 / 16, y2 / 16).map((value) => value * 16),
          ]),
        }
      : {}),
  };
}
// A room's furniture is drawn at the size of the people who use it (web/adventure/roomart.js; Sondre 2026-12-06: the kit's bed, TV
// and table dwarfed the player), so a footprint laid out for the kit's big pictures shrinks to the new one: [tiles wide, deep].
// It stays against the wall it stood at (a side wall, or the back wall for a bed), else in the middle of the old one.
const ROOM_FIT = {
  bed: [2, 2, 'top'],
  cot: [2, 2, 'top'],
  tv: [2, 1],
  table: [2, 1],
  shelf: [2, 1],
  shelfl: [3, 1],
  bench: [3, 1],
  sofa: [2, 1],
  dining: [2, 1],
  fireplace: [2, 1],
  fridge: [1, 1],
  stove: [2, 1],
  pc: [1, 1],
  sacks: [2, 1],
};
// one piece of furniture fitted to its ROOM_FIT footprint; flat pieces and pieces already that small stay as they are
function fitRoom(object, def) {
  const fit = ROOM_FIT[object.kind];
  if (!fit || object.flat) return object;
  const w = object.w || 1,
    h = object.h || 1;
  if (w <= fit[0] && h <= fit[1]) return object;
  const fitW = Math.min(w, fit[0]),
    fitH = Math.min(h, fit[1]),
    x = object.x <= 0 ? object.x : object.x + w >= def.w ? object.x + w - fitW : object.x + Math.floor((w - fitW) / 2),
    y = fit[2] === 'top' ? Math.max(2, object.y - 1) : object.y + h - fitH;
  return { ...object, x, y, w: fitW, h: fitH };
}
/**
 * Builds a map from its definition: scales its layout (def.scale), lays the Maker's edits over it, paints its tile grid
 * (def.paint with rect() and the shapes, then def.carve and the Maker's tiles), tidies the ground round its buildings, closes
 * open edges that lead nowhere, and adds what the overworld asks of a map: at(), solid(), warpAt(), signAt(), firstWater()
 * and the tiles of a gym's machinery (vines, pools, pits, wind lanes).
 * @param {object} def the map definition: id, w, h, paint(rect, shapes), objects, npcs, warps, signs, items and more
 * @returns {object} the map: def's fields with grid (rows of tile letters) and those functions
 */
export function build(def) {
  if (def.scale && def.scale !== 1 && !def.scaledBy) def = scaleDef(def, def.scale);
  def = mapDef(def); // (Asterra Maker: the objects and tiles Sondre placed, in the map's final tiles)
  if (def.indoor && def.room && def.objects) def = { ...def, objects: def.objects.map((object) => fitRoom(object, def)) }; // (a room's furniture stands on a footprint as big as its picture, roomart.js)
  // a room with no style of its own gets a wallpaper from its name (houses, so no two look the same)
  if (def.indoor && !def.wall && !def.floor) {
    let nameHash = 0;
    for (const letter of def.id) nameHash = (nameHash * 31 + letter.charCodeAt(0)) | 0;
    def = { ...def, wall: ['paper', 'stripe', 'wood', 'paper'][Math.abs(nameHash) % 4] };
  }
  const grid = Array.from({ length: def.h }, () => Array(def.w).fill(def.fill || '.'));
  const rect = (tile, x, y, w = 1, h = 1) => {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (grid[j]?.[i] !== undefined) grid[j][i] = tile;
  };
  // shapes, so maps are not made of rectangles: blob (a rounded patch with a ragged edge), line (a thick path through points,
  // smoothed into curves), ring (a hollow blob: a rim of trees, a crater edge). Deterministic: the same map every time.
  // a number in [0, 1) from two integers and a seed: the same input always gives the same number
  const hash = (x, y, seed) => {
    let bits = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
    bits = Math.imul(bits ^ (bits >>> 13), 1274126177);
    return ((bits ^ (bits >>> 16)) >>> 0) / 4294967296;
  };
  const setTile = (tile, x, y) => {
    x = Math.round(x);
    y = Math.round(y);
    if (grid[y]?.[x] !== undefined) grid[y][x] = tile;
  };
  const blob = (tile, cx, cy, rx, ry, seed = 1, rough = 0.28) => {
    for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++)
      for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) {
        const angle = Math.atan2(y - cy, x - cx),
          wobble =
            1 +
            (Math.sin(angle * 3 + seed) * 0.5 + Math.sin(angle * 5 + seed * 2.3) * 0.3 + (hash(Math.floor(angle * 4), seed, 7) - 0.5)) *
              rough;
        if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= wobble * wobble) setTile(tile, x, y);
      }
  };
  // ring: the blob is painted on a copy; a smaller blob inside it, marked with '\u0001', picks the tiles that keep what was there
  const ring = (tile, cx, cy, rx, ry, thickness, seed = 1) => {
    const keep = grid.map((row) => row.slice());
    blob(tile, cx, cy, rx, ry, seed, 0.2);
    const painted = grid.map((row) => row.slice());
    grid.forEach((row, j) =>
      row.forEach((_, i) => {
        grid[j][i] = keep[j][i];
      }),
    );
    blob('\u0001', cx, cy, rx - thickness, ry - thickness, seed, 0.2);
    grid.forEach((row, j) =>
      row.forEach((current, i) => {
        grid[j][i] = current === '\u0001' ? keep[j][i] : painted[j][i];
      }),
    );
  };
  const line = (tile, pts, w = 2, only = null) => {
    // a Catmull-Rom curve through pts [[x, y]...], w tiles wide
    const controlPoints = [pts[0], ...pts, pts[pts.length - 1]];
    for (let i = 1; i < controlPoints.length - 2; i++)
      for (let t = 0; t <= 1; t += 0.04) {
        const t2 = t * t,
          t3 = t2 * t,
          catmullRom = (p0, p1, p2, p3) =>
            0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
        const x = catmullRom(controlPoints[i - 1][0], controlPoints[i][0], controlPoints[i + 1][0], controlPoints[i + 2][0]),
          y = catmullRom(controlPoints[i - 1][1], controlPoints[i][1], controlPoints[i + 1][1], controlPoints[i + 2][1]);
        for (let dy = 0; dy < w; dy++)
          for (let dx = 0; dx < w; dx++) {
            const X = Math.round(x + dx - (w - 1) / 2),
              Y = Math.round(y + dy - (w - 1) / 2);
            if (!only || grid[Y]?.[X] === only) setTile(tile, X, Y);
          }
      }
  }; // (only: replace just that tile, as a bridge stroke that turns only the water under a road into planks)
  const onto = (tile, x, y, w, h, only = 'w') => {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (grid[j]?.[i] === only) grid[j][i] = tile;
  }; // (a bridge: only over the water)
  def.paint(rect, { blob, line, ring, onto });
  for (const [tile, x, y, w, h] of def.carve || []) rect(tile, x, y, w, h); // (openings cut after the paint: the type homes' side trails, 2026-11-27)
  paintTiles(def, grid); // (Asterra Maker: tiles painted by hand)
  if (def.tidy !== false && !def.indoor && (def.objects || []).some((object) => HOUSES.has(object.kind))) tidy(def, grid);
  // no open ground running off the map where there is no way on (Sondre 2026-11-30: "We should not have open areas like this unless
  // it means that you can walk that direction into a new area. If you cant go to a new area then it should be blocked by something"):
  // on a side with no exit, an open land tile on the edge takes the border nearest it along that edge (trees, rock, cave wall), or
  // the biome's. Water running off the map stays (the sea, only crossed by Surf); a person, item, sign or warp on the edge is left.
  if (!def.indoor && def.biome !== 'sky') {
    const BORDER = 'TxCt',
      water = 'wqhK',
      taken = new Set(
        [...(def.npcs || []), ...(def.items || []), ...(def.signs || []), ...(def.warps || [])].map((entry) => `${entry.x},${entry.y}`),
      );
    const biomeBorder = def.biome === 'cave' ? 'C' : ['desert', 'volcano', 'snow', 'mountain', 'rock'].includes(def.biome) ? 'x' : 'T';
    for (const side of ['north', 'south', 'west', 'east']) {
      if (def[side]) continue;
      const edgeLength = side === 'north' || side === 'south' ? def.w : def.h,
        edgeTile = (i) => (side === 'north' ? [i, 0] : side === 'south' ? [i, def.h - 1] : side === 'west' ? [0, i] : [def.w - 1, i]);
      const edgeTiles = Array.from({ length: edgeLength }, (_, i) => {
        const [x, y] = edgeTile(i);
        return grid[y][x];
      });
      for (let i = 0; i < edgeLength; i++) {
        const tile = edgeTiles[i];
        if (SOLID.has(tile) || water.includes(tile)) continue;
        const [x, y] = edgeTile(i);
        if (taken.has(`${x},${y}`)) continue;
        let border = null;
        for (let distance = 1; distance < edgeLength && !border; distance++)
          for (const j of [i - distance, i + distance])
            if (!border && j >= 0 && j < edgeLength && BORDER.includes(edgeTiles[j])) border = edgeTiles[j];
        grid[y][x] = border || biomeBorder;
      }
    }
  }
  // a path laid across water (piers, causeways) is a plank walk: any path tile with water on two opposite sides
  if (!def.indoor && def.biome !== 'volcano' && def.biome !== 'cave') {
    const isWater = (x, y) => 'wqh'.includes(grid[y]?.[x] || 'T'),
      snapshot = grid.map((row) => row.slice());
    const isPath = (tile) => tile === 'p' || tile === 'Q';
    for (let y = 0; y < def.h; y++)
      for (let x = 0; x < def.w; x++)
        if (
          isPath(snapshot[y][x]) &&
          (((isWater(x - 1, y) || (isPath(snapshot[y][x - 1]) && isWater(x - 2, y))) &&
            (isWater(x + 1, y) || (isPath(snapshot[y][x + 1]) && isWater(x + 2, y)))) ||
            ((isWater(x, y - 1) || (isPath(snapshot[y - 1]?.[x]) && isWater(x, y - 2))) &&
              (isWater(x, y + 1) || (isPath(snapshot[y + 1]?.[x]) && isWater(x, y + 2)))) ||
            ((isWater(x - 1, y) || isWater(x + 1, y)) &&
              (isWater(x, y - 1) || isWater(x, y + 1)) &&
              [
                [1, 1],
                [-1, 1],
                [1, -1],
                [-1, -1],
              ].filter(([dx, dy]) => isWater(x + dx, y + dy)).length >= 3))
        )
          grid[y][x] = 'B';
  } // (every outdoor map with buildings)   // (polish 2026-11-27: trees off the buildings, a road to every door; the build fails on a door you can't reach)
  // a gym's great stairs (bigstair, drawn on the wall over the floor) and its stairwells down (stairdown) lead on from every floor
  // tile under or on their drawing, not only the one tile the warp was laid on (2026-12-18, Corriden Gym: "stairs are drawn higher
  // than where they are", "stairs not working", "can't go downstairs": walking up into the drawing a tile beside the warp did nothing)
  for (const o of def.objects || []) {
    if (o.kind !== 'bigstair' && o.kind !== 'stairdown') continue;
    const w0 = (def.warps || []).find((w) => w.x >= o.x && w.x < o.x + (o.w || 1) && w.y >= o.y && w.y <= o.y + (o.h || 1));
    if (!w0) continue;
    const add = [];
    for (
      let j = o.kind === 'bigstair' ? o.y + (o.h || 1) : o.y;
      j <= (o.kind === 'bigstair' ? o.y + (o.h || 1) : o.y + (o.h || 1) - 1);
      j++
    )
      for (let i = o.x; i < o.x + (o.w || 1); i++)
        if (
          grid[j]?.[i] !== undefined &&
          !SOLID.has(grid[j][i]) &&
          !(def.warps || []).some((w) => w.x === i && w.y === j) &&
          !add.some((w) => w.x === i && w.y === j)
        )
          add.push({ ...w0, x: i, y: j, twin: true });
    if (add.length) def = { ...def, warps: [...def.warps, ...add] };
  }
  const solidObj = new Set();
  for (const o of def.objects || []) {
    if (o.flat || ['vent', 'lilypads', 'cavemouth', 'lightshaft', 'bird', 'cat', 'wateringcan'].includes(o.kind)) continue;
    for (let j = o.y; j < o.y + (o.h || 1); j++)
      for (let i = o.x; i < o.x + (o.w || 1); i++)
        if (!(o.door != null && i === o.x + o.door && j === o.y + o.h - 1)) solidObj.add(j * def.w + i);
    // o.block [[dx, dy, w, h], ...]: more tiles it stands over, from its corner (a roof or eaves reaching past its footprint, that you
    // could walk behind and seem to walk through: Discord 2026-12-01, "can go through house"; tools/advwalkbehind.mjs finds them)
    const rowsBehind = o.block ? 0 : BEHIND[o.kind] || 0; // (tall kinds: the rows behind them, under their roof or top, solid too)
    for (let j = o.y - rowsBehind; j < o.y; j++)
      for (let i = o.x; i < o.x + (o.w || 1); i++)
        if (j >= 0 && !(def.warps || []).some((warp) => warp.x === i && warp.y === j)) solidObj.add(j * def.w + i);
    for (const [dx, dy, w = 1, h = 1] of o.block || [])
      for (let j = o.y + dy; j < o.y + dy + h; j++)
        for (let i = o.x + dx; i < o.x + dx + w; i++) if (i >= 0 && j >= 0 && i < def.w && j < def.h) solidObj.add(j * def.w + i);
  }
  for (const bell of def.bells || []) solidObj.add(bell.y * def.w + bell.x); // (Fenmoor Gym's bell flowers stand in the way)
  for (const wheel of def.wheels || []) solidObj.add(wheel.y * def.w + wheel.x); // (and Saltreach Gym's sluice wheels)
  const at = (x, y) => (x < 0 || y < 0 || x >= def.w || y >= def.h ? (def.indoor ? 'W' : 'T') : grid[y][x]);
  // firstWaterRow[x]: the first row from the top with water ('w') in column x, or def.h when there is none
  const firstWaterRow = [];
  for (let x = 0; x < def.w; x++) {
    let y = 0;
    while (y < def.h && grid[y][x] !== 'w') y++;
    firstWaterRow[x] = y;
  }
  const out = {
    ...def,
    grid: grid,
    at,
    firstWater: (x) => firstWaterRow[x] ?? def.h,
    // (the sky route: open sky is the void)
    solid: (x, y) =>
      SOLID.has(at(x, y)) ||
      (def.biome === 'sky' && at(x, y) === '.') ||
      solidObj.has(y * def.w + x) ||
      x < 0 ||
      y < 0 ||
      x >= def.w ||
      y >= def.h,
    warpAt: (x, y) => (def.warps || []).find((warp) => warp.x === x && warp.y === y) || null,
    signAt: (x, y) => (out.signs || []).find((sign) => sign.x === x && sign.y === y) || null,
    items: def.items || [],
  };
  // fan-driven wind lanes (Corriden Gym, 2026-11-28): def.fans { A: { on, color, lanes: [[dir, x, y, w, h], ...] } }; a lane tile
  // carries you while its fan runs and is open sky (V) or plain floor while it doesn't. def.vents [{ x, y, flip: ['A', 'B'] }]
  if (def.fans && def.floor === 'sky')
    for (const fan of Object.values(def.fans))
      for (const [, x, y, w = 1, h = 1] of fan.lanes)
        for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (grid[j]?.[i] !== undefined) grid[j][i] = 'V'; // (a wind lane is always open sky under the wind, whatever cloud shapes were painted round it)
  // vine bridges (Fenmoor Gym, 2026-11-28): def.vines { a: { green, tag, pts: [[x, y], ...], w } }; a bridge is the open dark ('V')
  // and bark ('x') under its stroke, set to '&'. Green holds; brown snaps and drops you to the same tile of def.fallTo; def.bells
  // [{ x, y, swap: ['a', 'c'] }] swap the colours of the vines they name (web/adventure/ow.js)
  if (def.vines) {
    out.vineTiles = new Map();
    for (const [vineId, vine] of Object.entries(def.vines)) {
      const pts = vine.pts,
        halfWidth = (vine.w || 2) / 2;
      for (let y = 0; y < def.h; y++)
        for (let x = 0; x < def.w; x++) {
          if (grid[y][x] !== 'V' && grid[y][x] !== 'x') continue;
          let distance = 99;
          for (let i = 1; i < pts.length; i++) {
            const [ax, ay] = pts[i - 1],
              [bx, by] = pts[i],
              dx = bx - ax,
              dy = by - ay,
              t = Math.max(0, Math.min(1, ((x + 0.5 - ax) * dx + (y + 0.5 - ay) * dy) / (dx * dx + dy * dy || 1)));
            distance = Math.min(distance, Math.hypot(ax + dx * t - x - 0.5, ay + dy * t - y - 0.5));
          }
          if (distance <= halfWidth) {
            out.vineTiles.set(`${x},${y}`, vineId);
            grid[y][x] = '&';
          }
        }
    }
  }
  // sunken basins (Saltreach Gym, 2026-11-28): def.pools { blue: { high, color, area: [x, y, w, h] } }; a walkway ('&') along a
  // basin's floor is walkable at low water and drowned at high, where the crates on it (def.crates [[x, y]]) float level with the rim.
  // Levels: rim ground 2, a dry walkway 0, a floating crate 2, stairs ('=') join any two; a step between different levels is a drop
  // and is never taken. poolLevel(x, y, high) gives a tile's level for the water { blue: true, ... } ('*' stairs, null: no footing);
  // poolStep says whether a step from one tile to the next is allowed. def.wheels [{ x, y, pools }] turn the pools they name
  // (web/adventure/ow.js; tools/advgymsolve.mjs uses the same rule)
  if (def.pools) {
    out.poolTiles = new Map();
    out.crateAt = new Set((def.crates || []).map(([x, y]) => `${x},${y}`));
    for (const [poolId, pool] of Object.entries(def.pools)) {
      const [x0, y0, w, h] = pool.area;
      for (let j = y0; j < y0 + h; j++)
        for (let i = x0; i < x0 + w; i++) if ('V&x='.includes(grid[j]?.[i])) out.poolTiles.set(`${i},${j}`, poolId);
    }
    for (const crate of out.crateAt) {
      const [x, y] = crate.split(',').map(Number);
      if (grid[y]?.[x] !== '&') throw new Error(`${def.id}: the crate at ${crate} is not on a walkway`);
    }
    out.poolLevel = (x, y, high) => {
      if (out.solid(x, y)) return null;
      const tile = at(x, y);
      if (tile === '=') return '*';
      if (tile !== '&') return 2;
      const cell = `${x},${y}`;
      return high[out.poolTiles.get(cell)] ? (out.crateAt.has(cell) ? 2 : null) : 0;
    };
    out.poolStep = (x0, y0, x1, y1, high) => {
      const fromLevel = out.poolLevel(x0, y0, high),
        toLevel = out.poolLevel(x1, y1, high);
      return fromLevel != null && toLevel != null && (fromLevel === '*' || toLevel === '*' || fromLevel === toLevel);
    };
  }
  // the sinking floor (Thornwick Gym, 2026-11-30): '%' swirling sand drops you to the same tile of def.fallTo; def.stones [{ x, y,
  // opens: [[x, y, w, h]] }] are pressure stones, each opening new pits (out.pitTiles: tile -> stone) the first time it is stepped on;
  // def.switches [{ x, y }] are switch-stones that take only in order, and the bridge ('&') stands only once the last has taken.
  // Dig mounds on the floor below are warps with mound: true. State and drawing: web/adventure/ow.js; tools/advgymsolve.mjs.
  if (def.stones || def.switches) {
    out.pitTiles = new Map();
    out.bridgeTiles = new Set();
    (def.stones || []).forEach((stone, stoneIndex) => {
      for (const [x0, y0, w, h] of stone.opens)
        for (let j = y0; j < y0 + h; j++) for (let i = x0; i < x0 + w; i++) out.pitTiles.set(`${i},${j}`, stoneIndex);
    });
    if (def.switches)
      for (let y = 0; y < def.h; y++) for (let x = 0; x < def.w; x++) if (grid[y][x] === '&') out.bridgeTiles.add(`${x},${y}`);
  }
  if (def.fans) {
    out.laneTiles = new Map();
    for (const [fanId, fan] of Object.entries(def.fans))
      for (const [dir, x, y, w = 1, h = 1] of fan.lanes)
        for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) out.laneTiles.set(`${i},${j}`, { fan: fanId, dir });
  }
  return out;
}

// ---------------------------------------------------------------- interiors every town shares
// A Pokémon Center: the nurse at the counter heals (and the Center becomes the place a blackout sends you back to), the PC
// opens the box, a few seats. `town`: the town map id; (ex, ey): the tile outside its door.
export function center(id, town, ex, ey, name) {
  return build({
    id,
    name: name || 'Pokémon Center',
    w: 13,
    h: 10,
    indoor: true,
    fill: '_',
    floor: 'center',
    room: 'healing', // (room: the Gemini replica's look, paint.js paintRoom; Sondre 2026-11-30 approved the interiors slice)
    paint(rect) {
      rect('W', 0, 0, 13, 2);
      rect('D', 6, 9, 1, 1);
    },
    // (the blind judges, 2026-12-06: "the three Pokémon Centers are pixel-identical", "no healing machine": the desk and the benches
    //  take the town's colour (roomart.js TOWN_TONE), the healing machine stands by the nurse, and each town sets out its own corner)
    objects: [
      { kind: 'counter', x: 4, y: 3, w: 5, h: 1 },
      { kind: 'healer', x: 8, y: 2, w: 2, h: 1 },
      { kind: 'pc', x: 11, y: 2, w: 1, h: 1 },
      { kind: 'plant', x: 0, y: 2, w: 1, h: 1 },
      { kind: 'plant', x: 12, y: 8, w: 1, h: 1 },
      { kind: 'bench', x: 0, y: 5, w: 3, h: 1 },
      { kind: 'bench', x: 10, y: 5, w: 3, h: 1 },
      { kind: 'mat', x: 5, y: 9, w: 3, h: 1, flat: true },
      { kind: 'rugc', x: 4, y: 5, w: 5, h: 3, flat: true },
      ...[
        [
          { kind: 'vase', x: 2, y: 2, w: 1, h: 1 },
          { kind: 'bench', x: 9, y: 8, w: 3, h: 1 },
        ],
        [
          { kind: 'shelf', x: 1, y: 2, w: 2, h: 1 },
          { kind: 'plant', x: 0, y: 8, w: 1, h: 1 },
        ],
        [
          { kind: 'sofa', x: 0, y: 8, w: 2, h: 1 },
          { kind: 'vase', x: 3, y: 2, w: 1, h: 1 },
          { kind: 'plant', x: 12, y: 2, w: 1, h: 1 },
        ],
      ][id.length % 3],
    ],
    npcs: [
      {
        id: `${id}_nurse`,
        x: 6,
        y: 2,
        face: 'down',
        sprite: 'npc_maid',
        name: 'Nurse',
        heal: true,
        walk: 'still',
        lines: ['Welcome to the Pokémon Center!', 'Let me restore your Pokémon to full health.'],
      },
      {
        id: `${id}_guest`,
        x: 2,
        y: 7,
        face: 'right',
        sprite: 'npc_pokefan_m',
        walk: 'turn',
        lines: ['I always heal up before I head out. Wild Pokémon hit hard!'],
      },
      // (the Move Relearner, in every Center: Sondre 2026-12-18, forum)
      {
        id: `${id}_relearner`,
        x: 11,
        y: 7,
        face: 'left',
        sprite: 'npc_gentleman',
        walk: 'still',
        name: 'Move Relearner',
        relearn: true,
        lines: ["I'm the Move Relearner. A Pokémon never truly forgets a move it once knew.", 'I can remind yours of one, free of charge.'],
      },
    ],
    warps: [{ x: 6, y: 9, to: town, tx: ex, ty: ey, face: 'down' }],
    signs: [{ x: 11, y: 2, pc: true }],
  });
}
// A Mart: the clerk sells `items` (world ITEMS ids)
export function mart(id, town, ex, ey, items, name) {
  // (15 wide since the blind visual review, 2026-12-06: the kit's counter is seven tiles long and its shelves nearly four, and in
  //  the old 11-wide room they ran through both side walls and over each other. The door is at x 7: martDoor, below, moves the
  //  towns' warps that still say 5.)
  return build({
    id,
    name: name || 'Poké Mart',
    w: 15,
    h: 9,
    indoor: true,
    fill: '_',
    floor: 'center',
    room: 'store',
    martDoor: 7,
    paint(rect) {
      rect('W', 0, 0, 15, 2);
      rect('D', 7, 8, 1, 1);
    },
    // (the counter's footprint is as deep as its picture, two tiles, and the clerk stands just behind it: Discord 2026-12-06 EvanC138
    //  "Visual Glitch", merged from 3e1f553c; ow.js interact talks across it. The plant at its open end closes the way round the back:
    //  with a one-tile footprint the player could walk in behind the counter and vanish under it.)
    // (2026-12-06, roomart.js: the counter is four tiles long and one deep, the clerk stands just behind it, head and shoulders over
    //  it, and the plant at its open end still closes the way round the back. Each town sets its shop floor out its own way.)
    objects: [
      { kind: 'counter', x: 0, y: 3, w: 4, h: 1 },
      { kind: 'plant', x: 4, y: 3, w: 1, h: 1 },
      { kind: 'shelf', x: 8, y: 2, w: 2, h: 1 },
      { kind: 'shelf', x: 12, y: 2, w: 2, h: 1 },
      { kind: 'shelf', x: 5, y: 2, w: 2, h: 1 },
      { kind: 'shelfl', x: 6, y: 5, w: 3, h: 1 },
      { kind: 'shelfl', x: 11, y: 5, w: 3, h: 1 },
      { kind: 'plant', x: 14, y: 7, w: 1, h: 1 },
      { kind: 'mat', x: 6, y: 8, w: 3, h: 1, flat: true },
      ...[
        [{ kind: 'shelfl', x: 1, y: 6, w: 3, h: 1 }],
        [
          { kind: 'shelfl', x: 10, y: 7, w: 3, h: 1 },
          { kind: 'vase', x: 0, y: 7, w: 1, h: 1 },
        ],
        [
          { kind: 'shelf', x: 10, y: 2, w: 2, h: 1 },
          { kind: 'shelfl', x: 1, y: 6, w: 3, h: 1 },
          { kind: 'plant', x: 0, y: 7, w: 1, h: 1 },
        ],
      ][id.length % 3],
    ],
    npcs: [
      {
        id: `${id}_clerk`,
        x: 3,
        y: 2,
        face: 'down',
        sprite: 'npc_waitress',
        name: 'Clerk',
        shop: items,
        walk: 'still',
        lines: ['Welcome! How may I help you?'],
      },
    ],
    warps: [{ x: 7, y: 8, to: town, tx: ex, ty: ey, face: 'down' }],
    signs: [
      { x: 8, y: 2, text: ['Shelves of Poké Balls, potions and snacks.'] },
      { x: 12, y: 2, text: ['Repels: "Keeps weak wild Pokémon away!"'] },
    ],
  });
}
// A gym hall: its floor in the gym's colour, statues by the door, `people`: [{ id, x, y, face, trainer: true }]; the leader at the top
export function gym(id, town, ex, ey, { name, w = 13, h = 18, floor = 'stone', people = [], paint, ...more } = {}) {
  return build({
    ...more,
    id,
    name: name || 'Gym',
    w,
    h,
    indoor: true,
    fill: '_',
    floor,
    paint(rect, shapes) {
      rect('W', 0, 0, w, 2);
      rect('D', Math.floor(w / 2), h - 1, 1, 1);
      paint?.(rect, shapes);
    },
    objects: [
      { kind: 'statue', x: Math.floor(w / 2) - 2, y: h - 3, w: 1, h: 1 },
      { kind: 'statue', x: Math.floor(w / 2) + 2, y: h - 3, w: 1, h: 1 },
      { kind: 'mat', x: Math.floor(w / 2) - 1, y: h - 1, w: 3, h: 1, flat: true },
      ...(more.objects || []),
    ],
    npcs: people,
    warps: [{ x: Math.floor(w / 2), y: h - 1, to: town, tx: ex, ty: ey, face: 'down' }, ...(more.warps || [])], // (more.warps: a gym's stairs to its upper floors)
    signs: [
      {
        x: Math.floor(w / 2) - 2,
        y: h - 3,
        text: ['A statue of the Pokémon League.', 'Challengers who beat this gym get their names written here.'],
      },
      {
        x: Math.floor(w / 2) + 2,
        y: h - 3,
        text: ['A statue of the Pokémon League.', 'Challengers who beat this gym get their names written here.'],
      },
    ],
  });
}

export const MAPS = {
  // Brackwater: the home town, where the reeds meet the sea (rebuilt 2026-11-27, Sondre: "bigger towns, more dynamic mapping").
  // A village on a curving shore: your house and Wren's up the north lane, the lab on the east green, a little plaza with
  // lanterns, the harbour and its beach, the reed marsh to the east, the old lighthouse on the rocky point. North: Route 1.
  brackwater: build({
    scale: 1.25,
    id: 'brackwater',
    name: 'Brackwater',
    w: 56,
    h: 40,
    area: 'brackwater',
    tidy: true, // (scale: Gemini replica + spacing, 2026-11-30: towns 1.25x)
    paint(rect, { blob, line, onto }) {
      rect('T', 0, 0, 56, 40);
      blob('.', 28, 17, 24, 14, 21, 0.12);
      blob('.', 11, 27, 9, 7, 22, 0.15);
      blob('.', 45, 27, 10, 7, 23, 0.15);
      rect('.', 25, 0, 7, 5);
      blob('s', 28, 37, 30, 6.5, 24, 0.14);
      blob('s', 47, 33, 5, 3, 26, 0.2);
      blob('w', 28, 42, 31, 5.5, 25, 0.12);
      rect('w', 0, 39, 56, 1);
      blob('.', 47, 31, 3.2, 2, 27, 0.15);
      blob('x', 47, 31.5, 2.6, 1.8, 27, 0.07); // the rocky point the lighthouse stands on (raised; Gemini replica, blind round 1: a rounder pad, 0.07)
      blob('w', 50, 19, 3.2, 4.5, 28, 0.25);
      blob('g', 47, 13, 3, 1.8, 29);
      blob('g', 52, 26, 2.5, 2, 30); // the reed marsh
      blob('g', 23, 3, 3, 2, 31);
      blob('g', 34, 3, 3.5, 2, 32); // the first tall grass, by the road north
      blob('T', 5, 7, 2.5, 3, 33);
      blob('T', 52, 9, 2, 3, 34);
      blob('T', 21, 30, 2.2, 1.5, 35);
      blob('T', 41, 23, 1.6, 1.4, 36);
      blob('T', 31, 9, 1.2, 1.2, 37);
      line(
        'p',
        [
          [28, -1],
          [28, 6],
          [27, 12],
          [28, 17],
        ],
        2,
      ); // the road north
      line(
        'p',
        [
          [6, 15],
          [14, 14],
          [22, 14],
          [28, 17],
          [36, 16],
          [42, 16],
          [48, 15],
        ],
        2,
      ); // the cross street
      line(
        'p',
        [
          [28, 19],
          [29, 25],
          [28, 32],
        ],
        2,
      );
      line(
        'p',
        [
          [22, 33],
          [36, 33],
        ],
        1,
      ); // down to the harbour
      line(
        'p',
        [
          [14, 12],
          [14, 14],
        ],
        1,
      );
      line(
        'p',
        [
          [22, 12],
          [22, 14],
        ],
        1,
      );
      line(
        'p',
        [
          [40, 16],
          [40, 17],
        ],
        1,
      );
      line(
        'p',
        [
          [7, 14],
          [7, 15],
        ],
        1,
      );
      line(
        'p',
        [
          [17, 24],
          [20, 20],
          [26, 18],
        ],
        1,
      );
      line(
        'p',
        [
          [35, 26],
          [32, 22],
          [30, 20],
        ],
        1,
      );
      line(
        'p',
        [
          [46, 11],
          [46, 15],
        ],
        1,
      );
      blob('p', 28, 18, 4, 2.4, 38, 0.1); // the plaza
      blob(',', 34, 10, 2, 1.2, 39);
      blob(',', 22, 26, 2, 1.2, 40);
      blob(',', 40, 20, 1.6, 1, 41);
      rect('f', 3, 21, 7, 1);
      rect('f', 3, 26, 7, 1);
      rect('f', 3, 22, 1, 4);
      rect('f', 9, 22, 1, 2);
      rect(',', 4, 22, 5, 4); // the garden, a gate on its east side
      rect('b', 18, 9, 1, 3);
      rect('b', 26, 9, 1, 3);
      rect('b', 34, 13, 1, 2);
      rect('f', 9, 17, 7, 1);
      rect('f', 9, 20, 7, 1);
      rect('f', 9, 18, 1, 2);
      rect('f', 15, 18, 1, 1);
      rect(',', 10, 18, 5, 2); // a fenced flower patch on the green (gate east)
      rect('T', 21, 17);
      blob(',', 23, 18, 1.6, 1, 60);
      rect('T', 4, 17); // the old tree on the green
      rect('M', 16, 12);
      rect('M', 24, 12);
      rect('S', 30, 6);
      rect('S', 37, 17);
      rect('S', 31, 31);
      onto('.', 31, 28, 7, 3, 'T'); // (Gemini replica, blind round 1: no wood south of the slate house; at scale 1.25 a leftover pocket of the tree fill grew into a clump there)
    },
    objects: [
      { kind: 'house', x: 12, y: 8, w: 5, h: 4, door: 2, roof: 'red' }, // your house (door 14,11)
      { kind: 'house', x: 20, y: 8, w: 5, h: 4, door: 2, roof: 'blue' }, // Wren's house (door 22,11)
      { kind: 'lab', x: 36, y: 11, w: 8, h: 5, door: 4, roof: 'teal' }, // Professor Alden's lab (door 40,15)
      { kind: 'house', x: 5, y: 10, w: 5, h: 4, door: 2, roof: 'orange' }, // (door 7,13)
      { kind: 'bighouse', x: 14, y: 21, w: 7, h: 4, door: 3, roof: 'green', glass: true }, // (door 17,24; glass windows, as in the Gemini reference)
      { kind: 'house', x: 44, y: 7, w: 5, h: 4, door: 2, roof: 'purple', glass: true }, // (door 46,10; glass windows, as in the Gemini reference)
      { kind: 'house', x: 33, y: 23, w: 5, h: 4, door: 2, roof: 'slate', glass: true }, // (door 35,26; glass windows, as in the Gemini reference)
      { kind: 'lighthouse', x: 46, y: 30, w: 2, h: 2 },
      { kind: 'well', x: 33, y: 19, w: 2, h: 1 },
      { kind: 'wateringcan', x: 10, y: 22 }, // (Gemini replica: no washing line or pumpkins in its six pieces) { kind: 'bird', x: 26, y: 19 }, { kind: 'bird', x: 30, y: 21 }, { kind: 'bird', x: 20, y: 15 }, { kind: 'cat', x: 13, y: 12 }, { kind: 'bird', x: 34, y: 33 },
      { kind: 'reeds', x: 48, y: 16, w: 1, h: 1 },
      { kind: 'reeds', x: 52, y: 22, w: 1, h: 1 },
      { kind: 'reeds', x: 47, y: 21, w: 1, h: 1 },
      { kind: 'lilypads', x: 49, y: 19, w: 2, h: 1 },
      { kind: 'lantern', x: 24, y: 16, w: 1, h: 1 },
      { kind: 'lantern', x: 32, y: 16, w: 1, h: 1 },
      { kind: 'lantern', x: 25, y: 20, w: 1, h: 1 },
      { kind: 'lantern', x: 31, y: 20, w: 1, h: 1 },
      { kind: 'flag', x: 33, y: 31, w: 1, h: 1 },
    ],
    warps: [
      { x: 14, y: 11, to: 'home', tx: 4, ty: 7, face: 'up' },
      { x: 40, y: 15, to: 'lab', tx: 5, ty: 9, face: 'up' },
      { x: 22, y: 11, to: 'wrens_house', tx: 4, ty: 7, face: 'up' },
    ], // (Wren's house: GYM3_RELEASE.md step 8)
    npcs: [
      { id: 'brackwater_fisher', x: 24, y: 34, face: 'down', walk: 'still' },
      { id: 'brackwater_kid', x: 28, y: 22, face: 'left', walk: 'wander' },
      { id: 'brackwater_grandma', x: 19, y: 26, face: 'down', walk: 'turn' },
      {
        id: 'brackwater_sailor',
        x: 37,
        y: 34,
        face: 'left',
        walk: 'turn',
        name: 'Old Sailor',
        sprite: 'npc_gentleman',
        lines: [
          'That lighthouse has stood on the point longer than the town has.',
          'On stormy nights its light brings the fishing boats home.',
        ],
      },
      {
        id: 'brackwater_gardener',
        x: 11,
        y: 23,
        face: 'left',
        walk: 'turn',
        name: 'Gardener',
        sprite: 'npc_lady',
        lines: ['The sea air is good for flowers. Mine grow taller every year!'],
      },
      {
        id: 'brackwater_marsh_kid',
        x: 44,
        y: 18,
        face: 'right',
        walk: 'wander',
        sprite: 'npc_school_kid_f',
        lines: ['Lotad live in the reeds by the marsh. They look like little lily pads!'],
      },
      {
        id: 'brackwater_lookout',
        x: 36,
        y: 6,
        face: 'down',
        walk: 'turn',
        sprite: 'npc_youngster',
        lines: ['The road north goes through the tall grass to Route 1.', 'Grown-ups say: never go in there without a Pokémon!'],
      },
      { id: 'brackwater_pim', x: 19, y: 12, face: 'down' }, // (Gemini replica, blind round 1: no longer behind Wren's house, where his head drew over its roof)   // Wren's little brother; Mom waits outside the first time you come home with a badge (docs/adventure/WORLD_LIFE.md)
      { id: 'brackwater_mom_out', x: 15, y: 13, face: 'down', showBeaten: 'leader_tamsin', hideFlag: 'gift:mom_welcome_home' },
    ],
    items: [
      { id: 'brackwater_hidden_pier', x: 29, y: 36, item: 'potion', hidden: true },
      { id: 'brackwater_hidden_lighthouse', x: 47, y: 29, item: 'rarecandy', hidden: true },
      { id: 'brackwater_hidden_reeds', x: 53, y: 26, item: 'antidote', hidden: true },
      { id: 'brackwater_hidden_pearl', x: 52, y: 32, item: 'pearl', hidden: true },
    ],
    signs: [
      { x: 30, y: 6, text: ['BRACKWATER', 'Where the reeds meet the sea.'] },
      { x: 37, y: 17, text: ["PROFESSOR ALDEN'S LAB", 'Pokémon research for the whole Asterra region.'] },
      { x: 31, y: 31, text: ['BRACKWATER HARBOUR', 'Fresh fish every morning. Mind the gulls.'] },
      { x: 16, y: 12, text: ["Your family's mailbox. Nothing today."] },
      { x: 24, y: 12, text: ['The neighbours\' mailbox. "WREN" is painted on it.'] },
      { x: 7, y: 13, text: ['The door is locked. A cat watches you from the window.'] },
      { x: 17, y: 24, text: ['The door is locked. Someone inside is singing.'] },
      { x: 46, y: 10, text: ['The door is locked. Fishing nets hang drying by the step.'] },
      { x: 35, y: 26, text: ['The door is locked.'] },
    ],
    north: { to: 'route1', dx: -6, needStarter: true },
  }),
  // the player's house, ground floor
  // Wren's house (REGION step 1; GYM3_RELEASE.md step 8): Wren's dad at the kitchen table, Wren's things everywhere
  wrens_house: build({
    // (a replica of Gemini's room, map.room 'wren', Sondre 2026-11-30)
    id: 'wrens_house',
    name: "Wren's house",
    w: 11,
    h: 9,
    indoor: true,
    fill: '_',
    room: 'wren',
    paint(rect) {
      rect('W', 0, 0, 11, 2);
      rect('D', 4, 8, 1, 1);
    },
    objects: [
      // (footprints as big as the kit's pictures, nothing stacked: the blind visual review, 2026-12-06)
      { kind: 'shelf', x: 7, y: 2, w: 2, h: 1 },
      { kind: 'tv', x: 4, y: 2, w: 2, h: 1 },
      { kind: 'plant', x: 9, y: 2, w: 1, h: 1 },
      { kind: 'bed', x: 0, y: 2, w: 2, h: 2 }, // (2026-12-06: furniture at the player's size, roomart.js)
      { kind: 'table', x: 8, y: 5, w: 2, h: 1 },
      { kind: 'rug', x: 4, y: 5, w: 2, h: 1, flat: true },
      { kind: 'sofa', x: 0, y: 6, w: 2, h: 1 },
      { kind: 'vase', x: 10, y: 7, w: 1, h: 1 },
      { kind: 'plant', x: 2, y: 2, w: 1, h: 1 },
      { kind: 'mat', x: 3, y: 8, w: 2, h: 1, flat: true },
    ],
    warps: [{ x: 4, y: 8, to: 'brackwater', tx: 22, ty: 12, face: 'down', exit: true }],
    npcs: [{ id: 'brackwater_wrens_dad', x: 6, y: 5, face: 'right' }],
    signs: [
      ...[
        [7, 2],
        [8, 2],
      ].map(([x, y]) => ({
        x,
        y,
        text: ["Wren's shelf. Every Pokémon magazine since forever, in order.", 'One cover has "MY RIVAL??" scribbled on it. Hm.'],
      })),
      ...[
        [4, 2],
        [5, 2],
      ].map(([x, y]) => ({
        x,
        y,
        text: ['A battle is on TV. The Champion of Asterra is winning.', 'A sticky note on the screen says: "ME, ONE DAY. -WREN"'],
      })),
      ...[
        [0, 2],
        [1, 2],
        [0, 3],
        [1, 3],
      ].map(([x, y]) => ({ x, y, text: ["Wren's bed. It hasn't been made. Ever, by the look of it."] })),
    ],
  }),
  home: build({
    id: 'home',
    name: 'Your house',
    w: 11,
    h: 9,
    indoor: true,
    fill: '_',
    room: 'home',
    paint(rect) {
      rect('W', 0, 0, 11, 2);
      rect('D', 4, 8, 1, 1);
    },
    objects: [
      // (footprints as big as the kit's pictures, nothing stacked: the blind visual review, 2026-12-06)
      { kind: 'shelf', x: 0, y: 2, w: 2, h: 1 },
      { kind: 'tv', x: 2, y: 2, w: 2, h: 1 },
      { kind: 'plant', x: 6, y: 2, w: 1, h: 1 },
      { kind: 'bed', x: 9, y: 2, w: 2, h: 2 }, // (2026-12-06: furniture at the player's size, roomart.js)
      { kind: 'table', x: 1, y: 5, w: 2, h: 1 },
      { kind: 'rug', x: 5, y: 4, w: 2, h: 2, flat: true },
      { kind: 'sofa', x: 0, y: 7, w: 2, h: 1 },
      { kind: 'stove', x: 4, y: 2, w: 2, h: 1 },
      { kind: 'plant', x: 10, y: 7, w: 1, h: 1 }, // (x 7 stays clear: the poster on the wall is read from there)
      { kind: 'mat', x: 3, y: 8, w: 2, h: 1, flat: true },
    ],
    warps: [{ x: 4, y: 8, to: 'brackwater', tx: 14, ty: 12, face: 'down', exit: true }],
    npcs: [{ id: 'brackwater_mom', x: 6, y: 5, face: 'left', scene: 'mom', walk: 'still' }],
    signs: [
      ...[
        [2, 2],
        [3, 2],
      ].map(([x, y]) => ({ x, y, text: ['A battle is on TV.', 'Two Pokémon are dodging and striking in real time. Exciting!'] })),
      {
        x: 7,
        y: 1,
        text: [
          'A poster of the Pixelmon Battle tournament bracket.',
          'Someone has pencilled your name in at the very top. ...It was you. It was definitely you.',
        ],
      }, // (an easter egg, docs/adventure/WORLD_LIFE.md)
      ...[
        [9, 2],
        [10, 2],
        [9, 3],
        [10, 3],
      ].map(([x, y]) => ({ x, y, heal: true, text: ['Your bed. Time for a quick nap...'] })),
      { x: 0, y: 2, text: ['Books about Pokémon of the region.'] },
      { x: 1, y: 2, text: ['Books about Pokémon of the region.'] },
    ],
  }),
  // Professor Alden's lab: the starter choice (three glass jars on the white table), helpers, machines. A replica of Gemini's lab
  // (map.room 'lab', Sondre 2026-11-30: the interiors built "the same way as the outdoor replicas")
  lab: build({
    id: 'lab',
    name: "Alden's Lab",
    w: 11,
    h: 11,
    indoor: true,
    fill: '_',
    onEnter: 'labEnter',
    room: 'lab',
    arena: 'aether' /* (battles in the lab, Wren's first: an indoor lab arena, not Route 30's grass, Sondre 2026-11-30) */,
    paint(rect) {
      rect('W', 0, 0, 11, 2);
      rect('D', 5, 10, 1, 1);
    },
    objects: [
      { kind: 'shelf', x: 0, y: 1, w: 2, h: 2 },
      { kind: 'shelf', x: 2, y: 1, w: 2, h: 2 },
      { kind: 'shelf', x: 7, y: 1, w: 2, h: 2 },
      { kind: 'shelf', x: 9, y: 1, w: 2, h: 2 },
      { kind: 'balltable', x: 4, y: 4, w: 2, h: 1 },
      { kind: 'plant', x: 0, y: 8, w: 1, h: 1 },
      { kind: 'plant', x: 10, y: 8, w: 1, h: 1 },
      { kind: 'machine', x: 8, y: 6, w: 2, h: 1 },
      { kind: 'mat', x: 4, y: 10, w: 2, h: 1, flat: true },
      { kind: 'spectank', x: 0, y: 4, w: 1, h: 1 },
      { kind: 'spectank', x: 1, y: 4, w: 1, h: 1 },
      { kind: 'deskdr', x: 9, y: 4, w: 2, h: 1 },
      { kind: 'pc', x: 10, y: 6, w: 1, h: 1 },
      { kind: 'crate', x: 1, y: 8, w: 1, h: 1 }, // (a working lab: specimen tanks, a desk of papers, a terminal by the machine. The blind judges, round 4: 'half the lab is bare floor')
    ],
    npcs: [
      { id: 'brackwater_alden', x: 6, y: 3, face: 'down', scene: 'lab', walk: 'still' },
      { id: 'brackwater_aide', x: 2, y: 7, face: 'right', walk: 'turn' },
      { id: 'rival_1', x: 5, y: 8, face: 'up', trainer: true, showFlag: 'starter', hideBeaten: true },
    ],
    warps: [{ x: 5, y: 10, to: 'brackwater', tx: 40, ty: 16, face: 'down' }],
    signs: [
      { x: 4, y: 4, text: LAB_TABLE },
      { x: 5, y: 4, text: LAB_TABLE },
      { x: 8, y: 6, text: ['A big machine. It hums happily.'] },
      { x: 9, y: 6, text: ['A big machine. It hums happily.'] },
      { x: 0, y: 2, text: ['"Field notes: Pokémon of Asterra, volume 1."'] },
      { x: 9, y: 2, text: ['"How to raise Pokémon: start with love. Then berries."'] },
      // (the lab's terminal opens the box as a Center's PC does: Brackwater has no Center, "lab PC doesn't work", "can't access PC box"
      //  at Brackwater (44,20), 2026-12-15..18)
      { x: 10, y: 6, pc: true, text: ["{player} turned on Prof. Alden's PC.", 'Accessed the Pokémon Storage System.'] },
    ],
  }),

  // Route 1 "Reedpath" (rebuilt 2026-11-27): a long winding way north out of Brackwater. Tall grass along the road, a pond in a
  // side pocket to the west, a stream with a wooden bridge, ledges to jump down on the way home, a little wood whose small trees
  // hide an item (cut them later), and the climb to the north gate. South: Brackwater. North: Route 2.
  route1: build({
    scale: 1.15,
    id: 'route1',
    name: 'Route 1',
    w: 44,
    h: 70,
    area: 'route1',
    arena: 'route103',
    tidy: true,
    paint(rect, { blob, line, onto }) {
      rect('T', 0, 0, 44, 70);
      line(
        '.',
        [
          [22, 70],
          [22, 63],
          [17, 57],
          [12, 49],
          [13, 43],
          [20, 40],
          [22, 36],
          [29, 29],
          [32, 22],
          [30, 16],
          [25, 12],
          [29, 6],
          [32, 2],
          [32, -1],
        ],
        8,
      );
      blob('.', 18, 58, 8, 5, 1);
      blob('.', 11, 47, 7, 6, 2);
      blob('.', 25, 37, 9, 4, 3);
      blob('.', 33, 24, 8, 7, 4);
      blob('.', 26, 12, 8, 5, 5);
      blob('.', 33, 4, 6, 4, 6);
      rect('.', 29, 0, 8, 3);
      blob('.', 6, 31, 5, 6, 7);
      line(
        '.',
        [
          [11, 41],
          [7, 35],
        ],
        3,
      ); // the pond pocket (west)
      blob('s', 6, 30, 3.5, 3.2, 8, 0.2);
      blob('w', 6, 30, 2.6, 2.3, 8, 0.24);
      blob('.', 40, 46, 3.5, 3, 9);
      line(
        '.',
        [
          [30, 44],
          [37, 46],
        ],
        2,
      ); // the little wood's clearing (east)
      blob('g', 25, 59, 4, 3, 10);
      blob('g', 12, 52, 4, 3, 11);
      blob('g', 7, 44, 3, 2.5, 12);
      blob('g', 27, 26, 4, 3, 13);
      blob('g', 37, 20, 3, 4, 14);
      blob('g', 21, 10, 4, 2.5, 15);
      blob('g', 36, 5, 3, 2, 16);
      blob('g', 17, 40, 2.5, 1.6, 17);
      blob('T', 29, 50, 2.5, 3, 18);
      blob('T', 17, 47, 2, 2, 19);
      blob('T', 38, 29, 2, 2, 20);
      blob('T', 23, 20, 2.2, 2.5, 21);
      blob('T', 14, 62, 1.6, 1.6, 22);
      line(
        'p',
        [
          [22, 70],
          [22, 63],
          [17, 57],
          [13, 50],
          [13, 44],
          [19, 40],
          [22, 38],
          [22, 34],
          [29, 29],
          [32, 22],
          [30, 16],
          [25, 12],
          [29, 6],
          [32, 2],
          [32, -1],
        ],
        2,
      );
      line(
        'w',
        [
          [-1, 37],
          [10, 38],
          [20, 37],
          [30, 36],
          [45, 35],
        ],
        2,
      ); // the stream (after the path: the bridges span it)
      rect('w', 14, 36, 17, 2);
      rect('.', 12, 38, 10, 1);
      rect('.', 10, 39, 2, 1); // (the stream level across the crossing: no jog at the bridge)
      rect('B', 22, 36, 2, 2); // the bridge over the stream
      rect('t', 34, 45, 1, 3); // small trees: the Leaf Cutter clears them
      rect('L', 2, 42, 8, 1);
      rect('L', 35, 14, 6, 1); // ledges: jump down, never climb
      blob(',', 19, 64, 2, 1.2, 23);
      blob(',', 31, 33, 2, 1, 24);
      blob(',', 27, 9, 1.6, 1, 25);
      rect('S', 24, 65);
      rect('S', 34, 3);
      rect('R', 36, 26);
      rect('R', 9, 55);
      onto('B', 7, 36, 3, 3); // a footbridge to the pond pocket
      rect('T', 0, 0, 30, 1);
      rect('T', 36, 0, 8, 1);
      rect('T', 0, 69, 19, 1);
      rect('T', 26, 69, 18, 1); // (the gates: north 30-35 to Route 2, south 19-25 to Brackwater)
    },
    objects: [
      { kind: 'reeds', x: 3, y: 29, w: 1, h: 1 },
      { kind: 'reeds', x: 9, y: 32, w: 1, h: 1 },
      { kind: 'lilypads', x: 5, y: 30, w: 2, h: 1 },
      { kind: 'flag', x: 25, y: 66, w: 1, h: 1 },
    ],
    npcs: [
      { id: 'route1_youngster_pip', x: 14, y: 55, face: 'right', trainer: true },
      { id: 'route1_lass_juni', x: 33, y: 27, face: 'left', trainer: true },
      { id: 'route1_schoolkid_otto', x: 27, y: 5, face: 'right', trainer: true },
      { id: 'route1_sample', x: 25, y: 63, face: 'down', walk: 'wander' },
      { id: 'route1_birdwatcher', x: 6, y: 33, face: 'up' },
    ],
    items: [
      { id: 'potion', x: 5, y: 26, item: 'potion' },
      { id: 'pokeball', x: 41, y: 46, item: 'pokeball' },
      { id: 'route1_hidden_potion', x: 20, y: 44, item: 'potion', hidden: true },
      { id: 'route1_hidden_pond', x: 3, y: 31, item: 'oranberry', hidden: true },
      { id: 'route1_hidden_bridge', x: 12, y: 38, item: 'escaperope', hidden: true },
    ],
    signs: [
      { x: 24, y: 65, text: ['ROUTE 1 "REEDPATH"', 'North: Route 2.  South: Brackwater.'] },
      { x: 34, y: 3, text: ['ROUTE 1 "REEDPATH"', 'Watch out for wild Pokémon in the tall grass!'] },
    ],
    south: { to: 'brackwater', dx: 6 },
    north: { to: 'route2', dx: -26 },
  }),
  // Route 2 "Hollow Way": a wooded trail east to Corriden City through a clearing in the old trees; Echo Hollow's mouth in the rock
  route2: build({
    scale: 1.25,
    id: 'route2',
    name: 'Route 2',
    w: 52,
    h: 24,
    area: 'route2',
    biome: 'woods',
    arena: 'route30',
    paint(rect, { blob, line }) {
      rect('T', 0, 0, 52, 24);
      blob('.', 26, 12, 24.5, 9.5, 4, 0.14);
      rect('.', 4, 19, 6, 5);
      rect('.', 48, 10, 4, 3);
      rect('T', 48, 13, 4, 1);
      blob('g', 14, 6, 5, 3, 1);
      blob('g', 29, 17, 6, 3, 2);
      blob('g', 41, 6, 4, 2.6, 3);
      blob('g', 4, 13, 2, 3, 4);
      blob('g', 21, 18, 2.5, 2, 11);
      blob('T', 23, 5, 2, 2.6, 5);
      blob('T', 34, 6, 2.2, 2, 6);
      blob('T', 15, 17, 3, 2, 7);
      blob('T', 46, 18, 3, 3, 8);
      blob('T', 9, 6, 1.6, 2, 12);
      blob('w', 41, 17, 3.2, 2.2, 9, 0.25);
      blob(',', 28, 5, 2, 1.5, 10);
      blob(',', 45, 8, 1.5, 1, 13);
      line(
        'p',
        [
          [6, 24],
          [6, 18],
          [9, 13],
          [16, 11],
          [24, 13],
          [32, 11],
          [40, 12],
          [46, 11],
          [52, 11],
        ],
        2,
      );
      rect('x', 33, 2, 7, 2);
      rect('D', 36, 3, 1, 1);
      line(
        'p',
        [
          [36, 4],
          [36, 7],
          [34, 10],
        ],
        1,
      );
      rect('t', 47, 15, 1, 1);
      rect('S', 9, 14);
      rect('S', 35, 4); // (the joke sign by the cave mouth)
    },
    objects: [
      { kind: 'cavemouth', x: 36, y: 3, w: 1, h: 1 },
      { kind: 'reeds', x: 38, y: 16, w: 1, h: 1 },
      { kind: 'lilypads', x: 40, y: 17, w: 2, h: 1 },
    ],
    npcs: [
      { id: 'route2_bugcatcher_rory', x: 17, y: 9, face: 'down', trainer: true },
      { id: 'route2_camper_hugo', x: 31, y: 9, face: 'down', trainer: true },
      { id: 'route2_picnicker_dot', x: 44, y: 14, face: 'up', trainer: true },
      { id: 'route2_twins_bea_bo', x: 24, y: 16, face: 'up', trainer: true },
      { id: 'route2_berry_man', x: 28, y: 8, face: 'down', walk: 'turn' },
      { id: 'route2_hint', x: 8, y: 16, face: 'right', walk: 'turn' },
      // (world life, docs/adventure/WORLD_LIFE.md) the Eevee spotter: points you at the Eevee Clover at the Day-Care wants to see
      {
        id: 'route2_eevee_spotter',
        x: 12,
        y: 10,
        face: 'right',
        walk: 'turn',
        name: 'Poké Fan Lin',
        sprite: 'npc_pokefan_f',
        lines: [
          'Something fluffy and brown keeps darting through the grass here. Not a Sentret. Fluffier.',
          "If you see it, be gentle. I think it's an Eevee!",
        ],
        says: [
          {
            if: { flag: 'gift:show_eevee_daycare' },
            lines: [
              'Clover from the Day-Care finally got to see an Eevee! She wrote me a letter about it.',
              'Six pages. Mostly drawings of ears.',
            ],
          },
        ],
      },
    ],
    items: [
      { id: 'greatball', x: 48, y: 15, item: 'greatball' },
      { id: 'antidote', x: 12, y: 15, item: 'antidote', hidden: true },
      { id: 'route2_reed_ball', x: 37, y: 18, item: 'pokeball', hidden: true },
      { id: 'route2_cave_berry', x: 33, y: 4, item: 'oranberry', hidden: true },
    ],
    signs: [
      { x: 9, y: 14, text: ['ROUTE 2 "HOLLOW WAY"', 'East: Corriden City.  South: Route 1.'] },
      { x: 35, y: 4, text: ['ECHO HOLLOW', 'Please do not shout. (Everyone shouts.)'] },
    ],
    warps: [{ x: 36, y: 3, to: 'echohollow', tx: 10, ty: 22, face: 'up' }],
    south: { to: 'route1', dx: 26 },
    east: { to: 'corriden', dy: 11 },
  }),
  // Corriden City (rebuilt 2026-11-27): the first city, where the winds cross. The Gale River runs through it under two wooden
  // bridges. West bank: the market avenue with the Pokémon Center and the Mart, the fountain plaza, the old town's lanes to the
  // south-west, windmill hill to the north-west. East bank: the gym district with Tamsin's turbine dome, and a riverside park.
  corriden: build({
    id: 'corriden',
    name: 'Corriden City',
    w: 64,
    h: 48,
    area: 'corriden',
    /* (Sondre's Maker grass patch and wild list, edits.js: SIMTEST_1205 #5) */ arena: 'route103',
    fly: { x: 22, y: 23 },
    tidy: true,
    paint(rect, { blob, line, onto }) {
      rect('T', 0, 0, 64, 48);
      blob('.', 32, 24, 29, 20, 41, 0.1);
      blob('.', 16, 37, 12, 7, 57, 0.12);
      blob('.', 12, 9, 9, 7, 42, 0.15);
      blob('.', 52, 8, 10, 7, 43, 0.15);
      rect('.', 0, 21, 4, 3);
      rect('.', 60, 29, 4, 3);
      blob(',', 11, 8, 5.5, 3.5, 44, 0.2);
      blob('.', 11, 7, 2.5, 1.5, 45); // windmill hill's meadow
      line(
        'p',
        [
          [-1, 22],
          [10, 22],
          [18, 23],
          [26, 25],
          [36, 27],
          [46, 29],
          [56, 30],
          [65, 30],
        ],
        3,
      ); // the avenue, west to east
      line(
        'p',
        [
          [26, 25],
          [29, 18],
          [34, 12],
          [43, 10],
          [51, 11],
        ],
        2,
      ); // up to the gym district
      line(
        'p',
        [
          [10, 22],
          [10, 15],
          [11, 10],
        ],
        2,
      ); // up windmill hill
      line(
        'x',
        [
          [3, 13],
          [7, 14],
          [12, 14.5],
          [17, 13.5],
          [20, 11],
          [21, 6],
        ],
        1,
      );
      rect('x', 6, 13, 3, 1);
      rect('=', 9, 13, 3, 3); // the hill's raised rim, stairs up from the avenue
      line(
        'p',
        [
          [18, 24],
          [14, 31],
          [12, 39],
        ],
        2,
      );
      line(
        'p',
        [
          [14, 31],
          [23, 33],
          [27, 38],
        ],
        2,
      ); // the old town's lanes
      line(
        'p',
        [
          [46, 29],
          [48, 35],
          [52, 39],
        ],
        2,
      );
      line(
        'p',
        [
          [56, 30],
          [58, 21],
        ],
        1,
      ); // the park path, a lane north
      blob('Q', 26, 27, 6.5, 3.8, 46, 0.08); // the fountain plaza, paved
      line(
        'w',
        [
          [44, -1],
          [42, 7],
          [39, 15],
          [37, 24],
          [39, 33],
          [44, 41],
          [47, 49],
        ],
        3,
      ); // the Gale River (after the roads: the bridges span it)
      rect('B', 36, 26, 4, 3);
      rect('B', 39, 10, 4, 2); // the bridges
      blob(',', 49, 38, 4, 2.6, 47);
      blob(',', 31, 36, 2, 1.2, 48);
      blob(',', 19, 16, 2.2, 1.2, 49);
      blob(',', 55, 16, 2, 1.2, 50);
      blob('T', 54, 41, 2.6, 2, 51);
      blob('T', 45, 44, 2, 1.4, 52);
      blob('T', 4, 33, 2, 2.6, 53);
      blob('T', 30, 43, 2.4, 1.6, 54);
      blob('T', 21, 6, 1.8, 2, 55);
      blob('T', 60, 14, 1.6, 2.4, 56);
      rect('b', 15, 29, 1, 3);
      rect('b', 30, 31, 4, 1);
      rect('b', 52, 17, 1, 3);
      rect('R', 17, 9);
      rect('R', 5, 11);
      rect('T', 19, 7);
      rect('f', 7, 8, 1, 3);
      rect('f', 7, 8, 5, 1);
      rect('f', 13, 8, 2, 1); // the hilltop: a fenced windmill yard, boulders, a tree
      rect('T', 0, 18, 3, 3);
      rect('T', 0, 24, 3, 4);
      rect('T', 61, 26, 3, 3);
      rect('T', 61, 32, 3, 4); // (the gates: west 21-23, east 29-31)
      rect('S', 6, 20);
      rect('S', 53, 12);
      rect('S', 16, 31);
      rect('S', 50, 35);
      rect('S', 33, 21);
    },
    objects: [
      { kind: 'center', x: 18, y: 17, w: 6, h: 5, door: 3 }, // door (21,21): under the kit sprite's drawn door (it was at 22, the building's bottom-right: Asterra Maker, Sondre 2026-12-03)
      { kind: 'mart', x: 28, y: 20, w: 4, h: 4, door: 1 }, // door (29,23)
      { kind: 'gym', style: 'wind', x: 46, y: 2, w: 9, h: 8, door: 4 }, // door (50,9)
      { kind: 'house', x: 8, y: 34, w: 5, h: 4, door: 2, roof: 'orange', glass: true, boxes: 'green', mossy: 0.76 }, // door (10,37)   (Gemini replica: every Corriden house has glass windows, plain green planters, shutters in the roof's colour and a stone chimney; a little moss on the old town's roofs)
      { kind: 'house', x: 17, y: 36, w: 5, h: 4, door: 2, roof: 'purple', glass: true, boxes: 'green', mossy: 0.76 }, // door (19,39)
      { kind: 'bighouse', x: 23, y: 38, w: 7, h: 4, door: 3, roof: 'green', glass: true, boxes: 'green' }, // door (26,41)
      { kind: 'house', x: 3, y: 26, w: 5, h: 4, door: 2, roof: 'red', glass: true, boxes: 'green' }, // (door 5,29)
      { kind: 'bighouse', x: 52, y: 32, w: 6, h: 4, door: 3, roof: 'teal', glass: true, boxes: 'green' }, // (door 55,35)
      { kind: 'house', x: 56, y: 17, w: 5, h: 4, door: 2, roof: 'blue', glass: true, boxes: 'green' }, // (door 58,20)
      { kind: 'house', x: 31, y: 13, w: 5, h: 4, door: 2, roof: 'slate', glass: true, boxes: 'green' }, // (door 33,16)
      { kind: 'fountain', x: 24, y: 26, w: 5, h: 3 },
      { kind: 'pumpkins', x: 54, y: 31, w: 2, h: 1 },
      { kind: 'bird', x: 20, y: 28 },
      { kind: 'bird', x: 32, y: 27 },
      { kind: 'cat', x: 17, y: 25 },
      { kind: 'bird', x: 12, y: 21 },
      { kind: 'parkbench', x: 23, y: 24, w: 2, h: 1 },
      { kind: 'parkbench', x: 27, y: 24, w: 2, h: 1 },
      { kind: 'parkbench', x: 24, y: 30, w: 2, h: 1 },
      { kind: 'planter', x: 21, y: 25 },
      { kind: 'planter', x: 30, y: 25 },
      { kind: 'planter', x: 21, y: 29 },
      { kind: 'planter', x: 31, y: 30 },
      { kind: 'windmill', x: 10, y: 4, w: 2, h: 2 },
      { kind: 'windmill', x: 15, y: 6, w: 2, h: 2 }, // (Gemini replica, blind rounds 1-2: no well or washing line in the old town)
      { kind: 'lantern', x: 8, y: 20, w: 1, h: 1 },
      { kind: 'lantern', x: 33, y: 24, w: 1, h: 1 },
      { kind: 'lantern', x: 23, y: 30, w: 1, h: 1 },
      { kind: 'lantern', x: 44, y: 12, w: 1, h: 1 },
      { kind: 'flag', x: 45, y: 9, w: 1, h: 1 },
      { kind: 'flag', x: 55, y: 9, w: 1, h: 1 },
    ],
    warps: [
      { x: 21, y: 21, to: 'corriden_center', tx: 6, ty: 8, face: 'up' },
      { x: 29, y: 23, to: 'corriden_mart', tx: 5, ty: 7, face: 'up' },
      { x: 50, y: 9, to: 'corriden_gym', tx: 16, ty: 16, face: 'up' },
      { x: 10, y: 37, to: 'corriden_house1', tx: 4, ty: 7, face: 'up' },
      { x: 19, y: 39, to: 'corriden_house2', tx: 4, ty: 7, face: 'up' },
      { x: 26, y: 41, to: 'corriden_house3', tx: 4, ty: 7, face: 'up' },
    ],
    npcs: [
      { id: 'corriden_aide', x: 48, y: 12, face: 'down', walk: 'still' },
      { id: 'corriden_windmill_kid', x: 13, y: 10, face: 'left', walk: 'wander' },
      { id: 'corriden_old_man', x: 21, y: 27, face: 'right', walk: 'turn' },
      { id: 'corriden_reporter', x: 30, y: 29, face: 'up', walk: 'wander' },
      {
        id: 'corriden_river_man',
        x: 33,
        y: 29,
        face: 'right',
        walk: 'turn',
        name: 'Boatman',
        sprite: 'npc_gentleman',
        lines: [
          'This is the Gale River. The wind follows the water right through the city.',
          'When the wind is strong, my little boat sails itself!',
        ],
      },
      {
        id: 'corriden_park_girl',
        x: 47,
        y: 37,
        face: 'down',
        walk: 'wander',
        sprite: 'npc_lass',
        lines: ['The park is my favourite place. The breeze off the river smells like rain.', "...It hasn't rained in a while, though."],
      },
      {
        id: 'corriden_vendor',
        x: 14,
        y: 24,
        face: 'up',
        walk: 'still',
        name: 'Market Vendor',
        sprite: 'npc_pokefan_m',
        lines: ['Fresh berries! Windmill bread! ...Oh, you want Poké Balls? The Mart is up the avenue, by the plaza.'],
      },
      {
        id: 'corriden_oldtown_gran',
        x: 13,
        y: 33,
        face: 'right',
        walk: 'turn',
        sprite: 'npc_lady',
        lines: ['The old town is the oldest part of Corriden. The lanes are crooked because they followed the cows.'],
      },
      {
        id: 'corriden_gym_fan',
        x: 53,
        y: 14,
        face: 'left',
        walk: 'turn',
        sprite: 'npc_school_kid_m',
        lines: ["That dome is Corriden Gym. Tamsin's birds ride the wind from the big turbine!"],
        says: [
          {
            if: { beaten: 'leader_tamsin' },
            lines: ['You rode the wind and beat Tamsin?! Her hall is SO hard!', 'I fell off the first cloud. Twice. Okay, five times.'],
          },
        ],
      },
      { id: 'corriden_plaza_kid', x: 22, y: 31, face: 'down' },
      // Wren waits in the west gate (REGION step 3); the Wind Crew holds the road to Route 3 until the Gale Badge (GYM3_RELEASE.md)
      { id: 'rival_2', x: 6, y: 22, face: 'left', trainer: true, hideBeaten: true, wide: 1 },
      { id: 'corriden_gate_crew', x: 62, y: 29, face: 'left', hideWhenBeaten: 'leader_tamsin' },
      { id: 'corriden_gate_keeper', x: 62, y: 30, face: 'left', hideWhenBeaten: 'leader_tamsin' },
      { id: 'corriden_gate_crew', x: 62, y: 31, face: 'left', hideWhenBeaten: 'leader_tamsin' },
    ],
    items: [
      { id: 'corriden_hidden_mart', x: 31, y: 19, item: 'superpotion', hidden: true },
      { id: 'corriden_hidden_windmill', x: 16, y: 8, item: 'greatball', hidden: true },
    ],
    signs: [
      { x: 6, y: 20, text: ['CORRIDEN CITY', 'The city where the winds cross.'] },
      { x: 53, y: 12, text: ['CORRIDEN CITY GYM', 'Leader: Tamsin. "The sky is the limit!"'] },
      { x: 16, y: 31, text: ['OLD TOWN', 'Mind the crooked lanes.'] },
      { x: 50, y: 35, text: ['RIVERSIDE PARK', 'Please keep the Pokémon off the flowerbeds.'] },
      { x: 33, y: 21, text: ['FOUNTAIN PLAZA', 'West: Route 2. East over the river: Route 3 and the gym.'] },
      { x: 5, y: 29, text: ['The door is locked. Wind chimes jingle on the porch.'] },
      { x: 55, y: 35, text: ['The door is locked. A sign says "Back soon!"'] },
      { x: 58, y: 20, text: ['The door is locked.'] },
      { x: 33, y: 16, text: ['WIND RESEARCH OFFICE', 'Closed: "Gone to measure the breeze. It keeps getting weaker."'] },
    ],
    west: { to: 'route2', dy: -11 },
    east: {
      to: 'route3',
      dy: -11,
      badges: 1,
      lines: [
        'A windmill worker is blocking the road east.',
        '"Route 3 is closed to new trainers. Show me Corriden\'s badge and you can pass!"',
      ],
    },
  }),
};

// the slice's interiors
Object.assign(MAPS, {
  corriden_center: center('corriden_center', 'corriden', 21, 22, 'Corriden Pokémon Center'),
  corriden_mart: mart(
    'corriden_mart',
    'corriden',
    29,
    24,
    [
      'pokeball',
      'greatball',
      'potion',
      'superpotion',
      'antidote',
      'parlyzheal',
      'awakening',
      'escaperope',
      'repel',
      'sitrusberry',
      'lightball',
    ],
    'Corriden Mart',
  ),
  // the Flying gym, "the Gale Hall": a code replica of Gemini's Gym 1 screens (Sondre 2026-11-28: "I think for the gyms we should
  // use the same gemini method for creating the rooms and stuff"; research/advstyle/pieces/gym_1_corriden/{overview,1f,2f,3f}).
  // Positions are Gemini's screen in tiles (33 x 18), spaced out 1.5x (docs/adventure/SPACING.md). Cloud rooms over open sky
  // inside a marble tower; wall fans drive wind lanes across the gaps; round vents flip fans; white stairs join cloud tiers;
  // each floor's fans start as its keeper left them. tools/advgymsolve.mjs checks every floor; tools/advgym1test.mjs climbs it.
  // 1F "The Intake": the entrance cloud, a winding walkway up to the top-centre cloud, Piper's loop down the west side, the
  // north-east landing with the great stairs, and the south-east cloud below it.
  corriden_gym: gym('corriden_gym', 'corriden', 50, 10, {
    scale: 1.5,
    name: 'Corriden Gym 1F',
    w: 33,
    h: 18,
    floor: 'sky',
    wall: 'marble',
    paint: (rect) => {
      rect('W', 0, 0, 33, 4);
      rect('W', 0, 0, 3, 18);
      rect('W', 30, 0, 3, 18);
      rect('V', 3, 4, 27, 14);
      rect('_', 12, 13, 10, 5); // E, the entrance cloud
      rect('=', 16, 11, 2, 2); // stairs up to the walkway
      rect('_', 14, 8, 6, 3);
      rect('_', 17, 6, 4, 2);
      rect('_', 14, 4, 6, 2); // C up to TC
      rect('_', 24, 4, 6, 4); // UR, the landing
      rect('=', 27, 8, 1, 1);
      rect('_', 25, 9, 5, 3); // RM
      rect('=', 27, 12, 1, 1);
      rect('_', 24, 13, 6, 5); // BR
      rect('_', 3, 4, 8, 3); // TL
      rect('=', 4, 7, 1, 1);
      rect('_', 3, 8, 4, 3); // LM
      rect('=', 4, 11, 1, 1);
      rect('_', 3, 12, 6, 6); // BL

      rect('_', 10, 8, 2, 2); // a cloud on its own in the middle (Gemini's)
      rect('D', 16, 17);
    },
    fans: {
      A: { on: true, color: '#3fc8c0', lanes: [['<', 11, 4, 3, 1]] },
      B: { on: false, color: '#f08a3a', lanes: [['>', 20, 4, 4, 1]] },
      C: { on: true, color: '#b27af0', lanes: [['>', 9, 15, 3, 1]] },
      D: { on: true, color: '#e0c048', lanes: [['<', 22, 15, 2, 1]] },
    },
    vents: [
      { x: 7, y: 15, flip: ['A', 'B'] },
      { x: 27, y: 15, flip: ['A', 'B'] },
    ],
    objects: [
      { kind: 'wallfan', grow: true, fan: 'A', x: 4, y: 1, w: 3, h: 3, flat: true },
      { kind: 'wallfan', grow: true, fan: 'B', x: 15, y: 1, w: 3, h: 3, flat: true },
      { kind: 'wallfan', grow: true, fan: 'C', x: 0, y: 12, w: 3, h: 3, flat: true },
      { kind: 'wallfan', grow: true, fan: 'D', x: 30, y: 12, w: 3, h: 3, flat: true },
      { kind: 'bigstair', grow: true, x: 25, y: 0, w: 4, h: 4, flat: true },
      { kind: 'vane', fan: 'A', x: 9, y: 1, flat: true },
      { kind: 'vane', fan: 'B', x: 22, y: 1, flat: true },
      { kind: 'vane', fan: 'C', x: 7, y: 12, flat: true },
      { kind: 'vane', fan: 'D', x: 25, y: 13, flat: true },
    ],
    items: [{ id: 'corriden_gym_side', x: 26, y: 16, item: 'rarecandy' }],
    warps: [{ x: 26, y: 4, to: 'corriden_gym_2f', tx: 27, ty: 14, face: 'left' }],
    gymStart: [16, 15],
    gymGoal: [26, 4],
    people: [
      { id: 'corriden_gym_piper', x: 7, y: 5, face: 'down', trainer: true },
      { id: 'corriden_gym_guide', x: 13, y: 15, face: 'right', walk: 'still' },
    ],
  }),
  // 2F "The Turbine Ring": clouds in a ring round the great turbine, open at the top middle; the great stairs come up at the
  // south-east and go on up at the north-west. Skye on the east cloud.
  corriden_gym_2f: build({
    scale: 1.5,
    id: 'corriden_gym_2f',
    name: 'Corriden Gym 2F',
    w: 33,
    h: 18,
    indoor: true,
    fill: '_',
    floor: 'sky',
    wall: 'marble',
    paint(rect) {
      rect('W', 0, 0, 33, 4);
      rect('W', 0, 0, 3, 18);
      rect('W', 30, 0, 3, 18);
      rect('V', 3, 4, 27, 14);
      rect('_', 3, 4, 9, 3);
      rect('=', 9, 7, 1, 1);
      rect('_', 7, 8, 5, 2); // TL2 and its lower tier
      rect('=', 4, 7, 1, 1);
      rect('_', 3, 8, 4, 3); // LM2
      rect('_', 3, 13, 7, 5);
      rect('=', 10, 15, 2, 1); // BL2 and the stone bridge
      rect('_', 12, 13, 18, 5); // BC2 and BR2
      rect('_', 25, 8, 5, 3);
      rect('=', 27, 7, 1, 1); // RM2
      rect('_', 14, 4, 16, 3);
    }, // TC2 and TR2
    fans: {
      R: { on: false, color: '#e0c048', lanes: [['^', 28, 11, 1, 2]] },
      T: { on: false, color: '#3fc8c0', lanes: [['<', 7, 9, 18, 1]] },
      K: { on: false, color: '#f08a3a', lanes: [['<', 12, 4, 2, 1]] },
    },
    vents: [
      { x: 7, y: 15, flip: ['R'] },
      { x: 18, y: 16, flip: ['R', 'T'] },
      { x: 28, y: 5, flip: ['T', 'K'] },
    ],
    objects: [
      { kind: 'wallfan', grow: true, fan: 'K', x: 15, y: 1, w: 3, h: 3, flat: true },
      { kind: 'wallfan', grow: true, x: 26, y: 1, w: 3, h: 3, flat: true },
      { kind: 'wallfan', grow: true, x: 0, y: 12, w: 3, h: 3, flat: true },
      { kind: 'wallfan', grow: true, fan: 'R', x: 30, y: 12, w: 3, h: 3, flat: true },
      { kind: 'turbine', grow: true, fan: 'T', x: 14, y: 6, w: 6, h: 6, flat: true },
      { kind: 'vane', fan: 'K', x: 10, y: 1, flat: true },
      { kind: 'vane', fan: 'T', x: 22, y: 1, flat: true },
      { kind: 'vane', x: 7, y: 12, flat: true },
      { kind: 'vane', fan: 'R', x: 25, y: 12, flat: true },
      { kind: 'bigstair', grow: true, x: 4, y: 0, w: 4, h: 4, flat: true },
      { kind: 'stairdown', grow: true, x: 28, y: 15, w: 1, h: 1, flat: true },
    ],
    warps: [
      { x: 28, y: 15, to: 'corriden_gym', tx: 26, ty: 5, face: 'down' },
      { x: 5, y: 4, to: 'corriden_gym_3f', tx: 16, ty: 16, face: 'up' },
    ],
    gymStart: [27, 14],
    gymGoal: [5, 4],
    npcs: [{ id: 'corriden_gym_skye', x: 29, y: 9, face: 'left', trainer: true }],
  }),
  // 3F "The Crown": the open roof. Two zig-zag chains of clouds climb from the stairs to Tamsin's crown; fan pillars stand in
  // the sky and blow the lanes that join the chains.
  corriden_gym_3f: build({
    scale: 1.5,
    id: 'corriden_gym_3f',
    name: 'Corriden Gym 3F',
    w: 33,
    h: 18,
    indoor: true,
    fill: '_',
    floor: 'sky',
    wall: 'roof',
    paint(rect) {
      rect('V', 0, 0, 33, 18);
      rect('_', 12, 13, 9, 5); // BOT, the stairs from below
      rect('=', 11, 14, 1, 1);
      rect('_', 5, 11, 6, 4); // L1
      rect('_', 2, 7, 6, 3); // L2
      rect('_', 4, 2, 7, 3);
      rect('=', 11, 3, 2, 1); // L3, stairs to the crown
      rect('=', 21, 14, 1, 1);
      rect('_', 22, 11, 6, 4); // R1
      rect('_', 25, 7, 6, 3); // R2
      rect('_', 22, 2, 7, 3);
      rect('=', 20, 3, 2, 1); // R3, stairs to the crown
      rect('_', 13, 1, 7, 5);
    }, // the crown
    fans: {
      a: { on: false, color: '#3fc8c0', lanes: [['^', 6, 10, 1, 1]] },
      b: { on: false, color: '#f08a3a', lanes: [['^', 5, 5, 1, 2]] },
      c: { on: false, color: '#b27af0', lanes: [['^', 26, 10, 1, 1]] },
      d: { on: false, color: '#e0c048', lanes: [['^', 27, 5, 1, 2]] },
      m: { on: true, color: '#7ad0f8', lanes: [['>', 8, 8, 17, 1]] },
    },
    vents: [
      { x: 8, y: 12, flip: ['a', 'd'] },
      { x: 4, y: 8, flip: ['c', 'm'] },
      { x: 24, y: 13, flip: ['c'] },
      { x: 28, y: 8, flip: ['b', 'd'] },
    ],
    objects: [
      { kind: 'crown', grow: true, x: 13, y: 1, w: 7, h: 5, flat: true },
      { kind: 'stairdown', grow: true, x: 16, y: 17, w: 1, h: 1, flat: true },
      { kind: 'stairdown', grow: true, x: 18, y: 2, w: 1, h: 1, flat: true },
      { kind: 'fanpillar', grow: true, fan: 'b', x: 2, y: 0, w: 2, h: 3 },
      { kind: 'fanpillar', grow: true, fan: 'd', x: 29, y: 0, w: 2, h: 3 },
      { kind: 'fanpillar', grow: true, fan: 'm', x: 11, y: 5, w: 2, h: 3 },
      { kind: 'fanpillar', grow: true, x: 20, y: 5, w: 2, h: 3 },
      { kind: 'fanpillar', grow: true, fan: 'a', x: 1, y: 13, w: 2, h: 3 },
      { kind: 'fanpillar', grow: true, fan: 'c', x: 30, y: 13, w: 2, h: 3 },
    ],
    // (the crown's own stairs, open once Tamsin is beaten: every lane on this floor blows up, so the way you came is no way back.
    // Discord 2026-12-01, "after beating the first gym leader you cant escape the gym"; tools/advgymexit.mjs)
    warps: [
      // (the stairs down land by 2F's own way down: 2F's wind lanes all blow toward these stairs, so from the top-left cloud there
      //  was no way back to the door before Tamsin, "Stuck in Gym", Discord 2026-12-13/14)
      { x: 16, y: 17, to: 'corriden_gym_2f', tx: 27, ty: 14, face: 'left' },
      // (open before Tamsin too, 2026-12-18: every lane on this floor blows up, so a challenger on the top clouds who was not ready for
      // her had no way out but to lose, "unable to leave the gym" at the crown's side clouds; the stairs skip nothing, they go to the door)
      { x: 18, y: 2, to: 'corriden_gym', tx: 16, ty: 16, face: 'down' },
    ],
    gymStart: [16, 16],
    npcs: [{ id: 'leader_tamsin', x: 16, y: 2, face: 'down', trainer: true }],
  }),
  corriden_house1: build({
    id: 'corriden_house1',
    name: 'House',
    w: 9,
    h: 9,
    indoor: true,
    fill: '_',
    room: 'house',
    paint(rect) {
      rect('W', 0, 0, 9, 2);
      rect('D', 4, 8, 1, 1);
    },
    objects: [
      { kind: 'shelf', x: 0, y: 2, w: 2, h: 1 },
      { kind: 'tv', x: 3, y: 2, w: 2, h: 1 },
      { kind: 'vase', x: 6, y: 2, w: 1, h: 1 },
      { kind: 'table', x: 2, y: 4, w: 2, h: 1 },
      { kind: 'plant', x: 8, y: 2, w: 1, h: 1 }, // (2026-12-06: furniture at the player's size, roomart.js)
      { kind: 'sofa', x: 0, y: 6, w: 2, h: 1 },
      { kind: 'rug', x: 5, y: 6, w: 2, h: 1, flat: true },
      { kind: 'mat', x: 3, y: 8, w: 2, h: 1, flat: true },
    ],
    npcs: [{ id: 'corriden_tutor', x: 6, y: 4, face: 'left', walk: 'still' }],
    warps: [{ x: 4, y: 8, to: 'corriden', tx: 10, ty: 38, face: 'down' }],
  }),
  corriden_house2: build({
    id: 'corriden_house2',
    name: 'House',
    w: 9,
    h: 9,
    indoor: true,
    fill: '_',
    room: 'post',
    paint(rect) {
      rect('W', 0, 0, 9, 2);
      rect('D', 4, 8, 1, 1);
    },
    objects: [
      { kind: 'parcels', x: 3, y: 2, w: 2, h: 1 },
      { kind: 'tv', x: 0, y: 2, w: 2, h: 1 },
      { kind: 'bed', x: 7, y: 2, w: 2, h: 2 },
      { kind: 'rug', x: 2, y: 5, w: 2, h: 1, flat: true },
      { kind: 'mat', x: 3, y: 8, w: 2, h: 1, flat: true },
      { kind: 'table', x: 6, y: 6, w: 2, h: 1 },
      { kind: 'plant', x: 8, y: 5, w: 1, h: 1 },
      { kind: 'sofa', x: 0, y: 7, w: 2, h: 1 },
    ], // (2026-12-06: furniture at the player's size, roomart.js)
    npcs: [{ id: 'corriden_mail_girl', x: 2, y: 5, face: 'right', walk: 'turn' }],
    warps: [{ x: 4, y: 8, to: 'corriden', tx: 19, ty: 40, face: 'down' }],
  }),
  corriden_house3: build({
    id: 'corriden_house3',
    name: 'Big House',
    w: 11,
    h: 9,
    indoor: true,
    fill: '_',
    room: 'big',
    paint(rect) {
      rect('W', 0, 0, 11, 2);
      rect('D', 4, 8, 1, 1);
    }, // (a replica of Gemini's room, Sondre 2026-11-30)
    objects: [
      { kind: 'shelf', x: 7, y: 2, w: 2, h: 1 },
      { kind: 'table', x: 4, y: 4, w: 2, h: 1 },
      { kind: 'plant', x: 0, y: 2, w: 1, h: 1 },
      { kind: 'mat', x: 3, y: 8, w: 2, h: 1, flat: true },
      { kind: 'sofa', x: 1, y: 2, w: 2, h: 1 },
      { kind: 'fireplace', x: 3, y: 2, w: 2, h: 1 },
      { kind: 'vase', x: 10, y: 2, w: 1, h: 1 },
      { kind: 'dining', x: 1, y: 7, w: 2, h: 1 }, // (2026-12-06: furniture at the player's size, roomart.js)
      { kind: 'toytrain', x: 6, y: 2, flat: true },
      { kind: 'toyhorse', x: 9, y: 2, flat: true },
      { kind: 'toyblocks', x: 0, y: 7, flat: true },
    ],
    npcs: [
      {
        id: 'corriden_house3_dad',
        x: 2,
        y: 4,
        face: 'right',
        walk: 'still',
        name: 'Dad',
        sprite: 'npc_gentleman',
        lines: ['My kid wants to be a gym leader someday.', 'I said: first, clean your room. Gym leaders have very tidy rooms.'],
      },
      {
        id: 'corriden_house3_kid',
        x: 8,
        y: 6,
        face: 'left',
        walk: 'wander',
        sprite: 'npc_school_kid_m',
        lines: ['I saw Tamsin fly over the city on her Pokémon! She waved at me!'],
      },
    ],
    warps: [{ x: 4, y: 8, to: 'corriden', tx: 26, ty: 42, face: 'down' }],
  }),
});

// the rest of the region, built in their own files
Object.assign(MAPS, southMaps({ build, center, mart, gym }), northMaps({ build, center, mart, gym }));

// ---------------------------------------------------------------- side content (side.js) on the maps
// spacing: the maps that lead into a scaled map follow it (warps land where they did; each edge's opening lines up again)
{
  // the open stretches along one edge of a map: [first, last] index of each run of walkable dry tiles
  const openRuns = (map, edge) => {
    const found = [],
      edgeLength = edge === 'north' || edge === 'south' ? map.w : map.h;
    let start = null;
    for (let i = 0; i <= edgeLength; i++) {
      const x = edge === 'west' ? 0 : edge === 'east' ? map.w - 1 : i,
        y = edge === 'north' ? 0 : edge === 'south' ? map.h - 1 : i;
      const isOpen = i < edgeLength && !map.solid(x, y) && !'wqh'.includes(map.at(x, y));
      if (isOpen && start == null) start = i;
      if (!isOpen && start != null) {
        found.push([start, i - 1]);
        start = null;
      }
    }
    return found;
  }; // (water is no way across: Ironvale's river was taken for its road to the mine, so the mine's edge landed you in it)
  const OPPOSITE = { north: 'south', south: 'north', west: 'east', east: 'west' };
  for (const map of Object.values(MAPS))
    for (const warp of map.warps || []) {
      const door = MAPS[warp.to]?.martDoor;
      if (door != null && warp.tx === 5) warp.tx = door;
    } // (the wider Mart's door: mart(), above)
  for (const scaledMap of Object.values(MAPS)) {
    if (!scaledMap.scaledBy) continue;
    for (const map of Object.values(MAPS))
      for (const warp of map.warps || [])
        if (warp.to === scaledMap.id && !warp.scaled) {
          [warp.tx, warp.ty] = scaledMap.pt(warp.tx, warp.ty);
          warp.scaled = true;
        }
    for (const edge of ['north', 'south', 'west', 'east']) {
      const link = scaledMap[edge];
      if (!link?.to || !MAPS[link.to]) continue;
      const neighbour = MAPS[link.to],
        backLink = neighbour[OPPOSITE[edge]],
        key = edge === 'north' || edge === 'south' ? 'dx' : 'dy';
      if (link.fixed) {
        if (backLink?.to === scaledMap.id) backLink[key] = -link[key];
        continue;
      }
      if (backLink?.fixed && backLink.to === scaledMap.id) {
        link[key] = -backLink[key];
        continue;
      } // (a fixed edge mirrors onto its neighbour, scaled or not: Saltreach's east road onto Route 7)   // (fixed: an offset set by hand on the scaled map, e.g. Route 4's west edge onto Duskhollow's dry opening, not its pool)
      // the widest opening on this edge is lined up with the neighbour's opening nearest where it was before the scaling
      const mine = openRuns(scaledMap, edge).sort((a, b) => b[1] - b[0] - (a[1] - a[0]))[0];
      if (!mine) continue;
      const middle = (mine[0] + mine[1]) / 2;
      const want = middle / scaledMap.scaledBy + (link[key] || 0),
        theirs = openRuns(neighbour, OPPOSITE[edge])
          .map(([start, end]) => (start + end) / 2)
          .sort((a, b) => Math.abs(a - want) - Math.abs(b - want))[0];
      if (theirs == null) continue;
      link[key] = Math.round(theirs - middle);
      if (backLink?.to === scaledMap.id) backLink[key] = -link[key];
    }
  }
}
const spotOn = (map, x, y) => (map.pt ? map.pt(x, y) : [x, y]); // (a scaled map: side content moves with its layout)
for (const person of SIDE.PLACE_NPCS) {
  const map = MAPS[person.map];
  if (map) {
    const [x, y] = spotOn(map, person.x, person.y);
    (map.npcs ||= []).push({ id: person.id, x, y, face: person.face, walk: 'still' });
  }
}
for (const tree of SIDE.BERRY_TREES) {
  const map = MAPS[tree.map];
  if (map) {
    const [x, y] = spotOn(map, tree.x, tree.y);
    (map.signs ||= []).push({ x, y, berry: tree.berry, bump: true });
  }
}
for (const hiddenItem of SIDE.HIDDEN) {
  const map = MAPS[hiddenItem.map];
  if (map) {
    let [x, y] = spotOn(map, hiddenItem.x, hiddenItem.y);
    if (map.scaledBy && map.solid(x, y)) {
      const openTile = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [1, 1],
        [-1, 1],
        [1, -1],
        [-1, -1],
      ]
        .map(([dx, dy]) => [x + dx, y + dy])
        .find(([nearX, nearY]) => !map.solid(nearX, nearY));
      if (openTile) [x, y] = openTile;
    } // (a scaled map: a hidden item the spacing put in rock goes to the next open tile; its id stays, Cinderhorn's Fire Stone)
    map.items.push({ id: hiddenItem.id, x, y, item: hiddenItem.item, hidden: true });
  }
}
// the sinking floor (Thornwick Gym): the floor below gets a pile of sand under every swirl and every pit a stone can open above it
// (sandPiles [{ x, y, from, stone }]: drawn by the painter, the sand falling onto them by ow.js)
for (const map of Object.values(MAPS)) {
  const below = MAPS[map.fallTo];
  if (!below || !(map.stones || map.switches)) continue;
  below.sandPiles = [];
  for (let y = 0; y < map.h; y++)
    for (let x = 0; x < map.w; x++) {
      const stone = map.pitTiles.get(`${x},${y}`);
      if ((map.at(x, y) === '%' || stone != null) && !below.solid(x, y)) below.sandPiles.push({ x, y, from: map.id, stone: stone ?? null });
    }
}
// Corriden's hidden walled garden (hooks.js CAT): through the ivy door on the windmill hill, once the cat has shown you the way.
// An old stone wall in the woods, a paved cross, a fountain, flower beds, a bench (rests your team), Fern the gardener (a move tutor).
MAPS.corriden_garden = build({
  id: 'corriden_garden',
  name: 'Hidden Garden',
  w: 34,
  h: 20,
  area: null,
  arena: 'route103',
  tidy: true,
  paint(rect) {
    rect('T', 0, 0, 34, 20);
    rect('x', 7, 3, 20, 13);
    rect('.', 8, 4, 18, 11); // the woods, the old stone wall, the garden inside it
    rect(',', 9, 5, 5, 3);
    rect(',', 20, 5, 5, 3);
    rect(',', 9, 11, 5, 3);
    rect(',', 20, 11, 5, 3); // the flower beds
    rect('.', 5, 16, 24, 2);
    rect('Q', 16, 4, 2, 14);
    rect('Q', 9, 9, 16, 1); // the paved cross, out through the gap in the wall to a grass verge (the trees' canopies stay off the garden)
  },
  objects: [
    { kind: 'fountain', x: 14, y: 6, w: 6, h: 2 },
    { kind: 'parkbench', x: 21, y: 8, w: 2, h: 1 },
    { kind: 'planter', x: 12, y: 8 },
    { kind: 'planter', x: 24, y: 10 },
    { kind: 'pumpkins', x: 10, y: 13, w: 2, h: 1 },
    { kind: 'lantern', x: 15, y: 4, w: 1, h: 1 },
    { kind: 'lantern', x: 19, y: 13, w: 1, h: 1 },
  ],
  warps: [
    { x: 16, y: 17, to: 'corriden', tx: 13, ty: 3, face: 'down' },
    { x: 17, y: 17, to: 'corriden', tx: 14, ty: 3, face: 'down' },
  ],
  npcs: [],
});
// the area hooks (hooks.js): people, daily finds and the spots you press A on, all in final tiles
for (const npc of HOOKS.PLACE_NPCS) {
  const map = MAPS[npc.map];
  if (map)
    (map.npcs ||= []).push({
      id: npc.id,
      x: npc.x,
      y: npc.y,
      face: npc.face,
      walk: 'still',
      ...(npc.caravan ? { caravan: true } : {}),
      ...(npc.showFlag ? { showFlag: npc.showFlag } : {}),
      ...(npc.hideFlag ? { hideFlag: npc.hideFlag } : {}),
      ...(npc.monKey ? { monKey: npc.monKey } : {}),
    });
}
for (const item of HOOKS.HIDDEN) {
  const map = MAPS[item.map];
  if (map)
    (map.items ||= []).push({
      id: item.id,
      x: item.x,
      y: item.y,
      item: item.item,
      hidden: item.hidden !== false && !!item.hidden,
      daily: !!item.daily,
    });
} // (a hook's find without hidden: a ball on the ground, once)
for (const [id, objects] of Object.entries(HOOKS.MAP_OBJECTS)) {
  const map = MAPS[id];
  if (!map) continue;
  (map.objects ||= []).push(...objects); // (the hooks' own map pieces: Route 8's jump vents, Route 11's ice crystals)
  const solidTiles = new Set(objects.filter((object) => object.solid).map((object) => object.x + ',' + object.y));
  if (solidTiles.size) {
    const wasSolid = map.solid;
    map.solid = (x, y) => wasSolid(x, y) || solidTiles.has(x + ',' + y);
  }
} // (solid: true, one tile each: the crystals stop a slide)
for (const [id, warps] of Object.entries(HOOKS.WARPS)) {
  const map = MAPS[id];
  if (map) map.warps.push(...warps);
} // (Corriden's garden door: opens on a flag)
for (const spot of HOOKS.SPOTS) {
  const map = MAPS[spot.map];
  if (map) (map.hookSpots ||= []).push(spot);
}
for (const map of Object.values(MAPS)) {
  const props = HOOKS.propsOn(map.id);
  if (!props.length) continue;
  map.hookProps = props; // (the threads' pylons, stones and caravan: solid where they stand, while they are there)
  const propAt = new Map();
  for (const prop of props)
    if (!prop.pass) for (let i = 0; i < prop.w; i++) if (!prop.holes?.includes(i)) propAt.set(prop.x + i + ',' + prop.y, prop); // (holes: a door's tiles)
  const wasSolid = map.solid;
  map.solid = (x, y) => wasSolid(x, y) || (propAt.has(x + ',' + y) && HOOKS.propHere(propAt.get(x + ',' + y)));
}
mapPeople(MAPS); // (Asterra Maker: the people Sondre moved, changed, removed or added)
for (const sp of MEGA_SPOTS) {
  const m = MAPS[sp.map];
  if (m) (m.items ||= []).push({ id: sp.id, x: sp.x, y: sp.y, item: sp.item });
} // (in the built map's tiles: megaspots.js)
