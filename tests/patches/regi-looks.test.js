// The moves of the six Regi in the looks the site drew for them (engine patch 135-regi-looks) in the engine, in headless Chrome: they keep the
// numbers of the pool, hit as hard as the looks they stand in for, near and far, and do the same; they end and leave their user as it was,
// also when they are broken off midway; what was not chosen stays as it was.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const LOOKS = {
  regirock: ['Stone Edge', 'Earthquake', 'Ancient Power', 'Hammer Arm', 'Focus Punch'],
  regice: ['Thunderbolt', 'Focus Punch'],
  registeel: ['Earthquake'],
  regieleki: ['Thunderbolt', 'Agility'],
  regidrago: ['Draco Meteor', 'Dragon Claw', 'Dragon Dance'],
  regigigas: ['Heavy Slam', 'Earthquake'],
};
/** How far its damage may be from the other look's, as a share of that: where the blows fall differs (an Earthquake's wave, the meteors). */
const APART = 0.25;

/** Runs in the page: the damage of `form`'s Earthquake on a foe `apart` px away: as everybody has it, then its own. */
const quakes = (form, apart) => {
  const id = window.poolOf(form).find((move) => move.name === 'Earthquake').id;
  return [false, true].map((isOwn) => {
    const { b, user, foe, moves } = window.duel(form, id, { chance: false });
    return window.play({ b, user, foe }, isOwn ? moves[0] : moves[0].pbCommon, { apart }).damage;
  });
};

/** Runs in the page: whether each move of `form` is played as everybody has it. */
const isCommon = (form, names) => {
  const ids = names.map((name) => window.poolOf(form).find((move) => move.name === name).id);
  return window.duel(form, ids).moves.map((move) => !move.pbCommon);
};

test('The Regi’s own looks of moves', { timeout: 300000 }, async (t) => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(${JSON.stringify([...Object.keys(LOOKS), 'regirockaltcolor'])}, ["slowbro"])`);

    for (const [form, names] of Object.entries(LOOKS)) {
      await t.test(`${form}: the pool's numbers, the same damage and effects`, async () => {
        const played = await page.evaluate(`(${playAll})(${JSON.stringify([form])}, ${JSON.stringify([form])}, ${JSON.stringify(names)})`);
        assert.deepEqual(played[form].missing, []);
        for (const name of names) {
          const { ended, state, left, now, told } = played[form].moves[name];
          assert.ok(ended, name);
          for (const after of [state, ...left]) assert.deepEqual(after, CLEAN, name);
          assert.deepEqual(now, told, name);
        }
        const compared = await page.evaluate(`(${compareLooks})(${JSON.stringify(form)}, ${JSON.stringify(names)})`);
        for (const name of names)
          for (const [{ damage: theirs, ...common }, { damage, ...own }] of compared[name]) {
            assert.deepEqual(own, common, name);
            assert.ok(Math.abs(damage - theirs) <= theirs * APART, `${name}: ${damage} for ${theirs}`);
          }
      });
    }

    await t.test('Earthquake weakens on its way as everybody’s does', async () => {
      for (const form of ['regirock', 'registeel', 'regigigas']) {
        const [common, own] = await page.evaluate(`(${quakes})(${JSON.stringify(form)}, 190)`);
        assert.ok(common > 0 && Math.abs(own - common) <= common * APART, `${form}: ${own} for ${common}`);
      }
    });

    await t.test('a skin has them too; what was not chosen stays as it was', async () => {
      assert.deepEqual(await page.evaluate(`(${isCommon})("regirockaltcolor", ["Stone Edge", "Hyper Beam", "Shock Wave"])`), [
        false,
        true,
        true,
      ]);
      assert.deepEqual(await page.evaluate(`(${isCommon})("regice", ["Thunderbolt", "Ice Beam", "Zap Cannon"])`), [false, true, true]);
      assert.deepEqual(await page.evaluate(`(${isCommon})("regigigas", ["Heavy Slam", "Protect", "Drain Punch"])`), [false, true, true]);
    });
  } finally {
    await chrome.close();
    server.stop();
  }
});
