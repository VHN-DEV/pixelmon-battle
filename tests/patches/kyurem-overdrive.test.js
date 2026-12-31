// A fused Kyurem's Overdrive Idle (engine/patches/17-turbine-glow/prelude.js, pbTbOverdriveFrame): in its Overdrive its Idle
// loops past the first frame (its pose at rest), White Kyurem's in its artist's crouched Idle only once that has loaded and its
// tubes are in; at rest, frozen or in another anim it is drawn as the engine has it. White Kyurem's tubes drawn by hand on its
// standing frame (pbTbHandTubes) in its artist's style, under its wings and whites (pbTbHidden), no specks of them left
// (pbTbWithoutSpecks); Black Kyurem's as it is hurt and walks so too, without gold. Its Rotate's frames face as its Idle's turned
// (pbTbFacing).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/17-turbine-glow/prelude.js'), 'utf8');
const { pbTbOverdriveFrame, pbTbArtists } = new Function(`${source}; return { pbTbOverdriveFrame, pbTbArtists };`)();

const durations = [60, 10, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 10], // its artist's Idle: at rest, then 13 frames in Overdrive
  idle = { durations, total: durations.reduce((t, d) => t + d, 0) },
  fighter = (dex, into, animT, more = {}) => ({ spec: { dex }, sp: { anims: { Idle: idle, Walk: {} } }, pbOverdrive: into, animT, freezeFrame: null, ...more });

test("Black Kyurem's Overdrive Idle skips its pose at rest and loops", () => {
  const shown = (animT) => pbTbOverdriveFrame(fighter('0646-0001', 1, animT), idle);
  assert.deepStrictEqual(shown(0), { a: idle, i: 1 });
  assert.strictEqual(shown(9).i, 1);
  assert.strictEqual(shown(10).i, 2);
  assert.strictEqual(shown(41).i, 13);
  assert.strictEqual(shown(42).i, 1); // 42 ticks a loop: frames 1 to 13
  for (let t = 0; t < 200; t++) assert.ok(shown(t).i >= 1 && shown(t).i <= 13);
});

test('at rest, frozen or not standing, the engine draws its own frame', () => {
  assert.strictEqual(pbTbOverdriveFrame(fighter('0646-0001', 0, 5), idle), null);
  assert.strictEqual(pbTbOverdriveFrame(fighter('0646-0001', 1, 5, { freezeFrame: 0 }), idle), null);
  assert.strictEqual(pbTbOverdriveFrame(fighter('0646-0001', 1, 5), {}), null);
  assert.strictEqual(pbTbOverdriveFrame(fighter('0643', 1, 5), idle), null); // Reshiram has no tubes
});

test("White Kyurem crouches in its artist's Idle once loaded and in its Overdrive, his shiny one if shiny", () => {
  assert.strictEqual(pbTbOverdriveFrame(fighter('0646-0002', 1, 5), idle), null); // not loaded yet
  const normal = { durations, total: idle.total },
    shiny = { durations, total: idle.total };
  pbTbArtists.set('0646-0002', { tubes: {}, idle: [normal, shiny] });
  assert.strictEqual(pbTbOverdriveFrame(fighter('0646-0002', 0.5, 5), idle), null); // its tubes not in yet
  assert.deepStrictEqual(pbTbOverdriveFrame(fighter('0646-0002', 1, 10), idle), { a: normal, i: 2 });
  assert.strictEqual(pbTbOverdriveFrame(fighter('0646-0002', 1, 10, { rkShiny: true }), idle).a, shiny);
});

test("White Kyurem's hand-drawn tubes: a pair edged dark red, gold only on top, rows facing left mirrored", () => {
  const { pbTbHandTubes } = new Function(`${source}; return { pbTbHandTubes };`)(),
    drawn = { 2: [{ at: 'back', points: [[10, 10], [20, 6], [30, 10]] }] },
    tubes = pbTbHandTubes(drawn, 2, 40),
    at = new Map(tubes.map(([x, y, tone]) => [`${x},${y}`, tone]));
  assert.ok(tubes.every((p) => p[3] === 'back'));
  for (const [x, y, tone] of tubes)
    if (tone >= 1) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) assert.ok(at.has(`${x + dx},${y + dy}`)); // edged
  const core = tubes.filter((p) => p[2] >= 1),
    gold = tubes.filter((p) => p[2] === 2);
  assert.ok(gold.length > 0 && gold.every(([x, y]) => !core.some((p) => p[0] === x && p[1] === y - 2)));
  const mirrored = pbTbHandTubes(drawn, 6, 40).map(([x, y, tone]) => `${39 - x},${y},${tone}`).sort();
  assert.deepStrictEqual(mirrored, tubes.map(([x, y, tone]) => `${x},${y},${tone}`).sort());
  assert.deepStrictEqual(pbTbHandTubes(drawn, 0, 40), []); // no tubes drawn facing the viewer here
});

