// Builds the poses Meowth has for its basic attacks and its own looks of moves (engine patch 115-meowth-moves) from XxAlexsmashxX's
// Smash-style sheet "Meowth" (deviantart.com/xxalexsmashxx; kept in docs/smash). It keeps its PMD sheets for everything else, and so does
// the Alolan one (0052-0001): the author's sheet of that is the same drawings in its colours, so its poses are these, recoloured; the only
// ones of its own, how it turns up its nose, the Kanto one has too. The
// engine adds them as it loads the two (engine patch 25-sheet-art). How to do the same for another Pokémon: docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/<dex>/<Pose>.png and its markers in public/baked2/<dex>.json, <dex>: 0052s and 0052-0001s; the shiny ones' in
//   public/baked2/shiny; the poses' tables: public/adventure/anims.json
//
// How the poses are laid out and baked: smash-poses.js. The sheet draws Meowth 31 px tall, PMD 22: every pose is cut down by one SCALE, so
// that it neither swells nor shrinks as it goes from one to the other (tests/sprites/smash-poses.test.js), and takes PMD's colours. What
// its claws, paws, feet and tail leave in the air stays in the poses that strike with them, without an outline; the coins, the bombs and
// the rays of its screech are left out: the engine draws them (meowth-smash-fx.js). The head marker is at its mouth, the hands' at the
// paw, the foot or the tail it strikes with.
//
// Run from the repository root: node tools/sprites/meowth-smash.js   (it writes all of the above again each time)
const { beside, buildPose, cutPose, drawSmall, pmdSprite, smashSheet, smearOf, trunk, writeLooks } = require('./smash-poses');

const SCALE = 0.72;
/** How much a pixel of a line within the body counts as the frame is made smaller. */
const LINE_WEIGHT = 0.5;

// The sheet's colours to PMD Meowth's
const BLACK = '0,0,0', CREAM = '255,247,159', SHADE = '215,191,103', ORANGE = '223,119,31', BROWN = '167,95,31', PALE = '255,151,71', PINK = '255,143,175', ROSE = '231,63,103', GOLD = '255,247,0', OLD_GOLD = '223,183,0', WHITE = '255,255,255', RED = '200,56,56'; // prettier-ignore
const COLOURS = {
  '0,0,0': BLACK, '255,238,142': CREAM, '242,172,62': SHADE, '201,139,20': ORANGE, '161,83,17': BROWN, '254,167,64': PALE, '255,156,144': PINK, '202,112,112': ROSE,
  '252,215,26': GOLD, '252,155,26': OLD_GOLD, '254,255,216': GOLD, '255,255,255': WHITE, '157,252,255': WHITE, '248,64,32': RED, '200,35,6': RED, '134,23,4': '136,32,32',
}; // prettier-ignore
/** What a blow leaves in the air, a shade off the body's own colours, so that it is not taken for it. */
const AIR = {
  '255,238,142': '255,250,196', '242,172,62': '238,216,140', '201,139,20': '238,150,76', '161,83,17': '198,112,52', '254,167,64': '255,178,112',
  '255,255,255': '250,252,255', '157,252,255': '190,232,255',
}; // prettier-ignore
/** Which of them do: its claws, its feet and tail, its paw. (Its whiskers have no line round them: its fur is not to be taken for a paw's.) */
const LEFT_BY = { claws: ['255,255,255', '157,252,255'], foot: ['201,139,20', '161,83,17', '254,167,64'], paw: ['255,238,142', '242,172,62'] }; // prettier-ignore
/** What PMD's colours are in its shiny sheets, in those of the Alolan one, and in that one's shiny ones. */
const SHINY = {
  [CREAM]: '247,209,153', [SHADE]: '214,159,77', [ORANGE]: '208,80,104', [PALE]: '240,120,136', [PINK]: '248,112,80', [ROSE]: '168,40,56',
  '255,250,196': '250,224,182', '238,216,140': '228,182,108', '238,150,76': '226,112,132', '198,112,52': '188,84,84', '255,178,112': '246,152,162',
}; // prettier-ignore
const ALOLA = {
  [CREAM]: '198,201,219', [SHADE]: '148,154,192', [ORANGE]: '237,237,237', [BROWN]: '187,177,188', [PALE]: '237,237,237', [PINK]: '237,237,237', [ROSE]: '187,177,188',
  '255,250,196': '216,220,238', '238,216,140': '172,178,212', '238,150,76': '246,246,250', '198,112,52': '206,198,210', '255,178,112': '250,250,252',
}; // prettier-ignore
const ALOLA_SHINY = {
  [CREAM]: '143,166,216', [SHADE]: '109,132,180', [ORANGE]: '107,88,142', [BROWN]: '73,56,108', [PALE]: '107,88,142', [PINK]: '107,88,142', [ROSE]: '73,56,108',
  '255,250,196': '168,188,230', '238,216,140': '132,154,200', '238,150,76': '134,114,170', '198,112,52': '98,80,134', '255,178,112': '142,122,178',
}; // prettier-ignore

