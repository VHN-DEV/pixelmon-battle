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
  const shown = [],
    note =
      (what) =>
      (...how) =>
        void shown.push([what, ...how.slice(2)].join(' ').trim()),
    liquid = { press() {}, isAt: () => true, splash: note('splash'), shock: note('shock') },
    below = new FieldBelow(b, { grid, liquid, stateOf, endDive, steam: note('steam') });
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
  return { GROUND, grid, b, below, fighters, stateOf, came, shown, dive, run };
}

test('once both have dived they fight below, in reach of each other; then both burst out', async () => {
  const { b, below, fighters, stateOf, came, dive, run } = await lake(),
    [one, other] = fighters;
  dive(one, { fromAir: true });
  run(40);
  assert.ok(!below.isOn, 'one alone only hides there');
  dive(other);
  run(20);
  assert.ok(below.isOn);
  assert.ok(fighters.every((f) => !f.underground && !f.ghost && !stateOf(f).dive));
  run(800);
  assert.ok(!below.isOn, 'they need air');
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
  assert.ok(!below.isOn && came.length === 5, 'the beaten one stays down');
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

test('a move stays under the water until, now and then, it breaks out as it strikes; ice never does, fire goes out and boils, thunder comes from above', async (t) => {
  const { b, below, fighters, shown, dive, run } = await lake(),
    [user, foe] = fighters,
    uses = (name, type, power = 90) => {
      Object.assign(user, { action: {}, actionIsMove: true, lastMove: { name, type, power, windup: 0 } });
      b.actor = user;
      shown.length = 0;
    },
    strikes = () => below.struck(user, foe, user.lastMove);
  t.mock.method(Math, 'random', () => 0.1);
  uses('Hydro Pump', 'water');
  assert.strictEqual(below.useAt(), null, 'nobody is under the water');
  user.action = null;
  fighters.forEach((f) => dive(f));
  run(1);
  uses('Hydro Pump', 'water');
  assert.ok(below.hides(user) && !below.useAt().isOut, 'on its way it is under the water');
  strikes();
  assert.ok(!below.hides(user) && below.useAt().isOut && shown[0].startsWith('splash'));
  uses('Ice Beam', 'ice');
  strikes();
  assert.ok(below.hides(user) && !shown.length);
  uses('Flamethrower', 'fire');
  run(20);
  strikes();
  assert.ok(below.hides(user) && shown.length > 2 && shown.every((what) => what.startsWith('steam')));
  uses('Thunder', 'electric');
  user.lastMove.windup = 20;
  assert.ok(!below.useAt().isOut, 'it gathers down there');
  run(20);
  assert.ok(!below.hides(user) && below.useAt().isOut, 'out of the sky');
  strikes();
  assert.ok(shown.some((what) => what.startsWith('shock')));
  b.actor = null;
  assert.ok(below.useAt(foe) && !below.useAt({ x: foe.x + 500, y: foe.y }));
});

test('what is under the water is drawn right after it, before the first shadow, and is itself again after the picture', async () => {
  const { BelowView } = await load('field-below-view.js'),
    drawn = [],
    shape = (name, layer, more) => ({ name, layer, draw: () => drawn.push(name), ...more }),
    fight = { isOn: true, sink: 5, useAt: () => null },
    b = {
      visuals: [shape('water', 'ground'), shape('sun', 'top')],
      visual: (effect) => b.visuals.push(effect),
      fx: { list: [], add() {}, draw() {} },
      fighters: [30, 10].map((y) => ({ y, drawShadow: () => drawn.push('shadow') })),
      drawWorld(context) {
        for (const { layer, draw } of b.visuals) if (layer === 'ground') draw(context);
        for (const f of [...b.fighters].sort((one, other) => one.y - other.y)) f.drawShadow(context);
        for (const { layer, draw } of b.visuals) if (layer !== 'ground') draw(context);
      },
    },
    view = new BelowView(b, null, fight),
    shadows = b.fighters.map((f) => f.drawShadow);
  view.keepWater = () => {};
  view.cover = (context, veil) => drawn.push(`veil ${veil > 0.5 ? 'thick' : 'thin'}`);
  fight.useAt = () => ({ isOut: false, isFire: false });
  b.visual(shape('beam', 'top', { pbOver: true }));
  fight.useAt = () => ({ isOut: true });
  b.visual(shape('bolt', 'top'));
  b.drawWorld({ translate() {} });
  assert.deepStrictEqual(drawn.splice(0), ['water', 'beam', 'veil thin', 'shadow', 'shadow', 'sun', 'bolt']);
  assert.ok(b.visuals.length === 4 && b.visuals[2].layer === 'top' && b.visuals[2].pbOver);
  assert.deepStrictEqual(
    b.fighters.map((f) => f.drawShadow),
    shadows,
  );
  fight.isOn = false;
  b.drawWorld({ translate() {} });
  assert.deepStrictEqual(drawn, ['water', 'shadow', 'shadow', 'sun', 'beam', 'bolt']);
});
