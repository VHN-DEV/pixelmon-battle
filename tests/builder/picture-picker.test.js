// The builder's dialogs of pictures (src/offline/js/picture-picker.js), in headless Chrome: with nothing picked the arena and the bots'
// trainers are left to chance; a press on a picture picks it, and Back or ✕ closes the dialog with the pick as it was.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

// Runs inside the page (sent as source text).
async function pickInPage() {
  const until = async (ready) => {
    for (let i = 0; i < 100; i++) {
      if (ready()) return;
      await new Promise((done) => setTimeout(done, 100));
    }
    throw new Error(`never: ${ready}`);
  };
  const arena = document.getElementById('arenaPick');
  const trainer = (team) => document.querySelector(`[data-f="Trainer của ${team}"]`);
  const cards = () => [...document.querySelectorAll('#picker .pictures button')].filter((card) => !card.hidden);
  const card = (name) => cards().find((one) => one.textContent.includes(name));
  const shown = () => [arena, trainer('đội của bạn'), trainer('Đối thủ')].map((button) => button.querySelector('span').textContent);
  const closed = () => until(() => !document.getElementById('picker') && !history.state?.picker);

  [...document.querySelectorAll('#formats button')].find((button) => button.textContent === 'Custom').click();
  document.getElementById('setbox').open = true;
  arena.click();
  await until(() => cards().length > 60 || !document.getElementById('picker'));
  const byDefault = shown();
  const counts = { arenas: cards().length };
  const search = document.querySelector('#picker input');
  search.value = 'san bang';
  search.dispatchEvent(new Event('input'));
  const found = cards().map((one) => one.textContent);
  search.value = '';
  search.dispatchEvent(new Event('input'));
  card('Indigo').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  card('Indigo').click();
  await closed();
  const settingsOpen = document.getElementById('setbox').open;

  trainer('đội của bạn').click();
  counts.trainers = cards().length;
  card('Cynthia').click();
  await closed();
  trainer('Đối thủ').click();
  const foeMayBeMine = !!card('Cynthia');
  card('Lance').click();
  await closed();
  const picked = shown();
  const focused = document.activeElement === trainer('Đối thủ');

  trainer('Đối thủ').click();
  history.back();
  await closed();
  trainer('Đối thủ').click();
  document.querySelector('#picker .close').click();
  await closed();
  const afterClosing = shown();
  arena.click();
  card('ngẫu nhiên').click();
  await closed();
  return { byDefault, counts, found, settingsOpen, foeMayBeMine, picked, focused, afterClosing, backToChance: shown()[0] };
}

test('trainers and arenas are picked by their pictures, and left to chance by default', { timeout: 120_000 }, async () => {
  const server = await startTestServer();
  const chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(server.url);
    await page.evaluate(
      `import('/engine.bundle.js').then(() => new Promise((done) => { const wait = () => document.querySelector('#roster .card') ? done() : setTimeout(wait, 100); wait(); }))`,
    );
    const result = await page.evaluate(`(${pickInPage})()`);
    assert.deepStrictEqual(result.byDefault, ['Vòng quay ngẫu nhiên', 'Red', 'Trainer ngẫu nhiên']);
    assert.ok(result.counts.arenas > 60 && result.counts.trainers > 60, JSON.stringify(result.counts));
    assert.ok(result.found.length > 0 && result.found.every((name) => /băng/i.test(name)), `found: ${result.found}`);
    assert.ok(result.settingsOpen, 'a press in the dialog folded the settings');
    assert.ok(!result.foeMayBeMine, 'the foe may take your trainer');
    assert.ok(result.picked[0].includes('Indigo'));
    assert.deepStrictEqual(result.picked.slice(1), ['Cynthia', 'Lance']);
    assert.ok(result.focused, 'the focus goes back to the button');
    assert.deepStrictEqual(result.afterClosing, result.picked);
    assert.strictEqual(result.backToChance, 'Vòng quay ngẫu nhiên');
    assert.deepStrictEqual(page.pageErrors, []);
  } finally {
    await chrome.close();
    server.stop();
  }
});
