// The weather over the arena (engine/patches/57-elements/weather.js): what rain, harsh sunlight and hail do to the water a wave has left
// (patch 09's PbFlood), to mud, to fires and to crates.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const sourceOf = (file) => fs.readFileSync(path.join(__dirname, '../../engine/patches', file), 'utf8');
/** What the code asks of the page: canvases to keep its pictures on. */
const PAGE = {
  createElement: () => ({
    getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }),
  }),
};
// The names of the engine (and of other patches) the code uses.
const ENGINE = {
  document: PAGE,
  v0: { fire: [] },
  PB_FIRE_UP: { x: 0, y: -1 },
  pbShockWater() {},
  Y: (v, from, to) => Math.min(to, Math.max(from, v)),
  aAt: () => true,
};
const FILES = ['09-water-moves/prelude.js', '09-water-moves/floor-water.js'].concat(
  ['ground', 'crates', 'blaze', 'mud', 'weather', 'traps'].map((name) => `57-elements/${name}.js`),
);
const NAMES = 'PbFlood, pbLayTiles, pbReachGround, pbHeatCrate, pbMudSlows, pbPoolLasts, PB_FREEZES, PB_BLAZE';
const { PbFlood, pbLayTiles, pbReachGround, pbHeatCrate, pbMudSlows, pbPoolLasts, PB_FREEZES, PB_BLAZE } = new Function(
  ...Object.keys(ENGINE),
  `${FILES.map(sourceOf).join('\n')}\nreturn { ${NAMES} };`,
)(...Object.values(ENGINE));
while (!pbLayTiles());

const [WIDE, HIGH] = [300, 200];
/** An arena under a weather (or none), all of soil but for the grass on its right half; run(n) lets n ticks pass. */
function arenaIn(kind, theme = 'route103') {
  let visuals = [];
  const b = {
    tick: 1000,
    theme,
    W: WIDE,
    H: HIGH,
    bounds: { minX: 0, minY: 0, maxX: WIDE, maxY: HIGH },
    decals: { blob() {} },
    fighters: [],
    props: { crates: [], smash() {} },
    fx: { add() {} },
    sfx() {},
    rk: {},
    pbIs3DView: true, // (the rules are the same there, and nothing is drawn)
    pbGrowsAt: (x) => x > WIDE / 2,
    get visuals() {
      return visuals;
    },
    visual: (v) => (visuals.push(v), v),
    turns: (to) => (b.rk.weather = to && { kind: to, until: 1e9, at: b.tick }),
    run(ticks) {
      for (let n = 0; n < ticks; n++) {
        b.tick++;
        for (const v of visuals) v.isOver = v.update();
        visuals = visuals.filter((v) => !v.isOver);
      }
      return b;
    },
  };
  b.turns(kind);
  return b;
}
/** The water a wave has just left on all of that arena; share(): how much of the floor lies under water, ice (0..1); isOver: it is all gone. */
function floodIn(kind, theme) {
  const b = arenaIn(kind, theme),
    flood = new PbFlood(b, { x0: 0, y0: 0, w: WIDE, h: HIGH });
  flood.flow({ ox: 0, oy: 0, ux: 0, uy: 1 }, -100, HIGH + 100);
  const water = { b, flood, isOver: false };
  b.visual({ update: () => (water.isOver = flood.tick()) });
  water.share = (isIce = false) => {
    let n = 0;
    for (let y = 2; y < HIGH; y += 4)
      for (let x = 2; x < WIDE; x += 4) {
        const i = flood.indexAt(x, y);
        flood.settle(i);
        n += flood.since[i] > 0 && flood.depth[i] > 0 && (flood.fate[i] === PB_FREEZES) === isIce;
      }
    return n / ((WIDE * HIGH) / 16);
  };
  return water;
}

test('puddles stay in the rain and dry up after it, sooner than ever in the sun', () => {
  const [calm, rain, sun] = [null, 'rain', 'sun'].map((kind) => floodIn(kind));
  for (const { b } of [calm, rain, sun]) b.run(260);
  const puddles = calm.share();
  assert.ok(puddles > 0.05, `${puddles}`);
  assert.deepEqual([rain.share(), sun.share()], [puddles, puddles], 'the water runs off as fast in every weather');
  for (const { b } of [calm, rain, sun]) b.run(200);
  assert.ok(sun.share() < calm.share() && calm.share() < puddles, `${sun.share()} < ${calm.share()} < ${puddles}`);
  rain.b.run(2000);
  assert.equal(rain.share(), puddles);
  assert.ok(!rain.isOver);
  rain.b.turns(null);
  rain.b.run(200);
  assert.equal(rain.share(), calm.share(), 'then it goes on where it was');
  rain.b.run(2000);
  assert.ok(rain.share() === 0 && rain.isOver);
});

