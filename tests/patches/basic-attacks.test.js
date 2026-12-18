// The basic attacks of a Pokémon whose sheet draws them (engine/patches/24-basic-attacks): when it strikes, when it dashes in, which
// strike it picks, and that each strike's hits fall on frames its poses have.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '../..');
const read = (file) => fs.readFileSync(path.join(root, 'engine/patches', file), 'utf8');
const { pbBaMelee, pbBaPickStrike, PB_BASIC_ATTACKS, PB_EXTRA_POSES } = new Function(
  ['24-basic-attacks/prelude.js', '24-basic-attacks/lugia.js', '25-sheet-art/prelude.js'].map(read).join('\n') +
    '; return { pbBaMelee, pbBaPickStrike, PB_BASIC_ATTACKS, PB_EXTRA_POSES };',
)();

const move = (ready) => ({ name: `move ${ready}`, ready, range: [0, 200] });

/** A battle with Lugia `gap` from its foe, `ready` of its 4 moves ready; started: the kinds of quick action it started. */
function scene({ gap, ready = 0, foeTypes = ['water'], ...lugia }) {
  const foe = { x: gap, y: 0, z: 0, radius: 10, types: foeTypes };
  const f = {
    spec: { dex: '0249' }, sp: { anims: { WingCombo: {} } }, x: 0, y: 0, z: 0, radius: 36, hp: 100, maxHp: 100, airborne: false, style: { aggr: 0.5 }, opp: foe,
    ai: { nextAttack: 0, mode: 'normal' }, lastUsed: {}, moves: [0, 1, 2, 3].map((i) => move(i < ready)), play() {}, face() {}, ...lugia,
  };
  const b = { tick: 1000, sfx() {}, threat() {}, rng: { chance: (p) => p >= 1, range: (a, z) => (a + z) / 2, int: (a) => a } };
  const started = [];
  const engine = {
    act: (_, kind) => started.push(kind),
    pick: (user) => user.moves.find((m) => m.ready) || null,
    ready: (_, m) => m.ready,
    dash: function* () { yield; },
    near: (a, z, reach) => Math.hypot(z.x - a.x, z.y - a.y) < reach + Math.max(0, a.radius + z.radius - 25),
    immune: (blow, target) => engine.effect(blow.type, target.types) === 0,
    effect: (type, types) => (type === 'normal' && types.includes('ghost') ? 0 : type === 'psychic' && types.includes('dark') ? 0 : 1),
  };
  return { b, f, foe, engine, started, think: () => pbBaMelee(b, f, gap, engine) };
}

test('it strikes beside the foe and dashes in from afar while its moves are recharging', () => {
  for (const gap of [50, 200]) {
    const s = scene({ gap });
    assert.equal(s.think(), true, `${gap} px away`);
    assert.deepEqual(s.started, ['jab']);
    assert.equal(s.think(), false, 'not again at once');
  }
});

test('it leaves the engine to it otherwise', () => {
  assert.equal(scene({ gap: 50, spec: { dex: '0250' } }).think(), false, 'another species');
  assert.equal(scene({ gap: 50, sp: { anims: {} } }).think(), false, 'its poses did not load');
  assert.equal(scene({ gap: 50, moves: [] }).think(), false, 'the player picks its moves');
  assert.equal(scene({ gap: 200, ready: 4 }).think(), false, 'its moves are ready');
  assert.equal(scene({ gap: 500 }).think(), false, 'too far');
  assert.equal(scene({ gap: 200, hp: 10 }).think(), false, 'nearly down');
  const busy = scene({ gap: 200 });
  Object.assign(busy.foe, { action: {}, actionIsMove: true });
  assert.equal(busy.think(), false, 'the foe is mid-move');
});

test('it picks a strike that can hurt the foe, for where it stands', () => {
  const pick = (options) => { const { b, f, engine } = scene({ gap: 50, ...options }); return pbBaPickStrike(b, f, false, engine); };
  assert.equal(pick({ foeTypes: ['ghost'] }).type, 'psychic');
  assert.equal(pick({ foeTypes: ['ghost'], airborne: true }).type, 'dragon');
  assert.notEqual(pick({ foeTypes: ['dark'] }).type, 'psychic');
  const under = scene({ gap: 50 });
  under.foe.z = 40;
  assert.equal(pbBaPickStrike(under.b, under.f, false, under.engine).anim, 'HeadWhip');
});

test("the strikes' hits fall on frames their poses have, and deal one blow in all", () => {
  const tables = JSON.parse(fs.readFileSync(path.join(root, 'public/adventure/anims.json'), 'utf8'));
  for (const [dex, { strikes, quick }] of Object.entries(PB_BASIC_ATTACKS)) {
    const poses = PB_EXTRA_POSES[dex], { anims } = tables[poses];
    for (const { anim, hits } of strikes) {
      for (const [frame] of hits) assert.ok(frame < anims[anim].durations.length, `${dex} ${anim} frame ${frame}`);
      assert.ok(Math.abs(hits.reduce((sum, [, share]) => sum + share, 0) - 1) < 1e-9, anim);
    }
    const folders = [poses, `shiny/${poses}`].filter((folder) => fs.existsSync(path.join(root, `public/baked2/${folder}.json`)));
    for (const anim of [...strikes.map((s) => s.anim), ...Object.values(quick)])
      for (const folder of folders) assert.ok(fs.existsSync(path.join(root, `public/baked2/${folder}/${anim}.png`)), `${folder}/${anim}`);
  }
});
