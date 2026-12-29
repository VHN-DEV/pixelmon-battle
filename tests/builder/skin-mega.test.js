// A skin that has a Mega Evolution of its own (Shadow Mewtwo: Shadow Mega Mewtwo X and Y), in headless Chrome: with a Mega Stone it goes
// into the battle as it is and evolves into its own form; a skin that has none goes in as the plain Pokémon, as before.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

// Runs inside the page (sent as source text): Mewtwo in the look of `skin`, holding `stone`, goes into a 1v1 and Mega Evolves; its dex
// before and after.
async function evolveInPage(skin, stone) {
  const until = async (ready) => {
    for (let waitedMs = 0; waitedMs < 60_000; waitedMs += 50) {
      const value = ready();
      if (value) return value;
      await new Promise((done) => setTimeout(done, 50));
    }
    throw new Error(`timed out: ${ready}`);
  };
  const $ = (id) => document.getElementById(id);
  const press = (selector, text) => [...document.querySelectorAll(selector)].find((b) => b.textContent.trim() === text).click();

  await until(() => document.querySelector('#roster .card'));
  press('#formats button', '1v1');
  $('search').value = 'mewtwo';
  $('search').dispatchEvent(new Event('input'));
  document.querySelector('#roster .card').click();
  document.querySelector('#team li button').click();
  document.querySelector('[data-f=tab-skins]').click();
  document.querySelector(`[data-f=art-${skin}]`).click();
  document.querySelector('[data-f=tab-held]').click();
  press('#detail .heldbtn', stone);
  dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

  await until(() => !$('findBtn').disabled);
  $('findBtn').click();
  const wheel = await until(() => $('mapWheel'));
  await until(() => (wheel.click(), $('mapIntro')));
  document.querySelector('#mapIntro button.primary').click();
  const { b } = await until(() => window.__game);
  const mewtwo = b.teams[0].mons[0], dexes = [mewtwo.spec.dex];
  const { stepRanked } = await import('/engine.bundle.js');
  while (b.phase !== 'fight') stepRanked(b, []); // (the entry, at once)
  for (const f of b.fighters) f.maxHp = f.hp = 1e6;
  $('megaBtn').click();
  // (both its Megas on cards, in its own look: the one its stone was picked for)
  (await until(() => [...document.querySelectorAll('#pick .pcard')].find((card) => card.querySelector('b').textContent.endsWith(stone.at(-1))))).click();
  dexes.push(await until(() => mewtwo.spec.dex !== dexes[0] && mewtwo.spec.dex));
  return dexes;
}

test('a skin with a Mega Evolution of its own keeps its look with a Mega Stone and evolves into it', { timeout: 300_000 }, async () => {
  const server = await startTestServer();
  const chrome = await launchChrome();
  const evolve = async (skin, stone) => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/?debug=1`);
    const dexes = await page.evaluate(`(${evolveInPage})(${JSON.stringify(skin)}, ${JSON.stringify(stone)})`);
    assert.deepStrictEqual(page.pageErrors, []);
    await page.close();
    return dexes;
  };
  try {
    const [shadowX, shadowY, armored] = await Promise.all([
      evolve('mewtwoshadow', 'Mega Stone X'),
      evolve('mewtwoshadow', 'Mega Stone Y'),
      evolve('mewtwoarmored', 'Mega Stone X'),
    ]);
    assert.deepStrictEqual(shadowX, ['0150-0003', '0150-0004']);
    assert.deepStrictEqual(shadowY, ['0150-0003', '0150-0008']);
    assert.deepStrictEqual(armored, ['0150', '0150-0001'], 'no Mega Evolution of its own: the plain one goes in');
  } finally {
    await chrome.close();
    server.stop();
  }
});
