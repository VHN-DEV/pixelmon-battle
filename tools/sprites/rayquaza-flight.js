// Makes what Rayquaza (0384) flies with, which its artists never drew: between moves its sheets only have it coiled up in a lump. Two
// animations in all 8 directions:
//
//   Front  what a battle draws it with live (engine patch 84-rayquaza-flight): head, neck, collar and arms alone: raised, stretched
//          out, and that with the mouth open, the collar's end on the shadow's mark; the fourth frame holds the colours of the body, by
//          PB_RQ_INK
//   Fly    a loop of it on its way, stretched out, waves running down its long body: what the player rides through the sky on in the
//          Adventure (src/adventure/ow.js, FLY_ANIM), with the rider's seat in each frame
//
// The front is the artists' own, cut out of Idle's coil and of the Attack and Shoot sheets' stretched poses; the body behind it is drawn by the
// patch's body.js along the curves of its flight.js. The Mega form's front gets the feathers of its jaws and its long arms here (MEGA_LIMBS), and
// two frames more: the sheet's last three have the places where a battle draws its strands on.
//
//   normal 0384, Altcolor 0384-0002 and Mega 0384-0001 (Front only): assets/sprites/<dex>/<Anim>-Anim / -Offsets / -Shadow.png, AnimData.xml, the animation table
//   shiny 0384 and 0384-0001: baked2/shiny/<dex>/<Anim>.png and its markers in baked2/shiny/<dex>.json
//   the seats: "rayquaza:Fly" in adventure/rideanchors.json
//
// Run from the repository root: node tools/sprites/rayquaza-flight.js   (it writes all of the above again each time)
const fs = require('node:fs');
const path = require('node:path');
const { readPng, writePng } = require('./png');
const { ROWS, blankSheet, readMarkers, markerGrid, bakeSheet, editJson, editJsonEntry, addToAnimData } = require('./sheets');

const PATCH = path.resolve(__dirname, '..', '..', 'engine/patches/84-rayquaza-flight');
const { PB_RQ_INK, PB_RQ_LIGHT, PB_RQ_FLIES, PB_RQ_LIFT, PB_RQ_VIEW, pbRqRoom, pbRqDrawBody, pbRqCurve, pbRqFrontAt, pbRqRowHeading } = new Function(
  `${['body.js', 'flight.js'].map((file) => fs.readFileSync(path.join(PATCH, file), 'utf8')).join('\n')}
  return { PB_RQ_INK, PB_RQ_LIGHT, PB_RQ_FLIES, PB_RQ_LIFT, PB_RQ_VIEW, pbRqRoom, pbRqDrawBody, pbRqCurve, pbRqFrontAt, pbRqRowHeading };`,
)();

const PUBLIC = path.resolve(__dirname, '..', '..', 'public');
const FRAMES = 16; // of Fly
const FIRST = 2; // where in its wave Fly begins: the Adventure sizes a mount by its first frames, here wide enough to be drawn 1:1
const SEAT = 14; // px of body behind the collar, where a rider sits
/** The normal sheets' colours, in the order of PB_RQ_INK. */
const NORMAL = [[0, 0, 0], [39, 135, 0], [95, 183, 39], [159, 207, 111], [215, 239, 167], [255, 247, 0], [223, 183, 0], [167, 111, 0], [215, 63, 0], [159, 0, 0], [255, 135, 95], [255, 255, 255], [183, 207, 255]];
/** The Mega form's have these too, and its strands and feathers glow in the last three (as in the anime, shiny too). */
const MEGA = [...NORMAL, [61, 56, 56], [251, 226, 126], [234, 194, 107], [246, 136, 107], [255, 216, 58], [236, 162, 24], [205, 140, 40]];

const VERSIONS = [
  { dex: '0384', table: 'assets/sprites/anims.json', anims: ['Fly', 'Front'] },
  { dex: '0384-0002', table: 'adventure/anims.json', anims: ['Front'] },
  { dex: '0384', shiny: true, anims: ['Fly', 'Front'] },
  { dex: '0384-0001', table: 'adventure/anims.json', anims: ['MegaFront'] },
  { dex: '0384-0001', shiny: true, anims: ['MegaFront'] },
];
const sheetFile = (version, anim) =>
  path.join(PUBLIC, version.shiny ? `baked2/shiny/${version.dex}/${anim}.png` : `assets/sprites/${version.dex}/${anim}-Anim.png`);

// ---------- the artists' part: head, neck, collar and arms ----------

const isIn = (x, y, x0, y0, x1, y1) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
const inkOf = new Map(MEGA.map((rgb, i) => [rgb.join(), i + 1]));

