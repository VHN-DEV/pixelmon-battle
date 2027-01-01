// Mega Gyarados (0130m), Mega Swampert (0260m), Mega Sharpedo (0319m, in the Adventure's list 0319-0001) and Ultra Necrozma (0800-0003) out of
// Jhony Ryu's sheets of them (deviantart.com/jhony-rex;
// kept in docs/smash/da-them). The site's own sheets showed Gyarados with large wings, its colours the wrong way round (red, and blue when
// shiny), and a Swampert that crouched, whose fists never struck; PMD's Ultra Necrozma is brown, its wings small, where it shines white and gold.
// Mega Sharpedo had five animations of eleven, a blunt snout, and never opened its jaws, though it is all bite (Strong Jaw).
//
//   the sheets with their markers: public/baked2/<dex>, shiny: public/baked2/shiny/<dex>; the table: public/assets/sprites/anims.json
//   (Ultra Necrozma, a species of the Adventure's list: public/adventure/anims.json, and SpriteCollab's files in public/assets/sprites/<dex>)
//
// Jhony Ryu's are drawn in PMD's size, each pixel 4 x 4, in five directions (the ones facing left are mirrored): two or three drawings of it
// on its way, one of a blow, one of it being hurt, and two of it asleep. posing.js makes the animations out of them. There are no shiny ones:
// their colours here are those of the official pictures.
//
// Run from the repository root: node tools/sprites/jhony-ryu-megas.js [0130m] [0260m] [0319m] [0319-0001] [0800-0003]
const fs = require('node:fs');
const path = require('node:path');
const { readPng, writePng } = require('./png');
const { bakeSheet, markerGrid, editJsonEntry, writeJsonEntry, addToAnimData } = require('./sheets');
const { PUBLIC, makeAnimations, battlePoses, strike } = require('./posing');
const { commonShadow } = require('./showdown');

const PIXEL = 4; // (Mega Sharpedo's: 1)
const PANEL = new Set(['65,82,63', '78,99,75', '19,32,22', '68,120,67', '30,30,30', '104,104,104']); // what the drawings stand on, and its captions
const AROUND = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
/** The drawings of a direction, by number: on its way (0-3), of a blow, being hurt, and asleep, the last two the same on every row. */
const [BLOW, REEL, REST] = [4, 5, 6];
/** Those of Ultra Necrozma with its wings turned (its flaps, below): in the air, blazing, and hurt. */
const [WINGS_UP, WINGS_DOWN, FLUNG, SWEPT, LIMP] = [8, 9, 10, 11, 12];

/** Shows a drawing from one frame of an animation to another; more: what else changes in their poses. */
function show(drawing, animation, from, to, more = {}) {
  for (let i = from; i <= to; i++) Object.assign(animation.poses[i], { still: drawing }, more);
}

