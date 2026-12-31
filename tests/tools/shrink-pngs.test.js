// scripts/shrink-pngs.js: the PNGs of the GitHub Pages site, smaller with the same pixels.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { indexedPng } = require('../../scripts/shrink-pngs');
const { readPng, writePng } = require('../../tools/sprites/png');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shrink-pngs-'));
test.after(() => fs.rmSync(dir, { recursive: true }));

/** A picture of so many colours, some see-through and some clear ones with a colour of their own. */
function picture(colours, width = 37, height = 11) {
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) { const c = i % colours; data.set([c & 255, 255 - (c & 255), c >> 8, c % 3 ? 255 : c % 2 ? 0 : 90], i * 4); }
  const file = path.join(dir, `${colours}.png`);
  writePng(file, { width, height, data });
  return file;
}

for (const colours of [1, 2, 3, 4, 5, 16, 17, 256]) test(`${colours} colours: every pixel stays`, () => {
  const file = picture(colours), out = path.join(dir, 'out.png');
  fs.writeFileSync(out, indexedPng(file));
  assert.deepEqual(readPng(out), readPng(file));
});

test('more than 256 colours: left alone', () => assert.equal(indexedPng(picture(257)), null));

test('a battle sheet: the same pixels in fewer bytes', () => {
  const file = path.join(__dirname, '../../public/assets/sprites/0006/Walk-Anim.png'), out = path.join(dir, 'sheet.png');
  fs.writeFileSync(out, indexedPng(file));
  assert.deepEqual(readPng(out), readPng(file));
  assert.ok(fs.statSync(out).size < fs.statSync(file).size);
});
