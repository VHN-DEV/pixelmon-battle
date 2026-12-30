// The plates on Lugia's back that light up while it uses a move (engine patch 81-lugia-fins): which of its sprites' pixels they are, on
// each of its sheets, and how they rise and die away.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/81-lugia-fins/prelude.js'), 'utf8');
const partsRead = []; // [x, y, w, h] of the parts of a sheet that were read, [] for all of it
const { looks, pieces, finsIn, draw } = new Function(
  'pbReadPixels',
  'ImageData',
  `${source}; return { looks: PB_FIN_LOOKS, pieces: pbFinPieces, finsIn: pbFinsIn, draw: pbDrawFins };`,
)(
  (_sheet, ...part) => {
    partsRead.push(part);
    return { data: [] };
  },
  class {
    data = [];
  },
);

test('the plates are found by their colour and place: not the mask, the tail or the belly', () => {
  const [normal] = looks,
    [blue] = normal.fins,
    at = new Map(),
    paint = (x0, y0, w, h, colour) => {
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) at.set(`${x},${y}`, colour);
    };
  paint(9, 2, 4, 3, blue); // the mask, on the head at 10, 5
  paint(8, 26, 3, 2, blue); // two plates
  paint(8, 42, 3, 2, blue);
  paint(11, 42, 1, 2, normal.edge[0]); // the lighter side of one
  paint(30, 42, 3, 2, normal.edge[0]); // a wing
  paint(20, 28, 6, 4, normal.belly[0]);
  paint(20, 32, 6, 2, normal.fins[2]); // the belly's shade
  paint(8, 60, 3, 3, blue); // the tail
  const colourAt = (x, y) => at.get(`${x},${y}`) || '';
  assert.strictEqual(pieces((x, y) => colourAt(x, y) === blue, 40, 70).length, 4);
  const found = finsIn(colourAt, 40, 70, { x: 10, y: 5 }, normal);
  assert.deepStrictEqual(
    found.map(({ step, pixels }) => [step, pixels.length]),
    [
      [3, 6],
      [1, 8],
    ],
    'the one by the neck lights up last',
  );
});

test('they light up over a move and die away after it, on Lugia only', () => {
  const clear = { r: 0, i: 0, a: null },
    f = { b: { tick: 0, frame: 0 }, spec: { dex: '0249' }, action: {}, actionIsMove: true, lastMove: { name: 'Psychic' } };
  // (its sheet has no plates: what is looked at is how bright they would be)
  global.document = { createElement: () => ({}) };
  clear.a = { sheet: { width: 40, height: 10 }, w: 10, h: 10, rows: 1, offs: [[{ head: { x: 5, y: 2 } }]] };
  const run = (ticks) => {
    for (let i = 0; i < ticks; i++, f.b.tick++) draw(null, f, clear, null, null);
    return f.pbFins;
  };
  assert.strictEqual(run(1), 0);
  assert.ok(run(5) > 0 && f.pbFins < 0.5);
  assert.strictEqual(run(30), 0.8);
  f.lastMove = { name: 'Aeroblast' };
  assert.strictEqual(run(30), 1);
  f.actionIsMove = false;
  assert.strictEqual(run(60), 0);
  const other = { ...f, spec: { dex: '0250' }, actionIsMove: true, pbFins: undefined };
  draw(null, other, clear, null, null);
  assert.strictEqual(other.pbFins, undefined);
  assert.deepStrictEqual(partsRead, [[], [0, 0, 10, 10]], 'the sheet once for its colours, then only the frame shown');
  delete global.document;
});
