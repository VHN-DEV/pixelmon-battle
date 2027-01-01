// The battle screen (src/offline/css/battle.css, body.fullstage), in headless Chrome at the three sizes it is made for: a phone sideways, a
// phone upright, a computer. The arena fills the screen, every button is on it, none covers another, whatever size and side the player sets;
// on a phone one thumb steers while the other uses a move, a move held down shows its details, and one dragged is aimed that way.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

const SIZES = [
  { name: 'a phone sideways', width: 844, height: 390, mobile: true },
  { name: 'a phone upright', width: 390, height: 844, mobile: true },
  { name: 'a computer', width: 1400, height: 900, mobile: false },
];

// Runs inside the page (sent as source text): a battle, as far as the fight, in Manual. Palkia is out: it has a button to change its form.
async function fightInPage(format) {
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
  [...document.querySelectorAll('#formats button')].find((b) => b.textContent === format).click();
  $('search').value = 'palkia';
  $('search').dispatchEvent(new Event('input'));
  document.querySelector('#roster .card').click();
  $('randomBtn').click(); // (the others)
  await until(() => !$('findBtn').disabled);
  $('findBtn').click();
  const wheel = await until(() => $('mapWheel'));
  await until(() => (wheel.click(), $('mapIntro')));
  document.querySelector('#mapIntro button.primary').click();
  const { b } = await until(() => window.__game);
  const { stepRanked } = await import('/engine.bundle.js');
  while (b.phase !== 'fight') stepRanked(b, []); // (the entry, at once)
  setInterval(() => b.fighters.forEach((f) => (f.hp = f.maxHp = 1e6)), 100); // (nobody faints: the buttons stay)
  $('manualBtn').click();
  await until(() => document.querySelectorAll('#moves .move:not(.placeholder)').length === 4);
}

// Runs inside Battle Royale's page: its match, as far as your first Pokémon being out, in Manual; your team cannot be knocked out.
async function royaleInPage() {
  while (!window.royale) await new Promise((done) => setTimeout(done, 100));
  const { royale } = window,
    { stepRanked } = await import('/engine.bundle.js'),
    mine = royale.royaleOrder[royale.royale.me];
  while (royale.frame < royale.fightStart || royale.fighters[mine.fi].hidden) stepRanked(royale, []);
  setInterval(() => mine.mons.forEach((mon) => (mon.hp = mon.maxHp = 1e6)), 100);
  document.getElementById('manualBtn').click();
  while (document.querySelectorAll('#moves .move').length < 4) await new Promise((done) => setTimeout(done, 50)); // (drawn with its next frame)
}

// Runs inside the Adventure's page, before its own scripts: a save with six Pokémon.
function saveInPage() {
  const party = ['charizard', 'pikachu', 'gyarados', 'snorlax', 'gengar', 'lucario'].map((key, i) => ({
    ...{ id: i + 1, key, level: 40, xp: 64_000, hp: 1 },
    ...(key === 'charizard' && { item: 'charizarditex' }), // (with the keystone in the bag: the change of form)
    moves: [], // (it gets those of its level)
  }));
  const home = { map: 'home', x: 6, y: 6 },
    dex = { seen: {}, caught: {} };
  localStorage['pbrdemo.adv.slot1'] = JSON.stringify({
    ...{ v: 2, slot: '1', mode: 'adventure', ...home, face: 'up', money: 0, steps: 0, playMs: 0, party, box: [], nextId: 7 },
    ...{
      bag: { potion: 3, pokeball: 5, keystone: 1 },
      flags: { starter: true },
      dex,
      badges: [],
      beaten: {},
      starter: 'charmander',
      lastCenter: home,
    },
  });
}

// Runs inside the Adventure's page: a wild Pokémon, as far as the fight, in Manual.
async function adventureInPage() {
  const until = async (ready) => {
    while (!ready()) await new Promise((done) => setTimeout(done, 100));
  };
  await until(() => window.__adv && !document.getElementById('advDemoCover'));
  const { AREAS } = await import('/adventure/world.js'),
    [area] = Object.entries(AREAS).find(([, { grass }]) => grass?.length);
  window.__adv.send({ t: 'advSlot', slot: '1' });
  await new Promise((done) => setTimeout(done, 1000));
  window.__adv.send({ t: 'advEncounter', area, kind: 'grass' });
  await until(() => window.__advBattle?.phase === 'fight' && document.getElementById('advBattleBar'));
  setInterval(() => window.__advBattle.fighters.forEach((f) => (f.hp = f.maxHp = 1e6)), 100); // (nobody faints: the buttons stay)
  if (document.getElementById('manualBtn').getAttribute('aria-pressed') === 'false') document.getElementById('manualBtn').click();
  await until(() => document.querySelectorAll('#moves .move:not(.placeholder)').length === 4);
}