// By direction, Down to Up (the ones facing left are mirrored), in px from the drawing's corner: `keep` tells the front part from the
// rest, `at` is where the body leaves the collar. `parts` are laid over it, each `by` px from its place in its own drawing; a head is
// turned too, by `turn` degrees about its nape: the artists let it hang from the stretched neck, in flight it lies in line with it.
const ATTACK = { anim: 'Attack', w: 176, h: 144, col: 5 }, REARS = { anim: 'Shoot', w: 112, h: 120, col: 1 }, SHOOTS = { anim: 'Shoot', w: 112, h: 120, col: 4 };
const HEAD_FROM_BEHIND = { sheet: REARS, isHead: true, turn: 18, about: [42, 26], by: [41, -12], keep: (x, y) => isIn(x, y, 23, 0, 57, 27) };
const STRETCHED = {
  sheet: ATTACK,
  rows: [
    { corner: [69, 28], at: [23.5, 41], keep: (x, y) => y >= 42 || isIn(x, y, 11, 37, 20, 41) },
    {
      corner: [40, 29],
      at: [53, 55.5],
      keep: (x, y) => (x >= 54 || (x >= 50 && y >= 60)) && (x <= (y <= 49 ? 68 : 69) || isIn(x, y, 70, 51, 79, 61)),
      parts: [{ sheet: ATTACK, isHead: true, turn: -20, about: [74, 57], keep: (x, y) => x >= 76 || (x >= 71 && y <= 56 && x - 71 >= (y - 50) * 0.8) || (x >= 69 && y <= 49) || (x >= 70 && y >= 62) }],
    },
    {
      corner: [16, 18],
      at: [69, 50.5],
      keep: (x, y) => x >= (y <= 49 ? 69 : y <= 53 ? 70 : y === 54 ? 71 : 72) && (x <= 88 || isIn(x, y, 89, 39, 98, 49) || isIn(x, y, 89, 52, 94, 60)),
      parts: [{ sheet: ATTACK, isHead: true, turn: -26, about: [96, 45], keep: (x, y) => x >= 96 || (x >= 89 && y <= 38) || isIn(x, y, 94, 48, 95, 52) }],
    },
    { corner: [29, 13], at: [70, 33.5], keep: (x, y) => (x - 65) * 6 - (y - 31) * 11 >= -2 && y >= 11 && (x <= 85 || y >= 28), parts: [{ ...HEAD_FROM_BEHIND, keep: (x, y) => isIn(x, y, 23, 0, 57, 27) && !(x >= 49 && y >= 21) }] },
    { corner: [52, 17], at: [35.5, 34], keep: (x, y) => y <= 34 },
  ],
};
/** The same with the mouth wide open, as it breathes fire or a beam. */
const BREATHING = {
  sheet: ATTACK,
  rows: STRETCHED.rows.map((row, i) => ({
    ...row,
    parts: [
      [{ sheet: SHOOTS, isHead: true, by: [-38, 11], keep: (x, y) => isIn(x, y, 53, 65, 62, 75) }],
      [{ sheet: SHOOTS, isHead: true, turn: -20, about: [81, 46], by: [-7, 11], keep: (x, y) => (x >= 83 && !(x <= 86 && y >= 59)) || (y <= 44 && x >= 73 + (y - 33) * 0.6) || (x >= 79 && y >= 55 && x <= 86 && y <= 59) }],
      [{ sheet: SHOOTS, isHead: true, turn: -16, about: [89, 37], by: [7, 8], keep: (x, y) => x >= 90 || (x >= 78 && y <= 30) || (x >= 87 && y >= 40 && y <= 44) }],
      [HEAD_FROM_BEHIND],
      [],
    ][i],
  })),
};
// Idle's coil lies against the arms: those of the two directions from behind come from the stretched pose.
const RAISED = {
  sheet: { anim: 'Idle', w: 80, h: 120, col: 0 },
  rows: [
    { corner: [12, 5], at: [29, 37], keep: (x, y) => y <= 27 || isIn(x, y, 18, 28, 43, 31) || isIn(x, y, 18, 32, 42, 35) || isIn(x, y, 25, 36, 42, 36) || isIn(x, y, 38, 37, 42, 38) },
    {
      corner: [15, 4],
      at: [19.5, 37],
      keep: (x, y) => y <= 25 || isIn(x, y, 10, 26, 38, 31) || isIn(x, y, 12, 32, 40, 35) || isIn(x, y, 11, 36, 23, 38) || isIn(x, y, 32, 36, 38, 37) || isIn(x, y, 12, 39, 18, 43),
    },
    {
      corner: [13, 3],
      at: [20.5, 41],
      keep: (x, y) => y <= 25 || (y <= 32 && x >= 16) || isIn(x, y, 10, 32, 29, 36) || isIn(x, y, 10, 37, 25, 42) || (isIn(x, y, 18, 43, 29, 50) && !(y === 43 && x > 28)),
    },
    { corner: [6, 6], at: [21.5, 44], keep: (x, y) => y <= 29 || isIn(x, y, 14, 30, 26, 45) || isIn(x, y, 27, 30, 31, 33), parts: [{ sheet: ATTACK, by: [-51, 9], keep: (x, y) => isIn(x, y, 77, 25, 81, 36) || isIn(x, y, 82, 28, 94, 36) }] },
    { corner: [17, 11], at: [22.5, 42], keep: (x, y) => y <= 23 || isIn(x, y, 17, 24, 28, 43), parts: [{ sheet: ATTACK, by: [-13, 9], keep: (x, y) => y >= 21 && y <= 32 && (x <= 28 || x >= 42) }] },
  ],
};

