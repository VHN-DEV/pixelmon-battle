// Builds the poses Typhlosion and Hisuian Typhlosion have for their basic attacks and their own looks of moves (engine patch
// 91-typhlosion-moves) from XxAlexsmashxX's Smash-style sheets "Typhlosion" and "Typhlosion (Hisuian)" (deviantart.com/xxalexsmashxx; kept
// in docs/smash). Typhlosion (0157), its Altcolor skin (0157-0002) and Hisuian Typhlosion (0157h) keep their PMD sheets for everything else;
// the engine adds these poses to them as it loads them (engine patch 25-sheet-art). How to do the same for another Pokémon:
// docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/<dex>/<Pose>.png and its markers in public/baked2/<dex>.json, <dex>: 0157s, 0157-0002s and 0157hs; the same in
//   public/baked2/shiny
//   the poses' tables: public/assets/sprites/anims.json (the site's species), public/adventure/anims.json (the skin)
//
// How the poses are laid out and baked: smash-poses.js. The two sheets are one set of drawings in two sets of colours, but for a few rows
// that lie elsewhere (`hisui`) or are on Hisui's only. They are drawn PMD's size, partly after its sprite, in its colours rounded: only the
// colours are changed back. The fire on their necks is lit in nearly all of them, as in PMD's own Shoot and Attack. The head marker is at the
// mouth, where their fire comes from.
//
// Run from the repository root: node tools/sprites/typhlosion-smash.js   (it writes all of the above again each time)
const { bakedSprite, beside, buildPose, cutPose, pmdSprite, smashSheet, smearOf, trunk, writeLooks } = require('./smash-poses');

const SITE = 'public/assets/sprites/anims.json', ADVENTURE = 'public/adventure/anims.json'; // prettier-ignore

// PMD's colours: its cream belly (light, middle, dark), its back, and the fire of its collar.
const BLACK = '0,0,0', WHITE = '255,255,255', LIGHT = '247,231,159', CREAM = '215,183,119', DARK = '175,143,79', EYE = '159,0,0'; // prettier-ignore
const BACK = { light: '103,135,175', middle: '79,95,151', dark: '55,63,143', shine: '191,207,247' };
const HISUI_BACK = { light: '129,112,149', middle: '79,68,117', dark: '56,45,93', shine: '191,207,247' };
const RED = '215,63,0', ORANGE = '255,135,95', YELLOW = '255,247,0', PURPLE = '169,107,173', LILAC = '203,133,190', ROSE = '212,82,122', CRIMSON = '222,61,66'; // prettier-ignore
const FLAMES = new Set([RED, ORANGE, YELLOW, PURPLE, LILAC, ROSE, CRIMSON]);
/** The ring of fire round it as it rolls: not a part of it, so not outlined. */
const RING = { '248,23,23': '255,90,0', '248,152,0': '255,190,40' };
/** The claws' strokes as they come down: white, and Hisui's of shadow. */
const STROKE = { '185,100,255': '185,100,255', '133,0,242': '133,0,242' };
const SHARED = {
  '0,0,0': BLACK, '8,8,8': BLACK, '51,51,51': BLACK, '255,255,255': WHITE, '248,248,248': WHITE, '255,236,240': WHITE,
  '255,240,194': LIGHT, '255,248,240': LIGHT, '255,234,176': LIGHT, '255,226,155': CREAM, '251,178,132': DARK, '250,143,80': DARK, '159,94,124': DARK,
  '250,31,0': EYE, '152,0,0': EYE, '136,96,184': EYE, '176,144,216': RED, '184,200,240': BACK.shine, ...RING, ...STROKE,
}; // prettier-ignore
const COLOURS = {
  ...SHARED, '96,128,168': BACK.light, '172,204,221': BACK.light, '136,170,193': BACK.light, '240,240,239': BACK.shine, '72,88,144': BACK.middle, '48,56,136': BACK.dark,
  '204,51,51': RED, '255,51,51': RED, '255,174,6': YELLOW, '255,204,102': YELLOW, '253,204,175': ORANGE, '248,128,88': ORANGE, '255,255,204': WHITE,
}; // prettier-ignore
const HISUI_COLOURS = {
  ...SHARED, '86,55,128': HISUI_BACK.light, '117,71,159': HISUI_BACK.light, '160,121,196': HISUI_BACK.shine, '66,40,101': HISUI_BACK.middle, '44,27,67': HISUI_BACK.dark,
  '130,0,204': PURPLE, '191,14,255': LILAC, '234,7,243': ROSE, '255,0,175': CRIMSON,
}; // prettier-ignore
/** The frames drawn anew for the sheet have two more shades of cream, the lightest of them this: a shade darker they are as PMD's. */
const HIGHLIGHT = '255,248,240', DARKER = { '255,240,194': CREAM, '255,234,176': CREAM };

