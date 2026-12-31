// The body of Mega Mewtwo X and of its Shadow, out of Jhony Ryu's sheet of Mewtwo's Mega Evolutions (deviantart.com/jhony-rex; kept in
// docs/smash/da-them): what mewtwo-megas.js, which writes it, makes their animations out of. The game had Showdown's battle sprite of it, seen
// from two sides only.
//
// It is drawn in PMD's size and in the colours of PMD's Mewtwo, but for their last digits, in five directions (the others are mirrored):
// standing twice, one striding with its arms flung wide, one with its fists before its face. There is no step: those here are the legs of the
// stride under the body that stands. (The sheet's Mega Mewtwo Y has no ring on its head, which PMD's has, as the official pictures do:
// that one stays.)
const fs = require('node:fs');
const path = require('node:path');
const { readPng } = require('./png');
const { addToAnimData, writeJsonEntry } = require('./sheets');
const { PUBLIC, battlePoses, makeAnimations } = require('./posing');
const { commonShadow } = require('./showdown');
const { mirrored } = require('./jhony-ryu-megas');

const SHEET = path.join(__dirname, '../../docs/smash/da-them/mega_mewtwom_y_y_mega_mewtwom_x_sprite_by_jhony_rex_d88qte8.png');
const COLOURS = {
  '0,0,0': '0,0,0', '248,248,248': '255,255,255', '208,216,216': '215,223,223', '144,152,160': '151,159,167',
  '208,144,216': '215,151,223', '168,104,176': '175,111,183', '128,56,128': '135,63,135', '24,152,224': '24,152,224',
}; // prettier-ignore
/** The violet of the shiny one, after the official picture of it (Pokémon HOME). */
const SHINY = { '215,151,223': '160,232,124', '175,111,183': '120,188,92', '135,63,135': '74,124,60' };
/** The Shadow's colours: PMD's Shadow Mewtwo's body, black fur, and the crystals at the end of its tail and the tips of its horns. */
const SHADOW = {
  '255,255,255': '71,94,117', '215,223,223': '60,74,98', '151,159,167': '41,48,66', '24,152,224': '135,63,135',
  '215,151,223': '33,38,53', '175,111,183': '24,26,38', '135,63,135': '16,17,26',
}; // prettier-ignore
const CRYSTAL = {
  '255,255,255': '255,216,96', '215,223,223': '253,162,66', '151,159,167': '203,115,52',
  '215,151,223': '255,216,96', '175,111,183': '253,162,66', '135,63,135': '203,115,52',
}; // prettier-ignore
const VIOLET = new Set(Object.keys(SHINY));
const EYE = '24,152,224';
const TALL = 35; // px

/** The drawings of a direction, by number. */
const [STAND, BREATH, STEP, OTHER_STEP, STRIDE, FISTS, ASLEEP] = [0, 1, 2, 3, 4, 5, 6];

