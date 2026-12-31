// Builds Gecqua's sheets, all of them, from XxAlexsmashxX's Smash-style sheet "Gecqua" (art by FelixBl0bDev and XxAlexsmashxX;
// deviantart.com/xxalexsmashxx; kept in docs/smash). SpriteCollab has no Gecqua yet (checked 2026-12-31), and the four-way walking sheet
// there is (TobalCR's) is drawn half as fine, so its eight directions come out of this one sheet, in one hand:
//   right, down-right  the sheet's own drawings, which show it from the side and a little from the front; left: mirrored
//   down               the sheet's drawings from the front, or its head from the front on a body from the front
//   up-right, up-left  the side's drawing with the back of its head, as the sheet's Down Tilt shows it, in place of its face
//   up                 the back of its head over a body from behind, the tail raised, as in the sheet's Down + A
// Where a blow has no drawing from the front or from behind, the nearest pose there is goes the same way.
//
// It writes what the engine reads (SpriteCollab's format), as posing.js does it:
//   public/assets/sprites/1032/, public/baked2/shiny/1032/ and its markers, and the table in public/adventure/anims.json
// The shiny is the sheet's own first set of colours (a golden drop on the forehead, a pink belly): no official one is known. Besides the
// animations every Pokémon has there are those its moves are acted in (engine patch 121-gecqua-moves), at the end of ANIMATIONS.
// The marker of its right hand (rh) is at the end of its tail, which it strikes and throws with.
//
// Run from the repository root: node tools/sprites/gecqua.js   (it writes all of the above again each time)
const fs = require('node:fs');
const path = require('node:path');
const { smashSheet, ROOT } = require('./smash-poses');
const { writeJsonEntry, addToAnimData } = require('./sheets');
const { makeAnimations } = require('./posing');
const { commonShadow } = require('./showdown');

const DEX = '1032';
const SHEET = smashSheet('gecqua_sprite_sheet_credits_desc_by_xxalexsmashxx_dlns2bo.png');
/** The body's colours, each by a letter; '.': nothing. */
const COLOURS = {
  '#': [0, 0, 0], B: [13, 112, 185], D: [0, 70, 139], L: [134, 201, 217], g: [51, 112, 140], P: [196, 130, 171], k: [42, 48, 48],
  W: [251, 255, 255], l: [130, 199, 215], q: [45, 108, 137], G: [40, 103, 131], m: [125, 194, 210], R: [222, 128, 128], r: [149, 71, 71],
}; // prettier-ignore
/** Those the shiny has others for: the drop on its forehead, its belly and its fingers. */
const SHINY = { l: [254, 207, 48], q: [255, 141, 15], G: [186, 45, 153], m: [235, 99, 173] };
const LETTERS = new Map(Object.entries(COLOURS).map(([letter, colour]) => [colour.join(), letter]));

/* ------------------------------------------------------------------------------------------------ drawings, as rows of letters */

const rowsOf = (text) => text.split('\n').filter((line) => line.trim()).map((line) => line.trim()); // prettier-ignore
const letterAt = (grid, x, y) => grid[y]?.[x] || '.';
const mirrored = (grid) => grid.map((line) => [...line].reverse().join(''));

/** A drawing of the sheet, in the body's colours: whatever a blow leaves in the air is left out. */
function cut([x0, y0, w, h]) {
  const at = (x, y) => SHEET.data.subarray((y * SHEET.width + x) * 4, (y * SHEET.width + x) * 4 + 3).join();
  return Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => LETTERS.get(at(x0 + x, y0 + y)) || '.').join(''));
}

/**
 * Without what its tail leaves in the air: colour that no line holds, taken away from the edge inwards by a brush of 2 × 2, which a gap of
 * one pixel in the lines does not let in; and then what little of it is left along the lines.
 */
function clean(grid) {
  const h = grid.length + 4, w = grid[0].length + 4, out = Array.from({ length: h }, () => Array(w).fill('.')), next = [[0, 0]]; // prettier-ignore
  grid.forEach((line, y) => [...line].forEach((letter, x) => (out[y + 2][x + 2] = letter)));
  const been = new Set(['0,0']), isGone = out.map((line) => line.map(() => false)), brush = [[0, 0], [1, 0], [0, 1], [1, 1]]; // prettier-ignore
  while (next.length) {
    const [x, y] = next.pop();
    if (x < 0 || y < 0 || x > w - 2 || y > h - 2 || brush.some(([dx, dy]) => out[y + dy][x + dx] === '#')) continue;
    for (const [dx, dy] of brush) isGone[y + dy][x + dx] = true;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!been.has(`${x + dx},${y + dy}`)) (been.add(`${x + dx},${y + dy}`), next.push([x + dx, y + dy])); // prettier-ignore
  }
  const isBare = (x, y) => isGone[y]?.[x] || out[y]?.[x] === '.';
  const rest = out.map((line, y) => line.map((letter, x) => letter !== '#' && !isGone[y][x] && [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => isBare(x + dx, y + dy)).length > 1)); // prettier-ignore
  return out.slice(2, -2).map((line, y) => line.slice(2, -2).map((letter, x) => (isGone[y + 2][x + 2] || rest[y + 2][x + 2] ? '.' : letter)).join('')); // prettier-ignore
}

