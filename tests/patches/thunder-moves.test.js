// Thunder Cage, Wildbolt Storm and Eerie Impulse (engine patch 123-thunder-moves) in the engine, in headless Chrome: each is played to its
// end and leaves its user as it was, also when it is broken off midway, and is what its card says; the two attacks strike small, giant and
// flying foes, from near and far; the cage holds and bites four times, but not one that left the spot or stands behind Protect; the storm
// strikes every foe in it; Eerie Impulse lowers the Sp. Atk by two, not through a Substitute, and the computer wants it on special attackers.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

/** Who has which. */
const MOVES = {
  regieleki: ['Thunder Cage'],
  thundurus: ['Wildbolt Storm'],
  thundurustherian: ['Wildbolt Storm'],
  ...Object.fromEntries(['voltorb', 'electrode', 'mareep', 'flaaffy', 'ampharos', 'lanturn'].map((key) => [key, ['Eerie Impulse']])),
};
const FOES = ['slowbro', 'ribombee', 'wailord', 'lugia'];

// Runs inside the page (sent as source text): an attack on `foe` from `apart` px, how far it may be used from, and the bites of its hold.
function strikeInPage(form, id, foe, apart) {
  const set = window.duel(form, id, { foes: [foe], chance: false }), { damage, trapped, ended } = window.play(set, set.moves[0], { apart }); // prettier-ignore
  const bites = [];
  for (let tick = 0, hp = set.foe.hp; trapped && tick < 900; tick++) {
    window.engine.stepRanked(set.b, []); // (the hold bites in the ranked rules' step)
    if (set.foe.hp < hp) bites.push(hp - set.foe.hp);
    hp = set.foe.hp;
  }
  return { damage, trapped, ended, bites, isFree: !set.foe.rkTrap, reach: set.moves[0].range[1], isWide: !!set.b.camWide };
}

// Runs inside the page (sent as source text): the cage on one that walks away as the bars come down, and on one behind Protect.
function missesInPage() {
  const run = (atTick) => {
    const { b, user, foe, moves } = window.duel('regieleki', 'pbThunderMoves:Thunder Cage', { chance: false });
    Object.assign(foe, { maxHp: 1e5, hp: 1e5 });
    Object.assign(user, { x: foe.x - 90, y: foe.y });
    window.start(b, user, foe, moves[0]);
    for (let tick = 0; user.action && tick < 200; tick++) {
      atTick(foe, tick, b);
      b.step();
    }
    return { damage: 1e5 - foe.hp, isHeld: !!foe.rkTrap };
  };
  return { leaves: run((foe, tick) => tick === 38 && (foe.y += 90)), guarded: run((foe, tick, b) => (b.blockHit = () => true)) };
}

// Runs inside the page (sent as source text): the storm on a foe, another one of its side standing `aside` px from that.
function besideInPage(aside) {
  const id = 'pbThunderMoves:Wildbolt Storm', { b, user, foe, moves } = window.duel('thundurus', id), other = window.duel('thundurus', id).foe; // prettier-ignore
  Object.assign(foe, { maxHp: 1e5, hp: 1e5 });
  Object.assign(user, { x: foe.x - 120, y: foe.y });
  Object.assign(other, { b, maxHp: 1e5, hp: 1e5, x: foe.x, y: foe.y + aside });
  b.fighters.push(other);
  window.start(b, user, foe, moves[0]);
  for (let i = 0; user.action && i < 400; i++) b.step();
  return { damage: 1e5 - foe.hp, beside: 1e5 - other.hp };
}

// Runs inside the page (sent as source text): Eerie Impulse on `foe`, with `has` of its own; its worth to the computer before and after.
function impulseInPage(foe, has) {
  const { b, user, foe: target, moves } = window.duel('ampharos', 'pbThunderMoves:Eerie Impulse', { foes: [foe] });
  Object.assign(target, has);
  Object.assign(user, { x: target.x - 120, y: target.y });
  const worth = moves[0].utility(user, target);
  window.start(b, user, target, moves[0]);
  for (let i = 0; i < 300 && user.action; i++) b.step();
  const lowered = Object.entries(target.stages || {}).filter(([, stage]) => stage);
  target.stages = { spa: -4 };
  return { worth, lowered, later: moves[0].utility(user, target) };
}