// The poses, [x, y, w, h] on the sheet, under the sheet's own headings. `base`: the y of the ground under a row, or null: each frame's
// own lowest pixel; `how`: `air`: what its claws, foot or paw leave in the air is there too (LEFT_BY), a paw's only right of `from`; what it strikes with is what reaches `far`thest forward of
// it, or highest (`up`); `blur`: it spins, without a line round it; `mouth`: where that is, if its face does not tell.
const row = (base, boxes, how) => boxes.map((box) => ({ base: base ?? box[1] + box[3], box, ...how }));
const pick = (frames, order) => order.map((i) => frames[i]);
const off = (up, frames) => frames.map((frame, i) => ({ ...frame, base: frame.base + (Array.isArray(up) ? up[i] : up) }));
/** The frames, those whose numbers are in `which` with `how` too. */
const but = (frames, which, how) => frames.map((frame, i) => (which.includes(i) ? { ...frame, ...how } : frame));
/** A leap leaves the ground and comes down again. */
const arc = (high, frames) => off(frames.map((_, i) => Math.round(Math.sin((i / (frames.length - 1)) * Math.PI) * high)), frames);
const FAR = { far: true }, UP = { up: true }, CLAW = { air: 'claws' }, FOOT = { air: 'foot', far: true }, THIN = { far: true, thin: true }; // prettier-ignore
/** Its paw leaves its fur's colours in the air, from the frame's x `from` on. */
const paw = (from) => ({ air: 'paw', from, far: true });
const JUMP = row(null, [[12, 87, 36, 32], [54, 86, 37, 33], [96, 87, 37, 32], [140, 87, 37, 32], [180, 87, 37, 32]]); // "Jump"
const RUN = row(233, [[14, 201, 32, 32], [49, 202, 36, 31], [88, 203, 38, 30], [130, 202, 36, 31], [168, 201, 34, 32], [206, 202, 34, 31], [243, 203, 34, 30], [279, 202, 30, 31]]); // "Running"
const CROUCH = row(291, [[20, 262, 29, 29], [55, 264, 29, 27], [91, 268, 30, 23], [127, 268, 31, 23], [162, 268, 32, 23]]); // "Crouch"
const JABS = row(352, [[20, 322, 24, 30], [52, 323, 34, 29], [88, 323, 34, 29], [128, 323, 28, 29], [163, 322, 27, 30], [196, 323, 32, 29], [235, 323, 32, 29], [271, 322, 24, 30], [301, 320, 27, 32], [335, 319, 33, 33], [372, 319, 31, 33], [407, 319, 31, 33]]); // "Attacks"
const AIR_KICK = row(null, [[18, 391, 27, 32], [52, 393, 33, 29], [89, 393, 31, 29], [124, 393, 31, 29]]); // its "(Aerial)"
const CLAWS = row(487, [[14, 458, 29, 29], [45, 457, 24, 30], [74, 456, 28, 31], [107, 457, 38, 30], [147, 458, 29, 29], [180, 457, 24, 30], [209, 456, 28, 31], [242, 457, 38, 30], [284, 458, 31, 29], [321, 458, 29, 29]]); // "Up + A"
const PAW_UP = row(556, [[14, 526, 27, 30], [45, 526, 24, 30], [74, 525, 28, 31], [108, 525, 27, 31]]); // "(Up Tilt)"
const LEAP_CLAW = row(null, [[16, 595, 29, 29], [47, 594, 24, 30], [76, 593, 28, 31], [109, 590, 35, 36], [148, 593, 29, 32], [180, 593, 27, 32]]); // its "(Aerial)"
const CLAW_DOWN = row(696, [[17, 666, 32, 30], [52, 667, 31, 29], [89, 667, 29, 29]]); // "Down + A"
const LOW_TAIL = row(758, [[23, 735, 30, 23], [57, 735, 38, 23], [99, 735, 38, 23]]); // "(Down Tilt)"
const SITS = row(null, [[22, 800, 30, 26]]); // its "(Aerial)"
const SMASH = row(893, [[19, 862, 33, 31], [54, 864, 33, 29], [90, 863, 38, 30], [132, 864, 31, 29], [169, 864, 29, 29]]); // "Left/Right Smash"
const TURN_KICK = row(963, [[25, 933, 24, 30], [54, 933, 42, 30], [99, 933, 42, 30], [145, 933, 24, 30]]); // "(Tilt)"
const LEAP_KICK = row(null, [[205, 933, 34, 29]]);
const DROP_KICK = row(null, [[24, 999, 27, 32], [54, 999, 33, 30], [91, 999, 31, 26], [126, 999, 31, 28]]); // its "(Aerial)"
const RIPS = row(null, [[22, 1042, 29, 29], [56, 1041, 24, 30], [109, 1040, 28, 31], [164, 1040, 24, 31], [212, 1042, 27, 32], [262, 1042, 27, 32]]); // the "(Aerial)" with three lines, without them
const ACE = row(null, [[20, 1112, 29, 29], [51, 1111, 24, 30], [80, 1110, 28, 31], [112, 1110, 26, 39], [143, 1107, 35, 36], [182, 1108, 29, 33], [212, 1111, 29, 32], [244, 1111, 27, 32]]); // "B + Up": Aerial Ace
const SLASH = row(1190, [[20, 1160, 32, 30], [55, 1161, 31, 29], [92, 1161, 29, 29], [125, 1161, 31, 29], [164, 1160, 35, 30], [202, 1160, 35, 30], [239, 1160, 24, 30], [273, 1160, 26, 30], [303, 1161, 35, 29], [341, 1161, 29, 29], [373, 1161, 28, 29]]); // "B + Left/Right": Slash
const SCREECH = row(1244, [[18, 1213, 33, 31], [66, 1215, 27, 29], [116, 1216, 27, 28], [172, 1215, 27, 29], [230, 1215, 27, 29], [277, 1215, 27, 29]]); // "B + Down": Screech, without its rays
const THROW = row(1288, [[19, 1258, 27, 30], [50, 1258, 33, 30], [86, 1257, 33, 30]]); // "B": Pay Day
const HURT = row(1350, [[18, 1322, 35, 28], [58, 1319, 35, 31], [98, 1319, 33, 31], [139, 1329, 43, 24], [189, 1323, 30, 28]]); // "Damage"
const TUMBLE = row(null, [[21, 1387, 22, 27], [47, 1387, 30, 26], [81, 1390, 27, 22], [112, 1384, 26, 30], [21, 1420, 22, 27], [47, 1421, 30, 26], [80, 1422, 27, 22], [111, 1420, 26, 30]]); // "(Rolling)"
const ROLL = row(null, [[161, 1385, 22, 25], [190, 1388, 25, 22], [222, 1385, 22, 25], [249, 1388, 25, 22]], { blur: true }); // the other
const YELL = row(null, [[294, 1383, 27, 32]]); // beside it
const COIN = row(1476, [[162, 1446, 30, 30]], { coin: true }); // "(Guarding)": behind its coin
const GRAB = row(1586, [[21, 1556, 30, 30], [55, 1556, 26, 30], [84, 1557, 29, 29], [116, 1557, 28, 29]]); // "Grab"
const TAUNT = row(1943, [[13, 1914, 29, 29], [48, 1916, 29, 27], [79, 1915, 31, 29], [135, 1909, 33, 34], [174, 1909, 33, 34]]); // "Taunt"
const CHEERS = row(2014, [[13, 1982, 36, 32], [73, 1980, 33, 34]]); // "Win", without Jessie and James
const AWAY = row(2015, [[125, 1981, 31, 34], [159, 1981, 31, 34]], { isAlolan: true }); // "Lose" on the Alolan one's sheet; here it looks the other way, away from the foe
const BOWS = row(2014, [[211, 1984, 28, 30], [241, 1985, 28, 29], [274, 1986, 28, 28], [307, 1987, 28, 27]]); // "Lose"

