// Draws what nobody has drawn yet of Mewtwo's Mega Evolutions: Mega Mewtwo X out of Jhony Ryu's drawings, the poses of Mega Mewtwo Y's
// moves out of XxAlexsmashxX's Smash-style sheet (mewtwo-smash-sheets.js), which has it in the air. (Its Shadow sheet has the Shadow's Mega
// Mewtwo X too, from the side only and twice as large as this one: made as small, its face and hands are a blur.)
//
//   0150-0001  Mega Mewtwo X          all its sheets, those of its moves with them, normal and shiny (mewtwo-x-body.js)
//   0150-0004  Shadow Mega Mewtwo X   the same in the Shadow's colours, and its portrait
//   0150-0008  Shadow Mega Mewtwo Y   the same: Mega Mewtwo Y's (0150-0002) in the Shadow's colours
//   0150-0002s (shiny too), 0150-0008s: the poses of Mega Mewtwo Y's moves (engine patch 54-mewtwo-moves), frame for frame as Mewtwo's own
//   (mewtwo-smash.js, which is run first)
//
// Shadow Mewtwo's Mega Evolutions: black where the plain ones are violet, and orange crystal at the tail's end and the horns' tips.
// Mega Mewtwo Y's drawings are brought to the size of the sprite they join, so that no pose swells or shrinks it (FLOATING).
//
// Run from the repository root: node tools/sprites/mewtwo-megas.js   (it writes all of the above again each time)
const fs = require('node:fs');
const path = require('node:path');
const { readPng, writePng } = require('./png');
const { writeJsonEntry } = require('./sheets');
const { ROOT, buildPose, writeLooks } = require('./smash-poses');
const { SHEETS, posesOf, pmdSprite } = require('./mewtwo-smash-sheets');
const { writeBody } = require('./mewtwo-x-body');

const PUBLIC = path.join(ROOT, 'public');
const FLOATING = 0.66; // times its size on the sheet

const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]]; // prettier-ignore

const isIn = (boxes = [], x, y) => boxes.some(([bx, by, w, h]) => x >= bx && y >= by && x < bx + w && y < by + h);

// The normal sheet's Mega Mewtwo Y, in the air: upright, its hands before it and at its sides; a palm out, twice; leaning back; flying,
// three times; coming to a stop; and upright again.
const Y = [[27, 2917, 36, 41], [68, 2918, 35, 39], [109, 2917, 33, 43], [145, 2914, 48, 48], [197, 2914, 47, 49], [249, 2914, 37, 44], [290, 2917, 91, 33], [391, 2916, 73, 35], [469, 2916, 74, 38], [547, 2914, 54, 46], [605, 2916, 49, 47], [658, 2916, 49, 48], [710, 2917, 50, 46]].map((box) => ({ box, base: 2963, hand: [0.5, 0.8] })); // prettier-ignore
Y[2].tailEnd = [[109, 2930, 9, 7], [109, 2943, 9, 9]]; // (seen on both sides of its hand)
/** Its colours there to PMD's. */
const Y_COLOURS = {
  '238,230,238': '255,255,255', '246,246,246': '255,255,255', '180,172,197': '215,223,223', '131,123,156': '151,159,167', '184,128,221': '215,151,223',
  '137,96,165': '175,111,183', '99,69,119': '135,63,135', '172,50,50': '221,60,92', '0,0,0': '0,0,0',
}; // prettier-ignore

/** What cuts a frame of Mega Mewtwo Y out of the sheet: its picture, in PMD's colours or the Shadow's, and its eyes (posesOf). */
const drawingY = (isShadow) => ({ box: [x0, y0, w, h], tailEnd }) => {
  const { img } = SHEETS.normal, data = new Uint8Array(w * h * 4), eyes = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const o = ((y0 + y) * img.width + x0 + x) * 4, colour = img.data.subarray(o, o + 3).join(), to = Y_COLOURS[colour];
      if (!to) continue;
      data.set([...to.split(',').map(Number), 255], (y * w + x) * 4);
      if (colour === '172,50,50') eyes.push([x, y, colour, to]);
    }
  const picture = { width: w, height: h, data };
  return { img: isShadow ? asShadowY(picture, w, h, tailEnd?.map(([x, y, ...size]) => [x - x0, y - y0, ...size])) : picture, eyes };
};

