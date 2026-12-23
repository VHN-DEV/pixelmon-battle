// Blaziken's looks of its moves (engine patch 62-blaziken-moves) in the engine, in headless Chrome: they hit as hard and do the same as the
// engine's, on it and on nobody else; they are played in the sheet's poses, also those that only act out the engine's own playing; all of
// them end and leave Blaziken as it was, also when they are broken off midway; its skins and its Mega form play them too.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const { '0257s': { anims }, '0257ms': { anims: megaAnims } } = require('../../public/assets/sprites/anims.json'); // prettier-ignore
const DRAWN = ['Blaze Kick', 'Sky Uppercut', 'Flare Blitz', 'Fire Punch', 'Flame Charge', 'Heat Crash', 'Brave Bird', 'Blast Burn', 'Fire Spin', 'Will-O-Wisp'];
const read = (file) => fs.readFileSync(path.join(__dirname, '../../engine/patches', file), 'utf8');
const { ACTS, hasPoses } = new Function('PB_BZ_LOOKS', 'pbDcActing', `${read('62-blaziken-moves/acted-looks.js')}; return { ACTS: PB_BZ_ACTS, hasPoses: pbBzHasPoses };`)({}, () => () => {});
const ACTED = Object.keys(ACTS).filter((name) => name !== 'Counter'); // (it waits for a blow: below)

// Runs inside the page (sent as source text): Counter, the foe striking Blaziken while it waits.
function counterInPage(form, id) {
  const { b, user, foe, moves } = window.duel(form, id), poses = new Set();
  Object.assign(foe, { maxHp: 1e5, hp: 1e5, x: user.x + 40, y: user.y });
  window.start(b, user, foe, moves[0]);
  for (let i = 0; user.action && i < 500; i++) {
    b.step();
    poses.add(user.anim);
    if (i === 24) b.hit(foe, user, { name: 'Strike', type: 'normal', cat: 'phys', power: 20 }, { frac: 1, kb: 0, kbAng: 0 });
  }
  return { ended: !user.action, poses: [...poses], damage: 1e5 - foe.hp, held: user.freezeFrame };
}

// Runs inside the page (sent as source text): the way Blaziken is drawn in, and the target's, at each tick it kicks in Double Kick.
function doubleKickInPage(id) {
  const { b, user, foe, moves } = window.duel('blazikenNM', id), ways = [];
  Object.assign(foe, { maxHp: 1e5, hp: 1e5, x: user.x + 60, y: user.y });
  window.start(b, user, foe, moves[0]);
  while (user.action && ways.length < 500) {
    b.step();
    if (['SideKick', 'RisingKick'].includes(user.anim)) ways.push([Math.sign(Math.cos(user.ang)), Math.sign(foe.x - user.x)]);
  }
  return ways;
}

// Runs inside the page (sent as source text): the moves `names`, played by Mega Blaziken to their end and broken off.
async function megaInPage(names) {
  const { engine, play, poolOf } = window, arena = engine.ARENAS[0].key, results = {}, wanted = poolOf('blazikenNM').filter(({ name }) => names.includes(name));
  const team = (key, trainer, moves, gimmicks) => ({ name: key, trainer, mons: [key], moves: [moves], monBoons: [['ownmoves']], gimmick: null, gimmicks, bot: true, level: 3 });
  for (let from = 0; from < wanted.length; from += 4) {
    const teams = [team('blazikenNM', 'red', wanted.slice(from, from + 4).map(({ id }) => id), [{ kind: 'mega', mon: 0 }]), team('slowbro', 'blue', poolOf('slowbro').slice(0, 1).map(({ id }) => id), [])];
    const b = engine.createBattle(await engine.loadRankedAssets(engine.battleKeys(teams)), 7, teams, arena);
    while (b.phase !== 'fight') b.step();
    const [user, foe] = b.fighters;
    user.think = foe.think = () => {};
    // (the engine keeps the forms of the battles before: the last is this one's)
    user.megaEvolve(b.speciesTable[Object.keys(b.speciesTable).findLast((key) => key.startsWith('rk_') && b.speciesTable[key].dex === '0257m')]);
    for (let i = 0; i < 60; i++) b.step();
    for (const move of user.moves) {
      const left = [8, 38].map((breakAt) => play({ b, user, foe }, move, { breakAt }).state);
      results[move.name] = { ...play({ b, user, foe }, move), left, isOwn: !!move.pbOwnSize };
    }
  }
  return results;
}

test('the parts of poses that act out a move are there', () => {
  for (const [name, acts] of Object.entries(ACTS))
    for (const act of Object.values(acts).flat()) {
      if (!act) continue;
      assert.ok(0 in act, `${name}: something to do from the start`);
      for (const [pose, first, last] of Object.values(act)) assert.ok(first <= last && last < anims[pose]?.durations.length, `${name}: ${pose} ${first}-${last}`);
    }
});

test('Mega Blaziken acts out what it has all the poses of', () => {
  const mega = { sp: { anims: megaAnims } }, itself = { sp: { anims } };
  assert.ok(hasPoses([{ 0: ['SideKick', 0, 1] }, { 0: ['DiveKick', 0, 1] }])(mega));
  assert.ok(!hasPoses([{ 0: ['SideKick', 0, 1] }, { 0: ['StraightPunch', 0, 1] }])(mega));
  for (const [name, acts] of Object.entries(ACTS)) assert.ok(hasPoses(acts)(itself), name);
});

