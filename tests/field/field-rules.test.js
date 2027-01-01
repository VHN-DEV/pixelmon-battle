// The battle fields' pure rules (src/offline/js/field-grid.js, field-fit.js): the floors laid, moves changing them, the searches
// a Pokémon in the water uses to find the shore or hop a gap, and how each Pokémon suits a field.
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const load = name => import(pathToFileURL(path.join(__dirname, '../../src/offline/js', name)).href);
const W = 960, H = 480;

test('the water field: the trainers stand on islands, the middle is water with islands to hop', async () => {
  const { GROUND, buildFieldGrid } = await load('field-grid.js');
  // where the Pokémon come out (Singles and Doubles) and the trainers stand, on the arena's own size and a 2D battle's three
  for (const [width, height] of [[W / 2, H / 2], [W * 1.25, H * 1.25], [W * 1.5, H * 1.5], [W * 1.75, H * 1.75]]) for (let seed = 0; seed < 40; seed++) {
    const grid = buildFieldGrid('water', width, height, seed);
    for (const [x, y] of [14, 70].flatMap(dx => [0.5, 0.3, 0.7].flatMap(part => [[dx, height * part], [width - dx, height * part]])))
      assert.strictEqual(grid.at(x, y), GROUND.LAND, `${width} x ${height}, seed ${seed}: ${x},${y}`);
  }
  const grid = buildFieldGrid('water', W, H, 42);
  assert.strictEqual(grid.at(W / 2, H / 2 - 4), GROUND.LAND, 'the middle island');
  assert.strictEqual(grid.at(W * 0.5, 20), GROUND.WATER);
  assert.strictEqual(grid.depthAt(70, H / 2), 0);
  assert.ok(grid.depthAt(W * 0.5, 20) > 0);
  // the same seed lays the same field
  assert.deepStrictEqual(buildFieldGrid('water', W, H, 42).cells, grid.cells);
});

test('the water field: one that cannot swim hops from island to island to the other side, on each size of the floor', async () => {
  const { GROUND, buildFieldGrid, hopStretch } = await load('field-grid.js');
  const { FIELD_RULES } = await load('field-data.js');
  for (const [width, height] of [[1200, 600], [1440, 720], [1680, 840], [675, 1125], [945, 1575]]) for (let seed = 1; seed <= 6; seed++) {
    const grid = buildFieldGrid('water', width, height, seed), range = FIELD_RULES.hopRangePx * hopStretch(width, height);
    // the land in 12 px steps; from where a Pokémon comes out, on to every spot a hop reaches
    const spots = [];
    for (let y = 2; y < height; y += 12) for (let x = 2; x < width; x += 12) if (grid.at(x, y) === GROUND.LAND) spots.push([x, y]);
    const upright = height > width, start = upright ? [width / 2, height - 80] : [70, height / 2], end = upright ? [width / 2, 80] : [width - 70, height / 2];
    let edge = [start], left = spots;
    while (edge.length && left.length) {
      const isNear = ([x, y]) => edge.some(([ex, ey]) => Math.hypot(x - ex, y - ey) <= range);
      const next = left.filter(isNear);
      left = left.filter(spot => !next.includes(spot));
      edge = next;
    }
    assert.ok(!left.some(([x, y]) => Math.hypot(x - end[0], y - end[1]) < 10), `${width} x ${height}, seed ${seed}: the foe's island is out of reach`);
  }
});