const rgb = (colour) => colour.split(',').map(Number);

/** What a Mega Evolution's colours are when it is shiny ('r,g,b' → [r, g, b]): read off its Idle sheets. */
function shinyColours(dex) {
  const plain = readPng(path.join(PUBLIC, `assets/sprites/${dex}/Idle-Anim.png`)).data, shiny = readPng(path.join(PUBLIC, `baked2/shiny/${dex}/Idle.png`)).data;
  const colours = new Map();
  for (let o = 0; o < plain.length; o += 4) if (plain[o + 3]) colours.set(plain.subarray(o, o + 3).join(), [...shiny.subarray(o, o + 3)]);
  return colours;
}

/** Pictures of Mega Mewtwo Y in its Shadow's colours, frames `w` x `h`: black fur, and the end of what hangs from its head crystal: its
 *  outer half, or what `ends` (boxes) hold. */
function asShadowY(img, w, h, ends) {
  const BODY = { '255,255,255': '71,94,117', '215,223,223': '60,74,98', '151,159,167': '41,48,66', '127,135,151': '41,48,66' };
  const FUR = { '215,151,223': '33,38,53', '175,111,183': '24,26,38', '135,63,135': '16,17,26' };
  const CRYSTAL = { '215,151,223': '255,216,96', '175,111,183': '253,162,66', '135,63,135': '203,115,52' };
  const out = { ...img, data: Uint8Array.from(img.data) };
  for (let top = 0; top < img.height; top += h)
    for (let left = 0; left < img.width; left += w) {
      const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h || !img.data[((top + y) * img.width + left + x) * 4 + 3] ? '' : img.data.subarray(((top + y) * img.width + left + x) * 4, ((top + y) * img.width + left + x) * 4 + 3).join());
      const put = (x, y, colour) => out.data.set(rgb(colour), ((top + y) * img.width + left + x) * 4);
      // its violet parts; the largest is the tail
      const parts = [], seen = new Set();
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          if (BODY[at(x, y)]) put(x, y, BODY[at(x, y)]);
          if (!FUR[at(x, y)]) continue;
          put(x, y, FUR[at(x, y)]);
          if (!seen.has(`${x},${y}`)) parts.push(spread([[x, y]], (nx, ny) => FUR[at(nx, ny)], seen));
        }
      const tail = parts.sort((a, b) => b.length - a.length)[0];
      if (!tail) continue;
      if (ends) {
        for (const [x, y] of parts.flat()) if (isIn(ends, x, y)) put(x, y, CRYSTAL[at(x, y)]);
        continue;
      }
      // from where it joins the head, or the nearest there is to it, on to its end
      const joins = tail.filter(([x, y]) => AROUND.some(([dx, dy]) => BODY[at(x + dx, y + dy)]));
      const away = spread(joins.length ? joins : [tail[0]], (x, y) => FUR[at(x, y)], new Set()), end = away[away.length - 1][2];
      for (const [x, y, steps] of away) if (steps > end / 2) put(x, y, CRYSTAL[at(x, y)]);
    }
  return out;
}

/** The places joined to `starts` that `isPart`, nearest first, [x, y, steps away]; they are added to `seen`. */
function spread(starts, isPart, seen) {
  const found = starts.map(([x, y]) => [x, y, 0]);
  for (const [x, y] of found) seen.add(`${x},${y}`);
  for (const [x, y, steps] of found)
    for (const [dx, dy] of AROUND) {
      const key = `${x + dx},${y + dy}`;
      if (seen.has(key) || !isPart(x + dx, y + dy)) continue;
      seen.add(key);
      found.push([x + dx, y + dy, steps + 1]);
    }
  return found;
}

