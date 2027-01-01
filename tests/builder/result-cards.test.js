// The cards of the best Pokémon after a battle (main.js awardCard), in headless Chrome: they show the animated picture that the cards at its
// start do, in the skin worn, not the figure it fights as.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

// Runs inside the page (sent as source text): Mewtwo in its cloak wins a 1v1; the file each award card shows, once it is loaded
async function winInPage() {
  const until = async (ready) => {
    for (let waitedMs = 0; waitedMs < 60_000; waitedMs += 50) {
      const value = ready();
      if (value) return value;
      await new Promise((done) => setTimeout(done, 50));
    }
    throw new Error(`timed out: ${ready}`);
  };
  const $ = (id) => document.getElementById(id);

  await until(() => document.querySelector('#roster .card'));
  [...document.querySelectorAll('#formats button')].find((b) => b.textContent.trim() === '1v1').click();
  $('search').value = 'mewtwo';
  $('search').dispatchEvent(new Event('input'));
  document.querySelector('#roster .card').click();
  document.querySelector('#team li button').click();
  document.querySelector('[data-f=tab-skins]').click();
  document.querySelector('[data-f=art-mewtwocloak]').click();
  dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

  await until(() => !$('findBtn').disabled);
  $('findBtn').click();
  const wheel = await until(() => $('mapWheel'));
  await until(() => (wheel.click(), $('mapIntro')));
  document.querySelector('#mapIntro button.primary').click();
  const game = await until(() => window.__game);
  const { stepRanked } = await import('/engine.bundle.js');
  const [mine, foe] = game.b.teams.map((team) => team.mons[0]);
  // both strike by the test's hand: who the foe is, is drawn, and some would do nothing to each other
  const splash = { name: 'Splash', type: 'water', cat: 'spec', power: 40 };
  for (let step = 0; !game.b.done && step < 20_000; step++) {
    mine.hp = mine.maxHp;
    foe.hp = mine.pbTally.dealt > 0 && foe.pbTally.dealt > 0 ? Math.min(foe.hp, 1) : foe.maxHp;
    if (game.b.phase === 'fight') {
      game.b.hit(foe, mine, splash, { frac: 1, kb: 0, kbAng: 0 });
      game.b.hit(mine, foe, splash, { frac: 1, kb: 0, kbAng: 0 });
    }
    stepRanked(game.b, []);
  }
  game.post = 151; // (the result, at once)
  return until(() => {
    const cards = [...document.querySelectorAll('#stats .mvp')];
    const pictures = cards.map((card) => card.querySelector('img'));
    return cards.length && pictures.every((img) => img?.naturalWidth) && pictures.map((img) => new URL(img.src).pathname);
  });
}

test('the award cards after a battle show animated pictures', { timeout: 180_000 }, async () => {
  const server = await startTestServer();
  const chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/?debug=1`);
    const shown = await page.evaluate(`(${winInPage})()`);
    assert.strictEqual(shown.length, 3, 'yours, then MVP and SVP');
    assert.strictEqual(shown.filter((file) => file === '/assets/cards/0150-0007.gif').length, 2, `Mewtwo in its cloak: ${shown}`);
    for (const file of shown) assert.match(file, /^\/assets\/cards\//);
    assert.deepStrictEqual(page.pageErrors, []);
  } finally {
    await chrome.close();
    server.stop();
  }
});
