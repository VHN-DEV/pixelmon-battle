// The ice that moves make on a battle field's water (src/offline/js/field-ice.js, field-storm.js): the way an Ice move freezes, whether it
// strikes or misses; how thick it is, whom it carries, when it breaks and melts; the Blizzard that freezes the whole lake and lays snow on
// the land.
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { register } = require('node:module');
const { pathToFileURL } = require('node:url');

// The modules name each other by their address on the site.
const SRC = pathToFileURL(path.join(__dirname, '../../src')).href;
register(
  `data:text/javascript,${encodeURIComponent(`export const resolve = (name, context, next) => next(name.startsWith('/offline/') ? ${JSON.stringify(SRC)} + name : name, context);`)}`,
);
const load = (name) => import(`${SRC}/offline/js/${name}`);
const W = 960,
  H = 480;

/** The water field, and the ice on it; far: a spot in deep water. */
async function lake() {
  const { GROUND, buildFieldGrid } = await load('field-grid.js'),
    { IceSheet } = await load('field-ice.js'),
    grid = buildFieldGrid('water', W, H, 42);
  let far = null;
  for (let y = 60; y < H - 60 && !far; y += 10) for (let x = 200; x < W - 200 && !far; x += 10) if (grid.depthAt(x, y) > 48) far = { x, y };
  const share = (kind) => grid.cells.reduce((sum, cell) => sum + (cell === kind), 0) / grid.cells.length;
  return { GROUND, grid, sheet: new IceSheet(grid), far, share };
}

test('an Ice move freezes its whole way, once however often it strikes; a cold wind freezes a widening one', async () => {
  const { IceWays, thickOf } = await load('field-ice.js'),
    frozen = [],
    ways = new IceWays({ beams: [] }, (x, y, radius, thick) => frozen.push({ x, y, radius, thick }), 18),
    user = { x: 0, y: 0, radius: 20, action: {} },
    foe = { x: 300, y: 0 },
    move = { name: 'Freeze-Dry', type: 'ice', cat: 'spec', power: 70 };
  const run = (name) => {
    frozen.length = 0;
    user.action = {};
    for (let i = 0; i < 5; i++) ways.follow(user, foe, { ...move, name });
    assert.strictEqual(ways.ways.length, 1);
    for (let i = 0; i < 60; i++) ways.tick();
    user.action = null;
    ways.tick();
    assert.strictEqual(ways.ways.length, 0);
    return [frozen[0], frozen.at(-1), ...frozen.slice(1).map(({ x }, i) => x - frozen[i].x)];
  };
  const [first, last, ...gaps] = run('Freeze-Dry');
  assert.ok(first.x < 40 && last.x > 280 && gaps.every((gap) => gap <= first.radius), 'without a gap from its user to its foe');
  assert.ok(Math.abs(last.radius / first.radius - 1) < 0.45 && first.thick === thickOf(move));
  const [near, wide] = run('Icy Wind');
  assert.ok(wide.radius > near.radius * 2.5, 'a wind spreads');
  ways.follow(user, foe, { ...move, type: 'fire' });
  ways.follow(user, foe, { ...move, cat: 'phys' });
  assert.strictEqual(ways.ways.length, 0, 'nor does a blow of the fist freeze its way');
});

test('ice is thicker the harder the move, by the shore and when frozen twice; it breaks under who is too heavy for it', async () => {
  const { grid, sheet, far, GROUND } = await lake(),
    first = {},
    { x, y } = far;
  assert.ok(sheet.freeze(x, y, 40, 0.5, first, 0).count > 1000);
  const thin = sheet.thicknessAt(x, y);
  assert.strictEqual(sheet.freeze(x, y, 40, 0.5, first, 1), null, 'the same move does not make it thicker by each of its blows');
  assert.ok(sheet.carries(x, y, 6) && !sheet.carries(x, y, 90), 'a light one crosses it');
  for (let i = 0; i < 300; i++) assert.ok(!sheet.bear(x, y, 6, false));
  let ticks = 1;
  while (!sheet.bear(x, y, 90, false) && ticks < 400) ticks++;
  assert.ok(ticks > 10 && ticks < 60, `a heavy one stands on it for ${ticks} ticks`);
  assert.ok(sheet.wornAt(x, y) >= 1);
  sheet.freeze(x, y, 40, 0.9, {}, 2);
  assert.ok(
    sheet.thicknessAt(x, y) > thin * 2 && sheet.wornAt(x, y) === 0 && sheet.carries(x, y, 90),
    'another move makes it thicker, and whole',
  );
  assert.ok(!sheet.bear(x, y, 400, true) && sheet.wornAt(x, y) > 0.5, 'landing on it is worse than standing');
  assert.strictEqual(grid.at(x, y), GROUND.ICE);
});