test('moves change the floor: Ice freezes water, Fire melts it, Water cools lava, Groudon makes land', async () => {
  const { GROUND, FieldGrid } = await load('field-grid.js');
  const grid = new FieldGrid(100, 100, GROUND.WATER);
  const frozen = grid.change(50, 50, 10, 'ice');
  assert.ok(frozen.count > 250 && frozen.x0 >= 40 && frozen.x1 <= 60);
  assert.strictEqual(grid.at(50, 50), GROUND.ICE);
  assert.strictEqual(grid.at(70, 50), GROUND.WATER);
  assert.strictEqual(grid.change(50, 50, 10, 'ice'), null, 'nothing left to freeze');
  grid.change(50, 50, 5, 'fire');
  assert.strictEqual(grid.at(50, 50), GROUND.WATER);
  assert.strictEqual(grid.at(50, 58), GROUND.ICE);
  grid.change(20, 20, 6, 'magma');
  assert.strictEqual(grid.at(20, 20), GROUND.CRUST);
  const lava = new FieldGrid(40, 40, GROUND.LAVA);
  lava.change(20, 20, 6, 'water');
  assert.strictEqual(lava.at(20, 20), GROUND.CRUST);
  lava.change(20, 20, 6, 'fire');
  assert.strictEqual(lava.at(20, 20), GROUND.LAVA);
  lava.change(20, 20, 6, 'ice');
  assert.strictEqual(lava.at(20, 20), GROUND.CRUST, 'ice cools lava too');
});

test('an upright arena (a phone held upright): the trainers at the top and the bottom stand on islands', async () => {
  const { GROUND, buildFieldGrid } = await load('field-grid.js');
  const width = 405, height = 675;
  for (let seed = 0; seed < 40; seed++) {
    const grid = buildFieldGrid('water', width, height, seed);
    for (const [x, y] of [8, 22, 80].flatMap(dy => [0.5, 0.28, 0.72].flatMap(part => [[width * part, dy], [width * part, height - dy]])))
      assert.strictEqual(grid.at(x, y), GROUND.LAND, `seed ${seed}: ${x},${y}`);
  }
});

test('the arena turns: the floor goes with it, as a move left it, and back', async () => {
  const { GROUND, buildFieldGrid } = await load('field-grid.js');
  const grid = buildFieldGrid('water', 720, 360, 5), x = 396, y = 36;   // (in the water over the middle island)
  grid.change(x, y, 20, 'ice');
  grid.turn(405, 675);
  assert.deepStrictEqual([grid.width, grid.height], [405, 675]);
  assert.strictEqual(grid.at((y / 360) * 405, (1 - x / 720) * 675), GROUND.ICE, 'the ice, where the place turned to');
  assert.strictEqual(grid.at(202, 660), GROUND.LAND, 'the left trainer is at the bottom');
  grid.turn(720, 360);
  assert.strictEqual(grid.at(x, y), GROUND.ICE);
  assert.strictEqual(grid.at(x, y + 60), GROUND.WATER);
  assert.ok(grid.depthAt(x, y) > 0);
});

test('depth: shallow near the shore, a frozen lake deep throughout', async () => {
  const { GROUND, FieldGrid, buildFieldGrid } = await load('field-grid.js');
  const grid = new FieldGrid(200, 40, GROUND.LAND);
  grid.forEachIn(20, 0, 200, 40, (column, row, index) => (grid.cells[index] = GROUND.WATER));
  grid.measureDepth();
  assert.ok(grid.depthAt(22, 20) <= 3);
  assert.ok(Math.abs(grid.depthAt(50, 20) - 30) < 2);
  assert.strictEqual(grid.depthAt(10, 20), 0);
  const ice = buildFieldGrid('ice', W, H, 1);
  assert.strictEqual(ice.at(W / 2, H / 2), GROUND.ICE);
  assert.strictEqual(ice.depthAt(W / 2, H / 2), 64);
});

test('the shore search and the hop across a gap', async () => {
  const { GROUND, FieldGrid } = await load('field-grid.js');
  const grid = new FieldGrid(300, 40, GROUND.LAND);
  grid.forEachIn(100, 0, 160, 40, (column, row, index) => (grid.cells[index] = GROUND.WATER));
  const onLand = kind => kind !== GROUND.WATER;
  const shore = grid.nearest(110, 20, onLand, 100);
  assert.ok(shore && shore.x < 100 && shore.x > 96 && Math.abs(shore.y - 20) < 8, JSON.stringify(shore));   // (within a ring's step)
  assert.deepStrictEqual(grid.nearest(50, 20, onLand, 100), { x: 50, y: 20 });
  const gap = grid.reachAcross(95, 20, 1, 0, 100, onLand);
  assert.ok(gap >= 64 && gap <= 68, String(gap));
  assert.strictEqual(grid.reachAcross(95, 20, 1, 0, 40, onLand), null, 'the far side out of reach');
  assert.strictEqual(grid.reachAcross(10, 20, -1, 0, 100, onLand), null, 'no gap: the floor ends');
});

