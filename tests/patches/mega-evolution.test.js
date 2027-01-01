// Mega Evolution as in the anime (engine/patches/49-mega-evolution/prelude.js): the strands of light tie the two stones together
// whatever lies between them, and the sequence takes as long as the engine's, changes the form once, in the light, and gives the
// battle back as it was. Rayquaza does it by itself, without its trainer (rayquaza.js); Primal Reversion (primal.js) does the same in its gem.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const patches = path.join(__dirname, '../../engine/patches');
const source = [
  '07-legend-moves/prelude.js',
  '09-water-moves/prelude.js',
  '33-fire-blast/prelude.js',
  '49-mega-evolution/prelude.js',
  '49-mega-evolution/rayquaza.js',
  '49-mega-evolution/primal.js',
  '68-lively-hp-bar/prelude.js',
  '72-battle-header/prelude.js',
  '132-called-by-name/prelude.js',
]
  .map((file) => fs.readFileSync(path.join(patches, file), 'utf8'))
  .join('\n');
const {
  pbMegaStrand,
  pbMegaStrandPoints,
  pbMegaEvolution,
  pbPrimalReversion,
  pbMegaGrowth,
  pbLightSheet,
  pbDrawMegaLink,
  PB_MEGA_BLUE,
  PB_MEGA_STRANDS,
  PB_MEGA_TICKS,
  PB_PRIMAL_TICKS,
  PB_PRIMAL_FACETS,
} = new Function(
  'PB_TRAINER_SCALE',
  `${source}; return { pbMegaStrand, pbMegaStrandPoints, pbMegaEvolution, pbPrimalReversion, pbMegaGrowth, pbLightSheet, pbDrawMegaLink, PB_MEGA_BLUE,
    PB_MEGA_STRANDS, PB_MEGA_TICKS, PB_PRIMAL_TICKS, PB_PRIMAL_FACETS };`,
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

test('strands right across the arena are drawn in no more pieces than short ones: they made the game stutter', () => {
  const pieces = (distance) => {
    let count = 0;
    const ctx = { save() {}, restore() {}, scale() {}, beginPath() {}, fill() {}, rect: () => void count++ };
    pbDrawMegaLink(ctx, { x: 0, y: 0 }, { x: distance * 0.3, y: distance * 0.95 }, 60, 60, 1, PB_MEGA_BLUE);
    return count;
  };
  assert.ok(pieces(1300) < 1.5 * pieces(400), `${pieces(1300)}, near by ${pieces(400)}`);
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

test('the facets of the gem lie side by side: no gap, no overlap', () => {
  // Every shade is one row's run of pixels; a pixel painted by two facets would keep the higher level alone.
  const size = 60,
    sheets = PB_PRIMAL_FACETS.map(({ corners }) => {
      const pixels = new Set(),
        sheet = pbLightSheet(-size, -size, size, size),
        ctx = { save() {}, restore() {}, beginPath() {}, fill() {}, rect: (x, y, w) => { for (let i = 0; i < w; i++) pixels.add(`${x + i},${y}`); } }; // prettier-ignore
      sheet.fill(
        corners.map(([x, y]) => [x * size, y * size]),
        1,
      );
      sheet.draw(ctx, [null, [[0, 0, 0], 1]]);
      return pixels;
    }),
    all = new Set(sheets.flatMap((pixels) => [...pixels]));
  assert.strictEqual(
    sheets.reduce((sum, pixels) => sum + pixels.size, 0),
    all.size,
    'two facets share a pixel',
  );
  for (let y = -50; y <= 50; y++)
    for (let x = -50; x <= 50; x++) if (Math.hypot(x, y) < size * 0.85) assert.ok(all.has(`${x},${y}`), `a hole at ${x},${y}`);
});

for (const { name, form, sequence, ticks: expected, changeAt, title, line, byItself } of [
  ...['LUCARIO', 'RAYQUAZA'].map((name) => ({
    name,
    form: { name: `${name} (MEGA)` },
    sequence: pbMegaEvolution,
    ticks: answer + link + light + reveal,
    changeAt: answer + link + shape,
    title: `MEGA ${name}!`,
    line: `${name} MEGA EVOLVED!`,
    byItself: name === 'RAYQUAZA',
  })),
  ...['KYOGRE', 'GROUDON'].map((name) => ({
    name,
    form: { name: `PRIMAL ${name}` },
    sequence: pbPrimalReversion,
    ticks: PB_PRIMAL_TICKS.light + PB_PRIMAL_TICKS.gem + PB_PRIMAL_TICKS.dark + PB_PRIMAL_TICKS.reveal,
    changeAt: PB_PRIMAL_TICKS.light + PB_PRIMAL_TICKS.gem + PB_PRIMAL_TICKS.change,
    title: `PRIMAL ${name}!`,
    line: `${name}'S PRIMAL REVERSION!`,
  })),
])
  test(`${form.name}: the sequence changes the form once, out of sight, and ends as it began`, () => {
    const calls = [],
      note = (name) => () => void calls.push(name),
      tr = { x: 0, y: 0, anim: 'idle' };
    const f = {
      name,
      x: 100,
      y: 0,
      z: 0,
      hp: 50,
      maxHp: 100,
      bodyH: 40,
      radius: 12,
      alpha: 1,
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
    const run = sequence(b, team, f, form, {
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
      if (byItself) assert.strictEqual(tr.anim, 'idle', 'its trainer raises no Key Stone');
      if (changedAt === null && f.spec === form) changedAt = ticks - 1;
    }
    assert.strictEqual(ticks, expected);
    assert.strictEqual(ticks, 335, "not as long as the engine's own");
    assert.strictEqual(changedAt, changeAt);
    assert.deepStrictEqual(calls, [...(byItself ? [] : ['call']), 'evolve', 'settle']);
    assert.deepStrictEqual(texts, [title, line]);
    assert.deepStrictEqual([b.cinematic, f.megaing, f.megaGlow, f.alpha, f.sx, f.sy, tr.anim], [false, false, 0, 1, 1, 1, 'idle']);
    assert.strictEqual(b.pbMegaShot, null, 'the camera stays on it');
    assert.ok(
      b.visuals.every((visual) => visual.dead),
      'a drawing is left behind',
    );
  });
