// The markings on Primal Groudon and Primal Kyogre that light up while they use a move (engine patch 88-primal-markings): their colours are
// on every sheet, normal and shiny, their light fades with the distance, and they rise and die away with the move.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { readPng } = require('../../tools/sprites/png');

const root = path.join(__dirname, '../..');
const { PRIMAL, haloIn, draw, inDark } = new Function(
  `${fs.readFileSync(path.join(root, 'engine/patches/88-primal-markings/prelude.js'), 'utf8')}; return { PRIMAL: PB_PRIMAL, haloIn: pbPrimalHalo, draw: pbDrawPrimalMarkings, inDark: pbPrimalInDark };`,
)();

test('every sheet of theirs has markings to light up, normal and shiny', () => {
  for (const dex of ['0382-0001', '0383-0001']) {
    const folders = [path.join(root, 'public/assets/sprites', dex), ...[dex, `${dex}s`].map((own) => path.join(root, 'public/baked2/shiny', own)), path.join(root, 'public/baked2', `${dex}s`)];
    for (const folder of folders)
      for (const file of fs.readdirSync(folder).filter((name) => /^[A-Z][A-Za-z]+(-Anim)?\.png$/.test(name))) {
        const { data } = readPng(path.join(folder, file));
        let lit = 0;
        for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 200 && PRIMAL.lit[`${data[i]},${data[i + 1]},${data[i + 2]}`]) lit++;
        assert.ok(lit > 200, `${folder}/${file}: ${lit} px`);
      }
  }
});

test('the light round a marking fades with the distance and stays in its frame', () => {
  const light = new Map();
  haloIn((x, y) => x === 1 && y === 5 && [255, 132, 20], 20, 11, (x, y, colour) => light.set(`${x},${y}`, colour));
  assert.deepStrictEqual(light.get('1,5'), [255, 132, 20, 255]);
  assert.ok(light.get('2,5')[3] > light.get('4,5')[3] && light.get('4,5')[3] > 0);
  assert.strictEqual(light.get(`${1 + PRIMAL.reach + 1},5`), undefined);
  assert.ok([...light.keys()].every((key) => Number(key.split(',')[0]) >= 0));
});

test('they light up over a move, brightest with its own, and die away after it; other Pokémon have none', () => {
  global.document = {
    createElement: () => {
      const canvas = {};
      canvas.getContext = () => ({ canvas, drawImage() {}, putImageData() {}, getImageData: () => ({ data: [] }), createImageData: () => ({ data: [] }) });
      return canvas;
    },
  };
  const now = { r: 0, i: 0, a: { sheet: { width: 10, height: 10 }, w: 10, h: 10, rows: 1 } }, ctx = { save() {}, restore() {} };
  for (const dex of ['0382-0001', '0382p', '0383-0001', '0383p', '0383']) {
    let drawn = 0;
    const f = { b: { tick: 0, frame: 0 }, spec: { dex }, action: {}, actionIsMove: false, lastMove: { name: 'Fire Blast' } };
    const run = (ticks) => {
      drawn = 0;
      for (let i = 0; i < ticks; i++, f.b.tick++) draw(ctx, f, now, () => drawn++);
      return f.pbPrimal;
    };
    if (dex === '0383') {
      f.actionIsMove = true;
      assert.strictEqual(run(30), undefined, 'Groudon itself');
      continue;
    }
    assert.strictEqual(run(10), 0, 'a dash or a jab lights nothing');
    assert.strictEqual(drawn, 0);
    f.actionIsMove = true;
    assert.strictEqual(run(30), 0.8);
    assert.ok(drawn > 0);
    f.lastMove = { name: dex.startsWith('0382') ? 'Origin Pulse' : 'Precipice Blades' };
    assert.strictEqual(run(30), 1);
    // Over the dark a big move casts too, but not over a Pokémon that stands before it.
    Object.assign(f, { x: 0, y: 0, bodyH: 100 });
    const foe = { x: 500, y: 10, bodyH: 40 }, shines = () => {
      const alphas = [];
      inDark(ctx, { frame: 0, dim: 0.5, fighters: [f, foe] }, (_ctx, _now, _tint, _flash, alpha) => alphas.push(alpha));
      return Math.max(0, ...alphas);
    };
    assert.ok(shines() > 0.4);
    foe.x = 20;
    assert.strictEqual(shines(), 0);
    foe.y = -10;
    assert.ok(shines() > 0.4, 'one behind it hides nothing');
    f.action = null;
    assert.strictEqual(run(40), 0);
  }
});
