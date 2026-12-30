// Dialga's and Palkia's Origin Formes' own Roar of Time and Spacial Rend (src/offline/js/origin-moves.js): which specs get them, and
// each run on a stand-in battle (no drawing): it hits once, lets the foe go, and cleans up when it ends or is cut short.
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const load = () => import(pathToFileURL(path.join(__dirname, '../../src/offline/js/origin-moves.js')).href);

function* engineRun() { yield; }
const roar = { name: 'Roar of Time', type: 'dragon', cat: 'spec', power: 150, range: [50, 300], beam: true, cooldown: 420, windup: 70, run: engineRun };
const rend = { name: 'Spacial Rend', type: 'dragon', cat: 'spec', power: 100, range: [50, 280], cooldown: 300, windup: 46, run: engineRun };
const pulse = { name: 'Dragon Pulse', type: 'dragon', cat: 'spec', power: 85, run: engineRun };

function standInBattle() {
  return {
    visuals: [], hits: [], loops: {}, camWide: null, dimT: 0, decals: { crater() {}, crack() {}, px() {} },
    fx: { list: [], add(p) { this.list.push({ t: 0, ...p }); } },
    visual(v) { Object.assign(v, { age: 0, dead: false }); this.visuals.push(v); return v; },
    sfx() {}, flash() {}, punch() {}, shakeAdd() {}, addLight() {}, threat() {},
    loopStart(id) { this.loops[id] = true; }, loopStop(id) { delete this.loops[id]; },
    abort(f) { f.action = null; },
    hit(user, foe, move, opts) { this.hits.push({ user, foe, move, opts }); return 1; },
  };
}
const fighterAt = x => ({
  x, y: 100, z: 0, ang: 0, scale: 2, bodyH: 96, radius: 30, side: x > 0 ? 1 : 0, sp: { anims: { Hurt: {} } },
  pt() { return { x: this.x + 10, y: 40 }; }, play() {}, face(a) { this.ang = a; },
});
/** Runs the battle a tick at a time (fighters' actions, then visuals) until no one acts, or `until` says stop; the ticks it took. */
function tickUntilQuiet(b, fighters, until = () => false) {
  for (let t = 1; t <= 900; t++) {
    for (const f of fighters) if (f.action && f.action.next().done) f.action = null;
    b.visuals = b.visuals.filter(v => { v.age++; return !(v.update?.() === true || (v.life && v.age >= v.life)); });
    if (until(t) || fighters.every(f => !f.action)) return t;
  }
  return Infinity;
}

test('the Origin Formes, and Palkia in either, get their own run of their own signature move', async () => {
  const { withOriginMoves } = await load();
  const dialgaOrigin = { dex: '0483-0001', moves: [roar, pulse] };
  const own = withOriginMoves(dialgaOrigin);
  assert.notStrictEqual(own, dialgaOrigin);
  assert.notStrictEqual(own.moves[0].run, engineRun);
  assert.deepStrictEqual({ ...own.moves[0], run: null, windup: null }, { ...roar, run: null, windup: null, pbOwnSize: true });   // (power, type, range kept)
  assert.strictEqual(own.moves[1], pulse);
  for (const dex of ['0484', '0484-0001']) assert.notStrictEqual(withOriginMoves({ dex, moves: [rend] }).moves[0].run, engineRun);
  for (const spec of [{ dex: '0483', moves: [roar] }, { dex: '0484', moves: [pulse] }, { dex: '0483-0001', moves: [pulse] }, { dex: '0484-0001', moves: [roar] }]) {
    assert.strictEqual(withOriginMoves(spec), spec);
  }
});

for (const [name, dex, move] of [['Roar of Time', '0483-0001', roar], ['Spacial Rend', '0484-0001', rend]]) {
  test(`Origin ${name}: one hit, the foe let go, everything cleared after`, async () => {
    const { withOriginMoves } = await load();
    const b = standInBattle(), user = fighterAt(0), foe = fighterAt(200), own = withOriginMoves({ dex, moves: [move] }).moves[0];
    user.action = own.run(b, user, foe);
    const ticks = tickUntilQuiet(b, [user, foe]);
    assert.ok(ticks > 60 && ticks < 300, `${ticks} ticks`);
    assert.strictEqual(b.hits.length, 1);
    assert.strictEqual(b.hits[0].move, own);
    assert.strictEqual(foe.scripted, false);
    assert.strictEqual(b.camWide, null);
    assert.deepStrictEqual(b.loops, {});
    assert.ok(b.visuals.every(v => v.life), 'only the burst bits stay a while');
  });
}

test('Origin Spacial Rend splits the ground from Palkia past the foe, and the 2.5D view shows its own drawing', async () => {
  const { withOriginMoves } = await load();
  const b = standInBattle(), user = fighterAt(0), foe = fighterAt(200), own = withOriginMoves({ dex: '0484-0001', moves: [rend] }).moves[0], split = [];
  b.decals.px = x => split.push(x);
  user.action = own.run(b, user, foe);
  tickUntilQuiet(b, [user, foe]);
  assert.ok(Math.min(...split) < 60 && Math.max(...split) > 220, `split from ${Math.min(...split)} to ${Math.max(...split)}`);
  assert.strictEqual(own.drawnFlat, true);
});

test('Origin Roar of Time cut short while time is stopped: the foe and the specks in the air go free', async () => {
  const { withOriginMoves } = await load();
  const b = standInBattle(), dialga = fighterAt(0), foe = fighterAt(200), own = withOriginMoves({ dex: '0483-0001', moves: [roar] }).moves[0];
  dialga.action = own.run(b, dialga, foe);
  tickUntilQuiet(b, [dialga, foe], () => foe.scripted && b.fx.list.some(p => p.stilled));
  b.fx.add({ vx: 1 });
  tickUntilQuiet(b, [dialga, foe], t => t === 2);
  b.abort(dialga);   // (as the engine cuts a move short: its action dropped, unfinished)
  tickUntilQuiet(b, [dialga, foe], t => t === 2);
  assert.strictEqual(foe.scripted, false);
  assert.strictEqual(foe.action, null);
  assert.ok(b.fx.list.every(p => !p.stilled));
  assert.deepStrictEqual(b.loops, {});
  assert.strictEqual(b.hits.length, 0);
});