// The drawings from Down over DownLeft and Left to Up: their places on the sheet, [x, y, w, h]; and on each the spot on the ground it stands
// on, its mouth (from behind: the back of its head), its body's middle and its hands, the right one ahead.
const DRAWN = {
  stand: {
    boxes: [[211, 125, 25, 35], [214, 169, 22, 38], [213, 214, 23, 37], [214, 261, 22, 37], [213, 308, 25, 36]],
    marks: [
      { ground: [12, 32], head: [12, 12], center: [12, 18], lh: [21, 21], rh: [3, 21] },
      { ground: [10, 34], head: [3, 12], center: [9, 19], lh: [15, 22], rh: [2, 22] },
      { ground: [10, 34], head: [2, 11], center: [10, 18], lh: [13, 19], rh: [5, 19] },
      { ground: [10, 34], head: [6, 7], center: [12, 17], lh: [17, 18], rh: [2, 20] },
      { ground: [12, 33], head: [12, 7], center: [12, 17], lh: [2, 21], rh: [22, 21] },
    ],
    horns: [[[7, 0, 3, 6], [15, 0, 3, 6]], [[1, 0, 4, 5], [9, 0, 3, 7]], [[5, 0, 5, 3], [12, 0, 2, 5]], [[5, 0, 3, 6], [12, 0, 4, 5]], [[7, 0, 3, 6], [15, 0, 3, 6]]],
    tail: [[17, 0, 8, 14], [14, 0, 8, 14], [17, 0, 6, 13], [17, 0, 5, 14], [5, 0, 4, 15]],
  },
  breath: { boxes: [[255, 126, 25, 34], [255, 170, 22, 37], [255, 215, 22, 36], [256, 262, 21, 36], [253, 309, 25, 35]] },
  stride: {
    boxes: [[212, 369, 31, 34], [256, 368, 27, 35], [293, 369, 27, 34], [333, 368, 30, 34], [376, 367, 31, 35]],
    marks: [
      { ground: [15, 32], head: [15, 12], center: [15, 17], lh: [28, 11], rh: [2, 11] },
      { ground: [13, 33], head: [8, 12], center: [13, 17], lh: [24, 13], rh: [2, 12] },
      { ground: [14, 32], head: [2, 11], center: [13, 16], lh: [18, 15], rh: [8, 16] },
      { ground: [15, 32], head: [9, 8], center: [15, 15], lh: [26, 13], rh: [2, 15] },
      { ground: [15, 33], head: [15, 7], center: [15, 15], lh: [2, 11], rh: [28, 11] },
    ],
    horns: [[[10, 0, 3, 6], [18, 0, 3, 6]], [[7, 0, 4, 5], [14, 0, 3, 7]], [[6, 0, 5, 3], [12, 0, 2, 5]], [[9, 0, 3, 6], [15, 0, 4, 5]], [[10, 0, 3, 6], [18, 0, 3, 6]]],
    tail: [[20, 0, 4, 8], [18, 0, 9, 10], [22, 0, 5, 9], [21, 0, 5, 14], [8, 0, 4, 12]],
  },
  fists: {
    boxes: [[215, 414, 23, 34], [254, 414, 24, 35], [296, 414, 24, 36], [343, 414, 19, 35], [382, 414, 23, 35]],
    marks: [
      { ground: [11, 31], head: [11, 7], center: [11, 16], lh: [15, 9], rh: [7, 9] },
      { ground: [11, 32], head: [4, 8], center: [11, 18], lh: [9, 10], rh: [2, 11] },
      { ground: [10, 33], head: [3, 8], center: [10, 19], lh: [8, 13], rh: [1, 11] },
      { ground: [8, 32], head: [3, 7], center: [10, 17], lh: [9, 12], rh: [1, 11] },
      { ground: [11, 32], head: [11, 7], center: [11, 16], lh: [5, 11], rh: [17, 11] },
    ],
    horns: [[[6, 0, 3, 6], [14, 0, 3, 6]], [[3, 0, 4, 5], [10, 0, 3, 7]], [[6, 0, 6, 3], [12, 0, 3, 5]], [[2, 0, 3, 6], [9, 0, 4, 5]], [[6, 0, 3, 6], [14, 0, 3, 6]]],
    tail: [[16, 0, 5, 9], [15, 0, 9, 8], [18, 0, 6, 11], [14, 0, 5, 12], [5, 0, 3, 13]],
  },
}; // prettier-ignore
// A step, by direction: down to which row the body is that of the standing one; the stride's legs under it, [x, y, w, h] on that drawing; and
// how far they are moved. How a direction seen from the front or the back takes the other step: its legs mirrored round this column.
const STEPS = [
  { body: 23, legs: [8, 17, 16, 17], by: [-2, 3], about: 12.5 },
  { body: 24, legs: [8, 18, 13, 17], by: [-3, 2] },
  { body: 22, legs: [8, 17, 19, 17], by: [-3, 3] },
  { body: 24, legs: [7, 19, 23, 15], by: [-3, 2] },
  { body: 24, legs: [6, 17, 17, 18], by: [-3, 3], about: 12 },
];

/** A drawing's pixels, 'r,g,b' by place in PMD's colours, null where the panel shows. */
function cut(sheet, [x0, y0, w, h]) {
  const cells = Array.from({ length: w * h }, (_, i) => {
    const at = ((y0 + Math.floor(i / w)) * sheet.width + x0 + (i % w)) * 4;
    return COLOURS[sheet.data.subarray(at, at + 3).join()] || null;
  });
  return { w, h, cells };
}

const lowest = ({ w, cells }) => Math.floor(cells.findLastIndex(Boolean) / w);

