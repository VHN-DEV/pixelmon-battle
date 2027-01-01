// Hoopa's summoning rings (src/offline/js/hyperspace-hole.js) in an engine's battle, in headless Chrome: the legendaries it calls stay
// and fight beside it, three at once at most, no two the same, and go back in their turn, or all once Hoopa is down. A foe that has come close is
// sent off. And its button on the page: a press calls one, then it counts down until the next.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');
const { setUpDuels } = require('../browser/duels');

const CALLED = ['groudon', 'kyogre', 'lugia', 'latios', 'zekrom'];

// Runs inside the page: Hoopa's rings on their own for `seconds`, before a foe that stands still; what is seen a tick and what comes of it
async function callInPage(called, seconds) {
  const { newRings, tickRings } = await import('/offline/js/hyperspace-hole.js'),
    { INFO } = await import('/shared/roster.js');
  const { b, user: hoopa, foe } = window.duel('hoopa', ['psychic']);
  const summons = called.map((key) => b.speciesTable[window.engine.rankedKey(key, INFO[key].defaults, ['ownmoves'])]),
    rg = newRings(5),
    dealtBefore = hoopa.pbTally.dealt,
    stays = new Map(),
    seen = { most: 0, twice: false, farthest: 0 };
  const tick = () => {
    for (const f of [hoopa, foe]) Object.assign(f, { maxHp: 1e6, hp: f.hp > 0 ? 1e6 : 0, status: null });
    tickRings(b, hoopa, rg, { summons, foe, isOnItsOwn: true, typeColor: () => '#ffffff' });
    b.step();
    const out = rg.allies.map(({ ally }) => ally);
    seen.most = Math.max(seen.most, out.length);
    seen.twice ||= new Set(out.map(({ spec }) => spec.dex)).size < out.length;
    for (const ally of out) stays.set(ally, (stays.get(ally) || 0) + 1);
  };
  for (let i = 0; i < seconds * 60; i++) tick();
  hoopa.x = b.bounds.minX + 60; // (it runs off: those with it follow)
  for (let i = 0; i < 300; i++) tick();
  seen.farthest = Math.max(
    ...rg.allies.filter(({ isBusy }) => !isBusy).map(({ ally }) => Math.hypot(ally.x - hoopa.x, ally.y - hoopa.y) - ally.radius),
  );
  const gone = [...stays].filter(([ally]) => !rg.allies.some((summon) => summon.ally === ally)).map(([, ticks]) => ticks / 60);
  hoopa.hp = 0;
  hoopa.fainted = true;
  for (let i = 0; i < 400; i++) tick();
  return { ...seen, gone, dealt: hoopa.pbTally.dealt - dealtBefore, left: rg.allies.length };
}

