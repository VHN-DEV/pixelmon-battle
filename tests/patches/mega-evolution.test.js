// Mega Evolution as in the anime (engine/patches/49-mega-evolution/prelude.js): the strands of light tie the two stones together
// whatever lies between them, and the sequence takes as long as the engine's, changes the form once, in the light, and gives the
// battle back as it was.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const patches = path.join(__dirname, '../../engine/patches');
const source = ['07-legend-moves', '09-water-moves', '49-mega-evolution']
  .map((name) => fs.readFileSync(path.join(patches, name, 'prelude.js'), 'utf8'))
  .join('\n');
const { pbMegaStrand, pbMegaStrandPoints, pbMegaEvolution, pbMegaGrowth, PB_MEGA_STRANDS, PB_MEGA_TICKS } = new Function(
  'PB_TRAINER_SCALE',
  `${source}; return { pbMegaStrand, pbMegaStrandPoints, pbMegaEvolution, pbMegaGrowth, PB_MEGA_STRANDS, PB_MEGA_TICKS };`,
)(1.36);
const { answer, link, light, reveal, shape } = PB_MEGA_TICKS;

test('every strand runs from the Key Stone to the Mega Stone without a break', () => {
  const key = { x: 40, y: 90 };
  for (const stone of [{ x: 190, y: 100 }, { x: 60, y: 20 }, { x: 520, y: 300 }, { x: 41, y: 90 }, { ...key }])
    for (const open of [1, 0.5, 0.1])
      for (let i = 0; i < PB_MEGA_STRANDS; i++) {
        const steps = 200,
          points = pbMegaStrandPoints(pbMegaStrand(key, stone, i, open, 30), steps),
          distance = Math.hypot(stone.x - key.x, stone.y - key.y);
        assert.ok(
          points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)),
          'not a number',
        );
        for (const [end, at] of [
          [points[0], key],
          [points[steps], stone],
        ])
          assert.ok(Math.hypot(end.x - at.x, end.y - at.y) < 1e-6, 'lets go of a stone');
        for (let n = 1; n <= steps; n++)
          assert.ok(
            Math.hypot(points[n].x - points[n - 1].x, points[n].y - points[n - 1].y) < 4 + distance / 20,
            `strand ${i} breaks at ${n}`,
          );
      }
});

test('the new form grows into its own height, whichever form is taller', () => {
  for (const [before, after] of [
    [51, 37],
    [21, 22],
    [40, 80],
  ]) {
    assert.ok(pbMegaGrowth(before, after, 0) < 0.9);
    assert.ok(Math.abs(pbMegaGrowth(before, after, light - shape) - 1) < 1e-9);
  }
});

test('the sequence changes the form once, in the light, and ends as it began', () => {
  const calls = [],
    note = (name) => () => void calls.push(name),
    tr = { x: 0, y: 0, anim: 'idle' },
    form = { name: 'RAYQUAZA (MEGA)' };
  const f = {
    name: 'RAYQUAZA',
    x: 100,
    y: 0,
    z: 0,
    hp: 50,
    maxHp: 100,
    bodyH: 40,
    radius: 12,
    sx: 1,
    sy: 1,
    ai: {},
    sp: { anims: {} },
    spec: {},
    play() {},
    face() {},
    setFlying() {},
    megaEvolve(spec) {
      calls.push('evolve');
      this.spec = spec;
      this.bodyH = 60;
    },
  };
  const texts = [];
  const b = {
    tick: 0,
    pbSmartCam: true,
    hitstopT: 0,
    visuals: [],
    decals: { crater() {} },
    fx: { add() {} },
    vrng: { range: (from) => from, int: (from) => from, pick: (list) => list[0] },
    abort() {},
    sfx() {},
    flash() {},
    shakeAdd() {},
    impactAt() {},
    text: (x, y, text) => texts.push(text),
    visual(visual) {
      this.visuals.push(visual);
      return visual;
    },
  };
  const team = { side: 0, tr, enteredAt: 0 };
  const run = pbMegaEvolution(b, team, f, form, {
    glow() {},
    middle: (m) => ({ x: m.x, y: m.y - m.bodyH / 2 }),
    callOut: note('call'),
    settle: note('settle'),
  });
  let ticks = 0,
    changedAt = null;
  while (!run.next().done) {
    ticks++;
    assert.ok(b.cinematic && f.megaing, 'the battle goes on meanwhile');
    assert.strictEqual(b.pbMegaShot.f, f, 'the camera is elsewhere');
    if (changedAt === null && f.spec === form) changedAt = ticks - 1;
  }
  assert.strictEqual(ticks, answer + link + light + reveal);
  assert.strictEqual(ticks, 335, "not as long as the engine's own");
  assert.strictEqual(changedAt, answer + link + shape);
  assert.deepStrictEqual(calls, ['call', 'evolve', 'settle']);
  assert.ok(texts.includes('MEGA RAYQUAZA!'), `its name: ${texts}`);
  assert.deepStrictEqual([b.cinematic, f.megaing, f.megaGlow, f.sx, f.sy, tr.anim], [false, false, 0, 1, 1, 'idle']);
  assert.strictEqual(b.pbMegaShot, null, 'the camera stays on it');
  assert.ok(
    b.visuals.every((visual) => visual.dead),
    'a drawing is left behind',
  );
});