// The Mega form, in px of its frames. Its strands are cut away, a battle draws them live from `roots` on, those of its horns, its
// own left one and right one, and from its jaws (MEGA_LIMBS). Where one lay across an arm or the neck, `mends` fills the gap.
const isStrand = (ink) => ink >= PB_RQ_INK.cream;
const mend = (isKept, ink, mends) => (isKept ? !isStrand(ink) || (mends ? PB_RQ_INK.mid : false) : false);
const MEGA_ATTACK = { dex: '0384-0001', anim: 'Attack', w: 176, h: 144, col: 5 }, MEGA_IDLE = { dex: '0384-0001', anim: 'Idle', w: 144, h: 136, col: 2 }, MEGA_SHOOTS = { dex: '0384-0001', anim: 'Shoot', w: 120, h: 136, col: 4 };
const MEGA_STRETCHED = {
  sheet: MEGA_ATTACK,
  rows: [
    {
      at: [90, 66],
      keep: (x, y, ink) => (isStrand(ink) && y >= 92 ? true : mend(y >= 66 && (y >= 79 || isIn(x, y, 81, 66, 98, 78)), ink, isIn(x, y, 73, 85, 76, 91) || isIn(x, y, 102, 86, 105, 90))),
      roots: [[103, 79], [76, 79]],
    },
    {
      at: [93, 83],
      keep: (x, y, ink) => mend((x >= 95 && x <= 112 && y >= 78 && y <= 90) || isIn(x, y, 90, 70, 108, 80) || isIn(x, y, 91, 90, 99, 102) || isIn(x, y, 109, 89, 114, 94), ink, isIn(x, y, 92, 86, 98, 92)),
      parts: [{ sheet: MEGA_ATTACK, isHead: true, turn: -12, about: [110, 84], keep: (x, y, ink) => (isStrand(ink) ? x >= 108 && y >= 94 : x >= 111 && !isIn(x, y, 109, 89, 114, 94)), roots: [[127, 70], [110, 74]] }],
    },
    {
      at: [86, 64],
      keep: (x, y, ink) => mend((x >= 87 && x <= 112 && y >= 57 && y <= 67) || isIn(x, y, 81, 54, 99, 62) || isIn(x, y, 88, 68, 108, 82), ink, false),
      parts: [{ sheet: MEGA_ATTACK, isHead: true, turn: -26, about: [109, 61], keep: (x, y, ink) => (isStrand(ink) ? x >= 108 && y >= 66 : x >= 110 || (y <= 56 && x >= 101)), roots: [[107, 43], [103, 47]] }],
    },
    {
      at: [100, 46],
      keep: (x, y, ink) => mend((x >= 90 && y >= 28 && y <= 44 && x <= 113) || (x >= 98 && y >= 32 && y <= 46 && x <= 113) || isIn(x, y, 104, 24, 113, 50) || isIn(x, y, 108, 40, 123, 50), ink, false),
      // (the head as it waits: that of the stretched pose is hardly seen)
      parts: [{ sheet: MEGA_IDLE, isHead: true, turn: -30, about: [86, 29], by: [26, 0], keep: (x, y, ink) => !isStrand(ink) && (y <= 23 || (x >= 84 && y <= 31) || (x >= 95 && y <= 46)), roots: [[80, 15], [98, 17]] }],
    },
    {
      at: [88.5, 51],
      keep: (x, y, ink) => (isStrand(ink) && y >= 24 && y <= 32 && (x <= 81 || x >= 95) ? x >= 71 && x <= 104 : mend(y <= 51, ink, (isIn(x, y, 74, 41, 78, 47) || isIn(x, y, 97, 41, 99, 47)))),
      roots: [[77, 17], [99, 17]],
    },
  ],
};
const MEGA_BREATHING = {
  sheet: MEGA_ATTACK,
  rows: [
    {
      ...MEGA_STRETCHED.rows[0],
      keep: (x, y, ink) => y <= 83 && x >= 81 && x <= 98 && MEGA_STRETCHED.rows[0].keep(x, y, ink),
      parts: [{ sheet: MEGA_SHOOTS, isHead: true, by: [28, 25], keep: (x, y, ink) => (isStrand(ink) ? y >= 72 && (x <= 48 || x >= 75) : y >= 57 || isIn(x, y, 46, 48, 55, 57) || (y >= 49 && x - 70 >= (59 - y) * 0.75 && x <= 80)), roots: [[78, 49], [48, 49]] }],
    },
    {
      ...MEGA_STRETCHED.rows[1],
      parts: [{ sheet: MEGA_SHOOTS, isHead: true, turn: -12, about: [84, 56], by: [26, 28], keep: (x, y, ink) => (isStrand(ink) ? x >= 79 && y >= 60 && x <= 90 : x >= 85 || (x >= 80 && y <= 51) || (x >= 81 && y >= 62)), roots: [[97, 39], [79, 43]] }],
    },
    {
      ...MEGA_STRETCHED.rows[2],
      parts: [{ sheet: MEGA_SHOOTS, isHead: true, turn: -18, about: [88, 43], by: [21, 18], keep: (x, y, ink) => (isStrand(ink) ? x >= 89 && y >= 48 : (x >= 90 && !isIn(x, y, 84, 55, 93, 60)) || (y <= 38 && x >= 83)), roots: [[88, 26], [84, 33]] }],
    },
    MEGA_STRETCHED.rows[3],
    MEGA_STRETCHED.rows[4],
  ],
};
const MEGA_RAISED = {
  sheet: MEGA_IDLE,
  rows: [
    {
      at: [72, 65],
      keep: (x, y, ink) => (isStrand(ink) ? isIn(x, y, 50, 44, 92, 57) && !(y >= 52 && x >= 88) && !(y >= 53 && x <= 54) : (y <= 52 || (y <= 61 && x >= 54 + (y - 53) * 1.15 && x <= 90)) || isIn(x, y, 68, 53, 77, 66)),
      parts: [
        { sheet: MEGA_SHOOTS, by: [14, -3], keep: (x, y, ink) => !isStrand(ink) && isIn(x, y, 39, 63, 47, 71) },
        { sheet: MEGA_SHOOTS, by: [8, -3], keep: (x, y, ink) => !isStrand(ink) && isIn(x, y, 75, 63, 84, 71) },
      ],
      roots: [[84, 22], [58, 22]],
    },
    {
      at: [74, 35],
      keep: (x, y, ink) => (isStrand(ink) ? isIn(x, y, 82, 44, 92, 56) : (y <= 34 && x >= 65) || (x >= 81 && y <= 62 && !(x < 86 && y > 53)) || isIn(x, y, 65, 35, 70, 50)),
      roots: [[98, 21], [81, 26]],
    },
    {
      at: [74, 33],
      keep: (x, y, ink) => (isStrand(ink) && isIn(x, y, 93, 44, 107, 56) ? true : mend((y <= 31 && x >= 64) || (y <= 37 && x >= 75) || (x >= 87 && y <= 54) || isIn(x, y, 75, 33, 81, 48), ink, isIn(x, y, 72, 25, 82, 46))),
      roots: [[90, 17], [87, 22]],
    },
    {
      at: [74, 36],
      keep: (x, y, ink) => (isStrand(ink) && isIn(x, y, 96, 36, 109, 46) ? true : mend((y <= 35 && x >= 65) || (x >= 80 && y <= 46 && !(y >= 45 && x <= 86)), ink, isIn(x, y, 73, 27, 92, 35))),
      roots: [[80, 15], [98, 17]],
    },
    { at: [72.5, 47], keep: (x, y, ink) => mend(y <= 47, ink, false), roots: [[58, 20], [87, 20]] },
  ],
};