test('field fit: swimmers, runners, fliers and Groudon on water; the lead that suits the field goes first', async () => {
  const { fieldFit, leadForField } = await load('field-fit.js');
  const water = mon => fieldFit('water', mon);
  assert.strictEqual(water({ types: ['psychic', 'flying'], dex: '0249', flies: true }).note, 'Bay lượn và lặn né đòn');
  assert.strictEqual(water({ types: ['water'], dex: '0245' }).note, 'Chạy trên mặt nước');
  assert.strictEqual(water({ types: ['ground'], dex: '0383' }).note, 'Làm nước bốc hơi thành đá');
  assert.ok(water({ types: ['rock', 'ground'], dex: '0095' }).bad);
  assert.ok(water({ types: ['ghost', 'poison'], dex: '0094' }).good, 'Gengar floats over it');
  assert.ok(water({ types: ['normal', 'flying'], dex: '0085', flies: true }).bad, 'Dodrio cannot fly');
  assert.ok(water({ types: ['normal', 'flying'], dex: '0018', flies: true }).good);
  assert.strictEqual(fieldFit('lava', { types: ['fire'], dex: '0006' }).score, 3);
  assert.strictEqual(fieldFit('rock', { types: ['rock'], dex: '0095' }).score, 2);
  const mons = { onix: { types: ['rock', 'ground'], dex: '0095' }, lapras: { types: ['water', 'ice'], dex: '0131' }, magmar: { types: ['fire'], dex: '0126' } };
  assert.deepStrictEqual(leadForField(['onix', 'magmar', 'lapras'], 'water', k => mons[k]), ['lapras', 'onix', 'magmar']);
  assert.deepStrictEqual(leadForField(['onix', 'lapras', 'magmar'], 'lava', k => mons[k]), ['magmar', 'onix', 'lapras']);
  assert.deepStrictEqual(leadForField(['onix'], 'lava', k => mons[k]), ['onix']);
});

test('who goes into the water: as the games and the Pokédex show each species', async () => {
  const { canDive, canSwim, fliesOver, runsOnWater, shunsWater } = await load('field-fit.js');
  const eevee = { types: ['normal'], dex: '0133' }, flareon = { types: ['fire'], dex: '0136' }, volcanion = { types: ['fire', 'water'], dex: '0721' };
  assert.ok(canSwim(eevee) && !canDive(eevee), 'Eevee swims on the surface only');
  assert.ok(!canSwim(flareon) && shunsWater(flareon));
  assert.ok(canDive({ types: ['water'], dex: '0009' }) && canDive({ types: ['psychic', 'flying'], dex: '0249' }));
  assert.ok(!canSwim({ types: ['normal'], dex: '0143' }) && !shunsWater({ types: ['normal'], dex: '0143' }), 'Snorlax wades');
  assert.ok(shunsWater({ types: ['rock'], dex: '0185' }), 'Sudowoodo hates water');
  assert.ok(!canSwim(volcanion) && !shunsWater(volcanion), 'Volcanion is put on a float, but does not mind water');
  assert.ok(runsOnWater({ types: ['water'], dex: '0245' }) && runsOnWater({ types: ['fairy'], dex: '0036' }));
  assert.ok(fliesOver({ types: ['bug', 'fighting'], dex: '0214' }) && !fliesOver({ types: ['dark', 'flying'], dex: '0629' }));
});

