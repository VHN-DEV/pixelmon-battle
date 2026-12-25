// Giratina's world (engine/patches/36-distortion-world, src/offline/js/distortion-world.js): the arena it takes the place of comes
// back as it was, Giratina's pull takes every other Pokémon on the field and every trainer with it, and there are ways out: the foes
// break out by hurting Giratina there, and the world holds 15 seconds at most.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const prelude = fs.readFileSync(path.join(__dirname, '../../engine/patches/36-distortion-world/prelude.js'), 'utf8');

test('the world takes the place of the arena, and the arena comes back as it was', () => {
  const lights = [], layout = { landscape: true };
  // (the engine's globals the prelude reads: the layout, the light setter and the light now; and how patch 28 turns a spot)
  const open = new Function('F0', 'Xw1', 'GE0', 'pbTurnedSpot', prelude + '; return pbOpenDistortionWorld;')(layout, l => lights.push(l), 0.55, ({ x }) => ({ x: x + 1 }));
  let laid = 0;
  const ground = {}, crates = [{ x: 5 }];
  const battle = { theme: 'lumiconf', trainerArena: false, bounds: { minX: 1 }, ground, decals: [], lumiconf: { spook() {} }, props: { crates },
    pbLayArena() { laid++; this.ground = this.theme === 'distortionworld' ? 'violet' : 'relaid'; if (this.theme === 'distortionworld') this.distortionworld = {}; } };
  const close = open(battle);
  assert.strictEqual(battle.theme, 'distortionworld');
  assert.strictEqual(battle.lumiconf, null, "the arena's own things are not drawn in the world");
  assert.deepStrictEqual(battle.props.crates, [], "the Stadium's crates stay behind");
  close();
  assert.strictEqual(laid, 1, 'the arena is not laid again');
  assert.strictEqual(battle.theme, 'lumiconf');
  assert.strictEqual(battle.ground, ground);
  assert.ok(battle.lumiconf && battle.props.crates === crates && battle.distortionworld === null);
  assert.deepStrictEqual(lights, [0.55]);
  // the phone turned while in the world: the arena's floor is laid again for the new layout, its own things come back
  const closeTurned = open(battle);
  layout.landscape = false;
  closeTurned();
  assert.strictEqual(laid, 3);
  assert.strictEqual(battle.theme, 'lumiconf');
  assert.strictEqual(battle.ground, 'relaid');
  assert.ok(battle.lumiconf && battle.props.crates === crates && crates[0].x === 6, 'they turn with it, once');
});

const load = () => import(pathToFileURL(path.join(__dirname, '../../src/offline/js/distortion-world.js')).href);
/** Whether a fighter is as the engine keeps it: seen, touchable, in its own colours, and the battle going on. */
const isItself = (b, f) => f.alpha === 1 && !f.ghost && !f.megaing && !f.heatTint && !b.cinematic;