test('Thunder Cage, Wildbolt Storm and Eerie Impulse', { timeout: 300000 }, async (t) => {
  const server = await startTestServer(), chrome = await launchChrome(); // prettier-ignore
  const duels = async (mons, foes) => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(${JSON.stringify(mons)}, ${JSON.stringify(foes)})`);
    return page;
  };
  try {
    await t.test('each ends, leaves its user as it was, also broken off, and is what its card says', async () => {
      const page = await duels(Object.keys(MOVES), ['slowbro']);
      for (const [form, names] of Object.entries(MOVES)) {
        const breakers = form === 'ampharos' || !names.includes('Eerie Impulse') ? [form] : [];
        const { missing, moves } = (
          await page.evaluate(`(${playAll})(["${form}"], ${JSON.stringify(breakers)}, ${JSON.stringify(names)})`)
        )[form];
        assert.deepEqual(missing, [], `${form} can have it`);
        for (const [name, { ended, state, left, poses, damage, now, told }] of Object.entries(moves)) {
          assert.ok(ended && damage > 0 === (name !== 'Eerie Impulse'), `${form}: ${name}: ${damage}`);
          for (const after of [state, ...left]) assert.deepEqual(after, CLEAN, `${form}: ${name} leaves it as it was`);
          assert.ok(new Set(poses).size > 1, `${form}: ${name}: ${poses}`);
          assert.deepEqual(told, now);
        }
      }
      assert.deepEqual(page.pageErrors, []);
    });

    await t.test('the attacks strike the small, the giant and the flying, from near and far; the cage holds them', () =>
      Promise.all(
        FOES.map(async (foe) => {
          const page = await duels(['regieleki', 'thundurus'], [foe]);
          for (const [form, name] of [
            ['regieleki', 'Thunder Cage'],
            ['thundurus', 'Wildbolt Storm'],
          ])
            // prettier-ignore
            for (const apart of [60, 180]) {
              const shot = await page.evaluate(`(${strikeInPage})("${form}", "pbThunderMoves:${name}", "${foe}", ${apart})`), what = `${name} on ${foe} at ${apart} px`; // prettier-ignore
              assert.ok(shot.ended && shot.damage > 0 && !shot.isWide, what);
              assert.ok(shot.reach >= 180, `${what}: used from up to ${shot.reach} px`);
              assert.equal(shot.trapped, name === 'Thunder Cage', what);
              if (shot.trapped) assert.deepEqual(shot.bites, Array(4).fill(3125), what);
              assert.ok(shot.isFree, what);
            }
          assert.deepEqual(page.pageErrors, []);
        }),
      ),
    );

    await t.test('the cage does not catch one that left the spot, nor one behind Protect', async () => {
      const page = await duels(['regieleki'], ['slowbro']), nothing = { damage: 0, isHeld: false }; // prettier-ignore
      assert.deepEqual(await page.evaluate(`(${missesInPage})()`), { leaves: nothing, guarded: nothing });
    });

    await t.test('the storm strikes a foe beside its target, and none far from it', async () => {
      const page = await duels(['thundurus'], ['slowbro']);
      const near = await page.evaluate(`(${besideInPage})(20)`), far = await page.evaluate(`(${besideInPage})(120)`); // prettier-ignore
      assert.ok(near.damage > 0 && near.beside > 0, JSON.stringify(near));
      assert.ok(far.damage > 0 && far.beside === 0, JSON.stringify(far));
    });

    await t.test(
      'Eerie Impulse lowers the Sp. Atk by two, but not through a Substitute; the computer wants it on special attackers',
      async () => {
        const page = await duels(['ampharos'], ['gengar', 'machamp']);
        const special = await page.evaluate(`(${impulseInPage})("gengar", {})`);
        assert.deepEqual(special.lowered, [['spa', -2]]);
        assert.ok(special.worth > 40 && special.later === 0, JSON.stringify(special));
        const physical = await page.evaluate(`(${impulseInPage})("machamp", {})`);
        assert.ok(physical.worth < special.worth, JSON.stringify(physical));
        const behind = await page.evaluate(`(${impulseInPage})("gengar", { sub: { hp: 100 } })`);
        assert.ok(!behind.lowered.length && behind.worth === 0, JSON.stringify(behind));
      },
    );
  } finally {
    server.stop();
    await chrome.close();
  }
});
