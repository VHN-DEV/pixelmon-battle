// Magma Storm (Heatran) and Lunar Blessing (Cresselia), engine patch 07-legend-moves (sinnoh-moves.js), in the engine, in headless Chrome:
// the storm strikes and holds from near and far, the small and the giant, and blows past one that leaps aside; the blessing gives back a
// quarter of its HP to its user and its partner and cures them, four times a battle; both end and leave nothing behind.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const STORM = 'pbLegendMoves:Magma Storm',
  BLESSING = 'pbLegendMoves:Lunar Blessing';

// Runs inside the page (sent as source text): the storm on one that leaps aside as it bursts out.
function leapInPage(storm) {
  const { b, user, foe, moves } = window.duel('heatran', storm, { chance: false });
  Object.assign(foe, { maxHp: 1e5, hp: 1e5 });
  Object.assign(user, { x: foe.x - 150, y: foe.y });
  window.start(b, user, foe, moves[0]);
  for (let tick = 0; user.action && tick < 300; tick++) {
    if (tick === 38) foe.y += 110;
    b.step();
  }
  return { damage: 1e5 - foe.hp, trapped: !!foe.trap31, whirls: b.visuals.filter((visual) => /drawFunnel/.test(visual.draw)).length };
}

// Runs inside the page (sent as source text): the blessing on a poisoned user and a sleeping partner, and how often it may be used.
function blessInPage(blessing) {
  const { b, user, foe, moves } = window.duel('cresselia', blessing, { foes: ['slowbro'], chance: false });
  const hurt = (f, status) => {
    f.hp = Math.round(f.maxHp / 2);
    b.applyStatus(b, f, status);
  };
  const bless = () => {
    window.start(b, user, foe, moves[0]);
    for (let tick = 0; user.action && tick < 300; tick++) b.step();
  };
  const gain = (f) => +((f.hp - Math.round(f.maxHp / 2)) / f.maxHp).toFixed(2);
  const result = { worthUnhurt: moves[0].utility(user, foe, 100) };
  foe.side = user.side; // (it fights beside it now)
  hurt(user, 'psn');
  hurt(foe, 'slp');
  const ill = [user, foe].map((f) => !!f.status);
  result.worthHurt = moves[0].utility(user, foe, 100);
  bless();
  Object.assign(result, { ill, gained: [user, foe].map(gain), well: [user, foe].every((f) => !f.status) });
  foe.side = 1 - user.side;
  hurt(foe, 'psn');
  const hp = foe.hp;
  user.hp = user.maxHp - 1;
  bless();
  return { ...result, full: user.hp === user.maxHp, foeCured: !foe.status, foeGained: foe.hp > hp };
}

// Runs inside the page (sent as source text): after how many uses the ranked rules lock the blessing.
function countInPage(blessing) {
  const { b, user, moves } = window.duel('cresselia', blessing, { chance: false });
  for (let uses = 1; uses <= 8; uses++) {
    user.lastUsed[moves[0].name] = b.tick;
    for (let i = 0; i < 3; i++) window.engine.stepRanked(b, []);
    if (user.lastUsed[moves[0].name] >= 1e9) return uses;
  }
  return null;
}

test('the signature moves of Heatran and Cresselia', { timeout: 300000 }, async (t) => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  const duels = async (mons, foes) => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(${JSON.stringify(mons)}, ${JSON.stringify(foes)})`);
    return page;
  };
  try {
    await t.test('they end, leave their user as it was, also broken off, and are what the card says', () =>
      Promise.all(
        [
          [['heatran', 'heatranmega'], 'Magma Storm'],
          [['cresselia'], 'Lunar Blessing'],
        ].map(async ([forms, name]) => {
          const page = await duels(forms, ['slowbro']),
            results = await page.evaluate(`(${playAll})(${JSON.stringify(forms)}, ["${forms[0]}"], ["${name}"])`);
          for (const form of forms) {
            assert.deepEqual(results[form].missing, []);
            const { ended, state, left, damage, trapped, now, told } = results[form].moves[name];
            assert.ok(ended, form);
            assert.deepEqual([damage > 0, trapped], name === 'Magma Storm' ? [true, true] : [false, false], form);
            for (const after of [state, ...left]) assert.deepEqual(after, CLEAN, form);
            assert.deepEqual(told, now);
          }
          assert.deepEqual(page.pageErrors, []);
        }),
      ),
    );

    await t.test('the storm strikes and holds the small and the giant, from near and far', async () => {
      const foes = ['ribombee', 'wailord'],
        page = await duels(['heatran'], foes);
      for (const foe of foes)
        for (const apart of [60, 175]) {
          const { damage, trapped } = await page.evaluate(
            `(() => { const set = window.duel('heatran', '${STORM}', { foes: ['${foe}'], chance: false }); return window.play(set, set.moves[0], { apart: ${apart} }); })()`,
          );
          assert.ok(damage > 0 && trapped, `${foe} at ${apart} px`);
        }
      assert.deepEqual(page.pageErrors, []);
    });

    await t.test('it blows past one that has leapt aside', async () => {
      const page = await duels(['heatran'], ['slowbro']);
      assert.deepEqual(await page.evaluate(`(${leapInPage})("${STORM}")`), { damage: 0, trapped: false, whirls: 0 });
      assert.deepEqual(page.pageErrors, []);
    });

    await t.test('the blessing heals and cures its user and its partner, no foe', async () => {
      const page = await duels(['cresselia'], ['slowbro']),
        { worthUnhurt, worthHurt, ...result } = await page.evaluate(`(${blessInPage})("${BLESSING}")`);
      assert.equal(worthUnhurt, 0);
      assert.ok(worthHurt > 100);
      assert.deepEqual(result, { ill: [true, true], gained: [0.25, 0.25], well: true, full: true, foeCured: false, foeGained: false });
      assert.equal(await page.evaluate(`(${countInPage})("${BLESSING}")`), 4);
      assert.deepEqual(page.pageErrors, []);
    });
  } finally {
    await chrome.close();
    server.stop();
  }
});
