// Skins turn into what their Pokémon turns into, in headless Chrome: they go into the battle as they are, with nothing to pick before it.
// One that has a Mega Evolution of its own (Shadow Mewtwo: Shadow Mega Mewtwo X and Y) takes that, any other the plain Pokémon's.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

// Runs inside the page (sent as source text): `name` in the look of `skin` goes into a 1v1 and turns into `form`; its dex before and after.
async function evolveInPage(name, skin, form) {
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
  $('search').value = name;
  $('search').dispatchEvent(new Event('input'));
  document.querySelector('#roster .card').click();
  document.querySelector('#team li button').click();
  document.querySelector('[data-f=tab-skins]').click();
  document.querySelector(`[data-f=art-${skin}]`).click();
  dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

  await until(() => !$('findBtn').disabled);
  $('findBtn').click();
  const wheel = await until(() => $('mapWheel'));
  await until(() => (wheel.click(), $('mapIntro')));
  document.querySelector('#mapIntro button.primary').click();
  const { b } = await until(() => window.__game);
  const mon = b.teams[0].mons[0],
    dexes = [mon.spec.dex];
  const { stepRanked } = await import('/engine.bundle.js');
  while (b.phase !== 'fight') stepRanked(b, []); // (the entry, at once)
  for (const f of b.fighters) f.maxHp = f.hp = 1e6;
  $('megaBtn').click(); // (one form: at once; more: on cards)
  [...document.querySelectorAll('#pick .pcard')].find((card) => card.querySelector('b').textContent === form)?.click();
  dexes.push(await until(() => mon.spec.dex !== dexes[0] && mon.spec.dex));
  return dexes;
}

test("a skin goes into the battle as it is and turns into its own Mega, else its Pokémon's", { timeout: 420_000 }, async () => {
  const server = await startTestServer();
  const chrome = await launchChrome();
  const evolve = async (...asked) => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/?debug=1`);
    const dexes = await page.evaluate(`(${evolveInPage})(${asked.map((value) => JSON.stringify(value)).join()})`);
    assert.deepStrictEqual(page.pageErrors, []);
    await page.close();
    return dexes;
  };
  try {
    const [shadowX, shadowY, armored] = await Promise.all([
      evolve('mewtwo', 'mewtwoshadow', 'Mega Mewtwo X'),
      evolve('mewtwo', 'mewtwoshadow', 'Mega Mewtwo Y'),
      evolve('mewtwo', 'mewtwoarmored', 'Mega Mewtwo X'),
    ]);
    const [charizard, pikachu, original] = await Promise.all([
      evolve('charizard', 'charizardaltcolor', 'Mega Charizard Y'),
      evolve('pikachu', 'pikachuhoenncap', 'G-Max Pikachu'),
      evolve('magearna', 'magearnaoriginal'),
    ]);
    const [magearna, silver] = await Promise.all([evolve('magearna', 'base'), evolve('magearna', 'magearnasilver')]);
    assert.deepStrictEqual(shadowX, ['0150-0003', '0150-0004']);
    assert.deepStrictEqual(shadowY, ['0150-0003', '0150-0008']);
    assert.deepStrictEqual(armored, ['0150-0006', '0150-0001'], 'no Mega Evolution of its own: the plain one');
    assert.deepStrictEqual(charizard, ['0006-0004', '0006y'], 'a Mega Evolution the engine runs');
    assert.deepStrictEqual(pikachu, ['0025-0009', '0025-0001']);
    assert.deepStrictEqual(original, ['0801-0001', '0801-0003'], 'a Mega Evolution the engine runs, in the colours of the skin');
    assert.deepStrictEqual(magearna, ['0801', '0801-0002'], 'the card: in its real colours, gold and red as a Mega');
    assert.deepStrictEqual(silver, ['0801s', '0801ms'], 'the silver look, which was the card, keeps its silver Mega');
  } finally {
    await chrome.close();
    server.stop();
  }
});