// Runs inside the page: the battle's menu, its sliders and the side of the moves.
function setInPage(size, isLeft) {
  const [slider] = document.querySelectorAll('.stagebar input'),
    side = document.querySelector('.ctlline + button');
  slider.value = size;
  slider.dispatchEvent(new Event('input'));
  if (document.body.classList.contains('lefty') !== isLeft) side.click();
}

// Runs inside the page: where the arena and each button on the screen are.
async function measureInPage() {
  await new Promise((done) => setTimeout(done, 900)); // (the arena turns with the phone)
  const box = (element) => {
    const { left, top, right, bottom } = element.getBoundingClientRect();
    return { name: element.id || element.getAttribute('aria-label') || element.className, left, top, right, bottom };
  };
  const buttons = [...document.querySelectorAll('#battle :is(button, #stick, #pad, #mini, #top)')].filter(
    (b) => b.getClientRects().length && getComputedStyle(b).opacity > 0,
  );
  return {
    stage: box(document.getElementById('stage')),
    canvas: box(document.getElementById('c')),
    shape: document.getElementById('c').width / document.getElementById('c').height,
    buttons: buttons.map(box),
  };
}

/** Whether two round buttons (or a round one and a bar, taken as its box) lie over each other by more than a hair. */
function isCovering(a, b) {
  const isRound = ({ left, right, top, bottom }) => Math.abs(right - left - (bottom - top)) < 1;
  if (isRound(a) && isRound(b)) {
    const apart = Math.hypot((a.left + a.right - b.left - b.right) / 2, (a.top + a.bottom - b.top - b.bottom) / 2);
    return apart < (a.right - a.left + b.right - b.left) / 2 - 1;
  }
  return Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
}

// 4 moves, Dodge, Guard, the change of form, Auto, the menu, and the team on the bench
const FORMATS = [
  { format: '6v6', leastButtons: 14 },
  { format: 'Free-for-all', leastButtons: 11 },
  { format: 'Battle Royale', leastButtons: 14 }, // (the map, and who is left with the ring)
  { format: 'Adventure', leastButtons: 18 }, // (Ball, Run, Pause and Bag)
];

/** Opens the page as a phone sideways and starts a battle there. */
async function startBattle(chrome, url, format) {
  const page = await chrome.newPage();
  const resize = async ({ width, height, mobile }) => {
    await page.send('Emulation.setDeviceMetricsOverride', { width, height, mobile, deviceScaleFactor: 1 });
    await page.send('Emulation.setTouchEmulationEnabled', { enabled: mobile, maxTouchPoints: 5 });
  };
  await resize(SIZES[0]);
  if (format === 'Battle Royale') {
    // (not goto: the page counts as loaded only once the whole match is)
    await page.send('Page.navigate', { url: `${url}/royale.html?n=4&team=charizard,snorlax,lapras` });
    await page.evaluate(`(${royaleInPage})()`);
  } else if (format === 'Adventure') {
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `(${saveInPage})()` });
    await page.goto(`${url}/adventure.html?advdebug=1`);
    await page.evaluate(`(${adventureInPage})()`);
  } else {
    await page.goto(`${url}/?debug=1`);
    await page.evaluate(`(${fightInPage})(${JSON.stringify(format)})`);
  }
  return { page, resize };
}

for (const { format, leastButtons } of FORMATS)
  test(`${format}: the arena fills the screen, with every button on it and none over another`, { timeout: 300_000 }, async () => {
    const server = await startTestServer();
    const chrome = await launchChrome();
    try {
      const { page, resize } = await startBattle(chrome, server.url, format);
      if (format === 'Free-for-all')
        assert.strictEqual(await page.evaluate('window.__game.b.W'), 1050, 'its square, for one as tall as Palkia');
      const settings = [
        { scale: 1, isLeft: false },
        { scale: 1.25, isLeft: false },
        { scale: 1.25, isLeft: true },
      ];
      for (const screen of SIZES.flatMap((size) => settings.map((set) => ({ ...size, ...set })))) {
        const size = { ...screen, name: `${screen.name}, the buttons at ${screen.scale}, ${screen.isLeft ? 'left' : 'right'}` };
        await resize(size);
        await page.evaluate(`(${setInPage})(${size.scale}, ${size.isLeft})`);
        const { stage, canvas, shape, buttons } = await page.evaluate(`(${measureInPage})()`);
        for (const part of [stage, canvas])
          assert.deepStrictEqual([part.left, part.top, part.right, part.bottom], [0, 0, size.width, size.height], size.name);
        assert.ok(Math.abs(shape / (size.width / size.height) - 1) < 0.01, `${size.name}: the picture has the screen's shape`);
        assert.ok(buttons.length >= leastButtons, `${size.name}: ${buttons.map(({ name }) => name)}`);
        for (const b of buttons)
          assert.ok(
            b.left >= 0 && b.top >= 0 && b.right <= size.width && b.bottom <= size.height,
            `${size.name}: ${b.name} is on the screen`,
          );
        buttons.forEach((a, i) =>
          buttons.slice(i + 1).forEach((b) => assert.ok(!isCovering(a, b), `${size.name}: ${a.name} and ${b.name}`)),
        );
      }
      assert.deepStrictEqual(page.pageErrors, []);
    } finally {
      await chrome.close();
      server.stop();
    }
  });

