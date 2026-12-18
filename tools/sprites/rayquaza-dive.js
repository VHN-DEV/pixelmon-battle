// Builds Rayquaza's "Dive" animation, the pose of Dragon Ascent's dive (engine patch 05-dragon-ascent plays it): its body stretched
// long as it lunges. The pose is the artists' own: frames 3-8 of each version's Attack sheet, where it is drawn at full stretch in all
// 8 directions (whiskers and Mega Rayquaza's ribbons whole). They are copied pixel for pixel, only moved so that the body's middle is
// where the dive's path runs (the Attack frames hold it forward of the anchor, as it strikes from where it stood).
//
//   normal 0384, Mega 0384-0001, Altcolor 0384-0002: assets/sprites/<dex>/Dive-Anim / -Offsets / -Shadow.png, AnimData.xml and the
//     animation table (assets/sprites/anims.json, or adventure/anims.json for the adventure's species)
//   shiny 0384 and shiny Mega 0384-0001: baked2/shiny/<dex>/Dive.png and its markers in baked2/shiny/<dex>.json
//
// Run from the repository root: node tools/sprites/rayquaza-dive.js   (it writes all of the above again each time)
const fs = require('node:fs');
const path = require('node:path');
const { readPng, writePng } = require('./png');
const { ROWS, blankSheet, readMarkers, markerGrid, editJson, editJsonEntry, addToAnimData } = require('./sheets');

const ROOT = path.resolve(__dirname, '..', '..');
const SOURCE = { anim: 'Attack', w: 176, h: 144, frames: [3, 4, 5, 6, 7, 8] }; // the frames at full stretch
const FRAME = 192; // the Dive frames are square, room for the long body pointing any way
const ANCHOR = { x: 96, y: 124 }; // where the shadow's centre (the engine's anchor) goes in a frame
const LIFT = 22; // the body's middle sits this far above the anchor, where the engine takes a body to be
const DIVE = { w: FRAME, h: FRAME, durations: [3, 3, 3, 3, 3, 3], rush: null, hit: null, ret: null, file: 'Dive-Anim.png' };

const sprites = (dex, file) => path.join(ROOT, 'public/assets/sprites', dex, file);
const shinyDir = (dex) => path.join(ROOT, 'public/baked2/shiny', dex);
const JOBS = [
  { dex: '0384', table: 'public/assets/sprites/anims.json' },
  { dex: '0384-0001', table: 'public/adventure/anims.json' },
  { dex: '0384-0002', table: 'public/adventure/anims.json' },
  { dex: '0384', shiny: true },
  { dex: '0384-0001', shiny: true },
];

// ---------- the body's middle ----------

const opaque = (img, col, row) => {
  const mask = new Uint8Array(SOURCE.w * SOURCE.h);
  for (let y = 0; y < SOURCE.h; y++)
    for (let x = 0; x < SOURCE.w; x++) mask[y * SOURCE.w + x] = img.data[(((row * SOURCE.h + y) * img.width) + col * SOURCE.w + x) * 4 + 3] ? 1 : 0;
  return mask;
};

/** Erosion by one pixel (4 neighbours): takes off what is thinner than that. */
function erode(mask) {
  const w = SOURCE.w, out = new Uint8Array(mask.length);
  for (let y = 1; y < SOURCE.h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      out[i] = mask[i] && mask[i - 1] && mask[i + 1] && mask[i - w] && mask[i + w] ? 1 : 0;
    }
  return out;
}

/**
 * The box round the body's thick part in one row's frames (whiskers, ribbons and fins thinner than 5 px left out, so Mega
 * Rayquaza's long ribbons do not pull the middle off the body): one box for the row, so moving them keeps their motion.
 */
function bodyBox(sheet, row) {
  const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const col of SOURCE.frames)
    erode(erode(opaque(sheet, col, row))).forEach((on, i) => {
      if (!on) return;
      const x = i % SOURCE.w, y = (i / SOURCE.w) | 0;
      [box.x0, box.y0, box.x1, box.y1] = [Math.min(box.x0, x), Math.min(box.y0, y), Math.max(box.x1, x), Math.max(box.y1, y)];
    });
  return box;
}

