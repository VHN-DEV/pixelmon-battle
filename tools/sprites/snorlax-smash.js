// Builds the poses Snorlax has for its basic attacks and its own looks of moves (engine patch 111-snorlax-moves) from XxAlexsmashxX's
// Smash-style sheet "Snorlax" (deviantart.com/xxalexsmashxx; kept in docs/smash). It keeps its PMD sheets for everything else, and so
// does its Altcolor skin (0143-0002). The engine adds these poses to them as it loads them (engine patch 25-sheet-art). How to do the
// same for another Pokémon: docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/<dex>/<Pose>.png and its markers in public/baked2/<dex>.json, <dex>: 0143s and 0143-0002s; 0143s in public/baked2/shiny too
//   the poses' tables: public/assets/sprites/anims.json (0143s) and public/adventure/anims.json (0143-0002s)
//
// How the poses are laid out and baked: smash-poses.js. The sheet draws Snorlax smaller than PMD, 331 pixels of it to PMD's 525: every
// pose is enlarged by one SCALE, without its outline, which the bake draws again 1 px thick, so that it neither swells nor shrinks as
// it goes from one to the other (tests/sprites/smash-poses.test.js); and it takes PMD's colours, whose fur is a greener blue. What it
// throws up as it comes down stays in the poses, without an outline. The head marker is at its mouth; the hands' at what it strikes with.
//
// Run from the repository root: node tools/sprites/snorlax-smash.js   (it writes all of the above again each time)
const { bakedSprite, beside, buildPose, cutPose, pmdSprite, smashSheet, trunk, writeLooks } = require('./smash-poses');

const SCALE = 1.35, SITE = 'public/assets/sprites/anims.json', ADVENTURE = 'public/adventure/anims.json'; // prettier-ignore

// The sheet's colours to PMD Snorlax's
const BLACK = '0,0,0', FUR = '95,135,135', SHADE = '63,87,71', CREAM = '255,231,159', TAN = '223,175,103', PAD = '191,119,39', BROWN = '119,63,0', RED = '159,0,0', WHITE = '255,255,255', GREY = '159,175,159'; // prettier-ignore
const COLOURS = {
  '0,0,0': BLACK, '81,139,172': FUR, '48,89,123': SHADE, '248,224,152': CREAM, '216,168,96': TAN, '163,91,64': PAD, '184,112,32': PAD, '160,88,24': BROWN,
  '152,0,0': RED, '208,56,0': RED, '248,128,88': RED, '247,248,249': WHITE, '152,168,152': GREY, '208,216,216': GREY, '255,122,30': '255,122,30',
}; // prettier-ignore
/** The dust and the stones it throws up. */
const DUST = { '230,249,255': '255,248,226', '167,191,214': '232,214,176', '112,83,77': '112,83,77', '82,61,56': '82,61,56', '26,26,26': '52,40,38' }; // prettier-ignore
/** What PMD's colours are in its shiny sheets (which are the same drawings), and in its Altcolor skin's. */
const SHINY = { [FUR]: '49,123,197', [SHADE]: '32,74,164', [CREAM]: '255,246,180', [TAN]: '230,205,156', [PAD]: '164,123,74', [BROWN]: '98,74,24' };
const ALTCOLOR = { [FUR]: '70,123,142', [SHADE]: '35,88,114', [CREAM]: '253,240,224', [TAN]: '237,210,180', [PAD]: '157,130,91', [BROWN]: '108,88,65', [GREY]: '183,199,195' };

