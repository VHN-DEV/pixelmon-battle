// Mends Raging Bolt's (1021) battle sheets, which came from the site without their whites: where Idle has white, the narrow places
// were lost to the black outline and the wide ones are see-through. The chest, the hair of the crest and the nails get it back.
// And Charge is cut off above the feet when seen from the side and from behind: they are drawn on, after the other sheets.
// Run it on the site's sheets, from the repository root, then shiny-sheets.js for the shiny copies (a second run changes nothing):
//   node tools/sprites/raging-bolt.js
//   node tools/sprites/shiny-sheets.js 1021 Walk Attack Hurt Charge Shoot
const fs = require('node:fs');
const path = require('node:path');
const { readPng, writePng } = require('./png');
const { ROWS, readMarkers } = require('./sheets');
const { NEIGHBOURS, AROUND, viewOf, frameOf, findHoles, drawRows, closeCuts } = require('./frames');

const DEX = '1021';
const PUBLIC = path.resolve(__dirname, '..', '..', 'public');
const sheetFile = (name) => path.join(PUBLIC, 'assets/sprites', DEX, name);
const anims = JSON.parse(fs.readFileSync(path.join(PUBLIC, 'adventure/anims.json'), 'utf8'))[DEX].anims;
const ANIMS = ['Walk', 'Attack', 'Hurt', 'Charge', 'Shoot']; // the others were made from Idle

const COLOURS = {
  black: [0, 0, 0], white: [255, 255, 255], yellow: [232, 184, 64], ochre: [199, 136, 17], red: [198, 72, 57], maroon: [147, 50, 36],
  violet: [134, 111, 191], indigo: [66, 56, 132],
};
const LETTERS = { '#': 'black', W: 'white', y: 'yellow', o: 'ochre', r: 'red', m: 'maroon', v: 'violet', n: 'indigo' };

// The rows that go on a drawing of Charge from (x, y) on (a dot keeps what is there); closeCuts() ends them.
const DOWN = 0, SIDE = 2, UP = 4; // views, as viewOf() gives them
const FEET = [
  { view: SIDE, odd: 0, x: 12, y: 45, rows: [
    '#ommm###mm#...##m#mm#',
    '#mWWWW##WW#....#WWWW#',
  ] },
  { view: UP, odd: 0, x: 14, y: 47, rows: [
    '#oo#oyy##vnvnv##yyo#oo#',
    '#mm#oyoo##vnv##ooyo#mm#',
    '####oomr#.###.#rmoo####',
    '...#mrr#.......#rrm#...',
  ] },
  { view: UP, odd: 1, x: 14, y: 48, rows: [
    '#o#oyy##vnv##yyyo#o#',
    '#m#oomr#####rmooo#m#',
    '####mrr#...#rrmm####',
  ] },
];

// Holes that really are holes, in each view: beside the tail, between the legs, behind the neck and under the chin.
// [left, top, right, bottom], counted from the corner of the drawing.
const GAPS = [
  [[0, 34, 10, 40]],
  [[20, 20, 21, 21], [20, 36, 24, 39]],
  [[20, 20, 27, 25], [17, 37, 25, 42], [33, 20, 36, 24]],
  [[0, 30, 10, 48], [20, 36, 25, 48]],
  [],
];

// Black dots left in the chest by the rules below, in the last step of Walk seen from the front.
const DOTS = { anim: 'Walk', row: 0, col: 3, at: [[25, 25], [27, 25], [26, 26], [27, 26], [26, 38]] };

/** White again: the holes, and the black that took the place of white (no outline: it has nothing empty next to it). */
function restoreWhites(frame, view, centre) {
  const { holes, isOutside } = findHoles(frame);
  const isLost = (x, y) => frame.at(x, y) === 'black' && !AROUND.some(([dx, dy]) => isOutside(x + dx, y + dy));
  const isSkin = (x, y) => ['red', 'maroon'].includes(frame.at(x, y));
  const isNextToSkin = (x, y, dx) => isSkin(x + dx, y) || (isLost(x + dx, y) && isSkin(x + 2 * dx, y));
  const isInColumn = (x) => Array.from({ length: frame.h }, (_, y) => frame.at(x, y)).some(Boolean);
  const isInRow = (y) => Array.from({ length: frame.w }, (_, x) => frame.at(x, y)).some(Boolean);
  let left = 0, top = 0;
  while (!isInColumn(left)) left++;
  while (!isInRow(top)) top++;
  const lost = [];

  for (const hole of holes) {
    const x0 = Math.min(...hole.map(([x]) => x)), y0 = Math.min(...hole.map(([, y]) => y));
    if (GAPS[view].some(([l, t, r, b]) => x0 >= left + l && x0 <= left + r && y0 >= top + t && y0 <= top + b)) continue;

    const isChest = y0 > top + 10 && y0 < top + 32 && x0 > left + 9;
    for (const [x, y] of hole) {
      lost.push([x, y]);
      for (const [dx, dy] of isChest ? AROUND : NEIGHBOURS) if (isLost(x + dx, y + dy)) lost.push([x + dx, y + dy]);
    }
    for (let y = y0 - 1, isNeck = isChest; isNeck; y--) { // the chest goes on up the neck, right of its red edge and, from the front, between two
      isNeck = false;
      for (const x of new Set(hole.map(([x]) => x)))
        for (let side = x - 1; side <= x + 1; side++)
          if (isLost(side, y) && isNextToSkin(side, y, -1) && (view !== DOWN || isNextToSkin(side, y, 1))) { lost.push([side, y]); isNeck = true; }
    }
  }

  for (let y = top + 1; y <= top + 5; y++) for (let x = 0; x < frame.w; x++) if (isLost(x, y)) lost.push([x, y]); // between the hairs

  for (let y = centre.y; y < frame.h; y++) // the nails: under a foot, on its outline
    for (let x = 0; x < frame.w; x++) {
      let under = y;
      while (frame.at(x, under) === 'black') under++;
      if (isLost(x, y) && under - y <= 3 && isOutside(x, under) && [1, 2].some((dy) => [-1, 0, 1].some((dx) => isSkin(x + dx, y - dy)))) lost.push([x, y]);
    }
  for (const [x, y] of lost) frame.paint(x, y, 'white');
}

for (const name of ANIMS) {
  const { w, h, durations } = anims[name], img = readPng(sheetFile(`${name}-Anim.png`)), offsets = readPng(sheetFile(`${name}-Offsets.png`));
  for (let row = 0; row < ROWS; row++)
    for (let col = 0; col < durations.length; col++) {
      const frame = frameOf(img, w, h, col, row, COLOURS);
      for (const feet of FEET) if (name === 'Charge' && feet.view === viewOf(row) && feet.odd === col % 2) drawRows(frame, feet.x, feet.y, feet.rows, LETTERS);
      closeCuts(frame);
      restoreWhites(frame, viewOf(row), readMarkers(offsets, w, h, col, row).center);
      if (name === DOTS.anim && row === DOTS.row && col === DOTS.col) for (const [x, y] of DOTS.at) frame.paint(x, y, 'white');
    }
  writePng(sheetFile(`${name}-Anim.png`), img);
}
