// Mega Gyarados (0130m) and Mega Swampert (0260m) out of Jhony Ryu's sheets of them (deviantart.com/jhony-rex; kept in docs/smash/da-them).
// The site's own sheets showed Gyarados with large wings, its colours the wrong way round (red, and blue when shiny), and a Swampert that
// crouched, whose fists never struck.
//
//   the sheets with their markers: public/baked2/<dex>, shiny: public/baked2/shiny/<dex>; the table: public/assets/sprites/anims.json
//
// Jhony Ryu's are drawn in PMD's size, each pixel 4 x 4, in five directions (the ones facing left are mirrored): three drawings of it on its
// way, one of a blow, one of it being hurt, and two of it asleep. posing.js makes the animations out of them. There are no shiny ones: their
// colours here are those of the official pictures.
//
// Run from the repository root: node tools/sprites/jhony-ryu-megas.js [0130m] [0260m]
const fs = require('node:fs');
const path = require('node:path');
const { readPng, writePng } = require('./png');
const { bakeSheet, markerGrid, editJsonEntry } = require('./sheets');
const { PUBLIC, makeAnimations, battlePoses } = require('./posing');
const { commonShadow } = require('./showdown');

const PIXEL = 4;
const PANEL = new Set(['65,82,63', '78,99,75', '19,32,22']); // what the drawings stand on
const AROUND = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
/** The drawings of a direction, by number: on its way (0-3), of a blow, being hurt, and asleep, the last two the same on every row. */
const [BLOW, REEL, REST] = [4, 5, 6];

/** Shows a drawing from one frame of an animation to another; more: what else changes in their poses. */
function show(drawing, animation, from, to, more = {}) {
  for (let i = from; i <= to; i++) Object.assign(animation.poses[i], { still: drawing }, more);
}

/* ------------------------------------------------------------------------------------------------- Mega Gyarados */

const BLUE = { '120,200,248': [247, 150, 184], '24,152,224': [230, 88, 131], '0,96,176': [184, 52, 98], '18,64,109': [110, 26, 62] };
const RED = { '251,77,120': [150, 52, 92], '201,5,54': [112, 30, 66], '136,9,31': [78, 18, 48] };
const CREAM = { '248,224,152': [244, 249, 252], '216,168,96': [200, 212, 222], '184,112,32': [146, 160, 178] };
const HORN = {
  '155,159,194': [255, 112, 128],
  '138,148,183': [255, 112, 128],
  '116,119,138': [240, 34, 74],
  '83,86,96': [204, 16, 56],
  '63,64,69': [158, 8, 44],
  '38,38,38': [108, 6, 34],
};
const BELLY = { ...HORN, '83,86,96': [248, 228, 176], '63,64,69': [226, 192, 134], '38,38,38': [178, 136, 88] };
const SHADE = { '38,38,38': [52, 12, 34] }; // the dark side of a red spot
const WHISKER = { '255,255,255': [230, 88, 131], '155,159,194': [184, 52, 98], '138,148,183': [184, 52, 98] };
const WING_LIGHT = new Set(['81,191,219', '29,119,141', '153,217,234', '207,238,245']);

/** The pieces of a drawing that hang together (corners too) in some of its colours: lists of places. */
function pieces({ w, h, cells }, isOne) {
  const seen = new Set(),
    found = [];
  cells.forEach((colour, start) => {
    if (seen.has(start) || !colour || !isOne(colour)) return;
    const piece = [start];
    seen.add(start);
    for (const i of piece)
      for (let y = Math.max(0, Math.floor(i / w) - 1); y <= Math.min(h - 1, Math.floor(i / w) + 1); y++)
        for (let x = Math.max(0, (i % w) - 1); x <= Math.min(w - 1, (i % w) + 1); x++) {
          const next = y * w + x;
          if (!seen.has(next) && cells[next] && isOne(cells[next])) (seen.add(next), piece.push(next));
        }
    found.push(piece);
  });
  return found;
}

