// Rayquaza stretched out and undulating in the air (engine/patches/84-rayquaza-flight), and the sheets it is drawn from
// (tools/sprites/rayquaza-flight.js).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '../..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const E = new Function(
  `${read('engine/patches/84-rayquaza-flight/body.js')};${read('engine/patches/84-rayquaza-flight/flight.js')};
  return { PB_RQ_COILS, PB_RQ_ALONG, pbRqStep, pbRqShown, pbRqRow, pbRqPast, pbRqCurve, pbRqRoom, pbRqDrawBody, pbRqRowHeading };`,
)();
const SHEETS = [
  JSON.parse(read('public/assets/sprites/anims.json'))['0384'].anims,
  JSON.parse(read('public/adventure/anims.json'))['0384-0002'].anims,
];

/** Rayquaza in a battle, in `anim`, looking right. */
function rayquaza(anim) {
  const f = { b: { tick: 100 }, sp: { anims: SHEETS[0] }, spec: {}, side: 0, dir: 2, ang: 0, mvx: 0, mvy: 0, alpha: 1, anim, animT: 0, frame: 0 };
  f.frameIndex = () => f.frame;
  return f;
}
const run = (f, ticks) => {
  for (; ticks > 0; ticks--) f.b.tick++, E.pbRqStep(f);
};
const TAIL = E.PB_RQ_ALONG.length - 1;

test('the frames where it is coiled up are named for every frame its sheets have', () => {
  for (const anims of SHEETS)
    for (const [name, turned] of Object.entries(E.PB_RQ_COILS)) if (anims[name]) assert.equal(anims[name].durations.length, turned.length, name);
});

test('each version has the front the battle draws it with, shiny too', () => {
  for (const { Front } of SHEETS) assert.equal(Front.durations.length, 3);
  const shiny = JSON.parse(read('public/baked2/shiny/0384.json'));
  for (const name of ['Front', 'Fly']) {
    assert.equal(shiny[name].offs.length, 8);
    assert.ok(fs.existsSync(path.join(ROOT, `public/baked2/shiny/0384/${name}.png`)), `shiny ${name}: without it the whole shiny is dropped`);
  }
});

test('it stretches out as it flies, and its body follows where the head turned a while later', () => {
  const f = rayquaza('Walk');
  run(f, 60);
  assert.ok(E.pbRqPast(f.pbRq, TAIL)[1] > 0.9, 'stretched to the tail');
  f.ang = Math.PI / 2;
  run(f, 12);
  assert.ok(E.pbRqPast(f.pbRq, 0)[0] > 1.2, 'the head has turned');
  assert.ok(E.pbRqPast(f.pbRq, TAIL)[0] < 0.1, 'the tail not yet');
  run(f, 60);
  assert.ok(E.pbRqPast(f.pbRq, TAIL)[0] > 1.5);
  f.anim = 'Idle';
  run(f, 80);
  assert.ok(E.pbRqPast(f.pbRq, TAIL)[1] < 0.1, 'neck up again as it waits');
});

test('out of sight it forgets how it lay, and a frame where it is stretched stays the artists\'', () => {
  const f = rayquaza('Walk');
  run(f, 60);
  f.alpha = 0;
  run(f, 1);
  f.alpha = 1;
  f.ang = Math.PI;
  run(f, 1);
  assert.equal(E.pbRqPast(f.pbRq, TAIL)[0], Math.PI);
  f.anim = 'Attack';
  f.frame = 5;
  assert.equal(E.pbRqRow(f), null);
  f.anim = 'Idle';
  f.frame = 0;
  f.sp = { anims: { Idle: SHEETS[0].Idle } };
  assert.equal(E.pbRqShown(f), null, 'nor is another form drawn so (Mega Rayquaza)');
});

test('its body is one piece from collar to tail, whichever way it looks', () => {
  for (let row = 0; row < 8; row++)
    for (const flying of [0, 1]) {
      const size = 296, room = E.pbRqRoom(size, size), heading = E.pbRqRowHeading(row);
      E.pbRqDrawBody(room, E.pbRqCurve(size / 2, size / 2, () => heading, () => flying, 1));
      const seen = new Set(), next = [room.inks.findIndex(Boolean)];
      while (next.length) {
        const at = next.pop();
        if (!room.inks[at] || seen.has(at)) continue;
        seen.add(at);
        for (const dy of [-1, 0, 1]) for (const dx of [-1, 0, 1]) next.push(at + dy * size + dx);
      }
      assert.equal(seen.size, room.inks.reduce((sum, ink) => sum + (ink ? 1 : 0), 0), `row ${row}`);
      assert.ok(seen.size > 700);
    }
});

test('the player rides on its back through the sky, with a seat in every frame', () => {
  const { Fly } = SHEETS[0], seats = JSON.parse(read('public/adventure/rideanchors.json')).anchors['rayquaza:Fly'];
  assert.match(read('src/adventure/ow.js'), /FLY_ANIM = \{[^}]*rayquaza: 'Fly'/);
  assert.deepEqual([seats.w, seats.h], [Fly.w, Fly.h]);
  for (const row of [0, 2, 4, 6]) assert.equal(seats.rows[row].length, Fly.durations.length);
});
