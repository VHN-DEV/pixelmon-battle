// The species whose battle animations were added after their first sheets (tools/sprites/mega-hawlucha.js, shiny-sheets.js) have all
// of them both ways: a frame for every duration, the markers of every frame, and a shiny sheet with markers. One missing shiny sheet
// is enough for a shiny to fight in its normal colours. And the outline a baked sheet gets.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { readPng } = require('../../tools/sprites/png.js');
const { readMarkers, bakeSheet } = require('../../tools/sprites/sheets.js');

const publicFile = (...parts) => path.join(__dirname, '../../public', ...parts);
const readJson = (...parts) => JSON.parse(fs.readFileSync(publicFile(...parts), 'utf8'));
const table = readJson('adventure/anims.json');

for (const [dex, name, lacks = ''] of [['0254-0001', 'Mega Sceptile'], ['0701-0001', 'Mega Hawlucha'], ['1020', 'Gouging Fire', 'Sleep'], ['1021', 'Raging Bolt']])
  test(`${name} has every battle animation, normal and shiny`, () => {
    const { anims } = table[dex], shiny = readJson('baked2/shiny', `${dex}.json`);
    for (const key of ['Idle', 'Walk', 'Attack', 'Shoot', 'Charge', 'Swing', 'Double', 'Hop', 'Rotate', 'Hurt', 'Sleep']) assert.ok(anims[key] || key === lacks, `no ${key}`);
    for (const [key, { w, h, durations, file, copyOf }] of Object.entries(anims)) {
      if (copyOf) continue;
      const sheet = readPng(publicFile('assets/sprites', dex, file)), shinySheet = readPng(publicFile('baked2/shiny', dex, `${key}.png`));
      assert.deepStrictEqual([shinySheet.width, shinySheet.height], [sheet.width, sheet.height], `${key}: the shiny sheet's size`);
      assert.strictEqual(sheet.width, w * durations.length, `${key}: a frame for every duration`);
      const offsets = readPng(publicFile('assets/sprites', dex, file.replace('-Anim', '-Offsets')));
      for (let row = 0; row < sheet.height / h; row++)
        for (let col = 0; col < durations.length; col++) {
          const markers = readMarkers(offsets, w, h, col, row);
          assert.ok(markers.center && markers.head && markers.lh && markers.rh, `${key}: markers of frame ${col}, row ${row}`);
          assert.deepStrictEqual(shiny[key].offs[row][col].center, markers.center, `${key}: shiny markers of frame ${col}, row ${row}`);
        }
    }
  });

test('Gouging Fire keeps its whole yellow crest in every frame (tools/sprites/gouging-fire.js)', () => {
  for (const [key, { w, h, durations, file, copyOf }] of Object.entries(table['1020'].anims)) {
    if (copyOf) continue;
    const sheet = readPng(publicFile('assets/sprites/1020', file));
    const count = (row, col, lines, isCounted) => {
      let n = 0;
      for (let y = 0; y < lines; y++) for (let x = 0; x < w; x++) n += isCounted(sheet.data.subarray(((row * h + y) * sheet.width + col * w + x) * 4));
      return n;
    };
    for (let row = 0; row < 8; row++)
      for (let col = 0; col < durations.length; col++) {
        assert.ok(count(row, col, h, ([r, g, b]) => r === 255 && g === 247 && b === 0) >= 20, `${key}: yellow in frame ${col}, row ${row}`);
        assert.strictEqual(count(row, col, 1, ([r, g, b, a]) => a > 0 && r + g + b > 0), 0, `${key}: frame ${col}, row ${row} is cut off at the top`);
      }
  }
});

// The sheets mended by tools/sprites/gouging-fire.js and raging-bolt.js.
for (const [dex, name, mended] of [['1020', 'Gouging Fire', ['Walk', 'Attack', 'Hurt', 'Charge', 'Swing', 'Double', 'Shoot', 'SpAttack']], ['1021', 'Raging Bolt', ['Walk', 'Attack', 'Hurt', 'Charge', 'Shoot']]])
  test(`${name} stands on whole feet${dex === '1021' ? ' and has its white chest' : ''}`, () => {
    for (const key of mended) {
      const { w, h, durations, file } = table[dex].anims[key], sheet = readPng(publicFile('assets/sprites', dex, file));
      for (let row = 0; row < 8; row++)
        for (let col = 0; col < durations.length; col++) {
          const line = (y) => Array.from({ length: w }, (_, x) => sheet.data.subarray(((row * h + y) * sheet.width + col * w + x) * 4).slice(0, 4)).filter((rgba) => rgba[3]);
          let last = h - 1;
          while (!line(last).length) last--;
          assert.ok(line(last).every(([r, g, b]) => r + g + b === 0), `${key}: frame ${col}, row ${row} is cut off at the bottom`);
          if (dex === '1021' && row === 0) {
            let whites = 0;
            for (let y = last - 30; y <= last - 8; y++) whites += line(y).filter((rgba) => rgba.join() === '255,255,255,255').length;
            assert.ok(whites >= 15, `${key}: ${whites} white pixels in the chest of frame ${col}`);
          }
        }
    }
  });

test("Lugia's large Smash poses are as large as it is flying (tools/sprites/lugia-smash.js)", () => {
  const size = (sheet, { w, h, durations }, row) => {
    let n = 0;
    for (let y = row * h; y < (row + 1) * h; y++) for (let x = 0; x < sheet.width; x++) n += sheet.data[(y * sheet.width + x) * 4 + 3] > 0;
    return n / durations.length;
  };
  const { Hover } = readJson('assets/sprites/anims.json')['0249'].anims, own = bakeSheet(readPng(publicFile('assets/sprites/0249', Hover.file)), Hover.w, Hover.h);
  for (const key of ['Glide', 'Flap', 'FinalSmash'])
    for (let row = 0; row < 8; row++) {
      const ratio = size(readPng(publicFile('baked2/0249s', `${key}.png`)), table['0249s'].anims[key], row) / size(own, Hover, row);
      assert.ok(ratio > 0.8 && ratio < 1.4, `${key}, row ${row}: ${ratio.toFixed(2)} times the pixels of Hover`);
    }
});

test('bakeSheet puts a line round the body and keeps it inside its frame', () => {
  const sheet = { width: 8, height: 4, data: new Uint8Array(8 * 4 * 4) };
  const paint = (x, y) => sheet.data.set([200, 0, 0, 255], (y * 8 + x) * 4);
  paint(1, 1), paint(3, 2); // in the first 4x4 frame: one pixel inside, one on its right edge
  const baked = bakeSheet(sheet, 4, 4), at = (x, y) => baked.data.subarray((y * 8 + x) * 4, (y * 8 + x) * 4 + 4).join();
  assert.strictEqual(at(1, 1), '200,0,0,255');
  assert.deepStrictEqual([at(2, 1), at(1, 2)], Array(2).fill('26,16,24,255'));
  assert.deepStrictEqual([at(0, 1), at(1, 0)], ['0,0,0,0', '0,0,0,0']); // no line on the frame's own edge, as the site bakes
  assert.deepStrictEqual([at(3, 2), at(4, 2)], ['0,0,0,0', '0,0,0,0']); // the edge pixel is gone, and the next frame untouched
});