/** Drawings laid over each other, the last on top: [drawing, x, y], as one of w × h. */
function layers(w, h, ...parts) {
  const out = Array.from({ length: h }, () => Array(w).fill('.'));
  for (const [grid, x0, y0] of parts)
    grid.forEach((line, y) =>
      [...line].forEach((letter, x) => {
        if (letter !== '.' && out[y + y0] && x + x0 >= 0 && x + x0 < w) out[y + y0][x + x0] = letter === '_' ? '.' : letter;
      }),
    );
  return out.map((line) => line.join(''));
}

// Its head from behind (the sheet's Down Tilt; the lashes as high on both sides for one that looks straight away)
const HEAD_AWAY = rowsOf(`
  .......####.....####..........
  ......#DBBD##..#DBBD##........
  .....#DBBBBBD##DBBBBBD#.......
  ....#DBBBBBBBBBBBBBBBBD#......
  ....#BBBBBBBBBBBBBBBBBBD#.....
  ...#DBBBBBBBBBBBBBBBBBBB#..##.
  ...#BBBBBBBBBBBBBBBBBBBBB##LL#
  ...#BBBBBBBBBBBBBBBBBBBBBD#Lg#
  .###BBBBBBBBBBBBBBBBBBBBBB#g#.
  #LL#BBBBBBBBBBBBBBBBBBBBBB##..
  #gL#DBBBBBBBBBBBBBBBBBBBBD#...
  .#g#DBBBBBBBBBBBBBBBBBBBBD#...
  ..##DDBBBBBBBBBBBBBBBBBBD#....
  ....#DDBBBBBBBBBBBBBBBBD#.....
  ....#DDDDBBBBBBBBBBBBBBD#.....
  .....#DDDDDDBBBBBBBDDDD#......
  ......##DDDDDDDDDDDDD##.......
  ........#############.........`);
const HEAD_UP = rowsOf(`
  .......####.....####.......
  ......#DBBD##.##DBBD#......
  .....#DBBBBBD#DBBBBBD#.....
  ....#DBBBBBBBBBBBBBBBD#....
  ....#BBBBBBBBBBBBBBBBB#....
  ...#DBBBBBBBBBBBBBBBBBD#...
  .###BBBBBBBBBBBBBBBBBBB###.
  #LL#BBBBBBBBBBBBBBBBBBB#LL#
  #gLL#BBBBBBBBBBBBBBBBB#LLg#
  .##g#BBBBBBBBBBBBBBBBB#g##.
  ...##BBBBBBBBBBBBBBBBB##...
  ...#DBBBBBBBBBBBBBBBBBD#...
  ...#DDBBBBBBBBBBBBBBBDD#...
  ....#DDBBBBBBBBBBBBBDD#....
  ....#DDDDBBBBBBBBBDDDD#....
  .....##DDDDDDDDDDDDD##.....
  .......#############.......`);
// Its head from the front: that of the sheet's "turn", and the open mouth of its shots
const HEAD_FRONT_ENDS = [31, 31, 31, 31, 31, 31, 31, 31, 31, 31, 29, 27, 27, 27, 26, 25, 24, 22, 20]; // (then comes the tail behind it)
const HEAD_FRONT = cut([213, 95, 31, 19]).map((line, y) => line.slice(0, HEAD_FRONT_ENDS[y]));
const MOUTH = rowsOf(`
  B#####B
  #BRRR#B
  ##RRRR#
  B#RRRR#
  BB#rRR#
  DDD###D`);
