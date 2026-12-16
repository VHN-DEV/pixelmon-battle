// The recall's beam and timing (engine/patches/08-recall-beam/prelude.js): the beam starts at the ball, snakes only on its way out,
// is held straight on the Pokémon once it touches (within a screen pixel 5 ticks after: 0.2 units at the battle's zoom of 4 at most);
// the Pokémon is red only after the touch, and recallT stays above 0 throughout.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/08-recall-beam/prelude.js'), 'utf8');
const { pbRecallPath, pbRecallRun, pbRecallTint, PB_RECALL } = new Function(
  `${source}; return { pbRecallPath, pbRecallRun, pbRecallTint, PB_RECALL };`,
)();

const ball = { x: 14, y: 120 }, mon = { x: 230, y: 96 };
/** The farthest a point of the beam is from the straight line ball → mon. */
const bend = (points) => {
  const length = Math.hypot(mon.x - ball.x, mon.y - ball.y);
  return Math.max(...points.map((p) => Math.abs(((p.x - ball.x) * (mon.y - ball.y) - (p.y - ball.y) * (mon.x - ball.x)) / length)));
};

test('the beam snakes out, then holds straight on the Pokémon', () => {
  for (const life of [22, 15, 16]) {
    const contact = PB_RECALL.shot * life;
    for (let age = 0; age < life; age++) {
      const points = pbRecallPath(ball, mon, age, life), first = points[0], last = points[points.length - 1];
      assert.ok(points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)), `life ${life}, age ${age}: not a number`);
      assert.ok(Math.hypot(first.x - ball.x, first.y - ball.y) < 1e-9, `life ${life}, age ${age}: does not start at the ball`);
      if (age > 1 && age < contact) assert.ok(bend(points) > 1, `life ${life}, age ${age}: straight on its way out`);
      if (age >= contact && age < PB_RECALL.orb[0] * life)
        assert.ok(Math.hypot(last.x - mon.x, last.y - mon.y) < 1e-9, `life ${life}, age ${age}: lets go of the Pokémon`);
      if (age >= contact + 5) assert.ok(bend(points) < 0.2, `life ${life}, age ${age}: not straight after the touch`);
    }
  }
});

test('the Pokémon is red only after the touch, and stays recalled to the end', () => {
  for (const life of [22, 15, 16]) {
    const mon = {}, run = pbRecallRun(mon, life), seen = [];
    for (let step = run.next(); !step.done; step = run.next()) seen.push({ size: mon.recallT, tint: mon.pbRecallTint });
    assert.strictEqual(seen.length, life);
    assert.ok(seen.every((s) => s.size > 0), `life ${life}: recallT drops to 0 before the end`);
    assert.strictEqual(seen[0].size, 22, `life ${life}: not full size at first`);
    assert.ok(seen[life - 1].size < 1, `life ${life}: does not shrink`);
    assert.strictEqual(pbRecallTint(0, life), 0, `life ${life}: red before the beam touches`);
    assert.ok(seen[life - 1].tint > 0.9, `life ${life}: not red at the end`);
    assert.ok(!('pbRecallTint' in mon), `life ${life}: tint left on the fighter`);
  }
});