// The poses, [x, y, w, h] on the sheet, under the sheet's own headings. `base`: the y of the ground under a row, or null: each frame's
// own lowest pixel; `how`: `left`: it strikes to the left; `foot`: with its foot, `up`: with what it holds highest; `blur`: it is a whirl,
// without an outline; `plain`: without the dust or the letters round it; `scale`: that of a drawing in another size.
const row = (base, boxes, how) => boxes.map((box) => ({ base: base ?? box[1] + box[3], box, ...how }));
const pick = (frames, order) => order.map((i) => frames[i]);
const off = (up, frames) => frames.map((frame, i) => ({ ...frame, base: frame.base + (Array.isArray(up) ? up[i] : up) }));
/** The frames, those whose numbers are in `which` with `how` too. */
const but = (frames, which, how) => frames.map((frame, i) => (which.includes(i) ? { ...frame, ...how } : frame));
const CROUCH = row(62, [[183, 42, 24, 20], [219, 44, 25, 18], [258, 42, 24, 20]]); // "Crouch"
const RUN = row(188, [[22, 165, 28, 23], [58, 164, 29, 24], [96, 167, 27, 21], [135, 166, 27, 22]]); // "Run"
const JUMP = row(null, [[21, 230, 27, 20], [61, 226, 25, 23], [96, 227, 26, 21], [132, 228, 27, 19], [168, 230, 27, 20]]); // "Jump"
const SLAPS = row(314, [[21, 295, 24, 19], [52, 294, 37, 20], [96, 294, 36, 20], [141, 295, 27, 19], [178, 292, 28, 22], [215, 292, 30, 22], [253, 294, 27, 20]]); // "Attacks"
const TREAD = row(314, [[291, 292, 24, 22], [325, 291, 26, 23], [360, 295, 37, 19], [406, 294, 38, 20], [453, 294, 39, 20], [501, 294, 30, 20]], { foot: true }); // the end of it
const WINDMILL = row(null, [[21, 369, 26, 18], [55, 369, 24, 17], [86, 370, 28, 16], [123, 358, 26, 31], [160, 364, 30, 25], [199, 359, 33, 33], [240, 362, 25, 30], [277, 362, 33, 33], [319, 366, 30, 25], [357, 362, 33, 33], [401, 362, 25, 30], [432, 359, 33, 33], [476, 366, 24, 21], [507, 367, 26, 21]]); // their "(Aerial)"
const DROP_KICK = but(row(460, [[23, 441, 24, 19], [56, 442, 24, 18], [94, 437, 25, 23], [131, 437, 23, 20], [168, 435, 32, 22], [213, 435, 28, 22], [255, 438, 24, 21], [289, 446, 35, 14], [334, 444, 33, 16]]), [3, 4, 5], { foot: true }); // "Left/Right Smash"
const PUSH = row(533, [[20, 513, 27, 19], [57, 510, 28, 22], [94, 510, 30, 22], [132, 512, 27, 20]]); // "(Tilt)"
const BUMP = row(533, [[214, 514, 24, 19], [247, 515, 24, 18], [279, 511, 28, 21], [318, 511, 26, 21], [355, 511, 27, 21], [393, 519, 35, 14], [437, 517, 33, 16]]); // beside it
const FLYING_KICK = row(null, [[23, 576, 23, 20], [60, 574, 32, 22], [105, 574, 28, 22], [147, 575, 24, 21]], { foot: true }); // its "(Aerial)"
const BACK_KICK = row(null, [[23, 619, 22, 24], [52, 618, 35, 23], [98, 618, 30, 23], [140, 619, 27, 22]], { left: true, foot: true }); // beside it
const THROW_UP = but(row(710, [[21, 691, 24, 19], [54, 692, 24, 18], [87, 675, 22, 33], [117, 677, 21, 28], [148, 686, 27, 19], [182, 690, 27, 20]]), [2, 3], { up: true }); // "Up + A"
const REACH = but(row(776, [[22, 758, 26, 18], [63, 759, 28, 17], [106, 745, 26, 31], [149, 746, 26, 30], [190, 750, 24, 26], [229, 751, 28, 25]]), [2, 3, 4], { up: true }); // "(Up Tilt)"
const SIT_DOWN = row(924, [[22, 905, 24, 19], [55, 906, 24, 18], [89, 895, 25, 23], [120, 894, 26, 21], [155, 908, 36, 16], [200, 906, 41, 18], [249, 906, 32, 18], [305, 906, 27, 18], [353, 904, 24, 20]], { foot: true }); // "Down + A"
const STAMP = row(1001, [[22, 979, 24, 22], [54, 978, 26, 23], [89, 982, 37, 19], [135, 981, 38, 20], [182, 981, 39, 20], [230, 981, 30, 20]], { foot: true }); // "(Down Tilt)"
const FLOP = row(1073, [[25, 1049, 25, 20], [57, 1050, 26, 23], [90, 1050, 24, 22], [125, 1050, 27, 23], [161, 1057, 35, 14], [204, 1055, 33, 16]]); // its "(Aerial)"
const HUG = row(1140, [[20, 1119, 29, 21], [56, 1119, 29, 21], [96, 1119, 26, 21], [131, 1120, 24, 20], [169, 1119, 26, 21], [206, 1119, 24, 21], [241, 1119, 24, 21], [277, 1119, 24, 21], [314, 1119, 24, 21], [347, 1119, 29, 21]]); // "B"
const SHOULDER = row(1185, [[23, 1165, 27, 19], [57, 1162, 30, 22], [93, 1161, 30, 23], [131, 1162, 30, 22], [170, 1161, 30, 23]]); // "B + Left/Right"
const CRASH = row(1232, [[22, 1211, 26, 18], [56, 1211, 24, 17], [87, 1212, 28, 16], [123, 1201, 22, 33], [153, 1203, 21, 28], [183, 1207, 29, 20], [219, 1206, 25, 22], [251, 1205, 30, 25], [289, 1207, 34, 23], [330, 1208, 32, 24], [371, 1216, 40, 16], [428, 1212, 46, 20], [487, 1208, 50, 24], [558, 1217, 34, 15], [611, 1214, 25, 18], [646, 1212, 24, 20]]); // "B + Up"
const NAP = row(1274, [[23, 1253, 25, 21], [59, 1256, 29, 18], [100, 1256, 27, 18], [139, 1256, 27, 18], [177, 1256, 27, 18], [215, 1256, 27, 18], [253, 1254, 24, 20]], { plain: true }); // "B + Down"
const HURT = row(null, [[26, 1320, 26, 22]]), ON_ITS_BACK = row(null, [[103, 1327, 33, 18]], { scale: 1.2 }); // "Damage"
const ROLL = row(null, [[22, 1383, 30, 27], [58, 1380, 27, 30], [92, 1383, 30, 27], [127, 1382, 27, 30]], { blur: true, scale: 1.2 }); // "(Rolling)"
const GUARD = row(1403, [[180, 1385, 26, 18], [214, 1385, 24, 17]]), CHEER = row(null, [[328, 1383, 21, 28]]); // "(Guarding)", beside it
const FACES_US = row(null, [[22, 1684, 28, 27]], { scale: 1.15 }); // "Win"
const BELLY_UP = row(null, [[131, 1693, 34, 15], [171, 1693, 34, 15]], { plain: true }); // "Lose"
const RAGE = row(1768, [[17, 1748, 27, 20]]); // "Final Smash"
/** A leap leaves the ground and comes down again. */
const arc = (high, frames) => off(frames.map((_, i) => Math.round(Math.sin((i / (frames.length - 1)) * Math.PI) * high)), frames);

