// Who asks for less motion gets the first frame of a card's animated picture, still, in headless Chrome (main.js cardArt): not the animation,
// and not the figure the Pokémon fights as.
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');
const { readGif } = require('../../tools/sprites/gif.js');

// Runs inside the page (sent as source text): Mewtwo's skins, each as its name, size and pixels, a while after they are drawn
async function readSkins() {
  const $ = (selector) => document.querySelector(selector);
  const until = async (ready) => {
    for (let waitedMs = 0; waitedMs < 60_000 && !ready(); waitedMs += 50) await new Promise((done) => setTimeout(done, 50));
    if (!ready()) throw new Error(`timed out: ${ready}`);
  };
  await until(() => $('#roster .card'));
  $('#search').value = 'mewtwo';
  $('#search').dispatchEvent(new Event('input'));
  $('#roster .card').click();
  $('#team li button').click();
  $('[data-f=tab-skins]').click();
  const cells = [...document.querySelectorAll('.artgrid button')];
  await until(() => cells.every((cell) => cell.querySelector('canvas')?.width !== 300)); // (a canvas not drawn on yet)
  await new Promise((done) => setTimeout(done, 1000));
  return cells.map((cell) => {
    const canvas = cell.querySelector('canvas');
    return [cell.dataset.f, canvas.width, canvas.height, [...canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data]];
  });
}

test('with less motion a card shows the first frame of its picture', { timeout: 120_000 }, async () => {
  const server = await startTestServer();
  const chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await page.goto(server.url);
    const shown = await page.evaluate(`(${readSkins})()`);
    const dexes = { 'art-base': '0150', 'art-mewtwoshadow': '0150-0003', 'art-mewtwoarmored': '0150-0006', 'art-mewtwocloak': '0150-0007' };
    assert.deepStrictEqual(shown.map(([name]) => name).sort(), Object.keys(dexes).sort());
    for (const [name, width, height, pixels] of shown) {
      const drawn = readGif(path.join(__dirname, '../../public/assets/cards', `${dexes[name]}.gif`));
      assert.deepStrictEqual([width, height], [drawn.width, drawn.height], name);
      assert.ok(Buffer.from(pixels).equals(Buffer.from(drawn.frames[0].data)), `${name}: its first frame`);
    }
    assert.deepStrictEqual(page.pageErrors, []);
  } finally {
    await chrome.close();
    server.stop();
  }
});