/**
 * What the front of the Mega form has in the anime and its sheets only hint at, drawn anew in px from its collar, by direction: along the rear of
 * each jaw a row of golden feathers, and long thin arms, bent at the elbow, with three white claws. drop: what
 * of the sheet makes room; feathers: `from` the corner where the jaw's strand begins `to` near the jaw's tip, their points on a bow through
 * `tips`, the longest first, `green` px of jaw before them; arms: shoulder, elbow, wrist, tip of the middle claw, `isNear`: over the rest, not
 * under it. With `middle` there is another of each on the other side of that x, and `mirror` is the box of a horn that is whole, for the
 * other. First comes the jaw on its own right, which seen from the side is the nearer one.
 */
const isBeside = (x, y, middle, x0, y0, x1, y1) => isIn(Math.abs(x - middle), y, x0, y0, x1, y1);
const MEGA_LIMBS_STRETCHED = [
  {
    middle: -1,
    drop: (x, y) => isBeside(x, y, -1, 6, 10, 30, 12) || isBeside(x, y, -1, 6, 13, 11, 13) || isBeside(x, y, -1, 6, 14, 10, 14) || isBeside(x, y, -1, 6, 15, 9, 15) || isBeside(x, y, -1, 13, 18, 30, 25) || isIn(x, y, 6, 13, 20, 19),
    mirror: [-30, 13, -8, 19],
    feathers: [{ from: [-13, 28], to: [-13, 43], tips: [[-25, 23], [-24, 35], [-17, 46]], count: 5 }],
    arms: [{ joints: [[-7, 11], [-16, 7], [-25, 11], [-29, 17]] }],
  },
  {
    drop: (x, y) => (y >= 4 && x <= 4) || (y >= 6 && x <= 8) || isIn(x, y, 16, 8, 21, 12),
    feathers: [
      { from: [21, 11], to: [32, 22], tips: [[11, 9], [13, 23], [27, 26]], count: 5 },
      { from: [43, 11], to: [45, 17], tips: [[50, 5], [52, 11], [49, 18]], count: 4 },
    ],
    arms: [{ joints: [[4, 2], [-4, 8], [-1, 17], [2, 23]], isNear: true }, { joints: [[10, -6], [17, -12], [30, -13], [37, -8]] }],
  },
  {
    drop: (x, y) => y >= 4 && x <= 22,
    feathers: [{ from: [28, 3], to: [42, 6], tips: [[18, 6], [26, 15], [38, 11]], count: 5 }],
    arms: [{ joints: [[5, 2], [1, 10], [9, 16], [15, 18]], isNear: true }, { joints: [[10, 2], [9, 8], [16, 11], [21, 12]] }],
  },
  {
    drop: (x, y) => (y >= -2 && x >= 7) || (y >= -5 && x >= 17) || (y >= -12 && x >= 20),
    feathers: [{ from: [17, -17], to: [32, -18], tips: [[11, -9], [21, -5], [34, -11]], count: 5 }],
    arms: [{ joints: [[7, -3], [13, 4], [22, 1], [27, -3]], isNear: true }, { joints: [[0, -10], [-9, -15], [-9, -24], [-6, -29]] }],
  },
  {
    middle: -2,
    drop: (x, y) => isBeside(x, y, -2, 7, -13, 30, -4) || isBeside(x, y, -2, 8, -3, 30, 3),
    feathers: [{ from: [8, -19], to: [11, -27], tips: [[16, -13], [22, -18], [20, -28]], count: 4 }],
    arms: [{ joints: [[-9, -7], [-17, -2], [-26, -6], [-30, -11]] }],
  },
];
const MEGA_LIMBS = {
  stretched: MEGA_LIMBS_STRETCHED,
  breathing: [
    {
      ...MEGA_LIMBS_STRETCHED[0],
      drop: (x, y) => isBeside(x, y, -1, 6, 11, 8, 13) || isBeside(x, y, -1, 6, 16, 7, 17) || isBeside(x, y, -1, 6, 18, 6, 18) || isBeside(x, y, -1, 10, 20, 30, 25) || isBeside(x, y, -1, 13, 26, 30, 30) || isIn(x, y, 6, 7, 20, 19),
      mirror: [-30, 7, -8, 19],
      feathers: [{ from: [-16, 32], to: [-14, 45], tips: [[-28, 27], [-28, 39], [-19, 49]], count: 5 }],
    },
    {
      ...MEGA_LIMBS_STRETCHED[1],
      drop: (x, y) => (y >= 4 && x <= 4) || (y >= 6 && x <= 8),
      feathers: [
        { from: [17, 7], to: [27, 16], tips: [[7, 4], [8, 18], [22, 21]], count: 5 },
        { from: [40, 8], to: [43, 14], tips: [[47, 2], [49, 8], [47, 15]], count: 4 },
      ],
    },
    { ...MEGA_LIMBS_STRETCHED[2], feathers: [{ from: [29, 3], to: [41, 7], tips: [[19, 6], [26, 15], [38, 12]], count: 5 }] },
    MEGA_LIMBS_STRETCHED[3],
    MEGA_LIMBS_STRETCHED[4],
  ],
  raised: [
    {
      middle: -1,
      drop: (x, y) => isBeside(x, y, -1, 9, -4, 30, 4) || isIn(x, y, 5, -2, 8, 1),
      feathers: [{ from: [-15, -20], to: [-16, -8], tips: [[-28, -25], [-28, -13], [-19, -4]], count: 5 }],
      arms: [{ joints: [[-6, -4], [-16, -3], [-20, 5], [-18, 12]] }],
    },
    {
      drop: (x, y) => (x <= 0 && y >= -6) || (x <= 1 && y >= -3) || isIn(x, y, 5, 16, 9, 18),
      feathers: [
        { from: [13, 10], to: [21, 20], tips: [[3, 7], [4, 21], [17, 25]], count: 5 },
        { from: [34, 12], to: [35, 20], tips: [[41, 6], [43, 13], [40, 21]], count: 4 },
      ],
      arms: [{ joints: [[1, -5], [-8, -1], [-7, 8], [-3, 14]], isNear: true }],
    },
    {
      drop: (x, y) => (y >= 1 && x <= 5) || (y >= 5 && x <= 12),
      feathers: [{ from: [23, 11], to: [31, 19], tips: [[13, 11], [16, 23], [27, 24]], count: 5 }],
      arms: [{ joints: [[4, 1], [0, 9], [7, 15], [13, 17]], isNear: true }, { joints: [[9, 2], [9, 7], [15, 9], [19, 9]] }],
    },
    {
      drop: (x, y) => y >= -1 && x >= 5 && x <= 20,
      feathers: [{ from: [24, 1], to: [34, 5], tips: [[16, 6], [22, 15], [33, 12]], count: 5 }],
      arms: [{ joints: [[9, -3], [10, 5], [16, 12], [21, 15]], isNear: true }],
    },
    {
      middle: -1,
      drop: (x, y) => isBeside(x, y, -1, 8, -14, 30, 3),
      feathers: [{ from: [7, -20], to: [7, -11], tips: [[22, -21], [22, -12], [13, -7]], count: 4, green: 4 }],
      arms: [{ joints: [[-8, -10], [-16, -5], [-21, 2], [-21, 9]] }],
    },
  ],
};

