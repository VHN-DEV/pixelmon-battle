// Battle Royale's Auto / Manual button (engine patch 53-royale-auto) and its Mega button (patch 49), in headless Chrome. The first on
// the arena it is played on and on the island: a match starts on Auto, where your Pokémon makes its own way; on Manual it goes only
// where you steer it; Auto takes over again.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

const PLAYED_FRAMES = 300; // 5 s of the match in each mode
const RING_AWAY_PX = 500;

// Runs inside the page (sent as source text): plays on in each mode, faster than the clock. On the arena the ring is put away from your
// Pokémon each time, to see whether it goes there; on the island, whether it has somewhere to go.
async function playInPage(frames, ringAwayPx) {
  const { stepRanked } = await import('/engine.bundle.js');
  while (!window.royale) await new Promise((done) => setTimeout(done, 100));
  const battle = window.royale,
    { ring } = battle.royale,
    mine = battle.royaleOrder[battle.royale.me],
    button = document.getElementById('manualBtn'),
    pictureDrawn = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
    fighter = () => battle.fighters[mine.fi],
    farFromRing = () => Math.hypot(fighter().x - ring.x, fighter().y - ring.y);
  while (battle.frame < battle.fightStart || fighter().hidden) stepRanked(battle, []);
  const play = async () => {
    await pictureDrawn(); // (the page hands its button's input to the engine with its next frame)
    if (!battle.island)
      Object.assign(ring, { x: fighter().x + (fighter().x < battle.W / 2 ? ringAwayPx : -ringAwayPx), y: fighter().y, r: 100 });
    const start = farFromRing();
    let planned = 0;
    for (let i = 0; i < frames; i++) {
      for (const foe of battle.fighters) if (foe && foe !== fighter()) foe.hidden = true; // (out of its way: it would stop to fight)
      stepRanked(battle, []);
      // (in the middle of a move it does not think: a goal from before the button was pressed stays until the move is over)
      if (fighter().rkGoal && !fighter().action) planned++;
    }
    return {
      mode: button.textContent,
      isSteered: !!battle.rk.seats[mine.fi].manual,
      goes: battle.island ? planned > 0 : start - farFromRing() > ringAwayPx / 3,
    };
  };
  const modes = [await play()];
  for (let i = 0; i < 2; i++) {
    button.click();
    modes.push(await play());
  }
  return modes;
}

test('Battle Royale starts on Auto, and the button hands your Pokémon over and back', { timeout: 300_000 }, async () => {
  const server = await startTestServer();
  const chrome = await launchChrome();
  const auto = { mode: 'Auto', isSteered: false, goes: true },
    manual = { mode: 'Manual', isSteered: true, goes: false };
  try {
    // (one after the other: Chrome draws no frames for a tab behind another, and the page plays by its frames)
    for (const where of ['?n=4', '?n=4&arena=island&auto=1']) {
      const page = await chrome.newPage();
      // (not goto: the page counts as loaded only once the whole match is, longer than goto waits on a busy machine)
      await page.send('Page.navigate', { url: `${server.url}/royale.html${where}` });
      assert.deepStrictEqual(await page.evaluate(`(${playInPage})(${PLAYED_FRAMES}, ${RING_AWAY_PX})`), [auto, manual, auto], where);
      assert.deepStrictEqual(page.pageErrors, []);
      await page.close();
    }
  } finally {
    await chrome.close();
    server.stop();
  }
});

// A stone the engine knows, one of the page's own Mega forms (main.js isPmdStone), and a Pokémon with several forms, one of which is
// picked in the row over the button
const STONES = [
  { mons: ['charizard'], gimmicks: [{ kind: 'mega', mon: 0 }], becomes: 'MEGA CHARIZARD X' },
  {
    mons: ['lucario'],
    moves: [['lucario:Aura Sphere']],
    gimmicks: [{ kind: 'mega', mon: 0, form: 'pmd:lucariomega' }],
    becomes: 'LUCARIO (MEGA)',
  },
  {
    mons: ['charizard'],
    gimmicks: [{ kind: 'mega', mon: 0, form: '', others: ['alt', 'gmax'], act: 'Mega Evolve', labels: ['Mega X', 'Mega Y', 'G-Max'] }],
    form: 'G-Max',
    becomes: 'G-MAX CHARIZARD',
  },
];

// Runs inside the page: the Mega button pressed while another trainer is busy, and `form` in its row if there are several, for as long as
// it takes.
async function megaEvolveInPage(form) {
  const { stepRanked } = await import('/engine.bundle.js');
  while (!window.royale) await new Promise((done) => setTimeout(done, 100));
  const battle = window.royale,
    mine = battle.royaleOrder[battle.royale.me],
    button = document.getElementById('megaBtn'),
    fighter = () => battle.fighters[mine.fi],
    pictureDrawn = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  while (battle.frame < battle.fightStart || fighter().hidden) stepRanked(battle, []);
  const others = battle.teams.filter((team) => team !== mine);
  for (const foe of others) for (const mon of foe.mons) mon.think = () => {}; // (they leave it alone)
  others[0].ctl = (function* () {
    for (;;) yield;
  })();
  await pictureDrawn();
  const asked = { isShown: !button.hidden, words: button.textContent };
  button.click();
  const row = [...document.querySelectorAll('#formTray button')];
  if (form) {
    const { frame } = battle;
    for (let i = 0; i < 20; i++) await pictureDrawn();
    if (battle.frame === frame) throw new Error('the battle waits for the row');
    row.find((choice) => choice.querySelector('b').textContent === form).click();
  }
  let pictures = 0;
  while (!fighter().megaing && pictures++ < 120) await pictureDrawn();
  const isBegun = !!fighter().megaing;
  for (let i = 0; i < 600 && fighter().megaing; i++) stepRanked(battle, []);
  for (let i = 0; i < 90; i++) stepRanked(battle, []); // (the camera comes to rest)
  await pictureDrawn();
  const { y, z, bodyH } = fighter(),
    { cam, rkL } = battle,
    halfView = rkL.H / 2 / cam.zoom;
  return {
    ...asked,
    row: row.map((choice) => choice.querySelector('b').textContent),
    isBegun,
    becomes: fighter().name,
    wordsAfter: button.textContent,
    isDone: button.disabled,
    isWhole: y - z - bodyH > cam.y - halfView && y < cam.y + halfView,
  };
}

test('The Mega button of Battle Royale evolves your Pokémon at once, whatever the others are doing', { timeout: 300_000 }, async () => {
  const server = await startTestServer();
  const chrome = await launchChrome();
  try {
    for (const { becomes, form, ...team } of STONES) {
      const page = await chrome.newPage();
      await page.send('Page.addScriptToEvaluateOnNewDocument', {
        source: `sessionStorage.setItem('pbrdemo.royale', ${JSON.stringify(JSON.stringify(team))})`,
      });
      await page.send('Page.navigate', { url: `${server.url}/royale.html?n=4` });
      assert.deepStrictEqual(await page.evaluate(`(${megaEvolveInPage})(${JSON.stringify(form)})`), {
        ...{ isShown: true, words: `${form ? 'Chọn dạng cho' : 'Mega Evolve'} ${team.mons[0].toUpperCase()}`, isBegun: true, becomes },
        ...{ row: form ? team.gimmicks[0].labels : [], wordsAfter: form ? `${form} ✓` : 'Mega Evolved ✓', isDone: true, isWhole: true },
      });
      assert.deepStrictEqual(page.pageErrors, []);
      await page.close();
    }
  } finally {
    await chrome.close();
    server.stop();
  }
});
