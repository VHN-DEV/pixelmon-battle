// The round button that changes form, in headless Chrome: a Pokémon with several forms shows them on cards with their moving pictures
// and the stats they change, while the battle waits, and turns into the one picked; Esc closes them with nothing done. A finger's tap
// opens them too: the click it makes once lifted falls on the cards, and neither picks one nor closes them.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

// Runs inside the page (sent as source text): `name` leads a battle of this format and turns into `form`; its cards'
// names and its dex before and after
async function chooseInPage(format, name, form) {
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
  await until(() => !$('findBtn').disabled);
  $('findBtn').click();
  const wheel = await until(() => $('mapWheel'));
  await until(() => (wheel.click(), $('mapIntro')));
  document.querySelector('#mapIntro button.primary').click();
  const { b } = await until(() => window.__game);
  const mon = b.fighters[0],
    dexes = [mon.spec.dex],
    loaded = Object.keys(b.assets.species).filter((dex) => dex.startsWith(dexes[0])).length;
  const { stepRanked } = await import('/engine.bundle.js');
  while (b.phase !== 'fight') stepRanked(b, []); // (the entry, at once)
  for (const f of b.fighters) f.maxHp = f.hp = 1e6;
  const open = () => until(() => ($('megaBtn').getAttribute('aria-disabled') === 'false' && $('megaBtn').click(), $('pick')));
  const box = (await open()).getBoundingClientRect(),
    cards = [...document.querySelectorAll('#pick .pcard')],
    names = cards.map((card) => card.querySelector('b').textContent),
    stats = cards.map((card) => [...card.querySelectorAll('.formstats i')].map((i) => i.textContent).join(' ')),
    fit = cards.every((card) => {
      const r = card.getBoundingClientRect();
      return r.left >= 0 && r.right <= box.right && r.bottom <= box.bottom;
    });
  const { tick } = b;
  await new Promise((done) => setTimeout(done, 300));
  const waited = b.tick === tick,
    drawn = await until(() => cards.every((card) => card.querySelector('canvas') || card.querySelector('img')?.naturalWidth));
  cards[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  const closed = !$('pick') && mon.spec.dex === dexes[0];
  const point = (on, type) => on.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1 }));
  const lateClick = (on) => on.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
  await until(() => $('megaBtn').getAttribute('aria-disabled') === 'false');
  for (const type of ['pointerdown', 'pointerup']) point($('megaBtn'), type);
  const tapped = $('pick');
  lateClick(tapped.querySelector('.pcard'));
  lateClick(tapped);
  const stayed = $('pick') === tapped && mon.spec.dex === dexes[0];
  const picked = [...tapped.querySelectorAll('.pcard')].find((card) => card.querySelector('b').textContent === form);
  for (const type of ['pointerdown', 'pointerup']) point(picked, type);
  lateClick(picked);
  dexes.push(await until(() => mon.spec.dex !== dexes[0] && mon.spec.dex));
  return { names, stats, fit, drawn, waited, closed, stayed, dexes, loaded };
}

test('a press shows the forms on cards, and the one picked is the one taken', { timeout: 600_000 }, async () => {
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
    // one after the other: five battles drawn at once are more than a busy computer keeps up with
    const other = await choose('1v1', 'Charizard', 'Mega Charizard Y'),
      band = await choose('Doubles', 'Charizard', 'G-Max Charizard'),
      plate = await choose('1v1', 'Arceus', 'Fire'),
      fused = await choose('1v1', 'Kyurem', 'White'),
      forme = await choose('1v1', 'Deoxys', 'Speed');
    for (const { fit, drawn, waited, closed, stayed } of [other, band, plate, fused, forme])
      assert.deepStrictEqual({ fit, drawn, waited, closed, stayed }, { fit: true, drawn: true, waited: true, closed: true, stayed: true });
    assert.deepStrictEqual([other.names, other.dexes], [CHARIZARD, ['0006', '0006y']]);
    assert.deepStrictEqual([band.names, band.dexes], [CHARIZARD, ['0006', '0006g']]);
    assert.deepStrictEqual(other.stats, ['Atk +46 Def +33 SpA +21', 'SpA +50 SpD +30 Atk +20', 'HP +50%']);
    assert.strictEqual(plate.names.length, 17);
    assert.ok(
      plate.stats.every((text) => !text),
      'only its type changes',
    );
    assert.strictEqual(plate.dexes[0], '0493');
    assert.notStrictEqual(plate.dexes[1], '0493');
    assert.strictEqual(plate.loaded, 1, 'the 17 other types load once they are asked for');
    assert.deepStrictEqual(fused.names, ['Black', 'White']);
    assert.deepStrictEqual(forme.names, ['Attack', 'Defense', 'Speed']);
  } finally {
    await chrome.close();
    server.stop();
  }
});