/** What PMD's colours are in its other sheets. */
const shades = (cream, back) => new Map(Object.entries({ ...cream, [BACK.light]: back[0], [BACK.middle]: back[1], [BACK.dark]: back[2], ...(back[3] && { [BACK.shine]: back[3] }) }));
const SHINY = shades({ [LIGHT]: [245, 236, 177], [CREAM]: [214, 191, 133], [DARK]: [177, 148, 72] }, [[159, 110, 115], [127, 84, 88], [96, 43, 48], [238, 149, 139]]); // prettier-ignore
const ALTCOLOR = shades({ [CREAM]: [215, 180, 119], [DARK]: [175, 128, 79], [ORANGE]: [255, 138, 65] }, [[74, 136, 144], [24, 105, 116], [44, 75, 99]]); // prettier-ignore
const SHINY_ALTCOLOR = shades({ [LIGHT]: [246, 222, 131], [CREAM]: [205, 180, 98], [DARK]: [156, 123, 57] }, [[213, 115, 139], [172, 74, 90], [131, 32, 65]]); // prettier-ignore
const SHINY_HISUI = new Map(Object.entries({ [HISUI_BACK.light]: [97, 140, 171], [HISUI_BACK.middle]: [81, 111, 143], [HISUI_BACK.dark]: [62, 77, 108] }));

