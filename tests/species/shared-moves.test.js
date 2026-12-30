// A move of our own (its id begins with pb) is drawn in the poses of the Pokémon it was made for. Whoever else has it in its pool must be
// able to do it too, in poses of its own: Seviper, given Scolipede's Poison Tail, once broke every battle off with an error. Each of them
// does each such move once in the engine, unlucky and lucky in every throw of the dice, in headless Chrome.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');
const { setUpDuels } = require('../browser/duels');

const species = { ...require('../../public/adventure/species.json') };
for (const entry of require('../../public/roster.json')) species[entry.key] = entry; // (the roster's own entry wins, as in the builder)

/** [Pokémon, move id][] of the moves of our own that more than one species has. */
function sharedMoves() {
  const holders = new Map();
  for (const { key, num, pool = [], skinOf } of Object.values(species))
    for (const { id } of skinOf ? [] : pool) if (id.startsWith('pb')) holders.set(id, [...(holders.get(id) || []), { key, num }]);
  return [...holders]
    .filter(([, all]) => new Set(all.map(({ num }) => num)).size > 1)
    .flatMap(([id, all]) => all.map(({ key }) => [key, id]));
}

/** Runs in the page. @returns {string[]} what went wrong */
function doEach(pairs) {
  const wrong = [];
  for (const [key, id] of pairs)
    for (const chance of [false, true]) {
      try {
        const set = window.duel(key, id, { chance });
        if (!window.play(set, set.moves[0]).ended) wrong.push(`${key}, ${id}: never ends`);
      } catch (error) {
        wrong.push(`${key}, ${id}: ${error.message}`);
      }
    }
  return wrong;
}

test('whoever has a move of our own can do it', { timeout: 5 * 60_000 }, async () => {
  const pairs = sharedMoves();
  assert.ok(pairs.length > 20, 'there are such moves');
  const server = await startTestServer(),
    chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/`);
    await page.evaluate(`(${setUpDuels})(${JSON.stringify([...new Set(pairs.map(([key]) => key))])}, ["slowbro"])`);
    const wrong = [];
    for (let from = 0; from < pairs.length; from += 10)
      wrong.push(...(await page.evaluate(`(${doEach})(${JSON.stringify(pairs.slice(from, from + 10))})`)));
    assert.deepStrictEqual(wrong, []);
    assert.deepStrictEqual(page.pageErrors, []);
  } finally {
    await chrome.close();
    server.stop();
  }
});
