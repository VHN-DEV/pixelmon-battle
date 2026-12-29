// The builder's "Vật phẩm bổ trợ" switch, in headless Chrome: off at first, there is nothing to hold and no one in the battle has
// an item, nor a Pikachu its Light Ball's strength (engine patch 52-no-items); on, a picked item goes into the battle.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

// Runs inside the page (sent as source text): Charizard is given a Life Orb and goes into a 1v1 with the switch as asked.
async function fightInPage(withItems) {
  const until = async (ready) => {
    for (let waitedMs = 0; waitedMs < 60_000; waitedMs += 50) {
      const value = ready();
      if (value) return value;
      await new Promise((done) => setTimeout(done, 50));
    }
    throw new Error(`timed out: ${ready}`);
  };
  const $ = (id) => document.getElementById(id);
  const press = (selector, text) => [...document.querySelectorAll(selector)].find((b) => b.textContent === text).click();
  const holdable = () => [...document.querySelectorAll('#detail .heldbtn')].map((b) => b.textContent);
  const tabs = () => [...document.querySelectorAll('#detail [role=tab]')].map((b) => b.textContent);
  const brings = () => [...document.querySelectorAll('#team .helditem')].map((img) => img.title);

  await until(() => document.querySelector('#roster .card'));
  const atFirst = document.querySelector('#itemmode [aria-selected=true]').textContent;
  press('#formats button', '1v1');
  $('search').value = 'charizard';
  $('search').dispatchEvent(new Event('input'));
  document.querySelector('#roster .card').click();
  document.querySelector('#team li button').click();
  const whenOff = tabs(),
    pictures = [brings()];
  press('#itemmode button', 'Bật');
  press('#detail [role=tab]', 'Đồ cầm');
  const whenOn = holdable();
  press('#detail .heldbtn', 'Life Orb');
  pictures.push(brings());
  for (const choice of ['Tắt', 'Bật']) {
    press('#itemmode button', choice);
    pictures.push(brings());
  }
  if (!withItems) press('#itemmode button', 'Tắt');
  dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

  await until(() => !$('findBtn').disabled);
  $('findBtn').click();
  const wheel = await until(() => $('mapWheel'));
  await until(() => (wheel.click(), $('mapIntro')));
  document.querySelector('#mapIntro button.primary').click();
  const { b } = await until(() => window.__game);
  return {
    atFirst,
    whenOff,
    whenOn,
    pictures,
    noItems: b.pbNoItems,
    held: b.teams.map((team) => team.mons.map((mon) => mon.rkItem || null)),
  };
}

// Runs inside the page: the HP one Thunderbolt of Pikachu's takes, without and with items.
async function pikachuInPage() {
  const engine = await import('/engine.bundle.js');
  const { legalMoves } = await import('/shared/roster.js');
  const teams = ['pikachu', 'snorlax'].map((key) => ({
    name: key,
    trainer: 'red',
    mons: [key],
    moves: [legalMoves(key, [])],
    bot: true,
    level: 3,
  }));
  const assets = await engine.loadRankedAssets(engine.battleKeys(teams));
  return [true, false].map((noItems) => {
    const battle = engine.createBattle(assets, 7, teams, engine.ARENAS[0].key);
    battle.pbNoItems = noItems;
    const [pikachu, snorlax] = battle.teams.map((team) => team.mons[0]);
    Object.assign(snorlax, { hidden: false, hp: 1e6, maxHp: 1e6 });
    battle.hit(pikachu, snorlax, { name: 'Thunderbolt', type: 'electric', cat: 'spec', power: 90 });
    return 1e6 - snorlax.hp;
  });
}

// Runs inside the page: what lies about a Battle Royale after thirty teams more have dropped their bags.
async function pickupsInPage() {
  while (!window.royale) await new Promise((done) => setTimeout(done, 100));
  const { items, dropBag } = window.royale.royale;
  for (let i = 0; i < 30; i++) dropBag(100, 100);
  return { boosts: items.filter((item) => item.boost).length, revives: items.filter((item) => item.revive).length };
}

test('without items Battle Royale has no stat boosts to pick up, its revives stay', { timeout: 300_000 }, async () => {
  const server = await startTestServer();
  const chrome = await launchChrome();
  try {
    for (const noItems of [true, false]) {
      const page = await chrome.newPage();
      const team = JSON.stringify({ mons: ['charizard'], noItems });
      await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `sessionStorage.setItem('pbrdemo.royale', '${team}')` });
      await page.send('Page.navigate', { url: `${server.url}/royale.html?n=4` });
      const { boosts, revives } = await page.evaluate(`(${pickupsInPage})()`);
      assert.strictEqual(boosts === 0, noItems, `${boosts} boosts`);
      assert.strictEqual(revives, 30);
      assert.deepStrictEqual(page.pageErrors, []);
      await page.close();
    }
  } finally {
    await chrome.close();
    server.stop();
  }
});

test('buff items stay out of the battle until they are switched on', { timeout: 300_000 }, async () => {
  const server = await startTestServer();
  const chrome = await launchChrome();
  const runInPage = async (code) => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/?debug=1`);
    const result = await page.evaluate(code);
    assert.deepStrictEqual(page.pageErrors, []);
    await page.close();
    return result;
  };
  try {
    const [off, on, [bare, withBall]] = await Promise.all([
      runInPage(`(${fightInPage})(false)`),
      runInPage(`(${fightInPage})(true)`),
      runInPage(`(${pikachuInPage})()`),
    ]);
    assert.strictEqual(off.atFirst, 'Tắt');
    assert.ok(!off.whenOff.includes('Đồ cầm'));
    assert.ok(off.whenOn.includes('Life Orb'));
    // (an item in its hand leaves it no Mega Stone, only its trainer's Dynamax Band; the pick is kept while the switch is off)
    const free = ['Trong trận hoá Mega Charizard X / Mega Charizard Y / G-Max Charizard'],
      holding = ['Life Orb', 'Trong trận hoá G-Max Charizard'];
    assert.deepStrictEqual(off.pictures, [free, holding, free, holding]);
    assert.deepStrictEqual([off.noItems, off.held], [true, [[null], [null]]]);
    assert.deepStrictEqual([on.noItems, on.held], [false, [['lifeorb'], [null]]]);
    assert.ok(bare > 0 && Math.abs(withBall / bare - 2) < 0.1, `Light Ball: ${withBall} against ${bare}`);
  } finally {
    await chrome.close();
    server.stop();
  }
});
