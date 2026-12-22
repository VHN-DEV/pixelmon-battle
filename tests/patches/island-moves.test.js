// Every Pokémon's own moves on Royale's island (engine/patches/40-island-moves): the ground a field-wide move takes there, and what is
// drawn of the arena.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const prelude = fs.readFileSync(path.join(__dirname, '../../engine/patches/40-island-moves/prelude.js'), 'utf8');
/** The patch's functions, in a move's space `space` times as coarse as the arena (patch 39). */
const inSpace = (space) => new Function('pbSpace', `${prelude}; return { pbFieldRound, pbSeenArea };`)(space);
const { pbFieldRound, pbSeenArea } = inSpace(1);

const stadium = { W: 440, H: 300, bounds: { minX: 18, minY: 34, maxX: 422, maxY: 290 } },
  island = { W: 32000, H: 32000, island: {}, rkView: { x0: 11900, y0: 20300, x1: 12500, y1: 20638 } },
  user = { x: 12121, y: 20435 };

test('a field-wide move takes the whole arena, as the engine has it, and on the island the ground round its user', () => {
  const whole = pbFieldRound(stadium, { x: 100, y: 200 });
  assert.deepStrictEqual(whole.corners.flat(), [0, 0, 440, 0, 0, 300, 440, 300]);
  assert.strictEqual(whole.half, Math.hypot(440, 300) * 0.65);
  assert.strictEqual(whole.bounds, stadium.bounds);
  assert.deepStrictEqual(whole.wide, { x: 220, y: 150, l: 190, t: 160, b: 130 });

  const round = pbFieldRound(island, user);
  assert.deepStrictEqual([round.w, round.h, (round.x0 + round.x1) / 2, (round.y0 + round.y1) / 2], [440, 300, user.x, user.y]);
  // the same ground for a giant, whose move measures in lengths 2.5 times as long
  const coarse = inSpace(2.5).pbFieldRound(island, { x: user.x / 2.5, y: user.y / 2.5 });
  assert.ok(Math.abs(coarse.x0 * 2.5 - round.x0) < 1e-6 && Math.abs(coarse.w * 2.5 - round.w) < 1e-6);
});

test('on the island only what is in view is drawn on, all of it, by layers that keep their size as the camera moves', () => {
  assert.deepStrictEqual(pbSeenArea(stadium), { x: 0, y: 0, w: 440, h: 300 });
  const sizes = new Set();
  for (const moved of [0, 37.5, 127, 128, 3000]) {
    const { x0, y0, x1, y1 } = island.rkView,
      seen = pbSeenArea({ ...island, rkView: { x0: x0 + moved, y0: y0 + moved, x1: x1 + moved, y1: y1 + moved } });
    assert.ok(seen.x <= x0 + moved && seen.y <= y0 + moved, `starts too late, ${moved} on`);
    assert.ok(seen.x + seen.w >= x1 + moved && seen.y + seen.h >= y1 + moved, `ends too soon, ${moved} on`);
    sizes.add(`${seen.w} ${seen.h}`);
  }
  assert.strictEqual(sizes.size, 1);
});
