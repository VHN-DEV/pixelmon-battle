// The builder's battle settings, in headless Chrome: every battle has ENERGY and bots at their best, with no switch for either; "Góc nhìn"
// has 2.5D (the arena in depth, every Pokémon a flat card, as in the Adventure), a team with a Pokémon that has no 3D model too.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

// Runs inside the page (sent as source text): the Pokémon goes into a 1v1 in 2.5D, then the view's button is pressed as often as it has views.
async function fightInPage(pokemon) {
  const until = async (ready) => {
    for (let waitedMs = 0; waitedMs < 90_000; waitedMs += 50) {
      const value = ready();
      if (value) return value;
      await new Promise((done) => setTimeout(done, 50));
    }
    throw new Error(`timed out: ${ready}`);
  };
  const $ = (id) => document.getElementById(id);
  const press = (selector, text) => [...document.querySelectorAll(selector)].find((b) => b.textContent === text).click();
  await until(() => document.querySelector('#roster .card'));
  press('#formats button', '1v1');
  press('#views button', '2.5D');
  $('search').value = pokemon;
  $('search').dispatchEvent(new Event('input'));
  document.querySelector('#roster .card').click();
  const settings = [...document.querySelectorAll('.setuprow:not([hidden]) .setcap')].map((caption) => caption.textContent);
  await until(() => !$('findBtn').disabled);
  $('findBtn').click();
  const wheel = await until(() => $('mapWheel'));
  await until(() => (wheel.click(), $('mapIntro')));
  document.querySelector('#mapIntro button.primary').click();
  const game = await until(() => window.__game);
  const { b, teams } = game;
  const views = [];
  do {
    const shown = $('viewBtn').textContent;
    if (shown !== '2D') await until(() => game.in3d);
    await game.render.warmed?.(); // (three.js reports an error when a view goes while its materials are still being made)
    views.push(shown);
    if (shown === '2.5D') await until(() => b.pbIs3DView === 'cards');
    $('viewBtn').click();
  } while ($('viewBtn').textContent !== views[0]);
  return { settings, views, energy: b.pbUsesEnergy, botLevel: teams[1].level };
}

test('a battle in 2.5D, with energy and the bot at its best', { timeout: 300_000 }, async () => {
  const server = await startTestServer();
  const chrome = await launchChrome();
  const fight = async (pokemon) => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/?debug=1`);
    const result = await page.evaluate(`(${fightInPage})('${pokemon}')`);
    assert.deepStrictEqual(page.pageErrors, []);
    await page.close();
    return result;
  };
  try {
    const [withModel, without] = await Promise.all([fight('charizard'), fight('fearow')]);
    assert.deepStrictEqual(withModel.settings, ['Đội đối thủ', 'Góc nhìn', 'Vật phẩm bổ trợ', 'Chiêu ngẫu nhiên', 'Nhạc trận']);
    assert.deepStrictEqual([withModel.energy, withModel.botLevel], [true, 5]);
    assert.strictEqual(withModel.views[0], '2.5D');
    assert.deepStrictEqual(without.views, ['2.5D', '2D']);
  } finally {
    await chrome.close();
    server.stop();
  }
});
