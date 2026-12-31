// What the site's engine of 2027-01-01 brought, still so with our patches on it, in headless Chrome: Magic Bounce lays traps on their own
// user's side, Mortal Spin clears them away, Illusion has the size of whom it seems to be. And Mega Kick, which that engine gives to all
// who can learn it, strikes the foe whoever kicks and leaves its user as it was (engine patch 111-snorlax-moves: pbSxKickForOthers).
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

/** Traps, and who lays them. */
const TRAPS = {
  'garchompYT:Stealth Rock': 'garchomp',
  'skarmory:Spikes': 'skarmory',
  'roserade:Toxic Spikes': 'roserade',
  'ariados:Sticky Web': 'ariados',
};
/** Small and large, on two feet, on four and in the air. */
const KICKERS = ['pikachu', 'lucario', 'tyranitar', 'charizard', 'raichu'];

// Runs inside the page (sent as source text). window.lay: `user` lays the trap `id` in the other's half of the arena, where alone it can.
function setUpTraps() {
  window.lay = (b, user, foe, id) => {
    const y = (b.bounds.minY + b.bounds.maxY) / 2, inward = foe.side ? -1 : 1, edge = foe.side ? b.bounds.maxX : b.bounds.minX; // prettier-ignore
    Object.assign(foe, { x: edge + inward * 30, y });
    Object.assign(user, { x: edge + inward * 110, y });
    window.start(b, user, foe, window.engine.moveObj(id));
    for (let i = 0; user.action && i < 500; i++) b.step();
  };
}

// Runs inside the page (sent as source text): on which sides the trap lies once `key` has laid it, before a foe with `ability` or without.
function trapInPage(id, key, ability) {
  const { b, user, foe } = window.duel(key, id, { chance: true });
  foe.spec = { ...foe.spec, rkAbility: ability };
  window.lay(b, user, foe, id);
  const lies = [b.stealthRock, b.spikes, b.toxicSpikes, b._b20Web, b._b10dWeb].filter(Boolean);
  return [0, 1].filter((side) => lies.some((trap) => trap[side]?.length ?? trap[side]));
}

// Runs inside the page (sent as source text): the traps on Glimmora's side before its Mortal Spin and after.
function spinInPage() {
  const set = window.duel('glimmora', 'glimmora:Mortal Spin', { chance: true }), { b, user, foe } = set; // prettier-ignore
  for (const id of ['skarmory:Spikes', 'garchompYT:Stealth Rock']) window.lay(b, foe, user, id);
  const count = () => [b.spikes[0].length, b.stealthRock[0] ? 1 : 0];
  const before = count();
  window.play(set, set.moves[0]);
  return { before, after: count() };
}

// Runs inside the page (sent as source text): Zoroark's size and that of whom it seems to be, before a blow and after.
function illusionInPage() {
  const { b, user, foe } = window.duel('zoroark', 'zoroark:Night Daze', { mates: ['snorlax'] }),
    snorlax = b.teams[0].mons[1];
  const seen = { name: user.name, scale: user.scale };
  b.hit(foe, user, { name: 'Strike', type: 'water', cat: 'phys', power: 20 }, { frac: 1, kb: 0, kbAng: 0, sureHit: true });
  for (let i = 0; i < 60; i++) b.step();
  return { seen, snorlax: { name: snorlax.name, scale: snorlax.scale }, struck: { name: user.name, scale: user.scale } };
}

test("the rules of the site's engine hold with our patches on it", { timeout: 300000 }, async (t) => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  const duels = async (mons, foes) => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(${JSON.stringify(mons)}, ${JSON.stringify(foes)})`);
    return page;
  };
  try {
    await t.test('Magic Bounce lays a trap on the side of who set it, Mortal Spin clears its own side', async () => {
      const page = await duels([...Object.values(TRAPS), 'glimmora'], ['slowbro']);
      await page.evaluate(`(${setUpTraps})()`);
      for (const [id, key] of Object.entries(TRAPS)) {
        assert.deepEqual(await page.evaluate(`(${trapInPage})("${id}", "${key}", null)`), [1], id);
        assert.deepEqual(await page.evaluate(`(${trapInPage})("${id}", "${key}", "Magic Bounce")`), [0], id);
      }
      assert.deepEqual(await page.evaluate(`(${spinInPage})()`), { before: [1, 1], after: [0, 0] });
      assert.deepEqual(page.pageErrors, []);
    });

    await t.test('Illusion takes the size too, until it is struck', async () => {
      const page = await duels(['zoroark', 'snorlax'], ['slowbro']);
      const { seen, snorlax, struck } = await page.evaluate(`(${illusionInPage})()`);
      assert.deepEqual(seen, snorlax);
      assert.equal(struck.name, 'ZOROARK');
      assert.notEqual(struck.scale, snorlax.scale);
      assert.deepEqual(page.pageErrors, []);
    });

    await t.test('Mega Kick strikes whoever kicks, and leaves its user as it was, also when it is broken off', async () => {
      const page = await duels(KICKERS, ['slowbro']);
      const results = await page.evaluate(`(${playAll})(${JSON.stringify(KICKERS)}, ${JSON.stringify(KICKERS)}, ["Mega Kick"])`);
      for (const key of KICKERS) {
        const { ended, state, left, damage, now, told } = results[key].moves['Mega Kick'];
        assert.ok(ended && damage > 0, `${key} strikes`);
        for (const after of [state, ...left]) assert.deepEqual(after, CLEAN, key);
        assert.deepEqual(told, now, `${key}'s pool tells what it is`);
      }
      assert.deepEqual(page.pageErrors, []);
    });
  } finally {
    await chrome.close();
    server.stop();
  }
});
