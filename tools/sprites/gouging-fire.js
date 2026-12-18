// Mends Gouging Fire's (1020) battle sheets, which came from the site with four faults:
//   - Seen from the side, Charge has the crest cut off at the top of the frame. Its head is the very drawing of Idle's, so Idle's
//     crest goes back on top of it, in frames made taller for it.
//   - The whites are missing: the tips of the crest and patches of the cloud on its back are see-through.
//   - The crest is bright yellow in Idle, but dark gold when it is seen from the side and brown in some frames seen from behind.
//     Here it gets Idle's yellow everywhere.
//   - Some frames of Charge and Hurt are cut off above the toes. The feet are drawn on, after the whole feet of the other sheets.
// Run it once on the site's sheets, from the repository root, then shiny-sheets.js for the shiny copies:
//   node tools/sprites/gouging-fire.js
//   node tools/sprites/shiny-sheets.js --from-head 1020 Walk Attack Hurt Charge Hop Swing Double Shoot SpAttack
const fs = require('node:fs');
const path = require('node:path');
const { readPng, writePng } = require('./png');
const { ROWS, blankSheet, readMarkers, editJsonEntry } = require('./sheets');
const { NEIGHBOURS, viewOf, frameOf, patch, findHoles, drawRows, closeCuts } = require('./frames');

const DEX = '1020';
const PUBLIC = path.resolve(__dirname, '..', '..', 'public');
const sheetFile = (name) => path.join(PUBLIC, 'assets/sprites', DEX, name);
const TABLE = path.join(PUBLIC, 'adventure/anims.json');
const anims = () => JSON.parse(fs.readFileSync(TABLE, 'utf8'))[DEX].anims;

// The colours of the sheets, by name.
const COLOURS = {
  black: [0, 0, 0], white: [255, 255, 255], cream: [255, 215, 135], yellow: [255, 247, 0], gold: [215, 167, 0],
  tan: [191, 119, 47], brown: [159, 95, 31], umber: [111, 63, 0], // crests the site has in brown, and the fur
  pale: [215, 231, 223], slate: [143, 175, 183], // the cloud on its back
};

const SIDE = 2, BEHIND = 3, UP = 4; // views, as viewOf() gives them: Right and Left, UpRight and UpLeft, Up
const ANIMS = ['Walk', 'Attack', 'Hurt', 'Charge', 'Swing', 'Double', 'Shoot', 'SpAttack']; // Hop's crest is as it should be

// ---------- 1. Charge's crest back on, seen from the side ----------

const CREST_ROOM = 18; // the rows every frame of Charge gets on top
const IDLE_CREST = { left: 72, right: 84, top: 9 }; // where the crest is in Idle's frame seen from the side
// Charge is two drawings in turn. `rows`: how many rows of Idle's crest go on it. `dx`: from Idle's head to its head.
// `top`: the row of the old frame they end above (the rows of the drawing itself over that were cut into already).
const CUT = [{ rows: 18, dx: -39, top: 3 }, { rows: 18, dx: -41, top: 2 }];

/** The sheet with `room` empty rows on top of every frame. */
function makeTaller(img, h, room) {
  const out = blankSheet(img.width, ROWS * (h + room)), rowBytes = h * img.width * 4;
  for (let row = 0; row < ROWS; row++) out.data.set(img.data.subarray(row * rowBytes, (row + 1) * rowBytes), (row * (h + room) + room) * img.width * 4);
  return out;
}

function restoreChargeCrest() {
  const { Charge: charge, Idle: idle } = anims();
  const h = charge.h + CREST_ROOM, sheets = {};
  for (const part of ['Anim', 'Offsets', 'Shadow']) sheets[part] = makeTaller(readPng(sheetFile(`Charge-${part}.png`)), charge.h, CREST_ROOM);

  const idleImg = readPng(sheetFile('Idle-Anim.png'));
  for (const row of [SIDE, ROWS - SIDE]) {
    const from = frameOf(idleImg, idle.w, idle.h, 0, row, COLOURS);
    for (let col = 0; col < charge.durations.length; col++) {
      const to = frameOf(sheets.Anim, charge.w, h, col, row, COLOURS), cut = CUT[col % 2];
      for (let y = 0; y < cut.rows; y++)
        for (let x = IDLE_CREST.left; x <= IDLE_CREST.right; x++)
          if (from.at(x, IDLE_CREST.top + y)) to.copy(x + cut.dx, CREST_ROOM + cut.top - cut.rows + y, from.raw(x, IDLE_CREST.top + y));
    }
  }

  for (const [part, img] of Object.entries(sheets)) writePng(sheetFile(`Charge-${part}.png`), img);
  editJsonEntry(TABLE, DEX, (entry) => { entry.anims.Charge.h = h; });
  const xml = fs.readFileSync(sheetFile('AnimData.xml'), 'utf8');
  fs.writeFileSync(sheetFile('AnimData.xml'), xml.replace(/(<Name>Charge<\/Name>[\s\S]*?<FrameHeight>)\d+/, `$1${h}`));
}

