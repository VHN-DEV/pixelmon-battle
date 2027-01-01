// The storms of Tornadus, Landorus and Enamorus and Nature's Madness of the four Tapu (engine patch 07-legend-moves: storm-moves.js,
// guardian-moves.js), in the engine, in headless Chrome: they end and leave nothing behind, also broken off; a storm strikes four times, the
// small and the giant, from near and far, every foe in it, and may lower a stat or burn; Nature's Madness takes half of the HP left.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const OWNERS = {
  'Bleakwind Storm': ['tornadus', 'tornadustherian'],
  'Sandsear Storm': ['landorus', 'landorustherian'],
  'Springtide Storm': ['enamorus', 'enamorustherian'],
  "Nature's Madness": ['tapukoko', 'tapulele', 'tapubulu', 'tapufini'],
};
const idOf = (name) => `pbLegendMoves:${name}`;

// Runs inside the page (sent as source text): `id` used once by `mon` on `foe`; `chance`: whether what has a chance comes about.
function useInPage({ mon, id, foe: foeKey = 'slowbro', apart = 120, chance = true, leaps = 0, guards = false, hp = 1e5 }) {
  const { b, user, foe, moves } = window.duel(mon, id, { foes: [foeKey], chance });
  Object.assign(foe, { maxHp: 1e5, hp });
  Object.assign(user, { x: foe.x - apart, y: foe.y });
  const blows = [],
    own = b.hit;
  b.hit = function (...a) {
    const dealt = own.apply(this, a);
    if (dealt) blows.push(a[2].name);
    return dealt;
  };
  window.start(b, user, foe, moves[0]);
  for (let tick = 0; user.action && tick < 400; tick++) {
    if (tick === 48) foe.y += leaps; // (the field is open by then)
    if (guards) foe.guarding = true;
    b.step();
  }
  return { blows: blows.length, damage: hp - foe.hp, stages: { ...foe.stages }, status: foe.status?.type ?? foe.status ?? null };
}

test("the storms of the Forces of Nature and Nature's Madness", { timeout: 300000 }, async (t) => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  const duels = async (mons, foes) => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(${JSON.stringify(mons)}, ${JSON.stringify(foes)})`);
    return page;
  };
  const useOn = (page, how) => page.evaluate(`(${useInPage})(${JSON.stringify(how)})`);
  try {
    await t.test('they end, leave their user as it was, also broken off, and are what the card says', () => {
      const playAllOf = async ([name, forms]) => {
        const page = await duels(forms, ['slowbro']),
          results = await page.evaluate(`(${playAll})(${JSON.stringify(forms)}, ["${forms[0]}"], ${JSON.stringify([name])})`);
        for (const form of forms) {
          assert.deepEqual(results[form].missing, []);
          const { ended, state, left, damage, now, told } = results[form].moves[name];
          assert.ok(ended && damage > 0, `${form}: ${name}`);
          for (const after of [state, ...left]) assert.deepEqual(after, CLEAN, `${form}: ${name}`);
          assert.deepEqual(told, now);
        }
        assert.deepEqual(page.pageErrors, []);
      };
      return Promise.all(Object.entries(OWNERS).map(playAllOf));
    });

    await t.test('a storm strikes four times, the small and the giant, from near and far', async () => {
      const page = await duels(['tornadus'], ['ribombee', 'wailord']);
      for (const foe of ['ribombee', 'wailord'])
        for (const apart of [60, 175])
          assert.equal((await useOn(page, { mon: 'tornadus', id: idOf('Bleakwind Storm'), foe, apart })).blows, 4, `${foe} at ${apart} px`);
      assert.deepEqual(page.pageErrors, []);
    });

    await t.test('the last blow may lower the Speed, burn, or lower the Attack', async () => {
      const after = async (mon, name, chance) => useOn(await duels([mon], ['slowbro']), { mon, id: idOf(name), chance });
      assert.equal((await after('tornadus', 'Bleakwind Storm', true)).stages.spe, -1);
      assert.equal((await after('enamorus', 'Springtide Storm', true)).stages.atk, -1);
      assert.match(JSON.stringify((await after('landorus', 'Sandsear Storm', true)).status), /brn/);
      assert.ok(!(await after('tornadus', 'Bleakwind Storm', false)).stages.spe);
    });

    await t.test(
      "Nature's Madness takes half of the HP left, a good third of that through a Guard, and misses one that leaps away",
      async () => {
        const page = await duels(['tapukoko'], ['slowbro']),
          madness = (how) => useOn(page, { mon: 'tapukoko', id: idOf("Nature's Madness"), ...how });
        assert.equal((await madness({})).damage, 50000);
        assert.equal((await madness({ hp: 3001 })).damage, 1500);
        assert.equal((await madness({ guards: true })).damage, 17500);
        assert.equal((await madness({ leaps: 110 })).damage, 0);
        assert.deepEqual(page.pageErrors, []);
      },
    );
  } finally {
    await chrome.close();
    server.stop();
  }
});
