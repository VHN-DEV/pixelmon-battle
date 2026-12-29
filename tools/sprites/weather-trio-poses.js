// Builds the poses Primal Groudon and Primal Kyogre strike and breathe in (engine patch 90-weather-trio-poses) from Jhony Ryu's sheets
// "Groudon Primigenio" and "Kyogre Primigenio" (deviantart.com/jhony-rex; kept in docs/smash). They keep their PMD sheets for everything
// else; the engine adds these poses to them as it loads them (engine patch 25-sheet-art).
//
//   public/baked2/<dex>s/<Pose>.png and its markers in public/baked2/<dex>s.json, for 0382-0001 (Kyogre) and 0383-0001 (Groudon)
//   the same in public/baked2/shiny
//   the poses' table: public/adventure/anims.json, <dex>s
//
// The sheets are drawn over PMD's own drawings, in PMD's size, each pixel 4 x 4, in other colours: they become PMD's, so that the markings are
// those that light up (patch 88-primal-markings). They have five directions, the ones facing left are mirrored, and one frame for an attack
// and one for being hurt: a pose is made of these, of a beat of Kyogre's fins, and of PMD's own frames before and after.
//
// Run from the repository root: node tools/sprites/weather-trio-poses.js   (it writes all of the above again each time)
const path = require('node:path');
const { readPng } = require('./png');
const { blankSheet, bakeSheet } = require('./sheets');
const { ROOT, OUTLINE, smashSheet, pmdSprite, writeLooks } = require('./smash-poses');

const PIXEL = 4;
const DIRECTIONS = 8;
/** The panels the drawings stand on, and their frames. */
const PANEL = new Set(['78,99,75', '19,32,22', '68,120,67']);

// A drawing, by direction from Down to Up: [x, y, w, h] on the sheet in its pixels, and the point of it that is over the shadow's mark.
const GROUDON = {
  sheet: 'groudon_primigenio_by_jhony_rex_dn96wef.png',
  dex: '0383-0001',
  colours: {
    '0,0,0': '0,0,0', '213,81,98': '215,63,0', '193,61,78': '159,0,0', '153,21,38': '159,0,0', '222,116,130': '255,135,95', '238,155,115': '254,249,187', '254,248,188': '254,249,187',
    '39,30,49': '62,56,67', '59,50,69': '62,56,67', '99,90,109': '89,82,99', '123,113,136': '121,111,125',
    '64,96,104': '71,103,111', '120,136,144': '127,143,151', '168,176,184': '175,183,191', '168,192,200': '175,183,191', '208,216,216': '215,223,223', '248,248,248': '255,255,255', '255,255,255': '255,255,255',
    '208,56,0': '215,63,0', '255,127,39': '255,127,39', // the fire in its mouth
  },
  shiny: {
    '215,63,0': '71,71,79', '159,0,0': '55,55,55', '255,135,95': '95,95,103',
    '71,103,111': '87,95,0', '127,143,151': '128,119,39', '175,183,191': '211,195,32', '215,223,223': '199,167,0', '255,255,255': '239,239,103',
  },
  drawings: {
    // "Ataque": down on all fours, its jaws open. marks: its mouth (from behind the top of its head), its claws, its middle, from the shadow's mark
    slam: [
      { box: [223, 55, 52, 48], at: [24.5, 38.5], marks: { head: [0, 5], lh: [-16, 1], rh: [20, 1], center: [0, -12] } },
      { box: [279, 49, 51, 57], at: [26.5, 53.5], marks: { head: [9, -1], lh: [19, -13], rh: [-8, -3], center: [0, -20] } },
      { box: [332, 61, 68, 41], at: [32.5, 35.5], marks: { head: [27, -9], lh: [20, -7], rh: [16, 0], center: [0, -16] } },
      { box: [238, 109, 57, 43], at: [30.5, 39.5], marks: { head: [16, -32], lh: [22, -13], rh: [-8, -30], center: [-3, -18] } },
      { box: [317, 114, 50, 37], at: [24.5, 33.5], marks: { head: [0, -29], lh: [22, -12], rh: [-21, -12], center: [0, -14] } },
    ],
    // "Dañado": reeling back, an arm flung up
    reel: [
      { box: [228, 185, 50, 42], at: [21.5, 36.5], marks: { head: [-13, -19], lh: [-10, -4], rh: [-5, -32], center: [0, -15] } },
      { box: [281, 186, 50, 38], at: [28.5, 28.5], marks: { head: [11, -17], lh: [16, 0], rh: [-8, -18], center: [0, -13] } },
      { box: [334, 181, 55, 50], at: [29.5, 45.5], marks: { head: [17, -21], lh: [3, -41], rh: [11, -9], center: [-1, -20] } },
      { box: [245, 232, 54, 44], at: [29.5, 37.5], marks: { head: [10, -33], lh: [19, -18], rh: [-6, -22], center: [-3, -16] } },
      { box: [319, 232, 48, 43], at: [20.5, 40.5], marks: { head: [2, -36], lh: [20, -28], rh: [-10, -20], center: [0, -18] } },
    ],
  },
  poses: {
    // both arms up, and down on the ground with all its weight
    QuakeSlam: { frames: ['Charge 1', 'Charge 3', 'Charge 5', 'slam', 'slam', 'Idle 0'], ticks: [4, 4, 8, 4, 12, 5], hit: 3 },
    // one arm back, and its claws down
    ClawCrash: { frames: ['Idle 0', 'reel', 'slam', 'slam', 'Idle 0'], ticks: [2, 8, 4, 8, 5], hit: 2 },
    // it breathes in and out, its jaws wide open; shaking as it does (back 1 px)
    LowRoar: { frames: ['Charge 1', 'Charge 3', 'slam', 'slam back', 'Idle 0'], ticks: [4, 6, 10, 10, 5], hit: 2 },
  },
}; // prettier-ignore

