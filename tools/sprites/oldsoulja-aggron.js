// Mega Aggron (0306m) out of OldSoulja's sheet of it (deviantart.com/oldsoulja; kept in docs/smash/da-them). The site's own was Aggron itself
// with its plates a little changed: none of the crest thrown forward, the dark horns on its shoulders and the spikes on its arms.
//
//   the sheets with their markers: public/baked2/0306m, shiny: public/baked2/shiny/0306m; the table: public/assets/sprites/anims.json
//
// The sheet has it from the front, the back and the side. As it walks to us or away it sways from one side to the other, and those drawings are
// its slanting directions here; a step there and in front is the drawing with one foot lifted. For a blow it rears up, its horn in the air, and
// brings it down. jhony-ryu-megas.js makes the animations. There is no shiny one: its colours here are those of the official picture.
//
// Run from the repository root: node tools/sprites/oldsoulja-aggron.js
const { make, show, BLOW, REEL } = require('./jhony-ryu-megas');

const WINDUP = 8; // (its drawings: four of its walk, the blow, its roar, two of it asleep, and this)
const SHINY = {
  '65,63,74': [36, 104, 98], '84,82,96': [56, 136, 126], '117,115,135': [92, 184, 170], // its skin
  '71,80,95': [112, 106, 82], '97,108,120': [140, 134, 106], '104,118,138': [150, 144, 114], '120,136,144': [166, 160, 130], // its plates
  '165,174,183': [202, 196, 164], '168,176,184': [204, 198, 166], '208,216,216': [230, 226, 200], '248,248,248': [252, 250, 234],
  '66,202,246': [232, 84, 128], '120,200,248': [240, 120, 150], // its eyes
}; // prettier-ignore

const FRONT = [99, 21, 37, 33], SLANT = [187, 17, 41, 36], SIDE = [100, 118, 46, 31, true], SLANT_BACK = [281, 67, 34, 33], BACK = [101, 68, 33, 42]; // prettier-ignore
const lifted = ([x, y, w, h], ...foot) => [x, y, w, h, false, foot];
const slantBack = { ground: [17, 30], head: [19, 5], center: [16, 16], lh: [8, 24], rh: [26, 25] };
const slantRoar = { ground: [21, 31], head: [25, 15], center: [22, 21], lh: [37, 21], rh: [14, 26] };

