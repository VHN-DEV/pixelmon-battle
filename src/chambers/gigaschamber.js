// The Regigigas chamber: a series of halls (HALLS in gigasroom.js, rules in gigasrules.js) in which the player moves one of the
// hall's Regis at a time while the others wait. Each Regi has a power: Regirock pushes boulders (they slide on ice and fill holes),
// Regice does not break cracked floor, Registeel turns mirrors by walking into them and crosses beams, Regieleki crosses lit
// panels, and Regidrago moves like a snake, grows by eating orbs and is the only one that holds plates down. Beams from emitters
// light panels and crystals; plates, crystals, panels and Regis on their pedestals open the gates of their channel, and channel 0
// opens the exit. A hall is won when every Regi has left through the exit (in the last hall, when the exit opens).
// Each hall has a look (its style): frost (the ice theme of roompaint.js: snow, ice and cracked floor, ice crystals and snow
// mounds), prism (the steel theme with the electric copper and brass, steel ribs and a copper band on the back wall, Tesla coils
// and steel drums), wyrm (the dragon theme blended towards rock, jade runes on the back wall, dragon pillars and rock spikes) and
// throne (the gigas theme, a tall back wall with Regigigas in an alcove, a gold medallion with the five Regis' gems set in the
// widest wall top, stone columns and snow mounds). paintRoom() paints a hall once as pixel art with those themes and the hooks
// of roompaint2.js; paintSprites() paints its sprites (boulders, holes, plates, gates, the exit seal, mirrors, emitters,
// crystals, panels, orbs, pedestals, glows, rings and shadows); createGigasChamber() runs the game in a host element: the Regi
// buttons, keyboard, gamepad, touch pad and click input, animation (Regidrago's body is painted pixel by pixel each frame),
// sounds, the camera, the hall title cards and the finale of the last hall. lroom.js starts it with the HALLS of gigasroom.js,
// the end text, onLeave and onSolved (its `dex` option is not read here) and adds GIGAS_CSS; REGIS (each Regi's dex number and
// colours) is exported too.

import * as rules from './gigasrules.js';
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
  paintSpike,
  paintMound,
  paintCrystal,
  paintSnowMound,
  makeBeam,
} from './roompaint.js';
import { THEMES2, ROOMS2 } from './roompaint2.js';
// Room layout in pixels: tiles of TILE, margins round the plan (the top margin, which shows the back wall, depends on the hall:
// see paintRoom), the front face of a wall (the bottom FACE_HEIGHT pixels of a wall tile with floor below it). A step takes
// WALK_MS; a slide on ice SLIDE_TILE_MS per tile (at least WALK_MS); a push PUSH_MS; a mirror turns over TURN_MS; after a restart
// the hall fades in from dark over FADE_IN_MS.
const TILE = 24,
  MARGIN_X = 16,
  MARGIN_BOTTOM = 2,
  ORIGIN_X = MARGIN_X,
  FACE_HEIGHT = 10,
  FACE_TOP = TILE - FACE_HEIGHT,
  WALK_MS = 165,
  SLIDE_TILE_MS = 62,
  PUSH_MS = 240,
  TURN_MS = 260,
  FADE_IN_MS = 380,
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
// The five Regis by letter: dex number (walker and portrait), colour c and highlight hi (buttons, pedestals, rings, markers,
// glows and sparkles), tint (not used here) and dots, the dot pattern drawn on the Regi's pedestal (cells of 2.2 × 1.6 px).
const REGIS = {
    R: {
      dex: '0377',
      c: [236, 146, 74],
      hi: [255, 206, 150],
      tint: [150, 100, 62],
      dots: [
        [-2, -1],
        [-2, 0],
        [-2, 1],
        [0, 0],
        [2, -1],
        [2, 0],
        [2, 1],
      ],
    },
    I: {
      dex: '0378',
      c: [120, 214, 255],
      hi: [214, 246, 255],
      tint: [150, 198, 228],
      dots: [
        [-2, 0],
        [-1, 0],
        [0, 0],
        [1, 0],
        [2, 0],
        [0, -1],
        [0, 1],
      ],
    },
    S: {
      dex: '0379',
      c: [190, 204, 232],
      hi: [240, 246, 255],
      tint: [148, 158, 176],
      dots: [
        [0, -2],
        [-1, -1],
        [1, -1],
        [-2, 0],
        [2, 0],
        [-1, 1],
        [1, 1],
      ],
    },
    K: {
      dex: '0894',
      c: [255, 222, 70],
      hi: [255, 246, 180],
      tint: [222, 192, 70],
      dots: [
        [-1, -1],
        [0, -1],
        [1, -1],
        [0, 0],
        [-1, 1],
        [0, 1],
        [1, 1],
      ],
    },
    D: {
      dex: '0895',
      c: [124, 226, 120],
      hi: [214, 255, 200],
      tint: [150, 58, 66],
      dots: [
        [-2, -1],
        [-1, 0],
        [0, 1],
        [1, 0],
        [2, -1],
      ],
    },
  },
  // The gem colours of channels 0–3 (gold, teal, orange, violet), light to dark: plates, gates and their glows; gold is also the
  // exit seal.
  CHANNEL_COLORS = [
    {
      hi: [255, 240, 196],
      c: [232, 188, 70],
      lo: [120, 84, 22],
    },
    {
      hi: [196, 255, 228],
      c: [62, 204, 162],
      lo: [18, 92, 72],
    },
    {
      hi: [255, 214, 170],
      c: [236, 104, 58],
      lo: [128, 42, 22],
    },
    {
      hi: [226, 210, 255],
      c: [158, 124, 250],
      lo: [62, 40, 128],
    },
  ],
  // Grey stone, dark to light: boulders, filled holes and the mirrors' stands.
  STONE_RAMP = [
    [30, 26, 25],
    [54, 48, 46],
    [80, 74, 69],
    [108, 100, 92],
    [138, 129, 118],
    [170, 161, 146],
    [206, 197, 178],
  ],
  // The ice floor: its blues, the pale shine of its streaks and edges (also the shards of a breaking crack), its dark patches.
  ICE_RAMP = [
    [40, 98, 158],
    [58, 122, 182],
    [80, 148, 204],
    [108, 174, 222],
    [146, 202, 238],
  ],
  ICE_SHINE = [232, 248, 255],
  ICE_DEEP = [22, 58, 104],
  // Cracked floor: its pale ice, its crack lines, and the blue edge of ice and cracked tiles.
  CRACK_RAMP = [
    [150, 194, 224],
    [168, 208, 234],
    [186, 222, 242],
    [204, 234, 248],
  ],
  CRACK_LINE = [26, 52, 88],
  ICE_EDGE = [84, 132, 176],
  // The frost hall's snow floor, its shaded drifts, and white sparkles (on snow and cracked floor).
  SNOW_RAMP = [
    [204, 218, 234],
    [220, 231, 243],
    [233, 241, 249],
    [244, 248, 253],
  ],
  SNOW_SHADE = [164, 186, 212],
  WHITE = [255, 255, 255],
  // Regidrago's body, as in dragochamber.js: teal scales dark to light (also the orbs), their pale core, violet spines and
  // flanks, and the dark outline (also the orbs').
  SCALE_RAMP = [
    [30, 92, 104],
    [38, 140, 136],
    [62, 196, 172],
    [120, 240, 208],
    [196, 255, 236],
  ],
  BRIGHT = [206, 255, 238],
  VIOLET = [168, 112, 255],
  DEEP_VIOLET = [70, 34, 130],
  SPRITE_OUTLINE = [18, 8, 30],
  // The electric room's copper and brass ramps (wires, panels, emitters, the prism hall's back wall), the yellow of lit panels
  // and wire pulses with its pale core, and the light blue of beams with their white core (also the glint on mirrors).
  COPPER = THEMES2.electric.copper,
  BRASS = THEMES2.electric.brass,
  VOLT = [255, 236, 120],
  VOLT_CORE = [255, 255, 226],
  BEAM = [200, 232, 255],
  BEAM_CORE = [255, 255, 255],
  // Hall numbers on the title bar and the hall cards.
  NUMERALS = ['I', 'II', 'III', 'IV', 'V'],
  // Each colour of a ramp mixed by amount towards the colour at the same place in another ramp (its last one past its end).
  mixRamps = (from, to, amount) => from.map((color, i) => mix(color, to[Math.min(to.length - 1, i)], amount));
/**
 * A hall's look from its style ('frost', 'prism', 'wyrm'; anything else is the throne): name, pal (the theme's colours), rm (the
 * room hooks of roompaint2.js whose floor, face and rim recolour pixels), rim2 (a second rim hook, mixed in at half), spike and
 * mound (the painters of the decor on the walls), grow (how much taller and wider the spikes are), gem (the channel colours, when
 * not CHANNEL_COLORS), OUT (the outline of the sprites), floor: 'snow' and props: 'ice' (frost: a snow floor, ice crystals and snow
 * mounds), throne (true for the throne), and light (not used). The frost look has no hooks. The prism look is the steel theme with
 * the electric colours added, the steel hooks with the electric rim, Tesla coils and steel drums, and a yellow channel 1. The wyrm
 * look is the dragon theme with its walls, lip, mounds and rocks blended towards the rock theme, dragon pillars (see paintRoom) and
 * rock mounds. The throne is the gigas theme with its stone columns and snow mounds; the fallbacks for a missing gigas theme or
 * spike are never used, roompaint2.js has both.
 */
function makeLook(style) {
  const rock = THEMES.rock;
  if (style === 'frost')
    return {
      name: style,
      pal: THEMES.ice,
      floor: 'snow',
      props: 'ice',
      OUT: [10, 16, 30],
      light: [0.94, 0.98, 1.08],
    };
  if (style === 'prism') {
    const electric = THEMES2.electric,
      palette = {
        ...THEMES2.steel,
        copper: electric.copper,
        brass: electric.brass,
        arc: electric.arc,
        arcCore: electric.arcCore,
        lamp: electric.lamp,
      };
    return {
      name: style,
      gem: [
        CHANNEL_COLORS[0],
        {
          hi: [255, 250, 206],
          c: [255, 214, 60],
          lo: [130, 96, 20],
        },
        CHANNEL_COLORS[2],
        CHANNEL_COLORS[3],
      ],
      pal: palette,
      rm: ROOMS2.steel,
      rim2: ROOMS2.electric.rim,
      spike: ROOMS2.electric.spike,
      mound: ROOMS2.steel.mound,
      grow: [1.4, 1.25],
      OUT: [8, 10, 14],
      light: [0.96, 0.98, 1.06],
    };
  }
  if (style === 'wyrm') {
    const dragon = THEMES2.dragon,
      palette = {
        ...dragon,
        wall: mixRamps(dragon.wall, rock.wall, 0.55),
        lip: mix(dragon.lip, rock.lip, 0.5),
        mound: mixRamps(dragon.mound, rock.mound, 0.7),
        rock: mixRamps(dragon.rock, rock.rock, 0.5),
      };
    return {
      name: style,
      pal: palette,
      rm: ROOMS2.dragon,
      spike: ROOMS2.dragon.spike,
      mound: paintMound,
      grow: [1.6, 1.4],
      OUT: [7, 5, 9],
      light: [1, 0.98, 0.98],
    };
  }
  return {
    name: 'throne',
    pal: THEMES2.gigas || {
      ...rock,
      gold: [214, 180, 92],
      frost: [228, 238, 248],
      motifY: [244, 206, 72],
      motifG: [104, 200, 104],
    },
    rm: ROOMS2.gigas,
    spike: ROOMS2.gigas?.spike || paintSpike,
    mound: paintSnowMound,
    grow: [1.7, 1.5],
    OUT: [16, 18, 26],
    light: [1.02, 1, 0.98],
    throne: true,
  };
}
// The plan characters painted as wall: walls, emitters and crystals (their sprites are drawn on top).
const SOLID_CHARS = new Set(['#', '>', '<', 'v', '^', '*']);
/**
 * Paints a hall once (level is the hall parsed by gigasrules.js, look from makeLook). The throne's back wall is taller (a top
 * margin of 124 px instead of 34) to hold Regigigas. Paints the floor (snow, ice and cracked floor in the frost hall, else the
 * theme's floor through the hooks; a light under the shafts, darker along the walls), wall faces, the back wall and the tops of
 * walls, then the throne's medallion, the copper wires between panels, the back wall's decoration (the prism hall's steel ribs and
 * copper band, the wyrm hall's runes, the dot panel, or the throne's giant) and the decor on the walls. Returns the picture
 * (canvas, W, H, OY the top of the plan, MT the top margin) and what createGigasChamber draws over it: beams (the light shafts,
 * still and flickering), dotGlow (the ornament dots' glow), eyes and giant (see paintGiant), lightAt(x, y) (0.74–1.2), wires (each
 * one's from, to, both and the floor pixels it covers, for the pulses) and backTop(x) (the ragged top edge of the back wall); also
 * MT, shafts, dots, footY, CXW (the middle of the back wall), cls (each pixel's kind) and FLOOR, which it does not use.
 */
