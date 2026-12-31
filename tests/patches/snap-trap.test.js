// Snap Trap (engine patch 11-common-moves, snap-trap.js), Galarian Stunfisk's, in the engine, in headless Chrome: it strikes and holds from
// near and far, on small, giant and flying targets; the hold takes 1/32 of the HP four times and the trap goes with it; one that has left the
// spot, stands behind Protect or is held already is not caught; broken off midway it leaves nothing behind.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const KEY = 'stunfiskgalar',
  NAME = 'Snap Trap',
  FOES = ['slowbro', 'ribombee', 'wailord', 'lugia'];

// Runs inside the page (sent as source text): the move on `foe` from `apart` px, and what becomes of its hold.
function holdInPage(foe, apart) {
  const set = window.duel('stunfiskgalar', 'pbCommonMoves:Snap Trap', { foes: [foe], chance: false }),
    { b } = set,
    { damage, trapped, ended } = window.play(set, set.moves[0], { apart }),
    shown = () => b.visuals.filter((visual) => !visual.dead && visual.layer === 'depth' && /pbSnapDraw/.test(visual.draw)).length,
    whileHeld = shown(),
    bites = [];
  for (let tick = 0, hp = set.foe.hp; tick < 900; tick++) {
    window.engine.stepRanked(b, []); // (the hold bites in the ranked rules' step)
    if (set.foe.hp < hp) bites.push(hp - set.foe.hp);
    hp = set.foe.hp;
  }
  return { damage, trapped, ended, whileHeld, bites, isFree: !set.foe.rkTrap, after: shown() };
}

// Runs inside the page (sent as source text): it on one that walks away as the trap comes up, on one behind Protect, on one bound already.
function missesInPage() {
  const run = (atTick) => {
    const set = window.duel('stunfiskgalar', 'pbCommonMoves:Snap Trap', { chance: false }),
      { b, user, foe } = set;
    Object.assign(foe, { maxHp: 1e5, hp: 1e5 });
    Object.assign(user, { x: foe.x - 90, y: foe.y });
    window.start(b, user, foe, set.moves[0]);
    for (let tick = 0; user.action && tick < 200; tick++) {
      atTick(foe, tick, b);
      b.step();
    }
    return { damage: 1e5 - foe.hp, kind: foe.rkTrap?.kind || null };
  };
  return {
    leaves: run((foe, tick) => tick === 36 && (foe.y += 90)),
    guarded: run((foe, tick, b) => (b.blockHit = () => true)), // (as Protect does)
    bound: run(
      (foe, tick, b) =>
        tick === 0 && (foe.rkTrap = { kind: 'whirl', by: b.fighters[0], until: b.tick + 1000, next: b.tick + 1000, left: 1 }),
    ),
  };
}

test('Snap Trap', { timeout: 300000 }, async (t) => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  const duels = async (foes) => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["${KEY}"], ${JSON.stringify(foes)})`);
    return page;
  };
  try {
    await t.test('it ends, leaves its user as it was, also broken off, and is what its card says', async () => {
      const page = await duels(['slowbro']),
        { missing, moves } = (await page.evaluate(`(${playAll})(["${KEY}"], ["${KEY}"], ["${NAME}"])`))[KEY];
      assert.deepEqual(missing, []);
      const { ended, state, left, damage, now, told } = moves[NAME];
      assert.ok(ended && damage > 0);
      for (const after of [state, ...left]) assert.deepEqual(after, CLEAN);
      assert.deepEqual(told, now);
      assert.deepEqual(page.pageErrors, []);
    });

    await t.test('it strikes and holds the small, the giant and the flying, from near and far', () =>
      Promise.all(
        FOES.map(async (foe) => {
          const page = await duels([foe]);
          for (const apart of [60, 175]) {
            const { damage, trapped, ended, whileHeld, bites, isFree, after } = await page.evaluate(`(${holdInPage})("${foe}", ${apart})`),
              what = `${foe} at ${apart} px`;
            assert.ok(ended && damage > 0 && trapped, what);
            assert.equal(whileHeld, 2, `${what}: the trap stays on it`);
            assert.deepEqual(bites, Array(4).fill(3125), what);
            assert.ok(isFree && !after, `${what}: the trap goes with the hold`);
          }
          assert.deepEqual(page.pageErrors, []);
        }),
      ),
    );

    await t.test('one that left the spot, stands behind Protect or is held already is not caught', async () => {
      const page = await duels(['slowbro']),
        { leaves, guarded, bound } = await page.evaluate(`(${missesInPage})()`);
      assert.deepEqual(leaves, { damage: 0, kind: null });
      assert.deepEqual(guarded, { damage: 0, kind: null });
      assert.ok(bound.damage > 0 && bound.kind === 'whirl');
      assert.deepEqual(page.pageErrors, []);
    });
  } finally {
    server.stop();
    await chrome.close();
  }
});