/** Mega Gyarados's shiny colours, by place, for those that change. One grey is its horn's and its belly's, one red its mouth's and its spots'. */
function gyaradosShiny(drawing, mouth, isSeenFromBehind) {
  const { w, cells } = drawing,
    out = new Map(),
    turn = (piece, colours) => piece.forEach((i) => colours[cells[i]] && out.set(i, colours[cells[i]]));
  const isMouth = (piece) => !isSeenFromBehind && piece.some((i) => Math.hypot((i % w) - mouth.x, Math.floor(i / w) - mouth.y) < 6);
  turn([...cells.keys()], BLUE);
  for (const colours of [RED, CREAM])
    for (const piece of pieces(drawing, (colour) => colour in colours)) if (!isMouth(piece)) turn(piece, colours);
  for (const piece of pieces(drawing, (colour) => colour in HORN)) {
    const greys = new Set(piece.map((i) => cells[i]));
    turn(piece, greys.has('116,119,138') ? HORN : greys.size === 1 && greys.has('38,38,38') ? SHADE : BELLY);
  }
  for (const piece of pieces(drawing, (colour) => colour in WHISKER)) {
    // (its teeth and the whites of its eyes are a few pixels; the light of its wings is white inside, and wider than one)
    const beside = (i) => AROUND.map(([dx, dy]) => cells[i + dy * w + dx]),
      isWide = piece.some((i) => beside(i).every((colour) => colour in WHISKER)),
      lit = piece.filter((i) => beside(i).some((colour) => WING_LIGHT.has(colour)));
    if (piece.length > 6 && !isWide && lit.length < piece.length / 2) turn(piece, WHISKER);
  }
  return out;
}

const GYARADOS = {
  sheet: 'mega_gyarados_by_jhony_rex_dn96wvg.png',
  tall: 48, // its body without the wings, px: how far it leans and lunges goes by it
  shadowSize: 2,
  light: WING_LIGHT, // (no dark line round it)
  shinyColours: gyaradosShiny,
  // the drawings, by direction from Down to Up: places on the sheet, [x, y, w, h] in its pixels
  steps: [
    [[23, 93, 67, 64], [15, 163, 73, 70], [8, 251, 83, 64], [20, 322, 74, 74], [29, 404, 55, 60]],
    [[112, 92, 61, 64], [105, 165, 73, 69], [96, 251, 83, 63], [106, 323, 74, 72], [115, 405, 55, 58]],
    [[202, 93, 53, 65], [187, 166, 73, 68], [183, 252, 83, 62], [192, 324, 74, 70], [200, 404, 57, 56]],
  ], // prettier-ignore
  loop: [0, 1, 2, 1],
  // on the first of them, px: the spot on the ground it flies over, its mouth (from behind: the top of its head), its body's middle, and the
  // fins on its cheeks, which are its hands; the other drawings are laid over it
  marks: [
    { ground: [33, 53], head: [33, 50], center: [33, 32], lh: [17, 37], rh: [49, 37] },
    { ground: [37, 56], head: [58, 51], center: [38, 36], lh: [66, 34], rh: [39, 43] },
    { ground: [42, 56], head: [77, 38], center: [46, 34], lh: [60, 26], rh: [60, 32] },
    { ground: [37, 57], head: [61, 24], center: [39, 34], lh: [50, 18], rh: [64, 32] },
    { ground: [27, 50], head: [27, 8], center: [27, 24], lh: [13, 28], rh: [41, 28] },
  ],
  blow: { boxes: [[284, 53, 53, 65], [348, 51, 73, 68], [425, 58, 83, 61], [309, 121, 74, 73], [402, 134, 57, 56]] }, // prettier-ignore
  hurt: { boxes: [[275, 224, 67, 64], [346, 221, 73, 70], [423, 228, 83, 63], [307, 293, 73, 73], [402, 302, 53, 60]] }, // prettier-ignore
  asleep: {
    boxes: [[323, 394, 67, 66], [402, 394, 64, 69]],
    marks: { ground: [36, 56], head: [21, 53], center: [36, 38], lh: [14, 40], rh: [42, 46] },
  }, // prettier-ignore
  /** Its wings are light while it strikes. */
  animations(poses) {
    // it has no legs to sink into, and in the air nothing presses it flat: it goes down whole
    for (const pose of Object.values(poses).flatMap((animation) => animation.poses))
      Object.assign(pose, { up: (pose.up || 0) - (pose.sink || 0), sink: 0, stretch: 1 });
    show(BLOW, poses.Attack, 2, 5);
    show(BLOW, poses.Strike, 3, 6);
    show(BLOW, poses.Swing, 2, 6);
    show(BLOW, poses.Double, 2, 5);
    show(BLOW, poses.Double, 9, 12);
    show(BLOW, poses.Shoot, 3, 6);
    show(REEL, poses.Hurt, 0, 1);
    poses.Idle = { durations: [12, 10, 12, 10], poses: [0, 1, 2, 1].map((up, still) => ({ still, up })) };
    // it draws itself up, and roars down at its foe
    const risen = [7, 11, 12, 11, 10, 9, 9, 10, 10].map((up, i) => ({ still: BLOW, lean: -12 - (i % 2), up }));
    poses.RearUp.poses = [{ up: -1 }, { lean: -8, up: -2, ahead: -3 }, ...risen, { lean: -4, up: 4 }];
  },
};

