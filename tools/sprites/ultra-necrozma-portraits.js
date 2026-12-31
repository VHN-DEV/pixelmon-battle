// Ultra Necrozma's portraits, SpriteCollab's, brown there, in the gold and white of its body (jhony-ryu-megas.js), colour by colour: not a pixel
// of the drawing moves.
//
// Run from the repository root, also after they were fetched anew: node tools/sprites/ultra-necrozma-portraits.js   (again: nothing changes)
const fs = require('node:fs');
const path = require('node:path');
const { readPng, writePng } = require('./png');

const PORTRAITS = path.join(__dirname, '../../public/assets/portraits');

/** What becomes of each of its colours. */
const GOLD = {
  ...{ '244,242,226': [253, 252, 243], '242,227,151': [255, 249, 150], '220,201,150': [243, 228, 158] }, // its white, and that in shade
  ...{ '214,181,109': [253, 220, 74], '188,149,73': [226, 182, 36], '171,113,45': [184, 134, 12], '125,82,39': [120, 86, 4] },
};

for (const name of fs.readdirSync(PORTRAITS).filter((name) => name.startsWith('0800-0003_'))) {
  const file = path.join(PORTRAITS, name), img = readPng(file), { data } = img; // prettier-ignore
  for (let i = 0; i < data.length; i += 4) data.set(GOLD[data.subarray(i, i + 3).join()] || [], i);
  writePng(file, img);
}
