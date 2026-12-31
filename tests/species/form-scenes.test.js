// The changes of form shown as scenes (src/offline/js/form-scenes.js, scene-*.js, scenes-*.js), each run on a stand-in battle (no
// drawing): the form changes once, the battle waits for it (the short ones: it goes on round it) and goes on after, and nothing is left
// behind when it ends or is cut short.
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const load = file => import(pathToFileURL(path.join(__dirname, '../../src/offline/js', file)).href);
// each: its file, its function, who changes into what, how long it may last (ticks, 60 a second)
const SCENES = [
  ['form-scenes.js', 'dialgaScene', 'DIALGA', 'DIALGA (ORIGIN)', [80, 140]],
  ['form-scenes.js', 'palkiaScene', 'PALKIA', 'PALKIA (ORIGIN)', [80, 140]],
  ['scene-arceus.js', 'arceusScene', 'ARCEUS', 'ARCEUS (WATER)', [80, 140]],
  ['scene-zygarde.js', 'zygardeScene', 'ZYGARDE', 'ZYGARDE (COMPLETE)', [120, 180]],
  ['scene-necrozma.js', 'necrozmaScene', 'NECROZMA', 'NECROZMA (ULTRA)', [120, 170]],
  ['scene-hoopa.js', 'hoopaScene', 'HOOPA', 'HOOPA (UNBOUND)', [80, 140]],
  ['scene-hoopa.js', 'hoopaScene', 'HOOPA (UNBOUND)', 'HOOPA', [80, 140]],
  ['scene-kyurem.js', 'kyuremScene', 'KYUREM', 'KYUREM (BLACK)', [80, 140]],
  ['scene-kyurem.js', 'kyuremScene', 'KYUREM', 'KYUREM (WHITE)', [80, 140]],
  ['scene-kyurem.js', 'kyuremScene', 'KYUREM (WHITE)', 'KYUREM', [30, 70]],
  ['scenes-legends.js', 'silvallyScene', 'SILVALLY', 'SILVALLY (WATER)', [60, 100]],
  ['scenes-legends.js', 'zacianScene', 'ZACIAN', 'ZACIAN (CROWNED)', [70, 110]],
  ['scenes-legends.js', 'zamazentaScene', 'ZAMAZENTA', 'ZAMAZENTA (CROWNED)', [70, 110]],
  ['scenes-legends.js', 'forceScene', 'LANDORUS', 'LANDORUS (THERIAN)', [60, 100]],
  ['scenes-legends.js', 'forceScene', 'ENAMORUS (THERIAN)', 'ENAMORUS', [60, 100]],
  ['scenes-legends.js', 'shayminScene', 'SHAYMIN', 'SHAYMIN (SKY)', [50, 90]],
  ['scenes-legends.js', 'keldeoScene', 'KELDEO', 'KELDEO (RESOLUTE)', [70, 110]],
  ['scenes-legends.js', 'palafinScene', 'PALAFIN', 'PALAFIN (HERO)', [60, 100]],
  ['scenes-legends.js', 'terapagosScene', 'TERAPAGOS (TERASTAL)', 'TERAPAGOS (STELLAR)', [60, 100]],
  ['scenes-legends.js', 'terapagosScene', 'OGERPON (WELLSPRING)', 'OGERPON (WELLSPRING TERA)', [60, 100]],
];
// the short ones, by the new form's label: no longer than the lights they took the place of, more or less
const SHORT = [
  ['deoxysScene', 'Speed'], ['genesectScene', 'Douse'], ['meloettaScene', 'Pirouette'], ['rotomScene', 'Wash'], ['castformScene', 'Rainy'], ['oricorioScene', 'Sensu'],
  ['darmanitanScene', 'Zen'], ['darmanitanScene', 'Standard'], ['eiscueScene', 'Noice'], ['eiscueScene', 'Ice'], ['miniorScene', 'Core'], ['miniorScene', 'Meteor'],
  ['cherrimScene', 'Sunshine'], ['dittoScene', 'Ditto'],
];

