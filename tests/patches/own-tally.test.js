// What each Pokémon did is counted on the fighter itself (engine patch 133-own-tally), in the engine, in headless Chrome: two of a species
// have their own numbers, and the numbers of all are the engine's own, which it counts by name; the knock-outs of a Free-for-all count too.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

// Runs inside the page (sent as source text): every trainer has the same two species, one of them a regional form
async function fightItself(ffa) {
  const engine = await import('/engine.bundle.js'),
    { INFO } = await import('/shared/roster.js'),
    mons = ['pikachu', 'raichuAlola'],
    team = (name, trainer) => ({
      name,
      trainer,
      mons,
      moves: mons.map((key) => INFO[key].defaults),
      monBoons: mons.map(() => []),
      gimmick: null,
      gimmicks: [],
      bot: true,
      level: 3,
      ...(ffa && { ffa }),
    }),
    teams = [team('A', 'red'), team('B', 'blue'), ...(ffa ? [team('C', 'red'), team('D', 'blue')] : [])],
    battle = engine.createBattle(await engine.loadRankedAssets(engine.battleKeys(teams)), 7, teams, engine.ARENAS[0].key);
  for (let step = 0; !battle.done && step < 60_000; step++) engine.stepRanked(battle, []);
  return {
    done: battle.done,
    teams: (ffa ? battle.rk.players.map((player) => player.list) : battle.teams.map((one) => one.mons)).map((mons) =>
      mons.map((mon) => ({ name: mon.name, fainted: mon.fainted, ...mon.pbTally })),
    ),
    byName: battle.monStats,
  };
}

test('two of a species, and a regional form, are counted each on its own', { timeout: 120_000 }, async () => {
  const server = await startTestServer();
  const chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(server.url);
    const { done, teams, byName } = await page.evaluate(`(${fightItself})(false)`);
    assert.ok(done, 'the battle has an end');
    for (const [side, team] of teams.entries()) {
      const sum = (mons, what) => mons.reduce((total, mon) => total + mon[what], 0);
      assert.ok(sum(team, 'dealt') > 0, `team ${side} did some damage`);
      assert.strictEqual(sum(team, 'kos'), sum(teams[1 - side], 'faints'), 'who goes down was brought down by the other team');
      for (const mon of team) assert.strictEqual(mon.faints, mon.fainted ? 1 : 0, `${mon.name} of team ${side}`);
    }
    for (const [name, counted] of Object.entries(byName))
      for (const what of ['dealt', 'taken', 'kos', 'faints']) {
        const own = teams.flat().filter((mon) => mon.name === name);
        assert.strictEqual(Math.round(own.reduce((total, mon) => total + mon[what], 0)), Math.round(counted[what]), `${name}: ${what}`);
      }

    const many = await page.evaluate(`(${fightItself})(true)`);
    assert.ok(many.done && many.teams.length === 4, 'the Free-for-all has an end');
    for (const mon of many.teams.flat()) assert.strictEqual(mon.faints, mon.fainted ? 1 : 0, `${mon.name} in the Free-for-all`);
    const kos = many.teams.flat().reduce((total, mon) => total + mon.kos, 0);
    assert.ok(kos > 0 && kos <= many.teams.flat().filter((mon) => mon.fainted).length, `${kos} knock-outs in the Free-for-all`);
    assert.deepStrictEqual(page.pageErrors, []);
  } finally {
    await chrome.close();
    server.stop();
  }
});