/** Bodies under it: standing, and in the two steps of its walk (the other: mirrored). */
const BODY_FRONT = {
  stand: rowsOf(`
    ...#DGmDBBD#...
    ..#DBBmGBBBD#..
    ..#BBB###BBB#..
    ..#Gm#...#Gm#..
    ...##.....##...`),
  step: rowsOf(`
    ...#DGmDBBD#...
    ..#DBBmGBBBD#..
    ..#Gm####BBB#..
    ...##...#BBB#..
    ........#Gm#...
    .........##....`),
};
const BODY_UP = {
  stand: rowsOf(`
    ....#######....
    ..##DBBBBBD##..
    .#DBLBBBBBLBD#.
    .#BBLBBBBBLBB#.
    #DBBBBBBBBBBBD#
    #BBBBDDDDDBBBB#
    #BBB#######BBB#
    .#Gm#.....#mG#.
    ..##.......##..`),
  step: rowsOf(`
    ....#######....
    ..##DBBBBBD##..
    .#DBLBBBBBLBD#.
    .#BBLBBBBBLBB#.
    #DBBBBBBBBBBBD#
    #BBBBDDDDDBBBB#
    .#Gm######BBBB#
    ..##.....#BBB#.
    .........#mG#..
    ..........##...`),
};
/** Its tail behind it, from the front; raised, from behind (the sheet's Down + A), upright and swung over. */
const TAIL_FRONT = cut([353, 933, 12, 13]).map((line) => line);
const TAIL_UP = rowsOf(`
  ....##..
  ...#DB#.
  ...#BB#.
  ..#DBB#.
  ..#DBBg#
  .#DBLLL#
  .#DBLLL#
  .#DBBLL#
  .#DBBBD#
  ..#DBBD#
  ..#DBD#.
  ...#D#..`);
const TAIL_OVER = rowsOf(`
  ...######...
  .##DBBLLg##.
  #DBBBLLLLBD#
  #DBBLLBBBBD#
  .#DDBBBBDD#.
  ..###DBD##..
  ....#DB#....
  ....#DB#....`);

/** Looking at the viewer. dy: how far its head has sunk (or risen: less than 0). */
const front = ({ dy = 0, body = BODY_FRONT.stand, mouth = false } = {}) =>
  layers(33, 32, [TAIL_FRONT, 20, 19], [body, 9, 25], [HEAD_FRONT, 0, 7 + dy], ...(mouth ? [[MOUTH, 9, 20 + dy]] : []));
/** Looking away from the viewer. */
const away = ({ dy = 0, body = BODY_UP.stand, tail = TAIL_UP, sway = 0 } = {}) =>
  layers(33, 32, [HEAD_UP, 3, 7 + dy], [body, 9, 21], [tail, (tail === TAIL_OVER ? 10 : 12) + sway, 15]);

/** The drop on its forehead: its uppermost pixel, by which its head is found. */
function dropOf(grid) {
  for (let y = 0; y < grid.length; y++) for (let x = 0; x < grid[0].length; x++) if (letterAt(grid, x, y) === 'l') return { x, y };
  return null;
}
/** A drawing from the side as it looks from behind: the back of its head where its face was. */
function fromBehind(grid) {
  const drop = dropOf(grid);
  if (!drop) return grid;
  const pad = 4, h = grid.length + pad, w = grid[0].length + 6, x = drop.x + 3, y = drop.y + pad; // prettier-ignore
  const lids = (from, to) => grid.slice(drop.y, drop.y + 7).reduce((sum, line) => sum + [...line.slice(Math.max(0, from), to)].filter((letter) => letter === 'L').length, 0);
  const isTurned = lids(drop.x + 3, drop.x + 14) > lids(drop.x - 13, drop.x - 2); // (its nose is to the left)
  const [left, right] = isTurned ? [17, 18] : [18, 17];
  const bare = [...Array(pad).fill('.'.repeat(w)), ...grid.map((line) => `...${line}...`)].map((line, row) =>
    [...line].map((letter, col) => (row <= y + 13 && col >= x - (row <= y + 6 ? left : left - 4) && col <= x + (row <= y + 6 ? right : right - 4) ? '.' : letter)).join(''),
  );
  const head = isTurned ? mirrored(HEAD_AWAY) : HEAD_AWAY;
  return layers(w, h, [bare, 0, 0], [head, isTurned ? x - 10 : x - 19, y - 4]).map((line) => line.replaceAll('m', 'B').replaceAll('G', 'D'));
}

/* ------------------------------------------------------------------------------------------------ the sheet's drawings, by name */