function standInBattle() {
  return {
    visuals: [], cinematic: false, camFocus: null, dimT: 0, decals: { crater() {} },
    fx: { list: [{ vx: 3, vy: -2, vz: 0, grav: 0.1, turb: 0, t: 0 }], add(p) { this.list.push({ t: 0, ...p }); } },
    visual(v) { this.visuals.push(v); },
    sfx() {}, flash() {}, shakeAdd() {}, text() {},
  };
}
const fighter = name => ({
  name, x: 200, y: 100, z: 0, ang: 0, bodyH: 96, radius: 30, alpha: 1, animT: 0, fainted: false, megaing: false, ghost: false,
  pt() { return { x: this.x + 10, y: 40 }; }, play() {}, face() {}, freezeFrame: null,
});
/** Begins the scene as the fighter's action; returns a step of the battle: the action, then what is drawn (false: the action is over). */
function begin(b, f, scene, into, label) {
  let changes = 0;
  f.action = scene(b, f, () => { changes++; f.name = into; f.bodyH = 120; }, { name: into, types: ['water'] }, { water: '#4a90ff' }, label);
  return { changes: () => changes, step() {
    const done = f.action ? f.action.next().done : true;
    if (done) f.action = null;
    b.visuals = b.visuals.filter(v => !(v.update?.() === true));
    return !done;
  } };
}
const itself = { alpha: 1, ghost: false, megaing: false, megaGlow: 0, heatTint: 0, freezeFrame: null };
const stateOf = f => Object.fromEntries(Object.keys(itself).map(k => [k, f[k]]));

for (const [file, scene, from, into, [least, most]] of SCENES) {
  test(`${from} to ${into}: the form changes once, under cover, while the battle waits`, async () => {
    const scenes = await load(file), b = standInBattle(), f = fighter(from), run = begin(b, f, scenes[scene], into);
    let ticks = 0, covered = null;
    while (run.step()) {
      ticks++;
      assert.ok(b.cinematic && f.ghost, `the battle waits, nothing touches it (tick ${ticks})`);
      if (run.changes() && !covered) covered = { white: f.megaGlow > 0.8, unseen: f.alpha === 0 };
    }
    assert.strictEqual(run.changes(), 1);
    assert.ok(covered.white || covered.unseen, 'the swap itself is not seen');
    assert.ok(ticks > least && ticks < most, `${ticks} ticks`);
    assert.deepStrictEqual(stateOf(f), itself);
    assert.ok(!b.cinematic && !b.camFocus);
    assert.ok(b.fx.list[0].vx === 3 && !b.fx.list[0].stilled, 'what stood still in the air goes on');
  });

  test(`${from} to ${into}: cut short, everything is put back`, async () => {
    const scenes = await load(file);
    for (const cutAt of [3, 25, 40, 60, 90, 120]) {
      const b = standInBattle(), f = fighter(from), run = begin(b, f, scenes[scene], into);
      for (let t = 0; t < cutAt; t++) run.step();
      f.action = null;   // (as the engine drops it when the fighter faints)
      run.step(); run.step();
      assert.deepStrictEqual(stateOf(f), itself, `cut at ${cutAt}`);
      assert.ok(!b.cinematic && !b.camFocus && !b.fx.list[0].stilled);
      assert.strictEqual(b.visuals.filter(v => !v.life).length, 0, `nothing stays drawn (cut at ${cutAt})`);
    }
  });
}

for (const [scene, label] of SHORT) {
  test(`${scene}, ${label}: short, the battle going on, everything put back`, async () => {
    const scenes = await load('scenes-short.js');
    for (const cutAt of [Infinity, 5, 20]) {
      const b = standInBattle(), f = fighter('IT'), run = begin(b, f, scenes[scene], 'ITS OTHER FORM', label);
      let ticks = 0;
      while (ticks < cutAt && run.step()) { ticks++; assert.ok(!b.cinematic && !f.ghost && !f.megaing); }
      if (cutAt === Infinity) assert.ok(run.changes() === 1 && ticks < 60, `${run.changes()} changes in ${ticks} ticks`);
      f.action = null;
      run.step(); run.step();
      assert.deepStrictEqual(stateOf(f), itself);
      assert.strictEqual(b.visuals.filter(v => !v.life).length, 0, 'nothing stays drawn');
    }
  });
}

test('Shaymin: from the second time on, short, the battle going on', async () => {
  const { shayminScene } = await load('scenes-legends.js'), b = standInBattle(), f = fighter('SHAYMIN');
  const waits = into => { const run = begin(b, f, shayminScene, into); let ticks = 0; while (run.step()) ticks += b.cinematic ? 1 : 0; return ticks; };
  assert.ok(waits('SHAYMIN (SKY)') > 50);
  assert.strictEqual(waits('SHAYMIN'), 0);
});

test('Arceus: all its Plates the first time, a quicker change after that', async () => {
  const { arceusScene } = await load('scene-arceus.js'), b = standInBattle(), f = fighter('ARCEUS');
  const lasts = into => { const run = begin(b, f, arceusScene, into); let ticks = 0; while (run.step()) ticks++; return ticks; };
  const first = lasts('ARCEUS (WATER)'), next = lasts('ARCEUS (FIRE)');
  assert.ok(next < first * 0.6, `${first} then ${next} ticks`);
});