// Each pose sheet the engine gets (buildPose in smash-poses.js); `pmd`: the PMD sprite's anim its rows not drawn on the sheet show, its
// blow on the pose's; without it they show the pose from the side. The basic attacks' hits are in patch 115.
const POSES = {
  // basic attacks and quick moves
  PawJab: { side: but(but(pick(JABS, [0, 1, 2, 3]), [1], paw(21)), [2], THIN), ticks: [3, 4, 4, 3], hit: 1, pmd: 'Strike' },
  BackFist: { side: but(but(pick(JABS, [4, 5, 6, 7]), [1], paw(16)), [2], THIN), ticks: [3, 4, 4, 3], hit: 1, pmd: 'Strike' },
  SideKick: { side: but(but(pick(JABS, [8, 9, 10, 11]), [1], FOOT), [2, 3], FAR), ticks: [4, 4, 4, 5], hit: 1, pmd: 'Attack' },
  HopKick: { side: but(but(off([0, 6, 7, 3], AIR_KICK), [1], FOOT), [2, 3], FAR), ticks: [4, 4, 4, 5], hit: 1, pmd: 'Attack' },
  WildClaws: { side: but(but(CLAWS, [1, 2, 3, 5, 6, 7, 8], CLAW), [2, 6, 8], FAR), ticks: [3, 3, 4, 3, 3, 3, 4, 3, 5, 4], hit: 2, pmd: 'Double' },
  PawUppercut: { side: but(but(but(PAW_UP, [1], { air: 'paw', from: 0, below: 17 }), [2], { air: 'paw', from: 18 }), [2, 3], UP), ticks: [4, 3, 5, 5], hit: 2, pmd: 'Strike' },
  LeapClaw: { side: but(but(off([0, 2, 8, 14, 8, 2], LEAP_CLAW), [1, 2, 3, 4], CLAW), [2], FAR), ticks: [4, 3, 4, 4, 4, 4], hit: 2, pmd: 'Hop' },
  ClawDown: { side: but(CLAW_DOWN, [1], { ...CLAW, ...FAR }), ticks: [5, 5, 5], hit: 1, pmd: 'Strike' },
  LowTail: { side: but(but([CROUCH[2], ...LOW_TAIL], [2], FOOT), [3], FAR), ticks: [3, 4, 5, 5], hit: 2, pmd: 'Swing' },
  BellyDrop: { side: off([0, 9, 12, 5, 0, 0], [CROUCH[1], JUMP[1], SITS[0], SITS[0], SITS[0], CROUCH[1]]), ticks: [3, 4, 4, 3, 6, 3], hit: 4, pmd: 'Hop' },
  SmashClaw: { side: but(but(SMASH, [2, 3], CLAW), [3], FAR), ticks: [5, 5, 3, 5, 5], hit: 3, pmd: 'Strike' },
  TurnKick: { side: but(but(TURN_KICK, [1], FOOT), [2], THIN), ticks: [4, 4, 6, 4], hit: 1, pmd: 'Swing' },
  DropKick: { side: but(but(off([0, 8, 9, 4], DROP_KICK), [1], FOOT), [2, 3], FAR), ticks: [4, 5, 5, 4], hit: 1, pmd: 'Attack' },
  Sprints: { side: RUN, ticks: [2, 2, 2, 2, 2, 2, 2, 2], pmd: 'Walk' },
  RollsUp: { side: off(2, ROLL), ticks: [2, 2, 2, 2], pmd: 'Rotate' },
  // its moves
  AceClaws: { side: but(but(off([0, 2, 8, 14, 16, 12, 6, 2], ACE), [1, 2, 3, 4, 5, 6], CLAW), [2], FAR), ticks: [4, 3, 3, 3, 4, 4, 4, 4], hit: 2, pmd: 'Hop' },
  SlashRun: { side: but(but(SLASH, [1, 4, 9], { ...CLAW, ...FAR }), [5, 8], THIN), ticks: [4, 4, 3, 4, 4, 4, 3, 4, 4, 4, 4], hit: 1, pmd: 'Double' },
  Rips: { side: but(but(off([0, 2, 6, 8, 5, 2], RIPS), [1, 2], CLAW), [2], FAR), ticks: [4, 3, 4, 4, 4, 4], hit: 2, pmd: 'Strike' },
  Shrieks: { side: SCREECH, ticks: [6, 5, 5, 5, 5, 5], hit: 1, pmd: 'Shoot' },
  CoinThrow: { side: but(but(THROW, [1], paw(17)), [2], THIN), ticks: [5, 4, 6], hit: 1, pmd: 'Shoot' },
  CoinShield: { side: [COIN[0], COIN[0]], ticks: [6, 6], pmd: { anim: 'Hurt', frames: [0, 0] } },
  Grabs: { side: but(but(GRAB, [0], THIN), [2], { ...CLAW, ...FAR }), ticks: [5, 4, 5, 4], hit: 2, pmd: 'Strike' },
  Leaps: { side: off([0, 8, 12, 9, 3], JUMP), ticks: [3, 4, 5, 4, 4], hit: 3, pmd: 'Hop' },
  LeapKick: { side: but(off([0, 8, 8], [JUMP[0], LEAP_KICK[0], LEAP_KICK[0]]), [1, 2], FAR), ticks: [4, 5, 5], hit: 1, pmd: 'Attack' },
  Crouches: { side: CROUCH, ticks: [4, 4, 5, 6, 6], pmd: 'Charge' },
  Reels: { side: pick(HURT, [0, 1, 2]), ticks: [5, 6, 6], pmd: 'Hurt' },
  FlatOut: { side: pick(HURT, [3, 3, 4]), ticks: [8, 8, 8], pmd: 'Hurt' },
  Tumbles: { side: off(6, TUMBLE), ticks: [2, 2, 2, 2, 2, 2, 2, 2], pmd: 'Rotate' },
  Yells: { side: off(4, [YELL[0], YELL[0]]), ticks: [5, 5], pmd: 'Shoot' },
  SitsBack: { side: pick(TAUNT, [0, 1, 2, 2]), ticks: [5, 5, 7, 7], pmd: 'Charge' },
  ArmsCrossed: { side: pick(TAUNT, [3, 4]), ticks: [9, 9], pmd: 'Charge' },
  HandsOnHips: { side: [CHEERS[1], CHEERS[1]], ticks: [9, 9], pmd: 'Charge' },
  TurnsAway: { side: AWAY, ticks: [10, 10], pmd: 'Charge' },
  Bows: { side: BOWS, ticks: [6, 6, 6, 8], pmd: 'Charge' },
  Win: { viewer: [...arc(12, pick(JUMP, [0, 1, 2, 3, 4])), CHEERS[0], CHEERS[0], TAUNT[3], CHEERS[1]], ticks: [4, 4, 4, 4, 4, 10, 10, 12, 60] },
}; // prettier-ignore

