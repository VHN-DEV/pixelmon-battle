// The Poké Ball of a send-out (engine/patches/37-send-out-show: poke-ball.js, ball-kinds.js, prelude.js) and the kind each Pokémon gets
// (src/offline/js/ball-choice.js): the ball really opens, towards the Pokémon, and is back in the trainer's hand when it has come out.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const { register } = require('node:module');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.join(__dirname, '../..');
// (the page's modules name each other from the site's root)
const SRC = pathToFileURL(path.join(ROOT, 'src')).href;
register(
  `data:text/javascript,${encodeURIComponent(`export const resolve = (name, context, next) => next(name.startsWith('/shared/') ? ${JSON.stringify(SRC)} + name : name, context);`)}`,
);
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const NAMES =
  'pbPokeBallPixels, pbPokeBallStep, pbSendOutBallPath, pbSendOutBallBack, pbSendOutLook, pbBallKindOf, PB_BALL_KINDS, PB_SEND_OUT';
const engine = new Function(
  `${['08-recall-beam/prelude.js', '37-send-out-show/prelude.js', '37-send-out-show/ball-kinds.js', '37-send-out-show/poke-ball.js']
    .map((file) => read(`engine/patches/${file}`))
    .join('\n')}; return { ${NAMES} };`,
)();
const { pbPokeBallPixels, pbPokeBallStep, pbSendOutBallPath, pbSendOutBallBack, pbSendOutLook, pbBallKindOf, PB_BALL_KINDS, PB_SEND_OUT } =
  engine;

const PICTURE = { radius: 20, rays: 1 };
/** The colour [r, g, b, a] of the ball's picture at (x, y), in radii from its middle. */
const colourAt = ({ size, data }, x, y) => {
  const at = (Math.round(size / 2 + y * PICTURE.radius) * size + Math.round(size / 2 + x * PICTURE.radius)) * 4;
  return [...data.subarray(at, at + 4)];
};

test('shut it is a whole ball, its colour above and white below; open there is a gap at the mouth', () => {
  const shut = pbPokeBallPixels(0, false, 0, 'poke', PICTURE),
    open = pbPokeBallPixels(0, false, 1, 'poke', PICTURE);
  const [r, g, b] = colourAt(shut, -0.6, -0.35),
    white = colourAt(shut, -0.6, 0.35);
  assert.ok(r > 150 && g < 120 && b < 120, `red above: ${[r, g, b]}`);
  assert.ok(Math.max(...white) - Math.min(...white.slice(0, 3)) < 120 && white[1] > 100, `white below: ${white}`);
  assert.strictEqual(colourAt(shut, 0.6, 0)[3], 255);
  assert.strictEqual(colourAt(open, 0.6, 0)[3], 0, 'nothing between the open halves');
  assert.ok(colourAt(open, 0.1, -1.1)[3] && colourAt(open, 0.1, 1.1)[3], 'each half has swung out past the shut ball');
});

test('opening to the left, it keeps its colour on top', () => {
  const [r, g] = colourAt(pbPokeBallPixels(Math.PI, true, 0, 'poke', PICTURE), 0.2, -0.5);
  assert.ok(r > 150 && g < 120);
});

test('it comes to rest over the Pokémon, on its trainer’s side, its mouth to the Pokémon', () => {
  const spot = { x: 100, y: 60 },
    mon = { radius: 12, bodyH: 30 };
  for (const hand of [
    { x: 60, y: 60 },
    { x: 140, y: 60 },
  ]) {
    const ball = {};
    pbSendOutBallPath(ball, hand, spot, 0, mon);
    assert.deepStrictEqual([ball.x, ball.y, ball.z], [hand.x, hand.y, 14]);
    pbSendOutBallPath(ball, hand, spot, 1, mon);
    assert.strictEqual(Math.sign(ball.x - spot.x), Math.sign(hand.x - spot.x));
    assert.ok(ball.z > mon.bodyH);
    const [toX, toY] = [spot.x - ball.x, ball.z - mon.bodyH / 2],
      length = Math.hypot(toX, toY);
    assert.ok((Math.cos(ball.rot) * toX + Math.sin(ball.rot) * toY) / length > 0.999);
    assert.strictEqual(ball.isFlipped, toX < 0);
  }
  const ball = {};
  pbSendOutBallPath(ball, { x: 60, y: 60 }, spot, 1, { ...mon, pbEntry() {} });
  assert.deepStrictEqual([ball.x, ball.y], [spot.x, spot.y], 'right over the spot for one that comes out its own way');
});

