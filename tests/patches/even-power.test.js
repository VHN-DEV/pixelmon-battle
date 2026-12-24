// Moves deal the damage their power says (engine patch 67-even-power): the kinds of a move that fell short or went over do as much as a
// kind that was right. Each is used once by the same Pokémon on a foe that stands still, in the engine, in headless Chrome.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');
const { setUpDuels } = require('../browser/duels');

// [a kind that was right, the kinds patch 67 corrects]; the foe is a Water type, on which Freeze-Dry is super effective
const ALIKE = [
  ['articunoRG:Freeze-Dry', 'glalieNM:Freeze-Dry', 'laprasW1:Freeze-Dry', 'ninetalesAW1:Freeze-Dry'],
  ['manectricW1:Overheat', 'charizardM8:Overheat', 'torkoal:Overheat', 'ironMoth:Overheat'],
  ['dewgong:Drill Run', 'skarmoryM8ST:Drill Run'],
  ['suicune:Extrasensory', 'raikou:Extrasensory'],
];
const TOLERANCE = 0.05; // (each blow is rounded by itself)

// Runs inside the page (sent as source text): the damage of each kind, and the power of each blow of Graveler's and Golem's Rollout.
function measureInPage(alike) {
  const { engine, duel, play } = window;
  const use = (id) => {
    const set = duel('mew', id, { chance: true }),
      hit = set.b.hit,
      powers = [];
    set.b.applyStatus = () => false; // (a burn would hurt as well)
    set.b.hit = (user, foe, move, options) => {
      if (user === set.user && !options?.dry14) powers.push(move.power);
      return hit(user, foe, move, options);
    };
    return { damage: play(set, engine.moveObj(id)).damage, powers };
  };
  return {
    damage: alike.map((ids) => ids.map((id) => use(id).damage)),
    rollouts: ['golemAG:Rollout', 'graveler:Rollout'].map((id) => use(id).powers),
  };
}

test('moves deal the damage their power says', { timeout: 5 * 60_000 }, async (t) => {
  const server = await startTestServer();
  t.after(() => server.stop());
  const chrome = await launchChrome();
  t.after(() => chrome.close());
  const page = await chrome.newPage();
  await page.goto(`${server.url}/manifest.json`);
  await page.evaluate(`(${setUpDuels})(["mew"], ["slowbro"])`);
  const { damage, rollouts } = await page.evaluate(`(${measureInPage})(${JSON.stringify(ALIKE)})`);

  ALIKE.forEach(([right, ...others], n) => {
    const [expected, ...actual] = damage[n];
    assert.ok(expected > 0, `${right} hits`);
    others.forEach((id, i) => {
      const ratio = actual[i] / expected;
      assert.ok(Math.abs(ratio - 1) <= TOLERANCE, `${id} deals ${actual[i]}, ${right} ${expected} (${ratio.toFixed(2)} times)`);
    });
  });
  assert.deepStrictEqual(
    rollouts,
    [
      [30, 50, 70, 90, 120],
      [30, 50, 70, 90, 120],
    ],
    'both Rollouts climb alike',
  );
  assert.deepStrictEqual(page.pageErrors, []);
});
