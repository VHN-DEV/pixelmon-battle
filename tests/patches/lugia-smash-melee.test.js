// The basic attacks of Lugia's Smash skin (engine/patches/24-lugia-smash-melee/prelude.js): when it strikes, when it dashes in, which
// strike it picks, and that each strike's hits fall on frames its sheet has.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '../..');
const source = fs.readFileSync(path.join(root, 'engine/patches/24-lugia-smash-melee/prelude.js'), 'utf8');
const { pbLsMelee, pbLsPickStrike, PB_LS_STRIKES, PB_LS_QUICK_POSES } = new Function(
  'PB_LS_DEX',
  `${source}; return { pbLsMelee, pbLsPickStrike, PB_LS_STRIKES, PB_LS_QUICK_POSES };`
)('0249s');

const move = (ready) => ({ name: `move ${ready}`, ready, range: [0, 200] });

/** A battle with Lugia `gap` from its foe, `ready` of its 4 moves ready; started: the kinds of quick action it started. */
function scene({ gap, ready = 0, foeTypes = ['water'], ...lugia }) {
  const foe = { x: gap, y: 0, z: 0, radius: 10, types: foeTypes };
  const f = {
    spec: { dex: '0249s' }, x: 0, y: 0, z: 0, radius: 36, hp: 100, maxHp: 100, airborne: false, style: { aggr: 0.5 }, opp: foe,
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
  return { b, f, foe, engine, started, think: () => pbLsMelee(b, f, gap, engine) };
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
  assert.equal(scene({ gap: 50, spec: { dex: '0249' } }).think(), false, 'another species');
  assert.equal(scene({ gap: 50, moves: [] }).think(), false, 'the player picks its moves');
  assert.equal(scene({ gap: 200, ready: 4 }).think(), false, 'its moves are ready');
  assert.equal(scene({ gap: 500 }).think(), false, 'too far');
  assert.equal(scene({ gap: 200, hp: 10 }).think(), false, 'nearly down');
  const busy = scene({ gap: 200 });
  Object.assign(busy.foe, { action: {}, actionIsMove: true });
  assert.equal(busy.think(), false, 'the foe is mid-move');
});

test('it picks a strike that can hurt the foe, for where it stands', () => {
  const pick = (options) => { const { b, f, engine } = scene({ gap: 50, ...options }); return pbLsPickStrike(b, f, false, engine); };
  assert.equal(pick({ foeTypes: ['ghost'] }).type, 'psychic');
  assert.equal(pick({ foeTypes: ['ghost'], airborne: true }).type, 'dragon');
  assert.notEqual(pick({ foeTypes: ['dark'] }).type, 'psychic');
  const under = scene({ gap: 50 });
  under.foe.z = 40;
  assert.equal(pbLsPickStrike(under.b, under.f, false, under.engine).anim, 'HeadWhip');
});

test("the strikes' hits fall on frames their sheets have, and deal one blow in all", () => {
  const { anims } = JSON.parse(fs.readFileSync(path.join(root, 'public/adventure/anims.json'), 'utf8'))['0249s'];
  for (const { anim, hits } of PB_LS_STRIKES) {
    for (const [frame] of hits) assert.ok(frame < anims[anim].durations.length, `${anim} frame ${frame}`);
    assert.ok(Math.abs(hits.reduce((sum, [, share]) => sum + share, 0) - 1) < 1e-9, anim);
  }
  for (const anim of [...PB_LS_STRIKES.map((s) => s.anim), ...Object.values(PB_LS_QUICK_POSES)])
    for (const dir of ['', 'shiny/']) assert.ok(fs.existsSync(path.join(root, `public/baked2/${dir}0249s/${anim}.png`)), `${dir}${anim}`);
});
