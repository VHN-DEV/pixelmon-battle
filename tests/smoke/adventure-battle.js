// Opens a wild battle in the Adventure and shoots it: the one part of app.js the demo runs that capture.js and the adventure's
// own intro do not reach. A new file with a starter, then a grass encounter, asked of the page's offline server
// (js/adventure-offline.js) through the ?advdebug=1 handle (adventure/ow.js window.__adv). Prints the battle screen's visible
// buttons and any errors the page threw.
// Run: node tests/smoke/adventure-battle.js <output folder> [--dist]   (--dist: the build, after npm run build)
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

const READY_TIMEOUT_MS = 90_000;
const POLL_MS = 500;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(page, expression) {
  for (let waited = 0; waited < READY_TIMEOUT_MS; waited += POLL_MS) {
    if (await page.evaluate(expression).catch(() => false)) return true;
    await sleep(POLL_MS);
  }
  return false;
}

async function shootAdventureBattle(outputDir, { dist = false } = {}) {
  const server = await startTestServer({ dist });
  const chrome = await launchChrome({ width: 1280, height: 800 });
  try {
    const page = await chrome.newPage();
    await page.goto(server.url + '/adventure.html?advdebug=1');
    if (!(await waitFor(page, `!!window.__adv && !document.getElementById('advDemoCover')`))) throw new Error('the adventure did not open');
    await sleep(8000); // (the overworld loads behind its own "Loading" drawing)
    const area = await page.evaluate(
      `import('/adventure/world.js').then((world) => Object.entries(world.AREAS).find(([, area]) => area.grass?.length)?.[0])`,
    );
    for (const message of [
      { t: 'advSlot', slot: '1' },
      { t: 'advStarter', key: 'charmander' },
      { t: 'advEncounter', area, kind: 'grass' },
    ]) {
      await page.evaluate(`window.__adv.send(${JSON.stringify(message)})`);
      await sleep(1500);
    }
    const inBattle = await waitFor(page, `document.body.dataset.screen === 'battle'`);
    await sleep(6000); // (the battle's intro)
    const file = path.resolve(outputDir, 'adventure-battle.png');
    await page.screenshot(file);
    const buttons = await page.evaluate(`[...document.querySelectorAll('#battle button')]
      .filter((button) => button.offsetParent && getComputedStyle(button).visibility !== 'hidden')
      .map((button) => button.id || button.getAttribute('aria-label') || button.textContent.trim())`);
    return { file, area, inBattle, buttons, pageErrors: page.pageErrors };
  } finally {
    await chrome.close();
    server.stop();
  }
}

if (require.main === module) {
  const outputDir = process.argv[2];
  if (!outputDir) {
    console.error('usage: node tests/smoke/adventure-battle.js <output folder> [--dist]');
    process.exit(2);
  }
  shootAdventureBattle(outputDir, { dist: process.argv.includes('--dist') }).then(
    ({ file, area, inBattle, buttons, pageErrors }) => {
      console.log(`${file}  (wild battle in ${area}${inBattle ? '' : ', NOT IN BATTLE: shot after the timeout'})`);
      console.log(`buttons: ${buttons.join(', ')}`);
      console.log(pageErrors.length ? `errors: ${pageErrors.join('\n  ')}` : 'no page errors');
    },
    (error) => {
      console.error(error);
      process.exit(1);
    },
  );
}

module.exports = { shootAdventureBattle };
