// A battle's 2.5D or 3D view is thrown away (the battle left, the view changed) while its shaders still compile (src/view3d/index.js), in
// headless Chrome: nothing fails, and nobody waits for them any more.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');
const { setUpDuels } = require('../browser/duels');

// Runs inside the page (sent as source text): a graphics card that is never done. Whether the view's wait ends once it is thrown away.
async function throwAwayInPage(cardsOnly) {
  const { engine, duel } = window,
    { b } = duel('pikachu', [], { foes: ['snorlax'] }),
    { make3DView } = await import('/view3d/index.js'),
    COMPLETION_STATUS = 0x91b1, // (of KHR_parallel_shader_compile)
    { getProgramParameter } = WebGL2RenderingContext.prototype;
  let asked;
  const isCompiling = new Promise((done) => (asked = done));
  WebGL2RenderingContext.prototype.getProgramParameter = function (program, name) {
    return name === COMPLETION_STATUS ? (asked(), false) : getProgramParameter.call(this, program, name);
  };
  const canvas = document.createElement('canvas');
  document.body.replaceChildren(canvas);
  const view = await make3DView(canvas, b, engine, { cardsOnly, viewer: () => 0 });
  await isCompiling;
  view.dispose();
  const ends = await Promise.race([view.warmed().then(() => true), new Promise((done) => setTimeout(done, 3000, false))]);
  Object.assign(WebGL2RenderingContext.prototype, { getProgramParameter });
  return ends;
}

test('a view thrown away while its shaders compile leaves no error and no wait behind', async () => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(server.url + '/manifest.json');
    await page.evaluate(`(${setUpDuels})(['pikachu'], ['snorlax'])`);
    for (const cardsOnly of [true, false]) {
      assert.ok(await page.evaluate(`(${throwAwayInPage})(${cardsOnly})`), `${cardsOnly ? '2.5D' : '3D'}: still waiting`);
      assert.deepStrictEqual(page.pageErrors, []);
    }
  } finally {
    await chrome.close();
    server.stop();
  }
});