/**
 * A portrait in the Shadow's colours, its background as it is.
 * @param {string} from  the dex it is of
 * @param {string} dex  the Shadow's
 * @param {number[][]} white  boxes, [x, y, w, h]: the white of its eye
 * @param {number[][]} [iris]  its iris, where it is blue
 * @param {number[][]} [horns]  its horns: crystal
 */
function shadowPortrait(from, dex, white, iris, horns) {
  const SKIN = {
    '247,239,255': '96,114,123', '248,239,255': '96,114,123', '231,223,247': '79,95,113', '205,191,215': '63,74,90', '199,191,215': '63,74,90', '185,175,191': '59,67,84',
    '175,175,191': '59,67,84', '159,159,167': '51,54,72', '134,127,151': '51,54,72', '127,135,151': '51,54,72', '103,111,119': '41,43,58', '79,87,95': '30,31,42',
    '55,55,79': '30,31,42', '194,164,185': '51,54,72', '184,134,160': '44,46,62', '165,132,153': '44,46,62', '144,101,118': '36,38,50',
  }; // prettier-ignore
  const HORN = { '247,239,255': '255,240,170', '231,223,247': '255,216,96', '199,191,215': '253,162,66', '175,175,191': '253,162,66', '55,55,79': '151,68,0' };
  const IRIS = { '121,189,198': '135,63,135', '69,132,141': '102,74,140' };
  const img = readPng(path.join(PUBLIC, 'assets/portraits', `${from}_Normal.png`));
  for (let i = 0; i < img.width * img.height; i++) {
    const colour = img.data.subarray(i * 4, i * 4 + 3).join(), x = i % img.width, y = Math.floor(i / img.width);
    const to = isIn(iris, x, y) && IRIS[colour] ? IRIS[colour] : isIn(white, x, y) ? null : SKIN[colour] && isIn(horns, x, y) ? HORN[colour] || '203,115,52' : SKIN[colour];
    if (to) img.data.set(rgb(to), i * 4);
  }
  writePng(path.join(PUBLIC, 'assets/portraits', `${dex}_Normal.png`), img);
}

// Each pose of its moves: its frames, as many as Mewtwo's own pose has and striking with it; and which of its own animations is seen from
// the front and from behind. A pose missing here is played by one of those too (PB_MT_STAND_INS, patch 54).
const POSES = {
  PsiPalm: { frames: [5, 3, 0, 5, 4, 2, 12], own: 'Double' },
  TailLash: { frames: Array(10).fill(1), own: 'Charge' }, // (Iron Tail holds its first frame)
  BodySpark: { frames: [0, 1, 0, 1, 5, 4], own: 'Charge' },
  Drift: { frames: [7, 8, 7, 8, 7, 8], own: 'Walk' },
  PsyLunge: { frames: [1, 6, 7, 8, 7, 8, 9, 10], own: 'Attack' },
  TwinPalm: { frames: [2, 0, 1, 0, 3, 4, 3, 5, 12], own: 'Shoot' },
  MindGrip: { frames: [12, 5, 5, 3, 4, 9], own: 'Shoot' },
  ArmsOpen: { frames: [0, 1, 0, 3, 4, 12], own: 'Charge' },
  HandRaise: { frames: [10, 5, 5, 5, 5, 3, 4, 9], own: 'Charge' },
  CallDown: { frames: [5, 5, 3, 4, 9], own: 'Shoot' },
  PalmThrust: { frames: [0, 1, 1, 2, 3, 4, 9], own: 'Attack' },
  Uppercut: { frames: [0, 1, 2, 3, 4, 5, 10, 12], own: 'Attack' },
  BladeDance: { frames: [5, 5, 3, 5, 4, 9, 12], own: 'Double' },
  CurlFloat: { frames: [0, 1, 0, 1, 0, 1, 0, 12], own: 'Charge' },
  PsyFlare: { frames: [10, 11, 12, 11, 12, 10], own: 'Charge' },
  RedStare: { frames: [10, 5, 3, 4, 3, 9, 12], own: 'Shoot' },
  LifeGrab: { frames: [0, 1, 3, 4, 5, 12], own: 'Attack' },
  Win: { frames: [0, 1, 0, 1, 2, 5, 5, 11, 12, 11, 12, 11, 12], own: 'Charge' },
}; // prettier-ignore

