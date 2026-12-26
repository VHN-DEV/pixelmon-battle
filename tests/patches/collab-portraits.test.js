// The faces the battle's header shows (engine patch 13-collab-portraits), in headless Chrome: one with a portrait of its own shows that,
// not a crop of its sprite, also where the engine's list of faces does not know it (Primal Kyogre and Groudon).
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');
const { setUpDuels } = require('../browser/duels');

test('Primal Kyogre and Groudon show their portraits', async () => {
  const server = await startTestServer();
  const chrome = await launchChrome({ width: 900, height: 600 });
  try {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["kyogre"], ["groudon"])`);
    // (a crop is a canvas, without a src)
    const faces = await page.evaluate(`(async () => {
      const { portraits } = await window.engine.loadRankedAssets([]);
      return ['0382p', '0383p'].map((dex) => (portraits[dex + '_Normal'].src || 'a crop').split('/').pop());
    })()`);
    assert.deepStrictEqual(faces, ['0382-0001_Normal.png', '0383-0001_Normal.png']);
  } finally {
    await chrome.close();
    server.stop();
  }
});