/** The drawing's corner in a sheet's direction: [0, 0] but in Attack, where the cuts are counted from STRETCHED's. */
const cornerOf = (sheet, row) => (sheet === ATTACK ? STRETCHED.rows[row].corner : [0, 0]);

/** The inks of the kept pixels of one direction, by "x,y" from the drawing's corner. */
function cutOut(sheet, row, [cx, cy], keep) {
  const img = (sheet.img ||= readPng(sheetFile({ dex: sheet.dex || '0384' }, sheet.anim))), pixels = new Map();
  for (let y = cy; y < sheet.h; y++)
    for (let x = cx; x < sheet.w; x++) {
      const o = ((row * sheet.h + y) * img.width + sheet.col * sheet.w + x) * 4;
      if (!img.data[o + 3]) continue;
      const ink = inkOf.get(img.data.subarray(o, o + 3).join()), kept = keep(x - cx, y - cy, ink); // (or another ink in its place)
      if (kept) pixels.set(`${x - cx},${y - cy}`, kept === true ? ink : kept);
    }
  return pixels;
}

const turnAbout = ([x, y], [cx, cy], deg) => {
  const cos = Math.cos((deg * Math.PI) / 180), sin = Math.sin((deg * Math.PI) / 180);
  return [cx + (x - cx) * cos - (y - cy) * sin, cy + (x - cx) * sin + (y - cy) * cos];
};

/** Pixels turned about a point as pixel art: drawn 8 times as large with smooth edges (Scale2x three times), then each new pixel's middle looked up. */
function turned(pixels, about, deg) {
  const SIZE = 160, out = new Map();
  let big = new Uint8Array(SIZE * SIZE), size = SIZE;
  for (const [key, ink] of pixels) {
    const [x, y] = key.split(',').map(Number);
    big[y * SIZE + x] = ink;
  }
  for (; size < 8 * SIZE; size *= 2) {
    const next = new Uint8Array(size * size * 4), at = (x, y) => (x < 0 || y < 0 || x >= size || y >= size ? 0 : big[y * size + x]);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const ink = at(x, y), up = at(x, y - 1), right = at(x + 1, y), left = at(x - 1, y), down = at(x, y + 1), o = y * 4 * size + x * 2;
        next[o] = left === up && left !== down && up !== right ? up : ink;
        next[o + 1] = up === right && up !== left && right !== down ? right : ink;
        next[o + 2 * size] = down === left && down !== right && left !== up ? left : ink;
        next[o + 2 * size + 1] = right === down && right !== up && down !== left ? down : ink;
      }
    big = next;
  }
  for (let y = -SIZE; y < SIZE; y++)
    for (let x = -SIZE; x < SIZE; x++) {
      const [u, v] = turnAbout([x, y], about, -deg).map((c) => Math.floor((c + 0.5) * 8)), ink = u >= 0 && v >= 0 && u < size && v < size && big[v * size + u];
      if (ink) out.set(`${x},${y}`, ink);
    }
  return out;
}

const marksOf = (sheet, row) => readMarkers((sheet.offsets ||= readPng(path.join(PUBLIC, `assets/sprites/${sheet.dex || '0384'}/${sheet.anim}-Offsets.png`))), sheet.w, sheet.h, sheet.col, row);

const ROOT_MARKS = ['head', 'center', 'lh', 'rh']; // what flight.js (pbRqRoots) finds them by

const isGolden = (ink) => ink >= PB_RQ_INK.cream; // a feather or a strand, both shine during a move: flight.js draws their line and their light
const BESIDE = [[1, 0], [-1, 0], [0, 1], [0, -1]];
/** A black line round everything but the feathers. */
function outline(pixels) {
  for (const [key, ink] of [...pixels])
    if (ink !== PB_RQ_INK.line && !isGolden(ink))
      for (const [dx, dy] of BESIDE) {
        const [x, y] = key.split(','), beside = `${+x + dx},${+y + dy}`;
        if (!pixels.has(beside)) pixels.set(beside, PB_RQ_INK.line);
      }
}

const between = ([ax, ay], [bx, by], t) => [ax + (bx - ax) * t, ay + (by - ay) * t];
/** How far along a stretch of l px a point is, 0 to 1, how far from it, and how far on its lit side. */
function besideStretch(x, y, [ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (l * l))), ox = x - ax - dx * t, oy = y - ay - dy * t;
  return { t, l, off: Math.hypot(ox, oy), lit: ox * PB_RQ_LIGHT.x + oy * PB_RQ_LIGHT.y };
}

