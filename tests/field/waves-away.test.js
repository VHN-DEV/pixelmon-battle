// The surface of a field's water on a thread of its own (src/offline/js/field-waves-away.js): the page's pictures until that thread has
// caught up, then its pictures, which are the same.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

/** In the page: one surface as the game has it, and the same one worked out here; told of the same things, drawn in the same frames. */
async function play() {
  const { SurfaceAway } = await import('/offline/js/field-waves-away.js');
  const { SurfaceView, WaveSurface } = await import('/offline/js/field-waves.js');
  const WIDTH = 640, HEIGHT = 400, all = { x0: 0, y0: 0, x1: WIDTH, y1: HEIGHT };
  const isLake = (x, y) => Math.hypot((x - 320) / 290, (y - 200) / 180) < 1, isFrozen = (x, y) => isLake(x, y) && x > 250;
  const context = () => Object.assign(document.createElement('canvas'), { width: WIDTH, height: HEIGHT }).getContext('2d', { willReadFrequently: true });
  const play = async hasThread => {
    const own = window.Worker;
    if (!hasThread) window.Worker = undefined;
    const away = new SurfaceAway(WIDTH, HEIGHT, {}, 'water'), waves = new WaveSurface(WIDTH, HEIGHT), view = new SurfaceView(waves, WIDTH, HEIGHT, 'water');
    window.Worker = own;
    const shown = context(), here = context(), said = { handedAt: 0, pictures: 0, unlike: 0, levelsOff: 0, blank: 0 };
    const freeze = (isLiquidAt, box) => { away.setBasin(box, isLiquidAt); waves.setBasin(box, isLiquidAt); view.measureShore(isLiquidAt, box); };
    const pixels = of => new Uint32Array(of.getImageData(0, 0, WIDTH, HEIGHT).data.buffer);
    freeze(isLake, all);
    for (let frame = 1; frame <= 400 && said.pictures < 60; frame++) {
      if (frame % 7 === 0) for (const surface of [away, waves]) surface.drop(200 + frame % 220, 120 + frame % 150, 16, 5);
      if (said.pictures === 30) freeze(isFrozen, { x0: 0, y0: 0, x1: 260, y1: HEIGHT });
      away.step(); waves.step();
      away.watch(all);
      shown.clearRect(0, 0, WIDTH, HEIGHT);
      away.draw(shown, frame, all);
      if (!pixels(shown).some(Boolean)) said.blank++;
      const isTold = away.toldAt === frame;
      if (isTold) { view.start(frame); view.shade(1); here.clearRect(0, 0, WIDTH, HEIGHT); view.show(here); }
      await new Promise(done => setTimeout(done, 4));
      while (hasThread && away.isWaiting && away.levels) await new Promise(done => setTimeout(done, 1));
      if (!away.levels) continue;
      said.handedAt ||= frame;
      if (!isTold) continue;
      said.pictures++;
      shown.clearRect(0, 0, WIDTH, HEIGHT);
      away.view.show(shown);
      const [a, b] = [pixels(shown), pixels(here)];
      for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) said.unlike++;
      for (const [x, y] of [[320, 200], [300, 130], [400, 260]]) said.levelsOff = Math.max(said.levelsOff, Math.abs(away.levelAt(x, y) - waves.levelAt(x, y)));
    }
    return said;
  };
  return [await play(true), await play(false)];
}

test('the surface of a field is handed to a thread of its own, and looks the same; without one the page goes on with it', async () => {
  const server = await startTestServer(), chrome = await launchChrome({ width: 800, height: 600 });
  try {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    const [away, here] = await page.evaluate(`(${play})()`);
    assert.ok(away.handedAt > 1 && away.pictures === 60, JSON.stringify(away));
    assert.strictEqual(away.unlike, 0, 'every pixel as the page itself would have drawn it');
    assert.ok(away.levelsOff < 1.5, `what floats is lifted as the surface is there: ${away.levelsOff} px off`);
    assert.ok(here.handedAt === 0, 'no thread: nothing handed over');
    assert.strictEqual(away.blank + here.blank, 0, 'never without water');
    assert.deepStrictEqual(page.pageErrors, []);
  } finally {
    await chrome.close();
    server.stop();
  }
});