// ---------- copying frames ----------

const setPixel = (img, x, y, rgba) => img.data.set(rgba, (y * img.width + x) * 4);

/** Copies frame (col, row) of a source sheet into Dive frame (to, row), moved by (dx, dy); every visible pixel must land in it. */
function copyFrame(source, col, row, target, to, dx, dy, what) {
  for (let y = 0; y < SOURCE.h; y++)
    for (let x = 0; x < SOURCE.w; x++) {
      const o = (((row * SOURCE.h + y) * source.width) + col * SOURCE.w + x) * 4;
      if (!source.data[o + 3]) continue;
      const tx = x + dx, ty = y + dy;
      if (tx < 0 || ty < 0 || tx >= FRAME || ty >= FRAME) throw new Error(`${what}: frame ${col}, row ${row} does not fit in ${FRAME} px`);
      setPixel(target, to * FRAME + tx, row * FRAME + ty, source.data.subarray(o, o + 4));
    }
}

// ---------- one version ----------

function build(job) {
  const dir = job.shiny ? shinyDir(job.dex) : path.dirname(sprites(job.dex, 'x'));
  const sheet = readPng(job.shiny ? path.join(dir, `${SOURCE.anim}.png`) : sprites(job.dex, `${SOURCE.anim}-Anim.png`));
  // a shiny sheet has its normal sheet's shape, so the normal markers serve for both
  const offsets = readPng(sprites(job.dex, `${SOURCE.anim}-Offsets.png`)), shadows = readPng(sprites(job.dex, `${SOURCE.anim}-Shadow.png`));
  if (sheet.width % SOURCE.w || sheet.height !== SOURCE.h * ROWS) throw new Error(`${job.dex}: ${SOURCE.anim} is not ${SOURCE.w}x${SOURCE.h} frames`);
  const blank = () => blankSheet(FRAME * SOURCE.frames.length, FRAME * ROWS);
  const anim = blank(), offs = blank(), shad = blank(), what = `${job.shiny ? 'shiny ' : ''}${job.dex}`;
  for (let row = 0; row < ROWS; row++) {
    const box = bodyBox(sheet, row);
    const dx = Math.round(ANCHOR.x - (box.x0 + box.x1) / 2), dy = Math.round(ANCHOR.y - LIFT - (box.y0 + box.y1) / 2);
    SOURCE.frames.forEach((col, to) => {
      copyFrame(sheet, col, row, anim, to, dx, dy, what);
      copyFrame(offsets, col, row, offs, to, dx, dy, what);
      // the shadow keeps its shape, its centre (the anchor) moved to ANCHOR
      const c = readMarkers(shadows, SOURCE.w, SOURCE.h, col, row).centroid;
      copyFrame(shadows, col, row, shad, to, Math.round(ANCHOR.x - c.x), Math.round(ANCHOR.y - c.y), what);
    });
  }
  if (job.shiny) {
    writePng(path.join(dir, 'Dive.png'), anim);
    const file = path.join(ROOT, 'public/baked2/shiny', `${job.dex}.json`);
    editJson(file, (all) => (all.Dive = { offs: markerGrid(offs, FRAME, FRAME), shad: markerGrid(shad, FRAME, FRAME) }));
  } else {
    writePng(sprites(job.dex, 'Dive-Anim.png'), anim);
    writePng(sprites(job.dex, 'Dive-Offsets.png'), offs);
    writePng(sprites(job.dex, 'Dive-Shadow.png'), shad);
    addToAnimData(sprites(job.dex, 'AnimData.xml'), 'Dive', DIVE);
    editJsonEntry(path.join(ROOT, job.table), job.dex, (entry) => {
      entry.anims.Dive = DIVE;
    });
  }
  console.log(`${what}: Dive, ${SOURCE.frames.length} frames x ${ROWS} directions`);
}

for (const job of JOBS) build(job);
