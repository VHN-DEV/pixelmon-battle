// Mewtwo's and Shadow Mewtwo's poses from the Smash-style sheets (tools/sprites/mewtwo-smash.js) beside the PMD sprite they join: the
// same colours, the same size in every frame, the feet on the same ground, so that Mewtwo neither swells, shrinks nor drops as it goes
// from one to the other.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { readPng } = require('../../tools/sprites/png.js');
const { bakeSheet } = require('../../tools/sprites/sheets.js');

const publicFile = (...parts) => path.join(__dirname, '../../public', ...parts);
const readJson = (...parts) => JSON.parse(fs.readFileSync(publicFile(...parts), 'utf8'));
const table = readJson('adventure/anims.json');
const SIDE_ROWS = [1, 2, 6, 7]; // drawn from the sheets; the others are PMD's own frames, but for those facing the viewer (ArmsOpen)
const LOOKS = [
  ['Mewtwo', '0150', 'baked2/0150s'],
  ['shiny Mewtwo', '0150', 'baked2/shiny/0150s'],
  ['Shadow Mewtwo', '0150-0003', 'baked2/0150-0003s'],
];

/** The PMD Idle of a look, baked: its colours, and in each row how many pixels it has. */
function pmdIdle(dex, folder) {
  const { Idle } = table[dex].anims, isShiny = folder.includes('shiny');
  const sheet = isShiny ? readPng(publicFile('baked2/shiny', dex, 'Idle.png')) : bakeSheet(readPng(publicFile('assets/sprites', dex, Idle.file)), Idle.w, Idle.h);
  const colours = new Set();
  for (let o = 0; o < sheet.data.length; o += 4) if (sheet.data[o + 3]) colours.add(sheet.data.subarray(o, o + 3).join());
  return { colours, size: SIDE_ROWS.map((row) => pixels(sheet, Idle, row, 0, colours).length) };
}

/** The pixels of a frame that have one of `colours`: [x, y]. */
function pixels(sheet, { w, h }, row, col, colours) {
  const found = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const o = ((row * h + y) * sheet.width + col * w + x) * 4;
      if (sheet.data[o + 3] && colours.has(sheet.data.subarray(o, o + 3).join())) found.push([x, y]);
    }
  return found;
}

for (const [name, dex, folder] of LOOKS)
  test(`${name}: every pose is the PMD sprite's size, on its ground, with all its markers`, () => {
    const poses = table[`${dex}s`].anims, markers = readJson(`${folder}.json`), idle = pmdIdle(dex, folder), off = [];
    assert.deepStrictEqual(Object.keys(markers), Object.keys(poses));
    for (const [pose, spec] of Object.entries(poses)) {
      const sheet = readPng(publicFile(folder, `${pose}.png`)), frames = spec.durations.length;
      assert.deepStrictEqual([sheet.width, sheet.height], [spec.w * frames, spec.h * 8], pose);
      SIDE_ROWS.forEach((row, i) => {
        for (let col = 0; col < frames; col++) {
          const { head, center, lh, rh } = markers[pose].offs[row][col], ground = markers[pose].shad[row][col].centroid.y, body = pixels(sheet, spec, row, col, idle.colours);
          assert.ok(head && center && lh && rh, `${pose}, row ${row}, frame ${col}: markers`);
          const ratio = body.length / idle.size[i], feet = ground - Math.max(...body.map(([, y]) => y));
          if (ratio < 0.7 || ratio > 1.45 || feet < -9 || feet > 11) off.push(`${pose}, row ${row}, frame ${col}: ${ratio.toFixed(2)} times Idle's pixels, feet ${feet.toFixed(1)} px up`);
        }
      });
    }
    assert.deepStrictEqual(off, []);
  });