const KYOGRE = {
  sheet: 'kyogre_primigenio_by_jhony_rex_dn96wlc.png',
  dex: '0382-0001',
  colours: {
    '0,0,0': '0,0,0', '19,37,64': '40,37,106', '37,70,120': '40,37,106', '75,99,160': '59,56,134', '95,117,177': '90,81,153', '0,96,176': '59,56,134',
    '243,238,192': '255,243,173', '233,198,154': '245,194,107', '95,169,176': '119,182,225', '132,189,193': '119,182,225', '70,137,142': '76,140,167', '197,84,126': '163,74,106', '198,127,144': '188,112,140',
    '64,96,104': '127,143,151', '120,136,144': '127,143,151', '160,184,192': '175,183,191', '168,176,184': '175,183,191', '176,208,208': '215,223,223', '208,216,216': '215,223,223', '248,248,248': '255,255,255', '255,255,255': '255,255,255',
    '255,98,90': '255,98,90', // its eyes
  },
  shiny: { '40,37,106': '55,55,55', '59,56,134': '71,71,79', '90,81,153': '95,95,103', '119,182,225': '247,223,95', '76,140,167': '191,167,79' },
  /** The white tips of its fins are pink on the shiny one, its belly and its chin stay white: tips are this far from the line of its body. */
  shinyTips: { from: 9.5, colours: { '127,143,151': '95,95,103', '175,183,191': '163,74,106', '215,223,223': '163,74,106', '255,255,255': '183,79,183' } },
  drawings: {
    // "Movimiento": its fins down, level and up
    down: [{ box: [12, 90, 55, 37], at: [27.5, 28.5] }, { box: [9, 139, 56, 46], at: [27.5, 29.5] }, { box: [14, 196, 49, 41], at: [28.5, 23.5] }, { box: [15, 248, 54, 42], at: [27.5, 24.5] }, { box: [13, 297, 53, 39], at: [26.5, 27.5] }],
    level: [{ box: [75, 89, 63, 38], at: [31.5, 30.5] }, { box: [76, 137, 60, 47], at: [27.5, 32.5] }, { box: [81, 193, 49, 42], at: [28.5, 27.5] }, { box: [81, 247, 58, 41], at: [28.5, 26.5] }, { box: [76, 298, 61, 37], at: [30.5, 26.5] }],
    up: [{ box: [145, 88, 57, 40], at: [28.5, 32.5] }, { box: [143, 135, 58, 42], at: [27.5, 35.5] }, { box: [148, 192, 49, 37], at: [28.5, 29.5] }, { box: [149, 243, 56, 40], at: [27.5, 31.5] }, { box: [145, 299, 57, 35], at: [28.5, 26.5] }],
    // "Dañado": its fins folded up
    folded: [{ box: [223, 171, 55, 40], at: [27.5, 33.5] }, { box: [288, 167, 51, 43], at: [22.5, 36.5] }, { box: [347, 172, 45, 39], at: [25.5, 30.5] }, { box: [246, 218, 55, 37], at: [26.5, 29.5], marks: { head: [9, -13], lh: [-16.5, -19.5], rh: [18.5, -4.5], center: [0, -10] } }, { box: [321, 228, 55, 29], at: [27.5, 25.5] }],
    // "Ataque": they beat, its mouth open
    strike: [{ box: [218, 56, 63, 35], at: [31.5, 27.5] }, { box: [289, 50, 59, 38], at: [27.5, 29.5] }, { box: [356, 50, 49, 46], at: [28.5, 28.5] }, { box: [246, 99, 57, 45], at: [27.5, 27.5] }, { box: [316, 103, 61, 40], at: [30.5, 28.5] }],
  },
  poses: {
    // its fins fold up, and come down on the foe
    FinCrash: { frames: ['level', 'up', 'folded', 'strike', 'down', 'level'], ticks: [2, 3, 7, 4, 7, 4], hit: 3 },
    // one great beat of them, and it bellows, shaking (back 1 px)
    Bellow: { frames: ['down', 'level', 'up', 'strike', 'strike back', 'level'], ticks: [5, 4, 6, 10, 10, 5], hit: 3 },
    // it shoots through the water, beat after beat
    FinSurge: { frames: ['up', 'level', 'down', 'level'], ticks: [3, 2, 4, 2] },
  },
}; // prettier-ignore

