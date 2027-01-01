// A battle looks the same in a view drawn at half size (engine patch 76-small-views) and on a canvas with more pixels than the engine's
// layout (129-sharp-views): the same moments of a move are drawn in all three, in the engine, in headless Chrome.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');
const { setUpDuels } = require('../browser/duels');

/** How far the average colour of a part of the picture (1/32 of its width) may be off, of 255: about 10 without, 30 where fire shimmers. */
const MOST = 32;
/**
 * The shimmer of heat, a lens, the ring of a shock, a lens of a third, fourth and fifth kind, air that wavers, clouds placed by the screen's
 * top, and what is put back over the whole screen: each was off by 34 to 200.
 */
const MOVES = [
  'swoobat:Heat Wave',
  'tauros:Zen Headbutt',
  'electrode:Explosion',
  'gardevoirD:Hyper Voice',
  'palkiaDW:Spacial Rend',
  'dialgaDW:Roar of Time',
  'rkW2bronzongSP:Trick Room',
  'kingdraD:Rain Dance',
  'dugtrio:Sandstorm',
  'floette:Light of Ruin',
];
/** The other sizes: half, and the screen's own pixels on a phone with many. */
const SIZES = [0.5, 4 / 3];

// Runs inside the page (sent as source text)
function compareInPage(moves, sizes) {
  const { engine, duel, start } = window;
  const small = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  Object.assign(small.canvas, { width: 480, height: 270 });
  small.imageSmoothingQuality = 'high';
  /** The average colours of the picture's parts, 32 across and 18 down. */
  const partsOf = (picture) => {
    small.drawImage(picture, 0, 0, 480, 270);
    const { data } = small.getImageData(0, 0, 480, 270),
      levels = new Array(32 * 18 * 3).fill(0);
    for (let i = 0; i < 480 * 270; i++) {
      const part = Math.floor(i / 480 / 15) * 32 + Math.floor((i % 480) / 15);
      for (let k = 0; k < 3; k++) levels[part * 3 + k] += data[i * 4 + k] / 225;
    }
    return levels.map(Math.round);
  };
  /** The parts of the picture every fourth tick of the move. (One view a battle: its fire is drawn once a frame.) */
  const film = (id, size) => {
    const { b, user, foe, moves: own } = duel('mew', id, { chance: false }),
      canvas = document.createElement('canvas'),
      draw = engine.makeView(canvas, b, { scale: size, hud: false, plates: () => false, viewer: () => -1 }),
      shown = [];
    if (size > 1) Object.assign(canvas, { width: canvas.width * size, height: canvas.height * size });
    Object.assign(foe, { maxHp: 1e5, hp: 1e5 });
    Object.assign(user, { x: foe.x - 120, y: foe.y });
    start(b, user, foe, own[0]);
    for (let tick = 1; tick <= 160; tick++) {
      b.step();
      if (tick % 4) continue;
      draw();
      shown.push(...partsOf(canvas));
    }
    return shown;
  };
  return moves.map((id) => {
    const whole = film(id, 1);
    return [id, ...sizes.map((size) => film(id, size).reduce((most, level, i) => Math.max(most, Math.abs(level - whole[i])), 0))];
  });
}

test('a view of another size shows what the whole one does, heat and shocks where they are', async () => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(server.url + '/manifest.json');
    await page.evaluate(`(${setUpDuels})(['mew'], ['slowbro'])`);
    const off = await page.evaluate(`(${compareInPage})(${JSON.stringify(MOVES)}, ${JSON.stringify(SIZES)})`);
    for (const [id, ...most] of off) assert.ok(Math.max(...most) <= MOST, `${id}: off by ${most.join(' and ')}`);
  } finally {
    await chrome.close();
    server.stop();
  }
});