test('water that comes after a long sun lies there as long as any', () => {
  const water = floodIn('sun');
  water.b.run(3000);
  water.b.turns(null);
  water.flood.flow({ ox: 0, oy: 0, ux: 0, uy: 1 }, -100, HIGH + 100);
  water.isOver = false;
  water.b.run(400);
  assert.ok(water.share() > 0 && !water.isOver);
});

test('hail freezes the puddles, not the water that still runs off, and the sun thaws them; a floor of ice stays', () => {
  const water = floodIn('hail');
  water.b.run(150);
  assert.ok(water.share(true) === 0 && water.share() > 0.2);
  water.b.run(500);
  const ice = water.share(true);
  assert.ok(ice > 0.05 && water.share() === 0, `${ice} of it ice, ${water.share()} water`);
  water.b.run(2000);
  assert.equal(water.share(true), ice, 'it does not melt in the hail');
  water.b.turns('sun');
  water.b.run(60);
  assert.ok(water.share() > 0 && water.share(true) < ice);
  water.b.run(1500);
  assert.equal(water.share() + water.share(true), 0);

  const snow = floodIn('sun', 'snowbelle');
  snow.b.run(300);
  assert.ok(snow.share(true) > 0 && snow.share() === 0);
});

test('rain puts a small fire out sooner than a big one, hail only the smallest; sun lets grass catch fire easily and burn on', () => {
  /** How long a fire of a flame of this size burns: 0, it does not catch. */
  const burnsIn = (kind, radius) => {
    const b = arenaIn(kind);
    pbReachGround(b, 230, 100, radius, 'fire');
    let ticks = 0;
    while (b.pbBlaze.fires.length && ticks < 1000) (b.run(1), ticks++);
    return ticks;
  };
  assert.equal(burnsIn(null, 36), PB_BLAZE.burns);
  assert.ok(burnsIn('sun', 36) > PB_BLAZE.burns * 1.3);
  assert.deepEqual(
    [burnsIn('sun', 12) > 0, burnsIn(null, 12), burnsIn('rain', 30)],
    [true, 0, 0],
    'a small flame, a middling one in the rain',
  );
  const b = arenaIn('rain');
  pbReachGround(b, 230, 100, 36, 'fire');
  b.pbBlaze.light(190, 30, 12);
  b.run(70);
  assert.equal(b.pbBlaze.fires.length, 1);
  b.run(150);
  assert.equal(b.pbBlaze.fires.length, 0);
  assert.equal(burnsIn('hail', 36), PB_BLAZE.burns);
});

test('a crate that burns goes out in the rain, not in hail', () => {
  const isLeftIn = (kind) => {
    const b = arenaIn(kind),
      crate = { x: 50, y: 50, alive: true };
    b.props.crates.push(crate);
    pbHeatCrate(b, crate, 40);
    assert.ok(crate.burning);
    b.run(400);
    return crate.alive && !crate.burning;
  };
  assert.deepEqual([null, 'rain', 'hail'].map(isLeftIn), [false, true, false]);
});

test('mud stays in the rain, dries soon in the sun and hardens in hail; small pools last by the weather', () => {
  const speedIn = (kind) => {
    const b = arenaIn(kind);
    pbReachGround(b, 60, 100, 40, 'water');
    b.run(150);
    return pbMudSlows({ b, x: 60, y: 100, types: ['normal'] });
  };
  const [calm, rain, sun, hail] = [null, 'rain', 'sun', 'hail'].map(speedIn);
  assert.ok(rain < calm && calm < sun && sun < hail, `${[rain, calm, sun, hail]}`);
  assert.deepEqual(
    [null, 'rain', 'sun', 'sand'].map((kind) => pbPoolLasts(arenaIn(kind), 300)),
    [300, 600, 150, 300],
  );
});
