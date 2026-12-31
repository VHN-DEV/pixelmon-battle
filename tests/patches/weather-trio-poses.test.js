// The poses from Jhony Ryu's sheets in the engine (engine patch 90-weather-trio-poses), in headless Chrome: Primal Groudon and Primal Kyogre
// play their moves in them and hit as hard as before; every move ends and leaves them as they were, also when it is broken off midway;
// and Groudon, that has the same moves but not the poses, plays them as the engine does.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const sheets = require('../../public/adventure/anims.json');
const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/90-weather-trio-poses/acted-looks.js'), 'utf8');
const [GROUDON, KYOGRE] = new Function('PB_OWN_LOOKS', 'pbPkActing', 'pbBzHasPoses', `${source}; return [PB_WT_GROUDON_ACTS, PB_WT_KYOGRE_ACTS];`)({}, () => {}, () => {});
const PRIMALS = { groudonprimal: [GROUDON, sheets['0383-0001s'].anims], kyogreprimal: [KYOGRE, sheets['0382-0001s'].anims] };

test('the parts of poses that act out a move are there', () => {
  for (const [acts, anims] of Object.values(PRIMALS))
    for (const [name, own] of Object.entries(acts))
      for (const act of (Array.isArray(own) ? own : Object.values(own).flat()).filter(Boolean)) {
        assert.ok(0 in act, `${name}: something to do from the start`);
        for (const [pose, first, last] of Object.values(act)) assert.ok(first <= last && last < anims[pose]?.durations.length, `${name}: ${pose} ${first}-${last}`);
      }
});

test('their moves in these poses', { timeout: 600000 }, async (t) => {
  const server = await startTestServer(), chrome = await launchChrome();
  const duels = async (...mons) => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(${JSON.stringify(mons)}, ["slowbro"])`);
    return page;
  };
  try {
    await t.test('each is played to its end in them, and leaves the Pokémon as it was', async () => {
      const parts = Object.entries(PRIMALS).flatMap(([form, [acts, anims]]) => [0, 1].map((part) => ({ form, anims, names: Object.keys(acts).filter((_, n) => n % 2 === part) })));
      await Promise.all(parts.map(async ({ form, anims, names }) => {
        const page = await duels(form), { missing, moves } = (await page.evaluate(`(${playAll})(["${form}"], ["${form}"], ${JSON.stringify(names)})`))[form];
        assert.deepEqual(page.pageErrors, []);
        assert.deepEqual(missing, [], 'it can learn them all');
        for (const [name, { ended, state, left, poses, now, then }] of Object.entries(moves)) {
          assert.ok(ended, `${form}, ${name} ends`);
          assert.deepEqual(state, { ...CLEAN, melee: name === 'Fire Punch' }, `${form}, ${name} leaves it as it was`); // (the engine's own Fire Punch leaves that on)
          for (const broken of left) assert.deepEqual(broken, CLEAN, `${form}, ${name}, broken off, leaves it as it was`);
          assert.ok(poses.some((pose) => pose in anims), `${form}, ${name}: ${poses}`);
          assert.deepEqual(now, then, `${name} keeps its type, category, power and cooldown`);
        }
      }));
    });

    await t.test('they do what they did', async () => {
      const pairs = { groudonprimal: ['Precipice Blades', 'Earthquake', 'Metal Claw', 'Flamethrower'], kyogreprimal: ['Origin Pulse', 'Water Spout', 'Liquidation', 'Body Slam'] };
      await Promise.all(Object.entries(pairs).map(async ([form, names]) => {
        const page = await duels(form);
        for (const [name, runs] of Object.entries(await page.evaluate(`(${compareLooks})("${form}", ${JSON.stringify(names)})`)))
          for (const [engine, own] of runs) assert.deepEqual(own, engine, `${form}, ${name}`);
      }));
    });

    await t.test("they are there too for the engine's own Primal Reversion, in a battle without a Pokémon of species.json", async () => {
      const page = await chrome.newPage();
      await page.goto(`${server.url}/manifest.json`);
      const poses = await page.evaluate(`import('/engine.bundle.js').then(async ({ loadRankedAssets, battleKeys }) => {
        const { species } = await loadRankedAssets(battleKeys([{ mons: ['groudon', 'kyogre'] }]));
        return ['0383p', '0382p'].map((dex) => Object.keys(species[dex].anims));
      })`);
      for (const [n, dex] of ['0383-0001s', '0382-0001s'].entries())
        for (const pose in sheets[dex].anims) assert.ok(poses[n].includes(pose), `${dex}: ${pose}`);
    });

    await t.test('Groudon goes on as before', async () => {
      const page = await duels('groudon'), { moves } = (await page.evaluate(`(${playAll})(["groudon"], [], ["Earthquake", "Metal Claw", "Flamethrower"])`)).groudon;
      for (const [name, { ended, state, poses }] of Object.entries(moves)) {
        assert.ok(ended && poses.length && poses.every((pose) => !(pose in sheets['0383-0001s'].anims)), `${name}: ${poses}`);
        assert.deepEqual(state, CLEAN, name);
      }
    });
  } finally {
    chrome.close();
    server.stop();
  }
});