const AGGRON = {
  sheet: 'mega_aggron_by_oldsoulja_d9mb4yx.png',
  pixel: 1,
  tall: 33,
  shadowSize: 2,
  light: new Set(['208,208,208', '160,168,160']), // what its horn leaves in the air
  shinyColours: ({ cells }) => new Map([...cells.entries()].map(([i, colour]) => [i, SHINY[colour]])),
  copies: { Dance: 'Shake', Emit: 'Shake', Rumble: 'Shake' },
  // standing, and a step with either foot
  steps: [
    [FRONT, SLANT, SIDE, SLANT_BACK, BACK],
    [lifted(FRONT, 3, 27, 12, 32), lifted(SLANT, 11, 29, 19, 35), [200, 120, 41, 35, true], lifted(SLANT_BACK, 5, 24, 11, 31), lifted(BACK, 4, 25, 11, 30)],
    [lifted(FRONT, 24, 27, 33, 32), lifted(SLANT, 28, 26, 36, 31), [293, 120, 44, 30, true], lifted(SLANT_BACK, 20, 26, 27, 32), lifted(BACK, 21, 25, 28, 30)],
  ], // prettier-ignore
  loop: [0, 1, 0, 2],
  // the spot it stands on, its mouth (from behind: its crest), its body's middle, its hands
  marks: [
    { ground: [18, 30], head: [18, 17], center: [18, 21], lh: [30, 24], rh: [6, 24] },
    { ground: [21, 32], head: [25, 18], center: [20, 21], lh: [37, 22], rh: [14, 27] },
    { ground: [28, 29], head: [38, 14], center: [27, 16], lh: [37, 20], rh: [35, 22] },
    slantBack,
    { ground: [16, 28], head: [16, 5], center: [16, 16], lh: [7, 25], rh: [25, 25] },
  ],
  blow: {
    boxes: [[390, 17, 37, 39], [44, 70, 42, 35, true], [394, 113, 46, 38, true], SLANT_BACK, [391, 65, 35, 43]],
    marks: [
      { ground: [18, 36], head: [18, 32], center: [18, 26], lh: [30, 35], rh: [6, 35] },
      slantRoar,
      { ground: [25, 36], head: [38, 24], center: [25, 20], lh: [34, 31], rh: [31, 30] },
      slantBack,
      { ground: [17, 31], head: [17, 9], center: [17, 20], lh: [7, 28], rh: [27, 28] },
    ],
  }, // prettier-ignore
  // crouched, its jaws open: as it roars, and as it is hurt
  hurt: {
    boxes: [[141, 21, 37, 33], [44, 70, 42, 35, true], [149, 119, 46, 29, true], SLANT_BACK, [143, 70, 35, 37]],
    marks: [
      { ground: [18, 30], head: [18, 26], center: [18, 20], lh: [30, 29], rh: [6, 29] },
      slantRoar,
      { ground: [25, 27], head: [38, 15], center: [25, 11], lh: [34, 22], rh: [31, 21] },
      slantBack,
      { ground: [17, 25], head: [17, 3], center: [17, 14], lh: [7, 22], rh: [27, 22] },
    ],
  }, // prettier-ignore
  windup: {
    boxes: [[349, 19, 35, 37], [349, 19, 35, 37], [350, 111, 27, 39, true], [348, 60, 29, 41, true], [348, 60, 29, 41]],
    marks: [
      { ground: [17, 34], head: [17, 14], center: [19, 21], lh: [30, 18], rh: [8, 25] },
      { ground: [17, 34], head: [17, 14], center: [19, 21], lh: [30, 18], rh: [8, 25] },
      { ground: [18, 37], head: [17, 14], center: [15, 20], lh: [23, 28], rh: [21, 27] },
      { ground: [15, 37], head: [14, 5], center: [12, 22], lh: [4, 24], rh: [24, 27] },
      { ground: [13, 37], head: [14, 5], center: [16, 22], lh: [4, 27], rh: [24, 24] },
    ],
  }, // prettier-ignore
  asleep: {
    boxes: [[1, 70, 41, 36], [44, 70, 42, 35]],
    marks: { ground: [20, 32], head: [15, 16], center: [20, 21], lh: [28, 26], rh: [4, 21] },
  }, // prettier-ignore
  /** It stands still but for its walk. A blow is its horn's: it rears up, and brings it down. */
  animations(poses) {
    for (const [name, { poses: all }] of Object.entries(poses)) if (name !== 'Walk') all.forEach((pose) => (pose.still = 0));
    poses.Walk = {
      durations: Array(8).fill(5),
      poses: [0, 0, 1, 1, 2, 2, 3, 3].map((still, i) => ({ still, up: still % 2 && i % 2 ? 1 : 0 })),
    };
    const upright = { lean: 0, stretch: 1, sink: 0 }; // (the drawings lean as far as it goes)
    show(WINDUP, poses.Attack, 1, 1, upright);
    show(BLOW, poses.Attack, 2, 3, upright);
    show(REEL, poses.Attack, 4, 6, upright);
    // (beams and rushes hold a frame of this one, as they did of the site's, which was its Attack: it does not rear up for them)
    poses.Strike = {
      ...poses.Attack,
      poses: poses.Attack.poses.map((pose, i) => (i === 1 ? { still: 0, lean: -6, sink: 1, ahead: -2 } : pose)),
    };
    for (const from of [0, 7]) {
      show(WINDUP, poses.Double, from, from + 1, upright);
      show(BLOW, poses.Double, from + 2, from + 4, upright);
      show(REEL, poses.Double, from + 5, from + 5, upright);
    }
    show(WINDUP, poses.Shoot, 1, 2, upright);
    show(REEL, poses.Shoot, 3, 7, upright);
    show(REEL, poses.Hurt, 0, 0, { lean: -3 });
    show(REEL, poses.Hurt, 1, 1, { lean: -7, sink: 0 });
    poses.Idle = { durations: [26, 8, 26, 8], poses: [0, 1, 2, 1].map((sink) => ({ still: 0, sink })) };
    poses.Shake = {
      durations: [4, 2, 4, 2, 4, 2, 4, 2, 4, 2],
      hit: 4,
      poses: Array.from({ length: 10 }, (_, i) => ({ still: 0, sink: 1, lean: i % 2 ? 3 : -3 })),
    };
    const roars = Array.from({ length: 9 }, (_, i) => ({ still: REEL, ahead: i % 2 }));
    poses.RearUp.poses = [{ still: 0, sink: 2 }, { still: WINDUP }, ...roars, { still: 0, sink: 1 }];
  },
};

make('0306m', AGGRON);