/** For one that floats: it has no legs to sink into, and nothing presses it flat: it goes down whole. */
function afloat(poses) {
  for (const pose of Object.values(poses).flatMap((animation) => animation.poses))
    Object.assign(pose, { up: (pose.up || 0) - (pose.sink || 0), sink: 0, stretch: 1 });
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
    afloat(poses);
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

/* ------------------------------------------------------------------------------------------------- Mega Sharpedo */

const SHARPEDO_SHINY = {
  '96,128,168': [229, 99, 188], '72,88,144': [174, 61, 163], '48,56,136': [120, 21, 128], '184,200,240': [238, 189, 221], // its skin, and its belly
  '248,240,0': [248, 243, 0], '216,176,0': [226, 196, 0], '160,104,0': [182, 124, 0], // its markings
}; // prettier-ignore

const SHARPEDO = {
  sheet: 'mega_sharpedo_sprite_by_jhony_rex_d8c5gjt.png',
  pixel: 1,
  tall: 30,
  shadowSize: 1,
  light: new Set(),
  shinyColours: ({ cells }) => new Map([...cells.entries()].map(([i, colour]) => [i, SHARPEDO_SHINY[colour]])),
  // its fins up, level and down; the ones from the side are drawn facing left
  steps: [
    [[42, 125, 31, 30], [13, 168, 27, 30, true], [9, 205, 29, 33, true], [13, 250, 27, 29, true], [11, 292, 31, 29]],
    [[8, 126, 29, 30], [48, 167, 27, 30, true], [45, 204, 29, 33, true], [49, 249, 28, 29, true], [46, 291, 33, 29]],
    [[77, 126, 29, 30], [81, 168, 27, 30, true], [80, 205, 29, 33, true], [82, 250, 28, 29, true], [82, 292, 31, 29]],
  ], // prettier-ignore
  loop: [0, 1, 2, 1],
  // the spot it swims over, its mouth (from behind: the tip of its snout), its body's middle, and its fins
  marks: [
    { ground: [15, 27], head: [15, 25], center: [15, 13], lh: [27, 13], rh: [3, 13] },
    { ground: [13, 27], head: [22, 25], center: [13, 13], lh: [23, 12], rh: [3, 18] },
    { ground: [12, 30], head: [22, 21], center: [11, 19], lh: [8, 26], rh: [10, 30] },
    { ground: [12, 27], head: [21, 10], center: [11, 14], lh: [2, 13], rh: [21, 21] },
    { ground: [15, 27], head: [15, 4], center: [15, 15], lh: [3, 17], rh: [27, 17] },
  ],
  // its jaws wide open
  blow: {
    boxes: [[2, 336, 29, 32], [39, 338, 31, 30, true], [81, 336, 29, 33, true], [125, 340, 28, 29, true], [164, 343, 31, 24]],
    marks: [
      { ground: [14, 27], head: [14, 21], center: [14, 13], lh: [26, 20], rh: [2, 20] },
      { ground: [12, 27], head: [20, 23], center: [13, 13], lh: [26, 14], rh: [3, 20] },
      { ground: [12, 30], head: [21, 21], center: [11, 19], lh: [8, 26], rh: [10, 30] },
      { ground: [12, 27], head: [23, 11], center: [12, 14], lh: [2, 13], rh: [22, 22] },
      { ground: [15, 24], head: [15, 2], center: [15, 12], lh: [3, 20], rh: [27, 20] },
    ],
  }, // prettier-ignore
  hurt: { boxes: [[2, 381, 29, 30], [39, 381, 28, 30, true], [79, 379, 29, 33, true], [124, 381, 27, 29, true], [165, 382, 31, 29]] }, // prettier-ignore
  /** It swims in the air, and bites: its jaws open on the way, and shut on the foe. */
  animations(poses) {
    poses.Bite = {
      durations: [2, 6, 1, 2, 4, 2, 2, 2, 2, 2, 2, 2],
      rush: 1,
      hit: 2,
      ret: 5,
      poses: [
        {},
        { lean: -9, ahead: -3 },
        { lean: 4, ahead: 5, up: 1 },
        { lean: 8, ahead: 8 },
        { lean: 11, ahead: 9 },
        ...[8, 6, 5, 3, 2, 1, 0].map((ahead) => ({ ahead })),
      ],
    };
    afloat(poses);
    show(BLOW, poses.Attack, 1, 3);
    show(BLOW, poses.Bite, 1, 3);
    show(BLOW, poses.Strike, 2, 4);
    show(BLOW, poses.Double, 1, 4);
    show(BLOW, poses.Double, 8, 11);
    show(BLOW, poses.Shoot, 2, 7);
    show(REEL, poses.Hurt, 0, 1);
    poses.Sleep = {
      durations: [30, 35],
      rows: 1,
      poses: [
        { still: REEL, up: -1 },
        { still: REEL, up: -2 },
      ],
    }; // (its eyes are shut)
    poses.Idle = { durations: [16, 16, 16, 16], poses: [0, 1, 1, 0].map((up, still) => ({ still, up })) };
    const roars = Array.from({ length: 9 }, (_, i) => ({ still: BLOW, lean: -8 - (i % 2), up: 2 }));
    poses.RearUp.poses = [{ up: -1 }, { lean: 5, up: -2 }, ...roars, { up: 1 }];
  },
};

/* ------------------------------------------------------------------------------------------------- Ultra Necrozma */

// its gold, and the light round it as it strikes, in the pale steel of the shiny one
const ULTRA_SHINY = {
  '255,251,102': [204, 229, 251], '240,231,117': [190, 214, 238], '255,206,36': [160, 190, 224], '255,205,34': [160, 190, 224],
  '223,185,68': [150, 177, 208], '208,160,0': [131, 160, 194], '185,153,23': [122, 149, 182], '185,139,0': [114, 141, 174],
  '113,85,0': [74, 97, 129], '99,83,29': [66, 90, 126],
}; // prettier-ignore

// Its wings on the drawings, for each direction: the joint they turn round, a line round them, and the hand their claws are. The lower ones
// (no hand) turn half as far; those with the tail behind them stay as they are, for there is nothing drawn there.
const flip = ([x, y]) => [82 - x, y]; // (from the front and the back it is the same on either side)
const across = ({ joint, around, hand }) => ({ joint: flip(joint), around: around.map(flip), hand: hand && 'lh' });
const UPPER = { joint: [30, 24], hand: 'rh', around: [[-3, 5], [12, 5], [25, 8], [27, 20], [31, 23], [31, 25], [27, 26], [24, 32], [17, 32], [7, 22], [-3, 20]] }; // prettier-ignore
const LOWER = { joint: [26, 40], around: [[8, 26], [13, 29], [20, 32], [23, 38], [27, 38], [27, 44], [16, 49], [8, 44], [4, 52], [-3, 52], [-3, 40]] }; // prettier-ignore
const ULTRA_WINGS = [
  [UPPER, across(UPPER), LOWER, across(LOWER)],
  [
    { joint: [30, 23], hand: 'rh', around: [[-3, 5], [12, 4], [25, 8], [26, 19], [31, 22], [31, 24], [27, 26], [25, 29], [18, 30], [9, 28], [7, 21], [-3, 20]] },
    { joint: [50, 21], hand: 'lh', around: [[53, 9], [54, 5], [60, 5], [71, 1], [75, 1], [75, 14], [64, 20], [57, 29], [51, 24], [48, 22], [48, 20], [52, 18]] },
    { joint: [25, 40], around: [[8, 26], [15, 29], [20, 34], [26, 38], [26, 42], [22, 42], [17, 47], [8, 44], [4, 52], [-3, 52], [-3, 40]] },
    { joint: [52, 36], around: [[55, 27], [59, 24], [64, 21], [69, 24], [75, 36], [75, 48], [68, 46], [60, 43], [51, 40], [51, 35], [56, 33]] },
  ],
  [{ joint: [32, 22], hand: 'rh', around: [[10, 1], [24, 3], [28, 4], [30, 7], [31, 11], [31, 20], [33, 22], [31, 26], [27, 28], [21, 23], [10, 14]] }],
  [
    { joint: [19, 22], hand: 'lh', around: [[-1, 3], [10, 3], [17, 6], [19, 6], [21, 10], [21, 22], [19, 22], [18, 27], [15, 27], [12, 23], [-1, 18]] },
    { joint: [42, 22], hand: 'rh', around: [[48, 9], [50, 6], [55, 7], [68, 3], [73, 4], [73, 18], [60, 27], [51, 32], [43, 27], [40, 23], [40, 21], [45, 21]] },
    { joint: [46, 38], around: [[54, 29], [60, 24], [66, 27], [74, 38], [74, 50], [66, 46], [56, 46], [45, 41], [45, 37], [54, 34]] },
  ],
  [
    { joint: [20, 22], hand: 'lh', around: [[-3, 5], [12, 5], [25, 9], [25, 15], [22, 22], [18, 23], [17, 28], [13, 28], [7, 22], [-3, 20]] },
    { ...across(UPPER), hand: 'rh' }, LOWER, across(LOWER),
  ],
]; // prettier-ignore

const ULTRA_NECROZMA = {
  sheet: 'necrozma_final_by_jhony_rex_dn96y8p.png',
  species: 'necrozmaultra', // (of the Adventure: public/adventure/species.json)
  tall: 50,
  shadowSize: 2,
  light: new Set(['99,83,29']),
  hasHalo: true, // (as it blazes)
  shinyColours: ({ cells }) => new Map([...cells.entries()].map(([i, colour]) => [i, ULTRA_SHINY[colour]])),
  // its wings up, and beating down
  steps: [
    [[11, 87, 83, 66], [15, 155, 73, 66], [25, 223, 50, 64], [23, 289, 72, 67], [11, 362, 83, 66]],
    [[103, 87, 83, 64], [107, 155, 73, 64], [117, 223, 50, 62], [115, 289, 72, 65], [103, 362, 83, 64]],
  ], // prettier-ignore
  loop: [0, 0, 1, 1],
  // the spot on the ground it floats over, its mouth (from behind: its crown), its chest, and the claws of its upper wings
  marks: [
    { ground: [41, 63], head: [41, 19], center: [41, 31], lh: [62, 14], rh: [20, 14] },
    { ground: [38, 63], head: [42, 19], center: [39, 31], lh: [55, 10], rh: [20, 13] },
    { ground: [32, 61], head: [46, 16], center: [37, 30], lh: [30, 10], rh: [27, 12] },
    { ground: [32, 64], head: [33, 14], center: [34, 31], lh: [18, 12], rh: [51, 12] },
    { ground: [41, 63], head: [41, 14], center: [42, 31], lh: [20, 14], rh: [63, 14] },
  ],
  blow: { boxes: [[201, 49, 83, 66], [288, 49, 72, 66], [371, 51, 50, 64], [226, 122, 72, 67], [318, 121, 83, 66]] }, // prettier-ignore
  hurt: { boxes: [[201, 212, 83, 67], [287, 212, 73, 66], [362, 214, 50, 64], [226, 283, 72, 67], [317, 282, 83, 67]] }, // prettier-ignore
  asleep: {
    boxes: [[317, 375, 60, 57], [248, 374, 60, 58]],
    marks: { ground: [35, 54], head: [42, 18], center: [40, 27], lh: [52, 32], rh: [24, 30] },
  }, // prettier-ignore
  wings: ULTRA_WINGS,
  // a drawing, and how far its wings are turned up on it, degrees
  flaps: [[0, 9], [2, -11], [BLOW, 24], [BLOW, -34], [REEL, -20]], // prettier-ignore
  /** It floats on a slow beat of its wings. In all it does it blazes, the line round it turned to light: its wings fly up, and come down. */
  animations(poses) {
    const beat = [WINGS_UP, 0, WINGS_DOWN, 2];
    Object.values(poses).forEach(({ poses: all }) => all.forEach((pose) => (pose.still = 0)));
    afloat(poses);
    show(BLOW, poses.Attack, 1, 7);
    show(FLUNG, poses.Attack, 1, 2);
    show(SWEPT, poses.Attack, 3, 5);
    show(BLOW, poses.Strike, 1, 7);
    show(FLUNG, poses.Strike, 2, 3);
    show(SWEPT, poses.Strike, 4, 6);
    show(BLOW, poses.Swing, 1, 7);
    show(SWEPT, poses.Swing, 3, 6);
    show(BLOW, poses.Double, 1, 14);
    for (const from of [1, 7]) (show(FLUNG, poses.Double, from, from + 1), show(SWEPT, poses.Double, from + 2, from + 5));
    show(FLUNG, poses.Shoot, 1, 2);
    show(SWEPT, poses.Shoot, 3, 6);
    show(BLOW, poses.Shoot, 7, 8);
    show(FLUNG, poses.Charge, 0, 9);
    show(REEL, poses.Hurt, 0, 0);
    show(LIMP, poses.Hurt, 1, 1);
    show(WINGS_DOWN, poses.Hop, 1, 4);
    show(WINGS_UP, poses.Hop, 5, 8);
    poses.Walk.poses.forEach((pose, i) => (pose.still = beat[i >> 1])); // one beat in the time of two steps
    poses.Idle = { durations: [12, 9, 12, 9], poses: [-1, 0, 1, 0].map((up, i) => ({ still: beat[i], up })) };
    // it rises with its head thrown back, its wings high, and hangs there trembling
    const risen = [5, 9, 11, 12, 12, 12, 12, 11, 9].map((up, i) => ({ still: FLUNG, lean: -10 - (i % 2), up }));
    poses.RearUp.poses = [{ up: -1 }, { still: SWEPT, lean: 3, up: -2 }, ...risen, { still: BLOW, up: 4 }];
    poses.Roar = {
      durations: Array(14).fill(2),
      hit: 4,
      ret: 11,
      poses: [0, -5, -9, -4, 5, 7, 6, 7, 6, 7, 6, 5, 2, 0].map((lean, i) => ({
        still: !lean ? 0 : lean < 0 ? SWEPT : i < 12 ? FLUNG : BLOW,
        lean,
        up: lean < 0 ? 1 : 2,
        ahead: i > 3 && i < 12 ? 3 + (i % 2) : 0,
      })),
    };
  },
};

/* ------------------------------------------------------------------------------------------------- The sheets */

const MEGAS = {
  '0130m': GYARADOS,
  '0260m': SWAMPERT,
  '0319m': SHARPEDO,
  '0319-0001': { ...SHARPEDO, species: 'sharpedomega' },
  '0800-0003': ULTRA_NECROZMA,
};
const REAR_UP = { durations: [2, 6, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2], hit: 3, ret: 7, poses: [] };

/**
 * A drawing's pixels, 'r,g,b' by place, null where the panel shows; without the black line round it, which the bake draws again.
 * isMirrored: drawn facing left. foot: [left, top, right, bottom] of one that is lifted off the ground. pixel: how large one is on the sheet.
 */
function cut(sheet, [x0, y0, w, h, isMirrored, foot], pixel = PIXEL) {
  const cells = Array.from({ length: w * h }, (_, i) => {
    const x = isMirrored ? w - 1 - (i % w) : i % w,
      at = ((y0 + Math.floor(i / w)) * pixel * sheet.width + (x0 + x) * pixel) * 4,
      colour = sheet.data.subarray(at, at + 3).join();
    return PANEL.has(colour) ? null : colour;
  });
  const isClear = (x, y) => x < 0 || y < 0 || x >= w || y >= h || !cells[y * w + x];
  const isLine = (colour, x, y) => colour === '0,0,0' && AROUND.some(([dx, dy]) => isClear(x + dx, y + dy));
  const bare = cells.map((colour, i) => (isLine(colour, i % w, Math.floor(i / w)) ? null : colour));
  if (foot) {
    const isFoot = (i) => bare[i] && i % w >= foot[0] && i % w <= foot[2] && Math.floor(i / w) >= foot[1] && Math.floor(i / w) <= foot[3],
      lifted = bare.map((colour, i) => (isFoot(i) ? null : colour));
    bare.forEach((colour, i) => isFoot(i) && (lifted[i - 2 * w] = colour));
    return { w, h, cells: lifted };
  }
  return { w, h, cells: bare };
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

/** Whether a place lies within a line round some of them. */
const isWithin = (around, x, y) =>
  around.reduce((isIn, [x1, y1], i) => {
    const [x2, y2] = around[(i || around.length) - 1];
    return y1 > y !== y2 > y && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1 ? !isIn : isIn;
  }, false);

/** A drawing with its wings turned up round their joints, degrees; wings and ground: as told on the first drawing. */
function flapped({ w, h, looks, ground, marks }, wings, [gx, gy], degrees, isSeenFromBehind) {
  const PAD = 24, // (room for them)
    [dx, dy] = [ground.x - gx, ground.y - gy],
    out = { w: w + 2 * PAD, h: h + 2 * PAD, looks: {}, marks: { ...marks } },
    body = looks.normal.slice(),
    layers = [];
  for (const { joint, around, hand } of wings) {
    const wing = new Uint8Array(w * h * 4),
      at = { x: joint[0] + dx, y: joint[1] + dy };
    for (let i = 0; i < w * h; i++) {
      if (!body[i * 4 + 3] || !isWithin(around, (i % w) - dx + 0.5, Math.floor(i / w) - dy + 0.5)) continue;
      wing.set(body.subarray(i * 4, i * 4 + 4), i * 4);
      body.fill(0, i * 4, i * 4 + 4);
    }
    const isLeft = around[0][0] < joint[0],
      lean = (isLeft ? degrees : -degrees) * (hand ? 1 : 0.5);
    const turned = strike({ w, h, looks: { normal: wing }, ground: at, marks: hand ? { [hand]: marks[hand] } : {} }, { lean }, 2);
    layers.push(turned.pixels.map(({ x, y, from }) => [x + at.x, y + at.y, from]));
    for (const [key, spot] of Object.entries(turned.marks)) out.marks[key] = { x: spot.x + at.x, y: spot.y + at.y };
  }
  // (seen from the front they are behind it)
  const rest = Array.from({ length: w * h }, (_, i) => [i % w, Math.floor(i / w), i]).filter(([, , i]) => body[i * 4 + 3]),
    order = isSeenFromBehind ? [rest, ...layers] : [...layers, rest];
  for (const [look, px] of Object.entries(looks)) {
    const drawn = (out.looks[look] = new Uint8Array(out.w * out.h * 4));
    for (const [x, y, from] of order.flat()) drawn.set(px.subarray(from * 4, from * 4 + 4), ((y + PAD) * out.w + x + PAD) * 4);
  }
  const padded = ({ x, y }) => ({ x: x + PAD, y: y + PAD });
  return { ...out, ground: padded(ground), marks: Object.fromEntries(Object.entries(out.marks).map(([key, spot]) => [key, padded(spot)])) };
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
  const sheet = readPng(path.join(__dirname, '../../docs/smash/da-them', mon.sheet)),
    piece = (box) => cut(sheet, box, mon.pixel),
    { boxes: beds, marks: bedMarks } = mon.asleep || { boxes: [] };
  const asleep = beds.map((box) => still(mon, piece(box), piece(beds[0]), bedMarks, false));
  const rows = mon.marks.map((marks, row) => {
    const first = piece(mon.steps[0][row]),
      steps = mon.steps.map((boxes) => still(mon, piece(boxes[row]), first, marks, row > 2));
    const [blow, hurt, ...more] = [mon.blow, mon.hurt, ...(mon.windup ? [mon.windup] : [])].map(({ boxes, marks: own }) => {
      const drawing = piece(boxes[row]);
      return still(mon, drawing, own ? drawing : first, own ? own[row] : marks, row > 2);
    });
    const drawings = [...mon.loop.map((step) => steps[step]), blow, hurt, ...asleep];
    const flaps = (mon.flaps || []).map(([number, degrees]) => flapped(drawings[number], mon.wings[row], marks.ground, degrees, row > 1));
    return [...drawings, ...flaps, ...more];
  });
  return [0, 1, 2, 3, 4, -3, -2, -1].map((row) => (row < 0 ? rows[-row].map(mirrored) : rows[row]));
}

const NEAR = Array.from({ length: 25 }, (_, i) => [(i % 5) - 2, Math.floor(i / 5) - 2]);
/** A baked sheet without the line where it only goes round light; for one with light all round it (hasHalo), where light is near at all. */
function unlined(baked, { width, height, data }, { light, hasHalo }) {
  for (let i = 0; i < width * height; i++) {
    if (data[i * 4 + 3] || !baked.data[i * 4 + 3]) continue;
    const beside = (hasHalo ? NEAR : AROUND).map(([dx, dy]) => (i + dy * width + dx) * 4).filter((at) => data[at + 3]);
    const lit = beside.filter((at) => light.has(data.subarray(at, at + 3).join()));
    if (hasHalo ? lit.length : lit.length === beside.length) baked.data.fill(0, i * 4, i * 4 + 4);
  }
  return baked;
}

function make(dex, mon = MEGAS[dex]) {
  const animations = battlePoses(mon.tall, mon.loop.length);
  animations.RearUp = { ...REAR_UP };
  mon.animations(animations);
  if (mon.asleep) animations.Sleep = { durations: [30, 35], rows: 1, poses: [{ still: REST }, { still: REST + 1 }] };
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
    writePng(path.join(baked, `${name}.png`), unlined(bakeSheet(body, w, h), body, mon));
    writePng(shiny, unlined(readPng(shiny), body, mon));
    markers[name] = { offs: markerGrid(read('Offsets'), w, h), shad: markerGrid(read('Shadow'), w, h) };
  }
  fs.writeFileSync(`${baked}.json`, JSON.stringify(markers));
  for (const [name, copyOf] of Object.entries(mon.copies || { Rumble: 'RearUp' })) anims[name] = { ...anims[copyOf], copyOf };
  if (mon.species) {
    const file = path.join(drawn, 'AnimData.xml');
    fs.writeFileSync(
      file,
      `<?xml version="1.0" ?>\n<AnimData>\n\t<ShadowSize>${mon.shadowSize}</ShadowSize>\n\t<Anims>\n\t</Anims>\n</AnimData>\n`,
    );
    for (const [name, anim] of Object.entries(anims)) addToAnimData(file, name, anim);
    writeJsonEntry(path.join(PUBLIC, 'adventure/anims.json'), dex, { shadowSize: mon.shadowSize, anims });
    const { w, h } = anims.Idle; // (its picture in the menu is cut out of that sheet)
    editJsonEntry(path.join(PUBLIC, 'adventure/species.json'), mon.species, (entry) => {
      Object.assign(entry, { idleH: h, icon: { ...entry.icon, w, h } });
    });
  } else {
    fs.rmSync(drawn, { recursive: true });
    editJsonEntry(path.join(PUBLIC, 'assets/sprites/anims.json'), dex, (entry) => {
      entry.shadowSize = mon.shadowSize;
      entry.anims = anims;
    });
  }
  console.log(`${dex}: ${Object.entries(anims).map(([name, { w, h, durations }]) => `${name} ${durations.length}x${w}x${h}`).join(', ')}`); // prettier-ignore
}

module.exports = { mirrored, make, show, BLOW, REEL }; // (make: for oldsoulja-aggron.js too)
if (require.main === module) for (const dex of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(MEGAS)) make(dex);