const numbers = (colour) => colour.split(',').map(Number);
const img = smashSheet('meowth_sprite_sheet_by_xxalexsmashxx_dfhuuo5.png');
const alolanImg = smashSheet('meowth_alolan_sprite_sheet_by_xxalexsmashxx_dfhuz7f.png');
const colourOf = (sheet, x, y) => sheet.data.subarray((y * sheet.width + x) * 4, (y * sheet.width + x) * 4 + 3).join();
const at = (x, y) => colourOf(img, x, y);
/** The Alolan sheet's colours, where they are others, as the Kanto one's. */
const FROM_ALOLAN = { '189,192,214': '255,238,142', '149,146,160': '242,172,62', '229,229,239': '201,139,20', '194,187,192': '161,83,17' }; // prettier-ignore
/** The same of its sheet, from right to left. */
const atAlolan = ([x0, , w], x, y) => ((colour) => FROM_ALOLAN[colour] || colour)(colourOf(alolanImg, 2 * x0 + w - 1 - x, y));
const BACKGROUND = at(0, 0), AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]]; // prettier-ignore
/** The pixels of a frame as 'r,g,b' of the sheet, but for what is not its body, and the pieces that do not hang together with it: the drawing with the most of the black line (where there is none: the largest). */
function cutOut({ box, air, isAlolan }) {
  const [x0, y0, w, h] = box, read = isAlolan ? atAlolan.bind(null, box) : at; // prettier-ignore
  const px = Array.from({ length: w * h }, (_, i) => read(x0 + (i % w), y0 + Math.floor(i / w))).map((colour) => (COLOURS[colour] ? colour : null)); // prettier-ignore
  const rest = new Set(px.keys().filter((i) => px[i]));
  let largest = [], most = 0;
  for (const start of rest) {
    const part = [start];
    rest.delete(start);
    for (const i of part)
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((i % w) + dx >= 0 && (i % w) + dx < w && rest.delete(i + dy * w + dx)) part.push(i + dy * w + dx); // prettier-ignore
    const weight = part.reduce((sum, i) => sum + (px[i] === '0,0,0' ? 100 : 1), 0);
    if (weight > most) (largest = part), (most = weight);
  }
  const own = new Set(largest);
  return px.map((colour, i) => (own.has(i) || (air && LEFT_BY[air].includes(colour)) ? colour : null));
}

