// The battle animations made by tools/sprites/idle-only.js, showdown.js, fan-sheets.js, vivid-worlds.js and site-sheets.js: every species of theirs has all of them,
// normal and shiny, with a frame for every duration and the four markers of every frame. One missing shiny sheet is enough for a shiny
// to fight in its normal colours; one missing marker, for a move to leave from the wrong place.
// (Only the size of each picture is read, not its pixels: 55 species in a few seconds. battle-sheets.test.js reads a few whole.)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { DRAWN } = require('../../tools/sprites/idle-only.js');
const { SPRITES, shinyOf } = require('../../tools/sprites/showdown.js');
const { FAN_SHEETS } = require('../../tools/sprites/fan-sheets.js');
const { VIVID_SHEETS } = require('../../tools/sprites/vivid-worlds.js');
const { SITE_SHEETS } = require('../../tools/sprites/site-sheets.js');

const publicFile = (...parts) => path.join(__dirname, '../../public', ...parts);
const readJson = (...parts) => JSON.parse(fs.readFileSync(publicFile(...parts), 'utf8'));
const table = readJson('adventure/anims.json');
const siteTable = readJson('assets/sprites/anims.json');

/** @returns {[number, number]} a PNG file's width and height, from its header */
function pngSize(...parts) {
  const header = Buffer.alloc(24),
    file = fs.openSync(publicFile(...parts), 'r');
  fs.readSync(file, header, 0, 24, 0);
  fs.closeSync(file);
  return [header.readUInt32BE(16), header.readUInt32BE(20)];
}

const made = [
  ['0150-0001', 'Mega Mewtwo X'], // (mewtwo-x-body.js, the poses of its moves with them)
  ['0319-0001', 'Mega Sharpedo'], // (jhony-ryu-megas.js)
  ['0800-0003', 'Ultra Necrozma'], // (the same)
  ...Object.keys(DRAWN).map((dex) => [dex, dex]),
  ...Object.entries({ ...SPRITES, ...FAN_SHEETS, ...VIVID_SHEETS, ...SITE_SHEETS }).map(([name, { dex }]) => [dex, name]),
];
for (const [dex, name] of made)
  test(`${name} has every battle animation, normal and shiny`, () => {
    // (the ranked battles read a Gigantamax form in the site's own table: with an old line there they do not start)
    if (siteTable[dex]) assert.deepStrictEqual(siteTable[dex], table[dex], 'the same in both tables');
    const { anims } = table[dex],
      shiny = readJson('baked2/shiny', `${dex}.json`);
    for (const key of ['Idle', 'Walk', 'Attack', 'Shoot', 'Charge', 'Swing', 'Double', 'Hop', 'Rotate', 'Hurt', 'Sleep'])
      assert.ok(anims[key], `no ${key}`);
    for (const [key, { w, h, durations, file, copyOf }] of Object.entries(anims)) {
      if (copyOf) continue;
      const [width, height] = pngSize('assets/sprites', dex, file);
      assert.strictEqual(width, w * durations.length, `${key}: a frame for every duration`);
      for (const part of ['-Offsets', '-Shadow'])
        assert.deepStrictEqual(pngSize('assets/sprites', dex, file.replace('-Anim', part)), [width, height], `${key}${part}`);
      assert.deepStrictEqual(pngSize('baked2/shiny', dex, `${key}.png`), [width, height], `${key}: the shiny sheet's size`);
      const { offs } = shiny[key];
      assert.deepStrictEqual(
        [offs.length, ...new Set(offs.map((row) => row.length))],
        [height / h, durations.length],
        `${key}: the shiny markers' rows and frames`,
      );
      for (const { center, head, lh, rh } of offs.flat()) assert.ok(center && head && lh && rh, `${key}: a marker is missing`);
    }
  });

test('a shiny sprite cut otherwise lies over the normal one, frame for frame, in its own colours', () => {
  // one white thing whose two halves turn to two colours: no table of colours can tell them apart
  const drawing = (width, left, tops, colours) => ({
    width,
    height: 6,
    frames: tops.map((top) => {
      const data = new Uint8Array(width * 6 * 4);
      for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) data.set([...colours[x >> 1], 255], ((top + y) * width + left + x) * 4);
      return { data, ms: 30 };
    }),
  });
  const WHITE = [250, 250, 250],
    DARK = [60, 50, 70],
    PINK = [240, 140, 180];
  const normal = drawing(6, 1, [0, 1, 2], [WHITE, WHITE]),
    shiny = shinyOf(normal, drawing(9, 3, [2, 0, 1, 2], [DARK, PINK]));
  assert.deepStrictEqual(shiny, drawing(6, 1, [0, 1, 2], [DARK, PINK]));
});