/** The colours of a drawing on the sheet, 'r,g,b', or nothing where it shows the panel: at(x, y) in px of its box. */
function reader({ sheet }) {
  const img = smashSheet(sheet);
  return ([x0, y0]) => (x, y) => {
    const o = ((y0 + y) * PIXEL * img.width + (x0 + x) * PIXEL) * 4, colour = img.data.subarray(o, o + 3).join();
    return PANEL.has(colour) ? null : colour;
  };
}

/** How far a point is from the line between two others. */
function distance([x, y], [ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - ax - dx * t, y - ay - dy * t);
}

/** Everything of a Pokémon that a pose's frame can be: get(frame, direction) gives { w, h, colourAt, at: over the shadow's mark, marks: from there }. */
function framesOf(mon, isShiny) {
  const { species, table, pmdSheet, pmdMarkers } = pmdSprite(mon.dex), drawn = reader(mon), read = new Map(), outline = OUTLINE.join();
  const pmd = (anim) => {
    if (!read.has(anim)) read.set(anim, { img: isShiny ? readPng(path.join(ROOT, `public/baked2/shiny/${mon.dex}/${anim}.png`)) : pmdSheet(anim), ...pmdMarkers(anim) });
    return read.get(anim);
  };
  const fromPmd = (anim, col, row) => {
    const { img, offs, shad } = pmd(anim), { w, h } = table[anim], { centroid: mark } = shad[row][col];
    const colourAt = (x, y) => {
      const o = ((row * h + y) * img.width + col * w + x) * 4, colour = img.data[o + 3] && img.data.subarray(o, o + 3).join();
      return colour && colour !== outline ? colour : null; // (the line of the bake is drawn again)
    };
    return { w, h, colourAt, at: [mark.x, mark.y], marks: Object.fromEntries(['head', 'lh', 'rh', 'center'].map((name) => [name, [offs[row][col][name].x - mark.x, offs[row][col][name].y - mark.y]])) };
  };
  const fromSheet = (name, back, row) => {
    const isMirrored = row > 4, { box, at, marks = fromPmd('Idle', 0, isMirrored ? 8 - row : row).marks } = mon.drawings[name][isMirrored ? 8 - row : row], [, , w, h] = box;
    // (its body: from its head through its middle, and on to its tail)
    const seen = drawn(box), isTip = (x, y) => mon.shinyTips && distance([x - at[0], y - at[1]], marks.head, marks.center.map((c, i) => 1.6 * c - 0.6 * marks.head[i])) > mon.shinyTips.from;
    const colourAt = (atX, y) => {
      const x = isMirrored ? w - 1 - atX : atX, colour = seen(x, y), to = mon.colours[colour];
      if (colour && !to) throw new Error(`${mon.sheet}: no colour for ${colour}`);
      if (!to || !isShiny) return to;
      return (isTip(x, y) && mon.shinyTips.colours[to]) || mon.shiny[to] || to;
    };
    const way = ((90 - 45 * row) * Math.PI) / 180, by = back ? [Math.round(Math.cos(way)), Math.round(Math.sin(way))] : [0, 0]; // (so far against the way it looks)
    return { w, h, colourAt, at: [(isMirrored ? w - 1 - at[0] : at[0]) + by[0], at[1] + by[1]], marks: Object.fromEntries(Object.entries(marks).map(([mark, [x, y]]) => [mark, [(isMirrored ? -x : x) - by[0], y - by[1]]])) };
  };
  return {
    species,
    get: (frame, row) => {
      const [name, more] = frame.split(' ');
      return mon.drawings[name] ? fromSheet(name, more === 'back', row) : fromPmd(name, +more, row);
    },
  };
}