test('the water surface: a drop sends a ring out, the shore stops it, and it calms down', async () => {
  const { WaveSurface } = await load('field-waves.js');
  const waves = new WaveSurface(200, 120);
  waves.setBasin({ x0: 0, y0: 0, x1: 200, y1: 120 }, x => x < 140);
  waves.drop(60, 60, 10, 5);
  const highest = (x0, x1) => { let top = 0; for (let x = x0; x < x1; x += 2) top = Math.max(top, Math.abs(waves.levelAt(x, 60))); return top; };
  assert.ok(highest(100, 130) < 0.01, 'nothing far off yet');
  let reached = 0, beyondShore = 0;
  for (let tick = 0; tick < 120; tick++) { waves.step(); reached = Math.max(reached, highest(100, 130)); beyondShore = Math.max(beyondShore, highest(146, 198)); }
  assert.ok(reached > 0.05, `the ring came by: ${reached}`);
  assert.strictEqual(beyondShore, 0, 'no waves on land');
  for (let tick = 0; tick < 1500; tick++) waves.step();
  assert.ok(highest(0, 140) < 0.05, 'calm again');
});

test('the water surface, shore by shore: every cell is pulled by the liquid beside it and by nothing else, also after the shore has changed', async () => {
  const { WaveSurface } = await load('field-waves.js');
  const waves = new WaveSurface(120, 90), { columns, rows } = waves, plain = { level: new Float32Array(columns * rows), speed: new Float32Array(columns * rows) };
  const isLake = (x, y) => Math.sin(x * 0.11) + Math.cos(y * 0.13 + x * 0.05) < 0.7, isSmaller = (x, y) => isLake(x, y) && x + y < 130, all = { x0: 0, y0: 0, x1: 120, y1: 90 };
  // the same wave, worked out cell by cell as it is written down in step()'s description
  const tickPlainly = () => {
    const { level, speed } = plain, { open } = waves;
    const pull = (i, j) => (open[j] ? level[j] - level[i] : 0);
    for (let i = columns; i < level.length - columns; i++) if (open[i]) speed[i] = (speed[i] + 0.34 * (pull(i, i - 1) + pull(i, i + 1)) + 0.085 * (pull(i, i - columns) + pull(i, i + columns))) * 0.982;
    for (let i = 0; i < level.length; i++) if (open[i]) level[i] = (level[i] + speed[i]) * 0.996;
  };
  waves.setBasin(all, isLake);
  for (const [tick, basin] of [[0, null], [40, isSmaller], [80, isLake]]) {
    if (basin) waves.setBasin(all, basin);
    waves.press(30 + tick / 2, 40, 16, 3);
    plain.level.set(waves.level); plain.speed.set(waves.speed);
    for (let i = 0; i < 40; i++) { waves.step(); tickPlainly(); }
    const off = plain.level.reduce((most, h, i) => Math.max(most, Math.abs(h - waves.level[i])), 0), high = plain.level.reduce((most, h) => Math.max(most, Math.abs(h)), 0);
    assert.ok(high > 0.1 && off < 1e-4, `from tick ${tick}: ${off} off, waves of ${high}`);
  }
});

test('the water surface runs where the picture shows it: there as if all of it did, beyond it is still, also where the picture has gone on', async () => {
  const { WaveSurface, shownOn } = await load('field-waves.js');
  const all = { x0: 0, y0: 0, x1: 900, y1: 600 }, make = () => { const waves = new WaveSurface(900, 600); waves.setBasin(all, () => true); return waves; };
  // (a canvas of 400 x 200 over the floor from 250, 200 on, twice as large; and one that shows more than the floor)
  const canvasAt = (x0, y0, zoom, width, height) => ({ canvas: { width, height }, getTransform: () => ({ inverse: () => ({ transformPoint: ({ x, y }) => ({ x: x0 + x / zoom, y: y0 + y / zoom }) }) }) });
  const picture = shownOn(canvasAt(250, 200, 2, 400, 200), 900, 600);
  assert.deepStrictEqual(picture, { x0: 250, y0: 200, x1: 450, y1: 300 });
  assert.deepStrictEqual(shownOn(canvasAt(-130, -130, 1, 1160, 860), 900, 600), all);
  const whole = make(), part = make(), isIn = (waves, i, { x0, y0, x1, y1 }, beyond) => {
    const column = i % waves.columns, x = (column - 0.5) * waves.cell, y = ((i - column) / waves.columns - 0.5) * waves.cell;
    return x > x0 - beyond && x < x1 + beyond && y > y0 - beyond && y < y1 + beyond;
  };
  const off = box => whole.level.reduce((most, h, i) => (isIn(whole, i, box, 0) ? Math.max(most, Math.abs(h - part.level[i])) : most), 0);
  const isStillBeyond = box => part.level.every((h, i) => h === 0 && part.speed[i] === 0 || isIn(part, i, box, 100));
  part.watch(picture);
  for (let tick = 0; tick < 200; tick++) {
    if (tick % 25 === 0) for (const waves of [whole, part]) { waves.drop(280 + tick, 210 + tick / 3, 20, 5); waves.press(800, 500, 30, 5); }
    whole.step(); part.step();
  }
  assert.ok(off(picture) < 0.1 && isStillBeyond(picture), `${off(picture)} off in the picture`);
  const next = { x0: 400, y0: 250, x1: 600, y1: 350 };
  part.watch(next);
  assert.ok(isStillBeyond(next) && part.level.some(h => h), 'what the picture has left is still, what it still shows is not');
});