/** The feathers along the rear of a jaw, where nothing else is. */
function drawFeathers(pixels, { from, to, tips: [first, bow, last], count, green = 0 }) {
  const { cream, gleam, ochre, mid, light } = PB_RQ_INK, edges = [from];
  const tips = Array.from({ length: count }, (_, i) => between(between(first, bow, i / (count - 1)), between(bow, last, i / (count - 1)), i / (count - 1)));
  tips.forEach((tip, i) => edges.push(tip, i < count - 1 ? between(between(from, to, (i + 1) / count), between(tip, tips[i + 1], 0.6), 0.66) : to)); // (each cut a third as deep as they are long)
  const isInside = (x, y) => edges.reduce((inside, [ax, ay], i) => {
    const [bx, by] = edges[(i + 1) % edges.length];
    return ay > y !== by > y && x < ax + ((bx - ax) * (y - ay)) / (by - ay) ? !inside : inside;
  }, false);
  const xs = edges.map(([x]) => x), ys = edges.map(([, y]) => y);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys) + 1; y++)
    for (let x = Math.floor(Math.min(...xs)); x <= Math.max(...xs) + 1; x++) {
      const quills = tips.map((tip, i) => besideStretch(x, y, between(from, to, (i + 0.35) / count), tip)), i = quills.reduce((best, { off }, i) => (off < quills[best].off ? i : best), 0);
      const { t, off, lit, l } = quills[i];
      if ((!isInside(x, y) && off > 0.5) || pixels.has(`${x},${y}`)) continue;
      const isRim = quills[i + 1] && quills[i + 1].off - off < 1; // where the next one begins
      pixels.set(`${x},${y}`, t * l < green ? (lit > 0 ? light : mid) : isRim ? ochre : i === 0 || t > 0.6 ? gleam : cream);
    }
}

/** A long thin arm: its pixels and the line round them. */
function drawArm([shoulder, elbow, wrist, claw]) {
  const { dark, mid, light, white, ice } = PB_RQ_INK, arm = new Map(), palm = between(wrist, claw, 0.4);
  const stroke = (a, b, ra, rb, inkAt) => {
    for (let y = Math.floor(Math.min(a[1], b[1]) - 4); y <= Math.max(a[1], b[1]) + 4; y++)
      for (let x = Math.floor(Math.min(a[0], b[0]) - 4); x <= Math.max(a[0], b[0]) + 4; x++) {
        const at = besideStretch(x, y, a, b);
        if (at.off <= ra + (rb - ra) * at.t) arm.set(`${x},${y}`, inkAt(at));
      }
  };
  const skin = ({ lit }) => (lit > 0.6 ? light : lit > -0.8 ? mid : dark);
  for (const turn of [-42, 42, 0]) stroke(palm, turnAbout(turn ? between(palm, claw, 0.92) : claw, palm, turn), 0.75, 0.5, ({ t }) => (t > 0.75 ? ice : white));
  stroke(shoulder, elbow, 1.4, 1.2, skin);
  stroke(elbow, wrist, 1.3, 2, skin);
  stroke(palm, palm, 2.4, 2.4, skin);
  outline(arm);
  return arm;
}

/** Gives a front its feathers and arms; returns where the strands of its jaws begin and where its hands are. */
function addLimbs(pixels, { middle, drop, mirror, feathers, arms }) {
  const other = ([x, y]) => [2 * middle - x, y];
  if (middle !== undefined) {
    feathers = [...feathers, ...feathers.map((row) => ({ ...row, from: other(row.from), to: other(row.to), tips: row.tips.map(other) }))];
    arms = [...arms, ...arms.map(({ joints }) => ({ joints: joints.map(other) }))];
  }
  for (const [key, ink] of [...pixels]) if (isGolden(ink) || drop(...key.split(',').map(Number))) pixels.delete(key);
  if (mirror) for (const [key, ink] of [...pixels]) if (isIn(...key.split(',').map(Number), ...mirror)) pixels.set(other(key.split(',').map(Number)).join(), ink);
  for (const [key, ink] of [...pixels]) { // the lines round what is gone
    const [x, y] = key.split(',').map(Number);
    if (ink === PB_RQ_INK.line && !BESIDE.some(([dx, dy]) => (pixels.get(`${x + dx},${y + dy}`) || 1) !== PB_RQ_INK.line)) pixels.delete(key);
  }
  for (const row of feathers) drawFeathers(pixels, row);
  outline(pixels);
  for (const { joints, isNear } of arms) for (const [key, ink] of drawArm(joints)) if (isNear || !pixels.has(key)) pixels.set(key, ink);
  return { jaws: feathers.map(({ from }) => from), hands: arms.map(({ joints }) => joints[2]) };
}