function paintRoom(hall, level, look) {
  const theme = look.pal,
    hooks = look.rm,
    marginTop = look.throne ? 124 : 34,
    originY = marginTop,
    width = level.W * TILE + 2 * MARGIN_X,
    height = level.H * TILE + marginTop + MARGIN_BOTTOM,
    size = width * height,
    // Plan lookups (outside the plan is wall): the character, whether it is painted as wall, the tile kind; pixel to tile.
    // backRow is the first row with an open tile (at least 1).
    charAt = (tx, ty) => (tx < 0 || ty < 0 || tx >= level.W || ty >= level.H ? '#' : (hall.rows[ty][tx] ?? '#')),
    isWall = (tx, ty) => SOLID_CHARS.has(charAt(tx, ty)),
    kindAt = (tx, ty) => (tx < 0 || ty < 0 || tx >= level.W || ty >= level.H ? rules.T.WALL : level.kind[ty * level.W + tx]),
    tileX = (px) => Math.floor((px - ORIGIN_X) / TILE),
    tileY = (py) => Math.floor((py - originY) / TILE);
  let backRow = 0;
  for (
    ;
    backRow < level.H - 1 &&
    Array.from(
      {
        length: level.W,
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
        yInTile = y - originY - ty * TILE;
      if (!isWall(tx, ty)) {
        kinds[index] = FLOOR;
        continue;
      }
      if (((kinds[index] = ROCK), tx < 0 || tx >= level.W)) continue;
      const backBottom = isWall(tx, backRow) ? originY + (backRow - 1) * TILE : originY + backRow * TILE;
      if (y < backBottom) {
        const top = backTop(x);
        y >= top && ((kinds[index] = BACK), (faceDepth[index] = backBottom - y), (faceSize[index] = backBottom - top));
        continue;
      }
      ty >= 1 &&
        yInTile >= FACE_TOP &&
        !isWall(tx, ty + 1) &&
        ty + 1 < level.H &&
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
  // midX: the middle of the open tiles of backRow (the middle of the room when it has none), where the back wall's decoration is
  // centred. openTiles are candidate shaft tiles, scored by their open neighbours (more in the top half and near the middle column).
  let firstOpen = 1e9,
    lastOpen = -1e9;
  for (let tx = 0; tx < level.W; tx++) isWall(tx, backRow) || ((firstOpen = Math.min(firstOpen, tx)), (lastOpen = Math.max(lastOpen, tx)));
  const midX = firstOpen <= lastOpen ? Math.round(ORIGIN_X + ((firstOpen + lastOpen + 1) * TILE) / 2) : Math.round(width / 2),
    openTiles = [];
  for (let ty = 0; ty < level.H; ty++)
    for (let tx = 0; tx < level.W; tx++)
      if (!isWall(tx, ty)) {
        let open = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) isWall(tx + dx, ty + dy) || open++;
        openTiles.push({
          tx: tx,
          ty: ty,
          n: open + (ty < level.H / 2 ? 0.5 : 0) - Math.abs(tx - level.W / 2) * 0.05,
        });
      }
  // The shafts: 2 in the throne, else one per 90 tiles of the plan, rounded (1 or 2). The best scored tile first, then each time
  // the open tile (score 5 or more) farthest from those chosen, if it is at least 3 tiles away.
  const shaftTiles = [];
  {
    const shaftCount = look.throne ? 2 : Math.max(1, Math.min(2, Math.round((level.W * level.H) / 90))),
      best = openTiles.reduce((a, b) => (b.n > a.n ? b : a), openTiles[0]);
    for (best && shaftTiles.push(best); shaftTiles.length < shaftCount;) {
      let farthest = null,
        farthestGap = -1;
      for (const tile of openTiles) {
        if (tile.n < 5) continue;
        const gap = Math.min(...shaftTiles.map((chosen) => Math.hypot(chosen.tx - tile.tx, chosen.ty - tile.ty)));
        gap > farthestGap && ((farthestGap = gap), (farthest = tile));
      }
      if (!farthest || farthestGap < 3) break;
      shaftTiles.push(farthest);
    }
  }
  // A shaft is an ellipse of light 17 × 9 px (the second 14 × 7) 12, 13 px into its tile, of strength 0.9 (0.7) scaled by the
  // theme's shaftA + 0.2 (at most 1).
  const shaftAlpha = theme.shaftA ?? 1,
    shafts = shaftTiles.map((tile, i) => {
      const x = ORIGIN_X + tile.tx * TILE + 12,
        y = originY + tile.ty * TILE + 13;
      return {
        x: x,
        y,
        rx: i ? 14 : 17,
        ry: i ? 7 : 9,
        top: y,
        lean: -0.16,
        a: (i ? 0.7 : 0.9) * Math.min(1, shaftAlpha + 0.2),
      };
    }),
    // How lit a pixel is by the shafts (at most 0.9; negative far from them).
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
      if (((px = Math.round(px)), (py = Math.round(py)), px < 0 || py < 0 || px >= width || py >= height)) return theme.dark;
      const index = (py * width + px) * 4;
      return [pixels[index], pixels[index + 1], pixels[index + 2]];
    },
    // A wall face or the back wall at a pixel: rock strata (wider on the back wall) recoloured by the hooks' face (the hooks read
    // the position as vx, vy or as Xv, Yv), frost on the top of most strata in the ice theme, a dark line at the foot; on the back
    // wall a band 3–5 px up from its foot in the wyrm hall (red), 3–4 px up in the prism hall (copper) and the throne (gold), and
    // its top 20% fading into the dark; the top row of a face is lighter.
    wallColor = (px, py, depth, faceHeight, back) => {
      const share = depth / faceHeight,
        band = back ? 6 : 4,
        layer = depth + (valueNoise(px, 0, 31, 9) - 0.5) * (back ? 9 : 3) + (valueNoise(px, 0, 9, 10) - 0.5) * 2.4,
        stratum = Math.floor(layer / band),
        inBand = layer - stratum * band;
      let shade = back ? 0.66 - share * 0.6 : 0.6 - share * 0.22;
      ((shade += (hash(stratum, 0, 35) - 0.5) * 0.2 + (fbm(px * 1.5, py * 3, 36) - 0.5) * 0.16),
        inBand > band - 1.1 ? (shade += 0.13) : inBand < 0.9 && (shade -= 0.15));
      let color = ramp(theme.wall, dither(clamp01(shade), 7, px, py) * 0.999);
      return (
        hooks?.face &&
          (color = hooks.face(color, {
            T: theme,
            vx: px,
            vy: py,
            Xv: px,
            Yv: py,
            f: share,
            kk: depth,
          })),
        theme.ice &&
          inBand > band - 1.1 &&
          hash(px >> 1, stratum, 87) < 0.7 &&
          (color = mix(color, theme.frost, back ? 0.4 * (1 - share) : 0.45)),
        look.name === 'wyrm' &&
          back &&
          depth > 2 &&
          depth <= 5 &&
          (color = depth === 5 ? theme.red[0] : depth === 4 ? theme.red[px & 3 ? 2 : 3] : theme.red[1]),
        look.name === 'prism' && back && depth > 2 && depth <= 4 && (color = depth === 4 ? COPPER[2] : COPPER[px & 3 ? 1 : 0]),
        look.throne && back && depth > 2 && depth <= 4 && (color = depth === 4 ? theme.gold : scaleColor(theme.gold, 0.6)),
        depth <= (back ? 2 : 1) && (color = mix(theme.wall[1], theme.crevice, 0.4)),
        back && share > 0.8 && (color = mix(color, theme.dark, clamp01((share - 0.8) / 0.2))),
        !back && depth === faceHeight && (color = mix(color, theme.wall[5], 0.55)),
        color
      );
    },
    // Each cracked tile's crack lines (see crackPattern).
    crackMasks = new Map();
  for (let tile = 0; tile < level.N; tile++) level.kind[tile] === rules.T.CRACK && crackMasks.set(tile, crackPattern(tile));
  const isIce = (kind) => kind === rules.T.ICE;
  // The base picture. The floor is floorColor, except on ice tiles (blue with dark patches, pale diagonal streaks, rare specks, a
  // shaded tile grid, and a blue left or top edge where the tile there is open floor that is not ice) and cracked tiles (pale ice
  // with white specks, dark crack lines with a pale pixel below and right of each, a blue frame with a pale inner line); all
  // floor gets the theme's warm colour under the shafts and darkens along the walls. Then wall faces and the back wall
  // (wallColor), and the tops of walls: rock strata through the hooks' rim, frost in the ice theme, a lit edge above faces and
  // along the floor (frost in the ice theme, red in the wyrm hall, gold-tinged in the throne), and the throne's masonry deeper in.
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const index = y * width + x,
        kind = kinds[index],
        edge = edgeDistance[index];
      let color;
      if (kind === FLOOR) {
        const tx = tileX(x),
          ty = tileY(y),
          localX = x - ORIGIN_X - tx * TILE,
          localY = y - originY - ty * TILE,
          tileKind = kindAt(tx, ty);
        if (((color = floorColor(x, y, edge)), isIce(tileKind))) {
          let iceTone = 0.5 + (valueNoise(x, y, 16, 124) - 0.5) * 0.55 + (valueNoise(x, y, 6, 125) - 0.5) * 0.18;
          color = ramp(ICE_RAMP, dither(clamp01(iceTone), 5, x, y) * 0.999);
          const patch = fbm(x * 1.1, y * 1.1, 126);
          patch < 0.36 && (color = mix(color, ICE_DEEP, 0.35 * dither(clamp01((0.36 - patch) / 0.1), 3, x, y)));
          const streakPos = x + y * 0.55 + (valueNoise(x, y, 11, 127) - 0.5) * 10,
            streak = wrap(Math.floor(streakPos), 34);
          (streak < 2
            ? (color = mix(color, ICE_SHINE, 0.55))
            : streak < 4
              ? (color = mix(color, ICE_SHINE, 0.22))
              : streak === 9 && (color = mix(color, ICE_SHINE, 0.18)),
            hash(x, y, 128) < 0.006 && (color = ICE_SHINE),
            localX === 0 || localY === 0
              ? (color = scaleColor(color, 0.9))
              : (localX === 1 || localY === 1) && (color = mix(color, ICE_SHINE, 0.12)),
            !isIce(kindAt(tx - 1, ty)) && localX === 0 && !isWall(tx - 1, ty) && (color = mix(color, ICE_EDGE, 0.5)),
            !isIce(kindAt(tx, ty - 1)) && localY === 0 && !isWall(tx, ty - 1) && (color = mix(color, ICE_EDGE, 0.5)));
        } else if (tileKind === rules.T.CRACK) {
          const mask = crackMasks.get(ty * level.W + tx);
          ((color = ramp(CRACK_RAMP, dither(clamp01(0.5 + (fbm(x * 1.6, y * 1.6, 130) - 0.5) * 0.6), 4, x, y) * 0.999)),
            hash(x, y, 131) < 0.03 && (color = WHITE));
          const onCrack = mask[localY * TILE + localX],
            crackUpLeft = localX > 0 && localY > 0 ? mask[(localY - 1) * TILE + localX - 1] : 0,
            besideCrack =
              !onCrack &&
              ((localX > 0 && mask[localY * TILE + localX - 1]) ||
                (localX < TILE - 1 && mask[localY * TILE + localX + 1]) ||
                (localY > 0 && mask[(localY - 1) * TILE + localX]) ||
                (localY < TILE - 1 && mask[(localY + 1) * TILE + localX]));
          (onCrack ? (color = CRACK_LINE) : crackUpLeft ? (color = ICE_SHINE) : besideCrack && (color = mix(color, ICE_EDGE, 0.45)),
            localX === 0 || localY === 0 || localX === TILE - 1 || localY === TILE - 1
              ? (color = ICE_EDGE)
              : localX === 1 || localY === 1
                ? (color = ICE_SHINE)
                : (localX === TILE - 2 || localY === TILE - 2) && (color = mix(color, ICE_EDGE, 0.5)));
        }
        const light = shaftLight(x, y) + (valueNoise(x, y, 6, 47) - 0.5) * 0.08;
        if (light > 0) {
          const lightLevel = light > 0.5 ? 1 : light > 0.22 ? 0.62 : 0.3;
          color = addColor(scaleColor(color, 1 + 0.08 * lightLevel), theme.warm, lightLevel * 0.6);
        }
        ((color = mix(color, theme.wall[1], 0.55 * dither(clamp01(Math.exp(-edge / 8) * 1.1 - 0.06), 5, x, y))),
          edge < 1.4 && (color = theme.crevice));
      } else if (kind === BACK || kind === FACE) {
        if (((color = wallColor(x, y, faceDepth[index], faceSize[index], kind === BACK)), kind === FACE)) {
          const openLeft = kinds[index - 1] === FLOOR,
            openRight = kinds[index + 1] === FLOOR;
          openLeft || openRight ? (color = theme.wall[1]) : kinds[index - 2] === FLOOR && (color = mix(color, theme.wall[5], 0.4));
        }
      } else {
        const depthShade = Math.exp(-edge / 15),
          layer = edge + (valueNoise(x, y, 13, 12) - 0.5) * 8 + (valueNoise(x, y, 4, 13) - 0.5) * 1.6,
          stratum = Math.floor(layer / 6.5),
          inBand = layer - stratum * 6.5;
        let shade = 0.02 + 0.5 * depthShade + (hash(stratum, 0, 14) - 0.5) * 0.16;
        (inBand < 1.1 ? (shade += 0.14) : inBand > 5.6 && (shade -= 0.12),
          wrap(x + y, 3) === 0 && hash(Math.floor((x - y) / 4), stratum, 15) < 0.6 && (shade -= 0.08),
          (color = mix(theme.dark, ramp(theme.wall, dither(clamp01(shade), 7, x, y) * 0.999), clamp01(depthShade * 1.7))));
        // The pixel as the rim hooks read it: position, nearness to the floor (depthShade), place in its band and band number.
        const rimPixel = {
          T: theme,
          vx: x,
          vy: y,
          Xv: x,
          Yv: y,
          near: depthShade,
          lc: inBand,
          bi: stratum,
        };
        (hooks?.rim && (color = hooks.rim(color, rimPixel)),
          look.rim2 && (color = mix(color, look.rim2(color, rimPixel), 0.5)),
          theme.ice &&
            inBand < 1.1 &&
            hash(Math.floor((x + y) / 3), stratum, 87) < 0.6 &&
            (color = mix(color, theme.frost, 0.4 * clamp01(depthShade * 1.6))),
          (y + 1 < height ? kinds[index + width] : ROCK) === FACE
            ? (color = theme.ice
                ? mix(color, theme.frost, 0.85)
                : look.name === 'wyrm'
                  ? mix(theme.red[1], theme.wall[3], 0.25)
                  : mix(color, theme.lip, 0.75))
            : y + 2 < height && kinds[index + 2 * width] === FACE
              ? (color = mix(color, theme.lip, 0.3))
              : edge < 1.6
                ? (color =
                    (y > 0 && kinds[index - width] === FLOOR) ||
                    (x > 0 && kinds[index - 1] === FLOOR) ||
                    (y > 0 && x > 0 && kinds[index - width - 1] === FLOOR && kinds[index + 1] !== FLOOR && kinds[index + width] !== FLOOR)
                      ? look.name === 'wyrm'
                        ? mix(theme.red[1], theme.lip, 0.2)
                        : look.throne
                          ? mix(theme.lip, theme.gold, 0.3)
                          : theme.lip
                      : theme.wall[1])
                : edge < 2.6 && (color = mix(color, theme.wall[5], 0.3)));
        // Shaft light reaches the wall tops near the floor too. In the throne, wall tops more than 5 px from the floor turn to
        // masonry, fully once 10 px in from the plan's sides and bottom.
        const light = shaftLight(x, y);
        if (
          (light > -0.4 && (color = addColor(color, theme.warm, clamp01(light + 0.4) * 0.3 * depthShade)),
          look.throne && edge > 5 && y > originY + 6)
        ) {
          const inset = Math.min(x - ORIGIN_X + 6, ORIGIN_X + level.W * TILE + 6 - x, originY + level.H * TILE + 4 - y);
          color = mix(color, throneMasonry(x, y, edge, color), clamp01(inset / 10));
        }
      }
      setPixel(x, y, quantize(color));
    }
  /**
   * The throne's masonry on a wall top, mixed into color by how far the pixel is from the floor (none at edge 5, fully from 8):
   * bricks 18 px wide in courses of 12 px (every other course shifted 9 px), dark joints with a lit line beside them, a gold
   * line 6.5–8 px from the floor and a dark one at 8–9 px.
   */
  function throneMasonry(px, py, edge, color) {
    const amount = clamp01((edge - 5) / 3),
      course = Math.floor((py - originY) / 12),
      shiftedX = px + (course & 1) * 9,
      brickX = wrap(shiftedX, 18),
      courseY = wrap(py - originY, 12);
    let stone = ramp(
      theme.wall.slice(2, 6),
      dither(0.45 + (hash(Math.floor(shiftedX / 18), course, 621) - 0.5) * 0.4 + (fbm(px * 2, py * 2, 622) - 0.5) * 0.2, 3, px, py) * 0.999,
    );
    return (
      brickX === 0 || courseY === 0 ? (stone = theme.wall[1]) : (brickX === 1 || courseY === 1) && (stone = mix(stone, theme.lip, 0.25)),
      edge > 6.5 && edge < 8 ? (stone = mix(theme.gold, theme.wall[2], 0.3)) : edge >= 8 && edge < 9 && (stone = theme.wall[1]),
      hash(px, py, 623) < 0.03 && (stone = scaleColor(stone, 0.9)),
      mix(color, stone, amount)
    );
  }
  /**
   * The floor at a pixel before ice, cracks and light: in the frost hall snow (shaded drifts, a relief of lit and shaded
   * slopes, white and shaded specks), else the theme's floor mottled with noise and recoloured by the hooks' floor.
   */
  function floorColor(px, py, edge) {
    if (look.floor === 'snow') {
      const snowTone = clamp01(0.42 + (fbm(px * 0.9, py * 0.9, 120) - 0.5) * 0.9 + (valueNoise(px, py, 7, 121) - 0.5) * 0.25);
      let snow = ramp(SNOW_RAMP, dither(snowTone, 4, px, py) * 0.999);
      const drift = valueNoise(px + py * 0.4, py, 9, 122);
      drift > 0.6 && (snow = mix(snow, SNOW_SHADE, 0.38 * dither(clamp01((drift - 0.6) / 0.2), 3, px, py)));
      const relief = valueNoise(px, py, 5, 132),
        reliefNext = valueNoise(px + 1, py + 1, 5, 132);
      reliefNext - relief > 0.07 ? (snow = mix(snow, SNOW_SHADE, 0.22)) : relief - reliefNext > 0.07 && (snow = mix(snow, WHITE, 0.5));
      const roll = hash(px, py, 123);
      return (roll < 0.012 ? (snow = WHITE) : roll > 0.985 && (snow = mix(snow, SNOW_SHADE, 0.5)), snow);
    }
    // p: 99 tells the hooks the pixel is far from a path (halls have none). The gigas floor frosts where a is above -34, so in
    // the throne (a = -14 - 3 × edge) the frost gathers along the walls; the other hooks get the distance itself.
    let floorTone = 0.45 + (fbm(px * 0.8, py * 0.8, 120) - 0.5) * 0.7 + (valueNoise(px, py, 9, 121) - 0.5) * 0.2,
      color = ramp(theme.floor, dither(clamp01(floorTone), 4, px, py) * 0.999);
    return (
      hooks?.floor &&
        (color = hooks.floor(color, {
          T: theme,
          x: px,
          y: py,
          X: px,
          Y: py,
          p: 99,
          a: look.throne ? -14 - edge * 3 : edge,
        })),
      color
    );
  }
  // The throne's medallion, centred on the wall-top pixel farthest from the floor (inside the plan's border), when that is more
  // than 16 px: an oval disc (a radius up to 30 px, 15% flatter) with a dark rim and a gold ring, a faint gold ring at 45% of
  // the radius, the five Regis' gems round it at 72% (Regirock at the top, then clockwise), and seven gold dots in the middle.
  if (look.throne) {
    let deepest = -1,
      centerX = 0,
      centerY = 0;
    for (let y = originY + TILE; y < originY + (level.H - 1) * TILE; y++)
      for (let x = ORIGIN_X + TILE; x < ORIGIN_X + (level.W - 1) * TILE; x++) {
        const index = y * width + x;
        kinds[index] === ROCK && edgeDistance[index] > deepest && ((deepest = edgeDistance[index]), (centerX = x), (centerY = y));
      }
    if (deepest > 16) {
      const radius = Math.min(30, deepest - 8);
      for (let y = centerY - radius - 3; y <= centerY + radius + 3; y++)
        for (let x = centerX - radius - 3; x <= centerX + radius + 3; x++) {
          const distance = Math.hypot(x - centerX, (y - centerY) * 1.15);
          if (distance > radius + 2) continue;
          let color = getPixel(x, y);
          (distance > radius
            ? (color = theme.wall[1])
            : distance > radius - 2
              ? (color = theme.gold)
              : distance > radius - 3
                ? (color = mix(theme.gold, theme.wall[1], 0.5))
                : (color = mix(color, theme.wall[2], 0.35)),
            Math.abs(distance - radius * 0.45) < 0.6 && (color = mix(theme.gold, color, 0.5)),
            setPixel(x, y, color));
        }
      [...'RISKD'].forEach((letter, i) => {
        const angle = -Math.PI / 2 + (i * Math.PI * 2) / 5,
          gemX = Math.round(centerX + Math.cos(angle) * radius * 0.72),
          gemY = Math.round(centerY + (Math.sin(angle) * radius * 0.72) / 1.15),
          regi = REGIS[letter];
        for (let dy = -3; dy <= 3; dy++)
          for (let dx = -3; dx <= 3; dx++) {
            const distance = Math.hypot(dx, dy);
            distance > 3.2 || setPixel(gemX + dx, gemY + dy, distance > 2.4 ? theme.wall[1] : dx + dy < -1 ? regi.hi : regi.c);
          }
      });
      for (const [dx, dy] of [
        [0, 0],
        [-4, -2],
        [4, -2],
        [-5, 1],
        [5, 1],
        [-2, 3],
        [2, 3],
      ])
        (setPixel(centerX + dx, centerY + dy, theme.gold), setPixel(centerX + dx + 1, centerY + dy, scaleColor(theme.gold, 0.7)));
    }
  }
  // Copper wires along the floor between wired panels (hall.wires, such as 'a=b' both ways or 'b>c' one way), from the middle of
  // one panel's tile to the other's with one bend (across first when the corner tile is open, else up or down first). Only floor
  // pixels are painted: a copper strip 3 px wide with a dark groove before it (above a run across, left of a run down); a one-way
  // wire gets brass studs every 4th point from 40% to 62% of its length. Each wire is kept with those points for the pulses.
  const wires = [];
  for (const wire of hall.wires || []) {
    const fromTile = level.pcell[level.pname.indexOf(wire[0])],
      toTile = level.pcell[level.pname.indexOf(wire[2])];
    if (fromTile == null || toTile == null) continue;
    const fromX = ORIGIN_X + (fromTile % level.W) * TILE + 12,
      fromY = originY + Math.floor(fromTile / level.W) * TILE + 12,
      toX = ORIGIN_X + (toTile % level.W) * TILE + 12,
      toY = originY + Math.floor(toTile / level.W) * TILE + 12,
      points = [],
      corner = !isWall(Math.floor((toX - ORIGIN_X) / TILE), Math.floor((fromY - originY) / TILE)) ? [toX, fromY] : [fromX, toY];
    for (const [x0, y0, x1, y1] of [
      [fromX, fromY, corner[0], corner[1]],
      [corner[0], corner[1], toX, toY],
    ]) {
      const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
      for (let i = 0; i <= steps; i++)
        points.push([Math.round(x0 + ((x1 - x0) * i) / (steps || 1)), Math.round(y0 + ((y1 - y0) * i) / (steps || 1))]);
    }
    const floorPoints = points.filter(([x, y]) => kinds[y * width + x] === FLOOR);
    for (const [x, y] of floorPoints)
      points.some(([otherX, otherY]) => otherY === y && Math.abs(otherX - x) === 1)
        ? (setPixel(x, y - 2, mix(getPixel(x, y - 2), theme.crevice, 0.5)),
          setPixel(x, y - 1, COPPER[3]),
          setPixel(x, y, COPPER[2]),
          setPixel(x, y + 1, COPPER[0]))
        : (setPixel(x - 2, y, mix(getPixel(x - 2, y), theme.crevice, 0.5)),
          setPixel(x - 1, y, COPPER[3]),
          setPixel(x, y, COPPER[2]),
          setPixel(x + 1, y, COPPER[0]));
    if (wire[1] === '>')
      for (let i = Math.floor(floorPoints.length * 0.4); i < floorPoints.length * 0.62; i += 4) {
        const [x, y] = floorPoints[i];
        setPixel(x, y, BRASS[2]);
      }
    wires.push({
      from: wire[0],
      to: wire[2],
      both: wire[1] === '=',
      pts: floorPoints,
    });
  }
  const painter = {
      set: setPixel,
      get: getPixel,
      T: theme,
      ox: 0,
      oy: 0,
    },
    isBackWall = (px, py) => px >= 0 && py >= 0 && px < width && py < height && kinds[py * width + px] === BACK;
  // The back wall. Prism hall: steel ribs 7 px wide every 46 px from 58 px either side of the middle (at most 6 a side), lit on
  // their left, with a pale rivet every 7 px; and a copper band 3 px tall from 12 px above the floor line.
  let dots = [],
    eyes = [],
    giant = null;
  if (look.name === 'prism') {
    for (const side of [-1, 1])
      for (let i = 0; i < 6; i++) {
        const ribX = midX + side * (58 + i * 46);
        if (ribX < 4 || ribX > width - 5) break;
        for (let y = 0; y < height; y++)
          for (let x = ribX - 3; x <= ribX + 3; x++) {
            if (!isBackWall(x, y)) continue;
            const dx = x - ribX;
            let color =
              dx === -3 ? theme.wall[1] : dx === 3 ? theme.wall[0] : dx < 0 ? theme.wall[5] : dx === 0 ? theme.wall[4] : theme.wall[3];
            (wrap(y, 7) === 3 && Math.abs(dx) === 1 && (color = theme.lip), setPixel(x, y, color));
          }
      }
    for (let x = 0; x < width; x++) {
      const bandY = footY[x] - 12;
      for (let dy = 0; dy < 3; dy++)
        isBackWall(x, bandY + dy) && setPixel(x, bandY + dy, dy === 0 ? COPPER[3] : dy === 1 ? COPPER[2] : COPPER[0]);
    }
  }
  // Wyrm hall: jade runes (each with a dark pixel below and right of each cell) every 15 px from 62 px either side of the middle
  // out to the room's edges, their foot 10 px above the floor line, only where the pixel just above the top-left cell and the
  // bottom-right cell are back wall. Then the throne gets the giant, the other halls roompaint.js's dot panel (the prism hall
  // with the second ornament row).
  if (look.name === 'wyrm')
    for (const side of [-1, 1])
      for (let viewX = side * 62; ; viewX += side * 15) {
        const left = midX + viewX - 2;
        if (left < 4 || left > width - 9) break;
        const bottomY = footY[left + 2] - 10;
        if (!(!isBackWall(left, bottomY - 7) || !isBackWall(left + 4, bottomY)))
          for (const [dx, dy] of runeGlyph(viewX)) {
            const x = left + dx,
              y = bottomY - 6 + dy;
            (setPixel(x, y, theme.jade[1]), setPixel(x + 1, y + 1, mix(theme.wall[0], theme.dark, 0.5)));
          }
      }
  look.throne
    ? ((giant = paintGiant(painter, midX, footY, isBackWall)), (eyes = giant.eyes))
    : (dots = paintDotPanel(painter, midX, originY + 6, isBackWall, [ornamentLine(ORNAMENT[look.name === 'prism' ? 1 : 0])]));
  // The decor on wall tiles ('#') below the top row that border open ones, but not on a tile whose top is over 2 px above the
  // floor line under the back wall, nor next to an emitter, crystal or the exit. A roll (seeded by tile and the hall name's
  // length) gives 34% a spike, 14–22 px tall and 4–6.5 px half-wide times the look's grow (no taller than the room above its
  // base), and 16% a mound of radius 5–7 px. The base is 2 px above the face (4 px above the tile's bottom without one), up to
  // 4 px either side of the tile's middle.
  const decor = [];
  for (let ty = 1; ty < level.H; ty++)
    for (let tx = 0; tx < level.W; tx++) {
      if (charAt(tx, ty) !== '#') continue;
      let open = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) isWall(tx + dx, ty + dy) || open++;
      if (!open) continue;
      const hasFace = !isWall(tx, ty + 1) && ty + 1 < level.H,
        openAbove = !isWall(tx, ty - 1),
        roll = hash(tx, ty, 90 + hall.name.length),
        seed = Math.round(hash(tx, ty, 91) * 1e3),
        x = ORIGIN_X + tx * TILE + 12 + Math.round((hash(tx, ty, 92) - 0.5) * 8),
        y = originY + ty * TILE + (hasFace ? FACE_TOP - 2 : TILE - 4);
      if (
        originY + ty * TILE < footY[ORIGIN_X + tx * TILE + 12] - 2 ||
        [...'><v^*X'].some((char) =>
          [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ].some(([dx, dy]) => charAt(tx + dx, ty + dy) === char),
        )
      )
        continue;
      const space = y - (originY + ty * TILE) + (openAbove ? 3 : 14);
      if (roll < 0.34) {
        const spikeHeight = Math.min(space, Math.round((14 + 8 * hash(seed, 2, 8)) * (look.grow?.[0] ?? 1))),
          halfWidth = (4 + 2.5 * hash(seed, 3, 8)) * (look.grow?.[1] ?? 1);
        decor.push({
          kind: 'spike',
          x: x,
          y: y,
          h: spikeHeight,
          w: halfWidth,
          n: seed,
        });
      } else if (roll < 0.5) {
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
  // Drawn from the back to the front, with x relative to the middle of the back wall (the painter's ox puts it back; painters
  // such as the dragon pillar face the middle by its sign): the frost hall's ice crystals and snow mounds, rock spikes for 55%
  // of the wyrm hall's spikes, else the look's spike and mound. A painter that throws is skipped.
  decor.sort((a, b) => a.y - b.y);
  const centeredPainter = {
    set: setPixel,
    get: getPixel,
    T: theme,
    ox: -midX,
    oy: 0,
  };
  for (const prop of decor) {
    const centered = {
      ...prop,
      x: prop.x - midX,
    };
    try {
      look.props === 'ice'
        ? (prop.kind === 'spike' ? paintCrystal : paintSnowMound)(centeredPainter, centered)
        : prop.kind === 'spike'
          ? (look.name === 'wyrm' && hash(prop.n, 9, 77) < 0.55 ? paintSpike : look.spike)(centeredPainter, centered)
          : look.mound(centeredPainter, centered);
    } catch (error) {}
  }
  const canvas = makeCanvas(width, height);
  canvas.getContext('2d').putImageData(image, 0, 0);
  // The ornament dots' glow (a faint 4 px square round a 2 px dot), and two pictures of each shaft (makeBeam at times 0 and 7)
  // that the frame loop draws with different flickers.
  const dotGlow = makeCanvas(width, height);
  {
    const ctx = dotGlow.getContext('2d'),
      [red, green, blue] = theme.dotGlow;
    for (const [x, y] of dots)
      ((ctx.fillStyle = `rgba(${red},${green},${blue},0.35)`),
        ctx.fillRect(x - 1, y - 1, 4, 4),
        (ctx.fillStyle = `rgb(${red},${green},${blue})`),
        ctx.fillRect(x, y, 2, 2));
  }
  const beams = shafts.map((shaft) => [makeBeam(theme, shaft, 0), makeBeam(theme, shaft, 7)]);
  return {
    canvas: canvas,
    W: width,
    H: height,
    OY: originY,
    MT: marginTop,
    shafts: shafts,
    beams: beams,
    dotGlow: dotGlow,
    dots: dots,
    eyes: eyes,
    giant: giant,
    // How much light reaches a point (0.74–1.2): more in a shaft, less near a wall (a wall pixel counts as at the wall).
    lightAt: (px, py) => {
      ((px = Math.max(0, Math.min(width - 1, Math.round(px)))), (py = Math.max(0, Math.min(height - 1, Math.round(py)))));
      const index = py * width + px,
        edge = kinds[index] === FLOOR ? edgeDistance[index] : 0;
      return Math.max(0.74, Math.min(1.2, 1 + 0.16 * Math.max(0, shaftLight(px, py)) - 0.28 * Math.exp(-edge / 8)));
    },
    footY: footY,
    backTop: backTop,
    wires: wires,
    CXW: midX,
    cls: kinds,
    FLOOR: FLOOR,
  };
}
/**
 * A random rune on a grid 5 cells wide and 7 tall, like dragochamber.js's but without its dot: a stem down the middle (sometimes
 * broken), a tick at the top, a bar or two halfway down and a foot stroke at one side. The same seed gives the same rune.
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
    cells
  );
}
/**
 * The crack lines of a cracked tile, the same for the same tile index: 5–7 rays 9–14 px long from a point near the middle, each
 * bent once, and a link between neighbouring rays 4.5–7 px out from it (each 55% likely); all kept 3 px inside the tile.
 * @returns {Uint8Array} TILE × TILE pixels, 1 on a crack
 */
function crackPattern(tile) {
  const mask = new Uint8Array(TILE * TILE),
    random = rng(tile * 7919 + 13),
    mark = (x, y) => {
      x >= 3 && y >= 3 && x <= 20 && y <= 20 && (mask[y * TILE + x] = 1);
    },
    // A pixel line between two points (Bresenham).
    line = (x0, y0, x1, y1) => {
      ((x0 = Math.round(x0)), (y0 = Math.round(y0)), (x1 = Math.round(x1)), (y1 = Math.round(y1)));
      const dx = Math.abs(x1 - x0),
        dy = -Math.abs(y1 - y0),
        stepX = x0 < x1 ? 1 : -1,
        stepY = y0 < y1 ? 1 : -1;
      let error = dx + dy;
      for (; mark(x0, y0), !(x0 === x1 && y0 === y1);) {
        const error2 = 2 * error;
        (error2 >= dy && ((error += dy), (x0 += stepX)), error2 <= dx && ((error += dx), (y0 += stepY)));
      }
    },
    centerX = 11.5 + random.range(-2.5, 2.5),
    centerY = 11.5 + random.range(-2.5, 2.5),
    rays = 5 + random.int(0, 2),
    startAngle = random.range(0, Math.PI * 2),
    knots = [];
  for (let i = 0; i < rays; i++) {
    const angle = startAngle + (i / rays) * Math.PI * 2 + random.range(-0.35, 0.35),
      length = random.range(9, 14),
      bendAngle = angle + random.range(-0.5, 0.5),
      bendDistance = length * random.range(0.35, 0.6),
      bendX = centerX + Math.cos(bendAngle) * bendDistance,
      bendY = centerY + Math.sin(bendAngle) * bendDistance;
    (line(centerX, centerY, bendX, bendY), line(bendX, bendY, centerX + Math.cos(angle) * length, centerY + Math.sin(angle) * length));
    const knotDistance = random.range(4.5, 7);
    knots.push([centerX + Math.cos(angle) * knotDistance, centerY + Math.sin(angle) * knotDistance]);
  }
  for (let i = 0; i < knots.length; i++)
    if (random.chance(0.55)) {
      const [x0, y0] = knots[i],
        [x1, y1] = knots[(i + 1) % knots.length];
      line(x0, y0, x1, y1);
    }
  return mask;
}
// Regigigas in the throne's back wall: its white body, gold shoulders and head, green moss and feet, the darker gold trim (wrists,
// belt, the alcove's rim), the dark lines between parts, and its eyes (yellow and green by turns).
const GIANT_BODY_RAMP = [
    [92, 96, 108],
    [140, 144, 156],
    [184, 188, 198],
    [218, 222, 230],
    [242, 244, 248],
  ],
  GIANT_GOLD_RAMP = [
    [120, 84, 16],
    [176, 132, 30],
    [222, 180, 52],
    [246, 214, 92],
    [255, 240, 168],
  ],
  GIANT_MOSS_RAMP = [
    [34, 82, 36],
    [62, 128, 50],
    [104, 182, 72],
    [158, 222, 112],
  ],
  GIANT_TRIM_RAMP = [
    [110, 76, 20],
    [176, 128, 40],
    [226, 182, 72],
    [255, 226, 140],
  ],
  GIANT_LINE = [22, 22, 30],
  EYE_COLORS = [
    [255, 226, 80],
    [120, 236, 110],
  ];
/**
 * Paints Regigigas into the throne's back wall, centred at centerX, from 6 px below the top of the picture down to the floor
 * line (footY[centerX]): first an alcove cut into the wall round it (darkened stone in blocks of 14 × 9 px, round at the top,
 * with a gold rim), then its parts, lit from the top left, only on back wall pixels (and the bottom two rows): feet, legs and a
 * body with dark seams and a gold belt, arms with dark bands, gold wrists, hands with dark finger lines, gold shoulders and a
 * gold head dome with moss on them, and a dark face. A pixel next to a part painted before its own gets a dark line (gold on
 * the face). Last its seven eyes, one in the middle of the face and six round it.
 * @returns {{eyes: number[][], cx: number, cy: number, rx: number, ry: number, face: number[]}} each eye's top-left pixel and
 *   colour index ([x, y, 0 yellow or 1 green]), the body's middle and half sizes (not used), and the face's middle
 */
function paintGiant(painter, centerX, footY, isBackWall) {
  const { set: set, get: get, T: theme } = painter,
    baseY = footY[centerX] - 1,
    topY = 6,
    height = baseY - topY,
    // The parts' shapes, in units of the giant's height from its top middle. Each returns null outside, else the point in the
    // shape's own units, its squared distance and, for a capsule, how far along it is (0–1).
    ellipse = (cx, cy, rx, ry) => (x, y) => {
      const nx = (x - cx) / rx,
        ny = (y - cy) / ry,
        distance = nx * nx + ny * ny;
      return distance <= 1 ? [nx, ny, distance] : null;
    },
    capsule = (x0, y0, x1, y1, radius) => (x, y) => {
      const dx = x1 - x0,
        dy = y1 - y0,
        t = clamp01(((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy)),
        closestX = x0 + dx * t,
        closestY = y0 + dy * t,
        nx = (x - closestX) / radius,
        ny = (y - closestY) / radius,
        distance = nx * nx + ny * ny;
      return distance <= 1 ? [nx, ny, distance, t] : null;
    },
    limbs = [];
  for (const side of [-1, 1])
    (limbs.push(['hand', ellipse(side * 0.6, 0.93, 0.11, 0.075)]),
      limbs.push(['wrist', capsule(side * 0.59, 0.8, side * 0.6, 0.86, 0.085)]),
      limbs.push(['arm', capsule(side * 0.5, 0.42, side * 0.59, 0.82, 0.1)]));
  for (const side of [-1, 1]) limbs.push(['shoulder', ellipse(side * 0.38, 0.38, 0.17, 0.15)]);
  (limbs.push([
    'dome',
    (x, y) => {
      const hit = ellipse(0, 0.36, 0.34, 0.3)(x, y);
      return hit && y < 0.47 ? hit : null;
    },
  ]),
    limbs.push(['face', ellipse(0, 0.33, 0.2, 0.1)]));
  // The parts in painting order (a later part covers an earlier one): feet, legs, body, arms, shoulders, head dome, face.
  // partMap holds, per pixel (key y × 4096 + x), the topmost part there: [its index, its shape's answer, nx, ny].
  const parts = [
      ...[
        ['foot', ellipse(-0.2, 0.95, 0.11, 0.06)],
        ['foot', ellipse(0.2, 0.95, 0.11, 0.06)],
        ['leg', ellipse(-0.19, 0.86, 0.11, 0.1)],
        ['leg', ellipse(0.19, 0.86, 0.11, 0.1)],
        [
          'body',
          (x, y) => {
            const hit = ellipse(0, 0.57, 0.42, 0.33)(x, y);
            return hit && y < 0.86 ? hit : null;
          },
        ],
      ],
      ...limbs.filter((limb) => limb[0] === 'arm' || limb[0] === 'wrist' || limb[0] === 'hand'),
      ...limbs.filter((limb) => limb[0] === 'shoulder'),
      limbs.find((limb) => limb[0] === 'dome'),
      limbs.find((limb) => limb[0] === 'face'),
    ],
    halfWidth = Math.round(height * 0.78),
    partAt = (px, py) => {
      const nx = (px + 0.5 - centerX) / height,
        ny = (py + 0.5 - topY) / height;
      for (let i = parts.length - 1; i >= 0; i--) {
        const hit = parts[i][1](nx, ny);
        if (hit) return [i, hit, nx, ny];
      }
      return null;
    },
    partMap = new Map();
  for (let y = topY - 2; y <= baseY + 2; y++)
    for (let x = centerX - halfWidth; x <= centerX + halfWidth; x++) {
      const found = partAt(x, y);
      found && partMap.set(y * 4096 + x, found);
    }
  const partIndexAt = (x, y) => partMap.get(y * 4096 + x)?.[0] ?? -1;
  // The alcove: straight sides 12 px out from the body's half width, a round top from 42% of the height.
  for (let y = topY - 5; y <= baseY; y++)
    for (let x = centerX - halfWidth - 14; x <= centerX + halfWidth + 14; x++) {
      if (!isBackWall(x, y)) continue;
      const nx = (x - centerX) / (halfWidth + 12),
        ny = (y - (topY + height * 0.42)) / (height * 0.48),
        distance = nx * nx + Math.min(0, ny) ** 2;
      if (distance > 1) continue;
      let color = mix(get(x, y), theme.dark, 0.45);
      (distance > 0.88
        ? (color = distance > 0.95 ? GIANT_TRIM_RAMP[1] : GIANT_TRIM_RAMP[2])
        : (wrap(y - topY, 9) === 0 || wrap(x - centerX + (Math.floor((y - topY) / 9) & 1) * 7, 14) === 0) &&
          (color = mix(color, theme.dark, 0.4)),
        set(x, y, color));
    }
  // Light on a part: brighter to its top left and towards its middle.
  const shade = (localX, localY, distance) => clamp01(0.58 - localX * 0.32 - localY * 0.3 + Math.sqrt(Math.max(0, 1 - distance)) * 0.25);
  for (const [key, found] of partMap) {
    const x = key % 4096,
      y = Math.floor(key / 4096);
    if (!isBackWall(x, y) && y < baseY - 1) continue;
    const [partIndex, hit, nx, ny] = found,
      part = parts[partIndex][0],
      [localX, localY, distance] = hit;
    let color,
      tone = shade(localX, localY, distance) + (fbm(x * 2, y * 2, 611) - 0.5) * 0.12;
    if (part === 'body' || part === 'leg' || part === 'arm') {
      if (((color = ramp(GIANT_BODY_RAMP, dither(tone, 5, x, y) * 0.999)), part === 'body')) {
        const across = localX / Math.sqrt(Math.max(0.12, 1 - localY * localY));
        ([-0.62, -0.25, 0.25, 0.62].some((seam) => Math.abs(across - seam) < 0.07) && ny > 0.42 && (color = GIANT_LINE),
          Math.abs(ny - 0.74) < 0.012 && Math.abs(localX) < 0.85 && (color = GIANT_TRIM_RAMP[2]));
      }
      if (part === 'arm') {
        const along = hit[3];
        [0.3, 0.55, 0.8].some((band) => Math.abs(along - band) < 0.05) && (color = GIANT_LINE);
      }
      part === 'leg' && Math.abs(localY + 0.1) < 0.18 && (color = GIANT_LINE);
    } else if (part === 'wrist') color = ramp(GIANT_TRIM_RAMP, dither(tone, 4, x, y) * 0.999);
    else if (part === 'hand')
      ((color = ramp(GIANT_BODY_RAMP, dither(tone * 0.9, 4, x, y) * 0.999)),
        wrap(x - centerX, 5) === 0 && localY > -0.2 && (color = GIANT_LINE));
    else if (part === 'foot') color = ramp(GIANT_MOSS_RAMP, dither(tone, 4, x, y) * 0.999);
    else if (part === 'shoulder' || part === 'dome') {
      color = ramp(GIANT_GOLD_RAMP, dither(tone, 5, x, y) * 0.999);
      const moss = fbm(x * 2.6, y * 2.6, 612 + (part === 'dome' ? 1 : 0));
      (moss > 0.56 && (color = ramp(GIANT_MOSS_RAMP, dither(clamp01(tone + (moss - 0.56) * 2 - 0.2), 3, x, y) * 0.999)),
        part === 'dome' && Math.abs(ny - 0.46) < 0.012 && (color = GIANT_TRIM_RAMP[1]));
    } else color = mix(GIANT_LINE, [40, 36, 30], clamp01(0.5 - localY * 0.4));
    ([partIndexAt(x + 1, y), partIndexAt(x - 1, y), partIndexAt(x, y + 1), partIndexAt(x, y - 1)].some(
      (neighbour) => neighbour < partIndex,
    ) && (color = part === 'face' ? GIANT_TRIM_RAMP[1] : GIANT_LINE),
      set(x, y, scaleColor(color, 0.86)));
  }
  // lastPart is not used. The eyes are 4 × 4 px with cut corners, darker to the bottom right, spread eyeSpread × 1.7 across
  // and × 0.75 down from the face's middle.
  const lastPart = parts.length - 1,
    faceX = centerX,
    faceY = Math.round(topY + 0.33 * height),
    eyeSpread = Math.max(3, Math.round(height * 0.055)),
    eyes = [];
  return (
    [
      [0, 0],
      ...[0, 1, 2, 3, 4, 5].map((i) => [
        Math.round(Math.cos((i * Math.PI) / 3) * eyeSpread * 1.7),
        Math.round(Math.sin((i * Math.PI) / 3) * eyeSpread * 0.75),
      ]),
    ].forEach(([offsetX, offsetY], i) => {
      const left = faceX + offsetX - 1,
        top = faceY + offsetY - 1,
        color = EYE_COLORS[i % 2];
      for (let dx = -1; dx <= 2; dx++)
        for (let dy = -1; dy <= 2; dy++)
          ((dx === -1 || dx === 2) && (dy === -1 || dy === 2)) ||
            set(left + dx, top + dy, dx + dy >= 3 ? GIANT_LINE : mix(color, GIANT_LINE, dx + dy <= 0 ? 0.35 : 0.5));
      eyes.push([left, top, i % 2]);
    }),
    {
      eyes: eyes,
      cx: centerX,
      cy: topY + Math.round(height * 0.45),
      rx: halfWidth,
      ry: Math.round(height * 0.4),
      face: [faceX, faceY],
    }
  );
}
/**
 * Paints a hall's sprites (tiles of 24 px; colours from the look's theme, outlines in look.OUT): boulder and bshadow (its
 * shadow), pit (an open hole) and filled (a hole a boulder filled), plate[channel][pressed], gate[channel] (a slab DH = 30 px
 * tall that sinks into the floor as it opens) and gateOpen[channel] (the floor under it), seal (the closed exit) and sealOpen
 * (the open exit, three turns), mirror[orientation] ('/' then '\'), emit[dir], crystal[lit], panel[lit], orb,
 * ped[letter][lit] (the pedestals), glow(radius, colour) and the glows made with it, ring[letter] (under the Regi in play),
 * marker[letter] (the arrow over it) and shadow[size] (0–3).
 */
function paintSprites(look) {
  const theme = look.pal,
    sprites = {},
    outline = look.OUT,
    gems = look.gem || CHANNEL_COLORS,
    // A ramp's colour at an index, clamped to the ramp.
    rampAt = (colors, index) => colors[Math.max(0, Math.min(colors.length - 1, index))];
  // The boulder: a lumpy grey ball lit from the top left, with grain, two dark cracks, a pale glint and, in the ice theme, snow on
  // its top; and its shadow.
  ((sprites.boulder = paintCanvas(24, 24, (x, y) => {
    const angle = Math.atan2(y - 12, x - 11.5),
      radius = 10.4 + (valueNoise(angle * 3 + 10, 0, 1, 57) - 0.5) * 1.2,
      nx = (x - 11.5) / radius,
      ny = (y - 12) / (radius * 0.96),
      distance = nx * nx + ny * ny;
    if (distance > 1) return null;
    if (distance > 0.83) return outline;
    const nz = Math.sqrt(1 - distance),
      light = clamp01(-nx * 0.5 - ny * 0.62 + nz * 0.55);
    let level = Math.floor(light * 5.4 + bayer(x, y) * 0.8);
    const grain = fbm(x * 2.6, y * 2.6, 52);
    return (
      grain < 0.4 ? (level -= 1) : grain > 0.62 && (level += 1),
      hash(x, y, 53) < 0.05 && (level -= 1),
      (Math.abs(x - 8 - (y - 6) * 0.35) < 0.6 && y > 7 && y < 12) || (Math.abs(y - 17 - (x - 13) * 0.3) < 0.55 && x > 13 && x < 19)
        ? STONE_RAMP[1]
        : theme.ice && y < 9 && ny < -0.35 && hash(x, y, 58) < 0.8
          ? y < 6
            ? SNOW_RAMP[3]
            : SNOW_RAMP[1]
          : ((x === 7 || x === 8) && y === 5) || (x === 6 && y === 6)
            ? STONE_RAMP[6]
            : rampAt(STONE_RAMP, Math.max(1, Math.min(6, level)))
    );
  })),
    (sprites.bshadow = paintCanvas(26, 8, (x, y) => {
      const nx = (x - 13.5) / 12,
        ny = (y - 3.5) / 3.6,
        distance = nx * nx + ny * ny;
      return distance <= 0.5 ? [...outline, 120] : distance <= 1 && bayer(x, y) < 0.6 ? [...outline, 80] : null;
    })));
  // The inside of a hole, dark to light (deep blues in the ice theme, else the dark and the theme's walls).
  const pitRamp = theme.ice
      ? [
          [4, 8, 18],
          [8, 16, 32],
          [16, 32, 58],
          [30, 60, 98],
          [56, 104, 150],
          [100, 160, 204],
        ]
      : [theme.dark, ...theme.wall.slice(1, 6)],
    // Whether a pixel is inside a hole: a squarish blob about 19 × 18 px with a wobbly edge, shrunk by inset px (grown when
    // negative).
    inPit = (x, y, inset = 0) => {
      const angle = Math.atan2(y - 12.5, x - 11.5),
        wobble = 1 + (valueNoise(angle * 2.2 + 20, 3, 1, 61) - 0.5) * 0.16,
        ax = Math.abs(x - 11.5) / (9.6 * wobble - inset),
        ay = Math.abs(y - 12.5) / (8.8 * wobble - inset);
      return Math.pow(ax, 3) + Math.pow(ay, 3) <= 1;
    };
  // An open hole: worn floor round it, a rim (light at the bottom, dark at the top), walls lit near the top edge that fade to
  // dark within 9 px of it. A filled hole: rubble (stone mixed with floor, lighter at the top) crossed by thin lines of floor
  // colour, in a worn ring.
  ((sprites.pit = paintCanvas(24, 24, (x, y) => {
    if (!inPit(x, y)) return inPit(x, y, -1.4) ? (hash(x, y, 62) < 0.55 ? scaleColor(theme.floor[0], 0.82) : theme.worn) : null;
    if (!inPit(x, y, 1)) return y > 14 ? theme.lip : theme.crevice;
    let depth = 0;
    for (; inPit(x, y - depth - 1) && depth < 30;) depth++;
    if (depth < 7) {
      let level = 5 - Math.floor(depth * 0.75);
      return (depth % 3 === 2 && level--, hash(x, y, 64) < 0.15 && level--, rampAt(pitRamp, level));
    }
    return depth < 9 && bayer(x, y) < 0.5 - (depth - 7) * 0.25 ? pitRamp[1] : pitRamp[0];
  })),
    (sprites.filled = paintCanvas(24, 24, (x, y) => {
      if (!inPit(x, y, -0.6)) return inPit(x, y, -1.6) && hash(x, y, 68) < 0.5 ? theme.worn : null;
      if (!inPit(x, y, 0.6)) return hash(x, y, 63) < 0.5 ? theme.crevice : theme.worn;
      const centerX = 11.5,
        centerY = 12.5,
        angle = Math.atan2(y - centerY, x - centerX),
        distance = Math.hypot(x - centerX, y - centerY);
      if (Math.abs(Math.sin(angle * 2.5 + 0.7)) < 0.13 && distance > 3) return theme.floor[0];
      let level =
        3 + (fbm(x * 2, y * 2, 66) > 0.55 ? 1 : 0) + (y < centerY - distance * 0.4 ? 1 : 0) - (y > centerY + distance * 0.5 ? 1 : 0);
      return (hash(x, y, 67) < 0.08 && level--, mix(rampAt(STONE_RAMP, level), rampAt(theme.floor, level - 2), 0.4));
    })),
    // A plate per channel colour, up and pressed: gem studs in the corners, a gem-coloured frame, a stone block (lit top and left,
    // a front face below it while up) with a gem in a ring in its middle; pressed, the block sits 1 px lower and the gem is lit.
    (sprites.plate = gems.map((gem) =>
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
                  ? gem.hi
                  : gem.c
                : x === cornerX + 1 && y === cornerY + 1
                  ? gem.lo
                  : pressed
                    ? gem.c
                    : mix(gem.lo, gem.c, 0.6);
          if (x < 2 || x > 21 || y < 2 || y > 21) return null;
          if (x === 2 || x === 21 || y === 2 || y === 21) return theme.crevice;
          if (x === 3 || x === 20 || y === 3 || y === 20) return pressed ? gem.c : mix(gem.lo, theme.crevice, 0.3);
          if (y > bottom && !pressed) return y === bottom + 1 ? theme.block[0] : scaleColor(theme.block[0], 0.8);
          if (y < top) return theme.wall[1];
          if (x === 4 || y === top) return theme.lip;
          if (x === 19 || y === bottom) return theme.block[0];
          const dx = x - 11.5,
            dy = y - (top + bottom) / 2,
            distance = Math.hypot(dx * 1.1, dy);
          if (distance < 4.2 && distance > 2.6) return pressed ? gem.hi : gem.c;
          if (distance <= 2.6) return pressed ? gem.c : gem.lo;
          let color = ramp(theme.block, dither(0.55 + (fbm(x * 3, y * 3, 70) - 0.5) * 0.6, 3, x, y) * 0.999);
          return (pressed && (color = scaleColor(color, 0.92)), color);
        }),
      ),
    )));
  // A gate per channel colour: an outlined slab 30 px tall (6 px above its tile), a lintel 9 px tall on top, a gem in a square
  // window below it, courses of stone 5 px tall below that. An open gate's floor: gem-coloured rails at both sides, stone with a
  // joint every 8 px, a dim gem in the middle.
  const gateHeight = 30;
  ((sprites.DH = gateHeight),
    (sprites.gate = gems.map((gem) =>
      paintCanvas(24, gateHeight, (x, y) => {
        if (x === 0 || x === 23 || y === 0 || y === gateHeight - 1) return outline;
        const lintel = 9;
        if (y < lintel)
          return y === 1 || x === 1
            ? theme.lip
            : y === lintel - 1
              ? mix(theme.lip, theme.block[2], 0.4)
              : ramp(theme.block, dither(0.7 + (fbm(x * 3, y * 3, 72) - 0.5) * 0.5, 3, x, y) * 0.999);
        const slabY = y - lintel;
        if (x >= 7 && x <= 16 && slabY >= 3 && slabY <= 13) {
          if (x === 7 || x === 16 || slabY === 3 || slabY === 13) return slabY === 3 || x === 7 ? gem.lo : gem.c;
          const distance = Math.hypot(x - 11.5, slabY - 8);
          return distance < 3.2 ? (distance < 1.6 ? gem.hi : gem.c) : theme.wall[1];
        }
        const course = Math.floor(slabY / 5),
          joint = wrap(x + (course & 1) * 6, 12) === 0;
        if (slabY % 5 === 4 || joint) return theme.wall[2];
        let color = ramp(theme.block, dither(0.35 - slabY * 0.012 + (fbm(x * 3, y * 3, 74) - 0.5) * 0.4, 3, x, y) * 0.999);
        return (
          slabY % 5 === 0 && (color = mix(color, theme.lip, 0.4)),
          x === 1 && (color = mix(color, theme.lip, 0.35)),
          x === 22 && (color = scaleColor(color, 0.82)),
          slabY === 0 && (color = gem.c),
          color
        );
      }),
    )),
    (sprites.gateOpen = gems.map((gem) =>
      paintCanvas(24, 24, (x, y) => {
        if (x <= 2 || x >= 21) return x === 2 || x === 21 ? theme.crevice : null;
        if (x === 3 || x === 20) return gem.c;
        if (x === 4 || x === 19) return mix(gem.lo, theme.crevice, 0.3);
        if (y === 0 || y === 23) return theme.crevice;
        let color = ramp(theme.block, dither(0.5 + (fbm(x * 3, y * 3, 76) - 0.5) * 0.5, 3, x, y) * 0.999);
        wrap(y, 8) === 0 && (color = theme.block[0]);
        const distance = Math.hypot(x - 11.5, y - 11.5);
        return distance < 3.2 ? mix(distance < 1.6 ? gem.c : gem.lo, color, 0.3) : color;
      }),
    )),
    // The closed exit: an outlined slab 34 px tall (10 px above its tile) with a lintel lined in gold, and a stone disc in a gold
    // ring with the five Regis' gems round it (Regirock at the top, then clockwise), a dark circle and a gold middle.
    (sprites.seal = paintCanvas(24, 34, (x, y) => {
      if (x === 0 || x === 23 || y === 0 || y === 33) return outline;
      const centerX = 11.5,
        centerY = 18,
        distance = Math.hypot(x - centerX, (y - centerY) * 1.05);
      if (y < 8) {
        if (y === 1 || x === 1) return theme.lip;
        let lintel = ramp(theme.block, dither(0.7 + (fbm(x * 3, y * 3, 80) - 0.5) * 0.4, 3, x, y) * 0.999);
        return y === 7 ? CHANNEL_COLORS[0].c : lintel;
      }
      if (distance > 10.5) {
        let stone = ramp(theme.block, dither(0.3 + (fbm(x * 3, y * 3, 81) - 0.5) * 0.4, 3, x, y) * 0.999);
        return (x === 22 && (stone = scaleColor(stone, 0.8)), stone);
      }
      if (distance > 9.5) return CHANNEL_COLORS[0].lo;
      if (distance > 8.6) return CHANNEL_COLORS[0].c;
      const angle = Math.atan2(y - centerY, x - centerX),
        slot = Math.round(((angle + Math.PI / 2) / (Math.PI * 2)) * 5 + 5) % 5;
      if (
        Math.hypot(
          x - centerX - Math.cos(-Math.PI / 2 + (slot * Math.PI * 2) / 5) * 5.8,
          y - centerY - Math.sin(-Math.PI / 2 + (slot * Math.PI * 2) / 5) * 5.8,
        ) < 1.4
      )
        return REGIS['RISKD'[slot]].c;
      if (distance < 2.2) return CHANNEL_COLORS[0].hi;
      let color = ramp(theme.block, dither(0.55 + (x - y) * 0.012 + (fbm(x * 4, y * 4, 82) - 0.5) * 0.3, 3, x, y) * 0.999);
      return (Math.abs(distance - 4) < 0.5 && (color = theme.wall[2]), color);
    })));
  // The open exit: a gold passage 20 px wide in gold-tinted stone frames at both ends, with a step every 5 px, brightest at its
  // outer end. openSealPixel(x, y) has the outer end at the right; sealOpen turns it: up (index 0, for exits not in a side
  // column), left (1, the left column) and right (2, the right column).
  const openSealPixel = (x, y) => {
    const along = y,
      depth = 23 - x;
    if (along < 2 || along > 21) return null;
    const depthShare = depth / 23,
      endDistance = along < 5 ? 4 - along : along > 18 ? along - 19 : -1;
    if (endDistance >= 0)
      return mix(ramp(theme.wall, 0.3 + depthShare * 0.4 - endDistance * 0.08), CHANNEL_COLORS[0].c, 0.25 + depthShare * 0.2);
    const stripe = wrap(23 - depth, 5);
    let color = stripe === 0 ? CHANNEL_COLORS[0].hi : stripe === 4 ? CHANNEL_COLORS[0].lo : CHANNEL_COLORS[0].c;
    return mix(color, [255, 246, 220], clamp01(0.8 - depthShare));
  };
  sprites.sealOpen = [
    paintCanvas(24, 24, (x, y) => openSealPixel(23 - y, x)),
    paintCanvas(24, 24, (x, y) => openSealPixel(23 - x, y)),
    paintCanvas(24, 24, (x, y) => openSealPixel(x, y)),
  ];
  // A mirror ('/' then '\', 30 px tall, 6 px above its tile): a silver pane standing 6 px tall along the tile's diagonal, one face
  // lit, with faint stripes and a bright outlined top edge, on a round stone base with a brass middle and a shadow below.
  const mirrorRamp = [
    [70, 84, 104],
    [120, 140, 166],
    [176, 196, 220],
    [222, 236, 250],
    [252, 255, 255],
  ];
  ((sprites.mirror = [0, 1].map((orientation) =>
    paintCanvas(24, 30, (x, y) => {
      const nx = (x - 11.5) / 10.5,
        base = nx * nx + ((y - 24) / 3.8) ** 2,
        baseShadow = nx * nx + ((y - 24 - 2) / 3.8) ** 2,
        x0 = 3,
        y0 = orientation === 0 ? 21 : 3,
        x1 = 20,
        y1 = orientation === 0 ? 3 : 21,
        dx = x1 - x0,
        dy = y1 - y0,
        lengthSq = dx * dx + dy * dy;
      for (let drop = 0; drop <= 6; drop++) {
        const lineY = y + drop,
          t = clamp01(((x - x0) * dx + (lineY - y0) * dy) / lengthSq),
          closestX = x0 + dx * t,
          closestY = y0 + dy * t,
          distance = Math.hypot(x - closestX, lineY - closestY);
        if (distance > 1.9) continue;
        const side = ((x - closestX) * dy - (lineY - closestY) * dx) * (orientation === 0 ? 1 : -1);
        if (drop === 6) return distance > 1.3 ? outline : mirrorRamp[4];
        if (distance > 1.3) return outline;
        const shade = clamp01(0.55 + (side < 0 ? 0.25 : -0.3) - drop * 0.04 + (wrap(Math.round(t * 24) + drop, 6) === 0 ? 0.25 : 0));
        return ramp(mirrorRamp, shade * 0.999);
      }
      return base <= 1
        ? base > 0.82
          ? outline
          : base > 0.55
            ? y < 24
              ? STONE_RAMP[4]
              : STONE_RAMP[3]
            : base < 0.2
              ? BRASS[1]
              : STONE_RAMP[2]
        : baseShadow <= 1 && y > 24
          ? baseShadow > 0.8
            ? outline
            : nx < -0.3
              ? STONE_RAMP[2]
              : STONE_RAMP[1]
          : null;
    }),
  )),
    // An emitter per direction: an iron block (dark bands every 4 px, brass rivets on its sides, a brass collar at its front)
    // and a tapering nozzle past it that glows beam blue with a white core. Drawn 6 px above its tile.
    (sprites.emit = [0, 1, 2, 3].map((dir) =>
      paintCanvas(24, 24, (x, y) => {
        const [dirX, dirY] = DIR_VECTORS[dir],
          along = (x - 11.5) * dirX + (y - 11.5) * dirY,
          across = (x - 11.5) * -dirY + (y - 11.5) * dirX,
          inBody = Math.abs(across) <= 7 && along <= 4 && along >= -9;
        if (along > 4 && along <= 9 && Math.abs(across) <= 4.5 - Math.max(0, along - 7)) {
          const offAxis = Math.abs(across);
          return along > 8 ? outline : offAxis < 1.4 ? BEAM_CORE : offAxis < 3 ? BEAM : [90, 140, 200];
        }
        if (!inBody) return null;
        if (Math.abs(across) > 6 || along < -8) return outline;
        if (along > 2.5) return BRASS[1];
        const shade = clamp01(0.55 - (x - 11.5) * 0.03 - (y - 11.5) * 0.03);
        let color = ramp(
          [
            [22, 22, 28],
            [40, 42, 50],
            [62, 66, 76],
            [96, 102, 114],
            [140, 146, 156],
          ],
          shade * 0.999,
        );
        return (
          wrap(Math.round(along), 4) === 0 && (color = scaleColor(color, 0.75)),
          Math.abs(Math.abs(across) - 4.5) < 0.6 && wrap(Math.round(along), 4) === 2 && (color = BRASS[2]),
          color
        );
      }),
    )),
    // A crystal, dark and lit (30 px tall, 10 px above its tile): three pointed shards [middle x, base y, half width, height],
    // lit from the left, with a pale left edge.
    (sprites.crystal = [false, true].map((lit) =>
      paintCanvas(24, 30, (x, y) => {
        const shards = [
          [11.5, 26, 4.5, 22],
          [6.5, 27, 3, 13],
          [16.5, 27, 3, 15],
        ];
        for (const [shardX, baseY, halfWidth, shardHeight] of shards) {
          const topY = baseY - shardHeight,
            widthHere = halfWidth * clamp01((y - topY) / 4 + 0.15);
          if (y < topY || y > baseY || Math.abs(x - shardX) > widthHere) continue;
          const onEdge = Math.abs(x - shardX) > widthHere - 1,
            shade = clamp01(0.5 - ((x - shardX) / halfWidth) * 0.4 + ((baseY - y) / shardHeight) * 0.3);
          return onEdge
            ? x < shardX
              ? lit
                ? [255, 255, 255]
                : [150, 170, 210]
              : outline
            : ramp(
                lit
                  ? [
                      [120, 170, 255],
                      [170, 214, 255],
                      [220, 240, 255],
                      [255, 255, 255],
                    ]
                  : [
                      [30, 40, 70],
                      [46, 62, 104],
                      [70, 92, 140],
                      [104, 130, 180],
                    ],
                shade * 0.999,
              );
        }
        return null;
      }),
    )));
  // Whether a pixel is on the lightning bolt of a panel: two slanted strokes 3 px wide and a bar across the middle.
  const inBolt = (x, y) => {
    const dx = x - 12,
      dy = y - 12;
    return (
      (dy >= -7 && dy <= 0 && dx >= -1 - dy * 0.35 && dx <= 2 - dy * 0.35) ||
      (dy >= 0 && dy <= 7 && dx >= -2 - dy * 0.35 && dx <= 1 - dy * 0.35) ||
      (dy >= -1 && dy <= 1 && dx >= -3 && dx <= 3)
    );
  };
  // A panel, dark and lit: a copper frame with brass corner rivets round a dark plate with a dull bolt; lit, the bolt is yellow
  // (a pale core along its upper-left edge) on a plate that glows yellow in the middle.
  ((sprites.panel = [false, true].map((lit) =>
    paintCanvas(24, 24, (x, y) =>
      x < 1 || x > 22 || y < 1 || y > 22
        ? null
        : x === 1 || y === 1 || x === 22 || y === 22
          ? theme.crevice
          : x === 2 || y === 2
            ? COPPER[3]
            : x === 21 || y === 21
              ? COPPER[0]
              : x < 4 || y < 4 || x > 19 || y > 19
                ? COPPER[(x + y) & 1 ? 2 : 1]
                : (x === 4 || x === 19) && (y === 4 || y === 19)
                  ? BRASS[2]
                  : inBolt(x, y)
                    ? lit
                      ? inBolt(x - 1, y - 1)
                        ? VOLT_CORE
                        : VOLT
                      : [70, 66, 48]
                    : lit
                      ? mix([150, 132, 50], VOLT, clamp01(0.4 - Math.hypot(x - 12, y - 12) / 30))
                      : ramp(
                          [
                            [34, 36, 44],
                            [42, 44, 54],
                            [50, 52, 62],
                          ],
                          dither(0.5 + (fbm(x * 3, y * 3, 84) - 0.5) * 0.6, 3, x, y) * 0.999,
                        ),
    ),
  )),
    // An orb: a teal ball 12 px across, lit from the top left. A pedestal per Regi, dark and lit (24 × 26 px): a round top with a
    // rim in the Regi's colour and its dot pattern, on a short drum with a band of its colour.
    (sprites.orb = paintCanvas(14, 14, (x, y) => {
      const distance = Math.hypot(x - 6.5, y - 6.5);
      if (distance > 6) return null;
      if (distance > 5.2) return SPRITE_OUTLINE;
      const light = clamp01(0.75 - (x - 6.5) * 0.08 - (y - 6.5) * 0.08 - distance * 0.05);
      return ramp(SCALE_RAMP, light * 0.999);
    })),
    (sprites.ped = {}));
  for (const letter of 'RISKD') {
    const regi = REGIS[letter];
    sprites.ped[letter] = [false, true].map((lit) =>
      paintCanvas(24, 26, (x, y) => {
        const nx = (x - 11.5) / 11,
          topDistance = nx * nx + ((y - 11) / 7.5) ** 2,
          onSide = Math.abs(nx) <= 1 && y > 11 && y <= 16 + Math.sqrt(Math.max(0, 1 - nx * nx)) * 4;
        if (topDistance <= 1) {
          if (topDistance > 0.86) return outline;
          if (topDistance > 0.68) return lit ? regi.hi : regi.c;
          if (topDistance > 0.6) return mix(regi.c, outline, 0.5);
          for (const [dotX, dotY] of regi.dots) {
            const px = 11.5 + dotX * 2.2,
              py = 11 + dotY * 1.6;
            if (Math.abs(x - px) < 0.9 && Math.abs(y - py) < 0.9) return lit ? regi.hi : mix(regi.c, outline, 0.35);
          }
          return ramp(theme.block, dither(0.6 - (y - 11) * 0.03 + (fbm(x * 3, y * 3, 86) - 0.5) * 0.3, 3, x, y) * 0.999);
        }
        if (onSide) {
          if (Math.abs(nx) > 0.92) return outline;
          const shade = 0.4 - nx * 0.25;
          return y === 16 ? (lit ? regi.c : mix(regi.c, theme.block[0], 0.5)) : ramp(theme.block, clamp01(shade) * 0.999);
        }
        return Math.abs(nx) <= 1.02 && y > 11 && y <= 21 ? outline : null;
      }),
    );
  }
  // glow(radius, color): a round glow 2 × radius wide that fades out in dithered steps. The glows of the exit (gold), the plates
  // and gates (per channel), lit panels, beam ends, orbs and each Regi. ring: a flat ring 34 × 16 px in the Regi's colour (its
  // back half lighter) with a faint dithered inside. marker: a small arrow pointing down. shadow: soft ovals 14–23 px wide.
  return (
    (sprites.glow = (radius, color) =>
      paintCanvas(radius * 2, radius * 2, (x, y) => {
        const distance = Math.hypot(x - radius + 0.5, y - radius + 0.5) / radius;
        if (distance >= 1) return null;
        const level = Math.floor((1 - distance) * (1 - distance) * 6 + bayer(x, y)) / 6;
        return level > 0 ? [...color, level * 255] : null;
      })),
    (sprites.exitGlow = sprites.glow(26, CHANNEL_COLORS[0].c)),
    (sprites.gemGlow = gems.map((gem) => sprites.glow(12, gem.c))),
    (sprites.voltGlow = sprites.glow(14, VOLT)),
    (sprites.beamGlow = sprites.glow(8, BEAM)),
    (sprites.orbGlow = sprites.glow(10, [62, 196, 172])),
    (sprites.regiGlow = Object.fromEntries(Object.entries(REGIS).map(([letter, regi]) => [letter, sprites.glow(18, regi.c)]))),
    (sprites.ring = Object.fromEntries(
      Object.entries(REGIS).map(([letter, regi]) => [
        letter,
        paintCanvas(34, 16, (x, y) => {
          const nx = (x - 16.5) / 16,
            ny = (y - 7.5) / 7.4,
            distance = Math.hypot(nx, ny);
          return distance > 1
            ? null
            : distance > 0.92
              ? [...outline, 220]
              : distance > 0.78
                ? [...(ny < 0 ? regi.hi : regi.c), 255]
                : distance > 0.7
                  ? [...outline, 160]
                  : distance > 0.5 && bayer(x, y) < 0.35
                    ? [...regi.c, 110]
                    : null;
        }),
      ]),
    )),
    (sprites.marker = Object.fromEntries(
      Object.entries(REGIS).map(([letter, regi]) => [
        letter,
        paintCanvas(9, 7, (x, y) => {
          const halfWidth = 4 - y * 0.7;
          return Math.abs(x - 4) > halfWidth + 0.4 || y > 5
            ? null
            : Math.abs(x - 4) > halfWidth - 0.6 || y === 0 || y === 5
              ? outline
              : y < 2
                ? regi.hi
                : regi.c;
        }),
      ]),
    )),
    (sprites.shadow = [0, 1, 2, 3].map((size) => {
      const rx = 7 + 3 * size,
        ry = Math.max(3, Math.round(rx * 0.4));
      return paintCanvas(rx * 2 + 3, ry * 2 + 3, (x, y) => {
        const nx = (x - rx - 1) / (rx + 1),
          ny = (y - ry - 1) / (ry + 1),
          distance = nx * nx + ny * ny;
        return distance <= 0.45 ? [...outline, 120] : distance <= 1 && bayer(x, y) < 1.15 - distance ? [...outline, 70] : null;
      });
    })),
    sprites
  );
}
// Sound effects made with Web Audio: the context starts on the first input; noise() is a low-passed noise burst and tone() a
// gliding tone, both optionally delayed.
let audio = null;
const startAudio = () => {
  try {
    ((audio ||= new (window.AudioContext || window.webkitAudioContext)()), audio.state === 'suspended' && audio.resume());
  } catch {}
  return audio;
};
/** Plays a burst of white noise (fading out) through a low-pass filter at `cutoff` Hz. `delay` is never passed. */
function noise(ctx, duration, cutoff, volume, q = 0.7, delay = 0) {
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
    source.start(ctx.currentTime + delay));
}
/** Plays a tone that glides from one frequency to another and fades out over `duration` seconds. */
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
// The chamber sounds (silent until the audio context has started). gate(opening) glides up when a gate opens and down when it
// closes; swap(note) rises half an octave per Regi in ORDER; chime(note) plays a five-note scale from 523 Hz with a soft octave
// above; seal is a rumble under a rising arpeggio, wake a slow rising chord over a low hum (the giant waking).
const SOUNDS = {
  bump() {
    const ctx = audio;
    ctx && tone(ctx, 120, 90, 0.06, 0.12, 'square');
  },
  step() {
    const ctx = audio;
    ctx && noise(ctx, 0.05, 500, 0.08);
  },
  slide() {
    const ctx = audio;
    ctx && noise(ctx, 0.5, 1400, 0.06, 1.5);
  },
  grind() {
    const ctx = audio;
    ctx && noise(ctx, 0.22, 900, 0.07, 2);
  },
  thud() {
    const ctx = audio;
    ctx && (noise(ctx, 0.16, 260, 0.5), tone(ctx, 95, 45, 0.16, 0.35));
  },
  fall() {
    const ctx = audio;
    ctx && (noise(ctx, 0.4, 180, 0.6), tone(ctx, 70, 30, 0.35, 0.45));
  },
  crack() {
    const ctx = audio;
    ctx && (noise(ctx, 0.18, 3200, 0.12, 3), tone(ctx, 1800, 900, 0.08, 0.04, 'square'));
  },
  flip() {
    const ctx = audio;
    ctx && (tone(ctx, 880, 1320, 0.09, 0.05, 'triangle'), noise(ctx, 0.08, 2400, 0.05, 2));
  },
  zap() {
    const ctx = audio;
    ctx && (tone(ctx, 1400, 300, 0.12, 0.05, 'sawtooth'), noise(ctx, 0.1, 4e3, 0.05, 1));
  },
  gate(opening) {
    const ctx = audio;
    ctx && (noise(ctx, 0.45, opening ? 300 : 200, 0.4), tone(ctx, opening ? 220 : 160, opening ? 330 : 110, 0.3, 0.06, 'triangle'));
  },
  seal() {
    const ctx = audio;
    ctx &&
      (noise(ctx, 1.2, 140, 0.7),
      [523, 659, 784, 1047].forEach((frequency, i) => tone(ctx, frequency, frequency, 0.6, 0.06, 'triangle', 0.2 + i * 0.12)));
  },
  swap(note) {
    const ctx = audio;
    if (!ctx) return;
    const frequency = 440 * Math.pow(2, note / 6);
    tone(ctx, frequency, frequency * 1.5, 0.09, 0.05, 'triangle');
  },
  chime(note) {
    const ctx = audio;
    if (!ctx) return;
    const frequency = 523 * Math.pow(2, [0, 4, 7, 9, 12][note % 5] / 12);
    (tone(ctx, frequency, frequency, 0.9, 0.06, 'sine'), tone(ctx, frequency * 2, frequency * 2, 0.5, 0.02, 'triangle'));
  },
  quake() {
    const ctx = audio;
    ctx && (noise(ctx, 2.2, 90, 0.9), tone(ctx, 48, 30, 2, 0.4, 'triangle'));
  },
  wake() {
    const ctx = audio;
    ctx &&
      ([196, 247, 294, 392, 494].forEach((frequency, i) => tone(ctx, frequency, frequency, 2.2, 0.05, 'sine', i * 0.18)),
      tone(ctx, 98, 98, 2.6, 0.12, 'triangle'));
  },
  stone() {
    const ctx = audio;
    ctx && (noise(ctx, 0.5, 300, 0.35), tone(ctx, 140, 70, 0.4, 0.15, 'triangle'));
  },
};
/**
 * Runs the Regigigas chamber in host, hall after hall. options: halls (the halls, as in gigasroom.js), startHall (the index to
 * start at, default 0), touch (show the touch pad; by default on coarse pointers), card (false: no title card for the first
 * hall), endText (the end card), onLeave() and onSolved({ halls, moves, steps, swaps, restarts }) once the last hall is won
 * (halls: each hall's moves; moves: them joined with '|'; the counts add up all halls). A hall's moves are 'U', 'D', 'L', 'R'
 * for steps, a Regi's lower-case letter when the player switches to it and 'X' for a restart, as rules.replayAll reads them.
 * Input: keys 1–5 pick a Regi, Tab, Space or E the next one (Shift+Tab or Q the previous), R restarts the hall, the steering
 * keys move; the gamepad and touch pad steer; clicking a Regi or its button picks it. Returns state (the hall's index and name,
 * cast, act (the letter in play), s (a copy of the game state), steps, solved, phase ('play', 'card' or 'out'), logs (each
 * hall's moves) and busy (an animation still playing)), view (each Regi's letter, x, y, mode and alpha; finale; endStage),
 * pick(letter) (quietly), restart() (the hall), goto(index) (opens a hall at once), applyMoves(moves) (plays moves without
 * animation; false if one fails, the rest are then skipped) and destroy().
 */