/* ------------------------------------------------------------------------------------------------- Mega Swampert */

const SWAMPERT_SHINY = {
  '136,216,248': [240, 190, 246], '92,184,233': [216, 150, 226], '24,152,224': [188, 112, 202], '28,105,171': [132, 76, 158], // its skin
  '115,115,160': [142, 106, 162], '88,88,129': [108, 74, 128], '59,74,97': [78, 48, 96], '37,44,59': [48, 28, 62], // its fins and its fingers
  '250,143,107': [255, 168, 150], '248,111,65': [250, 130, 112], '208,100,34': [222, 98, 84], '132,46,4': [158, 62, 58], // its gills and its lumps
  '145,145,187': [160, 156, 176], // the shade of its belly
}; // prettier-ignore

const SWAMPERT = {
  sheet: 'mega_swampert_by_jhony_rex_dn96w99.png',
  tall: 34,
  shadowSize: 1,
  light: new Set(['120,200,248', '181,228,255', '248,248,248']), // what its fist leaves in the air
  shinyColours: ({ cells }) => new Map([...cells.entries()].map(([i, colour]) => [i, SWAMPERT_SHINY[colour]])),
  // standing, and a step with either foot
  steps: [
    [[60, 77, 43, 35], [61, 123, 44, 35], [57, 167, 45, 35], [60, 211, 43, 33], [61, 251, 41, 35]],
    [[9, 78, 41, 36], [8, 123, 44, 36], [6, 167, 46, 35], [11, 211, 38, 33], [11, 252, 40, 36]],
    [[113, 78, 41, 36], [114, 124, 41, 34], [109, 167, 44, 36], [109, 212, 46, 33], [112, 252, 40, 36]],
  ], // prettier-ignore
  loop: [0, 1, 0, 2],
  // the spot it stands on, its mouth (from behind: its forehead), its body's middle, its hands: the right one strikes
  marks: [
    { ground: [21, 31], head: [21, 21], center: [21, 20], lh: [36, 27], rh: [6, 27] },
    { ground: [19, 31], head: [28, 20], center: [21, 19], lh: [38, 27], rh: [10, 28] },
    { ground: [22, 31], head: [42, 17], center: [22, 18], lh: [41, 24], rh: [34, 31] },
    { ground: [20, 30], head: [32, 9], center: [23, 17], lh: [12, 14], rh: [36, 26] },
    { ground: [20, 31], head: [20, 6], center: [20, 16], lh: [5, 26], rh: [35, 26] },
  ],
  blow: {
    boxes: [[167, 73, 47, 46], [167, 120, 46, 46], [166, 167, 55, 37], [171, 205, 47, 40], [174, 246, 39, 44]],
    marks: [
      { ground: [19, 35], head: [26, 24], center: [20, 22], lh: [38, 6], rh: [15, 41] },
      { ground: [16, 34], head: [34, 24], center: [19, 22], lh: [39, 5], rh: [31, 38] },
      { ground: [20, 34], head: [41, 17], center: [25, 19], lh: [20, 6], rh: [51, 26] },
      { ground: [20, 36], head: [30, 6], center: [22, 20], lh: [6, 7], rh: [42, 12] },
      { ground: [22, 37], head: [24, 9], center: [23, 21], lh: [6, 23], rh: [28, 5] },
    ],
  }, // prettier-ignore
  hurt: {
    boxes: [[226, 75, 52, 37], [228, 122, 48, 38], [236, 166, 33, 38], [231, 208, 43, 37], [226, 251, 51, 35]],
    marks: [
      { ground: [26, 33], head: [25, 16], center: [25, 21], lh: [47, 23], rh: [5, 23] },
      { ground: [28, 34], head: [31, 17], center: [25, 20], lh: [43, 20], rh: [6, 25] },
      { ground: [17, 35], head: [29, 17], center: [17, 21], lh: [26, 20], rh: [8, 25] },
      { ground: [21, 34], head: [27, 5], center: [20, 18], lh: [5, 22], rh: [38, 22] },
      { ground: [25, 32], head: [25, 7], center: [25, 16], lh: [9, 22], rh: [42, 22] },
    ],
  }, // prettier-ignore
  asleep: {
    boxes: [[179, 25, 42, 26], [223, 24, 43, 27]],
    marks: { ground: [22, 21], head: [30, 20], center: [18, 13], lh: [38, 18], rh: [20, 20] },
  }, // prettier-ignore
  /** It stands still but for its walk, strikes with its fist, and breathes and roars as it is hurt: its arms flung wide, its jaws open. */
  animations(poses) {
    for (const [name, { poses: all }] of Object.entries(poses)) if (name !== 'Walk') all.forEach((pose) => (pose.still = 0));
    poses.Walk.poses = [0, 0, 1, 1, 2, 2, 3, 3].map((still, i) => ({ still, up: still % 2 && i % 2 ? 1 : 0 }));
    // (the drawing of the blow leans as far as it goes)
    show(BLOW, poses.Attack, 2, 7, { lean: 0 });
    show(BLOW, poses.Strike, 3, 6, { lean: 0 });
    show(BLOW, poses.Swing, 2, 6);
    show(BLOW, poses.Double, 2, 5, { lean: 0 });
    show(BLOW, poses.Double, 9, 12, { lean: 0 });
    show(REEL, poses.Shoot, 3, 7, { lean: 4 });
    show(REEL, poses.Hurt, 0, 0, { lean: -3 });
    show(REEL, poses.Hurt, 1, 1, { lean: -7 });
    poses.Idle = { durations: [26, 8, 26, 8], poses: [0, 1, 2, 1].map((sink) => ({ still: 0, sink })) };
    const roars = Array.from({ length: 9 }, (_, i) => ({ still: REEL, lean: -3, ahead: i % 2 }));
    poses.RearUp.poses = [{ sink: 2 }, { sink: 3, lean: -5 }, ...roars, { sink: 1 }];
  },
};

