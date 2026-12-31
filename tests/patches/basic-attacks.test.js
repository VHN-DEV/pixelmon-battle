// The basic attacks of a Pokémon whose sheet draws them (engine/patches/24-basic-attacks): when it strikes, when it dashes in, which
// strike it picks, and that each strike's hits fall on frames its poses have.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '../..');
const read = (file) => fs.readFileSync(path.join(root, 'engine/patches', file), 'utf8');
const { pbBaMelee, pbBaPickStrike, pbBaAim, pbBaStand, pbBaReach, pbTouch, pbBaJab, pbBaQuick, PB_BASIC_ATTACKS, PB_EXTRA_POSES, opened } = new Function(
  'const opened = [], pbMtBlink = (b, f, opening) => opened.push(opening);' + // patch 54's point of light, only noted
    'const pbSpace = 1;' +
    ['24-basic-attacks/prelude.js', '24-basic-attacks/lugia.js', '25-sheet-art/prelude.js', '54-mewtwo-moves/basic-attacks.js', '55-talonflame-moves/basic-attacks.js', '56-pikachu-moves/basic-attacks.js', '58-decidueye-moves/basic-attacks.js', '59-blastoise-moves/basic-attacks.js', '60-fennekin-moves/basic-attacks.js', '61-braixen-moves/basic-attacks.js', '62-blaziken-moves/basic-attacks.js', '63-chandelure-moves/basic-attacks.js', '64-delphox-moves/basic-attacks.js', '65-garchomp-moves/basic-attacks.js', '66-gengar-moves/basic-attacks.js', '71-mawile-moves/basic-attacks.js', '86-absol-moves/basic-attacks.js', '87-corviknight-moves/basic-attacks.js', '89-gardevoir-moves/basic-attacks.js', '91-typhlosion-moves/basic-attacks.js', '93-zoroark-moves/basic-attacks.js', '95-zeraora-moves/basic-attacks.js', '97-lucario-moves/basic-attacks.js', '98-iron-valiant-moves/basic-attacks.js', '100-tinkaton-moves/basic-attacks.js', '102-scolipede-moves/basic-attacks.js', '103-lopunny-moves/basic-attacks.js', '106-meowscarada-moves/basic-attacks.js', '108-incineroar-moves/basic-attacks.js', '109-luxray-moves/basic-attacks.js', '110-purrloin-moves/basic-attacks.js', '111-snorlax-moves/basic-attacks.js', '113-snivy-moves/basic-attacks.js', '114-eevee-moves/basic-attacks.js', '115-meowth-moves/basic-attacks.js', '116-machamp-moves/basic-attacks.js', '117-reuniclus-moves/basic-attacks.js', '121-gecqua-moves/basic-attacks.js', '122-sceptile-moves/basic-attacks.js', '125-hypno-moves/basic-attacks.js', '126-genesect-moves/basic-attacks.js', '127-floragato-moves/flower-looks.js', '90-weather-trio-poses/basic-attacks.js', '38-size-logic/prelude.js'].map(read).join('\n') +
    '; return { pbBaMelee, pbBaPickStrike, pbBaAim, pbBaStand, pbBaReach, pbTouch, pbBaJab, pbBaQuick, PB_BASIC_ATTACKS, PB_EXTRA_POSES, opened };',
)();

const move = (ready) => ({ name: `move ${ready}`, ready, range: [0, 200] });

/** A battle with Lugia (or what `lugia` makes it) `gap` from its foe, `ready` of its 4 moves ready; started: the kinds of quick action it started. */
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
    effect: (type, types) => (['normal', 'fighting'].includes(type) && types.includes('ghost') ? 0 : type === 'psychic' && types.includes('dark') ? 0 : 1),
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