/** The blue round the white of its eyes. */
const EYE = '157,252,255';
/** A frame PMD's size and in its colours, as a picture of its own with 1 px round it (drawSmall), and its mouth there, [x, y]. */
function drawing(frame) {
  const { box, air, from = 0, below = 0, blur, thin } = frame, [, , w, h] = box, px = cutOut(frame), get = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? px[y * w + x] : null); // prettier-ignore
  const isLeft = (x, y) => x >= from && y >= below && LEFT_BY[air].includes(get(x, y));
  const smear = air ? smearOf({ box: [0, 0, w, h], smear: ['air'] }, (x, y) => (isLeft(x, y) ? 'air' : get(x, y) || BACKGROUND), BACKGROUND) : new Set(); // prettier-ignore
  const isAir = (x, y) => smear.has(`${x},${y}`);
  const isEdge = (x, y) => !blur && COLOURS[get(x, y)] === BLACK && AROUND.some(([dx, dy]) => !get(x + dx, y + dy) || isAir(x + dx, y + dy));
  const colourAt = (x, y) => (!get(x, y) || isEdge(x, y) ? null : isAir(x, y) ? AIR[get(x, y)] : COLOURS[get(x, y)]);
  const eyes = px.flatMap((colour, i) => (colour === EYE && !isAir(i % w, Math.floor(i / w)) ? [[i % w, Math.floor(i / w)]] : [])); // prettier-ignore
  const middle = eyes.length ? [0, 1].map((n) => eyes.reduce((sum, p) => sum + p[n], 0) / eyes.length) : [w * 0.6, h * 0.35];
  const mouth = frame.mouth || [middle[0] + 1, middle[1] + 5];
  const small = drawSmall({ w, h, scale: SCALE, colourAt, isEdge, lineWeight: LINE_WEIGHT, clearWeight: thin ? 0.45 : 1 }), toSmall = (v) => Math.floor((v + 0.5) * SCALE) + 1;
  // the slits of its eyes, 1 px wide between the whites, are lost as it is made smaller
  const isWhite = (x, y) => LEFT_BY.claws.includes(get(x, y)) && !isAir(x, y);
  px.forEach((colour, i) => {
    const x = i % w, y = Math.floor(i / w);
    if (colour === '0,0,0' && isWhite(x - 1, y) && isWhite(x + 1, y)) small.data.set([0, 0, 0, 255], (toSmall(y) * small.width + toSmall(x)) * 4);
  });
  return { small, mouth: mouth.map((v) => v * SCALE + 1) };
}