test('a blow breaks thin ice and cracks thick ice; a quake opens holes all round', async () => {
  const { sheet, far } = await lake(),
    { x, y } = far;
  sheet.freeze(x, y, 60, 0.4, {}, 0);
  assert.deepStrictEqual(sheet.strike(x, y, 28, 10), [], 'not under a light touch');
  const holes = sheet.strike(x, y, 28, 80);
  assert.ok(holes.length === 1 && holes[0].x === x && holes[0].radius > 14);
  for (let i = 0; i < 4; i++) sheet.freeze(x, y, 60, 0.9, {}, 1);
  assert.deepStrictEqual(sheet.strike(x, y, 28, 80), []);
  assert.ok(sheet.wornAt(x, y) > 0.3, 'it has cracked');
  const other = await lake();
  other.sheet.freeze(x, y, 130, 0.4, {}, 0);
  assert.ok(other.sheet.strike(x, y, 130, 100).length > 3);
});

test('ice melts, the thin first, none of it for ever, and not under who stands on it; the ice of a frozen lake stays', async () => {
  const { GROUND, sheet, far, share, grid } = await lake(),
    { IceSheet } = await load('field-ice.js'),
    { buildFieldGrid } = await load('field-grid.js'),
    thaw = (x, y, radius) => grid.change(x, y, radius, 'thaw'),
    { x, y } = far;
  sheet.freeze(x, y, 60, 0.3, {}, 0);
  sheet.freeze(W - x, H - y, 60, 1, {}, 0);
  const frozen = share(GROUND.ICE);
  for (let now = 0; now < 1000; now += 20) sheet.tick(now, [{ x, y, radius: 15 }], thaw);
  assert.ok(share(GROUND.ICE) < frozen && grid.at(x, y) === GROUND.ICE && grid.at(W - x, H - y) !== GROUND.WATER);
  for (let now = 1000; now < 6000; now += 20) sheet.tick(now, [], thaw);
  assert.strictEqual(share(GROUND.ICE), 0);
  const ice = buildFieldGrid('ice', W, H, 1),
    winter = new IceSheet(ice, false);
  assert.ok(winter.carries(400, 200, 900) && !winter.bear(400, 200, 900, true), 'a lake in winter carries anybody');
  ice.change(400, 200, 30, 'shatter');
  winter.freeze(400, 200, 40, 0.4, {}, 0);
  assert.ok(!winter.carries(400, 200, 900), 'but not where a hole has just frozen over');
  winter.tick(9000, [], () => assert.fail('nothing melts there'));
  assert.ok(ice.at(400, 200) === GROUND.ICE && winter.carries(400, 200, 900));
});

test('a Blizzard freezes the lake from shore to shore and lays snow on the land, which melts again', async (t) => {
  const canvas = () => ({
    getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }),
  });
  global.document = { createElement: canvas };
  t.after(() => delete global.document);
  const { GROUND, grid, sheet, share } = await lake(),
    { FieldStorm } = await load('field-storm.js'),
    b = { tick: 0, fx: { add() {} } },
    storm = new FieldStorm(b, grid, (x, y, radius, thick, source) => sheet.freeze(x, y, radius, thick, source, b.tick), true),
    user = { x: 700, y: 200, ang: 0, action: {}, actionIsMove: true, lastMove: { name: 'Ice Beam' }, opp: { x: 300, y: 200 } },
    land = share(GROUND.LAND),
    white = (kind) => grid.cells.reduce((sum, cell, i) => sum + (cell === kind && storm.cover[i]), 0) / (W * H);
  const run = (ticks, each = () => {}) => {
    for (let i = 0; i < ticks; i++) {
      b.tick++;
      storm.watch(user, b.tick);
      storm.tick();
      each();
    }
  };
  run(60);
  assert.ok(!storm.blows, 'no other move brings it');
  user.lastMove = { name: 'Blizzard' };
  run(40);
  assert.ok(storm.blows && grid.at(W - 4, 4) === GROUND.ICE && grid.at(4, 4) !== GROUND.ICE, 'it comes from behind its user');
  for (let i = 0; i < 10; i++) storm.tick(); // (the battle's ticks stand still for a moment at a heavy blow, the storm goes on)
  while (storm.blows && b.tick < 400) run(1);
  assert.ok(
    grid.cells.every((cell, i) => cell !== GROUND.LAND || storm.cover[i] || storm.grain[i] === 255),
    'no part of the land is left out',
  );
  assert.ok(b.tick < 400 && share(GROUND.WATER) === 0, 'no open water is left');
  assert.strictEqual(share(GROUND.LAND), land);
  assert.ok(white(GROUND.LAND) > land * 0.75 && white(GROUND.LAND) < land, 'the land is white but for the tips of the grass and its banks');
  const { action } = user;
  user.action = null; // (the engine leaves lastMove and actionIsMove as they were once a move has ended)
  run(200);
  assert.ok(!storm.blows, 'once for a move');
  user.action = action;
  grid.change(480, 20, 30, 'thaw');
  storm.refresh({ x0: 440, y0: 0, x1: 520, y1: 60 });
  assert.strictEqual(white(GROUND.WATER), 0, 'none lies on open water');
  storm.clear(700, 240, 40);
  run(1500);
  assert.ok(!storm.isWhite && white(GROUND.LAND) === 0);
});
