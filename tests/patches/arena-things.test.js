// The things that stand on the arenas (engine patch 82-arena-things) in the engine, in headless Chrome: they stand on firm ground, off the
// places Pokémon come out at; rocks crack and break, hot ones in water; ice melts to a puddle and rides on Surf; trees are felled, burn
// down or are doused, freeze and shatter; whoever is small walks round them, a giant walks them down. Puddles boil off, fill up, freeze and
// thaw, carry electricity, and turn with the arena.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const ARENAS = ['route103', 'forestclearing', 'ilexshrine', 'stevencave', 'shamouti', 'volcaniccrater', 'mtsilver', 'icefall'];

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
        const after = async (type) => { const set = await battleOn('stevencave'), thing = set.alone('rock'); set.b.hit(set.user, set.foe, { name: 'Strike', type, cat: 'phys', power: 40 }, { frac: 1, kb: 0, kbAng: 0 }); return thing.worn; };
        return { worn, pieces: b.pbDebris.pieces.length, byType: [await after('fighting'), await after('flying')], hot: await quenched(80), cold: await quenched(0) };`);
      assert.ok(worn.length >= 2 && worn[0] > 0 && worn[0] < 1, String(worn));
      assert.ok(byType[1] > 0 && Math.abs(byType[0] / byType[1] - 4) < 1e-6, `a Fighting blow over a Flying one: ${byType}`);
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

    await t.test('a rock, a block of ice and a tree take a shot for who stands behind them, until they break', async () => {
      const shots = await inPage(`
        const shoot = async (arena, kind, key, name, more = {}) => { const set = await battleOn(arena, key, [name]), { b, user, foe } = set, thing = set.alone(kind), texts = [], { text } = b;
          b.text = function (x, y, said) { texts.push(said); return text.apply(this, arguments); };
          Object.assign(thing, { x: b.W / 2 }, more.thing); Object.assign(foe, { x: b.W / 2 + 34, y: b.H / 2 }, more.foe); const was = foe.hp; set.use(name);
          return { hurt: was - foe.hp, worn: thing.worn, stands: thing.alive, says: texts.filter((said) => /TOOK THE HIT/.test(said)) }; };
        return { rock: await shoot('stevencave', 'rock', 'lapras', 'Ice Beam'), ball: await shoot('stevencave', 'rock', 'gengar', 'Shadow Ball'), electro: await shoot('stevencave', 'rock', 'pachirisu', 'Electro Ball'), flame: await shoot('stevencave', 'rock', 'arcanine', 'Flamethrower'),
          tree: await shoot('route103', 'tree', 'gengar', 'Shadow Ball'), ice: await shoot('icefall', 'ice', 'gengar', 'Shadow Ball'),
          sure: await shoot('stevencave', 'rock', 'lucario', 'Aura Sphere'), above: await shoot('stevencave', 'rock', 'jolteon', 'Thunder'),
          tall: await shoot('stevencave', 'rock', 'gengar', 'Shadow Ball', { foe: { bodyH: 70 } }), beside: await shoot('stevencave', 'rock', 'gengar', 'Shadow Ball', { foe: { y: 120 } }),
          cracked: await shoot('stevencave', 'rock', 'gengar', 'Shadow Ball', { thing: { worn: 0.9 } }) };`);
      const told = JSON.stringify(shots);
      for (const kind of ['rock', 'ball', 'electro', 'flame', 'tree', 'ice'])
        assert.ok(shots[kind].hurt === 0 && shots[kind].worn > 0.1, `${kind}: ${told}`);
      assert.deepEqual([shots.rock.says, shots.tree.says], [['THE ROCK TOOK THE HIT!'], ['THE TREE TOOK THE HIT!']]);
      for (const past of ['sure', 'above', 'tall', 'beside'])
        assert.ok(shots[past].hurt > 0 && !shots[past].says.length, `${past}: ${told}`);
      assert.ok(
        !shots.cracked.stands && shots.cracked.hurt > 0 && shots.cracked.hurt < shots.tall.hurt,
        `what is left of it goes on: ${told}`,
      );
    });

    await t.test('one that fights from afar waits for its turn behind a rock, and comes out to shoot', async () => {
      const { behind, atShot, hurt } = await inPage(`
        const { b, user, foe, alone, run } = await battleOn('stevencave', 'gengar', ['Shadow Ball'], 1), rock = alone('rock');
        Object.assign(rock, { x: b.W / 2, y: b.H / 2 + 40 }); Object.assign(user, { x: b.W / 2 - 60, y: b.H / 2 }); Object.assign(foe, { x: b.W / 2 + 90, y: b.H / 2, ai: { ...foe.ai, nextAttack: 1e9 } });
        foe.moves = [{ ...foe.moves[0], name: 'Thunderbolt', type: 'electric', cat: 'spec', power: 90, range: [40, 200], beam: null, sureHit: false }];
        Object.assign(b.rk.sides[0], { bot: true, level: 6 }); delete user.think; user.ai.nextAttack = b.tick + 200;
        const was = foe.hp; let behind = 0, atShot = null;
        for (let n = 0; n < 400 && foe.hp === was; n++) { b.step(); if (user.action && user.actionIsMove) atShot ??= !!rock.between(user, foe); else behind += !!rock.between(foe, user); }
        return { behind, atShot, hurt: was - foe.hp };`);
      assert.ok(behind > 30, `behind it for ${behind} ticks`);
      assert.ok(atShot === false && hurt > 0, `in the way of its own shot: ${atShot}, harm ${hurt}`);
    });

    await t.test('a puddle boils off by as much as the fire is big, fills up again, freezes and thaws', async () => {
      const { full, small, big, dry, filled, frozen, thawed } = await inPage(`
        const lie = async () => { const set = await battleOn('forestclearing'), [puddle] = set.b.pbPuddles; for (const f of set.b.fighters) f.x = 20; set.b.props.crates = []; set.b.weather = null; const wet = () => { puddle.settle(0, puddle.since.length); let cells = 0; for (let y = -30; y <= 30; y++) for (let x = -60; x <= 60; x++) cells += puddle.holds(puddle.x + x, puddle.y + y); return cells; }; return { ...set, puddle, wet }; };
        const a = await lie(), full = a.wet(); a.puddle.touch(a.puddle.x, a.puddle.y, 8, 'fire'); a.run(200); const small = a.wet();
        for (let n = 0; n < 4; n++) a.puddle.touch(a.puddle.x, a.puddle.y, 34, 'fire'); const big = a.wet(); a.run(1100); const dry = a.puddle.boiled.reduce((most, one) => Math.max(most, one), 0);
        for (let n = 0; n < 30; n++) a.puddle.touch(a.puddle.x, a.puddle.y, 30, 'water'); const filled = a.wet();
        const b = await lie(); for (let n = 0; n < 3; n++) b.puddle.touch(b.puddle.x, b.puddle.y, 44, 'ice'); const frozen = b.wet(); b.run(1300); const thawed = b.wet();
        return { full, small, big, dry, filled, frozen, thawed };`);
      assert.ok(full > 300 && small < full && small > full / 2, `${full}, a small flame leaves ${small}`);
      assert.ok(big === 0 && dry > 200, `a blaze ${big}, dried by ${dry}`);
      assert.equal(filled, full);
      assert.ok(frozen < full / 10 && thawed > full * 0.6, `frozen ${frozen}, thawed ${thawed}`);
    });

    await t.test('electricity strikes harder who stands in a puddle; Surf leaves it, and it turns with the arena', async () => {
      const { ratio, isWetAfterSurf, turned, beyond } = await inPage(`
        const shock = async (isIn) => { const set = await battleOn('forestclearing', 'pikachu', ['Thunderbolt']), { b, user, foe, things } = set, [puddle] = b.pbPuddles; b.props.crates = []; b.pbPuddles = [puddle]; Object.assign(user, { x: b.W / 2 - 90, y: b.H / 2 }); Object.assign(foe, { x: b.W / 2 + 58, y: b.H / 2 }); Object.assign(puddle, { x: foe.x, y: foe.y + (isIn ? 0 : 70) }); user.face(0); const hp = foe.hp; set.use('Thunderbolt'); return hp - foe.hp; };
        const surf = await battleOn('forestclearing', 'lapras', ['Surf']), [puddle] = surf.b.pbPuddles; surf.use('Surf'); surf.run(1200); const isWetAfterSurf = puddle.holds(puddle.x, puddle.y);
        const { b } = surf, was = { x: puddle.x / b.W, y: puddle.y / b.H }; b.pbTurnArena(); surf.run(30);
        const beyond = async () => { const { b, run } = await battleOn('forestclearing'), at = () => b.pbPuddles.concat(b.props.crates).map(({ x, y }) => [x / b.W, y / b.H]), was = at(), close = b.pbOpenDistortionWorld(); run(5); const inside = at().length; b.pbTurnArena(); run(5); close(); run(5); return { inside, off: Math.max(...at().map(([x, y], n) => Math.max(Math.abs(x - was[n][1]), Math.abs(y - 1 + was[n][0])))) }; };
        return { ratio: (await shock(true)) / (await shock(false)), isWetAfterSurf, turned: [puddle.x / b.W - was.y, puddle.y / b.H - (1 - was.x), b.pbPuddles.length], beyond: await beyond() };`);
      assert.ok(ratio > 1.15 && ratio < 1.35, String(ratio));
      assert.ok(isWetAfterSurf);
      assert.ok(Math.abs(turned[0]) < 0.01 && Math.abs(turned[1]) < 0.01 && turned[2] === 2, String(turned));
      assert.ok(beyond.inside === 0 && beyond.off < 0.01, `in Giratina's world, and back: ${JSON.stringify(beyond)}`);
    });
    assert.deepEqual(page.pageErrors, []);
  } finally {
    server.stop();
    await chrome.close();
  }
});