// rows of the sheet, each [x, y, w, h], as docs/smash/tools/do-khung.js finds them
const ROWS_OF_SHEET = {
  stand: [[23, 39, 36, 25], [63, 38, 36, 26], [103, 37, 34, 27], [143, 38, 35, 26], [183, 39, 36, 25], [223, 40, 36, 24], [263, 40, 37, 24], [303, 40, 36, 24]],
  crouch: [[403, 43, 37, 21]],
  run: [[24, 95, 37, 24], [63, 92, 37, 26], [102, 93, 37, 24], [142, 95, 37, 24]],
  jump: [[23, 148, 36, 24], [62, 150, 36, 22], [101, 142, 34, 30], [138, 144, 37, 26], [178, 145, 37, 24], [218, 146, 32, 23], [253, 148, 36, 24]],
  butt: [[22, 197, 30, 24], [56, 195, 30, 26], [88, 200, 49, 21], [141, 199, 54, 22], [198, 200, 44, 21], [257, 198, 37, 23], [297, 198, 36, 23]],
  breathe: [[24, 338, 33, 24], [59, 338, 33, 24], [96, 338, 31, 24], [131, 334, 30, 28], [165, 334, 30, 28], [199, 333, 30, 29]],
  shoot: [[201, 1910, 41, 22], [245, 1909, 42, 23], [290, 1909, 40, 23], [334, 1908, 39, 24], [377, 1908, 35, 24]],
  gather: [[94, 1909, 31, 23], [129, 1910, 32, 22], [164, 1910, 34, 22]],
  swat: [[24, 399, 29, 24], [56, 399, 35, 24], [97, 394, 58, 29], [160, 397, 50, 26], [216, 394, 46, 29], [269, 390, 29, 33], [343, 395, 36, 27]],
  ram: [[474, 401, 36, 22], [513, 402, 35, 21], [733, 398, 39, 26], [778, 402, 39, 21], [822, 402, 39, 21], [865, 403, 39, 20]],
  slam: [[24, 504, 35, 24], [63, 503, 29, 25], [96, 503, 31, 24], [132, 503, 36, 25], [174, 503, 36, 24], [217, 498, 58, 29], [281, 498, 50, 29], [349, 503, 38, 24], [392, 503, 36, 24]],
  rear: [[28, 588, 34, 30], [66, 589, 32, 29], [102, 592, 34, 26], [141, 597, 35, 21], [180, 604, 40, 14], [538, 590, 28, 28], [649, 590, 28, 28], [719, 590, 28, 28], [757, 587, 30, 31]],
  arc: [[27, 665, 39, 25], [69, 666, 38, 24], [111, 667, 37, 23], [152, 647, 55, 44], [212, 646, 56, 45], [277, 646, 51, 45], [337, 664, 25, 27], [367, 664, 28, 27], [402, 667, 31, 23], [438, 667, 32, 23]],
  pound: [[144, 865, 28, 28], [225, 879, 32, 14], [269, 872, 28, 21], [306, 869, 31, 24], [349, 865, 28, 28], [389, 866, 31, 27], [426, 870, 33, 23]],
  sweep: [[66, 925, 36, 21], [146, 924, 49, 22], [199, 924, 46, 22], [249, 924, 41, 22], [294, 924, 36, 22], [335, 921, 30, 25], [370, 922, 29, 24]],
  hurt: [[24, 1473, 36, 23], [63, 1470, 36, 26], [105, 1465, 30, 31], [139, 1461, 30, 36], [173, 1471, 32, 23], [211, 1475, 39, 21], [255, 1475, 39, 21]],
  smug: [[62, 1796, 33, 28], [101, 1796, 30, 28], [177, 1794, 25, 30], [219, 1797, 30, 27], [259, 1797, 30, 27], [299, 1797, 30, 27], [339, 1798, 30, 26]],
  asleep: [[136, 1806, 35, 18]],
  low: [[27, 1148, 29, 24], [59, 1149, 29, 23], [91, 1151, 32, 21], [126, 1154, 33, 18]],
}; // prettier-ignore

/** Those its tail leaves something in the air of; and those that hide its face, the same from behind. */
const SMEARED = new Set(['swat2', 'slam5', 'slam6', 'slam7', 'sweep3']);
/** Those whose tail no line parts from it: the columns that are kept, row by row (from, to), read off the sheet. */
const all = (rows, from, to) => Array(rows).fill([from, to]);
const KEPT = {
  swat3: [...all(5, 0, 23), ...all(4, 0, 31), [0, 35], [0, 36], ...all(2, 0, 37), ...all(7, 0, 38), [0, 35], [0, 33], [0, 31], [0, 29], [0, 25], [1, 0]],
  swat4: [...all(5, 0, 22), ...all(4, 0, 28), ...all(8, 0, 24), [0, 29], ...all(5, 0, 30), ...all(2, 0, 29), [0, 28], [12, 27], [13, 25], [1, 0]],
  sweep1: [...all(11, 2, 48), [3, 48], [4, 48], ...all(2, 6, 48), [7, 48], [10, 48], [16, 48], [17, 48], [18, 48], [20, 48], [22, 48]],
  sweep2: [...all(12, 2, 45), [3, 45], ...all(2, 6, 45), [7, 45], [8, 45], [11, 45], [13, 45], ...all(2, 19, 45), [20, 45]],
  arc3: [...all(7, 1, 0), [21, 29], [18, 30], [16, 32], [14, 32], [13, 33], [12, 33], [11, 34], [9, 34], [8, 45], [7, 45], [6, 45], ...all(2, 5, 45), ...all(3, 4, 45), ...all(2, 3, 45), [4, 47], ...all(18, 20, 49)],
  arc4: [...all(8, 1, 0), [30, 36], [29, 38], [28, 40], [27, 42], [27, 43], [26, 44], [26, 45], [26, 46], ...all(2, 25, 47), ...all(5, 25, 48), ...all(19, 24, 50), ...all(3, 24, 49)],
  arc5: [...all(15, 1, 0), [33, 42], [31, 44], [29, 45], ...all(2, 25, 46), ...all(2, 25, 47), ...all(3, 23, 48), ...all(3, 22, 49), ...all(2, 21, 50), ...all(2, 21, 48), [19, 44], ...all(12, 19, 46)],
}; // prettier-ignore
const keep = (grid, spans) => grid.map((line, y) => [...line].map((letter, x) => (x >= spans[y][0] && x <= spans[y][1] ? letter : '.')).join(''));
const FACELESS = /^(pound[1-4]|arc[3-7]|rear[3-7]|swat3|sweep[12]|hurt[56]|ram[234]|low3)$/;
/** What it is drawn as from behind where its tail is beside its face. */
const BEHIND_AS = { swat0: 'butt0', swat1: 'arc1', slam1: 'butt0', slam2: 'slam8', slam4: 'arc1', gather0: 'butt0', gather1: 'breathe0', gather2: 'breathe1', pound6: 'stand5' };
/** The drawings, by row and number. */
const SIDES = {};
for (const [row, boxes] of Object.entries(ROWS_OF_SHEET)) boxes.forEach((box, i) => {
    const name = `${row}${i}`;
    SIDES[name] = KEPT[name] ? keep(cut(box), KEPT[name]) : SMEARED.has(name) ? clean(cut(box)) : cut(box);
  });