/** A step: the stride's legs under the body that stands; or the other one, its legs mirrored. */
function step(standing, stride, { body, legs: [left, top, wide, high], by: [dx, dy], about }, isOther) {
  const [x0, y0] = [8, 0], // (room to its sides)
    w = standing.w + 16,
    h = standing.h + 4,
    cells = Array(w * h).fill(null);
  for (let y = top; y < Math.min(stride.h, top + high); y++)
    for (let x = left; x < Math.min(stride.w, left + wide); x++) {
      const colour = stride.cells[y * stride.w + x],
        to = isOther ? 2 * about - x - dx : x + dx;
      if (colour) cells[(y + dy + y0) * w + to + x0] = colour;
    }
  standing.cells.forEach((colour, i) => {
    const y = Math.floor(i / standing.w);
    if (colour && y <= body) cells[(y + y0) * w + (i % standing.w) + x0] = colour;
  });
  return { w, h, cells, moved: { x: x0, y: y0 } };
}

const isIn = (boxes, x, y) => boxes.some(([bx, by, w, h]) => x >= bx && y >= by && x < bx + w && y < by + h);

/** A drawing as posing.js takes it. crystals: where the Shadow has them, { horns, tail }, boxes. */
function still({ w, h, cells, moved = { x: 0, y: 0 } }, { ground, ...spots }, crystals, isShadow) {
  const at = ([x, y]) => ({ x: x + moved.x, y: y + moved.y }),
    looks = { normal: new Uint8Array(w * h * 4), ...(!isShadow && { shiny: new Uint8Array(w * h * 4) }) },
    set = (look, i, colour) => looks[look].set([...colour.split(',').map(Number), 255], i * 4);
  cells.forEach((colour, i) => {
    if (!colour) return;
    if (!isShadow) return (set('normal', i, colour), set('shiny', i, SHINY[colour] || colour));
    const isCrystal = isIn(VIOLET.has(colour) ? [crystals.tail] : crystals.horns, (i % w) - moved.x, Math.floor(i / w) - moved.y);
    set('normal', i, (isCrystal && CRYSTAL[colour]) || SHADOW[colour] || colour);
  });
  return { w, h, looks, ground: at(ground), marks: Object.fromEntries(Object.entries(spots).map(([key, spot]) => [key, at(spot)])) };
}

/** Its drawings, [row][number]. */
function stillsOf(isShadow) {
  const sheet = readPng(SHEET),
    { stand, breath, stride, fists } = DRAWN;
  const rows = stand.boxes.map((box, row) => {
    const [standing, breathing, striding, guarding] = [box, breath.boxes[row], stride.boxes[row], fists.boxes[row]].map((place) => cut(sheet, place)),
      marks = stand.marks[row],
      crystals = (of) => ({ horns: of.horns[row], tail: of.tail[row] });
    // (a step is as far off the ground as its foot is lower than the feet it stood on)
    const steps = [false, !!STEPS[row].about].map((isOther) => {
      const drawing = step(standing, striding, STEPS[row], isOther),
        [x, y] = marks.ground;
      return still(drawing, { ...marks, ground: [x, y + lowest(drawing) - lowest(standing)] }, crystals(stand), isShadow);
    });
    const asleep = { ...breathing, cells: breathing.cells.map((colour) => (colour === EYE ? '215,223,223' : colour)) };
    return [
      still(standing, marks, crystals(stand), isShadow),
      still(breathing, marks, crystals(stand), isShadow),
      ...steps,
      still(striding, stride.marks[row], crystals(stride), isShadow),
      still(guarding, fists.marks[row], crystals(fists), isShadow),
      still(asleep, marks, crystals(stand), isShadow),
    ];
  });
  return [0, -1, -2, -3, 4, 3, 2, 1].map((row) => (row < 0 ? rows[-row].map(mirrored) : rows[row]));
}