test('it opens, shuts again and is in the hand when the Pokémon has its own colours', () => {
  const team = { side: 0, tr: { x: 20, y: 60 } },
    ball = { x: 80, y: 60, z: 40, rot: 1, radius: 5, open: true },
    back = pbSendOutBallBack(team, ball),
    lids = [];
  let ticks = 0;
  for (; !back.next().done; ticks++) lids.push((pbPokeBallStep(ball), ball.lid));
  assert.strictEqual(ticks, PB_SEND_OUT.opens + PB_SEND_OUT.appear);
  assert.ok(lids[6] > 0.9, 'open before the Pokémon shows');
  assert.ok(lids.at(-1) < 0.05, 'shut');
  assert.deepStrictEqual([ball.x, ball.y, Math.round(ball.z)], [26, 60, 14]);

  const looks = [];
  for (let left = PB_SEND_OUT.opens + PB_SEND_OUT.appear; left > 0; left--) looks.push(pbSendOutLook({ pbAppearT: left }));
  const [[r, , blue]] = looks.at(-1);
  assert.ok(blue === 255 && r < blue, 'white light, blue at its edges (red is what calls it back)');
  assert.ok(
    looks.every(([, light, size]) => light < 0.9 || size <= 0.95),
    'its aura and flames wait for its own colours',
  );
  assert.ok(
    looks.slice(0, PB_SEND_OUT.opens).every(([, , size]) => size < 0.01),
    'nothing of it before the beam is there',
  );
  assert.ok(looks.at(-1)[1] < 0.1 && looks.at(-1)[2] === 1, 'whole, in its own colours');
});

test('a Pokémon’s ball: its own, else its trainer’s, else a Poké Ball', () => {
  assert.strictEqual(pbBallKindOf({ rkBall: { id: 'b-dusk' } }, { pbBall: 'net' }), 'net');
  assert.strictEqual(pbBallKindOf({ rkBall: { id: 'b-dusk' } }, {}), 'dusk');
  assert.strictEqual(pbBallKindOf({ rkBall: null }, { pbBall: 'constructor' }), 'poke');
});

test('every Pokémon of the game gets a ball there is, and one that suits it', async () => {
  const { ballFor } = await import(`${SRC}/offline/js/ball-choice.js`);
  const species = { ...JSON.parse(read('public/adventure/species.json')) };
  for (const entry of JSON.parse(read('public/roster.json'))) species[entry.key] = entry;
  const given = Object.fromEntries(Object.entries(species).map(([key, entry]) => [key, ballFor(entry)]));
  assert.deepStrictEqual(
    [...new Set(Object.values(given))].sort(),
    Object.keys(PB_BALL_KINDS).sort(),
    'every kind is in use, and no other',
  );
  const some = Object.fromEntries(
    ['pikachu', 'charizard', 'mewtwo', 'mew', 'nihilego', 'snorlax', 'dialgaorigin'].map((key) => [key, given[key]]),
  );
  assert.deepStrictEqual(some, {
    pikachu: 'poke',
    charizard: 'poke',
    mewtwo: 'master',
    mew: 'cherish',
    nihilego: 'beast',
    snorlax: 'heavy',
    dialgaorigin: 'origin',
  });
  assert.strictEqual(ballFor(undefined), 'poke');
});
