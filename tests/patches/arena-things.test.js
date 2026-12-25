// The things that stand on the arenas (engine patch 82-arena-things) in the engine, in headless Chrome: they stand on firm ground, off the
// places Pokémon come out at; rocks crack and break, hot ones in water; ice melts to a puddle and rides on Surf; trees are felled, burn
// down or are doused, freeze and shatter; whoever is small walks round them, a giant walks them down.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const ARENAS = ['route103', 'ilexshrine', 'stevencave', 'shamouti', 'volcaniccrater', 'mtsilver', 'icefall'];

/** In the page: battleOn(arena, key, names, seed), a battle on that arena in which nobody acts on their own, and what the checks do with it. */
async function setUpThings(arenas) {
  const { engine } = window,
    { INFO } = await import('/shared/roster.js');
  const team = (name, key, names) => {
    const pick = (move) => INFO[key].pool.find((known) => known.name === move).id;
    return {
      name,
      trainer: name === 'A' ? 'red' : 'blue',
      mons: [key],
      moves: [names?.map(pick) || INFO[key].defaults],
      monBoons: [['ownmoves']],
      gimmick: null,
      gimmicks: [],
      bot: false,
    };
  };
  await Promise.all(arenas.map((arena) => engine.loadArena(arena)));
  window.battleOn = async (arena, key = 'charizard', names, seed = 7) => {
    const teams = [team('A', key, names), team('B', 'pikachu')],
      assets = await engine.loadRankedAssets(engine.battleKeys(teams));
    const b = engine.createBattle(assets, seed, teams, arena);
    while (b.phase !== 'fight') b.step();
    const [user, foe] = b.fighters,
      things = b.props.crates.filter((thing) => thing.kind);
    for (const f of b.fighters) f.think = () => {};
    Object.assign(foe, { maxHp: 1e5, hp: 1e5 });
    const set = {
      b,
      user,
      foe,
      things,
      run: (ticks) => {
        for (let n = 0; n < ticks; n++) b.step();
      },
    };
    /** One thing of a kind, alone in the middle, where the foe stands in front of it and the user far off. */
    set.alone = (kind) => {
      const thing = things.find((one) => one.kind === kind),
        x = b.W / 2,
        y = b.H / 2;
      b.props.crates = [thing];
      Object.assign(thing, { x: x + 80, y });
      Object.assign(user, { x: x - 90, y });
      Object.assign(foe, { x: x + 58, y: y + 2 });
      user.face(0);
      return thing;
    };
    /** The user plays a move to its end, as the engine has it do. */
    set.use = (name) => {
      const [x, y] = [foe.x, foe.y],
        move = user.moves.find((one) => one.name === name);
      b.callout(user, move);
      window.start(b, user, foe, move);
      for (let n = 0; user.action && n < 700; n++) b.step();
      Object.assign(foe, { x, y, kvx: 0, kvy: 0 }); // (where it was, for the next one)
    };
    return set;
  };
}

