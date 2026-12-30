// Attacks as large as their user (engine/patches/39-effect-size): a move runs in a space of its own, and leaves the battle as it was.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '../..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const NAMES =
  'pbMarkOwnSizeMoves, pbEffectScale, pbScaleFrom, pbInSpace, pbTakeSpaces, pbRunMove, pbActInSpace, pbGravityOf, pbSpaceBall, PB_FIELD_WIDE, PB_EFFECT_LEAST, PB_EFFECT_MOST, spaceNow: () => pbSpace';
const engine = vm.runInNewContext(
  [
    '02-mon-size/heights.js',
    '02-mon-size/prelude.js',
    '38-size-logic/moves.js',
    '38-size-logic/prelude.js',
    '39-effect-size/moves.js',
    '39-effect-size/prelude.js',
  ]
    .map((file) => read(`engine/patches/${file}`))
    .join('\n') + `; const pbAimAt = (b, f, target) => target; ({ ${NAMES} })`,
);
const species = [...JSON.parse(read('public/roster.json')), ...Object.values(JSON.parse(read('public/adventure/species.json')))];
const specOf = (key) => species.find((mon) => mon.key === key);

/** The holders of our own moves for the legendaries, marked as the engine marks them. */
function marked() {
  const table = { pbLegendMoves: { moves: [{ name: 'Eternabeam' }] }, pbLugiaMoves: { moves: [{ name: 'Aeroblast' }] } };
  engine.pbMarkOwnSizeMoves(table);
  return table;
}

/** A battle with what a move measures and calls; made: what reached the arena. */
function battleOf() {
  const made = { visuals: [], particles: [], hits: [], marks: [] },
    fighter = (x) => ({ x, y: 51.3, z: 0, vz: 0, radius: 11, bodyH: 36, scale: 1.37 }),
    battle = {
      W: 700,
      H: 400,
      bounds: { minX: 0, minY: 0, maxX: 700, maxY: 400 },
      cam: { x: 350, y: 200, z: 1.3 },
      beams: [],
      fighters: [fighter(100.1), fighter(233.7)],
      fx: { list: [], add: (particle) => made.particles.push(particle) },
      decals: Object.fromEntries(
        ['crater', 'crack', 'scorch', 'blob', 'wet', 'frost', 'line', 'scrape', 'claw', 'px'].map((name) => [
          name,
          (...args) => made.marks.push(args),
        ]),
      ),
      visual: (effect) => (made.visuals.push(effect), effect),
    };
  for (const name of [
    'threat',
    'text',
    'addLight',
    'impactAt',
    'wet',
    'frost',
    'fireAt',
    'splashCrowd',
    'hit',
    'miss',
    'freeze',
    'chip',
    'down',
    'faint',
    'changeStage',
    'evadeDecoy',
  ])
    battle[name] = (...args) => made.hits.push([name, battle.fighters[1].x, ...args]);
  for (const f of battle.fighters) f.b = battle;
  battle.fighters[0].opp = battle.fighters[1];
  engine.pbTakeSpaces(battle);
  return { battle, made };
}

test('an effect grows with its user within bounds; field-wide moves and those drawn at real size keep theirs', () => {
  const move = { name: 'Hyper Beam' };
  assert.equal(engine.pbEffectScale(specOf('machamp'), move), 1);
  assert.equal(engine.pbEffectScale(specOf('pikachu'), move), engine.PB_EFFECT_LEAST);
  assert.equal(engine.pbEffectScale(specOf('wailord'), move), engine.PB_EFFECT_MOST);
  assert.equal(engine.pbEffectScale(specOf('wailord'), { name: 'Surf' }), 1);
  assert.equal(engine.pbEffectScale(specOf('wailord'), { ...move, pbOwnSize: true }), 1);
  const { pbLegendMoves, pbLugiaMoves } = marked();
  assert.equal(engine.pbEffectScale(specOf('wailord'), pbLugiaMoves.moves[0]), 1, "Lugia's are drawn at its size");
  assert.equal(engine.pbEffectScale(specOf('wailord'), pbLegendMoves.moves[0]), engine.pbEffectScale(specOf('wailord'), move));
  assert.equal(engine.pbEffectScale(specOf('ribombee'), pbLegendMoves.moves[0]), 1, "a small legendary's does not shrink");
});