// Each pose sheet the engine gets (buildPose in smash-poses.js); `pmd`: the PMD sprite's anim its rows not drawn on the sheet show, its
// blow on the pose's; without it they show the pose from the side. The basic attacks' hits are in patch 111.
const POSES = {
  // basic attacks and quick moves
  PalmSlap: { side: pick(SLAPS, [0, 1, 2, 3]), ticks: [5, 4, 6, 4], hit: 1, pmd: 'Attack' },
  BothPalms: { side: pick(SLAPS, [3, 4, 5, 6]), ticks: [4, 4, 7, 4], hit: 2, pmd: 'Attack' },
  Tread: { side: TREAD, ticks: [4, 5, 4, 4, 5, 4], hit: 2, pmd: 'Stomp' },
  Windmill: { side: off(4, pick(WINDMILL, [4, 5, 6, 7, 8, 9, 10, 11, 12])), ticks: [4, 3, 3, 3, 3, 3, 3, 3, 4], hit: 3, pmd: 'Swing' },
  DropKick: { side: off([0, 0, 4, 8, 8, 6, 2, 0, 0], DROP_KICK), ticks: [4, 4, 3, 3, 5, 4, 3, 7, 5], hit: 4, pmd: 'Attack' },
  LongPush: { side: PUSH, ticks: [5, 4, 7, 4], hit: 2, pmd: 'Attack' },
  BellyBump: { side: BUMP, ticks: [4, 5, 4, 4, 4, 7, 5], hit: 2, pmd: 'Attack' },
  FlyingKick: { side: arc(12, FLYING_KICK), ticks: [4, 6, 5, 4], hit: 1, pmd: 'Hop' },
  BackKick: { side: BACK_KICK, ticks: [5, 6, 5, 4], hit: 1, pmd: 'Attack' },
  ThrowsUp: { side: off([0, 0, 2, 6, 4, 0], THROW_UP), ticks: [4, 5, 4, 6, 4, 4], hit: 2, pmd: 'Swing' },
  ReachesUp: { side: pick(REACH, [1, 2, 3, 4, 5]), ticks: [5, 4, 5, 4, 4], hit: 1, pmd: 'Swing' },
  SitsDown: { side: off([0, 0, 2, 4, 0, 0, 0, 0, 0], SIT_DOWN), ticks: [4, 5, 4, 5, 4, 4, 5, 5, 4], hit: 4, pmd: 'Stomp' },
  Stamp: { side: STAMP, ticks: [5, 6, 4, 4, 5, 4], hit: 2, pmd: 'Stomp' },
  BellyFlop: { side: off([2, 10, 8, 4, 0, 0], FLOP), ticks: [4, 4, 5, 4, 8, 5], hit: 4, pmd: 'Hop' },
  Squeeze: { side: pick(HUG, [0, 2, 3, 4, 3, 6, 9]), ticks: [4, 5, 6, 4, 6, 4, 4], hit: 2, pmd: 'Attack' },
  ShoulderRun: { side: SHOULDER, ticks: [4, 4, 4, 4, 4], hit: 2, pmd: 'Attack' },
  Tumble: { side: ROLL, ticks: [3, 3, 3, 3] }, // (the same whirl every way)
  HeavyRun: { side: RUN, ticks: [4, 4, 4, 4], pmd: { anim: 'Walk', frames: [0, 1, 2, 3] } },
  // its moves
  SquatsLow: { side: [WINDMILL[0], WINDMILL[1], WINDMILL[2]], ticks: [5, 6, 8], pmd: { anim: 'Charge', frames: [0, 2, 4] } },
  LeapsHigh: { side: off([3, 3, 3, 2], [CRASH[3], CRASH[4], CRASH[5], CRASH[6]]), ticks: [4, 4, 5, 5], hit: 1, pmd: 'Hop' },
  FallsBelly: { side: off(6, [CRASH[7], CRASH[8], CRASH[9]]), ticks: [4, 4, 4], pmd: { anim: 'Hop', frames: [5, 6, 7] } },
  LandsFlat: { side: pick(CRASH, [10, 11, 12, 13, 13, 14, 15]), ticks: [3, 4, 5, 6, 8, 5, 5], pmd: { anim: 'Hurt', frames: [0, 1, 1, 1, 1, 0, 0] } },
  LiesFlat: { side: [BELLY_UP[0], BELLY_UP[1]], ticks: [10, 10], pmd: { anim: 'Sleep', frames: [0, 1] } },
  Prone: { side: [FLOP[4], FLOP[5]], ticks: [8, 6], pmd: { anim: 'Sleep', frames: [0, 1] } },
  Cheers: { side: [REACH[1], REACH[2], REACH[3], REACH[4], REACH[5]], ticks: [5, 5, 7, 6, 5], hit: 1, pmd: { anim: 'Shoot', frames: [0, 2, 4, 5, 6] } },
  LeansBack: { side: pick(TREAD, [0, 1]), ticks: [6, 6], pmd: { anim: 'Charge', frames: [0, 2] } },
  Braces: { side: CROUCH, ticks: [6, 8, 6], pmd: { anim: 'Charge', frames: [0, 4, 8] } },
  Grabs: { side: pick(HUG, [2, 3, 4, 5, 6]), ticks: [5, 7, 5, 5, 5], hit: 0, pmd: { anim: 'Charge', frames: [0, 2, 4, 6, 8] } },
  Gulps: { side: pick(HUG, [3, 7, 3, 7]), ticks: [6, 5, 6, 5], pmd: { anim: 'Charge', frames: [0, 2, 4, 6] } },
  Nods: { side: pick(NAP, [1, 2, 3, 4, 5]), ticks: [8, 10, 12, 12, 10], pmd: { anim: 'Charge', frames: [0, 1, 2, 3, 4] } },
  GetsUp: { side: pick(NAP, [6, 0]), ticks: [6, 6], pmd: { anim: 'Idle', frames: [1, 0] } },
  SleepsOnBack: { side: [ON_ITS_BACK[0], ON_ITS_BACK[0]], ticks: [14, 14], pmd: { anim: 'Sleep', frames: [0, 1] } },
  Guards: { side: GUARD, ticks: [6, 6], pmd: { anim: 'Hurt', frames: [0, 0] } },
  Winces: { side: [HURT[0], HURT[0]], ticks: [6, 6], pmd: { anim: 'Hurt', frames: [0, 1] } },
  Rages: { side: [RAGE[0], CHEER[0], RAGE[0]], ticks: [8, 8, 8], pmd: { anim: 'Charge', frames: [0, 4, 8] } },
  JumpsUp: { side: [JUMP[0], ...off([4, 8, 6], pick(JUMP, [1, 2, 3])), JUMP[4]], ticks: [5, 4, 5, 5, 4], hit: 1, pmd: 'Hop' },
  Win: { viewer: [FACES_US[0], ...pick(NAP, [0, 1, 2, 3, 4])], ticks: [16, 8, 8, 12, 14, 60] },
}; // prettier-ignore