// ---------- 2. The whites ----------

const CLOUD = ['pale', 'slate'], CREST = ['yellow', 'gold', 'cream', 'white'], FUR = ['tan', 'brown', 'umber'];

/** Fills every hole closed in by the drawing with what is missing there, told by the colours round it; gaps between legs stay. */
function fillHoles(frame) {
  for (const hole of findHoles(frame).holes) {
    const around = new Map();
    for (const [x, y] of hole) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) around.set(`${x + dx},${y + dy}`, frame.at(x + dx, y + dy)); // 2: past the outline
    const count = (names) => [...around.values()].filter((name) => names.includes(name)).length;
    const cloud = count(CLOUD), crest = count(CREST), fur = count(FUR);
    const missing = cloud > crest && cloud > fur ? 'pale' : fur >= 3 && fur >= crest ? null : 'white';
    if (missing) for (const [x, y] of hole) frame.paint(x, y, missing);
  }
}

/** The topmost tip of the crest, where the drawing lacks its upper line too: white under a new line. */
function closeTopTip(frame) {
  let top = 0;
  while (!Array.from({ length: frame.w }, (_, x) => frame.at(x, top)).some(Boolean)) top++;
  for (let x = 1; x < frame.w; x++) {
    let end = x;
    while (!frame.at(end, top) && frame.at(end, top + 1) === 'black') end++;
    if (frame.at(x - 1, top) && frame.at(end, top)) for (; x < end; x++) frame.paint(x, top, 'white'), frame.paint(x, top - 1, 'black');
  }
}

// ---------- 3. Idle's yellow on every crest ----------

// Frames whose head turns away: there the horn hangs lower under the head marker.
const HEAD_AWAY = { Attack: [6, 9], Swing: [5, 7], Double: [9, 13], Shoot: [6, 11], SpAttack: [5, 12] };
const isAway = (name, col) => name in HEAD_AWAY && col >= HEAD_AWAY[name][0] && col <= HEAD_AWAY[name][1];

// How far below the head marker the crest and the horn reach. What is gold further down is the chest, the flank or the beard.
function sideReach(name, col) {
  if (name === 'Walk') return -1;
  if (name === 'Charge' || (name === 'Hurt' && col === 1)) return 0;
  return isAway(name, col) ? 8 : 5;
}
const inSideCrest = (head, reach) => (x, y) => y <= head.y + reach && x >= head.x - (y > head.y - 5 ? 8 : 20);

// Seen from behind, only these frames have a brown crest; the others are yellow already.
function behindReach(name, col) {
  if (name === 'Charge') return -1;
  if (name === 'Hurt') return col === 1 ? -6 : null;
  return name !== 'Walk' && name !== 'SpAttack' && col === 0 ? -7 : null;
}

/** Lit yellow, gold along the lower right edge, as the crest of Idle. */
function shade(frame, x, y) {
  const dark = (dx, dy) => frame.at(x + dx, y + dy) === 'black';
  return (dark(1, 0) && !dark(-1, 0)) || (dark(0, 1) && !dark(0, -1)) ? 'gold' : 'yellow';
}

function recolourSide(frame, inCrest) {
  for (let y = 0; y < frame.h; y++)
    for (let x = 0; x < frame.w; x++) {
      if (!inCrest(x, y)) continue;
      const colour = frame.at(x, y);
      if (colour === 'gold') frame.paint(x, y, shade(frame, x, y));
      else if (colour === 'cream') frame.paint(x, y, 'white');
      else if (colour === 'tan') frame.paint(x, y, 'gold');
    }
}