test('one thumb steers while the other uses a move, held down for its details, dragged to aim it', { timeout: 300_000 }, async () => {
  const server = await startTestServer();
  const chrome = await launchChrome();
  try {
    const { page } = await startBattle(chrome, server.url, '6v6');
    await page.evaluate(`(${measureInPage})()`);

    // one thumb holds the stick, the other taps Guard
    const guard = await page.evaluate(`(() => {
      window.asked = [];
      const { queue } = window.__game, push = queue.push;
      queue.push = (...inputs) => { asked.push(...inputs); return push.apply(queue, inputs); };
      const { left, top, width, height } = document.getElementById('guardBtn').getBoundingClientRect();
      return { x: left + width / 2, y: top + height / 2 };
    })()`);
    const stick = { x: 150, y: 300, id: 1 },
      held = { ...stick, x: 190 };
    const touch = (type, touchPoints) => page.send('Input.dispatchTouchEvent', { type, touchPoints });
    await touch('touchStart', [stick]);
    await touch('touchMove', [held]);
    await touch('touchStart', [held, { ...guard, id: 2 }]);
    const kinds = await page.evaluate('asked.map(({ kind }) => kind)');
    assert.ok(kinds.includes('guard'), `the tap counts while the stick is held (${kinds})`);
    assert.notStrictEqual(
      await page.evaluate("document.getElementById('stick').style.left"),
      '',
      'the stick is still under the first finger',
    );
    await touch('touchEnd', []);

    // a move: held down it shows its details and is not used, tapped it is
    const move = await page.evaluate(`(() => {
      asked.length = 0;
      const { left, top, width, height } = document.querySelector('#moves .move').getBoundingClientRect();
      return { x: left + width / 2, y: top + height / 2 };
    })()`);
    const seen = () => page.evaluate("({ card: !!document.querySelector('.movecard'), used: asked.some(({ kind }) => kind === 'move') })");
    await touch('touchStart', [{ ...move, id: 3 }]);
    await new Promise((done) => setTimeout(done, 700));
    assert.deepStrictEqual(await seen(), { card: true, used: false }, 'held down');
    await touch('touchEnd', []);
    assert.deepStrictEqual(await seen(), { card: false, used: false }, 'let go');
    await page.evaluate("document.querySelector('#moves .move').setAttribute('aria-disabled', 'false')"); // (it may be recharging)
    await touch('touchStart', [{ ...move, id: 4 }]);
    await touch('touchEnd', []);
    assert.deepStrictEqual(await seen(), { card: false, used: true }, 'tapped');

    // dragged it shows on the floor where it would go, and goes there; brought back to where it was it is not used
    const drag = async (...spots) => {
      await page.evaluate(`(() => {
        const { b } = window.__game, [mine] = b.fighters;
        for (const name in mine.lastUsed) mine.lastUsed[name] = -1e9; // (nothing recharges,
        b.pbUsesEnergy = false; // nor waits for energy: the button is drawn again with every picture)
        asked.length = 0;
        document.querySelector('#moves .move').setAttribute('aria-disabled', 'false');
      })()`);
      await touch('touchStart', [{ ...move, id: 5 }]);
      for (const [dx, dy] of spots) await touch('touchMove', [{ x: move.x + dx, y: move.y + dy, id: 5 }]);
      await page.evaluate('new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))'); // (Chrome hands a drag over by the frame)
      const isShown = await page.evaluate('!!window.__game.b.pbAimShown');
      await touch('touchEnd', []);
      return { isShown, aims: await page.evaluate("asked.filter(({ kind }) => kind === 'move').map(({ aim }) => aim)") };
    };
    assert.deepStrictEqual(await drag([0, -20], [0, -60]), { isShown: true, aims: [-Math.PI / 2] }, 'dragged up');
    assert.deepStrictEqual(await drag([-60, 0], [-2, 0]), { isShown: false, aims: [] }, 'dragged and brought back');
    assert.deepStrictEqual(page.pageErrors, []);
  } finally {
    await chrome.close();
    server.stop();
  }
});
