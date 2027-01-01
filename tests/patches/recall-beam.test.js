// The recall's look and timing (engine/patches/08-recall-beam/prelude.js): the energy starts at the ball, waves all the time, and is held
// on the Pokémon once it touches; it runs over the Pokémon only after the touch, which then melts and is drawn in to the ball, and
// recallT stays above 0 throughout.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

// (the page's own, for the pictures of the energy: here nothing is drawn)
globalThis.ImageData = class {};
globalThis.document = { createElement: () => ({ getContext: () => ({ putImageData() {}, createPattern: () => ({}) }) }) };
const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/08-recall-beam/prelude.js'), 'utf8');
const { pbRecallPath, pbRecallRun, pbRecallTint, pbRecallPull, pbRecallLight, pbRecallLumps, pbPlasmaPixels, PB_RECALL, PB_RECALL_TICKS, PB_PLASMA, PB_PLASMA_RED } = new Function(
  `${source}; return { pbRecallPath, pbRecallRun, pbRecallTint, pbRecallPull, pbRecallLight, pbRecallLumps, pbPlasmaPixels, PB_RECALL, PB_RECALL_TICKS, PB_PLASMA, PB_PLASMA_RED };`,
)();

const ball = { x: 14, y: 120 }, mon = { x: 230, y: 96 };
/** The farthest a point of the beam is from the straight line ball → mon. */
const bend = (points) => {
  const length = Math.hypot(mon.x - ball.x, mon.y - ball.y);
  return Math.max(...points.map((p) => Math.abs(((p.x - ball.x) * (mon.y - ball.y) - (p.y - ball.y) * (mon.x - ball.x)) / length)));
};

test('the energy snakes out, then holds on to the Pokémon, waving', () => {
  for (const life of [PB_RECALL_TICKS, 15, 16]) {
    const contact = PB_RECALL.shot * life;
    for (let age = 0; age < life; age++) {
      const points = pbRecallPath(ball, mon, age, life), first = points[0], last = points[points.length - 1];
      assert.ok(points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)), `life ${life}, age ${age}: not a number`);
      assert.ok(Math.hypot(first.x - ball.x, first.y - ball.y) < 1e-9, `life ${life}, age ${age}: does not start at the ball`);
      if (age > 1 && age < contact) assert.ok(bend(points) > 1, `life ${life}, age ${age}: straight on its way out`);
      if (age >= contact && age < PB_RECALL.drawIn[0] * life)
        assert.ok(Math.hypot(last.x - mon.x, last.y - mon.y) < 1e-9, `life ${life}, age ${age}: lets go of the Pokémon`);
      if (age >= contact + 3) assert.ok(bend(points) > 2, `life ${life}, age ${age}: stiff after the touch`);
    }
  }
});

test('there is light on the Pokémon only after the touch, and it stays recalled to the end', () => {
  for (const life of [PB_RECALL_TICKS, 15, 16]) {
    const mon = {}, run = pbRecallRun(mon, life), seen = [];
    for (let step = run.next(); !step.done; step = run.next()) seen.push({ size: mon.recallT, tint: mon.pbRecallTint });
    assert.strictEqual(seen.length, life);
    assert.ok(seen.every((s) => s.size > 0), `life ${life}: recallT drops to 0 before the end`);
    assert.strictEqual(seen[0].size, 22, `life ${life}: not full size at first`);
    assert.ok(seen[life - 1].size < 1, `life ${life}: does not shrink`);
    assert.strictEqual(pbRecallTint(0, life), 0, `life ${life}: lit before the beam touches`);
    assert.ok(seen[life - 1].tint > 0.9, `life ${life}: not lit at the end`);
    assert.ok(seen.every((s) => !s.tint || s.size / 22 <= 0.95), `life ${life}: its aura shows on the light`);
    assert.ok(!('pbRecallTint' in mon || 'pbRecall' in mon), `life ${life}: light left on the fighter`);
  }
});