// The poses, [x, y, w, h] on the sheet, under the sheet's own headings. A frame stands on its lowest pixel, `up` px above the ground;
// `hisui`: where Hisui's sheet has it, if elsewhere; `mouth`: where in its box its mouth is, if not at the front of its head.
const row = (boxes, mouths = {}) => boxes.map((box, i) => ({ box, up: 0, mouth: mouths[i] }));
const pick = (frames, order) => order.map((i) => frames[i]);
const lifted = (ups, frames) => frames.map((frame, i) => ({ ...frame, up: ups[i] }));
const inHisui = (frames, boxes) => frames.map((frame, i) => ({ ...frame, hisui: boxes[i] }));
/** The colours a swing leaves in the air, in the frames `which`. */
const smeared = (frames, which, smear) => frames.map((frame, i) => (which.includes(i) ? { ...frame, smear } : frame));
const BELLY = ['255,240,194', '255,226,155', '251,178,132', '255,248,240', '255,234,176'], NECK_BACK = ['72,88,144', '96,128,168', '48,56,136', '66,40,101', '86,55,128', '44,27,67']; // prettier-ignore
const [CROUCH] = row([[108, 50, 22, 23]]); // "Crouch"
const RUN = row([[23, 184, 31, 16], [59, 185, 31, 15], [96, 181, 31, 17], [133, 181, 31, 17]]); // "Run"
const BALL = row([[180, 261, 23, 19], [212, 262, 21, 16], [242, 262, 20, 17], [274, 262, 20, 17], [306, 264, 20, 17], [336, 265, 21, 16], [367, 260, 19, 23]]).map((frame) => ({ ...frame, isBall: true })); // "Jump"; "(Rolling)" has the same drawings
const FLARE = inHisui(row([[167, 342, 22, 23], [195, 329, 26, 36], [133, 331, 29, 34]]), [[200, 343, 22, 23], [228, 330, 26, 36], [166, 332, 29, 34]]); // "Attacks"; its other frames are drawn again further down
const RING_ROLL = row([[263, 613, 23, 19], [295, 616, 21, 16], [323, 612, 24, 24], [355, 613, 24, 24], [386, 613, 24, 24], [419, 617, 21, 16], [450, 611, 19, 23]]).map((frame) => ({ ...frame, isBall: true })); // beside "(Tilt)"
const CLAW = row([[30, 679, 24, 41], [59, 681, 21, 35], [84, 696, 34, 20], [122, 696, 30, 20], [161, 695, 22, 25]]); // its "(Aerial)"
const GHOST_CLAW = row([[222, 680, 24, 41], [251, 682, 21, 35], [276, 697, 34, 20], [314, 697, 30, 20], [353, 696, 22, 25]]); // "Shadow Claw", Hisui's only
const NECK = smeared(smeared(row([[24, 840, 27, 38], [57, 846, 31, 32], [93, 846, 21, 32], [123, 846, 30, 32], [157, 848, 29, 30], [191, 840, 27, 38]], { 1: [12, 4], 2: [10, 4] }), [1], BELLY), [3], NECK_BACK); // "Up + A"; "(Tilt)" has the same drawings
const NECK_FLARE = row([[24, 933, 27, 38], [57, 931, 24, 39], [89, 927, 24, 44], [121, 932, 24, 39]]); // "(Up Tilt)"
const KNEE = row([[25, 1032, 21, 36], [50, 1027, 24, 39], [78, 1022, 24, 44], [106, 1027, 24, 39]], { 0: [10, 4] }); // its "(Aerial)"
const SPIN = row([[27, 1131, 31, 15], [61, 1128, 28, 21], [93, 1119, 28, 30], [123, 1120, 24, 29], [151, 1118, 28, 31], [184, 1116, 31, 29], [222, 1117, 29, 32], [256, 1115, 21, 34], [281, 1118, 29, 31], [315, 1117, 31, 28], [351, 1130, 31, 15]]); // "Down + A"
const FLIP = row([[27, 1275, 21, 36], [52, 1270, 24, 39], [81, 1285, 23, 21], [111, 1282, 19, 23], [136, 1270, 24, 41]], { 0: [10, 4], 2: [11, 10], 3: [8, 6] }); // "(Down Tilt)", its "(Aerial)"
const BREATH = row([[20, 1356, 21, 32], [54, 1358, 25, 30], [90, 1354, 29, 34]], { 0: [10, 4] }); // "(B)"
const THROW = smeared(smeared(row([[23, 1412, 27, 38], [56, 1418, 31, 32], [92, 1418, 21, 32], [122, 1418, 30, 32], [156, 1420, 30, 30], [192, 1420, 29, 30], [226, 1412, 27, 38]], { 1: [12, 4], 2: [10, 4] }), [1], BELLY), [3], NECK_BACK); // "(B + Left/Right)"; Hisui's "Shadow Ball" has the same drawings
const LEAP = row([[24, 1501, 22, 23], [53, 1497, 22, 25], [80, 1486, 21, 36], [107, 1481, 24, 41], [137, 1481, 24, 39], [168, 1501, 22, 23]], { 2: [10, 4] }); // "(B + Up)"
const HEAD_BACK = smeared(row([[24, 1589, 27, 38], [57, 1595, 31, 32], [93, 1595, 21, 32], [121, 1588, 24, 39]], { 1: [12, 4], 2: [10, 4] }), [1], BELLY); // "(B + Down)"; "Final Smash" has the same drawings
const PARADE = row([[771, 1350, 29, 34], [805, 1346, 27, 38], [837, 1347, 28, 37], [870, 1346, 27, 38], [902, 1350, 29, 34]]); // "Infernal Parade", Hisui's only
const HURT = row([[26, 1670, 19, 31], [57, 1672, 18, 27], [83, 1685, 30, 16]], { 0: [12, 4], 2: [4, 4] }); // "Damage"
const [, GUARD, GUARD_LOW, ARM_UP] = row([[266, 1732, 24, 39], [316, 1731, 29, 38], [370, 1749, 22, 23], [430, 1729, 24, 39]]); // "(Guarding)"
const SWING = row([[23, 1913, 31, 34], [61, 1914, 28, 33], [97, 1913, 28, 34]], { 1: [18, 9], 2: [18, 9] }); // "Grab"; "Attacks" and "Mega Punch" have the same drawings
const LIT = smeared(row([[360, 1991, 29, 31], [395, 1990, 31, 32], [431, 1990, 21, 32], [459, 1983, 24, 39], [492, 1988, 29, 34]], { 1: [12, 4], 2: [10, 4] }), [1], BELLY); // "Intro"
const PUT_OUT = row([[20, 2064, 29, 34], [53, 2067, 29, 31], [219, 2067, 29, 31]]); // "Taunt"; between them only the smoke changes, which patch 91 draws
const PROUD = inHisui(row([[19, 2146, 27, 38], [53, 2150, 29, 34]]), [[142, 2141, 27, 38], [176, 2145, 29, 34]]); // "Win"
const AT_EASE = row([[17, 2155, 34, 21], [66, 2163, 33, 17]]); // "Win" too, Hisui's only: it lies down, and is asleep
const TIRED = inHisui(row([[152, 2148, 31, 31], [187, 2148, 29, 31], [222, 2148, 29, 31]]), [[260, 2149, 31, 31], [295, 2149, 29, 31], [330, 2149, 29, 31]]); // "Lose"
const DIVE = inHisui(row([[1480, 1026, 34, 21]]), [[1483, 1044, 34, 21]])[0]; // on the right
const HIND_KICK = smeared(inHisui(row([[1432, 1068, 22, 25], [1460, 1072, 30, 21], [1495, 1073, 32, 17], [1534, 1073, 30, 17]]), [[1435, 1086, 22, 25], [1463, 1090, 30, 21], [1498, 1091, 32, 17], [1537, 1091, 30, 17]]), [1], ['251,178,132']); // "Back Air"