test('a shot drawn less far than its foe is grows just enough to get there, and keeps its size from nearer', () => {
  const user = { spec: specOf('pikachu'), x: 0, y: 0 },
    shot = { name: 'Air Slash', power: 75, range: [45, 180], pbDrawnTo: 200 },
    from = (x, move = shot) => engine.pbScaleFrom(user, { x, y: 0, radius: 11 }, move);
  assert.equal(from(100), engine.PB_EFFECT_LEAST);
  assert.equal(from(170), 0.9);
  assert.equal(from(900), 0.95, 'no further than its range');
  assert.equal(from(170, { ...shot, pbDrawnTo: undefined }), engine.PB_EFFECT_LEAST);
});

test('every field-wide move is in some pool', () => {
  const names = new Set(species.flatMap((mon) => (mon.pool || []).map(({ id }) => id.split(':')[1])));
  assert.deepEqual(
    [...engine.PB_FIELD_WIDE].filter((name) => !names.has(name)),
    [],
  );
});

test('leaving a space puts back the very numbers it found, but for those the move changed', () => {
  const { battle } = battleOf(),
    [user, foe] = battle.fighters,
    before = JSON.stringify([battle.bounds, battle.cam, battle.W, foe.x, foe.radius, foe.scale]);
  engine.pbInSpace(battle, 0.7, () => {
    assert.ok(Math.abs(foe.x - 233.7 / 0.7) < 1e-9 && engine.spaceNow() === 0.7);
    user.x += 10;
    battle.beams.push({ x0: 10, y0: 20, len: 100, maxLen: 200, cut: Infinity });
    battle.camWide = { x: 500, y: 100, l: 50, t: 50, b: 50, owner: user };
    battle.impact = { f: 12, x: 200, y: 100 };
  });
  assert.equal(JSON.stringify([battle.bounds, battle.cam, battle.W, foe.x, foe.radius, foe.scale]), before);
  assert.ok(Math.abs(user.x - 107.1) < 1e-9);
  assert.ok(Math.abs(battle.beams[0].len - 70) < 1e-9 && battle.beams[0].cut === Infinity, 'a beam made in there');
  assert.deepEqual([battle.camWide.x, battle.camWide.l, battle.impact.x, battle.impact.f], [350, 35, 140, 12]);
  assert.equal(engine.spaceNow(), 1);
  assert.throws(() =>
    engine.pbInSpace(battle, 2, () => {
      throw new Error('a move that breaks');
    }),
  );
  assert.ok(foe.x === 233.7 && engine.spaceNow() === 1);
});

test('what a move makes comes out in arena lengths, and what it does to its foe happens in the arena', () => {
  const { battle, made } = battleOf(),
    seen = [];
  let landedAt = null;
  engine.pbInSpace(battle, 2, () => {
    battle.visual({
      y: () => battle.fighters[0].y,
      draw: () => seen.push(battle.fighters[0].x),
      update: () => seen.push(engine.spaceNow()),
    });
    battle.fx.add({ x: 10, vx: 1, size: 3, life: 20, onLand: (p) => (landedAt = p.x) });
    battle.decals.claw(5, 6, 1.5);
    battle.hit(battle.fighters[0], battle.fighters[1]);
    battle.text(10, 20, 'MISS');
  });
  const [effect] = made.visuals,
    scales = [],
    ctx = { save() {}, restore() {}, scale: (x) => scales.push(x) };
  effect.draw(ctx, 0, 0);
  effect.update(1);
  assert.deepEqual([...seen, ...scales, effect.y()], [100.1 / 2, 2, 2, 51.3]);
  const [spark] = made.particles;
  assert.deepEqual([spark.x, spark.vx, spark.size, spark.life], [20, 2, 6, 20]);
  spark.onLand(spark);
  assert.ok(landedAt === 10 && spark.x === 20);
  assert.deepEqual([...made.marks[0]], [10, 12, 1.5, 36]);
  assert.deepEqual([made.hits[0][1], made.hits[1].slice(2)], [233.7, [20, 40, 'MISS']]);
});