test('energy runs over the whole Pokémon from the side of the ball, before it is drawn in to the ball', () => {
  const at = (p) => ({ x: 230, y: 120, z: 0, bodyH: 48, radius: 15, scale: 1, pbRecall: { p, ball } });
  /** The corners of what is filled at p. */
  const covered = (p) => {
    const corners = [], note = (x, y, w = 0, h = 0) => corners.push([x, y], [x + w, y + h]), fills = [];
    const ctx = new Proxy({ lineTo: note, rect: note, fill: () => fills.push(corners.length) }, { get: (on, name) => on[name] ?? (() => {}), set: () => true });
    pbRecallLight(at(p)).pbPaint(ctx, { x: 20, y: 40 }, 1, 60, 50);
    return corners.slice(0, fills[0]);
  };
  const [from, to] = PB_RECALL.cover, right = (p) => Math.max(...covered(p).map(([x]) => x));
  assert.ok(right(from) < 20 && right(from) < right((from + to) / 2), 'it does not begin on the side of the ball');
  assert.deepStrictEqual(covered(to), [[0, 0], [60, 50]], 'not all of it covered');
  assert.ok(to <= PB_RECALL.melt[0] && to <= PB_RECALL.drawIn[0], 'melts before it is covered');

  assert.ok(Math.abs(pbRecallPull(at(PB_RECALL.drawIn[0])).x) < 1e-9);
  const { x, y } = pbRecallPull(at(PB_RECALL.drawIn[1]));
  assert.ok(Math.hypot(230 + x - ball.x, 96 + y - ball.y) < 1e-9, 'it does not end in the ball');
  assert.deepStrictEqual(pbRecallPull({}), { x: 0, y: 0 });
});

test('it melts into lumps, which all end in the ball', () => {
  const fighter = { ...mon, z: 0, bodyH: 48, radius: 15 }, life = PB_RECALL_TICKS;
  const lumpsAt = (p) => pbRecallLumps(fighter, pbRecallPath(ball, mon, p * life, life), p * life, life);
  const far = (p) => Math.max(...lumpsAt(p).map((lump) => Math.hypot(lump.x - ball.x, lump.y - ball.y)));
  const size = (p) => Math.max(...lumpsAt(p).map((lump) => lump.r));
  assert.ok(size(PB_RECALL.cover[1]) < 6 && size(PB_RECALL.melt[1]) > 10, 'it does not swell');
  const ends = PB_RECALL.drawIn[1];
  assert.ok(far(ends - 0.03) < 0.5 * far(PB_RECALL.drawIn[0]), 'the last of it is not on its way');
  assert.deepStrictEqual(lumpsAt(ends).filter((lump) => Math.hypot(lump.x - ball.x, lump.y - ball.y) > 1), [], 'some of it is left outside');
  for (let p = 0; p < 1; p += 0.01) assert.ok(lumpsAt(p).every(({ x, y, r }) => Number.isFinite(x + y + r) && r >= 0), `p ${p}: not a lump`);
});

test('the energy goes on over the edges of its picture, in all its shades', () => {
  const { size, pictures } = PB_PLASMA, shade = (data, x, y) => PB_PLASMA_RED.shades.findIndex((rgb) => rgb[1] === data[(y * size + x) * 4 + 1]);
  for (let picture = 0; picture < pictures; picture++) {
    const data = pbPlasmaPixels(PB_PLASMA_RED, picture), steps = (x0, x1) => Array.from({ length: size }, (_, y) => Math.abs(shade(data, x0, y) - shade(data, x1, y))).reduce((a, b) => a + b);
    assert.deepStrictEqual([0, 1, 2, 3].filter((n) => !data.some((_, i) => i % 4 === 0 && shade(data, (i / 4) % size, Math.floor(i / 4 / size)) === n)), [], `picture ${picture}: a shade is missing`);
    assert.ok(steps(size - 1, 0) < 2 * steps(20, 21) + 12, `picture ${picture}: a seam`);
  }
});