test("Blaziken's looks of its moves", { timeout: 600000 }, async (t) => {
  const server = await startTestServer(), chrome = await launchChrome();
  /** A page of its own, ready for duels. */
  const duels = async () => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["blazikenNM", "blazikenfemale", "blazikenalternate"], ["slowbro"])`);
    return page;
  };
  /** `names` in `count` parts, as long as each other: each is played in a page of its own, all at once. */
  const parts = (names, count) => Array.from({ length: count }, (_, i) => names.filter((_, n) => n % count === i));
  const checkClean = (moves) => {
    for (const [name, { ended, state, left }] of Object.entries(moves)) {
      assert.ok(ended, `${name} ends`);
      assert.deepEqual(state, CLEAN, `${name} leaves it as it was`);
      for (const broken of left) assert.deepEqual(broken, CLEAN, `${name}, broken off, leaves it as it was`);
    }
  };
  try {
    await t.test('each is played to its end in its own poses, and leaves it as it was', async () => {
      await Promise.all([DRAWN, ...parts(ACTED, 4)].map(async (names, n) => {
        // (what is acted out all comes to its end in one place: a fourth of it broken off is enough)
        const page = await duels(), breakers = n < 2 ? ['blazikenNM'] : [];
        const { missing, moves } = (await page.evaluate(`(${playAll})(["blazikenNM"], ${JSON.stringify(breakers)}, ${JSON.stringify(names)})`)).blazikenNM;
        assert.deepEqual(page.pageErrors, []);
        assert.deepEqual(missing, [], 'it can learn them all');
        checkClean(moves);
        for (const [name, { now, then, told, damage, poses }] of Object.entries(moves)) {
          assert.ok(poses.some((pose) => pose in anims), `${name}: ${poses}`);
          assert.deepEqual(now, then, `${name} keeps its type, category, power and cooldown`);
          assert.deepEqual(told, now, `the pool tells what ${name} is`);
          if (DRAWN.includes(name) && name !== 'Will-O-Wisp') assert.ok(damage > 0, `${name} deals damage`);
        }
      }));
    });

    await t.test("they hit as hard as the engine's own, and do the same", async () => {
      await Promise.all(parts(DRAWN, 3).map(async (names) => {
        const page = await duels(), compared = await page.evaluate(`(${compareLooks})("blazikenNM", ${JSON.stringify(names)})`);
        for (const [name, throws] of Object.entries(compared))
          throws.forEach(([engine, own], isLucky) => {
            const { damage, gained, ...effects } = engine, { damage: ownDamage, gained: ownGained, ...ownEffects } = own, what = `${name}${isLucky ? ' at its luckiest' : ''}`;
            assert.ok(Math.abs(damage - ownDamage) <= Math.max(4, damage * 0.05), `${what}: ${ownDamage} of ${damage}`);
            assert.ok(Math.abs(gained - ownGained) <= 2, `${what}: ${ownGained} HP of ${gained}`); // (the recoil)
            assert.deepEqual(ownEffects, effects, what);
          });
        assert.equal(await page.evaluate(`!!window.duel('slowbro', 'blazikenNM:Blaze Kick').moves[0].pbOwnSize`), false, 'others keep the look they had');
      }));
    });

    await t.test('Counter: struck while it waits, it strikes back; Double Kick: it kicks towards the target', async () => {
      const page = await duels(), idOf = (name) => page.evaluate(`window.poolOf('blazikenNM').find((move) => move.name === ${JSON.stringify(name)}).id`);
      const { ended, poses, damage, held } = await page.evaluate(`(${counterInPage})("blazikenNM", ${JSON.stringify(await idOf('Counter'))})`);
      assert.ok(ended && damage > 0 && held === null, `${damage} damage`);
      assert.ok(poses.includes('StraightPunch'), `${poses}`);
      const ways = await page.evaluate(`(${doubleKickInPage})(${JSON.stringify(await idOf('Double Kick'))})`);
      assert.ok(ways.length > 20 && ways.every(([way, there]) => way === there));
    });

    await t.test('its skins play them too', async () => {
      await Promise.all(['blazikenfemale', 'blazikenalternate'].map(async (skin) => {
        const { missing, moves } = (await (await duels()).evaluate(`(${playAll})(["${skin}"], ["${skin}"], ${JSON.stringify(DRAWN)})`))[skin];
        assert.deepEqual(missing, []);
        checkClean(moves);
        for (const [name, { own, poses }] of Object.entries(moves)) assert.ok(own && poses.some((pose) => pose in anims), `${skin}: ${name}`);
      }));
    });

    await t.test('and so does Mega Blaziken', async () => {
      const moves = await (await duels()).evaluate(`(${megaInPage})(${JSON.stringify([...DRAWN, 'Knock Off', 'Bounce'])})`);
      assert.deepEqual(Object.keys(moves).sort(), [...DRAWN, 'Knock Off', 'Bounce'].sort());
      checkClean(moves);
      for (const name of ['Blaze Kick', 'Sky Uppercut', 'Blast Burn']) assert.ok(moves[name].isOwn && moves[name].damage > 0, name);
    });
  } finally {
    server.stop();
    await chrome.close();
  }
});
