// Opens the adventure, starts File 1 and steps through the intro with Enter; shots + page errors, in dev (src/) or dist mode.
const path = require('path');
const root = process.argv[2],
  outDir = process.argv[3],
  dist = process.argv.includes('--dist');
const { launchChrome } = require(path.join(root, 'tests/browser/chrome.js'));
const { startTestServer } = require(path.join(root, 'tests/browser/test-server.js'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const server = await startTestServer({ dist });
  const chrome = await launchChrome({ width: 1280, height: 800 });
  try {
    const page = await chrome.newPage();
    await page.goto(server.url + '/adventure.html');
    for (let i = 0; i < 180 && !(await page.evaluate(`!document.getElementById('advDemoCover')`).catch(() => false)); i++) await sleep(500);
    await sleep(15000);
    const click = async (x, y) => {
      for (const type of ['mousePressed', 'mouseReleased'])
        await page.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
    };
    const enter = async () => {
      for (const type of ['keyDown', 'keyUp'])
        await page.send('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
    };
    await click(627, 383);
    await sleep(6000);
    await page.screenshot(path.join(outDir, 'adv-1-after-file1.png'));
    for (let i = 0; i < 12; i++) {
      await enter();
      await sleep(1200);
    }
    await sleep(3000);
    await page.screenshot(path.join(outDir, 'adv-2-after-intro.png'));
    console.log((dist ? 'dist' : 'dev') + ' page errors:', page.pageErrors.length ? page.pageErrors : 'none');
  } finally {
    await chrome.close();
    server.stop();
  }
})();