async function createGigasChamber(host, options) {
  const halls = options.halls,
    walkers = {};
  // Every Regi's walker, whichever halls they are in.
  await Promise.all(
    Object.entries(REGIS).map(async ([letter, regi]) => {
      walkers[letter] = await loadWalker(regi.dex);
    }),
  );
  try {
    const font = new FontFace('Pixel', 'url(/assets/fonts/PressStart2P.ttf)');
    (await font.load(), document.fonts.add(font));
  } catch {}
  // The page: the bar (Leave, Restart hall, the hall's title, the step count), a button per Regi in ORDER (its portrait, its
  // colour and its number key), the stage, the touch pad, the hall title card and the end screen.
  (host.classList.add('chamber', 'gigas'),
    (host.innerHTML = `<div class="ch-bar"><span class="ch-btns"><button type="button" class="ch-leave gg-leave">Leave</button><button type="button" class="ch-leave gg-restart">Restart hall</button></span><span class="gg-title"></span><span class="ch-steps">0</span></div>
    <div class="gg-swap">${[...rules.ORDER].map((letter, i) => `<button type="button" class="gg-pick" data-l="${letter}" style="--c:${rgba(REGIS[letter].c)}" aria-label="${rules.NAMES[letter]}"><img alt="" src="/assets/portraits/${REGIS[letter].dex}_Normal.png"><span class="gg-k">${i + 1}</span></button>`).join('')}</div>
    <div class="ch-stage"><canvas class="ch-cv"></canvas></div>
    <div class="ch-pad" hidden><div class="ch-pad-ring"><canvas class="ch-pad-cv" width="52" height="52"></canvas></div></div>
    <div class="gg-card"><div class="gg-card-n"></div><div class="gg-card-name"></div></div>
    <div class="ch-end"><div class="ch-card"></div></div>`));
  const endScreen = host.querySelector('.ch-end');
  endScreen.querySelector('.ch-card').textContent = options.endText ?? '…';
  const canvas = host.querySelector('.ch-cv'),
    screenCtx = canvas.getContext('2d'),
    stage = host.querySelector('.ch-stage'),
    stepsLabel = host.querySelector('.ch-steps'),
    bar = host.querySelector('.ch-bar'),
    pad = host.querySelector('.ch-pad'),
    pickBar = host.querySelector('.gg-swap'),
    titleLabel = host.querySelector('.gg-title'),
    card = host.querySelector('.gg-card'),
    pickButtons = Object.fromEntries([...pickBar.querySelectorAll('.gg-pick')].map((button) => [button.dataset.l, button])),
    touch = options.touch ?? (matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window);
  ((pad.hidden = !touch), host.classList.toggle('ch-touch', !!touch));
  // Each hall's moves so far. The open hall (see openHall): its index, its game (rules.newHall) and level, look, painted room
  // (art), sprites, and the scene canvas the frame is composed in; view is what is drawn (see resetView). Input waits until
  // busyUntil. phase: 'play', 'card' (a title card is showing) or 'out' (the hall is won). fadeInStart: when a restart began
  // fading in (0: none). finale: the last hall's ending once it starts (see startFinale); endStage 2 once the end card shows.
  const logs = halls.map(() => '');
  let hallIndex = Math.max(0, Math.min(halls.length - 1, options.startHall | 0)),
    game,
    level,
    look,
    art,
    sprites,
    scene,
    sceneCtx,
    view,
    busyUntil = 0,
    phase = 'play',
    fadeInStart = 0,
    finale = null,
    endStage = 0;
  // The steps, switches and restarts in all the halls' moves. A tile's top-left pixel, and the point where a part of Regidrago's
  // body on it is drawn. Delayed calls.
  const totals = () => {
      let steps = 0,
        swaps = 0,
        restarts = 0;
      for (const log of logs) {
        const tally = {
          steps: 0,
          swaps: 0,
          restarts: 0,
        };
        for (const command of log) command === 'X' ? tally.restarts++ : command in rules.PICK ? tally.swaps++ : tally.steps++;
        ((steps += tally.steps), (swaps += tally.swaps), (restarts += tally.restarts));
      }
      return {
        steps: steps,
        swaps: swaps,
        restarts: restarts,
      };
    },
    tileXY = (tile) => [ORIGIN_X + (tile % level.W) * TILE, art.OY + Math.floor(tile / level.W) * TILE],
    tileAnchor = (tile) => {
      const [x, y] = tileXY(tile);
      return {
        x: x + 12,
        y: y + 14,
      };
    },
    timers = [],
    after = (delay, callback) =>
      timers.push({
        at: performance.now() + delay,
        f: callback,
      });
  /**
   * Opens a hall: a new game of it, its look (its style, else frost, prism, wyrm and throne by index), its room and sprites
   * painted, the title bar and the touch pad in its colours, the view reset and the canvas fitted.
   */
  function openHall(index) {
    hallIndex = index;
    const hall = halls[index];
    ((game = rules.newHall(hall)),
      (level = game.L),
      (look = makeLook(hall.style || ['frost', 'prism', 'wyrm', 'throne'][index])),
      (art = paintRoom(hall, level, look)),
      (sprites = paintSprites(look)),
      (scene = makeCanvas(art.W, art.H)),
      (sceneCtx = scene.getContext('2d')),
      (host.dataset.hall = look.name),
      (titleLabel.textContent = `${NUMERALS[index]} \xB7 ${hall.name}`),
      (padImages = [-1, 0, 1, 2, 3].map((dir) => paintPad(dir, look.pal))),
      showPad(-1),
      resetView(),
      fit());
  }
  /**
   * Rebuilds what is drawn from the game state, every Regi facing dir: shown (the state drawn, which catches up with the game when
   * a move's animation ends), regis (per cast member: r its index, letter, x and y (its tile's top-left pixel), dir, mode ('idle',
   * 'walk', 'slide' or 'push'), clock (the walk animation's clock), anim (a move from fx, fy to tx, ty from t0 over dur), alpha (0
   * once out) and out (its fade as it leaves)), boulders (tile, x, y, anim, fall: 0–1 as it sinks into a hole), chain
   * (Regidrago's points, head first; from, to and chainAnim while it moves, grow while a new part grows in), gates (tile → h, 1
   * closed and 0 open, and to; from and t0 while one moves), flips (turning mirrors), flashes (panels that changed), pulses
   * (along wires), fx (particles), shake, flash (a white flash), sealT (when the exit opened; far in the past if it already was,
   * null while it is shut), sealShown (not used) and stoneT (when each Regi turned to stone). Then updates the buttons and the
   * step count.
   */
  function resetView(dir = 1) {
    const state = game.s;
    view = {
      shown: state,
      regis: level.cast.map((letter, member) => {
        const [x, y] = state.p[member] >= 0 ? tileXY(state.p[member]) : [0, 0];
        return {
          r: member,
          letter: letter,
          x: x,
          y: y,
          dir: dir,
          mode: 'idle',
          clock: 0,
          anim: null,
          alpha: state.p[member] >= 0 ? 1 : 0,
          out: null,
        };
      }),
      boulders: state.b.map((tile) => {
        const [x, y] = tileXY(tile);
        return {
          tile: tile,
          x: x,
          y: y,
          anim: null,
          fall: 0,
        };
      }),
      chain: level.Dg >= 0 && state.p[level.Dg] >= 0 ? [state.p[level.Dg], ...state.body].map(tileAnchor) : [],
      from: null,
      to: null,
      chainAnim: null,
      grow: null,
      gates: new Map(),
      flips: new Map(),
      flashes: new Map(),
      pulses: [],
      fx: [],
      shake: 0,
      flash: 0,
      sealT: state.seal ? -1e9 : null,
      sealShown: !!state.seal,
      stoneT: new Map(),
    };
    const open = rules.gatesOpen(level, state);
    for (let tile = 0; tile < level.N; tile++)
      level.kind[tile] === rules.T.GATE &&
        view.gates.set(tile, {
          h: open[level.gateCol[tile]] ? 0 : 1,
          to: open[level.gateCol[tile]] ? 0 : 1,
        });
    (updatePicks(), (stepsLabel.textContent = game.steps));
  }
  /**
   * Updates the Regi buttons: enabled while the Regi is in the hall and has not left; 'on' for the one in play, 'out' when it is
   * not in this hall, 'gone' once it has left, 'stone' while it stands locked on its pedestal.
   */
  function updatePicks() {
    for (const letter of rules.ORDER) {
      const button = pickButtons[letter],
        member = level.ci[letter],
        inCast = member != null,
        present = inCast && game.s.p[member] >= 0;
      ((button.disabled = !present),
        button.classList.toggle('on', present && member === game.act),
        button.classList.toggle('out', !inCast),
        button.classList.toggle('gone', inCast && !present),
        button.classList.toggle('stone', present && rules.isStone(level, game.s, member)));
    }
  }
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
    };
  /**
   * Puts the Regi with this letter in play, while playing. A switch to another Regi is logged, plays a note (unless quiet) and
   * makes its ring pop. @returns {boolean} false if it cannot be picked (not in the hall, gone, or the hall is won)
   */
  function pickRegi(letter, quiet) {
    if (phase !== 'play') return false;
    const previous = game.act;
    return rules.pick(game, letter)
      ? (game.act !== previous &&
          ((logs[hallIndex] += letter.toLowerCase()), quiet || SOUNDS.swap(rules.ORDER.indexOf(letter)), (view.swapT = performance.now())),
        updatePicks(),
        true)
      : false;
  }
  /** Picks the next Regi still in the hall in cast order (delta 1) or the previous one (-1). */
  function cycleRegi(delta) {
    const count = level.cast.length;
    for (let i = 1; i <= count; i++) {
      const member = (game.act + delta * i + count * 4) % count;
      if (game.s.p[member] >= 0) {
        pickRegi(level.cast[member]);
        return;
      }
    }
  }
  // Keys (without Ctrl, Meta or Alt): 1–5 pick a Regi in ORDER, Tab (Shift+Tab back), Space or E the next one, Q the previous,
  // R restarts the hall; the steering keys of controls.js move.
  const onKey = (event) => {
    const key = (event.key || '').toLowerCase();
    if (event.type === 'keydown' && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey) {
      if (key >= '1' && key <= '5') {
        (event.preventDefault(), startAudio(), pickRegi(rules.ORDER[+key - 1]));
        return;
      }
      if (key === 'tab' || key === ' ' || key === 'e') {
        (event.preventDefault(), startAudio(), cycleRegi(event.shiftKey ? -1 : 1));
        return;
      }
      if (key === 'q') {
        (event.preventDefault(), startAudio(), cycleRegi(-1));
        return;
      }
      if (key === 'r') {
        (event.preventDefault(), restart());
        return;
      }
    }
    const action = actionOfKey(key);
    STEER.includes(action) &&
      (event.preventDefault(), event.type === 'keydown' ? event.repeat || press(DIR_INDEX[action]) : release(DIR_INDEX[action]));
  };
  (addEventListener('keydown', onKey), addEventListener('keyup', onKey));
  const releaseAll = () => (held.length = 0);
  addEventListener('blur', releaseAll);
  // The gamepad: the bench and move buttons switch Regis; the stick or pad steers (a dead zone of 0.4).
  let steerDir = -1;
  startPad({
    press(action) {
      action === 'benchNext' || action === 'move2' ? cycleRegi(1) : (action === 'benchPrev' || action === 'move1') && cycleRegi(-1);
    },
    steer(x, y) {
      const dir = Math.hypot(x, y) < 0.4 ? -1 : Math.abs(x) > Math.abs(y) ? (x < 0 ? 2 : 3) : y < 0 ? 0 : 1;
      (steerDir >= 0 && release(steerDir), (steerDir = dir), dir >= 0 && press(dir));
    },
  });
  // The touch pad: the direction under the pointer (none within 12% of the ring's width from its middle) is held while pressed;
  // its picture (one per direction and one at rest, painted per hall) shows it.
  const padRing = host.querySelector('.ch-pad-ring'),
    padCanvas = host.querySelector('.ch-pad-cv');
  let padDir = -1,
    padImages = [];
  const showPad = (dir) => {
      padImages[dir + 1] && padCanvas.getContext('2d').putImageData(padImages[dir + 1], 0, 0);
    },
    padDirAt = (event) => {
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
  // The Regi buttons, Leave, Restart hall, and a click on the stage, which picks the Regi nearest to it (within 20 px of a point
  // 6 px into its tile, the vertical distance counting 0.8).
  for (const [letter, button] of Object.entries(pickButtons))
    button.addEventListener('click', (event) => {
      (event.currentTarget.blur(), startAudio(), pickRegi(letter));
    });
  ((host.querySelector('.gg-leave').onclick = () => options.onLeave?.()),
    (host.querySelector('.gg-restart').onclick = (event) => {
      (event.currentTarget.blur(), restart());
    }),
    canvas.addEventListener('pointerdown', (event) => {
      const rect = canvas.getBoundingClientRect(),
        ratio = window.devicePixelRatio || 1,
        px = ((event.clientX - rect.left) * ratio) / zoom + camX,
        py = ((event.clientY - rect.top) * ratio) / zoom + camY;
      let nearest = null,
        nearestDistance = 1e9;
      for (const regi of view.regis) {
        if (game.s.p[regi.r] < 0) continue;
        const dx = px - (regi.x + 12),
          dy = py - (regi.y + 6),
          distance = Math.hypot(dx, dy * 0.8);
        distance < 20 && distance < nearestDistance && ((nearestDistance = distance), (nearest = regi));
      }
      nearest && (startAudio(), pickRegi(nearest.letter));
    }));
  // The scene is drawn at a whole zoom; viewW × viewH of it shows, from camX, camY.
  let zoom = 2,
    viewW = 100,
    viewH = 100,
    camX = 0,
    camY = 0;
  /**
   * Sizes the canvas to the stage at a whole zoom (a tile at least 22 CSS pixels; on touch, the height left by the bar, the
   * buttons and the pad) and centres the camera on the Regi in play.
   */
  function fit() {
    if (!art) return;
    const ratio = window.devicePixelRatio || 1,
      rect = stage.getBoundingClientRect(),
      availableHeight = touch ? host.clientHeight - bar.offsetHeight - pickBar.offsetHeight - pad.offsetHeight - 8 : rect.height,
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
      touch && (stage.style.height = canvas.style.height));
    const active = view?.regis[game.act];
    ((camX = clampCam((active?.x ?? 0) + 12 - viewW / 2, art.W - viewW)),
      (camY = clampCam((active?.y ?? 0) + 12 - viewH / 2, art.H - viewH)));
  }
  // A camera position clamped to 0–max (centred when the scene is narrower than the view).
  const clampCam = (value, max) => (max <= 0 ? max / 2 : Math.max(0, Math.min(max, value))),
    resizer = new ResizeObserver(fit);
  resizer.observe(touch ? host : stage);
  let lastBump = 0;
  /** The first exit tile from a tile in a direction (at most 40 tiles on), or the tile itself if there is none. */
  function exitAhead(from, dir) {
    let tile = from;
    for (let i = 0; i < 40; i++) {
      if (((tile += level.D[dir]), tile < 0 || tile >= level.N)) return from;
      if (level.kind[tile] === rules.T.EXIT) return tile;
    }
    return from;
  }
  /**
   * Plays one move of the active Regi in a direction and starts its animation. A blocked move only turns the Regi, jolts it
   * and plays the bump sound (at most every 260 ms). The new state is shown (cracks, gates, seal…) once the animation is
   * done, at most 900 ms later; input waits that long too. Returns whether the move was made.
   */
  function step(dir, now) {
    // `letter` is not used.
    const member = game.act,
      regi = view.regis[member],
      letter = level.cast[member];
    // A Regi that has left the hall does not move.
    if (game.s.p[member] < 0) return false;
    const result = rules.step(game, dir);
    if (((regi.dir = dir), !result)) return (now - lastBump > 260 && (SOUNDS.bump(), (lastBump = now)), (regi.bumpT = now), false);
    logs[hallIndex] += rules.DIRS[dir];
    const { from: oldState, to: newState } = result,
      fromTile = oldState.p[member],
      toTile = newState.p[member];
    let duration = WALK_MS;
    if (member === level.Dg) {
      // Regidrago: the head and every body part move to their new tiles together.
      const fromChain = [fromTile, ...oldState.body].map(tileAnchor);
      if (toTile < 0) {
        // Leaving: the head walks to the exit over two steps and fades out, the body follows into the exit point.
        const exitTile = exitAhead(fromTile, dir),
          exitPoint = tileAnchor(exitTile);
        ((regi.anim = {
          fx: regi.x,
          fy: regi.y,
          tx: exitPoint.x - 12,
          ty: exitPoint.y - 14,
          t0: now,
          dur: WALK_MS * 2,
        }),
          (regi.out = {
            t0: now + WALK_MS,
            dur: 700,
          }),
          (view.from = fromChain),
          (view.to = fromChain.map(() => exitPoint)),
          (view.chainAnim = {
            t0: now,
            dur: WALK_MS * 3,
          }),
          (duration = WALK_MS * 3));
      } else {
        // A grown body starts its new last part on the old tail point.
        const toChain = [toTile, ...newState.body].map(tileAnchor),
          grew = newState.body.length > oldState.body.length;
        ((view.from = grew ? [...fromChain, fromChain[fromChain.length - 1]] : fromChain),
          (view.to = toChain),
          (view.chainAnim = {
            t0: now,
            dur: WALK_MS,
          }),
          grew &&
            ((view.grow = {
              t0: now,
            }),
            sparkle(tileAnchor(toTile).x, tileAnchor(toTile).y - 4, 14, SCALE_RAMP[3]),
            SOUNDS.chime(2)));
        const [toX, toY] = tileXY(toTile);
        regi.anim = {
          fx: regi.x,
          fy: regi.y,
          tx: toX,
          ty: toY,
          t0: now,
          dur: WALK_MS,
        };
      }
      ((regi.mode = 'walk'), SOUNDS.step());
    } else if (fromTile === toTile) {
      // A move that kept the Regi in place turned a mirror (Registeel): push pose, and the mirror that flipped turns.
      const mirrorTile = level.mid.findIndex((mirror, tile) => mirror >= 0 && ((oldState.mr ^ newState.mr) >> mirror) & 1);
      if (((regi.mode = 'push'), (regi.pushT0 = now), (duration = TURN_MS), mirrorTile >= 0)) {
        (view.flips.set(mirrorTile, {
          t0: now,
          from: rules.mirrorAt(level, oldState, mirrorTile),
        }),
          SOUNDS.flip());
        const point = tileAnchor(mirrorTile);
        sparkle(point.x, point.y - 8, 10, [246, 252, 255]);
      }
    } else {
      // Walk one tile, slide over ice (SLIDE_TILE_MS a tile, at least WALK_MS) or push boulders (PUSH_MS).
      // A Regi that leaves goes to the exit tile, drifts 14 px on and fades out over 700 ms.
      const endTile = toTile < 0 ? exitAhead(fromTile, dir) : toTile,
        [toX, toY] = tileXY(endTile),
        tilesMoved =
          Math.abs((endTile % level.W) - (fromTile % level.W)) + Math.abs(Math.floor(endTile / level.W) - Math.floor(fromTile / level.W)),
        pushed = oldState.b.length !== newState.b.length || oldState.b.some((tile, i) => tile !== newState.b[i]);
      if (
        ((duration = pushed ? PUSH_MS : tilesMoved > 1 ? Math.max(WALK_MS, tilesMoved * SLIDE_TILE_MS) : WALK_MS),
        (regi.anim = {
          fx: regi.x,
          fy: regi.y,
          tx: toX,
          ty: toY,
          t0: now,
          dur: duration,
          slide: tilesMoved > 1,
        }),
        (regi.mode = pushed ? 'push' : tilesMoved > 1 ? 'slide' : 'walk'),
        pushed && (regi.pushT0 = now),
        tilesMoved > 1 ? SOUNDS.slide() : SOUNDS.step(),
        toTile < 0)
      ) {
        regi.out = {
          t0: now + duration,
          dur: 700,
        };
        const [dx, dy] = DIR_VECTORS[dir];
        ((regi.anim2 = {
          dx: dx * 14,
          dy: dy * 14,
        }),
          (duration += 500));
      }
      if (pushed) {
        // Each boulder that moved slides to its new tile; one that is gone fell into the hole that was filled by this move.
        SOUNDS.grind();
        const movedFrom = oldState.b.filter((tile) => !newState.b.includes(tile)),
          movedTo = newState.b.filter((tile) => !oldState.b.includes(tile));
        for (const tile of movedFrom) {
          const boulder = view.boulders.find((entry) => entry.tile === tile);
          if (!boulder) continue;
          let target = movedTo[0],
            fell = false;
          if (target == null) {
            fell = true;
            for (let candidate = 0; candidate < level.N; candidate++)
              !rules.filledAt(level, oldState, candidate) && rules.filledAt(level, newState, candidate) && (target = candidate);
          }
          const [boulderX, boulderY] = tileXY(target ?? tile),
            boulderTiles =
              Math.abs((target % level.W) - (tile % level.W)) + Math.abs(Math.floor(target / level.W) - Math.floor(tile / level.W));
          ((boulder.tile = target),
            (boulder.anim = {
              fx: boulder.x,
              fy: boulder.y,
              tx: boulderX,
              ty: boulderY,
              t0: now,
              dur: Math.max(PUSH_MS, boulderTiles * SLIDE_TILE_MS + 80),
              fell: fell,
            }),
            (duration = Math.max(duration, boulder.anim.dur)));
        }
      }
    }
    return (
      (busyUntil = now + Math.min(duration, 900)),
      after(Math.min(duration, 900), () => showState(oldState, newState)),
      (stepsLabel.textContent = game.steps),
      updatePicks(),
      true
    );
  }
  /**
   * Shows what a move changed once its animation is over: ice that broke (shards, sound, shake), panels that lit or went
   * dark, power pulses along the wires, the seal opening, gates moving, Regis turned to stone. A solved hall then goes on to
   * the finale (seal goal) or to the next hall after 900 ms.
   */
  function showState(oldState, newState) {
    view.shown = newState;
    for (let tile = 0; tile < level.N; tile++) {
      if (rules.brokenAt(level, newState, tile) && !rules.brokenAt(level, oldState, tile)) {
        const point = tileAnchor(tile);
        for (let i = 0; i < 14; i++) {
          const angle = Math.random() * Math.PI * 2,
            speed = 0.4 + Math.random();
          view.fx.push({
            x: point.x,
            y: point.y - 2,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed * 0.6 - 0.6,
            g: 0.06,
            life: 30,
            t: 0,
            col: Math.random() < 0.5 ? ICE_SHINE : CRACK_RAMP[1],
          });
        }
        (SOUNDS.crack(), (view.shake = Math.max(view.shake, 6)));
      }
      rules.panelLit(level, newState, tile) !== rules.panelLit(level, oldState, tile) &&
        view.flashes.set(tile, {
          t0: performance.now(),
          on: rules.panelLit(level, newState, tile),
        });
    }
    if (newState.lit !== oldState.lit) {
      SOUNDS.zap();
      for (const wire of art.wires)
        view.pulses.push({
          w: wire,
          t0: performance.now(),
        });
    }
    if (newState.seal && !oldState.seal) {
      ((view.sealT = performance.now()), (view.shake = 24), (view.flash = 1), SOUNDS.seal());
      const exitTile = level.kind.indexOf(rules.T.EXIT);
      if (exitTile >= 0) {
        const point = tileAnchor(exitTile);
        sparkle(point.x, point.y - 10, 30, CHANNEL_COLORS[0].hi);
      }
    }
    // Gates move towards their new height (to: 1 closed, 0 open); one that closes shakes the screen.
    const open = rules.gatesOpen(level, newState);
    for (const [tile, gate] of view.gates) {
      const closed = open[level.gateCol[tile]] ? 0 : 1;
      closed !== gate.to &&
        ((gate.to = closed),
        (gate.t0 = performance.now()),
        (gate.from = gate.h),
        SOUNDS.gate(!closed),
        closed || (view.shake = Math.max(view.shake, 10)));
    }
    for (let member = 0; member < level.cast.length; member++)
      if (rules.isStone(level, newState, member) && !rules.isStone(level, oldState, member)) {
        (view.stoneT.set(member, performance.now()), SOUNDS.stone(), (view.shake = Math.max(view.shake, 8)));
        const point = tileAnchor(newState.p[member]);
        sparkle(point.x, point.y - 10, 18, REGIS[level.cast[member]].hi);
      }
    (updatePicks(), game.solved && phase === 'play' && ((phase = 'out'), level.goal === 'seal' ? startFinale() : after(900, nextHall)));
  }
  /** Throws `count` slowly rising sparks of one colour from a scene point. */
  function sparkle(x, y, count, color) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2,
        speed = 0.3 + Math.random() * 0.9;
      view.fx.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * 0.7 - 0.3,
        g: -0.004,
        life: 26 + Math.random() * 20,
        t: 0,
        col: color,
      });
    }
  }
  /** Shows the title card of a hall ("Hall II", or "The last hall" for the last one) for `duration` ms, then fades it. */
  function showCard(index, duration = 1500) {
    ((card.querySelector('.gg-card-n').textContent = index === halls.length - 1 ? 'The last hall' : `Hall ${NUMERALS[index]}`),
      (card.querySelector('.gg-card-name').textContent = halls[index].name),
      card.classList.add('on', 'text'),
      after(duration, () => {
        (card.classList.remove('text'), after(250, () => card.classList.remove('on')));
      }));
  }
  /** Covers the screen, opens the next hall behind the card after 600 ms and gives play back 1600 ms later. */
  function nextHall() {
    (card.classList.add('on'),
      after(600, () => {
        (openHall(hallIndex + 1),
          (phase = 'card'),
          showCard(hallIndex),
          after(1600, () => {
            phase = 'play';
          }));
      }));
  }
  /** Starts the hall over (only while playing): logs 'X', drops pending timers and input, and fades the scene back in. */
  function restart() {
    phase === 'play' &&
      (rules.restartHall(game),
      (logs[hallIndex] += 'X'),
      (timers.length = 0),
      resetView(),
      (busyUntil = 0),
      (held.length = 0),
      (tapped = -1),
      (fadeInStart = performance.now()));
  }
  /**
   * The end of the last hall: the hall's Regis light up one by one in R I S K D order (every 520 ms from 700 ms), the hall quakes,
   * Regigigas's eyes wake 1.5 s later, then the end screen comes on (4.2 s after the quake) and shows its card (5.2 s), and
   * onSolved gets the moves and totals.
   */
  function startFinale() {
    finale = {
      t0: performance.now(),
      lit: [],
    };
    const present = [...'RISKD'].filter((letter) => level.ci[letter] != null);
    present.forEach((letter, i) =>
      after(700 + i * 520, () => {
        (finale.lit.push(letter), SOUNDS.chime(i));
        const member = level.ci[letter],
          point = tileAnchor(game.s.p[member]);
        (sparkle(point.x, point.y - 12, 22, REGIS[letter].hi), (view.flash = Math.max(view.flash, 0.3)));
      }),
    );
    const quakeAt = 700 + present.length * 520 + 300;
    (after(quakeAt, () => {
      ((finale.quake = performance.now()), SOUNDS.quake());
    }),
      after(quakeAt + 1500, () => {
        ((finale.eyes = performance.now()), SOUNDS.wake(), (view.flash = 1));
      }),
      after(quakeAt + 4200, () => {
        endScreen.classList.add('on');
      }),
      after(quakeAt + 5200, () => {
        (endScreen.classList.add('card'), (endStage = 2));
        const counts = totals();
        try {
          options.onSolved?.({
            halls: logs.slice(),
            moves: logs.join('|'),
            steps: counts.steps,
            swaps: counts.swaps,
            restarts: counts.restarts,
          });
        } catch (error) {
          console.error(error);
        }
      }));
  }
  let frameId = 0,
    lastTime = performance.now();
  /**
   * One animation frame: runs due timers, plays the held (last pressed) or tapped direction when the game is free, then
   * updates and draws the scene. The frame time is capped at 50 ms.
   */
  function tick(now) {
    frameId = requestAnimationFrame(tick);
    const dt = Math.min(50, now - lastTime);
    lastTime = now;
    for (let i = timers.length - 1; i >= 0; i--) now >= timers[i].at && timers.splice(i, 1)[0].f();
    if (phase === 'play' && now >= busyUntil) {
      const dir = held.length ? held[held.length - 1] : tapped;
      ((tapped = -1), dir >= 0 && step(dir, now));
    }
    (update(now, dt), draw(now));
  }
  /**
   * Moves everything on by one frame: Regi walks and fades, boulder slides and falls, gates, particles, wire pulses
   * (700 ms), screen shake and flash, and the camera, which eases towards the active Regi.
   */
  function update(now, dt) {
    for (const regi of view.regis) {
      if (regi.anim) {
        // Regi moves are linear: the slide flag is read and dropped by the comma expression.
        const progress = clamp01((now - regi.anim.t0) / regi.anim.dur),
          eased = (regi.anim.slide, progress);
        if (
          ((regi.x = regi.anim.fx + (regi.anim.tx - regi.anim.fx) * eased),
          (regi.y = regi.anim.fy + (regi.anim.ty - regi.anim.fy) * eased),
          progress >= 1)
        ) {
          // A leaving Regi drifts on for 500 ms; a Regi stays in its walk pose while its direction is still held.
          const next = regi.anim2;
          ((regi.anim = null),
            next
              ? ((regi.anim = {
                  fx: regi.x,
                  fy: regi.y,
                  tx: regi.x + next.dx,
                  ty: regi.y + next.dy,
                  t0: now,
                  dur: 500,
                }),
                (regi.anim2 = null))
              : (held.length && regi.r === game.act) || (regi.mode = 'idle'));
        }
      }
      if (regi.out) {
        const progress = (now - regi.out.t0) / regi.out.dur;
        ((regi.alpha = 1 - clamp01(progress)), progress > 0 && (regi.mode = 'walk'));
      }
      // The walk clock counts 60 ticks a second.
      regi.mode === 'walk' || regi.mode === 'slide' ? (regi.clock += dt * 0.06) : (regi.clock = 0);
    }
    for (const boulder of view.boulders) {
      if (boulder.anim) {
        // A pushed boulder waits for the first 15% of its time, then eases to its tile; it lands with a thud or falls into its hole.
        const progress = clamp01((now - boulder.anim.t0) / boulder.anim.dur),
          eased = progress < 0.15 ? 0 : smoothstep((progress - 0.15) / 0.85);
        if (
          ((boulder.x = boulder.anim.fx + (boulder.anim.tx - boulder.anim.fx) * eased),
          (boulder.y = boulder.anim.fy + (boulder.anim.ty - boulder.anim.fy) * eased),
          progress >= 1)
        ) {
          const anim = boulder.anim;
          ((boulder.anim = null),
            anim.fell ? ((boulder.falling = now), SOUNDS.fall()) : (SOUNDS.thud(), puff(boulder.x + 12, boulder.y + 22, 6)));
        }
      }
      if (boulder.falling) {
        // It sinks for 260 ms, then is gone with a cloud of dust.
        const progress = clamp01((now - boulder.falling) / 260);
        ((boulder.fall = progress),
          progress >= 1 && ((boulder.gone = true), puff(boulder.x + 12, boulder.y + 14, 16, 1.6), (view.shake = Math.max(view.shake, 10))));
      }
    }
    view.boulders = view.boulders.filter((boulder) => !boulder.gone);
    for (const [, gate] of view.gates)
      if (gate.t0 != null) {
        const progress = clamp01((now - gate.t0) / 520);
        ((gate.h = gate.from + (gate.to - gate.from) * smoothstep(progress)), progress >= 1 && ((gate.h = gate.to), (gate.t0 = null)));
      }
    for (const particle of view.fx)
      ((particle.t += dt * 0.06),
        (particle.x += particle.vx),
        (particle.y += particle.vy),
        (particle.vx *= 0.94),
        (particle.vy = particle.vy * 0.94 + (particle.g || 0)));
    ((view.fx = view.fx.filter((particle) => particle.t < particle.life)),
      (view.pulses = view.pulses.filter((pulse) => now - pulse.t0 < 700)),
      (view.shake = Math.max(0, view.shake - dt * 0.06)),
      (view.flash = Math.max(0, view.flash - dt * 0.0015)));
    const active = view.regis[game.act];
    if (active) {
      const targetX = clampCam(active.x + 12 - viewW / 2, art.W - viewW),
        targetY = clampCam(active.y + 4 - viewH / 2, art.H - viewH);
      ((camX += (targetX - camX) * Math.min(1, dt * 0.008)), (camY += (targetY - camY) * Math.min(1, dt * 0.008)));
    }
  }
  /** Throws `count` dust specks in the theme's grain colour from a scene point. */
  function puff(x, y, count, speed = 1) {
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
        col: look.pal.grain,
      });
    }
  }
  /** The points of Regidrago's head and body now: between the old and new points while a move plays, else the resting chain. */
  function chainPoints(now) {
    if (view.from && view.chainAnim) {
      const progress = clamp01((now - view.chainAnim.t0) / view.chainAnim.dur);
      return progress >= 1
        ? ((view.chain = view.to), (view.from = null), (view.chainAnim = null), (view.grow = null), view.chain)
        : view.from.map((point, i) => ({
            x: point.x + (view.to[i].x - point.x) * progress,
            y: point.y + (view.to[i].y - point.y) * progress,
          }));
    }
    return view.chain;
  }
  /**
   * Paints one frame into the scene canvas and copies the visible part to the screen at the zoom: the hall picture, floor
   * pieces, glows, wire sparks and pulses, emitter beams, the active Regi's ring, Regidrago's body, the standing sprites sorted by
   * depth, light shafts, Regigigas's eyes, particles, quake dust, the white flash and the restart fade-in.
   */
  function draw(now) {
    const ctx = sceneCtx,
      seconds = now / 1e3,
      frame = now / 16.67,
      shown = view.shown;
    ((ctx.globalCompositeOperation = 'source-over'), (ctx.globalAlpha = 1), ctx.drawImage(art.canvas, 0, 0));
    // `gates` is not used; the drawn gates follow view.gates.
    const light = (x, y) => art.lightAt(x, y),
      scan = rules.env(level, shown, true),
      gates = rules.gatesOpen(level, shown, scan),
      pedestalAt = new Map(Object.entries(level.ped).map(([letter, tile]) => [tile, letter]));
    // Floor pieces: holes (open or filled), plates by channel, panels, the floor under gates, the opened seal and pedestals
    // (lit while their own Regi stands on them or once lit in the finale). Emitters and crystals are drawn whole here.
    for (let tile = 0; tile < level.N; tile++) {
      const kind = level.kind[tile];
      if (kind === rules.T.WALL) continue;
      if (kind === rules.T.EMIT || kind === rules.T.CRYSTAL) {
        drawFixture(ctx, tile, kind, scan, now);
        continue;
      }
      const [x, y] = tileXY(tile);
      if (kind === rules.T.HOLE || kind === rules.T.CRACK)
        rules.filledAt(level, shown, tile)
          ? drawLit(ctx, sprites.filled, x, y, light(x + 12, y + 12))
          : rules.holeAt(level, shown, tile) && drawLit(ctx, sprites.pit, x, y, light(x + 12, y + 12));
      else if (kind === rules.T.PLATE) {
        const pressed = rules.switchOn(level, shown, ['plate', tile], scan);
        drawLit(ctx, sprites.plate[Math.max(0, level.colr[tile])][pressed ? 1 : 0], x, y, light(x + 12, y + 12));
      } else
        kind === rules.T.PANEL
          ? drawLit(ctx, sprites.panel[rules.panelLit(level, shown, tile) ? 1 : 0], x, y, 1)
          : kind === rules.T.GATE
            ? drawLit(ctx, sprites.gateOpen[Math.max(0, level.gateCol[tile])], x, y, light(x + 12, y + 12))
            : kind === rules.T.EXIT &&
              shown.seal &&
              ctx.drawImage(sprites.sealOpen[tile % level.W === 0 ? 1 : tile % level.W === level.W - 1 ? 2 : 0], x, y);
      if (pedestalAt.has(tile)) {
        const letter = pedestalAt.get(tile),
          lit = shown.p[level.ci[letter]] === tile || finale?.lit.includes(letter);
        ctx.drawImage(sprites.ped[letter][lit ? 1 : 0], x, y - 1);
      }
    }
    // Added glows: the wall dots, lit panels (flickering, brighter for 500 ms after they light), pressed plates, opening
    // gates, the open exit (fading in over 900 ms), pedestals and orbs not yet taken.
    ((ctx.globalCompositeOperation = 'lighter'),
      (ctx.globalAlpha = 0.22 + 0.04 * Math.sin(seconds * 0.7)),
      ctx.drawImage(art.dotGlow, 0, 0));
    for (let tile = 0; tile < level.N; tile++) {
      const kind = level.kind[tile],
        [x, y] = tileXY(tile);
      if (kind === rules.T.PANEL && rules.panelLit(level, shown, tile)) {
        const flash = view.flashes.get(tile),
          flashLevel = flash ? clamp01(1 - (now - flash.t0) / 500) : 0;
        ((ctx.globalAlpha =
          0.35 + 0.12 * Math.sin(seconds * 9 + tile) * (hash(Math.floor(frame / 3), tile, 5) > 0.3 ? 1 : 0.4) + flashLevel * 0.6),
          ctx.drawImage(sprites.voltGlow, x - 2, y - 2));
      } else if (kind === rules.T.PLATE && rules.switchOn(level, shown, ['plate', tile], scan))
        ((ctx.globalAlpha = 0.4 + 0.1 * Math.sin(seconds * 2.4 + tile)),
          ctx.drawImage(sprites.gemGlow[Math.max(0, level.colr[tile])], x, y));
      else if (kind === rules.T.GATE && (view.gates.get(tile)?.h ?? 1) < 1)
        ((ctx.globalAlpha = (1 - view.gates.get(tile).h) * (0.3 + 0.08 * Math.sin(seconds * 2 + tile))),
          ctx.drawImage(sprites.gemGlow[Math.max(0, level.gateCol[tile])], x, y));
      else if (kind === rules.T.EXIT && shown.seal) {
        const fade = view.sealT ? clamp01((now - view.sealT) / 900) : 1;
        ((ctx.globalAlpha = fade * (0.45 + 0.08 * Math.sin(seconds * 1.3))), ctx.drawImage(sprites.exitGlow, x - 14, y - 14));
      }
      if (pedestalAt.has(tile)) {
        const letter = pedestalAt.get(tile),
          home = shown.p[level.ci[letter]] === tile,
          lit = finale?.lit.includes(letter);
        ((ctx.globalAlpha = lit ? 0.7 + 0.2 * Math.sin(seconds * 4) : home ? 0.4 : 0.12 + 0.05 * Math.sin(seconds * 1.5 + tile)),
          ctx.drawImage(sprites.regiGlow[letter], x - 6, y - 8));
      }
      level.orbI[tile] >= 0 &&
        rules.orbLeft(level, shown, tile) &&
        ((ctx.globalAlpha = 0.35 + 0.15 * Math.sin(seconds * 3 + tile)), ctx.drawImage(sprites.orbGlow, x + 2, y + 1));
    }
    // Wires from a lit panel spark: every third point blinks.
    for (const wire of art.wires) {
      const fromTile = level.pcell[level.pname.indexOf(wire.from)];
      if (!(fromTile == null || !rules.panelLit(level, shown, fromTile))) {
        ctx.fillStyle = rgba(VOLT);
        for (let i = 0; i < wire.pts.length; i += 3) {
          const [x, y] = wire.pts[i];
          ((ctx.globalAlpha = 0.18 + 0.18 * (hash(i, Math.floor(frame / 4), 9) > 0.7 ? 1 : 0)), ctx.fillRect(x - 1, y - 1, 2, 2));
        }
      }
    }
    // A pulse runs along its wire in 600 ms (from both ends on two-way wires) and fades as it goes.
    for (const pulse of view.pulses) {
      const progress = (now - pulse.t0) / 600,
        points = pulse.w.pts;
      if (points.length)
        for (const backward of pulse.w.both ? [0, 1] : [0]) {
          const index = Math.floor(clamp01(progress) * (points.length - 1)),
            [x, y] = points[backward ? points.length - 1 - index : index];
          ((ctx.globalAlpha = 1 - clamp01(progress)),
            (ctx.fillStyle = rgba(VOLT_CORE)),
            ctx.fillRect(x - 1, y - 1, 3, 3),
            (ctx.fillStyle = rgba(VOLT, 0.4)),
            ctx.fillRect(x - 3, y - 3, 7, 7));
        }
    }
    drawBeams(ctx, scan, now);
    // The active Regi stands in a throbbing glow and ring; the ring pops in from 1.6× size for 300 ms after a swap.
    const active = view.regis[game.act];
    if (active && game.s.p[active.r] >= 0 && phase === 'play') {
      const swapProgress = view.swapT ? clamp01((now - view.swapT) / 300) : 1,
        throb = 0.65 + 0.25 * Math.sin(seconds * 5);
      ((ctx.globalAlpha = 0.25 * throb),
        ctx.drawImage(sprites.regiGlow[active.letter], Math.round(active.x + 12 - 18), Math.round(active.y + 17 - 18)),
        (ctx.globalCompositeOperation = 'source-over'),
        (ctx.globalAlpha = throb * (0.6 + 0.4 * swapProgress)));
      const scale = 1 + (1 - swapProgress) * 0.6,
        ringWidth = Math.round(34 * scale),
        ringHeight = Math.round(16 * scale);
      ctx.drawImage(
        sprites.ring[active.letter],
        Math.round(active.x + 12 - ringWidth / 2),
        Math.round(active.y + 18 - ringHeight / 2),
        ringWidth,
        ringHeight,
      );
    }
    ((ctx.globalAlpha = 1), (ctx.globalCompositeOperation = 'source-over'));
    // Regidrago's body is drawn under the standing sprites, its first point following the head's sprite.
    const chain = chainPoints(now);
    if (chain.length > 1 && level.Dg >= 0) {
      const drago = view.regis[level.Dg],
        points = chain.slice();
      ((points[0] = {
        x: drago.x + 12,
        y: drago.y + 14,
      }),
        drawSnake(ctx, points, now, drago.alpha));
    }
    // Standing sprites, drawn from back to front by their foot line: boulders, gates not fully down, mirrors, the seal (until
    // 900 ms after it opens), orbs bobbing, and the Regis still in the hall or fading out.
    const drawList = [];
    for (const boulder of view.boulders)
      drawList.push({
        y: boulder.y + 22,
        f: () => drawBoulder(ctx, boulder),
      });
    for (const [tile, gate] of view.gates)
      if (gate.h > 0.01) {
        const [x, y] = tileXY(tile);
        drawList.push({
          y: y + 23.5,
          f: () => drawGate(ctx, tile, gate, x, y),
        });
      }
    for (let i = 0; i < level.mirrors.length; i++) {
      const tile = level.mirrors[i],
        [x, y] = tileXY(tile);
      drawList.push({
        y: y + 22,
        f: () => drawMirror(ctx, i, x, y, now),
      });
    }
    for (let tile = 0; tile < level.N; tile++) {
      if (level.kind[tile] === rules.T.EXIT && !(shown.seal && (view.sealT == null || now - view.sealT > 900))) {
        const [x, y] = tileXY(tile);
        drawList.push({
          y: y + 23,
          f: () => drawSeal(ctx, x, y, now),
        });
      }
      if (level.orbI[tile] >= 0 && rules.orbLeft(level, shown, tile)) {
        const [x, y] = tileXY(tile);
        drawList.push({
          y: y + 20,
          f: () => {
            ctx.drawImage(sprites.orb, x + 5, Math.round(y + 4 + Math.sin(seconds * 2.5 + tile) * 1.5));
          },
        });
      }
    }
    for (const regi of view.regis)
      regi.alpha > 0.01 &&
        (game.s.p[regi.r] >= 0 || regi.out) &&
        drawList.push({
          y: regi.y + 16 + staggerY(regi),
          f: () => drawWalker(ctx, regi, now),
        });
    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) item.f();
    // Light shafts (a still layer and a drifting, flickering one each), then Regigigas's eyes.
    ((ctx.globalCompositeOperation = 'lighter'),
      art.beams.forEach(([still, flicker], i) => {
        ((ctx.globalAlpha = Math.min(1, 1.2 * (0.8 + 0.1 * Math.sin(seconds * 0.5 + i)))),
          ctx.drawImage(still.c, Math.round(still.x), Math.round(still.y)),
          (ctx.globalAlpha = Math.min(1, 1.1 * (0.5 + 0.4 * Math.sin(seconds * 0.31 + 1.7 + i * 2)))),
          ctx.drawImage(flicker.c, Math.round(flicker.x + Math.sin(seconds * 0.23 + i) * 2), Math.round(flicker.y)));
      }),
      art.eyes.length && drawGiantEyes(ctx, now),
      (ctx.globalCompositeOperation = 'source-over'));
    for (const particle of view.fx) {
      const life = 1 - particle.t / particle.life;
      ((ctx.fillStyle = rgba(particle.col, life * 0.9)),
        ctx.fillRect(Math.round(particle.x), Math.round(particle.y), particle.t < 8 ? 2 : 1, particle.t < 8 ? 2 : 1));
    }
    // For 2.6 s after the finale quake, dust falls from the top of the back wall.
    if (finale?.quake && now - finale.quake < 2600 && Math.random() < 0.5) {
      const x = Math.random() * art.W;
      view.fx.push({
        x: x,
        y: art.backTop(Math.round(x)) + 2,
        vx: 0,
        vy: 0.5,
        g: 0.08,
        life: 40,
        t: 0,
        col: look.pal.grain,
      });
    }
    // The warm white flash, then the fade-in from the theme's dark colour after a restart.
    if (
      ((ctx.globalAlpha = 1),
      view.flash > 0 &&
        ((ctx.globalCompositeOperation = 'lighter'),
        (ctx.fillStyle = `rgba(255,240,200,${view.flash * 0.25})`),
        ctx.fillRect(0, 0, art.W, art.H),
        (ctx.globalCompositeOperation = 'source-over')),
      fadeInStart)
    ) {
      const fade = 1 - clamp01((now - fadeInStart) / FADE_IN_MS);
      fade <= 0 ? (fadeInStart = 0) : ((ctx.fillStyle = rgba(look.pal.dark, fade)), ctx.fillRect(0, 0, art.W, art.H));
    }
    // Shake moves the view sideways (at most 2 px); the finale quake also moves it up and down, growing for 300 ms and dying
    // out over 2.5 s.
    let shakeX = view.shake > 0 ? Math.round(Math.sin(now * 0.09) * Math.min(2, view.shake / 8)) : 0,
      shakeY = 0;
    if (finale?.quake) {
      const elapsed = now - finale.quake;
      if (elapsed < 2800) {
        const strength = 2.2 * (elapsed < 300 ? elapsed / 300 : 1 - (elapsed - 300) / 2500),
          quakeStep = Math.floor(now / 45);
        ((shakeX += Math.round((hash(quakeStep, 1, 7) - 0.5) * 2 * strength)),
          (shakeY = Math.round((hash(quakeStep, 2, 7) - 0.5) * 2 * strength)));
      }
    }
    ((screenCtx.fillStyle = rgba(look.pal.dark)), screenCtx.fillRect(0, 0, canvas.width, canvas.height));
    const sx = Math.round(camX) + shakeX,
      sy = Math.round(camY) + shakeY;
    screenCtx.drawImage(scene, sx, sy, viewW, viewH, 0, 0, viewW * zoom, viewH * zoom);
  }
  /**
   * Draws an emitter (facing its beam's direction, right if it has none, with a pulsing glow at its nozzle) or a crystal
   * (bright and glowing while a beam hits it).
   */
  function drawFixture(ctx, tile, kind, scan, now) {
    const [x, y] = tileXY(tile);
    if (kind === rules.T.EMIT) {
      const emitter = level.emit.find((entry) => entry[0] === tile);
      (ctx.drawImage(sprites.emit[emitter ? emitter[1] : 3], x, y - 6),
        (ctx.globalCompositeOperation = 'lighter'),
        (ctx.globalAlpha = 0.5 + 0.2 * Math.sin(now / 160 + tile)));
      const [dx, dy] = DIR_VECTORS[emitter ? emitter[1] : 3];
      (ctx.drawImage(sprites.beamGlow, x + 12 + dx * 8 - 8, y + 6 + dy * 8 - 8),
        (ctx.globalAlpha = 1),
        (ctx.globalCompositeOperation = 'source-over'));
    } else if (kind === rules.T.CRYSTAL) {
      const lit = !!scan.hitC[tile];
      (ctx.drawImage(sprites.crystal[lit ? 1 : 0], x, y - 10),
        lit &&
          ((ctx.globalCompositeOperation = 'lighter'),
          (ctx.globalAlpha = 0.6 + 0.3 * Math.sin(now / 90)),
          ctx.drawImage(sprites.beamGlow, x + 4, y - 2),
          ctx.drawImage(sprites.exitGlow, x - 14, y - 22),
          (ctx.globalAlpha = 1),
          (ctx.globalCompositeOperation = 'source-over')));
    }
  }
  /**
   * The corner points of a beam path from rules.env: from the emitter's nozzle, through each mirror, to where it stops (2 px short
   * of a crystal's centre, 6 px short of a thing in its way, 12 px short of a gate or wall) or 12 px past its last tile.
   */
  function beamPoints(path) {
    const points = [];
    if (!path?.length) return points;
    const beamPoint = (tile) => {
        const [x, y] = tileXY(tile);
        return [x + 12, y + 8];
      },
      [startX, startY] = beamPoint(path[0].i),
      dir = path[0].d;
    points.push([startX + DIR_VECTORS[dir][0] * 9, startY + DIR_VECTORS[dir][1] * 9 - 2]);
    for (let i = 1; i < path.length; i++) {
      const node = path[i],
        [x, y] = beamPoint(node.i);
      if (node.stop) {
        const back = node.stop === 'crystal' ? 2 : node.stop === 'thing' ? 6 : 12;
        points.push([x - DIR_VECTORS[node.d][0] * back, y - DIR_VECTORS[node.d][1] * back]);
        break;
      }
      node.mirror
        ? points.push([x, y - 2])
        : i === path.length - 1 && points.push([x + DIR_VECTORS[node.d][0] * 12, y + DIR_VECTORS[node.d][1] * 12]);
    }
    return points;
  }
  /**
   * Draws each beam pixel by pixel as a soft pulsing band with a white core and falling sparks, a glow where it ends, and a
   * faint wash over every tile it crosses.
   */
  function drawBeams(ctx, scan, now) {
    if (scan.paths) {
      ctx.globalCompositeOperation = 'lighter';
      for (const path of scan.paths) {
        const points = beamPoints(path);
        if (points.length < 2) continue;
        for (let i = 0; i + 1 < points.length; i++) {
          const [x0, y0] = points[i],
            [x1, y1] = points[i + 1],
            length = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
          for (let k = 0; k <= length; k++) {
            const x = Math.round(x0 + ((x1 - x0) * k) / (length || 1)),
              y = Math.round(y0 + ((y1 - y0) * k) / (length || 1)),
              pulse = 0.75 + 0.25 * Math.sin(now / 50 + k * 0.5);
            ((ctx.globalAlpha = 0.18 * pulse),
              (ctx.fillStyle = rgba(BEAM)),
              ctx.fillRect(x - 2, y - 2, 5, 5),
              (ctx.globalAlpha = 0.5 * pulse),
              ctx.fillRect(x - 1, y - 1, 3, 3),
              (ctx.globalAlpha = 0.95),
              (ctx.fillStyle = rgba(BEAM_CORE)),
              ctx.fillRect(x, y, 1, 1),
              (k + Math.floor(now / 40)) % 9 === 0 && ((ctx.globalAlpha = 0.3), ctx.fillRect(x, y + 6, 1, 1)));
          }
        }
        const [endX, endY] = points[points.length - 1];
        ((ctx.globalAlpha = 0.7 + 0.3 * Math.sin(now / 70)), ctx.drawImage(sprites.beamGlow, endX - 8, endY - 8));
      }
      for (let tile = 0; tile < level.N; tile++)
        if (scan.beam[tile]) {
          const [x, y] = tileXY(tile);
          ((ctx.globalAlpha = 0.07), (ctx.fillStyle = rgba(BEAM)), ctx.fillRect(x + 3, y + 10, 18, 10));
        }
      ((ctx.globalAlpha = 1), (ctx.globalCompositeOperation = 'source-over'));
    }
  }
  /**
   * Regigigas's seven eye dots: faint and slowly pulsing until the finale wakes them, then lighting one after another
   * (140 ms apart, over 300 ms each) with a glow over the face that comes up over 900 ms.
   */
  function drawGiantEyes(ctx, now) {
    const sinceWake = finale?.eyes ? now - finale.eyes : -1;
    if (
      (art.eyes.forEach(([x, y, colorIndex], i) => {
        const color = EYE_COLORS[colorIndex],
          wake = sinceWake < 0 ? 0 : clamp01((sinceWake - i * 140) / 300);
        if (wake <= 0) {
          ((ctx.globalAlpha = 0.12 + 0.06 * Math.sin(now / 900 + i)), (ctx.fillStyle = rgba(color)), ctx.fillRect(x - 1, y - 1, 4, 4));
          return;
        }
        const glowLevel = wake * (0.85 + 0.15 * Math.sin(now / 120 + i));
        ((ctx.globalAlpha = glowLevel * 0.3),
          (ctx.fillStyle = rgba(color)),
          ctx.fillRect(x - 5, y - 5, 12, 12),
          (ctx.globalAlpha = glowLevel * 0.8),
          ctx.fillRect(x - 2, y - 2, 6, 6),
          (ctx.globalAlpha = glowLevel),
          (ctx.fillStyle = rgba(mix(color, [255, 255, 255], 0.6))),
          ctx.fillRect(x, y, 2, 2));
      }),
      sinceWake > 0)
    ) {
      const glow = clamp01(sinceWake / 900) * (0.5 + 0.1 * Math.sin(now / 200));
      ((ctx.globalAlpha = glow), ctx.drawImage(sprites.exitGlow, art.giant.face[0] - 26, art.giant.face[1] - 26));
    }
  }
  const tintCache = new Map();
  /** A copy of an image darkened to a light level (rounded to 0.05 steps), made once and cached; light 1 is the image itself. */
  function tinted(image, light) {
    const rounded = Math.round(light * 20) / 20;
    if (rounded === 1) return image;
    let byLevel = tintCache.get(image);
    byLevel || tintCache.set(image, (byLevel = new Map()));
    let copy = byLevel.get(rounded);
    if (!copy) {
      copy = makeCanvas(image.width, image.height);
      const ctx = copy.getContext('2d');
      ctx.drawImage(image, 0, 0);
      const data = ctx.getImageData(0, 0, copy.width, copy.height),
        pixels = data.data;
      for (let i = 0; i < pixels.length; i += 4) ((pixels[i] *= rounded), (pixels[i + 1] *= rounded), (pixels[i + 2] *= rounded));
      (ctx.putImageData(data, 0, 0), byLevel.set(rounded, copy));
    }
    return copy;
  }
  const drawLit = (ctx, image, x, y, light) => ctx.drawImage(tinted(image, light), x, y);
  /** Draws a boulder lit by the hall; one that is falling shrinks, darkens, fades and sinks, clipped to its hole. */
  function drawBoulder(ctx, boulder) {
    const x = Math.round(boulder.x),
      y = Math.round(boulder.y),
      light = art.lightAt(x + 12, y + 12);
    if (boulder.fall > 0) {
      const scale = 1 - boulder.fall * 0.45,
        size = Math.round(24 * scale);
      (ctx.save(),
        ctx.beginPath(),
        ctx.rect(x + 2, y + 3, 20, 19),
        ctx.clip(),
        (ctx.globalAlpha = 1 - boulder.fall * 0.5),
        ctx.drawImage(
          tinted(sprites.boulder, light * (1 - boulder.fall * 0.6)),
          (x + (24 - size) / 2) | 0,
          (y + Math.round(boulder.fall * 9) + (24 - size) / 2) | 0,
          size,
          size,
        ),
        ctx.restore(),
        (ctx.globalAlpha = 1));
      return;
    }
    (ctx.drawImage(sprites.bshadow, x - 1, y + 18), drawLit(ctx, sprites.boulder, x, y - 1, light));
  }
  /** Draws a gate of its channel's colour raised to its height (gate.h, 1 up), clipped so it sinks into the floor. */
  function drawGate(ctx, tile, gate, x, y) {
    const gateHeight = sprites.DH,
      height = Math.round(gate.h * gateHeight);
    (ctx.save(),
      ctx.beginPath(),
      ctx.rect(x, y + 24 - gateHeight, 24, gateHeight),
      ctx.clip(),
      drawLit(ctx, sprites.gate[Math.max(0, level.gateCol[tile])], x, y + 24 - height, art.lightAt(x + 12, y + 12)),
      ctx.restore());
  }
  /**
   * Draws a mirror at its orientation with a glint running along its face. A turning mirror would narrow and widen again
   * over TURN_MS, but view.flips is keyed by tile in step() and read here by mirror index, so in practice the turn does not
   * show and the mirror just switches.
   */
  function drawMirror(ctx, index, x, y, now) {
    const orientation = rules.mirrorAt(level, view.shown, level.mirrors[index]),
      flip = view.flips.get(index);
    if (flip && now - flip.t0 < TURN_MS) {
      const progress = (now - flip.t0) / TURN_MS,
        width = Math.max(1, Math.round(24 * Math.abs(Math.cos(progress * Math.PI)))),
        image = sprites.mirror[progress < 0.5 ? flip.from : 1 - flip.from];
      ctx.drawImage(image, 0, 0, 24, 30, x + 12 - width / 2, y - 6, width, 30);
      return;
    }
    (ctx.drawImage(sprites.mirror[orientation], x, y - 6),
      (ctx.globalCompositeOperation = 'lighter'),
      (ctx.globalAlpha = 0.18 + 0.12 * Math.sin(now / 400 + index * 2)),
      (ctx.fillStyle = rgba(BEAM_CORE)));
    const glint = Math.floor((now / 30 + index * 17) % 40) - 8;
    (glint >= 0 && glint < 18 && ctx.fillRect(x + 3 + glint, y - 2 + (orientation ? glint : 18 - glint), 1, 2),
      (ctx.globalAlpha = 1),
      (ctx.globalCompositeOperation = 'source-over'));
  }
  /** Draws the exit seal; once opened it sinks 30 px into the floor over 900 ms, fading a little and raising dust. */
  function drawSeal(ctx, x, y, now) {
    const progress = view.sealT != null && view.sealT > 0 ? clamp01((now - view.sealT) / 900) : 0,
      drop = Math.round(smoothstep(progress) * 30);
    (ctx.save(),
      ctx.beginPath(),
      ctx.rect(x, y - 10, 24, 34),
      ctx.clip(),
      (ctx.globalAlpha = 1 - progress * 0.3),
      ctx.drawImage(sprites.seal, x, y - 10 + drop),
      ctx.restore(),
      (ctx.globalAlpha = 1),
      progress > 0 && progress < 1 && Math.random() < 0.5 && puff(x + 2 + Math.random() * 20, y + 22, 1, 0.9));
  }
  const stoneCache = new Map();
  /** A grey stone copy of an animation's sheet (warm-tinted greys), made once and cached. */
  function stoneSheet(anim) {
    let copy = stoneCache.get(anim.sheet);
    if (copy) return copy;
    copy = makeCanvas(anim.sheet.width, anim.sheet.height);
    const ctx = copy.getContext('2d');
    ctx.drawImage(anim.sheet, 0, 0);
    const data = ctx.getImageData(0, 0, copy.width, copy.height),
      pixels = data.data;
    for (let i = 0; i < pixels.length; i += 4) {
      if (!pixels[i + 3]) continue;
      const grey = (pixels[i] * 0.3 + pixels[i + 1] * 0.55 + pixels[i + 2] * 0.15) * 0.85 + 18;
      ((pixels[i] = grey * 1.02), (pixels[i + 1] = grey), (pixels[i + 2] = grey * 0.96));
    }
    return (ctx.putImageData(data, 0, 0), stoneCache.set(anim.sheet, copy), copy);
  }
  /** Raises a resting Regi 5 px when another Regi stands next to it in its row and its column is odd, so neighbours stand staggered. */
  function staggerY(regi) {
    const tile = view.shown.p[regi.r];
    return tile < 0 || regi.anim
      ? 0
      : view.shown.p.some(
            (other, member) =>
              member !== regi.r &&
              other >= 0 &&
              (other === tile - 1 || other === tile + 1) &&
              Math.floor(other / level.W) === Math.floor(tile / level.W),
          ) && (tile % level.W) & 1
        ? -5
        : 0;
  }
  /**
   * Draws a Regi from its walker sheets: idle, walk (by its walk clock), the first frame of idle while sliding, or push played
   * up to its hit frame over PUSH_MS. A Regi turned to stone holds its first idle frame in grey, its coloured frame fading out
   * over 600 ms, and glows once lit in the finale. A blocked move jolts it 2 px for 140 ms. The active Regi gets a bobbing
   * marker above its head.
   */
  function drawWalker(ctx, regi, now) {
    const walker = walkers[regi.letter],
      shown = view.shown,
      stone = shown.p[regi.r] >= 0 && rules.isStone(level, shown, regi.r);
    let anim = walker.idle,
      time = now / 16.67,
      loop = true;
    if (stone) ((anim = walker.idle), (time = 0), (loop = false));
    else if (regi.mode === 'walk') ((anim = walker.walk), (time = regi.clock * 1.25));
    else if (regi.mode === 'slide') ((anim = walker.idle), (time = 0));
    else if (regi.mode === 'push') {
      ((anim = walker.push), (loop = false));
      const pushLength = anim.hit != null ? anim.durations.slice(0, anim.hit + 1).reduce((sum, duration) => sum + duration, 0) : anim.total;
      ((time = clamp01((now - (regi.pushT0 || now)) / PUSH_MS) * pushLength * 0.999),
        now - (regi.pushT0 || 0) > PUSH_MS + 60 && !regi.anim && (regi.mode = 'idle'));
    }
    const facing = FACING_ROW[regi.dir],
      frame = frameAt(anim, time, loop),
      row = Math.min(facing, anim.rows - 1),
      foot = anim.feet?.[row]?.[frame] || {
        x: anim.w / 2,
        y: anim.h * 0.75,
      };
    let x = Math.round(regi.x + 12),
      y = Math.round(regi.y + 16) + staggerY(regi);
    if (regi.bumpT && now - regi.bumpT < 140) {
      const [dx, dy] = DIR_VECTORS[regi.dir],
        jolt = Math.sin(((now - regi.bumpT) / 140) * Math.PI) * 2;
      ((x += Math.round(dx * jolt)), (y += Math.round(dy * jolt)));
    }
    const shadow = sprites.shadow[Math.min(3, walker.shadowSize)];
    ((ctx.globalAlpha = regi.alpha), ctx.drawImage(shadow, x - (shadow.width >> 1), y - (shadow.height >> 1) + 1));
    const sheet = stone ? stoneSheet(anim) : anim.sheet;
    if (
      (ctx.drawImage(sheet, frame * anim.w, row * anim.h, anim.w, anim.h, x - Math.round(foot.x), y - Math.round(foot.y), anim.w, anim.h),
      regi.r === game.act && phase === 'play' && !stone && game.s.p[regi.r] >= 0)
    ) {
      const bob = Math.round(Math.sin(now / 220) * 1.5),
        markerY = y - Math.round(foot.y) + (anim.feet ? 0 : 4) - 9 + bob;
      ctx.drawImage(sprites.marker[regi.letter], x - 4, Math.max(1, markerY));
    }
    if (stone) {
      const stoneSince = view.stoneT.get(regi.r),
        progress = stoneSince ? clamp01((now - stoneSince) / 600) : 1;
      (progress < 1 &&
        ((ctx.globalAlpha = 1 - progress),
        ctx.drawImage(
          anim.sheet,
          frame * anim.w,
          row * anim.h,
          anim.w,
          anim.h,
          x - Math.round(foot.x),
          y - Math.round(foot.y),
          anim.w,
          anim.h,
        )),
        finale?.lit.includes(regi.letter) &&
          ((ctx.globalCompositeOperation = 'lighter'),
          (ctx.globalAlpha = 0.5 + 0.2 * Math.sin(now / 150)),
          ctx.drawImage(sprites.regiGlow[regi.letter], x - 18, y - Math.round(foot.y) + 2),
          (ctx.globalCompositeOperation = 'source-over')));
    }
    ctx.globalAlpha = 1;
  }
  // Regidrago's body is painted pixel by pixel into this buffer (up to 400 × 400 px), then drawn into the scene.
  const snakeBuffer = makeCanvas(400, 400),
    bufferCtx = snakeBuffer.getContext('2d');
  /**
   * Draws Regidrago's body along a chain of points (head first) as a round tube that thins to the tail, with a short tip past
   * the last part: lit and dark edges, violet sides and bands, a bright dashed spine, a shimmer running towards the tail, an
   * added halo (teal near the head, violet further back) and a small glowing cross on each body point. A new part grows in
   * over WALK_MS.
   */
  function drawSnake(ctx, chain, now, alpha) {
    const count = chain.length;
    if (count < 2 || alpha <= 0.01) return;
    const last = chain[count - 1],
      beforeLast = chain[count - 2],
      lastDx = last.x - beforeLast.x,
      lastDy = last.y - beforeLast.y,
      lastLength = Math.hypot(lastDx, lastDy),
      points =
        lastLength > 0.5
          ? [
              ...chain,
              {
                x: last.x + (lastDx / lastLength) * 8,
                y: last.y + (lastDy / lastLength) * 8,
              },
            ]
          : chain.slice(),
      lastIndex = count - 1,
      growth = view.grow ? clamp01((now - view.grow.t0) / WALK_MS) : 1,
      // The tube's radius at a position along the chain (in parts): 6 px at the head down to 1.6 px, pinched between parts,
      // tapering to the tip, and smaller on the last part while it grows in.
      radiusAt = (position) => {
        const share = clamp01(position / (lastIndex + 0.35));
        let radius = 1.6 + 4.4 * Math.pow(1 - share, 0.9);
        const fraction = position - Math.round(position);
        return (
          (radius *= 0.8 + 0.2 * Math.cos(fraction * Math.PI * 2)),
          position > lastIndex && (radius *= Math.max(0.15, 1 - (position - lastIndex) * 1.05)),
          view.grow && position > lastIndex - 1 && (radius *= 0.35 + 0.65 * growth),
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
    const boxW = Math.min(400, maxX - minX + 1),
      boxH = Math.min(400, maxY - minY + 1),
      depthMap = new Float32Array(boxW * boxH).fill(-9),
      alongMap = new Float32Array(boxW * boxH),
      radiusMap = new Float32Array(boxW * boxH),
      sideMap = new Float32Array(boxW * boxH);
    let travelled = 0;
    for (let i = 0; i < points.length - 1; i++) {
      const from = points[i],
        to = points[i + 1],
        segmentLength = Math.hypot(to.x - from.x, to.y - from.y),
        steps = Math.max(1, Math.ceil(segmentLength / 0.7)),
        normalX = segmentLength ? -(to.y - from.y) / segmentLength : 0,
        normalY = segmentLength ? (to.x - from.x) / segmentLength : 1;
      for (let k = 0; k < steps; k++) {
        const t = k / steps,
          cx = from.x + (to.x - from.x) * t,
          cy = from.y + (to.y - from.y) * t,
          position = i + t,
          radius = radiusAt(position),
          along = travelled + segmentLength * t;
        for (let py = Math.floor(cy - radius - 4); py <= Math.ceil(cy + radius + 4); py++)
          for (let px = Math.floor(cx - radius - 4); px <= Math.ceil(cx + radius + 4); px++) {
            const bx = px - minX,
              by = py - minY;
            if (bx < 0 || by < 0 || bx >= boxW || by >= boxH) continue;
            const index = by * boxW + bx,
              dx = px + 0.5 - cx,
              dy = py + 0.5 - cy,
              depth = radius - Math.hypot(dx, dy);
            depth > depthMap[index] &&
              ((depthMap[index] = depth),
              (alongMap[index] = along),
              (radiusMap[index] = radius),
              (sideMap[index] = dx * normalX + dy * normalY));
          }
      }
      travelled += segmentLength;
    }
    const bodyImage = bufferCtx.createImageData(boxW, boxH),
      bodyPixels = bodyImage.data,
      glowImage = bufferCtx.createImageData(boxW, boxH),
      glowPixels = glowImage.data,
      shimmerTime = now * 0.0012,
      depthAt = (bx, by) => (bx < 0 || by < 0 || bx >= boxW || by >= boxH ? -9 : depthMap[by * boxW + bx]);
    for (let by = 0; by < boxH; by++)
      for (let bx = 0; bx < boxW; bx++) {
        const index = by * boxW + bx,
          depth = depthMap[index];
        if (depth <= -4.5) continue;
        const x = bx + minX,
          y = by + minY,
          offset = index * 4;
        if (depth <= -1) {
          const fade = 1 + (depth + 1) / 3.5;
          if (bayer(x, y) > fade * 0.8) continue;
          const glowColor = alongMap[index] < 40 ? [40, 150, 130] : [80, 56, 170];
          ((glowPixels[offset] = glowColor[0]),
            (glowPixels[offset + 1] = glowColor[1]),
            (glowPixels[offset + 2] = glowColor[2]),
            (glowPixels[offset + 3] = Math.round(140 * fade * alpha)));
          continue;
        }
        let color;
        if (depth <= 0) color = SPRITE_OUTLINE;
        else {
          const depthShare = clamp01(depth / Math.max(1.2, radiusMap[index])),
            offCenter = Math.abs(sideMap[index]),
            litEdge = depthAt(bx - 1, by - 1) < depth - 0.6,
            darkEdge = depthAt(bx + 1, by + 1) < depth - 0.6;
          ((color = ramp(
            SCALE_RAMP,
            dither(clamp01(0.12 + depthShare * 0.78 + (litEdge ? 0.25 : 0) - (darkEdge ? 0.22 : 0)), 5, x, y) * 0.999,
          )),
            depthShare < 0.4 && !litEdge && (color = mix(color, DEEP_VIOLET, 0.62 - depthShare)),
            depthShare < 0.85 && wrap((alongMap[index] + offCenter * 1.1) / 5, 1) < 0.2 && (color = mix(color, DEEP_VIOLET, 0.4)),
            offCenter < 0.7 && wrap(alongMap[index], 4) < 2 && radiusMap[index] > 2.6 && (color = mix(color, BRIGHT, 0.7)));
          const shimmer = wrap(alongMap[index] / 26 - shimmerTime * 2.2, 1);
          shimmer < 0.14 && (color = mix(color, BRIGHT, 0.3 * (1 - shimmer / 0.14)));
        }
        ((bodyPixels[offset] = color[0]),
          (bodyPixels[offset + 1] = color[1]),
          (bodyPixels[offset + 2] = color[2]),
          (bodyPixels[offset + 3] = Math.round(255 * alpha)));
      }
    (bufferCtx.clearRect(0, 0, boxW, boxH),
      bufferCtx.putImageData(glowImage, 0, 0),
      (ctx.globalCompositeOperation = 'lighter'),
      ctx.drawImage(snakeBuffer, 0, 0, boxW, boxH, minX, minY, boxW, boxH),
      (ctx.globalCompositeOperation = 'source-over'),
      bufferCtx.clearRect(0, 0, boxW, boxH),
      bufferCtx.putImageData(bodyImage, 0, 0),
      ctx.drawImage(snakeBuffer, 0, 0, boxW, boxH, minX, minY, boxW, boxH));
    for (let i = 1; i < count; i++) {
      const point = chain[i],
        fade = (1 - i / (count + 1)) * alpha,
        x = Math.round(point.x),
        y = Math.round(point.y);
      ((ctx.globalAlpha = fade * 0.9),
        (ctx.fillStyle = rgba(VIOLET)),
        ctx.fillRect(x - 1, y, 3, 1),
        ctx.fillRect(x, y - 1, 1, 3),
        (ctx.globalAlpha = fade),
        (ctx.fillStyle = rgba(BRIGHT)),
        ctx.fillRect(x, y, 1, 1));
    }
    ctx.globalAlpha = 1;
  }
  // Open the first hall, show its title card (unless options.card is false; play starts after 1.5 s) and start the frames.
  return (
    openHall(hallIndex),
    options.card !== false &&
      ((phase = 'card'),
      showCard(hallIndex, 1300),
      after(1500, () => {
        phase === 'card' && (phase = 'play');
      })),
    (frameId = requestAnimationFrame(tick)),
    {
      get state() {
        return {
          hall: hallIndex,
          name: halls[hallIndex].name,
          cast: level.cast.join(''),
          act: level.cast[game.act],
          s: rules.copyState(game.s),
          steps: game.steps,
          solved: game.solved,
          phase: phase,
          logs: logs.slice(),
          busy: performance.now() < busyUntil || view.regis.some((regi) => regi.anim),
        };
      },
      get view() {
        return {
          regis: view.regis.map((regi) => ({
            letter: regi.letter,
            x: regi.x,
            y: regi.y,
            mode: regi.mode,
            alpha: regi.alpha,
          })),
          finale: !!finale,
          endStage: endStage,
        };
      },
      pick: (letter) => pickRegi(letter, true),
      restart: restart,
      goto(index) {
        ((timers.length = 0),
          (finale = null),
          (endScreen.className = 'ch-end'),
          (card.className = 'gg-card'),
          (phase = 'play'),
          openHall(index));
      },
      applyMoves(moves) {
        let ok = true,
          lastDir = 1;
        for (const command of moves) {
          if (command === 'X') {
            (rules.restartHall(game), (logs[hallIndex] += 'X'));
            continue;
          }
          if (command in rules.PICK) {
            const previous = game.act;
            if (!rules.pick(game, rules.PICK[command])) {
              ok = false;
              break;
            }
            game.act !== previous && (logs[hallIndex] += command);
            continue;
          }
          const dir = rules.DIRS.indexOf(command);
          if (dir < 0 || !rules.step(game, dir)) {
            ok = false;
            break;
          }
          ((logs[hallIndex] += command), (lastDir = dir));
        }
        // Show the result at rest, facing the last direction moved; a solved hall goes on to the finale or, after 300 ms, the next hall.
        return (
          resetView(lastDir),
          fit(),
          game.solved && phase === 'play' && ((phase = 'out'), level.goal === 'seal' ? startFinale() : after(300, nextHall)),
          ok
        );
      },
      destroy() {
        (cancelAnimationFrame(frameId),
          resizer.disconnect(),
          removeEventListener('keydown', onKey),
          removeEventListener('keyup', onKey),
          removeEventListener('blur', releaseAll),
          (host.innerHTML = ''),
          host.classList.remove('gigas'));
      },
    }
  );
}
// The chamber's styles (CHAMBER_CSS from chamber.js) plus the hall title, the Regi buttons (lit in the Regi's colour --c
// while chosen; dimmed when the Regi is not in the hall, has left it or is stone) and the black title card.
const GIGAS_CSS =
  CHAMBER_CSS +
  `
.gigas .ch-bar{gap:10px}
.gg-title{flex:1;text-align:center;font-size:10px;letter-spacing:2px;opacity:.85;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gg-swap{display:flex;justify-content:center;gap:8px;padding:0 16px 10px}
.gg-pick{position:relative;width:58px;height:58px;padding:0;border:2px solid rgb(30,17,12);background:rgb(40,30,26);box-shadow:inset 0 -3px 0 rgba(0,0,0,.35);cursor:pointer;image-rendering:pixelated;transition:transform .12s,box-shadow .12s}
.gg-pick img{width:100%;height:100%;display:block;image-rendering:pixelated;image-rendering:crisp-edges}
.gg-pick .gg-k{position:absolute;left:3px;top:3px;font-size:8px;color:#f6e2b8;text-shadow:1px 1px 0 #000;opacity:.8}
.gg-pick.on{border-color:var(--c);box-shadow:0 0 0 2px var(--c),0 0 14px var(--c);transform:translateY(-2px)}
.gg-pick.on::after{content:'';position:absolute;left:50%;bottom:-9px;margin-left:-5px;border:5px solid transparent;border-top-color:var(--c)}
.gg-pick:disabled{cursor:default}
.gg-pick.out img{filter:grayscale(1) brightness(.35)}
.gg-pick.out{opacity:.45}
.gg-pick.gone img{filter:grayscale(1) brightness(.6)}
.gg-pick.stone img{filter:grayscale(1) brightness(.85) contrast(1.1)}
.gg-card{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:#000;opacity:0;pointer-events:none;transition:opacity .5s}
.gg-card.on{opacity:1;pointer-events:auto}
.gg-card-n,.gg-card-name{opacity:0;transition:opacity .5s;color:#ecd6aa;text-align:center;padding:0 16px}
.gg-card-n{font-size:10px;letter-spacing:4px;opacity:0}
.gg-card-name{font-size:18px;letter-spacing:3px}
.gg-card.text .gg-card-n{opacity:.7}
.gg-card.text .gg-card-name{opacity:1}
@media (max-width:520px){.gigas .ch-bar{flex-wrap:wrap;row-gap:6px}.gg-title{order:3;flex:1 0 100%;font-size:9px;letter-spacing:1px}.gg-pick{width:52px;height:52px}.gg-swap{gap:6px}}
.gigas.ch-touch .gg-swap{margin-top:auto}
.gigas.ch-touch .ch-stage{margin-top:0}
`;
export { GIGAS_CSS, REGIS, createGigasChamber };
