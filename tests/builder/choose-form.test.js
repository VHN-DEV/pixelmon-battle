// The round button that changes form, in headless Chrome: a Pokémon with several forms shows them on cards with their moving pictures
// while the battle waits, and turns into the one picked; Esc closes them with nothing done.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

// Runs inside the page (sent as source text): `name` leads a battle of this format, holding `stone` if it has any, and turns into `form`;
// its cards' names and its dex before and after
async function chooseInPage(format, name, stone, form) {
  const until = async (ready) => {
    for (let waitedMs = 0; waitedMs < 60_000; waitedMs += 20) {
      const value = ready();
      if (value) return value;
      await new Promise((done) => setTimeout(done, 20));
    }
    throw new Error(`timed out: ${ready}`);
  };
  const $ = (id) => document.getElementById(id);
  const pressText = (selector, text) => [...document.querySelectorAll(selector)].find((b) => b.textContent.trim() === text).click();
  await until(() => document.querySelector('#roster .card'));
  pressText('#formats button', format);
  for (const mon of [name, 'Snorlax', 'Lapras', 'Machamp', 'Pikachu', 'Gengar']) {
    if ($('teamStatus').textContent === 'Đội đã sẵn sàng') break; // (a full team)
    $('search').value = mon;
    $('search').dispatchEvent(new Event('input'));
    document.querySelector('#roster .card').click();
  }
  if (stone) {
    document.querySelector('#team li button').click();
    document.querySelector('[data-f=tab-held]').click();
    pressText('#detail .heldbtn', stone);
    dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  }
  await until(() => !$('findBtn').disabled);
  $('findBtn').click();
  const wheel = await until(() => $('mapWheel'));
  await until(() => (wheel.click(), $('mapIntro')));
  document.querySelector('#mapIntro button.primary').click();
  const { b } = await until(() => window.__game);
  const mon = b.fighters[0],
    dexes = [mon.spec.dex];
  const { stepRanked } = await import('/engine.bundle.js');
  while (b.phase !== 'fight') stepRanked(b, []); // (the entry, at once)
  for (const f of b.fighters) f.maxHp = f.hp = 1e6;
  const open = () => until(() => ($('megaBtn').getAttribute('aria-disabled') === 'false' && $('megaBtn').click(), $('pick')));
  const box = (await open()).getBoundingClientRect(),
    cards = [...document.querySelectorAll('#pick .pcard')],
    names = cards.map((card) => card.querySelector('b').textContent),
    fit = cards.every((card) => {
      const r = card.getBoundingClientRect();
      return r.left >= 0 && r.right <= box.right && r.bottom <= box.bottom;
    });
  const { tick } = b;
  await new Promise((done) => setTimeout(done, 300));
  const waited = b.tick === tick;
  cards[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  const closed = !$('pick') && mon.spec.dex === dexes[0];
  await open();
  [...document.querySelectorAll('#pick .pcard')].find((card) => card.querySelector('b').textContent === form).click();
  dexes.push(await until(() => mon.spec.dex !== dexes[0] && mon.spec.dex));
  return { names, fit, waited, closed, dexes };
}

test('a press shows the forms on cards, and the one picked is the one taken', { timeout: 300_000 }, async () => {
  const server = await startTestServer();
  const chrome = await launchChrome();
  const choose = async (...args) => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/?debug=1`);
    const result = await page.evaluate(`(${chooseInPage})(${args.map((arg) => JSON.stringify(arg)).join()})`);
    assert.deepStrictEqual(page.pageErrors, []);
    await page.close();
    return result;
  };
  const CHARIZARD = ['Mega Charizard X', 'Mega Charizard Y', 'G-Max Charizard'];
  try {
    const [other, band, plate, fused] = await Promise.all([
      choose('1v1', 'Charizard', 'Mega Stone X', 'Mega Charizard Y'),
      choose('Doubles', 'Charizard', 'Mega Stone X', 'G-Max Charizard'),
      choose('1v1', 'Arceus', null, 'Fire'),
      choose('1v1', 'Kyurem', null, 'White'),
    ]);
    for (const { fit, waited, closed } of [other, band, plate, fused]) assert.deepStrictEqual([fit, waited, closed], [true, true, true]);
    assert.deepStrictEqual([other.names, other.dexes], [CHARIZARD, ['0006', '0006y']]);
    assert.deepStrictEqual([band.names, band.dexes], [CHARIZARD, ['0006', '0006g']]);
    assert.strictEqual(plate.names.length, 17);
    assert.strictEqual(plate.dexes[0], '0493');
    assert.notStrictEqual(plate.dexes[1], '0493');
    assert.deepStrictEqual(fused.names, ['Black', 'White']);
  } finally {
    await chrome.close();
    server.stop();
  }
});