/* ------------------------------------------------------------------------------------------------- The sheets */

const MEGAS = { '0130m': GYARADOS, '0260m': SWAMPERT };
const REAR_UP = { durations: [2, 6, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2], hit: 3, ret: 7, poses: [] };

/** A drawing's pixels, 'r,g,b' by place, null where the panel shows; without the black line round it, which the bake draws again. */
function cut(sheet, [x0, y0, w, h]) {
  const cells = Array.from({ length: w * h }, (_, i) => {
    const at = ((y0 + Math.floor(i / w)) * PIXEL * sheet.width + (x0 + (i % w)) * PIXEL) * 4,
      colour = sheet.data.subarray(at, at + 3).join();
    return PANEL.has(colour) ? null : colour;
  });
  const isClear = (x, y) => x < 0 || y < 0 || x >= w || y >= h || !cells[y * w + x];
  const isLine = (colour, x, y) => colour === '0,0,0' && AROUND.some(([dx, dy]) => isClear(x + dx, y + dy));
  return { w, h, cells: cells.map((colour, i) => (isLine(colour, i % w, Math.floor(i / w)) ? null : colour)) };
}

/** How far a drawing has to be moved to lie over another: where most of their pixels are the same. */
function offset(from, onto) {
  let best = [0, 0],
    most = -1;
  for (let dy = -16; dy <= 16; dy++)
    for (let dx = -24; dx <= 24; dx++) {
      let same = 0;
      for (let y = Math.max(0, -dy); y < Math.min(from.h, onto.h - dy); y++)
        for (let x = Math.max(0, -dx); x < Math.min(from.w, onto.w - dx); x++) {
          const colour = from.cells[y * from.w + x];
          if (colour && colour !== '0,0,0' && colour === onto.cells[(y + dy) * onto.w + x + dx]) same++;
        }
      if (same > most) ((most = same), (best = [dx, dy]));
    }
  return best;
}

/** A drawing as posing.js takes it, its marks told on another one (or itself). */
function still({ shinyColours }, drawing, told, marks, isSeenFromBehind) {
  const { w, h, cells } = drawing,
    [dx, dy] = told === drawing ? [0, 0] : offset(drawing, told),
    at = ([x, y]) => ({ x: x - dx, y: y - dy }),
    { ground, ...spots } = marks,
    shiny = shinyColours(drawing, at(spots.head), isSeenFromBehind),
    looks = { normal: new Uint8Array(w * h * 4), shiny: new Uint8Array(w * h * 4) };
  cells.forEach((colour, i) => {
    if (!colour) return;
    const normal = colour.split(',').map(Number);
    looks.normal.set([...normal, 255], i * 4);
    looks.shiny.set([...(shiny.get(i) || normal), 255], i * 4);
  });
  return { w, h, looks, ground: at(ground), marks: Object.fromEntries(Object.entries(spots).map(([key, spot]) => [key, at(spot)])) };
}

