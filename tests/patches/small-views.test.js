// A battle looks the same in a view drawn at half size (engine patch 76-small-views): the same moments of a move are drawn in both, in the
// engine, in headless Chrome.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');
const { setUpDuels } = require('../browser/duels');

/** How far the average colour of a part of the picture (1/32 of its width) may be off, of 255: about 10 without, 30 where fire shimmers. */
const MOST = 32;
/** The shimmer of heat, a lens, the ring of a shock, and a lens of a third, fourth and fifth kind: each was off by 34 to 128. */
const MOVES = [
  'swoobat:Heat Wave',
  'tauros:Zen Headbutt',
  'electrode:Explosion',
  'gardevoirD:Hyper Voice',
  'palkiaDW:Spacial Rend',
  'dialgaDW:Roar of Time',
];

// Runs inside the page (sent as source text)
function compareInPage(moves) {
  const { engine, duel, start } = window;
  const parts = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  Object.assign(parts.canvas, { width: 32, height: 18 });
  parts.imageSmoothingQuality = 'high';
  /** The average colours of the picture's parts, every fourth tick of the move. (One view a battle: its fire is drawn once a frame.) */
  const film = (id, scale) => {
    const { b, user, foe, moves: own } = duel('mew', id, { chance: false }),
      canvas = document.createElement('canvas'),
      draw = engine.makeView(canvas, b, { scale, hud: false, plates: () => false, viewer: () => -1 }),
      shown = [];
    Object.assign(foe, { maxHp: 1e5, hp: 1e5 });
    Object.assign(user, { x: foe.x - 120, y: foe.y });
    start(b, user, foe, own[0]);
    for (let tick = 1; tick <= 160; tick++) {
      b.step();
      if (tick % 4) continue;
      draw();
      parts.drawImage(canvas, 0, 0, 32, 18);
      shown.push(...parts.getImageData(0, 0, 32, 18).data);
    }
    return shown;
  };
  return moves.map((id) => {
    const half = film(id, 0.5);
    return [id, film(id, 1).reduce((most, level, i) => Math.max(most, Math.abs(level - half[i])), 0)];
  });
}

test('a view at half size shows what the whole one does, heat and shocks where they are', async () => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(server.url + '/manifest.json');
    await page.evaluate(`(${setUpDuels})(['mew'], ['slowbro'])`);
    const off = await page.evaluate(`(${compareInPage})(${JSON.stringify(MOVES)})`);
    for (const [id, most] of off) assert.ok(most <= MOST, `${id}: off by ${most}`);
  } finally {
    await chrome.close();
    server.stop();
  }
});
