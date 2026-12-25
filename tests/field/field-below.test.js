// The fight under the water of the battle fields (src/offline/js/field-below.js): it begins once both have dived, they swim in the deep
// water, and it ends when their time is up, when one of them is beaten or by a move that needs the surface.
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

/** A lake with two Pokémon in its deep water, and the fight under it; nothing is drawn. */
async function lake() {
  const { GROUND, buildFieldGrid } = await load('field-grid.js'),
    { FieldBelow } = await load('field-below.js'),
    grid = buildFieldGrid('water', W, H, 42),
    deep = [];
  for (let y = 60; y < H - 60; y += 10) for (let x = 200; x < W - 200; x += 10) if (grid.depthAt(x, y) > 48) deep.push({ x, y });
  const states = new Map(),
    came = [],
    fighters = [deep[0], deep.at(-1)].map((spot, side) => ({
      ...spot,
      side,
      z: 0,
      radius: 20,
      bodyH: 40,
      spec: { types: ['water'], dex: '0350' },
    })),
    b = { W, H, tick: 0, frame: 0, phase: 'fight', cam: { x: 0, y: 0 }, fighters, visual() {} },
    stateOf = (f) => states.get(f) ?? states.set(f, { dive: null, depth: 60 }).get(f);
  const endDive = (f, state, burst) => {
    came.push([f.side, burst, state.dive.fromAir]);
    state.dive = null;
  };
  const below = new FieldBelow(b, { grid, liquid: {}, stateOf, endDive });
  below.view.prepare = () => {};
  const dive = (f, more) => {
    stateOf(f).dive = { move: null, owner: null, since: b.tick, until: b.tick + 150, fromAir: false, ...more };
    f.underground = f.ghost = true;
  };
  const run = (ticks) => {
    for (let i = 0; i < ticks; i++) {
      b.tick++;
      below.tick();
    }
  };
  return { GROUND, grid, b, below, fighters, stateOf, came, dive, run };
}

test('once both have dived they fight below, whole and in reach, without the trainers; then both burst out', async () => {
  const { b, below, fighters, stateOf, came, dive, run } = await lake(),
    [one, other] = fighters;
  dive(one, { fromAir: true });
  run(40);
  assert.ok(!below.isOn, 'one alone only hides there');
  dive(other);
  run(20);
  assert.ok(below.isOn && b.trHidden14);
  assert.ok(fighters.every((f) => !f.underground && !f.ghost && !stateOf(f).dive && stateOf(f).depth === 0));
  run(800);
  assert.ok(!below.isOn && !b.trHidden14, 'they need air');
  assert.deepStrictEqual(came, [
    [0, true, true],
    [1, true, false],
  ]);
  fighters.forEach((f) => dive(f));
  b.fighters.push({ side: 1 });
  run(30);
  assert.ok(!below.isOn, 'not with a third one on the field');
});

test('a move that needs the surface takes both up at once, and so do a Mega Evolution and the fall of one; a scene of a move does not', async () => {
  const { b, below, fighters, came, dive, run } = await lake(),
    [one, other] = fighters;
  const goDown = () => {
    fighters.forEach((f) => dive(f));
    run(20);
    assert.ok(below.isOn);
  };
  goDown();
  Object.assign(one, { action: {}, actionIsMove: true, lastMove: { name: 'Ice Beam' } });
  run(5);
  assert.ok(below.isOn);
  one.lastMove = { name: 'Surf' };
  run(1);
  assert.ok(!below.isOn && came.length === 2);
  one.action = null;
  goDown();
  Object.assign(one, { action: {}, lastMove: { name: 'Mirror Coat' } });
  b.cinematic = true;
  run(1);
  assert.ok(below.isOn, 'a scene of a move goes on down there');
  one.action = null;
  run(1);
  assert.ok(!below.isOn && came.length === 4, 'a Mega Evolution does not');
  b.cinematic = false;
  goDown();
  other.fainted = true;
  run(1);
  assert.ok(!below.isOn && !b.trHidden14 && came.length === 5, 'the beaten one stays down');
});

test('they swim in the deep water: the rocks stop them, and one thrown on the rocks slides back', async () => {
  const { below, fighters, grid, stateOf, dive, run } = await lake(),
    [one] = fighters;
  fighters.forEach((f) => dive(f));
  run(20);
  const state = stateOf(one);
  one.mvx = -2;
  for (let i = 0; i < 600; i++) {
    one.x += one.mvx;
    below.keep(one, state);
    assert.ok(below.isDeep(one.x, one.y));
  }
  const land = grid.nearest(one.x, one.y, (kind, x, y) => !below.isDeep(x, y) && !below.isDeep(x - 30, y), 400);
  Object.assign(one, land, { mvx: 0 });
  for (let i = 0; i < 60; i++) below.keep(one, state);
  assert.ok(below.isDeep(one.x, one.y));
});

test('one goes down after its foe, making up its mind once for each dive, not under its own attack nor soon after a fight below', async (t) => {
  const { b, below, fighters, dive, run } = await lake(),
    [one, other] = fighters;
  t.mock.method(Math, 'random', () => 0.1);
  assert.ok(!below.follows(one));
  dive(other);
  assert.ok(!below.follows(one), 'it has not seen it yet');
  run(30);
  assert.ok(below.follows(one) && !below.follows(one));
  dive(other, { owner: one });
  run(30);
  assert.ok(!below.follows(one), 'that one only dodges');
  dive(other);
  below.readyAt = b.tick + 100;
  run(30);
  assert.ok(!below.follows(one));
});