/** Which frames of an animation of its own go with `count` frames that strike on `hit`: up to its own blow, and on to its end. */
function alongside({ durations, hit: ownHit }, count, hit) {
  const last = durations.length - 1, along = (i, n, from, to) => Math.round(from + ((to - from) * i) / Math.max(1, n));
  return Array.from({ length: count }, (_, i) => (hit == null || ownHit == null ? along(i, count - 1, 0, last) : i < hit ? along(i, hit, 0, ownHit) : along(i - hit, count - 1 - hit, ownHit, last)));
}

/** Mega Mewtwo Y's poses, or its Shadow's, as writeLooks takes them. poses: posesOf's. */
function build(dex, poses) {
  const pmd = pmdSprite(dex), mewtwo = pmdSprite('0150s').table;
  const built = Object.entries(POSES).map(([name, { own, frames }]) => {
    const { durations: ticks, hit } = mewtwo[name];
    return buildPose(name, { side: frames.map((i) => Y[i]), ticks, hit, pmd: { anim: own, frames: alongside(pmd.table[own], ticks.length, hit) } }, { poses, ...pmd });
  });
  return { dex: `${dex}s`, built, species: pmd.species };
}

/** Adds the Shadow look of a Mega Evolution to species.json: a skin of it, all else the same. */
function addSkin(parent, dex, credit) {
  const { w, h } = pmdSprite(dex).table.Idle, file = path.join(PUBLIC, 'adventure/species.json'), icon = { file: `assets/sprites/${dex}/Idle-Anim.png`, w, h };
  const own = JSON.parse(fs.readFileSync(file))[parent];
  writeJsonEntry(file, `${parent}shadow`, { ...own, key: `${parent}shadow`, dex, faces: ['Normal'], idleH: h, icon, skinOf: parent, skin: 'Shadow', credit });
}

function main() {
  writeBody('0150-0001');
  writeBody('0150-0004', true);

  // Shadow Mega Mewtwo Y
  const [from, to] = ['0150-0002', '0150-0008'].map((dex) => path.join(PUBLIC, 'assets/sprites', dex));
  fs.cpSync(from, to, { recursive: true });
  for (const [name, { w, h, copyOf }] of Object.entries(pmdSprite('0150-0002').table)) if (!copyOf) writePng(path.join(to, `${name}-Anim.png`), asShadowY(readPng(path.join(from, `${name}-Anim.png`)), w, h));
  writeJsonEntry(path.join(PUBLIC, 'adventure/anims.json'), '0150-0008', JSON.parse(fs.readFileSync(path.join(PUBLIC, 'adventure/anims.json')))['0150-0002']);

  const look = (isShadow) => posesOf(drawingY(isShadow), { isBody: () => true, scale: FLOATING, eyes: ['172,50,50'] }), megaY = build('0150-0002', look(false));
  writeLooks([megaY, { ...megaY, shiny: true, colours: shinyColours('0150-0002') }, build('0150-0008', look(true))]);

  shadowPortrait('0150-0001', '0150-0004', [[19, 21, 2, 4]], [[19, 21, 5, 6]], [[2, 0, 4, 9], [6, 0, 3, 8], [9, 0, 2, 6], [11, 0, 2, 4], [26, 0, 3, 7], [29, 0, 3, 8], [32, 0, 3, 7]]); // prettier-ignore
  shadowPortrait('0150-0002', '0150-0008', [[19, 24, 2, 4]]);
  addSkin('mewtwomegax', '0150-0004', 'Jhony Ryu (deviantart.com/jhony-rex)');
  addSkin('mewtwomegay', '0150-0008', 'XxAlexsmashxX (deviantart.com/xxalexsmashxx)');
}

if (require.main === module) main();