// Each pose sheet the engine gets (buildPose in smash-poses.js); `pmd`: the PMD sprite's anim its rows not drawn on the sheet show, its
// blow on the pose's (rolled up it looks the same from every side: without one). The basic attacks' hits are in patch 91.
const POSES = {
  // basic attacks and quick moves
  PalmSwing: { side: pick(SWING, [0, 1, 2, 2]), ticks: [5, 3, 6, 4], hit: 1, pmd: 'Strike' },
  NeckWhip: { side: NECK, ticks: [4, 3, 4, 3, 6, 5], hit: 3, pmd: 'Attack' },
  ClawRake: { side: lifted([3, 5, 1, 0, 0], CLAW), ticks: [4, 4, 4, 5, 4], hit: 2, pmd: 'Strike' },
  NeckFlare: { side: NECK_FLARE, ticks: [4, 4, 7, 5], hit: 2, pmd: 'Shoot' },
  KneeFlare: { side: lifted([3, 6, 7, 3], KNEE), ticks: [4, 4, 6, 5], hit: 2, pmd: 'Shoot' },
  FlareSpin: { side: SPIN, ticks: [3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 4], hit: 4, pmd: 'Rotate' },
  RingRoll: { side: lifted([1, 2, 1, 1, 1, 2, 0], RING_ROLL), ticks: [3, 2, 2, 2, 2, 3, 4], hit: 3 },
  CurlFlip: { side: lifted([2, 7, 10, 7, 3], FLIP), ticks: [3, 3, 4, 4, 5], hit: 3, pmd: 'Hop' },
  HindKick: { side: HIND_KICK, turned: true, ticks: [4, 5, 5, 4], hit: 1, pmd: 'Attack' },
  Pounce: { side: [CROUCH, ...lifted([7, 2], [DIVE, DIVE]), CROUCH], ticks: [4, 6, 6, 5], hit: 2, pmd: 'Attack' },
  BallRoll: { side: lifted([1, 1, 1, 1, 1, 1, 0], BALL), ticks: [3, 2, 2, 2, 2, 2, 3], hit: 3 },
  FourRun: { side: lifted([0, 0, 2, 2], RUN), ticks: [3, 3, 3, 3], pmd: 'Walk' },
  // its own looks of moves
  CollarFlare: { side: pick(FLARE, [0, 1, 1, 2]), ticks: [4, 6, 6, 5], hit: 1, pmd: 'Shoot' },
  FireBreath: { side: pick(BREATH, [0, 1, 1, 2]), ticks: [6, 6, 8, 6], hit: 1, pmd: 'Shoot' },
  HeadThrow: { side: THROW, ticks: [4, 3, 5, 3, 7, 6, 4], hit: 4, pmd: 'Shoot' },
  HeadBack: { side: HEAD_BACK, ticks: [5, 3, 8, 6], hit: 2, pmd: 'Charge' },
  UpLeap: { side: lifted([0, 1, 7, 9, 5, 0], LEAP), ticks: [4, 4, 5, 6, 5, 4], hit: 3, pmd: 'Hop' },
  ArmDrop: { side: [ARM_UP, SWING[1], SWING[2]], ticks: [7, 3, 7], hit: 1, pmd: 'Strike' },
  GuardStand: { side: [GUARD_LOW, GUARD, GUARD], ticks: [4, 8, 8], pmd: 'Charge' },
  CollarLit: { side: LIT, ticks: [6, 3, 7, 6, 8], hit: 3, pmd: 'Charge' },
  CollarOut: { side: PUT_OUT, ticks: [8, 16, 16], pmd: 'Charge' },
  Panting: { side: TIRED, ticks: [9, 9, 9], pmd: 'Idle' },
  Reeling: { side: HURT, ticks: [6, 6, 8], pmd: 'Hurt' },
  Win: { side: pick(PROUD, [0, 1, 1]), ticks: [16, 20, 60] },
}; // prettier-ignore
/** Hisuian Typhlosion's: two more, and it takes its victory lying down. */
const HISUI_POSES = {
  ...POSES,
  ParadeCast: { side: PARADE, ticks: [5, 5, 8, 6, 6], hit: 2, pmd: 'Shoot' },
  GhostRake: { side: lifted([3, 5, 1, 0, 0], GHOST_CLAW), ticks: POSES.ClawRake.ticks, hit: 2, pmd: 'Strike' },
  Win: { side: [PROUD[0], ...AT_EASE], ticks: [24, 24, 60] },
}; // prettier-ignore