test('things on the arenas', { timeout: 600000 }, async (t) => {
  const server = await startTestServer(),
    chrome = await launchChrome(),
    page = await chrome.newPage();
  try {
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["charizard"], ["pikachu"])`);
    await page.evaluate(`(${setUpThings})(${JSON.stringify(ARENAS)})`);
    /** Runs the text of a function's body in the page. */
    const inPage = (body) => page.evaluate(`(async () => { ${body} })()`);

    await t.test('they stand on firm ground, apart, off where Pokémon come out, the same ones for the same battle', async () => {
      const arenas = await inPage(`const out = {}; for (const arena of ${JSON.stringify(ARENAS)}) for (const seed of [3, 7, 11, 20]) {
        const { b, things, run } = await battleOn(arena, 'charizard', null, seed), again = (await battleOn(arena, 'charizard', null, seed)).things;
        const at = ({ kind, x, y }) => [kind, x, y].join(), was = things.map(at);
        run(45);
        out[arena + ' ' + seed] = { count: things.length, isSame: was.join() === again.map(at).join(), stand: things.filter((thing) => thing.alive).length,
          near: Math.min(...things.filter((thing) => thing.kind !== 'grass').flatMap((thing, n, big) => [...b.teams.map(({ spawn }) => spawn), ...big.slice(n + 1)].map((spot) => Math.hypot(spot.x - thing.x, spot.y - thing.y)))) };
      } return out;`);
      for (const [arena, { count, isSame, stand, near }] of Object.entries(arenas)) {
        assert.ok(count >= 2 && isSame, `${arena}: ${count}`);
        assert.equal(stand, count, `${arena}: none sinks, so all stand on firm ground`);
        assert.ok(near >= 50, `${arena}: ${near}`);
      }
    });

    await t.test('a rock cracks before it breaks, by the type chart; water breaks a hot one', async () => {
      const { worn, byType, hot, cold } = await inPage(`
        const { b, user, foe, alone, run } = await battleOn('stevencave'), rock = alone('rock'), worn = [];
        while (rock.alive) rock.struck(0, 60), worn.push(rock.worn);
        const quenched = async (heat) => { const set = await battleOn('stevencave', 'blastoise', ['Hydro Pump']), thing = set.alone('rock'); thing.heat = heat; thing.warm('water', 30); return thing.worn; };
        const after = async (key, name) => { const set = await battleOn('stevencave', key, [name]), thing = set.alone('rock'); set.use(name); return thing.worn; };
        return { worn, pieces: b.pbDebris.pieces.length, byType: [await after('machamp', 'Mach Punch'), await after('pidgeot', 'Air Slash')], hot: await quenched(80), cold: await quenched(0) };`);
      assert.ok(worn.length >= 2 && worn[0] > 0 && worn[0] < 1, String(worn));
      assert.ok(byType[0] > byType[1] * 2, `Mach Punch over Air Slash: ${byType}`);
      assert.ok(hot > 0.5 && cold === 0, `${hot}, ${cold}`);
    });

    await t.test('ice melts in fire to a puddle, and rides on Surf where a rock stands', async () => {
      const { left, isGone, puddles, surf } = await inPage(`
        const { b, alone, use, run } = await battleOn('icefall', 'charizard', ['Flamethrower']), ice = alone('ice'), left = [];
        let puddles = 0; const wet = b.wet; b.wet = (...at) => (puddles++, wet.apply(b, at));
        for (let n = 0; ice.alive && n < 12; n++) use('Flamethrower'), left.push(ice.left);
        const surf = {}; for (const [arena, kind] of [['icefall', 'ice'], ['stevencave', 'rock']]) { const set = await battleOn(arena, 'lapras', ['Surf']), thing = set.alone(kind), at = thing.x; set.foe.x += 75; set.use('Surf'); set.run(60); surf[kind] = { isThere: thing.alive && thing.x === at }; }
        return { left, isGone: !ice.alive, puddles, surf };`);
      assert.ok(isGone && left.length >= 2 && puddles > 0, `${left}, ${puddles}`);
      assert.deepEqual(surf, { ice: { isThere: false }, rock: { isThere: true } });
    });

    await t.test('a tree is felled, or burns down unless it is doused in time', async () => {
      const { felled, burnt, doused } = await inPage(`
        const chop = await battleOn('route103', 'machamp', ['Dynamic Punch']), tree = chop.alone('tree');
        for (let n = 0; tree.alive && n < 6; n++) chop.use('Dynamic Punch');
        const burn = async (isDoused) => { const set = await battleOn('route103', 'charizard', ['Fire Blast']), thing = set.alone('tree'); set.use('Fire Blast'); const wasLit = thing.burning; if (isDoused) thing.wash(), (set.b.pbBlaze.fires.length = 0); set.foe.x = 40; set.run(700); return { wasLit, stands: thing.alive, burning: !!thing.burning }; };
        return { felled: !tree.alive, burnt: await burn(false), doused: await burn(true) };`);
      assert.ok(felled);
      assert.deepEqual(burnt, { wasLit: true, stands: false, burning: false });
      assert.deepEqual(doused, { wasLit: true, stands: true, burning: false });
    });

    await t.test('ice moves cover a tree with frost and do not break it; frozen, it shatters sooner', async () => {
      const { frost, stands, blows } = await inPage(`
        const set = await battleOn('ilexshrine', 'lapras', ['Ice Beam']), tree = set.alone('tree'); set.use('Ice Beam'); set.use('Ice Beam');
        const { frost, alive: stands } = tree, blows = {};
        for (const isFrozen of [true, false]) { const thing = (await battleOn('ilexshrine')).alone('tree'); thing.frost = isFrozen ? 1 : 0; for (blows[isFrozen] = 0; thing.alive; blows[isFrozen]++) thing.struck(0, 40); }
        return { frost, stands, blows };`);
      assert.ok(frost > 0.6 && stands, `${frost}`);
      assert.ok(blows.true < blows.false, JSON.stringify(blows));
    });

    await t.test('a wind bends plants and tears leaves off, and moves no rock', async () => {
      const { lean, bare, rock } = await inPage(`
        const blow = async (kind) => { const set = await battleOn('route103', 'pidgeot', ['Hurricane']), thing = set.alone(kind); let lean = 0; const { step } = set.b; set.b.step = function () { step.call(this); lean = Math.max(lean, thing.lean?.x || 0); }; set.use('Hurricane'); return { lean, bare: thing.bare }; };
        return { ...(await blow('tree')), rock: await blow('rock') };`);
      assert.ok(lean > 0.4 && bare > 0.1, `${lean}, ${bare}`);
      assert.deepEqual(rock, { lean: 0, bare: 0 });
    });

    await t.test(
      'tall grass gives way to who walks through it, a wind bends it, a blow mows it, fire eats its way through it',
      async () => {
        const { walked, wind, mown, burnt } = await inPage(`
        const patchIn = async (key, names) => { const set = await battleOn('route103', key, names), { b, user, foe } = set, tufts = set.things.filter((thing) => thing.kind === 'grass').slice(0, 13);
          const [x, y] = ['x', 'y'].map((k) => tufts.reduce((sum, tuft) => sum + tuft[k], 0) / tufts.length);
          b.props.crates = tufts; for (const tuft of tufts) Object.assign(tuft, { x: tuft.x - x + b.W / 2 + 60, y: tuft.y - y + b.H / 2 });
          Object.assign(user, { x: b.W / 2 - 90, y: b.H / 2 }); Object.assign(foe, { x: b.W / 2 + 60, y: b.H / 2 }); user.face(0);
          return { ...set, tufts, standing: () => tufts.filter((tuft) => tuft.alive).length }; };
        const walk = await patchIn('eevee'), [tuft] = walk.tufts, steps = [];
        for (let n = -20; n <= 20; n++) { Object.assign(walk.user, { x: tuft.x + n, y: tuft.y, z: 0 }); tuft.meet(walk.user); steps.push(tuft.lean?.x || 0); }
        const blow = await patchIn('pidgeot', ['Hurricane']); blow.use('Hurricane');
        const mow = await patchIn('scyther', ['X-Scissor']); mow.use('X-Scissor');
        const burn = await patchIn('charizard', ['Flamethrower']); Object.assign(burn.tufts[0], { heat: 90, burning: true, lit: burn.b.tick }); burn.foe.x = 40; burn.run(600);
        return { walked: { all: walk.standing(), least: Math.min(...steps), most: Math.max(...steps) }, wind: blow.standing(), mown: mow.standing(), burnt: burn.standing() };`);
        assert.ok(walked.all === 13 && walked.least < -0.5 && walked.most > 0.5, JSON.stringify(walked));
        assert.equal(wind, 13);
        assert.ok(mown < 6, `${mown} left`);
        assert.equal(burnt, 0, 'from one tuft the fire takes them all');
      },
    );

    await t.test('a small Pokémon walks round a rock, a giant walks it down', async () => {
      const { small, giant } = await inPage(`
        const walk = async (key) => { const { b, user, alone, run } = await battleOn('stevencave', key), rock = alone('rock'); let near = 1e9;
          for (let n = 0; n < 120; n++) { Object.assign(user, { x: rock.x - 60 + n, y: rock.y + 1, z: 0, flying: false }); rock.meet(user); near = Math.min(near, Math.hypot(user.x - rock.x, (user.y - rock.y) / 0.75)); }
          return { stands: rock.alive, near }; };
        return { small: await walk('pikachu'), giant: await walk('wailord') };`);
      assert.ok(small.stands && small.near > 12, JSON.stringify(small));
      assert.equal(giant.stands, false);
    });
    assert.deepEqual(page.pageErrors, []);
  } finally {
    server.stop();
    await chrome.close();
  }
});
