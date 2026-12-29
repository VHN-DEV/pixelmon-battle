// The builder's 🎲 button, in headless Chrome: it fills the empty places of your team and keeps your picks, draws a full team anew, and
// every team it makes may go into battle (moves complete, no Pokémon twice, Monotype's one type). And the moves' two buttons in a
// Pokémon's detail: random ones, and its default four back.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

const TEAMS_PER_FORMAT = 100;

// Runs inside the page (sent as source text).
async function pressInPage(teamsPerFormat) {
  const { INFO } = await import('/shared/roster.js');
  // a Pokémon's forms are the same one, but a regional form is a Pokémon of its own (main.js FAM)
  const cardOf = Object.fromEntries(
    Object.values(INFO).map((p) => [p.name, p.num + (p.name.match(/\((Alola|Galar|Hisui|Paldea)/)?.[1] || '')]),
  );
  const names = () => [...document.querySelectorAll('#team li.filled .nm')].map((e) => e.textContent);
  const press = () => document.getElementById('randomBtn').click();
  const problem = () => {
    const status = document.getElementById('teamStatus').textContent,
      cards = names().map((name) => cardOf[name]);
    return status !== 'Đội đã sẵn sàng' ? status : new Set(cards).size < cards.length ? `twice: ${names()}` : null;
  };
  const chooseFormat = (name) => [...document.querySelectorAll('#formats button')].find((b) => b.textContent === name).click();

  document.querySelector('#roster .card').click();
  const [picked] = names();
  press();
  const filled = names();
  press();
  const drawnAnew = names();

  // (a search that finds nothing: the button does not go by the list, and a press need not draw its 900 cards again)
  const search = document.getElementById('search');
  search.value = 'zzzz';
  search.dispatchEvent(new Event('input'));
  const problems = [];
  for (const format of [...document.querySelectorAll('#formats button')].map((b) => b.textContent)) {
    chooseFormat(format);
    for (let i = 0; i < teamsPerFormat; i++) {
      press();
      if (problem()) problems.push(`${format}: ${problem()}`);
    }
  }
  return { picked, filled, drawnAnew, problems };
}

/** Inside the page: the moves of the Pokémon whose detail is open, after presses on the two buttons. */
async function pressMoveButtons(presses) {
  const { INFO } = await import('/shared/roster.js');
  const card = document.querySelector('#roster .card');
  card.click();
  document.querySelector('#team li.filled button').click();
  const name = document.querySelector('#team li.filled .nm').textContent;
  const { pool, defaults } = Object.values(INFO).find((p) => p.name === name);
  const picked = () => [...document.querySelectorAll('#detail .mslot:not(.empty) span')].map((e) => e.textContent);
  const press = (text) => [...document.querySelectorAll('#detail .mquick button')].find((b) => b.textContent.includes(text)).click();
  const sets = Array.from({ length: presses }, () => (press('ngẫu nhiên'), picked()));
  press('mặc định');
  return { sets, back: picked(), defaults: defaults.map((id) => id.split(':')[1]), attacks: pool.filter((m) => m.power > 0).map((m) => m.name) };
}

test('the random button fills the team, keeps the picks and always makes a team that may battle', { timeout: 300_000 }, async () => {
  const server = await startTestServer();
  const chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(server.url);
    await page.evaluate(
      `new Promise((done) => { const wait = () => document.querySelector('#roster .card') ? done() : setTimeout(wait, 100); wait(); })`,
    );
    const { picked, filled, drawnAnew, problems } = await page.evaluate(`(${pressInPage})(${TEAMS_PER_FORMAT})`);
    assert.strictEqual(filled.length, 3);
    assert.strictEqual(filled[0], picked);
    assert.strictEqual(drawnAnew.length, 3);
    assert.notDeepStrictEqual(drawnAnew, filled);
    assert.deepStrictEqual(problems, []);
    assert.deepStrictEqual(page.pageErrors, []);

    const detail = await chrome.newPage();
    await detail.goto(server.url);
    await detail.evaluate(
      `new Promise((done) => { const wait = () => document.querySelector('#roster .card') ? done() : setTimeout(wait, 100); wait(); })`,
    );
    const { sets, back, defaults, attacks } = await detail.evaluate(`(${pressMoveButtons})(30)`);
    for (const set of sets) {
      assert.strictEqual(new Set(set).size, 4);
      assert.ok(set.filter((name) => attacks.includes(name)).length >= 2, `${set}`);
    }
    assert.ok(new Set(sets.map(String)).size > 20);
    assert.deepStrictEqual(back, defaults);
  } finally {
    await chrome.close();
    server.stop();
  }
});