/** It stands with its arms down and walks upright; gathers its power behind its fists, and strikes with its arms flung wide. */
function animationsOf() {
  const poses = battlePoses(TALL, 1),
    show = (name, drawing, from, to, more) => poses[name].poses.slice(from, to + 1).forEach((pose) => Object.assign(pose, { still: drawing }, more));
  poses.Idle = { durations: [24, 20], poses: [{ still: STAND }, { still: BREATH }] };
  poses.Walk.poses = [STAND, STEP, STEP, BREATH, STAND, OTHER_STEP, OTHER_STEP, BREATH].map((drawing, i) => ({ still: drawing, up: i % 4 === 2 ? 1 : 0 }));
  show('Attack', FISTS, 0, 1);
  show('Attack', STRIDE, 2, 6, { lean: 0 });
  show('Strike', FISTS, 0, 1);
  show('Strike', STRIDE, 2, 6, { lean: 0, stretch: 1 });
  show('Swing', STRIDE, 1, 7);
  show('Double', FISTS, 0, 1);
  show('Double', STRIDE, 2, 5, { lean: 0 });
  show('Double', FISTS, 6, 8);
  show('Double', STRIDE, 9, 13, { lean: 0 });
  show('Shoot', FISTS, 0, 7);
  show('Charge', FISTS, 0, 9);
  show('Hop', STRIDE, 1, 8, { stretch: 1 });
  show('Hurt', FISTS, 0, 1);
  poses.Sleep.poses = [2, 3].map((sink) => ({ still: ASLEEP, sink }));
  return poses;
}

// Its moves' poses (engine patch 54-mewtwo-moves), frame for frame as Mewtwo's own (0150s: mewtwo-smash.js, which is run first, has how long
// each frame lasts and which one strikes): behind its fists it gathers its power, its arms flung wide let it go. A pose missing here is played
// by one of the animations above (PB_MT_STAND_INS there).
const guard = (more) => ({ still: FISTS, ...more });
const flung = (more) => ({ still: STRIDE, ...more });
const stand = (more) => ({ still: STAND, ...more });
const MOVE_POSES = {
  // a hail of fists: one is out, and it is behind them again
  PsiPalm: [guard({ lean: -6 }), flung({ lean: 8, ahead: 4 }), guard({ ahead: 2 }), guard({ lean: 4, ahead: 3 }), flung({ lean: 13, ahead: 6 }), guard({ lean: 6, ahead: 4 }), guard()],
  BodySpark: [guard({ sink: 2 }), guard({ sink: 3 }), guard({ sink: 2 }), guard({ sink: 3 }), flung({ up: 3 }), flung({ up: 1 })],
  Drift: [1, 2, 3, 3, 2, 1].map((up) => flung({ lean: 12, up })),
  // head first
  PsyLunge: [guard({ lean: -10, sink: 2 }), ...[5, 6, 6, 5, 5].map((up) => flung({ lean: 34, up })), flung({ lean: 16, up: 2 }), stand()],
  // the ball between its hands, drawn back; and pushed out
  TwinPalm: [guard(), guard({ lean: -5 }), guard({ lean: -8, sink: 1 }), guard({ lean: -10, sink: 2 }), flung({ lean: 14, ahead: 6 }), flung({ lean: 11, ahead: 5 }), flung({ lean: 10, ahead: 4 }), guard({ ahead: 2 }), stand()],
  MindGrip: [guard(), guard({ sink: 1 }), guard({ sink: 2 }), flung({ lean: 6, ahead: 2, up: 1 }), flung({ lean: 7, ahead: 2, up: 2 }), guard({ lean: 10, ahead: 4, sink: 2 })],
  ArmsOpen: [guard({ sink: 1 }), guard({ sink: 2 }), guard({ sink: 3 }), flung({ up: 4 }), flung({ up: 5 }), flung({ up: 4 })],
  // the ball over its hand; it throws it
  HandRaise: [guard({ sink: 2 }), ...[-9, -8, -9, -8].map((lean) => flung({ lean, up: 1 })), flung({ lean: 16, ahead: 6 }), flung({ lean: 10, ahead: 4 }), stand()],
  // it calls to the sky, and brings it down
  CallDown: [guard({ sink: 2 }), flung({ lean: -10, up: 3 }), flung({ lean: 8, ahead: 2 }), guard({ lean: 12, ahead: 4, sink: 2 }), stand()],
  PalmThrust: [guard({ lean: -7 }), guard({ lean: -11, ahead: -2, sink: 2 }), guard({ lean: 4, ahead: 2 }), flung({ lean: 12, ahead: 6 }), flung({ lean: 15, ahead: 8 }), flung({ lean: 14, ahead: 7 }), stand({ ahead: 2 })],
  Uppercut: [guard({ lean: -4, sink: 2 }), guard({ lean: -8, sink: 4 }), guard({ lean: 10, ahead: 4 }), flung({ lean: -10, ahead: 6, up: 7, stretch: 1.04 }), flung({ lean: -10, ahead: 6, up: 9 }), flung({ lean: -6, ahead: 5, up: 6 }), guard({ ahead: 3, up: 2 }), stand()],
  // a cut each way, round on itself, and both at once
  BladeDance: [guard({ sink: 1 }), flung({ lean: 12, ahead: 4 }), flung({ turn: -2, ahead: 4, up: 3 }), flung({ turn: -4, ahead: 4, up: 4 }), flung({ turn: -6, ahead: 4, up: 3 }), flung({ lean: 14, ahead: 7 }), stand()],
  CurlFloat: [guard({ sink: 2 }), ...[4, 5, 6, 6, 5, 4].map((up) => guard({ up })), stand()],
  PsyFlare: [stand(), ...[3, 4, 5, 4].map((up) => ({ still: ASLEEP, up })), stand()],
  // it winds up, and spins
  VortexSpin: [guard({ sink: 2 }), guard({ turn: 1 }), guard({ turn: 1, sink: 1 }), flung(), flung({ turn: -1 }), flung({ turn: -2, up: 1 }), ...[-3, -4, -6, -7, -8, -10].map((turn) => flung({ turn, up: 2 })), flung({ lean: 14, ahead: 5 }), flung({ lean: 10, ahead: 4 }), stand()],
  // round on itself, its tail out
  TailSlam: [guard({ lean: -8, sink: 2 }), ...[-1, -2, -3, -4].map((turn, i) => flung({ turn, ahead: 2 + i, up: 1 + i })), flung({ turn: -4, ahead: 7, up: 2 }), flung({ turn: -4, lean: 8, ahead: 8 }), flung({ turn: -4, lean: 8, ahead: 7 }), ...[-5, -6, -7].map((turn, i) => flung({ turn, ahead: 5 - i, up: 1 })), guard({ ahead: 2 }), guard({ ahead: 1 }), guard(), stand()],
  RedStare: [guard({ lean: -5, sink: 1 }), stand({ lean: 5 }), ...[8, 9, 8].map((lean) => stand({ lean, ahead: 3 })), stand({ lean: 4, ahead: 1 }), stand()],
  // it takes hold, and draws the strength over to itself
  LifeGrab: [guard({ lean: -7, sink: 1 }), guard({ lean: -10, sink: 3 }), flung({ lean: 15, ahead: 7 }), flung({ lean: 12, ahead: 6 }), guard({ lean: -4, ahead: 2 }), stand()],
  // its power bursts out of it, and it stands there
  Win: [...[1, 2, 3, 2, 3, 2].map((sink) => guard({ sink })), ...[5, 6, 5, 3].map((up) => flung({ up })), stand(), { still: BREATH }, stand()],
}; // prettier-ignore

