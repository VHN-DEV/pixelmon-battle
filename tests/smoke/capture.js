// Screenshots of the game's pages, for the before / after comparison of each restructure step (docs/restructure-plan.md, check 4.5).
// Run: node tests/smoke/capture.js <output folder> [--dist]     e.g. before a step into shots/before, after it into shots/after;
// --dist shoots the build (run npm run build first) instead of src/
// Each page is shot once its `ready` expression holds in the page (at most READY_TIMEOUT_MS) and SETTLE_MS more have passed;
// errors the page throws are listed with the shots.
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

const SETTLE_MS = 2000;
const READY_TIMEOUT_MS = 90_000;
const POLL_MS = 500;
const PAGES = [
  { name: 'builder', path: '/index.html', ready: `document.querySelectorAll('img').length > 20` },
  { name: 'royale', path: '/royale.html', ready: `document.getElementById('loading').hidden` },
  // the adventure page opens the adventure by itself and removes its cover once the adventure screen shows (src/offline/js/adventure.js);
  // the overworld then loads behind a "Loading the adventure…" drawn on its canvas (no DOM to wait on), hence the longer settle
  { name: 'adventure', path: '/adventure.html', ready: `!document.getElementById('advDemoCover')`, settleMs: 15_000 },
];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitUntilReady(page, readyExpression) {
  for (let waited = 0; waited < READY_TIMEOUT_MS; waited += POLL_MS) {
    if (await page.evaluate(readyExpression).catch(() => false)) return true;
    await sleep(POLL_MS);
  }
  return false;
}

async function capturePages(outputDir, { dist = false } = {}) {
  const server = await startTestServer({ dist });
  const chrome = await launchChrome({ width: 1280, height: 800 });
  const report = [];
  try {
    for (const { name, path: pagePath, ready, settleMs = SETTLE_MS } of PAGES) {
      const page = await chrome.newPage();
      await page.goto(server.url + pagePath);
      const isReady = await waitUntilReady(page, ready);
      await sleep(settleMs);
      const file = path.resolve(outputDir, `${name}.png`);
      await page.screenshot(file);
      report.push({ name, file, isReady, pageErrors: page.pageErrors });
      await page.close();
    }
  } finally {
    await chrome.close();
    server.stop();
  }
  return report;
}

if (require.main === module) {
  const outputDir = process.argv[2];
  if (!outputDir) {
    console.error('usage: node tests/smoke/capture.js <output folder> [--dist]');
    process.exit(2);
  }
  capturePages(outputDir, { dist: process.argv.includes('--dist') }).then(
    (report) => {
      for (const { name, file, isReady, pageErrors } of report) {
        console.log(
          `${name}: ${file}${isReady ? '' : '  (NOT READY: shot after the timeout)'}${pageErrors.length ? `\n  errors: ${pageErrors.join('\n  ')}` : ''}`,
        );
      }
    },
    (error) => {
      console.error(error);
      process.exit(1);
    },
  );
}

module.exports = { capturePages };