test('the damage number a hit puts beside its foe stands there in the arena, whatever the space of the move', () => {
  const bundle = read('engine/pb-ranked/engine.bundle.js'),
    from = bundle.indexOf('function l0(a,e,s,t,n={}){ls(a)');
  let code = bundle.slice(from, bundle.indexOf('function Xle(', from));
  for (const { find, replace } of require(path.join(ROOT, 'engine/patches/39-effect-size/edits.js')))
    code = code.replace(find, () => replace);
  const strike = vm.runInNewContext(`const pbSpace = 2, ls = () => {}, Xle = ls; ${code}; l0`),
    texts = [],
    battle = { texts, lights: [], fx: { list: [] }, hit: () => texts.push({ x: 200, y: 60, style: { kind: 'dmg' } }) };
  strike(battle, { x: 0, side: 0, lastUsed: {} }, { x: 100, y: 50, z: 0, radius: 10, bodyH: 20 }, { name: 'Thunderbolt' });
  assert.deepEqual([texts[0].x, texts[0].y], [2 * (100 + 7 + 12), 2 * (50 - 15 - 6)]);
});

test('a beam that is over is measured in the space like the others while its picture fades (patch 85)', () => {
  const { battle } = battleOf(),
    [firing, over] = [240, 300].map((x0) => ({ x0, y0: 90, len: 60 }));
  battle.beams.push(firing);
  battle.pbBeamTails = new Map([firing, over].map((beam) => [beam, {}]));
  engine.pbInSpace(battle, 2, () => assert.deepEqual([firing.x0, over.x0, over.y0, over.len], [120, 150, 45, 30]));
  assert.deepEqual([firing.x0, over.x0, over.y0, over.len], [240, 300, 90, 60]);
});

test("a drawing put round a visual's sees the arena from outside the move, the move's space from inside, and scales it once", () => {
  const { battle, made } = battleOf(),
    [user] = battle.fighters,
    seen = [],
    scales = [],
    ctx = { save() {}, restore() {}, scale: (x) => scales.push(x) },
    wrapDraw = (effect, name) => {
      const { draw } = effect;
      effect.draw = (...args) => (seen.push([name, user.x]), draw(...args));
    };
  engine.pbInSpace(battle, 2, () => {
    const effect = battle.visual({ draw: () => seen.push(['move', user.x]) });
    wrapDraw(effect, 'the move');
  });
  const [effect] = made.visuals;
  wrapDraw(effect, 'the arena');
  battle.fighters = [user, null]; // (as Royale's island does for the time of a drawing)
  effect.draw(ctx, 0, 0);
  assert.deepEqual(seen, [
    ['the arena', 100.1],
    ['the move', 100.1 / 2],
    ['move', 100.1 / 2],
  ]);
  assert.deepEqual(scales, [2]);
});

test('what wraps a function of the battle for a step hears it all, from the space and from the arena', () => {
  const { battle } = battleOf(),
    heard = [],
    { hit, miss, text } = battle;
  battle.hit = (...args) => (heard.push('hit'), hit(...args));
  battle.miss = (...args) => (heard.push('miss'), miss(...args));
  engine.pbInSpace(battle, 2, () => {
    battle.text(1, 2, 'a first way out of the space');
    battle.hit(battle.fighters[0], battle.fighters[1]);
    engine.pbInSpace(battle, 1, () => battle.miss(battle.fighters[1])); // (as the engine's hit does)
    battle.hit(battle.fighters[0], battle.fighters[1]);
  });
  assert.deepEqual(heard, ['hit', 'miss', 'hit']);
  assert.equal(battle.text, text);
});

test('a projectile is seen by who dodges it where it is in the arena', () => {
  const { battle } = battleOf(),
    ball = { x: 50, y: 20, r: 6, alive: true },
    seen = engine.pbSpaceBall(battle, ball, 2);
  assert.deepEqual([seen.x, seen.r, seen.alive], [100, 12, true]);
  seen.x = 120;
  assert.equal(ball.x, 60);
  assert.equal(engine.pbSpaceBall(battle, ball, 2), seen, 'one and the same each time');
});

test('a jump in a move takes as long whatever its size', () => {
  const { battle } = battleOf(),
    [user] = battle.fighters;
  user.spec = specOf('wailord');
  const move = {
    name: 'Bounce',
    range: [0, 100],
    *run(b, f) {
      f.vz = 3;
      yield;
    },
  };
  user.action = engine.pbRunMove(battle, user, move);
  engine.pbActInSpace(user);
  const { PB_EFFECT_MOST: k } = engine;
  assert.ok(Math.abs(user.vz - 3 * k) < 1e-9 && Math.abs(engine.pbGravityOf(user) - 0.3 * k) < 1e-9);
  user.action = null;
  user.z = 0;
  assert.equal(engine.pbGravityOf(user), 0.3);
});
