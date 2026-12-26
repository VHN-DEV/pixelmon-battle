// The water arena (src/offline/js/pool-plan.js, pool-grid.js): its plan on every size of arena, held either way, for one to three
// Pokémon a side; where and how those that swim come out, how fast they go, and their blows from under the water; its water freezing,
// thawing and turning by whole floes; Surf and Whirlpool on it.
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

/** A canvas on which nothing is seen, for those that paint pictures of their own. */
const blankCanvas = () => {
  const context = new Proxy({ createImageData: (width, height) => ({ data: new Uint8ClampedArray(width * height * 4) }) }, { get: (own, name) => own[name] ?? (() => context), set: () => true });
  return { getContext: () => context };
};

/** A pool one against one, and a Pokémon whose ball has opened over its spot: what they ask of the engine does nothing. */
async function comingOut([width, height], dex, radius, bodyH) {
  const { planPool, waterBeside } = await load('pool-plan.js'), plan = planPool(width, height, seatsOf(1, 1)), nothing = () => {}, visuals = [], state = {};
  const mon = { spec: { dex }, radius, bodyH, scale: 3, flies: true, sp: { anims: {} }, face: way => { mon.way = way; }, play: nothing, draw: nothing, setFlying: isFlying => { mon.isFlying = isFlying; } };
  const ball = { ...waterBeside(plan, plan.platforms[0], radius), z: 34 };
  mon.opp = { x: ball.x, y: ball.y - 300 };
  const splashes = { ...Object.fromEntries(['flash', 'drops', 'cloud', 'shower'].map(name => [name, nothing])), visual: visual => { visuals.push(visual); return visual; } };
  const b = { tick: 0, hitstopT: 0, cam: { z: 1 }, sfx: nothing, shakeAdd: nothing, loopStart: nothing, loopStop: nothing };
  const pool = { b, plan, splashes, sunk: new Set(), waves: { press: nothing, drop: nothing }, traces: { wake: nothing }, addWave: nothing, field: { breakIce: nothing, stateOf: () => state } };
  return { pool, mon, state, visuals, ball };
}

test('one that lives in the water comes out in it, Lugia out of a twister; then nothing of that is left', async t => {
  const { entryInWater } = await load('pool-entry.js');
  global.document = { createElement: blankCanvas };
  t.after(() => delete global.document);
  for (const [dex, radius, bodyH, most] of [['0130', 40, 90, 45], ['0249', 60, 163, 180]]) for (const size of SIZES) {
    const { pool, mon, state, visuals, ball } = await comingOut(size, dex, radius, bodyH), { b, sunk } = pool, isLugia = dex === '0249', what = `${dex} on ${size}`, context = blankCanvas().getContext();
    const drawAll = () => { for (const draw of sunk) if (!draw(context)) sunk.delete(draw); for (const { dead, life = Infinity, draw } of visuals) if (!dead && b.tick < life) draw(context, b.tick, b.tick); };
    let out = 0, held = 0;
    for (const step of entryInWater(pool, mon)(ball)) {
      if (step === 'out') { out++; Object.assign(mon, { x: ball.x, y: ball.y }); }
      if (b.pbFieldHolds) held++;
      mon.action?.next();
      drawAll();
      b.tick++;
    }
    assert.ok(out === 1 && b.tick <= most, `${what}: ${b.tick} ticks`);
    assert.strictEqual(held, isLugia ? b.tick : 0, `${what}: the battle waits for Lugia only`);
    if (isLugia) assert.strictEqual(mon.way, -Math.PI / 2, `${what}: it looks at its foe, up the arena`);
    if (isLugia) assert.deepStrictEqual([b.pbFieldHolds, mon.scripted, mon.ghost, mon.freezeFrame, mon.pbEntryView, mon.isFlying, mon.action.next().done], [false, false, false, null, null, true, true], what);
    else assert.ok(state.depth > bodyH && state.ease === undefined && state.tint === undefined, what);
    for (let i = 0; i < 40; i++, b.tick++) drawAll();
    assert.ok(sunk.size === 0 && visuals.every(({ dead, life }) => dead || life < b.tick), `${what}: nothing is drawn any more`);
  }
});