test("Giratina's pull takes every other Pokémon and every trainer, and gives the trainers' pose back", async () => {
  const { installDistortionWorld } = await load();
  const visuals = [], swaps = [];
  let opened = 0, closed = 0;
  const foe = { side: 1, x: 600, y: 200, radius: 16, bodyH: 40 }, ally = { side: 0, x: 200, y: 260, radius: 16, bodyH: 40 };
  const giratina = { side: 0, x: 200, y: 180, hp: 200, maxHp: 200, foe, play() {}, face() {} };
  const teams = [{ side: 0, tr: { x: 14, y: 180 } }, { side: 1, tr: { x: 700, y: 180 } }];
  const arenaPose = () => null;
  const b = { tick: 0, fighters: [giratina, foe, ally], teams, trPose12: arenaPose, visual: v => visuals.push(v), fx: { add() {} }, sfx() {}, flash() {},
    pbOpenDistortionWorld: () => { opened++; return () => closed++; } };
  const world = installDistortionWorld(b, { native: false, allowed: true });
  assert.ok(world.canShift());
  let sunk = null, alone = null;
  world.shift(giratina, open => swaps.push(open));
  assert.ok(!world.canShift(), 'not again while it pulls');
  for (let t = 0; !giratina.action.next().done; t++, b.tick++) {
    if (t === 40) sunk = { foe: foe.sy, ally: ally.sy, trainers: teams.map(team => b.trPose12(team, 0)?.sy) };
    if (swaps.length) alone ??= { alpha: giratina.alpha, waits: b.cinematic };   // (as the worlds swap)
  }
  assert.deepStrictEqual(alone, { alpha: 0, waits: true }, 'the others are there first, Giratina still in its rift, and the battle waits');
  assert.ok(isItself(b, giratina), 'out of its rift it is itself again');
  assert.strictEqual(visuals.filter(v => v.layer === 'ground' && /drawSwirl/.test(v.draw)).length, 4, 'a swirl under the foe, the partner and both trainers');
  assert.ok(sunk.foe < 1 && sunk.ally < 1 && sunk.trainers.every(sy => sy < 1), JSON.stringify(sunk));
  assert.strictEqual(giratina.sy, undefined, 'Giratina itself stays up');
  assert.strictEqual(b.trPose12, arenaPose, "the trainers' pose is the arena's again");
  assert.ok(foe.sy === 1 && ally.sy === 1);
  assert.deepStrictEqual([opened, swaps, world.isOpen(), world.opener()], [1, [true], true, giratina]);
  const openFor = world.timeLeft();
  assert.ok(openFor >= 899 && openFor <= 900, `15 seconds from when Giratina is there: ${openFor} ticks left`);
  b.tick += openFor;
  assert.strictEqual(world.timeLeft(), 0, 'its time is over');
  // the foes break out once Giratina has lost a quarter of its HP in its world
  giratina.hp = 151;
  assert.ok(!world.brokenOut());
  giratina.hp = 150;
  assert.ok(world.brokenOut());
  world.shift(giratina, open => swaps.push(open), true);
  while (!giratina.action.next().done) b.tick++;
  assert.deepStrictEqual([closed, swaps, world.isOpen(), world.opener(), world.brokenOut()], [1, [true, false], false, null, false]);
  // in again; the one that opened it leaves the field: closed at once
  world.shift(giratina, open => swaps.push(open));
  while (!giratina.action.next().done) b.tick++;
  assert.ok(world.isOpen() && !world.brokenOut(), 'counted from its HP as the world opened');
  world.closeNow();
  assert.deepStrictEqual([closed, world.isOpen(), world.opener(), world.timeLeft()], [2, false, null, Infinity]);
});

test('a pull or a way back cut short, at any moment, leaves nothing behind', async () => {
  const { installDistortionWorld } = await load();
  for (const back of [false, true]) for (const cutAt of [5, 30, 70, 100, 130]) {
    let visuals = [];
    const foe = { side: 1, x: 600, y: 200, radius: 16, bodyH: 40 }, giratina = { side: 0, x: 200, y: 180, hp: 200, maxHp: 200 };
    const b = { tick: 0, fighters: [giratina, foe], teams: [], visual: v => visuals.push(v), pbOpenDistortionWorld: () => () => {} };
    const world = installDistortionWorld(b, { native: false, allowed: true });
    if (back) { world.shift(giratina, () => {}); while (!giratina.action.next().done) b.tick++; }
    world.shift(giratina, () => {});
    for (let t = 0; t < cutAt; t++) giratina.action.next();
    giratina.action = null;   // (as the engine drops it when Giratina faints)
    for (let t = 0; t < 2; t++) visuals = visuals.filter(v => !v.life && v.update() !== true);
    const what = `${back ? 'back' : 'in'}, cut at ${cutAt}`;
    assert.ok(isItself(b, giratina), what);
    assert.ok(world.canShift(), `${what}: it can be used again`);
    assert.strictEqual(foe.sy ?? 1, 1, `${what}: the foe is let go`);
    assert.strictEqual(visuals.filter(v => !/picture\.canvas/.test(v.draw)).length, 0, `${what}: nothing stays drawn`);
  }
});

test('a battle on the Distortion World map is in the world for good', async () => {
  const { installDistortionWorld } = await load();
  const world = installDistortionWorld({ pbOpenDistortionWorld() {} }, { native: true, allowed: true });
  assert.ok(world.isOpen() && !world.canShift() && world.timeLeft() === Infinity, 'no time limit');
  world.closeNow();
  assert.ok(world.isOpen());
  assert.ok(!installDistortionWorld({ pbOpenDistortionWorld() {} }, { native: false, allowed: false }).canShift(), 'not on a battle field');
});
