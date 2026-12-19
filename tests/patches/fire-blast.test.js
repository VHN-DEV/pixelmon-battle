// Fire Blast's fire (engine/patches/33-fire-blast/prelude.js): the ball grows steadily from a spark; the burst reads as 大 and burns
// out to nothing.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const read = (patch) => fs.readFileSync(path.join(__dirname, '../../engine/patches', patch, 'prelude.js'), 'utf8');
const { pbDrawFireBlast, pbFireBlastBurst, PB_FIRE_BLAST } = new Function(
  `${['07-legend-moves', '09-water-moves', '33-fire-blast'].map(read).join('\n')}; return { pbDrawFireBlast, pbFireBlastBurst, PB_FIRE_BLAST };`,
)();
const glow = () => {};

/** A canvas that keeps the pixels lit, as 'x,y' (pbWaterPixels draws them as 1-high rects). */
function recordingCanvas() {
  const pixels = new Set();
  return {
    pixels,
    beginPath() {},
    fill() {},
    rect: (x, y, w) => {
      for (let i = 0; i < w; i++) pixels.add(`${x + i},${y}`);
    },
  };
}

/** The pixels of the burst over (0, 0) `age` ticks after it opened. */
function burstAt(age) {
  const visuals = [],
    ctx = recordingCanvas();
  pbFireBlastBurst({ visual: (v) => visuals.push(v), fx: { add() {} } }, { x: 0, y: 0 }, 30, glow);
  visuals[0].draw(ctx, age, age);
  return ctx.pixels;
}

test('the gathering ball grows steadily from a spark', () => {
  const sizes = [0.05, 0.25, 0.5, 0.75, 1].map((orb) => {
    const ctx = recordingCanvas();
    pbDrawFireBlast(ctx, 10, { orb, ox: 0, oy: 0, tr: [] }, 0, glow);
    return ctx.pixels.size;
  });
  assert.ok(sizes[0] < 10, `starts at ${sizes[0]} pixels, not a spark`);
  for (let i = 1; i < sizes.length; i++) assert.ok(sizes[i] > sizes[i - 1], `does not grow: ${sizes.join(', ')} pixels`);
});

test('the gathering ball never licks back over the head, whichever way the user faces', () => {
  for (const facing of [0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4, Math.PI, -Math.PI / 2])
    for (let t = 0; t < 60; t += 6) {
      const ctx = recordingCanvas();
      pbDrawFireBlast(ctx, t, { orb: 1, ox: 0, oy: 0, tr: [] }, facing, glow);
      const back = Math.max(
        ...[...ctx.pixels].map((p) => p.split(',').map(Number)).map(([x, y]) => -x * Math.cos(facing) - y * Math.sin(facing)),
      );
      // The ball sits its radius + 3 ahead of the tip of the head (pbFireBlastSpot, pbLmOrbAtMouth): a wisp may reach 4 further.
      assert.ok(back <= PB_FIRE_BLAST.ballRadius + 7, `facing ${facing.toFixed(2)}, frame ${t}: fire ${back.toFixed(0)} back`);
    }
});

test('the burst reads as 大: fire along its five strokes, none between its legs', () => {
  const pixels = burstAt(16),
    scale = PB_FIRE_BLAST.burstScale,
    lit = (x, y) => pixels.has(`${Math.round(x * scale)},${Math.round(y * scale)}`);
  for (const [x, y] of PB_FIRE_BLAST.strokes) assert.ok(lit(x * 0.8, y * 0.8), `no fire along the stroke to (${x}, ${y})`);
  assert.ok(!lit(0, 46), 'fire between the legs');
});

test('the burst burns out to nothing, leaving no outline', () => {
  const { burn, life } = PB_FIRE_BLAST.burst,
    sizes = [burn, burn + 12, life - 8, life].map((age) => burstAt(age).size);
  for (let i = 1; i < sizes.length; i++) assert.ok(sizes[i] < sizes[i - 1], `does not burn out: ${sizes.join(', ')} pixels`);
  assert.strictEqual(sizes.at(-1), 0);
});
