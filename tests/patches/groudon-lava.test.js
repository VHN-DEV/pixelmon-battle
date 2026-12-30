// Groudon's lava (engine patch 92-legends-aura, lava.js): it runs ahead of Groudon the way it walks, lies where it has been, closes over
// with crust from the oldest end and is gone; none on water, none under one in the air, and nobody else has any.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const read = (file) => fs.readFileSync(path.join(__dirname, '../../engine/patches', file), 'utf8');
const waters = read('09-water-moves/floor-water.js'),
  cut = (from, to) => waters.slice(waters.indexOf(from), waters.indexOf(to, waters.indexOf(from)) + to.length);
const E = new Function(
  'pbFloorAt',
  `${cut('const pbPacked = ', ';')}\n${cut('function pbCellHash', '\n}')}\n${read('92-legends-aura/lava.js')}
  return { pbPourLava, pbLavaTone, PB_LAVA, PB_LAVA_FROM, PB_LAVA_PLATES };`,
)((b, x, y) => b.floorAt(x, y));

/** A Groudon that walks to the right at 1.5 px a tick, for so many ticks. */
function walk(ticks, { dex = '0383', z = 0, floorAt = () => ({}) } = {}) {
  const b = { W: 1440, H: 720, tick: 0, floorAt, heated: [], fireAt: (...at) => b.heated.push(at), visual: (visual) => visual };
  const f = { b, spec: { dex }, x: 200, y: 360, z, radius: 40, ang: 0, mvx: 1.5, mvy: 0, side: 0 };
  while (b.tick < ticks) {
    b.tick++;
    E.pbPourLava(f);
    b.pbLava?.tick();
    f.x += f.mvx;
  }
  return { b, f };
}
/** How long, in ticks, the ground at a spot stays molten yet. */
const leftAt = ({ pbLava: lava, tick }, x, y = 362) => lava.cold[Math.round(y / 4) * lava.wide + Math.round(x / 4)] - tick;

globalThis.OffscreenCanvas = class {
  getContext() {
    return { createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} };
  }
};

test('it runs ahead of Groudon the way it walks, and lies where it has been, older further back', () => {
  const { b, f } = walk(200);
  const { cold, wide } = b.pbLava,
    furthest = Math.max(
      ...Array.from(cold.keys())
        .filter((i) => cold[i] > b.tick)
        .map((i) => (i % wide) * 4),
    );
  assert.ok(furthest > f.x + 2 * f.radius, `only ${furthest - f.x} px ahead of it`);
  assert.ok(leftAt(b, f.x) > leftAt(b, f.x - 150) && leftAt(b, f.x - 150) > leftAt(b, f.x - 280) && leftAt(b, f.x - 280) > 0);
});

test('behind it the ground cools, and once it is gone nothing is left of it', () => {
  const { b, f } = walk(700);
  assert.ok(leftAt(b, 200) < 0);
  f.fainted = true;
  for (let i = 0; i < E.PB_LAVA_FROM['0383'].stays + E.PB_LAVA.fades + E.PB_LAVA.tongue.lasts + 6 && b.pbLava; i++) {
    b.tick++;
    E.pbPourLava(f);
    b.pbLava.tick();
  }
  assert.strictEqual(b.pbLava, null);
});

test('crust grows over it as it cools, the seams glow longest', () => {
  const share = (left, isOf) =>
    E.PB_LAVA_PLATES.at.filter((plate) => isOf(E.pbLavaTone(left, plate, 0.5))).length / E.PB_LAVA_PLATES.at.length;
  const crusts = [500, 200, 100, 20].map((left) => share(left, (tone) => tone <= 1));
  crusts.forEach((crust, i) => i && assert.ok(crust > crusts[i - 1], `${crusts}`));
  assert.ok(crusts[0] > 0.03 && crusts[0] < 0.3 && crusts[3] > 0.7, `${crusts}`);
  assert.ok(E.pbLavaTone(100, 0, 0.5) >= 2 && E.pbLavaTone(-10, 0, 1) === 0 && E.pbLavaTone(-E.PB_LAVA.fades, 0, 1) === -1);
});

test('none under one in the air, none on water, none from anybody else; Primal Groudon stands in more of it', () => {
  assert.ok(!walk(60, { z: 40 }).b.pbLava);
  assert.ok(!walk(60, { dex: '0382' }).b.pbLava);
  const { b } = walk(120, { floorAt: (x) => (x < 300 ? {} : null) });
  assert.ok(leftAt(b, 280) > 0 && !(leftAt(b, 320) > 0));
  const molten = ({ b: { pbLava: lava, tick } }) => lava.cold.filter((cold) => cold > tick).length;
  assert.ok(molten(walk(120, { dex: '0383p' })) > 1.2 * molten(walk(120)));
});

test('its heat melts ice', () => {
  assert.ok(walk(60, { floorAt: () => ({ freezes: true }) }).b.heated.length > 5);
  assert.strictEqual(walk(60).b.heated.length, 0);
});
