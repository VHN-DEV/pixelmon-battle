// Dialga's and Palkia's changes of form (src/offline/js/form-scenes.js), each run on a stand-in battle (no drawing): the form changes
// once, the battle waits for it and goes on after, and nothing is left behind when it ends or is cut short.
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const load = () => import(pathToFileURL(path.join(__dirname, '../../src/offline/js/form-scenes.js')).href);

function standInBattle() {
  return {
    visuals: [], cinematic: false, camFocus: null, dimT: 0, decals: { crater() {} },
    fx: { list: [{ vx: 3, vy: -2, vz: 0, grav: 0.1, turb: 0, t: 0 }], add(p) { this.list.push({ t: 0, ...p }); } },
    visual(v) { this.visuals.push(v); },
    sfx() {}, flash() {}, shakeAdd() {}, text() {},
  };
}
const fighter = () => ({
  name: 'DIALGA', x: 200, y: 100, z: 0, ang: 0, bodyH: 96, radius: 30, alpha: 1, animT: 0, fainted: false,
  pt() { return { x: this.x + 10, y: 40 }; }, play() {}, face() {},
});
/** Begins the scene as the fighter's action; returns a step of the battle: the action, then what is drawn (false: the action is over). */
function begin(b, f, scene) {
  let changes = 0;
  f.action = scene(b, f, () => { changes++; f.name += ' (ORIGIN)'; f.bodyH = 120; });
  return { changes: () => changes, step() {
    const done = f.action ? f.action.next().done : true;
    if (done) f.action = null;
    b.visuals = b.visuals.filter(v => !(v.update?.() === true));
    return !done;
  } };
}
const itself = { alpha: 1, ghost: false, megaing: false, megaGlow: 0, heatTint: 0 };
const stateOf = f => Object.fromEntries(Object.keys(itself).map(k => [k, f[k]]));

for (const name of ['dialgaScene', 'palkiaScene']) {
  test(`${name}: the form changes once, under cover, while the battle waits`, async () => {
    const scenes = await load(), b = standInBattle(), f = fighter(), run = begin(b, f, scenes[name]);
    let ticks = 0, covered = null;
    while (run.step()) {
      ticks++;
      assert.ok(b.cinematic && f.ghost, `the battle waits, nothing touches it (tick ${ticks})`);
      if (run.changes() && !covered) covered = { white: f.megaGlow > 0.8, unseen: f.alpha === 0 };
    }
    assert.strictEqual(run.changes(), 1);
    assert.ok(covered.white || covered.unseen, 'the swap itself is not seen');
    assert.ok(ticks > 80 && ticks < 140, `${ticks} ticks`);
    assert.deepStrictEqual(stateOf(f), itself);
    assert.ok(!b.cinematic && !b.camFocus);
    assert.ok(b.fx.list[0].vx === 3 && !b.fx.list[0].stilled, 'what stood still in the air goes on');
  });

  test(`${name}: cut short, everything is put back`, async () => {
    const scenes = await load();
    for (const cutAt of [3, 40, 60, 90]) {
      const b = standInBattle(), f = fighter(), run = begin(b, f, scenes[name]);
      for (let t = 0; t < cutAt; t++) run.step();
      f.action = null;   // (as the engine drops it when the fighter faints)
      run.step(); run.step();
      assert.deepStrictEqual(stateOf(f), itself, `cut at ${cutAt}`);
      assert.ok(!b.cinematic && !b.camFocus && !b.fx.list[0].stilled);
      assert.strictEqual(b.visuals.filter(v => !v.life).length, 0, `nothing stays drawn (cut at ${cutAt})`);
    }
  });
}