/** What it looks like from the front and from behind, by name; those there is a drawing of. */
const STANDS_LOWER = [0, -1, -2, -1, 0, 1, 1, 1]; // (how far its head is down in each drawing of `stand`)
const FRONTS = {
  ...Object.fromEntries(STANDS_LOWER.map((dy, i) => [`stand${i}`, front({ dy })])),
  step0: front({ body: BODY_FRONT.step }),
  step1: front({ dy: -1 }),
  step2: front({ body: mirrored(BODY_FRONT.step) }),
  open: front({ mouth: true }),
  openLow: front({ dy: 1, mouth: true }),
  low: SIDES.low2,
  bowed: SIDES.pound2,
  flat: SIDES.pound1,
  tail0: SIDES.sweep5,
  up: SIDES.rear5,
  shut: SIDES.rear7,
};
const AWAYS = {
  ...Object.fromEntries(STANDS_LOWER.map((dy, i) => [`stand${i}`, away({ dy, sway: [0, 0, 1, 1, 0, 0, -1, -1][i] })])),
  step0: away({ body: BODY_UP.step, sway: 1 }),
  step1: away({ dy: -1 }),
  step2: away({ body: mirrored(BODY_UP.step), sway: -1 }),
  low: away({ dy: 3, tail: TAIL_OVER }),
  high: away({ dy: -2 }),
  over: away({ dy: 1, tail: TAIL_OVER }),
};

/* ------------------------------------------------------------------------------------------------ the animations */