const numbers = (colour) => colour.split(',').map(Number);
const img = smashSheet('snorlax_sprite_sheet_credits_desc_by_xxalexsmashxx_dllc8fv.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]], BODY = new Set(Object.values(COLOURS)), MOUTH = new Set(['152,0,0']), FACE = new Set(['248,224,152']), WHITES = new Set(['247,248,249']); // prettier-ignore

/** A frame in PMD's colours and without its outline, as a picture of its own, and its mouth there ([x, y]). */
function drawing({ box: [x0, y0, w, h], left, blur, plain }) {
  const get = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? at(x0 + x, y0 + y) : null), isOut = (x, y) => !COLOURS[get(x, y)]; // prettier-ignore
  const isCream = (x, y) => FACE.has(get(x, y)), crown = Array.from({ length: h }, (_, y) => y).find((y) => Array.from({ length: w }, (_, x) => x).some((x) => isCream(x, y))); // prettier-ignore
  // its two fangs, a pixel each beside its mouth, only blur its face at this size: PMD leaves them out
  const isFang = (x, y) => WHITES.has(get(x, y)) && y > crown && y < crown + 7 && [y - 1, y + 1].some((v) => get(x, v) === '0,0,0') && (isCream(x - 1, y) || isCream(x + 1, y)); // prettier-ignore
  const small = { width: w, height: h, data: new Uint8Array(w * h * 4) }, red = [], cream = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const colour = get(x, y), to = isFang(x, y) ? CREAM : COLOURS[colour] || (!plain && DUST[colour]); // prettier-ignore
      if (!to || (!blur && COLOURS[colour] === BLACK && AROUND.some(([dx, dy]) => isOut(x + dx, y + dy)))) continue;
      small.data.set([...numbers(to), 255], (y * w + x) * 4);
      if (MOUTH.has(colour)) red.push([x, y]);
      if (FACE.has(colour)) cream.push([x, y]);
    }
  const middle = (points) => [0, 1].map((n) => points.reduce((sum, p) => sum + p[n], 0) / points.length);
  // shut, its mouth is in the lower part of its face, the highest cream there is, a little ahead
  const [x, y] = cream.length ? middle(cream.filter((p) => p[1] < crown + 5)) : [w / 2, h / 3]; // prettier-ignore
  return { small, mouth: red.length > 1 ? middle(red) : [x + (left ? -1 : 1), y + 2] };
}

