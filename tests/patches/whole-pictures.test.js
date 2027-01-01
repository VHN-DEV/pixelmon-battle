// A picture of a battle (engine patches 134-whole-pictures, 129-sharp-views, 34-living-flames, 09-water-moves), in the engine, in headless Chrome:
// a drawing that fails spoils its own picture and no other, the moves whose drawing failed no longer do, and what made a phone stutter stays
// light: counted in calls to the canvas, which are the same on every computer.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');
const { setUpDuels } = require('../browser/duels');

/** Moves that failed, and who used them: Wailord's Surf by a small Pokémon, Smack Down and Sludge Bomb by a giant. */
const FAILED = [
  ['mew', 'wailord:Surf', 12],
  ['wailord', 'rkMoves1127:Smack Down', 40],
  ['wailord', 'accelgorJJ:Sludge Bomb', 60],
];
/** Most calls of a kind in one picture: the screen drawn on itself was up to 91 and 55 times, a wave 18,700 rectangles. */
const LIGHT = [
  ['rkW2bronzongSP:Trick Room', 'onItself', 4],
  ['torkoal:Overheat', 'onItself', 0],
  ['pikachuRG51:Surf', 'rectangles', 14500],
];

// Runs inside the page (sent as source text)
function drawInPage(failed, light) {
  const { engine, duel, start } = window;
  const filmed = (who, id, apart) => {
    const { b, user, foe, moves } = duel(who, id, { chance: false }),
      canvas = document.createElement('canvas'),
      draw = engine.makeView(canvas, b, { viewer: () => -1, plates: () => true });
    Object.assign(foe, { maxHp: 1e5, hp: 1e5 });
    Object.assign(user, { x: foe.x - apart, y: foe.y });
    return { b, user, foe, move: moves[0], canvas, draw };
  };
  /** How many pixels of the picture are not those of `before`. */
  const pixels = (canvas) => new Uint32Array(canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data.buffer);
  const unlike = (before, after) => before.reduce((n, pixel, i) => n + (pixel !== after[i]), 0);

  // The same moment three times: as it is, with a drawing that fails after it has set the canvas up for itself, and without that again.
  // (Not Mew: the power round its body moves with every picture. And what an arena has standing on it is painted over the first few.)
  const still = filmed('wailord', 'pikachuRG51:Surf', 220);
  for (let i = 0; i < 6; i++) still.draw();
  const before = pixels(still.canvas);
  still.b.visual({
    layer: 'top',
    life: 2,
    draw(ctx) {
      ctx.save();
      ctx.save();
      ctx.globalAlpha = 0.2;
      ctx.globalCompositeOperation = 'lighter';
      ctx.filter = 'invert(1)';
      ctx.translate(200, 100);
      ctx.beginPath();
      ctx.rect(0, 0, 9, 9);
      ctx.clip();
      ctx.ellipse(0, 0, -1, 1, 0, 0, 7);
    },
  });
  let isBroken = false;
  try {
    still.draw();
  } catch {
    isBroken = true;
  }
  still.b.visuals.pop();
  still.draw();
  const result = { isBroken, spoilt: unlike(before, pixels(still.canvas)), fails: [], most: {} };

  for (const [who, id, ticks] of failed) {
    const { b, user, foe, move, draw } = filmed(who, id, who === 'mew' ? 60 : 220);
    start(b, user, foe, move);
    for (let tick = 1; tick <= ticks; tick++) {
      b.step();
      try {
        draw();
      } catch (error) {
        result.fails.push(`${id} by ${who}, tick ${tick}: ${error.message}`);
      }
    }
  }

  const proto = CanvasRenderingContext2D.prototype,
    { drawImage, fillRect } = proto,
    count = {};
  proto.drawImage = function (picture, ...place) {
    if (picture === this.canvas) count.onItself++;
    return drawImage.call(this, picture, ...place);
  };
  proto.fillRect = function (...box) {
    count.rectangles++;
    return fillRect.apply(this, box);
  };
  for (const [id, kind] of light) {
    const { b, user, foe, move, draw } = filmed('wailord', id, 220);
    start(b, user, foe, move);
    result.most[id] = 0;
    for (let tick = 1; tick <= 160; tick++) {
      b.step();
      Object.assign(count, { onItself: 0, rectangles: 0 });
      if (tick % 2 === 0) draw();
      result.most[id] = Math.max(result.most[id], count[kind]);
    }
  }
  Object.assign(proto, { drawImage, fillRect });
  return result;
}

let server, chrome, result;
test.before(async () => {
  server = await startTestServer();
  chrome = await launchChrome();
  const page = await chrome.newPage();
  await page.goto(server.url + '/manifest.json');
  await page.evaluate(`(${setUpDuels})(['mew', 'wailord'], ['slowbro'])`);
  result = await page.evaluate(`(${drawInPage})(${JSON.stringify(FAILED)}, ${JSON.stringify(LIGHT)})`);
});
test.after(async () => {
  await chrome?.close();
  server?.stop();
});

test('a drawing that fails spoils its own picture only', () => {
  assert.ok(result.isBroken, 'it did fail');
  assert.strictEqual(result.spoilt, 0, 'pixels of the next picture that are not as before');
});

test('no picture of Surf by a small Pokémon or of Smack Down by a giant breaks off', () => assert.deepStrictEqual(result.fails, []));

for (const [id, kind, most] of LIGHT)
  test(`${id}: at most ${most} ${kind} a picture`, () => assert.ok(result.most[id] <= most, `${result.most[id]}`));