test('the water surface is drawn a part a frame, and shown once it is whole: the surface of one moment', async t => {
  const { SurfaceView, WaveSurface } = await load('field-waves.js'), had = globalThis.document, all = { x0: 0, y0: 0, x1: 300, y1: 200 };
  t.after(() => { globalThis.document = had; });
  // (a canvas that keeps what was last put on it, and how often)
  globalThis.document = { createElement: () => { const canvas = { puts: 0, getContext: () => ({ createImageData: (width, height) => ({ data: new Uint8ClampedArray(width * height * 4) }), putImageData(image) { canvas.shown = Buffer.from(image.data); canvas.puts++; } }) }; return canvas; } };
  const make = () => { const waves = new WaveSurface(300, 200), view = new SurfaceView(waves, 300, 200, 'water'); waves.setBasin(all, (x, y) => x + y > 90); view.measureShore((x, y) => x + y > 90, all); return view; };
  const draw = (view, frame) => { view.draw({ drawImage() {} }, frame, all); return view.canvas; };
  const view = make(), first = draw(view, 9);
  assert.ok(first.puts === 1 && first.shown.equals(draw(make(), 9).shown), 'the first picture is whole');
  draw(view, 10); draw(view, 10);
  assert.ok(view.pass && first.puts === 1, 'the next one is under way');
  assert.ok(draw(view, 11).puts === 2 && first.shown.equals(draw(make(), 10).shown) && !first.shown.equals(draw(make(), 11).shown), 'then shown, as the surface was when it was begun');
  assert.ok(draw(view, 14).puts === 3, 'fewer pictures than frames: more of it in each');
  assert.ok(draw(view, 3).puts === 4 && first.shown.equals(draw(make(), 3).shown), 'another battle, or the picture goes beyond what is drawn: all of it at once');
});

test('a heavy blow on a picture arena: whole planks go to the sea, rock and ice break to what is under them; the floor remembers how it was laid', async () => {
  const { BREAK, GROUND, FieldGrid } = await load('field-grid.js');
  for (const [ground, how, under] of [[GROUND.WOOD, BREAK.PLANKS, GROUND.WATER], [GROUND.LAND, BREAK.ROCK, GROUND.LAVA], [GROUND.ICE, BREAK.ICE, GROUND.WATER]]) {
    const grid = new FieldGrid(720, 351, ground);
    grid.keepLaid();
    assert.ok(grid.change(300, 170, 30, how).count > 700, how);
    assert.strictEqual(grid.at(300, 170), under, how);
    assert.strictEqual(grid.at(300, 220), ground, how);
    const broken = grid.cells.filter((cell, i) => cell !== grid.laid[i]).length;
    grid.turn(351, 720);
    assert.strictEqual(grid.at(170, 720 - 300), under, `${how}: the hole turns with the arena`);
    assert.ok(Math.abs(grid.cells.filter((cell, i) => cell !== grid.laid[i]).length - broken) < broken * 0.05, how);
    grid.gone = true;
    assert.strictEqual(grid.at(170, 420), GROUND.LAND, 'the floor is away: plain land');
    assert.strictEqual(grid.change(100, 100, 30, how), null);
  }
});