/** A pose as writeLooks takes it: every frame's shadow's mark on the same place of its cell. */
function buildPose(name, { frames, ticks, hit = null }, get) {
  const cells = Array.from({ length: DIRECTIONS }, (_, row) => frames.map((frame) => get(frame, row))), all = cells.flat();
  const reach = (side) => Math.ceil(Math.max(...all.map(side))) + 2; // (room for the line round it, and the clear edge)
  const wide = Math.max(reach(({ at }) => at[0]), reach(({ at, w }) => w - at[0])), up = reach(({ at }) => at[1]), down = reach(({ at, h }) => h - at[1]);
  const w = 8 * Math.ceil(wide / 4), h = 8 * Math.ceil((up + down) / 8), mark = { x: w / 2 - 0.5, y: up + 0.5 };
  const img = blankSheet(w * frames.length, h * DIRECTIONS), offs = [], shad = [];
  cells.forEach((row, r) => {
    offs.push([]);
    shad.push([]);
    row.forEach(({ colourAt, at, marks, w: fw, h: fh }, col) => {
      const left = Math.round(mark.x - at[0]), top = Math.round(mark.y - at[1]);
      for (let y = 0; y < fh; y++)
        for (let x = 0; x < fw; x++) {
          const colour = colourAt(x, y);
          if (colour) img.data.set([...colour.split(',').map(Number), 255], ((r * h + top + y) * img.width + col * w + left + x) * 4);
        }
      const placed = Object.fromEntries(Object.entries(marks).map(([key, [x, y]]) => [key, { x: mark.x + x, y: mark.y + y }]));
      offs[r].push({ ...placed, centroid: placed.center });
      shad[r].push({ centroid: mark });
    });
  });
  return { name, img: bakeSheet(img, w, h), w, h, markers: { offs, shad }, durations: ticks, hit };
}

writeLooks(
  [GROUDON, KYOGRE].flatMap((mon) =>
    [false, true].map((shiny) => {
      const { species, get } = framesOf(mon, shiny), built = Object.entries(mon.poses).map(([name, pose]) => buildPose(name, pose, get));
      console.log(`${mon.dex}${shiny ? ' shiny' : ''}: ${built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', ')}`);
      return { dex: `${mon.dex}s`, shiny, built, species };
    }),
  ),
);