/** Its animations, those of its moves with them. */
function allAnimations() {
  const { anims: mewtwos } = JSON.parse(fs.readFileSync(path.join(PUBLIC, 'adventure/anims.json')))['0150s'],
    moves = Object.entries(MOVE_POSES).map(([name, poses]) => {
      const { durations, hit } = mewtwos[name];
      if (poses.length !== durations.length) throw new Error(`${name}: ${poses.length} frames, Mewtwo has ${durations.length}`);
      return [name, { durations, hit: hit ?? undefined, poses }];
    });
  return { ...animationsOf(), ...Object.fromEntries(moves) };
}

/** Writes its sheets and its line in the Adventure's table. */
function writeBody(dex, isShadow) {
  const anims = makeAnimations(dex, stillsOf(isShadow), { size: TALL, shadow: commonShadow(), animations: allAnimations() }),
    file = path.join(PUBLIC, 'assets/sprites', dex, 'AnimData.xml');
  fs.writeFileSync(file, '<?xml version="1.0" ?>\n<AnimData>\n\t<ShadowSize>1</ShadowSize>\n\t<Anims>\n\t</Anims>\n</AnimData>\n');
  for (const [name, anim] of Object.entries(anims)) addToAnimData(file, name, anim);
  writeJsonEntry(path.join(PUBLIC, 'adventure/anims.json'), dex, { shadowSize: 1, anims });
}

module.exports = { writeBody };
