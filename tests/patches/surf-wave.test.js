// The Surf most Pokémon use (engine/patches/09-water-moves): the wave's dark back stays out of sight (pbSurfDepth), and the water it
// leaves on the floor runs off, stays in puddles, and answers the floor it lies on, Fire and Ice (PbFlood).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const sourceOf = (file) => fs.readFileSync(path.join(__dirname, '../../engine/patches/09-water-moves', file), 'utf8');
/** What the water asks of the page: a canvas to keep its picture on. */
const PAGE = {
  createElement: () => ({
    getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }),
  }),
};
const { pbSurfDepth, PbFlood, pbLayTiles, PB_FREEZES, PB_FLOOD_LASTS } = new Function(
  'document',
  'v0', // the engine's particle colours
  `${sourceOf('prelude.js')}\n${sourceOf('floor-water.js')}; return { pbSurfDepth, PbFlood, pbLayTiles, PB_FREEZES, PB_FLOOD_LASTS };`,
)(PAGE, { steam: [] });
while (!pbLayTiles());

const WIDE = 300;
const HIGH = 200;
/** Water that a wave has just left on all of an arena's floor. `later(ticks)` lets time pass; `covered()` is how much of the floor lies under water, 0..1. */
function floodOn(theme, more = {}) {
  const b = { tick: 1000, theme, W: WIDE, H: HIGH, bounds: { minX: 0, minY: 0, maxX: WIDE, maxY: HIGH }, decals: {}, fighters: [], fx: { add() {} }, sfx() {}, ...more }; // prettier-ignore
  const flood = new PbFlood(b, { x0: 0, y0: 0, w: WIDE, h: HIGH });
  flood.flow({ ox: 0, oy: 0, ux: 0, uy: 1 }, -100, HIGH + 100);
  const spots = [];
  for (let y = 2; y < HIGH; y += 4) for (let x = 2; x < WIDE; x += 4) spots.push(flood.indexAt(x, y));
  const share = (isSo) => spots.filter(isSo).length / spots.length;
  return {
    flood,
    covered: () => share((i) => flood.since[i] && flood.depth[i] > 0),
    frozen: () => share((i) => flood.since[i] && flood.depth[i] > 0 && flood.fate[i] === PB_FREEZES),
    later(ticks) {
      b.tick += ticks;
      flood.paint(1);
      return this;
    },
  };
}

test("a wave's crest hides its back, however low it has fallen", () => {
  for (const height of [2, 20, 60, 100, 140, 175, 400]) {
    // as the engine draws it (BJs): where the wave dips lowest, how high its foam and its back reach on the screen
    const dip = 0.735 * height,
      foam = dip - Math.min(18, 0.14 * height) + 5,
      back = pbSurfDepth(height, 1) + dip / 4;
    assert.ok(back <= foam, `${height} high: its back reaches ${back}, its foam ${foam}`);
  }
  assert.strictEqual(pbSurfDepth(140, -1), 0, 'a wave that runs up the screen shows its back');
});

test('the water runs off the floor and leaves puddles, which dry up', () => {
  const water = floodOn('stadium');
  assert.strictEqual(water.later(1).covered(), 1, 'behind the wave');
  const midway = water.later(150).covered(),
    puddles = water.later(150).covered();
  assert.ok(midway < 0.8 && puddles < midway / 2 && puddles > 0.02, `${midway} of the floor, then ${puddles}`);
  assert.strictEqual(water.later(PB_FLOOD_LASTS).covered(), 0, 'at the end');
});

test('where water lies goes by the ticks, not by what is drawn', () => {
  for (const theme of ['stadium', 'snowbelle'])
    for (const ticks of [20, 150, 300, 700, PB_FLOOD_LASTS]) {
      const [drawn, unseen] = [floodOn(theme), floodOn(theme)],
        waterOf = ({ flood }) => Array.from({ length: 400 }, (_, n) => flood.holds((n * 37) % WIDE, (n * 53) % HIGH));
      for (let n = 0; n < ticks; n += 10) drawn.later(10);
      unseen.flood.b.tick += Math.ceil(ticks / 10) * 10;
      assert.deepStrictEqual(waterOf(unseen), waterOf(drawn), `${theme} after ${ticks}`);
    }
});

test('what the floor is of has a say', () => {
  const after = (theme, ticks, more) => floodOn(theme, more).later(ticks);
  assert.ok(after('indigo', 700).covered() > after('stadium', 700).covered(), 'tiles keep their puddles longer than soil');
  assert.strictEqual(after('volcaniccrater', 200).covered(), 0, 'hot rock boils it away');
  assert.strictEqual(after('stadium', 1, { pbGroundAt: () => 'liquid' }).covered(), 0, 'none lies on a lake');
  const snow = after('snowbelle', 300);
  assert.ok(snow.covered() > 0.02 && snow.frozen() === snow.covered(), 'on snow the puddles are ice');
});

test('Fire dries as much of it as it is big; Ice freezes it, and Fire melts that', () => {
  const left = (radius) => {
    const water = floodOn('stadium').later(200),
      { flood } = water,
      deepest = flood.depth.reduce((best, depth, i) => (flood.fate[i] === 0 && depth > flood.depth[best] ? i : best), 0),
      at = [flood.x0 + (deepest % flood.wide) * flood.cell, flood.y0 + Math.floor(deepest / flood.wide) * flood.cell];
    flood.touch(...at, radius, 'fire');
    water.later(0);
    return flood.depth[deepest];
  };
  assert.ok(left(8) > 0, 'a small flame empties a deep puddle');
  assert.ok(left(80) <= 0, 'a blaze leaves water');

  const water = floodOn('stadium').later(280),
    before = water.covered();
  water.flood.touch(WIDE / 2, HIGH / 2, WIDE, 'ice');
  assert.strictEqual(water.later(1).frozen(), water.covered());
  assert.ok(water.covered() > before * 0.8, 'the ice lies where the water lay');
  water.flood.touch(WIDE / 2, HIGH / 2, WIDE, 'fire', 0.01);
  assert.strictEqual(water.later(1).frozen(), 0, 'ice left in a fire');
});