/** The poses of a row of the sheet, PMD's size. */
const posesOf = (frames) =>
  frames.map((frame) => {
    const { small, mouth } = drawing(frame), scale = frame.scale || SCALE, ahead = frame.left ? -1 : 1; // prettier-ignore
    const pose = cutPose({ img: small, toColour: (colour) => colour, isBody: (colour) => BODY.has(colour), head: () => [mouth.map((v) => (v + 0.5) * scale - 0.5)] }, [0, 0, small.width, small.height], { base: frame.base - frame.box[1], left: frame.left, scale }); // prettier-ignore
    if (frame.blur) return { ...pose, centroid: trunk(pose), body: pose.body.fill(0) };
    if (!frame.foot && !frame.up) return { ...pose, centroid: trunk(pose) };
    // a foot is what reaches farthest forward of all of it, or, `up`, highest
    const points = Array.from(pose.body, (on, i) => on && [i % pose.w, Math.floor(i / pose.w)]).filter(Boolean);
    const [x, y] = points.reduce((best, p) => ((frame.up ? best[1] - p[1] : (p[0] - best[0]) * ahead) > 0 ? p : best));
    return { ...pose, centroid: trunk(pose), marks: { rh: { x, y }, lh: { x, y } } };
  });

/** `read`, which reads each of its PMD sheets once only: many poses share one. */
const once = (read, kept = new Map()) => (anim) => kept.get(anim) || kept.set(anim, read(anim)).get(anim);
const { species, table, pmdSheet, pmdMarkers } = bakedSprite('0143', SITE);
const look = { poses: posesOf, table, pmdSheet: once(pmdSheet), pmdMarkers: once(pmdMarkers) };
const built = Object.entries(POSES).map(([name, spec]) => {
  const pmd = typeof spec.pmd === 'string' ? { anim: spec.pmd, frames: beside(species.anims[spec.pmd], spec.ticks.length, spec.hit) } : spec.pmd; // prettier-ignore
  return buildPose(name, { ...spec, pmd }, look);
});
const shades = (colours) => new Map(Object.entries(colours).map(([colour, to]) => [colour, numbers(to)])), skin = pmdSprite('0143-0002').species; // prettier-ignore
writeLooks([{ dex: '0143s', built, species }, { dex: '0143s', shiny: true, built, colours: shades(SHINY), species }], SITE); // prettier-ignore
writeLooks([{ dex: '0143-0002s', built, colours: shades(ALTCOLOR), species: skin }], ADVENTURE); // prettier-ignore
console.log(built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', '));