/** The poses of a row of the sheet, PMD's size. */
const BODY = new Set(Object.values(COLOURS));
const posesOf = (frames) =>
  frames.map((frame) => {
    const { small, mouth } = drawing(frame);
    const pose = cutPose({ img: small, toColour: (colour) => colour, isBody: (colour) => BODY.has(colour), head: () => [mouth] }, [0, 0, small.width, small.height], { base: Math.round((frame.base - frame.box[1]) * SCALE) + 2 }); // prettier-ignore
    const points = Array.from(pose.body, (on, i) => on && [i % pose.w, Math.floor(i / pose.w)]).filter(Boolean);
    const [x, y] = points.reduce((best, p) => ((frame.up ? best[1] - p[1] : p[0] - best[0]) > 0 ? p : best));
    return { ...pose, centroid: trunk(pose), ...((frame.far || frame.up) && { marks: { rh: { x, y }, lh: { x, y } } }) };
  });

/** `read`, which reads each of its PMD sheets once only: many poses share one. */
const once = (read, kept = new Map()) => (anim) => kept.get(anim) || kept.set(anim, read(anim)).get(anim);
/** The poses with the PMD sprite `dex` in the rows the sheet has none for, the sheet's own in `colours`. */
function lookOf(dex, colours) {
  const { species, table, pmdSheet, pmdMarkers } = pmdSprite(dex, ...(dex === '0052' ? ['public/assets/sprites/anims.json'] : [])); // (the site's own species)
  const inColour = (poses) => poses.map((pose) => ({ ...pose, px: paint(pose.px, colours) }));
  const look = { poses: (frames) => inColour(posesOf(frames)), table, pmdSheet: once(pmdSheet), pmdMarkers: once(pmdMarkers) };
  const built = Object.entries(POSES).map(([name, spec]) => {
    const pmd = typeof spec.pmd === 'string' ? { anim: spec.pmd, frames: beside(species.anims[spec.pmd], spec.ticks.length, spec.hit) } : spec.pmd; // prettier-ignore
    return buildPose(name, { ...spec, pmd }, look);
  });
  return { species, built };
}
/** A picture's pixels with each colour of `colours` in the one it stands for. */
function paint(px, colours) {
  const out = Uint8Array.from(px);
  for (let o = 0; o < out.length; o += 4) if (out[o + 3]) out.set(numbers(colours[out.subarray(o, o + 3).join()] || out.subarray(o, o + 3).join()), o);
  return out;
}
/** PMD's sheets of one of them shiny: what became of each of its colours. */
const shades = (colours) => new Map(Object.entries(colours).map(([colour, to]) => [colour, numbers(to)]));
/** From the Alolan one's colours to its shiny one's. */
const ALOLAN_TO_SHINY = { ...Object.fromEntries(Object.keys(ALOLA).map((colour) => [ALOLA[colour], ALOLA_SHINY[colour]])), '106,111,143': '79,95,130', '54,58,83': '46,63,98', '109,107,113': '73,56,108' }; // prettier-ignore
const kanto = lookOf('0052', {}), alola = lookOf('0052-0001', ALOLA); // prettier-ignore
writeLooks([
  { dex: '0052s', ...kanto },
  { dex: '0052s', shiny: true, ...kanto, colours: shades({ ...SHINY, '183,135,39': '178,125,46', '119,63,0': '152,64,0' }) },
  { dex: '0052-0001s', ...alola },
  { dex: '0052-0001s', shiny: true, ...alola, colours: shades(ALOLAN_TO_SHINY) },
]);
console.log(kanto.built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', '));