test('up to three legendaries stay and fight beside Hoopa', { timeout: 180_000 }, async () => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(${JSON.stringify(['hoopa', ...CALLED])}, ["slowbro"])`);
    const seen = await page.evaluate(`(${callInPage})(${JSON.stringify(CALLED)}, 45)`);
    assert.strictEqual(seen.most, 3, 'three at once, no more');
    assert.strictEqual(seen.twice, false, 'no two the same');
    assert.ok(seen.gone.length >= 1 && seen.gone.every((stay) => stay > 29 && stay < 40), `each stays half a minute: ${seen.gone}`);
    assert.ok(seen.farthest < 110, `they follow Hoopa: ${seen.farthest} px from it`);
    assert.ok(seen.dealt > 0, 'their blows count as its own');
    assert.strictEqual(seen.left, 0, 'all are gone once it is down');
    assert.deepStrictEqual(page.pageErrors, []);
  } finally {
    await chrome.close();
    server.stop();
  }
});

// Runs inside the page: a foe comes to Hoopa's side whenever it is free, `many` legendaries beside Hoopa already; what its rings do
async function comesCloseInPage(called, many) {
  const { newRings, tickRings } = await import('/offline/js/hyperspace-hole.js'),
    { INFO } = await import('/shared/roster.js');
  const { b, user: hoopa, foe } = window.duel('hoopa', ['psychic']);
  const summons = called.map((key) => b.speciesTable[window.engine.rankedKey(key, INFO[key].defaults, ['ownmoves'])]),
    rg = newRings(5),
    hp = (foe.hp = foe.maxHp = 1e6),
    uses = [];
  rg.allies = Array.from({ length: many }, () => ({ ally: {}, isGone: false }));
  for (let i = 0; i < 1500; i++) {
    if (!rg.use) Object.assign(foe, { x: hoopa.x + 30, y: hoopa.y });
    const before = rg.use;
    tickRings(b, hoopa, rg, { summons, foe, isOnItsOwn: true, typeColor: () => '#ffffff' });
    if (before && !rg.use) uses.push({ kind: before.kind, at: b.tick, gap: Math.hypot(foe.x - hoopa.x, foe.y - hoopa.y) });
    b.step();
  }
  return { uses, lost: hp - foe.hp };
}

test('a foe that comes close to Hoopa is sent off through its rings, unhurt, now and then', { timeout: 180_000 }, async () => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(${JSON.stringify(['hoopa', ...CALLED])}, ["slowbro"])`);
    const comesClose = (many) => page.evaluate(`(${comesCloseInPage})(${JSON.stringify(CALLED)}, ${many})`);
    const { uses, lost } = await comesClose(3);
    assert.ok(
      uses.length >= 2 && uses.every(({ kind, gap }) => kind === 'sendOff' && gap > 200),
      `far away each time: ${JSON.stringify(uses)}`,
    );
    assert.ok(uses[1].at - uses[0].at >= 590, 'ten seconds between two');
    assert.strictEqual(lost, 0);
    assert.strictEqual((await comesClose(0)).uses[0].kind, 'summon', 'a first legendary beside Hoopa goes before it');
    assert.deepStrictEqual(page.pageErrors, []);
  } finally {
    await chrome.close();
    server.stop();
  }
});

// Runs inside the page: Hoopa leads a battle, and its button is pressed; what the button says then, and once the legendary is out
async function pressInPage() {
  const until = async (ready) => {
    for (let waitedMs = 0; waitedMs < 60_000; waitedMs += 20) {
      const value = ready();
      if (value) return value;
      await new Promise((done) => setTimeout(done, 20));
    }
    throw new Error(`timed out: ${ready}`);
  };
  const $ = (id) => document.getElementById(id);
  await until(() => document.querySelector('#roster .card'));
  [...document.querySelectorAll('#formats button')].find((button) => button.textContent.trim() === '1v1').click();
  $('search').value = 'hoopa';
  $('search').dispatchEvent(new Event('input'));
  document.querySelector('#roster .card').click();
  await until(() => !$('findBtn').disabled);
  $('findBtn').click();
  const wheel = await until(() => $('mapWheel'));
  await until(() => (wheel.click(), $('mapIntro')));
  document.querySelector('#mapIntro button.primary').click();
  const { b, rings } = await until(() => window.__game),
    button = $('ringBtn'),
    [rg] = rings.values();
  const { stepRanked } = await import('/engine.bundle.js');
  while (b.phase !== 'fight') stepRanked(b, []); // (the entry, at once)
  for (const f of b.fighters) f.maxHp = f.hp = 1e6;
  const before = await until(() => button.textContent.includes('Triệu hồi') && button.textContent);
  button.click();
  const called = (await until(() => rg.use)).label,
    during = await until(() => button.textContent.includes(called) && button.textContent);
  const rests = await until(
    () => button.dataset.note && { note: button.dataset.note, sweep: parseFloat(button.style.getPropertyValue('--cd')) },
  );
  return { before, during, called, rests, out: rg.allies.length };
}

test("Hoopa's button calls a legendary, then counts down to the next", { timeout: 120_000 }, async () => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/?debug=1`);
    const { before, during, called, rests, out } = await page.evaluate(`(${pressInPage})()`);
    assert.match(before, /Triệu hồi/);
    assert.ok(during.includes(called));
    assert.match(rests.note, /^[1-6]s$/);
    assert.ok(rests.sweep > 50 && rests.sweep <= 100, `the button's sweep: ${rests.sweep}%`);
    assert.strictEqual(out, 1, 'it is still there while the rings rest');
    assert.deepStrictEqual(page.pageErrors, []);
  } finally {
    await chrome.close();
    server.stop();
  }
});
