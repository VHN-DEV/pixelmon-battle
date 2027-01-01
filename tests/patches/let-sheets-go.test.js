// The sheets of Pokémon no battle needs any more are let go of (engine patch 130-let-sheets-go), in the engine, in headless Chrome.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

// Runs inside the page (sent as source text): three battles' teams loaded one after the other, as the page does it
async function loadBattles() {
  const engine = await import('/engine.bundle.js'),
    { INFO } = await import('/shared/roster.js'),
    team = (mons, shiny) => ({
      name: 'A',
      trainer: 'red',
      mons,
      shiny,
      moves: mons.map((key) => INFO[key].defaults),
      monBoons: mons.map(() => []),
      gimmick: null,
      gimmicks: [],
    }),
    dexOf = (key) => INFO[key].dex,
    seen = [];
  let assets;
  for (const [mons, shiny] of [
    [['dugtrio', 'slowbro'], []],
    [
      ['slowbro', 'pikachu'],
      [true, false],
    ],
    [['pikachu', 'dugtrio'], []],
  ]) {
    assets = await engine.loadRankedAssets(engine.battleKeys([team(mons, shiny)]));
    engine.letSheetsGo();
    const has = (sheets = {}) => ['dugtrio', 'slowbro', 'pikachu'].filter((key) => sheets[dexOf(key)]);
    seen.push({
      plain: has(assets.species),
      shiny: has(assets.shiny),
      isWhole: mons.every((key, i) => (shiny[i] ? assets.shiny : assets.species)[dexOf(key)].anims.Idle.sheet.width > 0),
    });
  }
  return seen;
}

test('only the sheets of the battle being set up stay, and one let go of is loaded again', async () => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(server.url + '/manifest.json');
    assert.deepEqual(await page.evaluate(`(${loadBattles})()`), [
      { plain: ['dugtrio', 'slowbro'], shiny: [], isWhole: true },
      { plain: ['pikachu'], shiny: ['slowbro'], isWhole: true },
      { plain: ['dugtrio', 'pikachu'], shiny: [], isWhole: true },
    ]);
  } finally {
    await chrome.close();
    server.stop();
  }
});