function recolourBehind(frame, inCrest) {
  const isCrest = (x, y) => ['tan', 'cream'].includes(frame.at(x, y)), isShadow = (x, y) => ['brown', 'umber'].includes(frame.at(x, y));
  const lit = [], shadows = [];
  for (let y = 0; y < frame.h; y++)
    for (let x = 0; x < frame.w; x++) {
      if (!inCrest(x, y)) continue;
      if (isCrest(x, y)) lit.push([x, y]);
      else if (isShadow(x, y) && NEIGHBOURS.some(([dx, dy]) => isCrest(x + dx, y + dy))) {
        const shadow = patch(x, y, isShadow);
        if (shadow.length <= 4) shadows.push(...shadow); // more than that is the mane next to it
      }
    }
  for (const [x, y] of lit) frame.paint(x, y, shade(frame, x, y));
  for (const [x, y] of shadows) frame.paint(x, y, 'gold');
}

/** Straight from behind only the foot of the crest is brown. */
function recolourUp(frame, lowest) {
  for (let y = 0; y <= lowest; y++) for (let x = 0; x < frame.w; x++) if (frame.at(x, y) === 'tan') frame.paint(x, y, 'gold');
}

function recolourCrest(frame, name, col, view, head) {
  if (view === SIDE) recolourSide(frame, inSideCrest(head, sideReach(name, col)));
  if (view === UP) recolourUp(frame, head.y + 8);
  const reach = view === BEHIND ? behindReach(name, col) : null;
  if (reach !== null) recolourBehind(frame, (x, y) => y <= head.y + reach && x >= head.x - 30);
}

// ---------- 4. The feet ----------

const LETTERS = { '#': 'black', d: 'umber', b: 'brown', g: 'slate', w: 'pale' };
// Where a drawing is cut off above the toes: the rows that go on it from (x, y) on (a dot keeps what is there). closeCuts() ends them.
const EVEN = [0, 2, 4, 6, 8], ODD = [1, 3, 5, 7, 9]; // the two drawings of Charge
const FEET = [
  { name: 'Charge', view: BEHIND, cols: EVEN, x: 20, y: 74, rows: [
    '....#dddd##....',
    '....#dddddd#...',
    '....#dddddb##..',
    '....#ddddddg##.',
    '##wg#dddddggw##',
    '.##g##ddddggw##',
    '..###.#ddddddd#',
  ] },
  { name: 'Charge', view: BEHIND, cols: ODD, x: 15, y: 79, rows: ['##ggggggggww##'] },
  { name: 'Charge', view: UP, cols: EVEN, x: 16, y: 78, rows: [
    '#g##b#b#wg#.....#g#bb#bbd#g#',
    '###g#g##g#......####gg#gg###',
    '#gg#ggg##.......#g#gggggg#g#',
  ] },
  { name: 'Charge', view: UP, cols: ODD, x: 15, y: 78, rows: [
    '#g#b#b#wwg#.....#g#bb#bbbd#g#',
    '###g###wg#......####gg#ggg###',
    '#gg#gg#g#.......#g#ggggggg#g#',
  ] },
  { name: 'Hurt', view: BEHIND, cols: [1], x: 22, y: 70, rows: [
    '##ddddggw##',
    '.#ddddddd#.',
  ] },
];

// ---------- all of it ----------

if (anims().Charge.h !== 96) throw new Error('These sheets are mended already: start again from the ones of the site');
restoreChargeCrest();
for (const name of ANIMS) {
  const { w, h, durations } = anims()[name], img = readPng(sheetFile(`${name}-Anim.png`)), offsets = readPng(sheetFile(`${name}-Offsets.png`));
  for (let row = 0; row < ROWS; row++)
    for (let col = 0; col < durations.length; col++) {
      const frame = frameOf(img, w, h, col, row, COLOURS), view = viewOf(row);
      fillHoles(frame);
      if (view === SIDE) closeTopTip(frame);
      recolourCrest(frame, name, col, view, frame.place(readMarkers(offsets, w, h, col, row).head));
      for (const feet of FEET) if (feet.name === name && feet.view === view && feet.cols.includes(col)) drawRows(frame, feet.x, feet.y, feet.rows, LETTERS);
      closeCuts(frame);
    }
  writePng(sheetFile(`${name}-Anim.png`), img);
}
