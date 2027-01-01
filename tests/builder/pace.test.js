// The battle's clock (src/offline/js/pace.js): even on every screen, and no leap ahead after a stall. And the watch on a device that
// paints too slowly for a picture with all the screen's pixels.
const test = require('node:test');
const assert = require('node:assert');

/** The ticks of each frame on a screen of `rate` Hz, its times rounded to 0.1 ms as the browser tells them. */
async function play(rate, frames) {
  const { battleClock } = await import('../../src/offline/js/pace.js'),
    ticksOf = battleClock(),
    at = (n) => Math.round((n * 10000) / rate) / 10;
  return Array.from({ length: frames }, (_, n) => ticksOf(at(n + 1) - at(n)));
}

test('a 60 Hz screen plays one tick a frame, a 120 Hz one every other frame', async () => {
  assert.deepEqual([...new Set(await play(60, 900))], [1]);
  const ticks = await play(120, 900);
  assert.ok(
    ticks.every((n, i) => n === (i % 2 ? 1 : 0)),
    ticks.slice(0, 20).join(' '),
  );
});

test('60 ticks a second on any screen', async () => {
  for (const rate of [30, 48, 59.94, 75, 90, 144, 165, 240]) {
    const sum = (await play(rate, Math.round(rate * 20))).reduce((a, b) => a + b);
    assert.ok(Math.abs(sum - 1200) <= 6, `${rate} Hz: ${sum} ticks in 20 s`);
  }
});

test('after a stall the battle goes on from where it stood', async () => {
  const { battleClock } = await import('../../src/offline/js/pace.js'),
    ticksOf = battleClock();
  ticksOf(16.7);
  assert.equal(ticksOf(2000), 5);
  assert.equal(ticksOf(16.7), 1);
  assert.equal(ticksOf(-3), 0); // (the first frame may be older than the clock's start)
});

test('painting is too slow once many frames were late with the page itself idle', async () => {
  const { paintingWatch } = await import('../../src/offline/js/pace.js'),
    slowAfter = (ms, scriptMs, frames = 600) => {
      const isSlow = paintingWatch();
      for (let n = 1; n <= frames; n++) if (isSlow(ms, scriptMs)) return n;
      return 0;
    };
  assert.equal(slowAfter(33.3, 6), 91);
  assert.equal(slowAfter(16.7, 6), 0);
  assert.equal(slowAfter(50, 40), 0); // (its own code is what takes the time: fewer pixels would not help)
  const isSlow = paintingWatch();
  assert.ok(Array.from({ length: 600 }, (_, n) => isSlow(n % 3 ? 16.7 : 33.3, 6)).every((slow) => !slow)); // (a frame missed now and then)
});
