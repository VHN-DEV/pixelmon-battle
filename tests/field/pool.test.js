// The water arena (src/offline/js/pool-plan.js, pool-grid.js): its plan on every size of arena, held either way, for one to three
// Pokémon a side; where those that swim come out; its water freezing, thawing and turning by whole floes.
const test = require('node:test');
const assert = require('node:assert');
const { register } = require('node:module');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

// (the page's modules name each other from the site's root)
const SRC = pathToFileURL(path.join(__dirname, '../../src')).href;
register(`data:text/javascript,${encodeURIComponent(`export const resolve = (name, context, next) => next(name.startsWith('/offline/') ? ${JSON.stringify(SRC)} + name : name, context);`)}`);
const load = name => import(`${SRC}/offline/js/${name}`);

/** A 2D battle's arena here and a giant's, wide and upright. */
const SIZES = [[1440, 720], [1920, 960], [810, 1350], [1080, 1800]];
const seatsOf = (...counts) => counts.flatMap((count, side) => ({ 1: [0.5], 2: [0.3, 0.7], 3: [0.2, 0.5, 0.8] })[count].map(across => ({ side, across })));
const LINE_UPS = [seatsOf(1, 1), seatsOf(2, 2), seatsOf(1, 2), seatsOf(3, 1), seatsOf(3, 3)];
/** The way round a platform's outline, so many px outside it. */
const roundIt = ({ x, y, rx, ry, wall }, off) => Array.from({ length: 24 }, (_, i) => {
  const dx = Math.cos((i / 24) * Math.PI * 2), dy = Math.sin((i / 24) * Math.PI * 2);
  return [x + dx * (rx + off), y + dy * (ry + off) + (dy > 0 ? wall : 0)];
});

test('the plan: every trainer on the deck, every ball afloat in deep water, each platform a hop from another', async () => {
  const { planPool } = await load('pool-plan.js'), { PoolGrid } = await load('pool-grid.js'), { GROUND } = await load('field-grid.js');
  for (const [width, height] of SIZES) for (const seats of LINE_UPS) {
    const plan = planPool(width, height, seats), grid = new PoolGrid(plan), upright = height > width, what = `${width} x ${height}, ${seats.length} seats`;
    seats.forEach(({ side, across }, i) => {
      const alone = seats.filter(seat => seat.side === side).length === 1, end = (alone ? 0.045 : 0.027) * plan.long, along = side ? plan.long - end : end;
      assert.strictEqual(upright ? grid.at(across * width, height - along) : grid.at(along, across * height), GROUND.LAND, `${what}: trainer ${i}`);
      assert.strictEqual(plan.platforms[i].kind, 'ball');
      assert.strictEqual(grid.at(plan.platforms[i].x, plan.platforms[i].y), GROUND.LAND, `${what}: ball ${i}`);
    });
    for (const platform of plan.platforms) for (const [x, y] of roundIt(platform, 3)) {
      assert.strictEqual(grid.at(x, y), GROUND.WATER, `${what}: water round the ${platform.kind}`);
      assert.ok(grid.depthAt(x, y) > 40, `${what}: deep water round the ${platform.kind}`);
    }
    // from the first ball by hops to every platform (from outline to outline)
    const gap = (a, b) => { const dx = b.x - a.x, dy = b.y - a.y, away = Math.hypot(dx, dy), edge = ({ rx, ry }) => 1 / Math.hypot(dx / away / rx, dy / away / ry); return away - edge(a) - edge(b); };
    const reached = [plan.platforms[0]];
    for (const from of reached) for (const to of plan.platforms) if (!reached.includes(to) && gap(from, to) < plan.hopRange) reached.push(to);
    assert.strictEqual(reached.length, plan.platforms.length, `${what}: all in reach`);
  }
});

test('the pool\'s wall and the platforms\' sides are no ground to stand on; the shallows can be waded', async () => {
  const { planPool } = await load('pool-plan.js'), { PoolGrid } = await load('pool-grid.js'), { GROUND } = await load('field-grid.js');
  const plan = planPool(1440, 720), grid = new PoolGrid(plan), barrel = plan.platforms.find(({ kind }) => kind === 'barrel');
  assert.strictEqual(grid.at(barrel.x, barrel.y + barrel.ry + barrel.wall / 2), GROUND.WALL);
  assert.strictEqual(grid.at(720, plan.pool.y0 + plan.wall / 2), GROUND.WALL);
  assert.strictEqual(grid.at(720, plan.pool.y1 - 10), GROUND.WATER);
  assert.ok(grid.depthAt(720, plan.pool.y1 - 10) < 10);
});

test('one that swims and dives comes out in the deep water beside its ball, with room for it', async () => {
  const { planPool, roomBeside, waterBeside, deepAt } = await load('pool-plan.js');
  for (const [width, height] of SIZES) for (const seats of LINE_UPS) for (const radius of [8, 20, 40]) {
    const plan = planPool(width, height, seats), what = `${width} x ${height}, ${seats.length} seats, radius ${radius}`;
    seats.forEach((seat, i) => {
      const ball = plan.platforms[i], { x, y } = waterBeside(plan, ball, radius);
      assert.ok(deepAt(plan, x, y) < -radius * 0.7, `${what}: deep water`);
      for (const platform of plan.platforms) assert.ok(roomBeside(platform, x, y) > radius * 0.55, `${what}: clear of the ${platform.kind}`);
      assert.ok(Math.hypot(x - ball.x, y - ball.y) < ball.rx + radius + 95, `${what}: beside its ball`);
    });
  }
});

test('the water freezes and thaws by whole floes, and the ice turns with the arena', async () => {
  const { planPool } = await load('pool-plan.js'), { PoolGrid } = await load('pool-grid.js'), { GROUND } = await load('field-grid.js');
  const plan = planPool(1440, 720), grid = new PoolGrid(plan), x = 330, y = 130, laid = [...grid.cells];
  const count = kind => grid.cells.reduce((sum, cell) => sum + (cell === kind), 0), land = count(GROUND.LAND);
  const box = grid.change(x, y, 40, 'ice');
  assert.strictEqual(grid.at(x, y), GROUND.ICE);
  assert.ok(box.count > 40 * 40 && box.x0 < x && box.x1 > x);
  for (const floe of grid.floes) assert.strictEqual(new Set(grid.cellsOf(floe).map(index => grid.cells[index])).size <= 1, true, 'a floe of two kinds');
  assert.strictEqual(count(GROUND.LAND), land, 'no platform froze');
  const frozen = count(GROUND.ICE);
  grid.turnTo(planPool(810, 1350));
  assert.deepStrictEqual([grid.width, grid.height], [810, 1350]);
  assert.ok(Math.abs(count(GROUND.ICE) / (810 * 1350) - frozen / (1440 * 720)) < 0.01, 'as much ice');
  assert.strictEqual(grid.at((y / 720) * 810, (1 - x / 1440) * 1350), GROUND.ICE, 'where the place turned to');
  grid.turnTo(plan);
  grid.change(x, y, 200, 'thaw');
  assert.deepStrictEqual([...grid.cells], laid, 'thawed, as it was laid');
});

test('who lives in the water, and never climbs out of it', async () => {
  const { livesInWater } = await load('field-fit.js');
  for (const dex of ['0129', '0130', '0321', '0382']) assert.ok(livesInWater({ dex }), dex);
  for (const dex of ['0009', '0025', '0249', '0245']) assert.ok(!livesInWater({ dex }), dex);
});