test("Black Kyurem's hand-drawn tubes: light blue where White Kyurem's are gold, its Cringe its Hurt's first row moved", () => {
  const { pbTbHandTubes, PB_TB_OVERDRIVE } = new Function(`${source}; return { pbTbHandTubes, PB_TB_OVERDRIVE };`)(),
    { Hurt, Cringe } = PB_TB_OVERDRIVE['0646-0001'].drawn,
    withGold = pbTbHandTubes(Hurt, 2, 104);
  assert.ok(withGold.some((p) => p[2] === 2));
  assert.deepStrictEqual(pbTbHandTubes(Hurt, 2, 104, 2), withGold.map(([x, y, tone, at]) => [x, y, Math.min(tone, 1), at]));
  const places = (tubes, dx, dy) => tubes.map(([x, y]) => `${x + dx},${y + dy}`).sort();
  assert.deepStrictEqual(places(pbTbHandTubes(Cringe, 0, 88, 2), 8, 4), places(pbTbHandTubes(Hurt, 0, 104, 2), 0, 0));
});

test("Black Kyurem's Walk: tubes of their own on its second and fourth frames, the rest moved as their lines' points are", () => {
  const { pbTbHandTubes, PB_TB_OVERDRIVE } = new Function(`${source}; return { pbTbHandTubes, PB_TB_OVERDRIVE };`)(),
    walk = PB_TB_OVERDRIVE['0646-0001'].drawn.Walk,
    places = (tubes) => tubes.map(([x, y]) => `${x},${y}`).sort();
  assert.notDeepStrictEqual(places(pbTbHandTubes(walk, 1, 104, 2, (p) => p, 1)), places(pbTbHandTubes(walk, 1, 104, 2)));
  assert.ok(pbTbHandTubes(walk, 7, 104, 2, (p) => p, 3).length > 0); // facing left: its rows facing right mirrored
  assert.deepStrictEqual(pbTbHandTubes(walk, 1, 104, 2, (p) => p, 2), []); // its third, posed as its first: carried from it
  const moved = pbTbHandTubes(walk, 2, 104, 2, ([x, y]) => [x + 3, y - 2]);
  assert.deepStrictEqual(places(moved), places(pbTbHandTubes(walk, 2, 104, 2).map(([x, y]) => [x + 3, y - 2])));
});

test("White Kyurem's tubes lie under its wings and whites, on its back over the rest of its body, normal or shiny", () => {
  const { pbTbHidden, PB_TURBINES } = new Function(`${source}; return { pbTbHidden, PB_TURBINES };`)(),
    under = new Set(PB_TURBINES['0646-0002'].tubes.under.map((rgb) => rgb.join())),
    // a row of a sheet: clear, its body, a dark line in its body, a wing's black edge, the wing (its ice), white
    hidden = (row, at) => {
      const px = new Uint8ClampedArray(row.flat());
      return row.map((_, n) => pbTbHidden(px, n * 4, row.length, at, under));
    },
    normal = [[0, 0, 0, 0], [144, 148, 155, 255], [46, 48, 54, 255], [0, 0, 0, 255], [178, 222, 238, 255], [232, 232, 248, 255]],
    shiny = [[0, 0, 0, 0], [99, 115, 99, 255], [46, 40, 48, 255], [0, 0, 0, 255], [199, 215, 243, 255], [232, 232, 248, 255]];
  for (const row of [normal, shiny]) {
    assert.deepStrictEqual(hidden(row, 'back'), [false, false, false, true, true, true]);
    assert.deepStrictEqual(hidden(row, 'behind'), [false, true, true, true, true, true]);
  }
  assert.deepStrictEqual(hidden(normal, undefined), [false, false, false, false, true, true]); // Black Kyurem's: under its whites and ice alone
});

test('no specks of a tube: pieces smaller than the least kept are dropped', () => {
  const { pbTbWithoutSpecks } = new Function(`${source}; return { pbTbWithoutSpecks };`)(),
    piece = [[2, 2, 1], [3, 2, 1], [4, 2, 1], [4, 3, 0]],
    speck = [[9, 9, 1], [9, 8, 0]];
  assert.deepStrictEqual(pbTbWithoutSpecks([...piece, ...speck], 20, 3), piece);
});

test('a Rotate frame faces as its Idle turned a step round each frame, the frames of other anims as their row', () => {
  const { pbTbFacing } = new Function(`${source}; return { pbTbFacing };`)(),
    rotate = { sheet: {} },
    anims = { Rotate: rotate, Walk: { sheet: {} } };
  assert.deepStrictEqual([0, 1, 2, 8].map((col) => pbTbFacing(rotate, anims, 2, col)), [2, 1, 0, 2]);
  assert.strictEqual(pbTbFacing(rotate, anims, 0, 3), 5);
  assert.strictEqual(pbTbFacing(anims.Walk, anims, 2, 3), 2);
});