/** A frame: its drawing from the side, from the front and from behind; px towards the foe and off the ground. */
const at = (side, frontal, behind, ahead = 0, up = 0) => ({ side, frontal, behind, ahead, up });
const ANIMATIONS = {
  Idle: { durations: [10, 7, 7, 7, 10, 7, 7, 7], poses: STANDS_LOWER.map((_, i) => at(`stand${i}`, `stand${i}`, `stand${i}`)) },
  Walk: {
    durations: [5, 5, 5, 5],
    poses: [at('run0', 'step0', 'step0'), at('run1', 'step1', 'step1', 0, 2), at('run2', 'step2', 'step2', 0, 1), at('run3', 'step1', 'step1')],
  },
  // it rams the foe with its head
  Attack: {
    durations: [2, 4, 1, 1, 1, 2, 2, 2, 2, 4],
    rush: 1,
    hit: 3,
    ret: 6,
    poses: [
      at('butt0', 'stand5', 'stand5'),
      at('butt1', 'low', 'low', -2),
      at('butt2', 'bowed', 'high', 3, 1),
      at('butt3', 'bowed', 'over', 8),
      at('butt3', 'bowed', 'over', 9),
      at('butt4', 'bowed', 'over', 8),
      at('butt4', 'low', 'low', 6),
      at('butt5', 'low', 'stand5', 3),
      at('butt6', 'stand5', 'stand5', 1),
      at('stand0', 'stand0', 'stand0'),
    ],
  },
  // its tail, from behind it round to the front
  Strike: {
    durations: [3, 4, 2, 2, 2, 2, 3, 2, 2],
    rush: 1,
    hit: 3,
    ret: 6,
    poses: [
      at('swat0', 'sweep0', 'arc1'),
      at('swat1', 'sweep0', 'arc2', -2),
      at('swat1', 'sweep1', 'arc3', 2),
      at('swat2', 'sweep2', 'arc4', 6),
      at('swat3', 'sweep3', 'arc5', 6),
      at('swat4', 'sweep4', 'arc6', 4),
      at('swat5', 'sweep5', 'arc7', 2, 1),
      at('swat6', 'sweep6', 'arc8', 1),
      at('stand0', 'stand0', 'stand0'),
    ],
  },
  Swing: {
    durations: [2, 1, 2, 2, 3, 2, 2, 1, 1],
    hit: 5,
    ret: 5,
    poses: [
      at('slam0', 'stand0', 'stand0'),
      at('slam1', 'low0', 'low', 0, 1),
      at('slam2', 'low1', 'high', 1, 2),
      at('slam3', 'sweep5', 'high', 2, 3),
      at('slam4', 'sweep6', 'arc2', 3, 2),
      at('slam5', 'sweep1', 'arc3', 6),
      at('slam6', 'sweep2', 'arc4', 6),
      at('slam7', 'sweep3', 'arc5', 3),
      at('slam8', 'stand0', 'stand0', 1),
    ],
  },
  Double: {
    durations: [2, 2, 2, 2, 2, 2, 3, 3, 3, 2, 3, 2, 2, 2, 2, 2],
    poses: [
      at('butt0', 'stand5', 'stand5'),
      at('butt1', 'low', 'low', -2),
      at('butt2', 'bowed', 'over', 4),
      at('butt3', 'bowed', 'over', 7),
      at('butt4', 'low', 'over', 6),
      at('butt5', 'stand5', 'stand5', 3),
      at('butt0', 'stand5', 'stand5'),
      at('butt1', 'low', 'low', -2),
      at('butt1', 'low', 'low', -2),
      at('butt2', 'bowed', 'over', 5),
      at('butt3', 'bowed', 'over', 8),
      at('butt3', 'bowed', 'over', 8),
      at('butt4', 'low', 'over', 6),
      at('butt5', 'low', 'stand5', 3),
      at('butt6', 'stand5', 'stand5', 1),
      at('stand0', 'stand0', 'stand0'),
    ],
  },
  // a deep breath, and out with it
  Shoot: {
    durations: [2, 3, 6, 2, 2, 2, 2, 2, 2, 2],
    hit: 3,
    ret: 6,
    poses: [
      at('breathe0', 'stand5', 'stand5'),
      at('breathe1', 'low', 'low', -1),
      at('breathe4', 'stand2', 'high', -1),
      at('shoot0', 'openLow', 'over', 2),
      at('shoot1', 'open', 'over', 3),
      at('shoot2', 'openLow', 'over', 3),
      at('shoot1', 'open', 'over', 2),
      at('shoot3', 'openLow', 'low', 1),
      at('shoot4', 'stand5', 'stand5'),
      at('stand0', 'stand0', 'stand0'),
    ],
  },
  Charge: {
    durations: [3, 3, 3, 3, 3, 3, 3, 3],
    hit: 4,
    ret: 7,
    poses: [0, 1, 2, 1, 0, 1, 2, 1].map((i) => at(`gather${i}`, ['low', 'low0', 'low1'][i], ['low', 'low', 'over'][i], 0, 0)),
  },
  Hop: {
    durations: [2, 1, 2, 3, 4, 4, 3, 2, 1, 2],
    hit: 9,
    poses: [
      at('jump0', 'stand5', 'stand5'),
      at('jump1', 'low', 'low'),
      at('jump2', 'up', 'high', 0, 6),
      at('jump3', 'open', 'high', 0, 10),
      at('jump4', 'stand2', 'high', 0, 12),
      at('jump4', 'stand2', 'stand2', 0, 12),
      at('jump5', 'stand2', 'stand2', 0, 10),
      at('jump5', 'stand2', 'over', 0, 6),
      at('jump1', 'low', 'low'),
      at('jump6', 'stand0', 'stand0'),
    ],
  },
  Hurt: { durations: [2, 8], poses: [at('hurt0', 'low', 'low', -1), at('hurt1', 'bowed', 'over', -2)] },
  Faint: {
    durations: [4, 6, 6, 10],
    poses: [at('hurt1', 'low', 'low', -1), at('hurt3', 'hurt3', 'hurt3', -2, 2), at('hurt5', 'hurt5', 'hurt5', -2), at('hurt6', 'hurt6', 'hurt6', -2)],
  },
  Sleep: { durations: [30, 35], rows: 1, poses: [at('asleep0', 'asleep0', 'asleep0'), at('asleepOut', 'asleepOut', 'asleepOut')] },
  Rotate: { durations: Array(9).fill(2), hit: 8, poses: Array.from({ length: 9 }, (_, i) => ({ ...at('stand0', 'stand0', 'stand0'), turn: -i })) },

  // What its moves are acted in (names the engine does not know, so that nothing plays them by itself)
  // its tail comes over its head: the ball on it flies off at 3
  GqFlick: {
    durations: [3, 4, 3, 2, 2, 3, 3, 3, 3],
    hit: 3,
    poses: [
      at('arc0', 'sweep5', 'stand5'),
      at('arc1', 'sweep6', 'low', -1),
      at('arc2', 'low1', 'low', -2),
      at('arc3', 'arc3', 'arc3', 1),
      at('arc4', 'arc4', 'arc4', 2),
      at('arc5', 'arc5', 'arc5', 2),
      at('arc6', 'arc6', 'arc6', 1),
      at('arc8', 'arc8', 'arc8'),
      at('arc9', 'arc9', 'stand5'),
    ],
  },
  // its tail sweeps low, right round it
  GqSweep: {
    durations: [3, 4, 2, 2, 2, 3, 3],
    hit: 2,
    poses: [0, 0, 1, 2, 3, 4, 5].map((i, n) => at(`sweep${i}`, `sweep${i}`, n < 2 || n > 5 ? 'low' : `sweep${i}`, [0, -2, 4, 7, 5, 2, 0][n])),
  },
  // head first
  GqRam: {
    durations: [3, 4, 2, 3, 3, 3],
    hit: 2,
    poses: [
      at('ram0', 'low', 'low'),
      at('ram1', 'low', 'low', -3),
      at('ram2', 'bowed', 'over', 6, 1),
      at('ram3', 'bowed', 'over', 6),
      at('ram4', 'low', 'over', 3),
      at('ram5', 'low', 'stand5'),
    ],
  },
  // up on its hind legs, its mouth to the sky
  GqRear: {
    durations: [3, 3, 3, 3, 4, 4, 4, 3, 3],
    hit: 4,
    poses: ['rear0', 'rear1', 'rear2', 'rear3', 'rear5', 'rear6', 'rear5', 'rear7', 'rear8'].map((side, i) => at(side, i > 2 ? side : 'low', i > 2 ? side : 'low')),
  },
  // it comes down on all fours, its tail high
  GqPound: {
    durations: [3, 2, 3, 3, 3, 3, 3],
    hit: 1,
    poses: [0, 1, 2, 3, 4, 5, 6].map((i) => at(`pound${i}`, `pound${i}`, i > 4 ? 'high' : `pound${i}`)),
  },
  // it hangs in the air, its head down
  GqDown: { durations: [3, 3, 3], poses: [2, 3, 2].map((i) => at(`pound${i}`, `pound${i}`, `pound${i}`)) },
  // stretched out in a leap, or on a wave
  GqRide: { durations: [4, 4, 4], poses: [at('jump3', 'open', 'high'), at('jump4', 'stand2', 'high', 0, 1), at('jump4', 'stand2', 'stand2')] },
  // its breath held, out in one go, and kept up
  GqInhale: { durations: [3, 3, 4, 4], poses: [1, 3, 4, 5].map((i) => at(`breathe${i}`, i < 3 ? 'low' : 'stand2', i < 3 ? 'low' : 'high', 0)) },
  GqSpout: { durations: [3, 3, 3], poses: [0, 1, 2].map((i) => at(`shoot${i}`, i === 1 ? 'open' : 'openLow', 'over', 1)) },
  // it puts on airs, its eyes shut
  GqSmug: { durations: [4, 4, 6, 5, 5, 5, 5], poses: [0, 1, 2, 3, 4, 5, 6].map((i) => at(`smug${i}`, `smug${i}`, `smug${i}`)) },
};