/** How the poses are cut out of one of the sheets. */
function cutter(file, colours, back, isHisui) {
  const img = smashSheet(file), at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join(), background = at(0, 0); // prettier-ignore
  const loose = new Set([...Object.values(RING), ...Object.values(STROKE)]);
  /** A colour of the sheet in PMD's; those not in the table are the arm swung past the back, one running into the other. */
  const toColour = (isAnew) => (colour) => {
    if (colour === background) return null;
    const bright = Number(colour.split(',')[0]);
    return (isAnew && DARKER[colour]) || colours[colour] || (bright > 160 ? CREAM : bright > 100 ? DARK : back.dark);
  };
  /** Its mouth: at the front of its head, the upper part of it (the fire on its neck and the ring round it left out). */
  const mouthOf = (px, w, h, { mouth, isBall }) => {
    if (mouth) return [mouth];
    if (isBall) return [[w / 2, h / 2]];
    const own = [];
    for (let i = 0; i < w * h; i++) {
      const colour = px.subarray(i * 4, i * 4 + 3).join();
      if (px[i * 4 + 3] && !FLAMES.has(colour) && !loose.has(colour)) own.push([i % w, Math.floor(i / w)]);
    }
    const top = own[0][1], high = own.at(-1)[1] - top, isOnFours = w > h * 1.2, head = own.filter(([, y]) => y - top <= high * (isOnFours ? 0.75 : 0.38)); // prettier-ignore
    const front = Math.max(...head.map(([x]) => x)), snout = head.filter(([x]) => x >= front - 1);
    return [[front - 1, snout.reduce((sum, [, y]) => sum + y, 0) / snout.length + 0.5]];
  };
  return (frames) =>
    frames.map((frame) => {
      const box = (isHisui && frame.hisui) || frame.box, [x0, y0, w, h] = box;
      const isAnew = Array.from({ length: w * h }).some((_, i) => at(x0 + (i % w), y0 + Math.floor(i / w)) === HIGHLIGHT);
      const pose = cutPose({ img, toColour: toColour(isAnew), isBody: (colour) => !loose.has(colour), head: mouthOf }, box, { mouth: frame.mouth, isBall: frame.isBall, clean: !frame.isBall });
      const isFire = (i) => FLAMES.has(pose.px.subarray(i * 4, i * 4 + 3).join()), centroid = trunk({ ...pose, body: pose.body.map((on, i) => (on && !isFire(i) ? 1 : 0)) });
      const blur = smearOf({ box, smear: frame.smear }, at, background);
      return { ...pose, centroid, rise: frame.up, body: pose.body.map((on, i) => (on && !blur.has(`${x0 + (i % w)},${y0 + Math.floor(i / w)}`) ? 1 : 0)), w, h };
    });
}