/** The same seen from its other side. */
function mirrored({ w, h, looks, ground, marks }) {
  const flip = ({ x, y }) => ({ x: w - 1 - x, y }),
    turned = (px) => {
      const out = new Uint8Array(px.length);
      for (let i = 0; i < w * h; i++) out.set(px.subarray(i * 4, i * 4 + 4), (i + w - 1 - 2 * (i % w)) * 4);
      return out;
    };
  return {
    w,
    h,
    ground: flip(ground),
    looks: Object.fromEntries(Object.entries(looks).map(([look, px]) => [look, turned(px)])),
    marks: Object.fromEntries(Object.entries(marks).map(([key, spot]) => [key, flip(spot)])),
  };
}

/** Its drawings as posing.js takes them, [row][number]. */
function stillsOf(mon) {
  const sheet = readPng(path.join(__dirname, '../../docs/smash/da-them', mon.sheet));
  const asleep = mon.asleep.boxes.map((box) => still(mon, cut(sheet, box), cut(sheet, mon.asleep.boxes[0]), mon.asleep.marks, false));
  const rows = mon.marks.map((marks, row) => {
    const first = cut(sheet, mon.steps[0][row]),
      steps = mon.steps.map((boxes) => still(mon, cut(sheet, boxes[row]), first, marks, row > 2));
    const [blow, hurt] = [mon.blow, mon.hurt].map(({ boxes, marks: own }) => {
      const drawing = cut(sheet, boxes[row]);
      return still(mon, drawing, own ? drawing : first, own ? own[row] : marks, row > 2);
    });
    return [...mon.loop.map((step) => steps[step]), blow, hurt, ...asleep];
  });
  return [0, 1, 2, 3, 4, -3, -2, -1].map((row) => (row < 0 ? rows[-row].map(mirrored) : rows[row]));
}

/** A baked sheet without the line where it only goes round light. */
function unlined(baked, { width, height, data }, light) {
  for (let i = 0; i < width * height; i++) {
    if (data[i * 4 + 3] || !baked.data[i * 4 + 3]) continue;
    const beside = AROUND.map(([dx, dy]) => (i + dy * width + dx) * 4).filter((at) => data[at + 3]);
    if (beside.every((at) => light.has(data.subarray(at, at + 3).join()))) baked.data.fill(0, i * 4, i * 4 + 4);
  }
  return baked;
}

function make(dex) {
  const mon = MEGAS[dex],
    animations = battlePoses(mon.tall, mon.loop.length);
  animations.RearUp = { ...REAR_UP };
  mon.animations(animations);
  animations.Sleep = { durations: [30, 35], rows: 1, poses: [{ still: REST }, { still: REST + 1 }] };
  const anims = makeAnimations(dex, stillsOf(mon), { size: mon.tall, shadow: commonShadow(), animations });

  // posing.js writes what SpriteCollab has: baked here as the site's own sheets were, but with no dark line round the light
  const drawn = path.join(PUBLIC, 'assets/sprites', dex),
    baked = path.join(PUBLIC, 'baked2', dex),
    markers = {};
  fs.rmSync(baked, { recursive: true, force: true });
  fs.rmSync(`${baked}.pack.png`, { force: true });
  fs.mkdirSync(baked);
  for (const [name, { w, h }] of Object.entries(anims)) {
    const read = (kind) => readPng(path.join(drawn, `${name}-${kind}.png`)),
      body = read('Anim'),
      shiny = path.join(PUBLIC, 'baked2/shiny', dex, `${name}.png`);
    writePng(path.join(baked, `${name}.png`), unlined(bakeSheet(body, w, h), body, mon.light));
    writePng(shiny, unlined(readPng(shiny), body, mon.light));
    markers[name] = { offs: markerGrid(read('Offsets'), w, h), shad: markerGrid(read('Shadow'), w, h) };
  }
  fs.writeFileSync(`${baked}.json`, JSON.stringify(markers));
  fs.rmSync(drawn, { recursive: true });
  anims.Rumble = { ...anims.RearUp, copyOf: 'RearUp' };
  editJsonEntry(path.join(PUBLIC, 'assets/sprites/anims.json'), dex, (entry) => {
    entry.shadowSize = mon.shadowSize;
    entry.anims = anims;
  });
  console.log(`${dex}: ${Object.entries(anims).map(([name, { w, h, durations }]) => `${name} ${durations.length}x${w}x${h}`).join(', ')}`); // prettier-ignore
}

module.exports = { mirrored };
if (require.main === module) for (const dex of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(MEGAS)) make(dex);