test("the engine's quick blow is one of its strikes too, where one reaches; another species keeps the engine's", () => {
  const jab = {}, blow = (options) => { const { b, f, engine } = scene(options); return pbBaJab(b, f, jab, engine); };
  assert.notEqual(blow({ gap: 30 }), jab);
  assert.equal(blow({ gap: 500 }), jab);
  assert.equal(blow({ gap: 30, spec: { dex: '0250' } }), jab);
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

/** ... with Mewtwo, a smaller one. */
const mewtwoScene = (options) => scene({ spec: { dex: '0150' }, sp: { anims: { PsiPalm: {} } }, radius: 13, ...options });

test('Mewtwo strikes in its own way, no further than its arms and its tail reach', () => {
  const pick = (options) => { const { b, f, engine } = mewtwoScene(options); return pbBaPickStrike(b, f, false, engine); };
  assert.notEqual(pick({ gap: 40, foeTypes: ['dark'] }).type, 'psychic');
  assert.ok(PB_BASIC_ATTACKS['0150'].strikes.includes(pick({ gap: 40 })));
  assert.equal(pick({ gap: 50 }), null, "Lugia's wing would reach it");
});

test('Talonflame strikes with its beak on the ground only, in the air with its wings, and spits fire from further off', () => {
  const at = (options) => { const { b, f, engine } = scene({ spec: { dex: '0663' }, sp: { anims: { BeakJab: {} } }, radius: 9, ...options }); return pbBaPickStrike(b, f, false, engine); };
  assert.ok(!at({ gap: 30, airborne: true }).ground);
  assert.ok(!at({ gap: 30 }).air);
  assert.equal(at({ gap: 55, airborne: true }).anim, 'Screech');
  assert.equal(at({ gap: 55 }), null, 'on the ground it has to come closer');
});

test('Pikachu kicks and swings its tail up close, and sends a jolt from further off', () => {
  const at = (options) => { const { b, f, engine } = scene({ spec: { dex: '0025' }, sp: { anims: { HeadJab: {} } }, radius: 8, ...options }); return pbBaPickStrike(b, f, false, engine); };
  assert.equal(at({ gap: 55 }).anim, 'JoltCast');
  assert.equal(at({ gap: 70 }), null);
  assert.equal(at({ gap: 30, foeTypes: ['ghost'] }).type, 'electric');
});

test('Decidueye kicks and cuts with its wings up close, and shoots a quill from further off', () => {
  const at = (options) => { const { b, f, engine } = scene({ spec: { dex: '0724' }, sp: { anims: { WingCross: {} } }, radius: 10, ...options }); return pbBaPickStrike(b, f, false, engine); };
  assert.equal(at({ gap: 55 }).anim, 'QuillShot');
  assert.equal(at({ gap: 75 }), null);
  assert.notEqual(at({ gap: 30, foeTypes: ['normal'] }), null);
  assert.notEqual(at({ gap: 30, foeTypes: ['ghost'] }).type, 'normal');
});

test('Fennekin bites and burns up close, and spits a small ball of fire from further off', () => {
  const at = (options) => { const { b, f, engine } = scene({ spec: { dex: '0653' }, sp: { anims: { Snap: {} } }, radius: 7, ...options }); return pbBaPickStrike(b, f, false, engine); };
  assert.equal(at({ gap: 55 }).anim, 'FireCast');
  assert.equal(at({ gap: 70 }), null);
  assert.equal(at({ gap: 28, foeTypes: ['ghost'] }).type, 'fire');
});

test('Braixen strikes with its stick up close, and throws it from further off', () => {
  const at = (options) => { const { b, f, engine } = scene({ spec: { dex: '0654' }, sp: { anims: { TorchSlash: {} } }, radius: 11, ...options }); return pbBaPickStrike(b, f, false, engine); };
  assert.equal(at({ gap: 55 }).anim, 'BoomerangThrow');
  assert.equal(at({ gap: 70 }), null);
  assert.equal(at({ gap: 30, foeTypes: ['ghost'] }).type, 'fire');
});

test('Blastoise strikes with its arms, its skull and its shell up close, and shoots a slug of water from further off', () => {
  const at = (options) => { const { b, f, engine } = scene({ spec: { dex: '0009' }, sp: { anims: { ArmSwat: {} } }, radius: 12, ...options }); return pbBaPickStrike(b, f, false, engine); };
  assert.equal(at({ gap: 55 }).anim, 'CannonJab');
  assert.equal(at({ gap: 80 }), null);
  assert.equal(at({ gap: 32, foeTypes: ['ghost'] }).type, 'water');
});

test('Blaziken strikes with its fists and its feet up close, and throws a small ball of fire from further off', () => {
  const at = (options) => { const { b, f, engine } = scene({ spec: { dex: '0257' }, sp: { anims: { FistJab: {} } }, radius: 11, ...options }); return pbBaPickStrike(b, f, false, engine); };
  assert.equal(at({ gap: 55 }).anim, 'FireToss');
  assert.equal(at({ gap: 78 }), null);
  assert.equal(at({ gap: 30, foeTypes: ['ghost'] }).type, 'fire');
});

test('Chandelure lashes and whirls up close, and sends a ghost flame from further off', () => {
  const at = (options) => { const { b, f, engine } = scene({ spec: { dex: '0609' }, sp: { anims: { ArmLash: {} } }, radius: 7, ...options }); return pbBaPickStrike(b, f, false, engine); };
  assert.equal(at({ gap: 55 }).anim, 'Reach');
  assert.equal(at({ gap: 70 }), null);
  assert.equal(at({ gap: 25, foeTypes: ['ghost'] }).type, 'fire');
});

test('Delphox strikes with its stick up close, and hurls it or its fire from further off', () => {
  const at = (options) => { const { b, f, engine } = scene({ spec: { dex: '0655' }, sp: { anims: { TorchSlash: {} } }, radius: 12, ...options }); return pbBaPickStrike(b, f, false, engine); };
  assert.ok(['StickHurl', 'StickPlant'].includes(at({ gap: 55 }).anim));
  assert.equal(at({ gap: 80 }), null);
  assert.ok(['fire', 'psychic'].includes(at({ gap: 32, foeTypes: ['ghost'] }).type));
});

test('Garchomp strikes with its claws, its fins and its tail up close, and throws the light of its claws from further off', () => {
  const at = (options) => { const { b, f, engine } = scene({ spec: { dex: '0445' }, sp: { anims: { ForeClaw: {} } }, radius: 12, ...options }); return pbBaPickStrike(b, f, false, engine); };
  assert.equal(at({ gap: 55 }).anim, 'DragonClaws');
  assert.equal(at({ gap: 80 }), null);
  assert.ok(['dragon', 'ground'].includes(at({ gap: 32, foeTypes: ['ghost'] }).type));
});

test('Mawile bites and clubs with its jaws, no further than they reach, and over its head at one that flies', () => {
  const at = ({ foeZ = 0, ...options }) => { const { b, f, foe, engine } = scene({ spec: { dex: '0303' }, sp: { anims: { JawSwat: {} } }, radius: 8, ...options }); foe.z = foeZ; return pbBaPickStrike(b, f, false, engine); };
  assert.equal(at({ gap: 50 }), null);
  assert.equal(at({ gap: 28, foeTypes: ['ghost'] }).type, 'steel');
  assert.ok(at({ gap: 28, foeZ: 30 }).up);
});

test('where it stands to strike it reaches the foe, however big that one is', () => {
  for (const [dex, { strikes }] of Object.entries(PB_BASIC_ATTACKS))
    for (const radius of [7, 11, 20, 35, 60, 90]) {
      const f = { spec: { dex }, sp: { anims: { [strikes[0].anim]: {} } }, x: -200, y: 0, z: 0, radius: 9 }, foe = { x: 0, y: 0, radius }, to = pbBaStand(f, foe);
      assert.ok(Math.hypot(to.x, to.y) < pbTouch(f, foe, pbBaReach(f)), `${dex} and a foe of radius ${radius}`);
    }
});

test('it faces squarely sideways to strike, unless the foe is above or below it', () => {
  const way = (x, y) => Math.round((pbBaAim({ x: 0, y: 0 }, { x, y }) * 180) / Math.PI);
  assert.deepEqual([way(30, 0), way(30, -25), way(-30, 25), way(5, 30), way(0, -30)], [0, 0, 180, 81, -90]);
});

test('a quick action is played in its own pose, or by its own function: Mewtwo blinks where it dodges to', () => {
  const played = [], run = () => (function* () { played.push('begun'); yield; played.push('done'); })();
  const quick = (dex, anim, kind) => pbBaQuick({ spec: { dex }, sp: { anims: { [anim]: {} } }, play: (pose) => played.push(pose) }, kind, run(), (b, f, dodge) => { played.push('blinks'); return dodge; });
  [...quick('0249', 'WingCombo', 'dash-in')];
  assert.deepEqual(played.splice(0), ['begun', PB_BASIC_ATTACKS['0249'].quick['dash-in'], 'done']);
  [...quick('0150', 'PsiPalm', 'dodge')];
  assert.deepEqual([...played.splice(0), ...opened], ['blinks', 'begun', 'done', true]);
  [...quick('0250', 'PsiPalm', 'dodge')];
  assert.deepEqual(played, ['begun', 'done'], "another species' own dodge");
});

test("the strikes' hits fall on frames their poses have, and deal one blow in all", () => {
  const tables = Object.assign({}, ...['assets/sprites', 'adventure'].map((folder) => JSON.parse(fs.readFileSync(path.join(root, 'public', folder, 'anims.json'), 'utf8'))));
  for (const [dex, { strikes, quick }] of Object.entries(PB_BASIC_ATTACKS)) {
    const poses = PB_EXTRA_POSES[dex] || dex, extra = tables[poses].anims, anims = { ...tables[dex]?.anims, ...extra }; // (Mega Blaziken, Mega Garchomp, Mega Gardevoir, Mega Lopunny and Mega Sceptile strike in their own sheets' anims too, Mega Mawile and Mega Absol only in those, the Primal forms beat their tails)
    for (const { anim, hits } of strikes) {
      for (const [frame] of hits) assert.ok(frame < anims[anim].durations.length, `${dex} ${anim} frame ${frame}`);
      assert.ok(Math.abs(hits.reduce((sum, [, share]) => sum + share, 0) - 1) < 1e-9, anim);
    }
    const folders = [poses, `shiny/${poses}`].filter((folder) => fs.existsSync(path.join(root, `public/baked2/${folder}.json`)));
    for (const anim of [...strikes.map((s) => s.anim), ...Object.values(quick).filter((own) => typeof own === 'string')].filter((anim) => !['0257m', '0445z', '0094m', '0094-0001', '0282m', '0428m', '0359m', '0359-0001', '0382-0001', '0382p', '0383-0001', '0383p', '0254m', '0254-0001'].includes(dex) || anim in extra))
      for (const folder of folders) assert.ok(fs.existsSync(path.join(root, `public/baked2/${folder}/${anim}.png`)), `${folder}/${anim}`);
  }
});