/** Its tail's end in the drawings where it is not the left-most pixel; and what is the front of the body where that is. */
const TAIL_ENDS = { swat2: 'right', swat3: 'right', swat4: 'right', sweep1: 'right', sweep2: 'right', sweep3: 'right', arc3: 'top', arc4: 'top', arc5: 'top', gather1: 'right', gather2: 'right', slam3: 'right', slam4: 'right' }; // prettier-ignore

/* ------------------------------------------------------------------------------------------------ and what posing.js takes */

function tailEnd(grid, side) {
  let best = null;
  grid.forEach((line, y) =>
    [...line].forEach((letter, x) => {
      if (letter === '.') return;
      const score = side === 'right' ? x : side === 'top' ? -y : -x;
      if (!best || score > best.score) best = { x, y, score };
    }),
  );
  return { x: best.x, y: best.y };
}

const stillOf = (() => {
  const made = new Map();
  /** A drawing as posing.js takes it: `anchor`: the x it turns round and its shadow is under. */
  return (key, grid, { tail, mirror = false, anchor }) => {
    if (made.has(key)) return made.get(key);
    const own = mirror ? mirrored(grid) : grid, h = own.length, w = own[0].length; // prettier-ignore
    const looks = { normal: new Uint8Array(w * h * 4), shiny: new Uint8Array(w * h * 4) };
    let bottom = 0;
    const body = [], mouth = []; // prettier-ignore
    own.forEach((line, y) =>
      [...line].forEach((letter, x) => {
        if (letter === '.') return;
        looks.normal.set([...COLOURS[letter], 255], (y * w + x) * 4);
        looks.shiny.set([...(SHINY[letter] || COLOURS[letter]), 255], (y * w + x) * 4);
        body.push([x, y]);
        if (letter === 'R') mouth.push([x, y]);
        bottom = Math.max(bottom, y);
      }),
    );
    const middle = (points, i) => Math.round(points.reduce((sum, p) => sum + p[i], 0) / points.length);
    const drop = dropOf(grid), x0 = middle(body, 0), end = tailEnd(grid, tail); // prettier-ignore
    const flip = (p) => (mirror ? { x: w - 1 - p.x, y: p.y } : p);
    const ground = { x: anchor === undefined ? x0 : flip({ x: anchor, y: 0 }).x, y: bottom };
    const head = mouth.length ? { x: middle(mouth, 0), y: middle(mouth, 1) } : drop ? flip({ x: drop.x + 3, y: drop.y + 10 }) : { x: x0, y: Math.round(bottom * 0.45) };
    const hand = flip(end);
    const still = { w, h, looks, ground, marks: { center: { x: x0, y: Math.round(bottom * 0.62) }, head, rh: hand, lh: { x: 2 * x0 - hand.x, y: hand.y } } };
    made.set(key, still);
    return still;
  };
})();