test('Lugia\'s round under the water: from its place and back to it, in the open, where it is one against one', async t => {
  const { LugiaLeap } = await load('pool-leap.js'), { deepAt, roomBeside } = await load('pool-plan.js');
  global.document = { createElement: blankCanvas };
  t.after(() => delete global.document);
  for (const size of [[1920, 960], [1080, 1800]]) {   // (the arenas one of its size gets)
    const { pool, mon, ball } = await comingOut(size, '0249', 60, 163), leap = new LugiaLeap(pool, mon, ball), { long } = leap.round;
    for (const far of [0, long]) { const [x, y] = leap.along(far); assert.ok(Math.hypot(x - ball.x, y - ball.y) < 1, `${size}: ${x}, ${y}`); }
    assert.ok(long > 700, `${size}: ${long} px`);
    for (let far = 0; far < long; far += 10) {
      const [x, y] = leap.along(far);
      assert.ok(deepAt(pool.plan, x, y) < -20 && pool.plan.platforms.every(platform => roomBeside(platform, x, y) > 20), `${size}: ${x}, ${y}`);
    }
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

test('ice stays one whole sheet until something breaks through it; then what lies round the hole comes loose, and no more', async () => {
  const { planPool } = await load('pool-plan.js'), { PoolGrid } = await load('pool-grid.js'), { PoolIce } = await load('pool-ice.js'), { BREAK } = await load('field-grid.js');
  const plan = planPool(1440, 720), grid = new PoolGrid(plan), ice = new PoolIce(grid, plan), x = 330, y = 150, loose = tick => [...ice.pieces.values()].filter(({ partsAt }) => tick >= partsAt);
  grid.change(x, y, 200, 'ice');
  for (let tick = 0; tick < 1500; tick++) ice.tick(tick, { moving: true, levelAt: () => 4 }, [{ x, y, radius: 30 }]);
  assert.strictEqual(loose(1500).length, 0);
  assert.ok(ice.pieces.size > 40 && [...ice.pieces.values()].every(({ lift }) => lift === 0), 'stiff over the waves');
  grid.change(x, y, 20, BREAK.ICE);
  ice.strew(x, y, 20, 1500);
  for (let tick = 1500; tick < 1600; tick++) ice.tick(tick, null, []);
  const parted = loose(1600);
  assert.ok(parted.length >= 4 && parted.length < 16, `${parted.length} floes`);
  for (const piece of parted) assert.ok(Math.hypot(piece.x - x, piece.y - y) < 130);
});

test('floes of every size without a gap between them; a heavy blow breaks them, and the parts fly off, stay a while and are gone', async () => {
  const { planPool } = await load('pool-plan.js'), { PoolGrid } = await load('pool-grid.js'), { PoolIce } = await load('pool-ice.js'), { BREAK, GROUND } = await load('field-grid.js');
  const plan = planPool(1440, 720), grid = new PoolGrid(plan), ice = new PoolIce(grid, plan), x = 330, y = 150;
  const areaOf = corners => Math.abs(corners.reduce((sum, [ax, ay], i) => { const [bx, by] = corners[(i + 1) % corners.length]; return sum + ax * by - bx * ay; }, 0)) / 2;
  const sizes = grid.floes.map(floe => areaOf(grid.cornersOf(floe))).sort((a, b) => a - b), ofAll = share => sizes[Math.floor(sizes.length * share)];
  assert.ok(ofAll(0.95) > 5 * ofAll(0.05), 'plates and splinters');
  for (let i = 0; i < 400; i++) { const px = 500 + (i % 20) * 7.3, py = 300 + Math.floor(i / 20) * 5.9, cell = Math.floor(py) * grid.width + Math.floor(px); if (grid.cells[cell] === GROUND.WATER) assert.ok(grid.cellsOf(grid.floeAt(Math.floor(px) + 0.5, Math.floor(py) + 0.5)).includes(cell), `${px}, ${py}`); }

  grid.change(x, y, 120, 'ice');
  ice.tick(0, null, []);
  const frozen = ice.pieces.size, box = grid.change(x, y, 60, BREAK.ICE);
  assert.ok(box && frozen > 15, `${frozen} floes`);
  const struck = [...ice.pieces].filter(([floe]) => floe.kind === GROUND.WATER).map(([, { sharp }]) => areaOf(sharp)).reduce((sum, area) => sum + area, 0);
  ice.strew(x, y, 60, 1);
  const parts = [...ice.shards], away = part => Math.hypot(part.x - x, part.y - y), before = parts.map(away), mean = list => list.reduce((sum, n) => sum + n, 0) / list.length;
  assert.ok(ice.pieces.size < frozen && parts.length > frozen - ice.pieces.size, 'more parts than there were floes');
  assert.ok(Math.abs(parts.reduce((sum, { corners }) => sum + areaOf(corners), 0) / struck - 1) < 0.08, 'as much ice as was broken');
  for (let tick = 2; tick < 120; tick++) ice.tick(tick, null, []);
  assert.ok(mean(parts.map(away)) > mean(before) + 12, 'thrown away from the blow');
  for (const part of parts) assert.ok(![GROUND.LAND, GROUND.WALL].includes(grid.at(part.x, part.y)) || part.vx === 0, 'none on the deck');
  for (let tick = 120; tick < 300; tick++) ice.tick(tick, null, []);
  assert.strictEqual(ice.shards.length, 0);
});

test('a blow on one in the water throws the water up the way it was struck, a move that goes on striking only now and then', async t => {
  const { PoolArena } = await load('pool.js'), { PoolSplashes } = await load('pool-splash.js'), target = { x: 300, y: 200 }, bursts = [], visuals = [];
  global.document = { createElement: blankCanvas };
  t.after(() => delete global.document);
  const pool = { b: { tick: 0 }, struckAt: new WeakMap(), splashes: { burst: (...burst) => bursts.push(burst) } };
  for (; pool.b.tick < 60; pool.b.tick += 5) PoolArena.prototype.strike.call(pool, { x: 200, y: 200 }, target, { power: 90 });
  assert.deepStrictEqual([bursts.length, bursts[0].slice(0, 4)], [4, [300, 200, 1, 0]]);
  new PoolSplashes({ tick: 0, visual: visual => visuals.push(visual) }, () => true).burst(...bursts[0]);
  for (const { life, draw } of visuals) for (let age = 0; age < life; age++) draw(blankCanvas().getContext(), age, age);
  assert.strictEqual(visuals.length, 2);
});

test('who lives in the water, and never climbs out of it', async () => {
  const { livesInWater } = await load('field-fit.js');
  for (const dex of ['0129', '0130', '0321', '0382']) assert.ok(livesInWater({ dex }), dex);
  for (const dex of ['0009', '0025', '0249', '0245']) assert.ok(!livesInWater({ dex }), dex);
});

/** A pool and two Pokémon for a move to be played on, without an engine: what the move asks of them does nothing, but blows are kept. */
async function stage({ user = {}, foe = {} } = {}) {
  const { planPool } = await load('pool-plan.js'), nothing = () => {}, blows = [], misses = [];
  const mon = more => ({ radius: 16, bodyH: 40, z: 0, vz: 0, tilt: 0, stagger: 0, ang: 0, side: 0, sp: { anims: {} }, face: nothing, play: nothing, release: nothing, ...more });
  const b = { tick: 0, fx: { add: nothing }, bounds: { minX: 0, minY: 0, maxX: 1440, maxY: 720 }, sfx: nothing, shakeAdd: nothing, loopStart: nothing, loopStop: nothing, threat: nothing, hit: (...blow) => blows.push(blow), miss: (...miss) => misses.push(miss) };
  const splashes = Object.fromEntries(['drops', 'mist', 'cloud', 'burst', 'stand'].map(name => [name, nothing]));
  const pool = { b, splashes, plan: planPool(1440, 720), waves: { press: nothing, drop: nothing }, field: { freeze: nothing, isBelow: () => false }, surfs: [], isAfloat: () => true, addWave: wave => { pool.surfs.push({ wave }); return wave; } };
  return { pool, blows, misses, user: mon({ x: 560, y: 330, ...user }), foe: mon({ x: 720, y: 360, side: 1, ...foe }) };
}

test('Surf: a hill of water that runs past the foe, throws it once, and sets its rider down in the deep water', async () => {
  const { surf, SurfWave } = await load('pool-surf.js'), { deepAt } = await load('pool-plan.js'), { pool, blows, misses, user, foe } = await stage(), move = { name: 'Surf' };
  let ticks = 0, highest = 0, thrown = 0;
  for (const step of surf(pool, user, foe, move)) { ticks++; highest = Math.max(highest, user.z); thrown = Math.max(thrown, foe.z); assert.strictEqual(step, undefined); }
  assert.ok(ticks > 90 && ticks < 200, `${ticks} ticks`);
  assert.strictEqual(blows.length, 1);
  assert.deepStrictEqual(blows[0].slice(0, 3), [user, foe, move]);
  assert.strictEqual(misses.length, 0);
  assert.ok(highest > 30 && thrown > 30, `ridden ${highest}, thrown ${thrown}`);
  assert.deepStrictEqual([user.z, user.ghost, user.freezeFrame, foe.tilt], [0, false, null, 0]);
  assert.ok(user.x > 640 && deepAt(pool.plan, user.x, user.y) < 0, 'its rider has come along');
  // one under the water that the move does not find there (Muddy Water; for Surf the engine counts it as afloat) is not thrown up by it
  const deep = await stage();
  deep.foe.underground = true;
  for (const step of surf(deep.pool, deep.user, deep.foe, { name: 'Muddy Water' })) assert.strictEqual(step ?? deep.foe.z, deep.foe.z);
  assert.deepStrictEqual([deep.blows.length, deep.misses.length, deep.foe.z], [0, 1, 0]);
  const wave = new SurfWave({ x: 0, y: 0, dx: 1, dy: 0, radius: 16 });
  Object.assign(wave, { strength: 1, broken: 1, front: 300 });
  wave.form();
  assert.ok(wave.heightAt(280, 0) > 40 && wave.heightAt(200, 0) > 40 && wave.heightAt(200, 0) > wave.heightAt(60, 0));
  assert.deepStrictEqual([wave.heightAt(345, 0), wave.heightAt(-50, 0), wave.heightAt(250, wave.half + 1)], [0, 0, 0]);
});

test('Whirlpool: a funnel in open water that takes the foe off its platform, or misses one that got away', async () => {
  const { whirlpool } = await load('pool-whirl.js'), { roomBeside, partOfPlatform } = await load('pool-plan.js');
  const caught = await stage(), barrel = caught.pool.plan.platforms.find(({ kind }) => kind === 'barrel');
  assert.strictEqual(partOfPlatform(barrel, caught.foe.x, caught.foe.y), 'top');
  let highest = 0;
  for (const step of whirlpool(caught.pool, caught.user, caught.foe, { name: 'Whirlpool' })) { highest = Math.max(highest, caught.foe.z); assert.strictEqual(step, undefined); }
  const [{ wave: funnel }] = caught.pool.surfs;
  assert.strictEqual(caught.blows.length, 1);
  assert.ok(highest > 100, `carried up ${highest} px`);
  for (const platform of caught.pool.plan.platforms) assert.ok(roomBeside(platform, funnel.x, funnel.y) > funnel.radius * 0.3, 'clear of the platforms');
  Object.assign(funnel, { strength: 1 });
  assert.ok(funnel.heightAt(funnel.x, funnel.y) < -40 && Math.abs(funnel.heightAt(funnel.x + funnel.radius, funnel.y)) < 0.01);

  const away = await stage();
  let tick = 0;
  for (const step of whirlpool(away.pool, away.user, away.foe, { name: 'Whirlpool' })) if (++tick === 24) away.foe.x += 200; else assert.strictEqual(step, undefined);
  assert.deepStrictEqual([away.blows.length, away.misses.length], [0, 1]);
});

/** A pool with its floor and a swimmer beside the barrel, its foe on it; where the swimmer goes is kept. */
async function swimmingStage(at = {}) {
  const { PoolGrid } = await load('pool-grid.js'), { PoolSwimmers } = await load('pool-swim.js'), { partOfPlatform, planPool } = await load('pool-plan.js'), plan = planPool(1440, 720);
  const barrel = plan.platforms.find(({ kind }) => kind === 'barrel'), foe = { x: barrel.x, y: barrel.y, radius: 16 };
  const user = { x: barrel.x - 200, y: barrel.y + 60, z: 0, vz: 0, radius: 16, mvx: 0, mvy: 0, foe, spec: { dex: '0130' }, face() {}, moveAnim() {}, ...at };
  const pool = { plan, platforms: plan.platforms, grid: new PoolGrid(plan), b: { fighters: [user, foe], bounds: { minX: 0, minY: 0, maxX: 1440, maxY: 720 } }, dives: () => true, field: { isBelow: () => user.isBelow, dive() { user.underground = true; }, surface() { user.underground = false; } } };
  pool.platformAt = (x, y) => pool.platforms.find(platform => partOfPlatform(platform, x, y) === 'top');
  pool.swimmers = new PoolSwimmers(pool);
  return { pool, barrel, user, foe };
}

test('one under the water is faster than afloat, not too fast to be seen, and never leaves the deep water nor comes up under a platform', async () => {
  const { roomBeside } = await load('pool-plan.js'), { GROUND } = await load('field-grid.js'), gone = { afloat: 0, under: 0 };
  for (const way of ['afloat', 'under']) {
    const { pool, user } = await swimmingStage({ x: 420, y: 560 });
    for (let tick = 0; tick < 24; tick++) { Object.assign(user, { mvx: 1, mvy: 0 }); const from = user.x; pool.swimmers.swim(user, way === 'under', true); gone[way] += user.x - from; }
  }
  assert.ok(gone.under > 1.5 * gone.afloat && gone.under < 24 * 3, JSON.stringify(gone));
  // steered straight at everything, for a long time
  const { pool, user } = await swimmingStage();
  for (let tick = 0; tick < 1500; tick++) {
    const angle = Math.floor(tick / 60) * 2.4;
    Object.assign(user, { mvx: Math.cos(angle), mvy: Math.sin(angle) });
    pool.swimmers.swim(user, true, true);
    assert.strictEqual(pool.grid.at(user.x, user.y), GROUND.WATER);
    assert.ok(pool.grid.depthAt(user.x, user.y) >= 14 && pool.platforms.every(platform => roomBeside(platform, user.x, user.y) > 5), `${user.x}, ${user.y}`);
  }
});

test('a blow of the body by a diver: round the foe\'s platform under the water, out of it beside that, and then the move', async () => {
  const { runOnPool } = await load('pool-moves.js'), { roomBeside, deepAt } = await load('pool-plan.js'), { pool, barrel, user, foe } = await swimmingStage(), from = { x: user.x, y: user.y };
  let under = 0, struckAt = null;
  function* blow() { struckAt = { x: user.x, y: user.y, lift: user.vz, under: user.underground }; yield; }
  for (const step of runOnPool(pool, { name: 'Waterfall', cat: 'phys' }, user, foe, blow)) { under += user.underground ? 1 : 0; assert.strictEqual(step, undefined); }
  assert.ok(under > 5 && under <= 60, `${under} ticks under the water`);
  assert.ok(struckAt.lift > 3 && !struckAt.under && Math.hypot(struckAt.x - from.x, struckAt.y - from.y) > 60);
  assert.ok(deepAt(pool.plan, struckAt.x, struckAt.y) < 0 && roomBeside(barrel, struckAt.x, struckAt.y) < 40, 'beside the platform');
  // and back into the water, on over the platform
  Object.assign(user, { x: barrel.x + 20, y: barrel.y });
  const landing = pool.swimmers.waterAhead(user, { x: barrel.x - 120, y: barrel.y });
  assert.ok(landing.x > barrel.x + barrel.rx && pool.grid.depthAt(landing.x, landing.y) > 14);
  // both under the water (field-below.js), it needs no way round
  Object.assign(user, from, { isBelow: true });
  assert.strictEqual(runOnPool(pool, { name: 'Waterfall', cat: 'phys' }, user, foe, () => 'at once'), 'at once');
});

test('the field changes once a side has lost half its team, and has some left to go on in the pool', async () => {
  const { FieldChange } = await load('pool-change.js'), team = (count, fallen) => Array.from({ length: count }, (_, i) => ({ fainted: i < fallen }));
  const isDue = (first, second, phase = 'fight') => FieldChange.prototype.isDue.call({ b: { phase }, sides: [team(...first), team(...second)] });
  // (so many fallen of a team of so many: from how many on)
  for (const [count, from] of [[1, 2], [2, 1], [3, 1], [4, 2], [5, 2], [6, 3]]) for (let fallen = 0; fallen <= count; fallen++)
    for (const sides of [[[count, fallen], [6, 0]], [[6, 0], [count, fallen]]]) assert.strictEqual(isDue(...sides), fallen >= from && fallen < count, `${fallen} of ${count}`);
  assert.strictEqual(isDue([2, 1], [2, 0], 'intro'), false);
});

test('the engine asks the pool for each move it starts: Surf, Muddy Water and Whirlpool are the pool\'s, the others stay the engine\'s', async () => {
  const { runOnPool } = await load('pool-moves.js'), { pool, blows, user, foe } = await stage(), move = { name: 'Muddy Water', power: 90 }, engineRun = () => 'the engine\'s';
  for (const step of runOnPool(pool, move, user, foe, engineRun)) assert.strictEqual(step, undefined);
  assert.deepStrictEqual([blows.length, blows[0][2]], [1, move]);
  assert.ok(runOnPool(pool, { name: 'Surf' }, user, foe, engineRun).next && runOnPool(pool, { name: 'Whirlpool' }, user, foe, engineRun).next);
  assert.deepStrictEqual([runOnPool(pool, { name: 'Tackle', cat: 'spec' }, user, foe, engineRun), runOnPool(pool, { name: 'Surf' }, user, null, engineRun)], ['the engine\'s', 'the engine\'s']);
  const engine = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../engine/patches/23-field-water/edits.js'), 'utf8');
  assert.match(engine, /s\.pbMoveRun\?s\.pbMoveRun\(a,t,n,\(\)=>s\.rk&&t\?pbRun/);
});
