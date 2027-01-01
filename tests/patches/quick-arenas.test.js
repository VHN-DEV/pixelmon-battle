// Engine patch 131-quick-arenas: what it draws in a cheaper way is what the engine's own code, which its edits replace, drew.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const PATCH = path.join(__dirname, '../../engine/patches/131-quick-arenas'),
  EDITS = require(path.join(PATCH, 'edits.js')),
  PRELUDE = fs.readFileSync(path.join(PATCH, 'prelude.js'), 'utf8');

// the engine's own names the code uses
const ENGINE = {
  Pt: { water: [60, 120, 200], waterL: [190, 225, 255], waterD: [20, 50, 110] },
  aP1: { x: 0.96, y: 0.28 },
  Ii: (v) => Math.round(v / 2) * 2,
  s0: Math.pow,
  Id: ([r, g, b], a) => `rgba(${r},${g},${b},${a.toFixed(3)})`,
  Math,
};

/** What `draw` paints on a canvas: every rectangle with its colour and strength, whatever their order. */
function painted(draw) {
  const dots = [],
    ctx = {
      fillStyle: '',
      globalAlpha: 0.9,
      fillRect(x, y, w, h) {
        const [r, g, b, a = 1] = this.fillStyle.match(/[\d.]+/g).map(Number);
        if (a * this.globalAlpha > 0.002) dots.push([x, y, w, h, r, g, b, (a * this.globalAlpha).toFixed(2)].join());
      },
    };
  draw(ctx);
  assert.strictEqual(ctx.globalAlpha, 0.9);
  return dots.sort();
}
const ownCode = (part, names, values) => {
  const { find } = EDITS.find((edit) => edit.find.includes(part));
  return vm.runInNewContext(`(${names}) => { ${find} }`, ENGINE).bind(null, ...values);
};
const ours = vm.runInNewContext(`${PRELUDE}; ({ pbDrawFall, pbDrawWave, pbIsFallSeen, PB_RIFT_TURNS })`, ENGINE);
/** Two lists of dots, their strengths a hundredth apart at most (the engine rounded them). */
function assertSame(mine, engines) {
  assert.ok(engines.length > 10);
  assert.strictEqual(mine.length, engines.length);
  const place = (dot) => dot.split(',').slice(0, 7).join(),
    strengthAt = new Map(engines.map((dot) => [place(dot), +dot.split(',')[7]]));
  for (const dot of mine) assert.ok(Math.abs(+dot.split(',')[7] - strengthAt.get(place(dot))) < 0.011, dot);
}

test("a fall of the Distortion World has the dots of the engine's own", () => {
  for (const [x, y, wide, high, time, phase] of [
    [100, 300, 9, 84, 1.25, 0.4],
    [-40, 12, 14, 51.5, 7.9, 3],
  ])
    assertSame(
      painted((ctx) => ours.pbDrawFall(ctx, x, y, wide, high, time, phase)),
      painted((ctx) => ownCode('Pt.waterL', 'e,s,t,n,l,o,r', [ctx, x, y, wide, high, time, phase])()),
    );
});

test("a wave of Sootopolis City has the dots of the engine's own", () => {
  for (const [strength, calm, hasCrest, foam] of [
    [1, 1, true, 0.8],
    [0.6, 0.5, true, 0.3],
    [0.3, 1, false, 0],
  ])
    assertSame(
      painted((ctx) => ours.pbDrawWave(ctx, 211, 97, 46, { strength, calm, hasCrest, isSplashing: foam > 0.6 })),
      painted((ctx) => ownCode('6,22,58', 'd,I,R,H,A,p,L,S', [ctx, 211, 97, 46, strength, calm, hasCrest, foam])()),
    );
});

test('a fall is left out only when none of it is in the picture', () => {
  const view = { hw: 400, hh: 225 },
    seen = (x, y) => ours.pbIsFallSeen(x, y, 14, 80, view);
  assert.ok(seen(0, 0) && seen(-420, 0) && seen(0, 300), 'its foot below the picture, its water in it');
  assert.ok(!seen(-460, 0) && !seen(0, 340) && !seen(0, -240));
});

test('every row of the rift is painted again within four pictures, a new one at once', () => {
  const { replace } = EDITS.find((edit) => edit.replace.includes('pbRiftTurn')),
    loop = replace.slice(0, replace.indexOf('for(let v=0')),
    rowsOf = new Function('pbNew', 'PB_RIFT_TURNS', 'u', 'rows', `const f = 1, g = []; ${loop} rows.push(k); }; return rows;`),
    rift = {},
    all = Array.from({ length: 31 }, (_, row) => row);
  assert.deepStrictEqual(rowsOf.call(rift, true, ours.PB_RIFT_TURNS, 31, []), all);
  const rows = [0, 1, 2, 3].flatMap(() => rowsOf.call(rift, false, ours.PB_RIFT_TURNS, 31, []));
  assert.deepStrictEqual(
    rows.sort((a, b) => a - b),
    all,
  );
});