/** `read`, which reads each of its PMD sheets once only: many poses share one. */
const once = (read, kept = new Map()) => (anim) => kept.get(anim) || kept.set(anim, read(anim)).get(anim);
const build = (poses, cut, { species, table, pmdSheet, pmdMarkers }) => {
  const look = { poses: cut, table, pmdSheet: once(pmdSheet), pmdMarkers: once(pmdMarkers) };
  return Object.entries(poses).map(([name, spec]) => {
    const pmd = spec.pmd && { anim: spec.pmd, frames: beside(species.anims[spec.pmd], spec.ticks.length, spec.hit) };
    return buildPose(name, { ...spec, pmd }, look);
  });
};
const johto = bakedSprite('0157', SITE), hisui = bakedSprite('0157h', SITE), altcolor = pmdSprite('0157-0002').species; // prettier-ignore
const built = build(POSES, cutter('typhlosion_sprite_sheet_credits_desc_by_xxalexsmashxx_dkvzutp.png', COLOURS, BACK, false), johto);
const hisuiBuilt = build(HISUI_POSES, cutter('typhlosion_hisuian_sprite_sheet_credits_desc_by_xxalexsmashxx_dkvzv8w.png', HISUI_COLOURS, HISUI_BACK, true), hisui);
writeLooks([{ dex: '0157s', built, species: johto.species }, { dex: '0157s', shiny: true, built, colours: SHINY, species: johto.species }, { dex: '0157hs', built: hisuiBuilt, species: hisui.species }, { dex: '0157hs', shiny: true, built: hisuiBuilt, colours: SHINY_HISUI, species: hisui.species }], SITE); // prettier-ignore
writeLooks([{ dex: '0157-0002s', built, colours: ALTCOLOR, species: altcolor }, { dex: '0157-0002s', shiny: true, built, colours: SHINY_ALTCOLOR, species: altcolor }], ADVENTURE); // prettier-ignore
console.log(hisuiBuilt.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', '));
