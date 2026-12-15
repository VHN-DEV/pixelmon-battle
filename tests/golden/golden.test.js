// The engine must replay every golden scenario exactly as recorded in baseline.json (see golden.js).
const test = require('node:test');
const assert = require('node:assert');
const { runGolden, readBaseline, LIMITS } = require('./golden');

test('engine replays the golden battles tick for tick', { timeout: 15 * 60_000 }, async (t) => {
  const baseline = readBaseline();
  assert.deepStrictEqual(LIMITS, baseline.limits, 'golden.js LIMITS changed: record a new baseline (node tests/golden/golden.js --record)');
  const results = await runGolden({ log: (line) => t.diagnostic(line) });

  for (const [name, expected] of Object.entries(baseline.results)) {
    const actual = results[name];
    assert.ok(actual, `${name}: scenario missing (scenarios.js changed? record a new baseline)`);
    assert.deepStrictEqual(actual.pageErrors, [], `${name}: errors in the page`);
    const firstDifferent = expected.checkpoints.findIndex((hash, index) => actual.checkpoints[index] !== hash);
    if (firstDifferent !== -1 || actual.checkpoints.length !== expected.checkpoints.length) {
      const at = firstDifferent === -1 ? Math.min(actual.checkpoints.length, expected.checkpoints.length) : firstDifferent;
      const fromTick = at * LIMITS.ticksPerCheckpoint;
      assert.fail(
        `${name}: the battle differs from tick ${fromTick} to ${fromTick + LIMITS.ticksPerCheckpoint} (second ${at} of game time); ` +
          `recorded ${expected.ticks} ticks, side ${expected.winnerSide} won; now ${actual.ticks} ticks, side ${actual.winnerSide} won`,
      );
    }
    assert.strictEqual(actual.winnerSide, expected.winnerSide, `${name}: another winner`);
  }
});