/** One direction's front part: its pixels [x, y, ink] from where the body leaves it, the sheet's own marks of it (hands, head...), and its roots. */
function frontPart(source, row) {
  let { corner = [0, 0], at, keep, parts = [], roots = [] } = source.rows[row];
  const [cx, cy] = at.map(Math.round), fromCollar = ([x, y]) => [x - cx, y - cy];
  const pixels = cutOut(source.sheet, row, corner, keep), marks = marksOf(source.sheet, row);
  for (const name in marks) marks[name] = [marks[name].x - corner[0], marks[name].y - corner[1]];
  for (const { sheet, isHead, turn = 0, about = [0, 0], by = [0, 0], keep, roots: own } of parts) {
    const from = cornerOf(sheet, row), cut = cutOut(sheet, row, from, keep);
    for (const [key, ink] of turn ? turned(cut, about, turn) : cut) pixels.set(key.split(',').map((v, i) => +v + by[i]).join(), ink);
    const { head } = marksOf(sheet, row);
    if (isHead) marks.head = turnAbout([head.x - from[0], head.y - from[1]], about, turn).map((v, i) => Math.round(v) + by[i]);
    if (own) roots = own.map((root) => turnAbout(root, about, turn).map((v, i) => Math.round(v) + by[i]));
  }
  const front = new Map([...pixels].map(([key, ink]) => [fromCollar(key.split(',')).join(), ink]));
  for (const name in marks) marks[name] = fromCollar(marks[name]);
  roots = roots.map(fromCollar);
  if (source.limbs) {
    const { jaws: [right, left], hands } = addLimbs(front, source.limbs[row]), names = ['lh', 'rh'], heading = pbRqRowHeading(row);
    roots.push(left || [right[0] + Math.round(7 * Math.sin(heading)), right[1] - Math.round(7 * PB_RQ_VIEW.flat * Math.cos(heading))], right); // (the farther jaw hides behind the nearer)
    const apart = (name, hand) => (hands[hand] ? Math.hypot(marks[name][0] - hands[hand][0], marks[name][1] - hands[hand][1]) : 0);
    if (apart('lh', 0) + apart('rh', 1) > apart('rh', 0) + apart('lh', 1)) names.reverse(); // (which hand the sheets call the left one differs)
    hands.forEach((hand, i) => (marks[names[i]] = hand.map(Math.round)));
  }
  outline(front); // where something else lay against it
  return {
    pixels: [...front].map(([key, ink]) => [...key.split(',').map(Number), ink]),
    marks: ['head', 'lh', 'rh', 'center'].map((name) => [name, ...marks[name]]),
    roots: roots.map((root, i) => [ROOT_MARKS[i], ...root]),
  };
}

/** The front part in all 8 directions, from Down on. */
const fronts = (source) =>
  Array.from({ length: ROWS }, (_, row) => {
    if (row < 5) return frontPart(source, row);
    const { pixels, marks, roots } = frontPart(source, ROWS - row), other = { lh: 'rh', rh: 'lh' }, otherRoot = { ...other, head: 'center', center: 'head' };
    const mirrored = (all, others) => all.map(([mark, x, y]) => [others[mark] || mark, -x, y]);
    return { pixels: pixels.map(([x, y, ink]) => [-x, y, ink]), marks: mirrored(marks, other), roots: mirrored(roots, otherRoot) };
  });

// ---------- the frames ----------

const ROOM = 256; // the picture a frame is drawn in, before it is cut to the size all frames need
const FRONTS = [fronts(RAISED), fronts(STRETCHED), fronts(BREATHING)];
const MEGA_FRONTS = [
  fronts({ ...MEGA_RAISED, limbs: MEGA_LIMBS.raised }),
  fronts({ ...MEGA_STRETCHED, limbs: MEGA_LIMBS.stretched }),
  fronts({ ...MEGA_BREATHING, limbs: MEGA_LIMBS.breathing }),
];

/** One moment of its flight: its inks (ROOM x ROOM, the body's middle at the centre), its marks and where a rider sits. */
function drawFrame(row, phase) {
  const room = pbRqRoom(ROOM, ROOM), heading = pbRqRowHeading(row), { cx, cy, place } = pbRqFrontAt(row, heading, 1, phase);
  const curve = pbRqCurve(ROOM / 2 + cx, ROOM / 2 + cy, () => heading, () => 1, phase);
  pbRqDrawBody(room, curve);
  const { pixels, marks } = FRONTS[1][row], seat = { x: Math.round(curve[SEAT].x), y: Math.round(curve[SEAT].y) };
  if (row === 2 || row === 6) while (room.inks[(seat.y - 1) * ROOM + seat.x]) seat.y--; // (seen from the side: on top of the back)
  for (const [x, y, ink] of pixels) {
    const [dx, dy] = place(x, y);
    room.inks[(ROOM / 2 + dy) * ROOM + ROOM / 2 + dx] = ink;
  }
  return { inks: room.inks, marks: marks.map(([mark, x, y]) => [mark, ...place(x, y).map((v) => v + ROOM / 2)]), seat };
}

// ---------- the sheets ----------

const MARK_COLOURS = { center: [0, 255, 0], lh: [255, 0, 0], rh: [0, 0, 255], head: [0, 0, 0] };

/** Each ink's colour in a version of the species: that of the same pixels of its sheet as in the normal one. */
function paletteOf(version) {
  const isMega = version.dex === '0384-0001', colours = isMega ? MEGA : NORMAL, palette = colours.map((rgb) => [...rgb, 255]);
  for (const { sheet } of [STRETCHED, RAISED]) {
    const normal = readPng(sheetFile({ dex: isMega ? version.dex : '0384' }, sheet.anim)).data, own = readPng(sheetFile(version, sheet.anim)).data;
    const missing = new Map(colours.map(([r, g, b], i) => [(r << 16) | (g << 8) | b, i]));
    for (let o = 0; o < normal.length && missing.size; o += 4) {
      const rgb = (normal[o] << 16) | (normal[o + 1] << 8) | normal[o + 2];
      if (!normal[o + 3] || !missing.has(rgb)) continue;
      palette[missing.get(rgb)] = [...own.subarray(o, o + 4)];
      missing.delete(rgb);
    }
  }
  return palette;
}

/** A sheet's inks and markers. frames: [row][col], each { inks, marks } round the middle of a ROOM; shade(x, y): whether the shadow marks it. */
function layOut(frames, w, h, above, shade) {
  const cols = frames[0].length, sheet = new Uint8Array(w * cols * h * ROWS), offsets = blankSheet(w * cols, h * ROWS), shadow = blankSheet(w * cols, h * ROWS);
  frames.forEach((line, row) =>
    line.forEach(({ inks, marks }, col) => {
      const at = (x, y) => (row * h + y) * w * cols + col * w + x, left = ROOM / 2 - w / 2, top = ROOM / 2 - above;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          sheet[at(x, y)] = inks[(y + top) * ROOM + x + left];
          if (shade(x - w / 2, y - above)) shadow.data.set([0, 255, 0, 255], at(x, y) * 4);
        }
      for (const [mark, x, y] of marks) offsets.data.set([...MARK_COLOURS[mark], 255], at(x - left, y - top) * 4);
    }),
  );
  return { w, h, cols, sheet, offsets, shadow };
}

