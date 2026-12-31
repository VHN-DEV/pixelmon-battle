// Those who share Snivy's looks of Vine Whip and Leaf Storm (engine patch 113-snivy-moves), in headless Chrome: they strike as hard and do the
// same as the engine's, end, and leave their user as it was, also when they are broken off midway; and the vault over a shot is still there.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const LINE = ['Vine Whip', 'Leaf Storm'], VINES = ['Vine Whip']; // prettier-ignore
// prettier-ignore
const SHARED = {
  servine: LINE, serperior: LINE, bulbasaur: VINES, ivysaur: VINES, venusaur: VINES, venusauralternate: VINES, chikorita: VINES, bayleef: VINES,
  meganium: VINES, meganiummega: VINES, bellsprout: VINES, weepinbell: VINES, victreebel: VINES, victreebelmega: VINES, tangela: VINES, tangrowth: VINES,
};

// Runs inside the page (sent as source text): Vine Whip against a foe in the middle of a shot, the engine's and its own: how high its user went, and what it did.
function vaultsInPage(key) {
  const { id } = window.poolOf(key).find(({ name }) => name === 'Vine Whip');
  return [false, true].map((isOwn) => {
    const { b, user, foe, moves } = window.duel(key, id, { chance: true });
    Object.assign(foe, { x: user.x + 90, y: user.y, maxHp: 1e5, hp: 1e5, lastMove: { name: 'Water Gun', cat: 'spec' }, actionIsMove: true });
    foe.action = (function* () { for (;;) yield; })(); // prettier-ignore
    window.start(b, user, foe, isOwn ? moves[0] : window.engine.moveObj(id));
    let high = 0, ticks = 0; // prettier-ignore
    while (user.action && ticks++ < 300) b.step(), (high = Math.max(high, user.z));
    return { high: Math.round(high), damage: 1e5 - foe.hp, ticks, tilt: user.tilt };
  });
}

test("Snivy's looks on those who share them", { timeout: 900000 }, async (t) => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  /** What `check(page, key)` finds of each of `keys`, in three pages of their own. */
  const inPages = (keys, check) =>
    Promise.all(
      [0, 1, 2].map(async (part) => {
        const own = keys.filter((_, n) => n % 3 === part), page = await chrome.newPage(); // prettier-ignore
        await page.goto(`${server.url}/manifest.json`);
        await page.evaluate(`(${setUpDuels})(${JSON.stringify(own)}, ["slowbro"])`);
        for (const key of own) await check(page, key);
        assert.deepEqual(page.pageErrors, []);
      }),
    );
  try {
    await t.test('each is played to its end, in a pose of its own, and leaves its user as it was', () =>
      inPages(Object.keys(SHARED), async (page, key) => {
        const { missing, moves } = (await page.evaluate(`(${playAll})(["${key}"], ["${key}"], ${JSON.stringify(SHARED[key])})`))[key];
        assert.deepEqual(missing, [], key);
        for (const [name, { ended, own, state, left, poses, now, then }] of Object.entries(moves)) {
          assert.ok(ended && own, `${key}: ${name}`);
          for (const after of [state, ...left]) assert.deepEqual(after, CLEAN, `${key}: ${name}`);
          assert.ok(poses.some((pose) => pose !== 'Idle'), `${key}: ${name}: ${poses}`); // prettier-ignore
          assert.deepEqual(now, then, `${key}: ${name} keeps its type, category, power and cooldown`);
        }
      }),
    );

    await t.test("they strike as hard as the engine's own, and do the same", () =>
      inPages(Object.keys(SHARED), async (page, key) => {
        for (const [name, throws] of Object.entries(await page.evaluate(`(${compareLooks})("${key}", ${JSON.stringify(SHARED[key])})`)))
          for (const [{ damage, ...effects }, { damage: ownDamage, ...ownEffects }] of throws) {
            assert.ok(damage > 0 && Math.abs(damage - ownDamage) <= Math.max(4, damage * 0.03), `${key}: ${name}: ${ownDamage} of ${damage}`);
            assert.deepEqual(ownEffects, effects, `${key}: ${name}`);
          }
      }),
    );

    await t.test('from a foe in the middle of a shot they vault on their vines, as with the engine (Bulbasaur never did)', () =>
      inPages(['snivy', ...Object.keys(SHARED)], async (page, key) => {
        const [engine, own] = await page.evaluate(`(${vaultsInPage})("${key}")`);
        assert.deepEqual(own, engine, key);
        assert.ok(own.damage > 0, key);
        assert.equal(own.high > 20, key !== 'bulbasaur', `${key}: ${own.high} px`);
      }),
    );
  } finally {
    server.stop();
    await chrome.close();
  }
});