/** The drawing of `name` seen from `view`. */
function drawingOf(view, name) {
  if (name === 'asleepOut') return [SIDES.asleep0[0].replace(/./g, '.'), ...SIDES.asleep0.slice(0, 4), ...SIDES.asleep0.slice(5)];
  const own = { frontal: FRONTS, behind: AWAYS }[view]?.[name] || SIDES[name];
  if (!own) throw new Error(`${view}: no drawing ${name}`);
  return own;
}
/** Drawings that stand still while it breathes or walks: the x their feet are round. */
const anchorOf = (view, name) => (view !== 'side' && !SIDES[name] ? 16 : /^(stand|run|breathe)/.test(name) && view === 'side' ? 17 : undefined);

function main() {
  const anims = {}, shadow = commonShadow(), size = 25; // prettier-ignore
  for (const [name, { poses, ...animation }] of Object.entries(ANIMATIONS)) {
    // by row: down, down-right, right, up-right, up, up-left, left, down-left
    const row = (view, { mirror = false, behind = false } = {}) =>
      poses.map((pose) => {
        const drawing = (behind && BEHIND_AS[pose[view]]) || pose[view], grid = drawingOf(view, drawing); // prettier-ignore
        return stillOf([view, drawing, mirror, behind].join(), behind && !FACELESS.test(drawing) ? fromBehind(grid) : grid, { tail: TAIL_ENDS[drawing], mirror, anchor: anchorOf(view, drawing) });
      });
    const side = row('side'), left = row('side', { mirror: true }), away = row('side', { behind: true }), awayLeft = row('side', { mirror: true, behind: true }); // prettier-ignore
    const stills = [row('frontal'), side, side, away, row('behind'), awayLeft, left, left];
    Object.assign(
      anims,
      makeAnimations(DEX, stills, {
        size,
        shadow,
        animations: { [name]: { ...animation, poses: poses.map(({ ahead, up, turn }, still) => ({ still, ahead, up, turn })) } },
      }),
    );
  }
  const folder = path.join(ROOT, 'public/assets/sprites', DEX), xml = path.join(folder, 'AnimData.xml'); // prettier-ignore
  fs.writeFileSync(xml, '<?xml version="1.0" ?>\n<AnimData>\n\t<ShadowSize>1</ShadowSize>\n\t<Anims>\n\t</Anims>\n</AnimData>\n');
  for (const [name, anim] of Object.entries(anims)) addToAnimData(xml, name, anim);
  writeJsonEntry(path.join(ROOT, 'public/adventure/anims.json'), DEX, { shadowSize: 1, anims });
  console.log(`Gecqua ${DEX}: ${Object.entries(anims).map(([name, { w, h, durations }]) => `${name} ${durations.length} of ${w}x${h}`).join(', ')}`); // prettier-ignore
}

module.exports = { SHINY, SIDES, FRONTS, AWAYS, COLOURS, FACELESS, fromBehind };
if (require.main === module) main();
