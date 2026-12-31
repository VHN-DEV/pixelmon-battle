// A skin with moves of its own brings the first, in the builder in headless Chrome: Shadow Lugia's Shadow Blast is among Lugia's moves while it
// wears the look, in place of the fourth, and gone when it takes it off; the other moves stay picked, and there is one more to pick from, Shadow
// Storm. Any other look leaves the moves alone.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

// Runs inside the page (sent as source text): the moves of `name` before it wears `skin`, wearing it, and after it; how many there are to pick
// from; and what it goes into the battle with, wearing it.
async function wearInPage(name, skin) {
  const until = async (ready) => {
    for (let waitedMs = 0; waitedMs < 60_000; waitedMs += 50) {
      const value = ready();
      if (value) return value;
      await new Promise((done) => setTimeout(done, 50));
    }
    throw new Error(`timed out: ${ready}`);
  };
  const $ = (id) => document.getElementById(id),
    press = (selector) => document.querySelector(selector).click();
  const moves = () => {
    press('[data-f=tab-moves]');
    return { picked: [...document.querySelectorAll('.mslot span')].map((slot) => slot.textContent), pool: document.querySelectorAll('.pool .pmove').length };
  };
  const wear = (look) => (press('[data-f=tab-skins]'), press(`[data-f=art-${look}]`));

  await until(() => document.querySelector('#roster .card'));
  [...document.querySelectorAll('#formats button')].find((b) => b.textContent.trim() === '1v1').click();
  $('search').value = name;
  $('search').dispatchEvent(new Event('input'));
  press('#roster .card');
  press('#team li button');
  const before = moves();
  wear(skin);
  const worn = moves();
  wear('base');
  const after = moves();
  wear(skin);
  dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

  await until(() => !$('findBtn').disabled);
  press('#findBtn');
  const wheel = await until(() => $('mapWheel'));
  await until(() => (wheel.click(), $('mapIntro')));
  press('#mapIntro button.primary');
  const { b } = await until(() => window.__game);
  return { before, worn, after, fights: b.teams[0].mons[0].moves.map((move) => move.name) };
} // prettier-ignore

test('Shadow Lugia brings Shadow Blast; another look changes no move', { timeout: 300_000 }, async () => {
  const server = await startTestServer();
  const chrome = await launchChrome();
  const wear = async (...asked) => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/?debug=1`);
    const found = await page.evaluate(`(${wearInPage})(${asked.map((value) => JSON.stringify(value)).join()})`);
    assert.deepStrictEqual(page.pageErrors, []);
    await page.close();
    return found;
  };
  try {
    const [shadow, plain] = await Promise.all([wear('Lugia', 'lugiashadow'), wear('Blastoise', 'blastoisealtcolor')]);
    const own = 'Shadow Blast';
    assert.ok(!shadow.before.picked.includes(own));
    assert.deepStrictEqual(shadow.worn, { picked: [own, ...shadow.before.picked.slice(0, 3)], pool: shadow.before.pool + 2 });
    assert.strictEqual(shadow.after.pool, shadow.before.pool);
    assert.deepStrictEqual(shadow.after.picked.slice(0, 3), shadow.before.picked.slice(0, 3));
    assert.ok(shadow.after.picked.length === 4 && !shadow.after.picked.includes(own));
    assert.deepStrictEqual(shadow.fights.slice(0, 4), [own, ...shadow.after.picked.slice(0, 3)]);

    assert.deepStrictEqual(plain.worn, plain.before);
    assert.deepStrictEqual(plain.after, plain.before);
    assert.deepStrictEqual(plain.fights.slice(0, 4), plain.before.picked);
  } finally {
    server.stop();
    await chrome.close();
  }
});