/** The Fly sheet: all frames cut to one size, with the shadow's centre in the same place of each. seats: [row][col], in px of the frame. */
function drawFly() {
  const frames = Array.from({ length: ROWS }, (_, row) => Array.from({ length: FRAMES }, (__, col) => drawFrame(row, (2 * Math.PI * (col + FIRST)) / FRAMES)));
  let half = 0, above = 0, below = PB_RQ_LIFT + 8;
  for (const { inks } of frames.flat())
    inks.forEach((ink, i) => {
      if (!ink) return;
      half = Math.max(half, Math.abs((i % ROOM) - ROOM / 2) + 2);
      above = Math.max(above, ROOM / 2 - Math.floor(i / ROOM) + 2), below = Math.max(below, Math.floor(i / ROOM) - ROOM / 2 + 3);
    });
  const w = Math.ceil(half / 4) * 8, seats = frames.map((line) => line.map(({ seat: { x, y } }) => [x - ROOM / 2 + w / 2, y - ROOM / 2 + above]));
  return { ...layOut(frames, w, Math.ceil((above + below) / 8) * 8, above, (x, y) => Math.hypot(x / 12, (y - PB_RQ_LIFT) / 6) <= 1), seats };
}

/** Writes the seats into the Adventure's list of them: [x, y, x0, x1], x0 to x1 the stretch of back; facing the viewer, the front lies over the rider. */
function writeSeats({ w, h, cols, seats }) {
  const file = path.join(PUBLIC, 'adventure/rideanchors.json'), text = fs.readFileSync(file, 'utf8');
  const rows = Object.fromEntries([0, 2, 4, 6].map((row) => [row, seats[row].map(([x, y]) => [x, y, x - 4, x + 4, ...(row ? [] : [y, 0, w - 1])])]));
  const entry = { status: 'fixed', kind: 'air', anim: 'Fly', w, h, frames: cols, faces: { down: 0, right: 2, up: 4, left: 6 }, note: 'made by tools/sprites/rayquaza-flight.js', rows };
  const own = text.replace(/ *"rayquaza:Fly": .*\r?\n/, ''), next = '    "rayquaza:Walk": ';
  if (own.split(next).length !== 2) throw new Error(`${file}: "rayquaza:Walk" not found once`);
  fs.writeFileSync(file, own.replace(next, `    "rayquaza:Fly": ${JSON.stringify(entry)},${text.includes('\r\n') ? '\r\n' : '\n'}${next}`));
}

/** The Front sheet: the three fronts, and the palette; for the Mega form that frame and the two after it have the roots of each front's strands as marks. */
function drawFronts(fronts, w, h, above) {
  const cols = fronts[0][0].roots.length ? 6 : 4;
  const frames = Array.from({ length: ROWS }, (_, row) =>
    Array.from({ length: cols }, (__, frame) => {
      const inks = new Uint8Array(ROOM * ROOM), { pixels, marks } = fronts[frame]?.[row] || { pixels: [], marks: fronts[frame - 3][row].roots };
      for (const [x, y, ink] of pixels) inks[(ROOM / 2 + y) * ROOM + ROOM / 2 + x] = ink;
      if (frame === 3) for (const ink of Object.values(PB_RQ_INK)) inks[(ROOM / 2 - above + 4) * ROOM + ROOM / 2 - w / 2 + 4 * ink] = ink; // 4 px apart, 4 px down
      return { inks, marks: marks.map(([mark, x, y]) => [mark, x + ROOM / 2, y + ROOM / 2]) };
    }),
  );
  return layOut(frames, w, h, above, (x, y) => x === 0 && y === 0);
}

if (require.main === module) {
  const sheets = { Fly: drawFly(), Front: drawFronts(FRONTS, 112, 96, 50), MegaFront: drawFronts(MEGA_FRONTS, 128, 112, 56) }, ticks = { Fly: PB_RQ_FLIES.ticks / FRAMES, Front: 1 };
  writeSeats(sheets.Fly);
  for (const version of VERSIONS) {
    const palette = paletteOf(version);
    for (const made of version.anims) {
      const { w, h, cols, sheet, offsets, shadow } = sheets[made], name = made.replace('Mega', '');
      const entry = { w, h, durations: Array(cols).fill(ticks[name]), rush: null, hit: null, ret: null, file: `${name}-Anim.png` }, img = blankSheet(w * cols, h * ROWS);
      sheet.forEach((ink, i) => palette[ink - 1] && img.data.set(palette[ink - 1], i * 4));
      if (version.shiny) {
        writePng(sheetFile(version, name), bakeSheet(img, w, h));
        editJson(path.join(PUBLIC, `baked2/shiny/${version.dex}.json`), (all) => (all[name] = { offs: markerGrid(offsets, w, h), shad: markerGrid(shadow, w, h) }));
        continue;
      }
      const dir = path.join(PUBLIC, 'assets/sprites', version.dex);
      writePng(path.join(dir, `${name}-Anim.png`), img);
      writePng(path.join(dir, `${name}-Offsets.png`), offsets);
      writePng(path.join(dir, `${name}-Shadow.png`), shadow);
      addToAnimData(path.join(dir, 'AnimData.xml'), name, entry);
      editJsonEntry(path.join(PUBLIC, version.table), version.dex, (species) => (species.anims[name] = entry));
    }
    console.log(`${version.shiny ? 'shiny ' : ''}${version.dex}: ${version.anims.map((name) => `${name} ${sheets[name].cols} x ${sheets[name].w} x ${sheets[name].h}`).join(', ')}`);
  }
}

module.exports = { drawFly, drawFronts };
