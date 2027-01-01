// The picture of a heavy blow in 2.5D (renderImpactFrame in src/view3d/index.js, engine patch 134-whole-pictures), in headless Chrome: both Pokémon
// stand in it as flat shapes, as in 2D; light and dark change places from one picture to the next; after four the arena is back.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');
const { setUpDuels } = require('../browser/duels');

// Runs inside the page (sent as source text): five pictures from the blow on; of each, the share of the picture in either colour, and how
// many pixels round each Pokémon are in the one the other Pokémon has too (the ink).
async function strikeInPage() {
  const { engine, duel } = window,
    { b } = duel('charizard', [], { foes: ['snorlax'] }),
    { make3DView } = await import('/view3d/index.js'),
    canvas = document.createElement('canvas');
  document.body.replaceChildren(canvas);
  const view = await make3DView(canvas, b, engine, { cardsOnly: true, camera: 'broadcast', warm: false, viewer: () => 0 }),
    width = 960,
    height = 540,
    copy = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d', { willReadFrequently: true });
  for (let i = 0; i < 30; i++) (b.step(), view());
  const middle = { x: (b.bounds.minX + b.bounds.maxX) / 2, y: (b.bounds.minY + b.bounds.maxY) / 2 };
  b.fighters.forEach((fighter, i) => Object.assign(fighter, { x: middle.x + [-60, 60][i], y: middle.y }));
  for (let i = 0; i < 60; i++) view();
  b.impact = { f: b.frame + 1, ...middle };
  const pictures = [];
  for (let i = 0; i < 5; i++) {
    b.step();
    view();
    copy.drawImage(document.querySelector('canvas.c3d'), 0, 0, width, height);
    const { data } = copy.getImageData(0, 0, width, height),
      colours = { light: [246, 241, 230], dark: [13, 12, 18] },
      share = { light: 0, dark: 0 },
      near = b.fighters.map(() => ({ light: 0, dark: 0 })),
      places = b.fighters.map(view.screenOf);
    for (let at = 0; at < data.length; at += 4)
      for (const [name, colour] of Object.entries(colours)) {
        if (colour.some((value, c) => Math.abs(value - data[at + c]) > 3)) continue;
        share[name] += 1 / (width * height);
        const [x, y] = [(at / 4) % width, Math.floor(at / 4 / width)];
        places.forEach((place, n) => Math.hypot(place.x * width - x, place.y * height - y) < 60 && near[n][name]++);
      }
    pictures.push({ share, near });
  }
  view.dispose();
  return pictures;
}

test('a heavy blow shows both Pokémon as flat shapes in 2.5D, light and dark by turns', async () => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(server.url + '/manifest.json');
    await page.evaluate(`(${setUpDuels})(['charizard'], ['snorlax'])`);
    const pictures = await page.evaluate(`(${strikeInPage})()`);
    for (const [i, { share, near }] of pictures.entries()) {
      const [ground, ink] = i % 2 ? ['dark', 'light'] : ['light', 'dark'],
        told = `picture ${i + 1}: ${JSON.stringify({ share, near })}`;
      if (i === 4) assert.ok(share.light + share.dark < 0.5, `${told}, the blow is over`);
      else {
        assert.ok(share[ground] > 0.9, told);
        for (const one of near) assert.ok(one[ink] > 300, `${told}, a Pokémon is missing`);
        assert.ok(share.light + share.dark > 0.985, `${told}, something else is in it`);
      }
    }
  } finally {
    await chrome.close();
    server.stop();
  }
});
