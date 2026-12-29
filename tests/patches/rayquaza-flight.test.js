// Rayquaza stretched out and undulating in the air (engine/patches/84-rayquaza-flight), and the sheets it is drawn from
// (tools/sprites/rayquaza-flight.js).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '../..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const E = new Function(
  `const PB_BASIC_ATTACKS = {}; ${['body.js', 'flight.js', 'mega.js', 'basic-attacks.js'].map((file) => read(`engine/patches/84-rayquaza-flight/${file}`)).join(';')};
  return { PB_BASIC_ATTACKS, PB_RQ_POSES, pbRqWhippedTo, PB_RQ_COILS, PB_RQ_BLOWS, PB_RQ_LEAPS, PB_RQ_NORMAL, PB_RQ_MEGA, pbRqStep, pbRqShown, pbRqRow, pbRqPast, pbRqForm, pbRqFrontNow, pbRqMark, pbRqCurve, pbRqRoom, pbRqDrawBody, pbRqRoots, pbRqDrawStrands, pbRqRowHeading, pbRqArms };`,
)();
const SHEETS = [
  JSON.parse(read('public/assets/sprites/anims.json'))['0384'].anims,
  JSON.parse(read('public/adventure/anims.json'))['0384-0002'].anims,
  JSON.parse(read('public/adventure/anims.json'))['0384-0001'].anims, // Mega
];

/** Rayquaza in a battle, in `anim`, looking right. */
function rayquaza(anim) {
  const f = { b: { tick: 100 }, sp: { anims: SHEETS[0] }, spec: {}, side: 0, dir: 2, ang: 0, alpha: 1, x: 0, y: 0, anim, animT: 0, frame: 0 };
  f.frameIndex = () => f.frame;
  return f;
}
const run = (f, ticks, speed = 0) => {
  for (; ticks > 0; ticks--) f.b.tick++, (f.x += speed), E.pbRqStep(f);
};
const TAIL = E.PB_RQ_NORMAL.along.length - 1;

test('the frames where it is coiled up are named for every frame its sheets have', () => {
  for (const anims of SHEETS)
    for (const [name, turned] of Object.entries(E.PB_RQ_COILS))
      if (anims[name]) {
        const frames = anims[name].durations.length;
        assert.ok(turned.length === frames || (turned.length > frames && turned.every((rows) => rows === 0)), `${name}: ${frames} frames`);
      }
});

test('each version has the front the battle draws it with, shiny too', () => {
  assert.deepEqual(SHEETS.map(({ Front }) => Front.durations.length), [4, 4, 6]);
  for (const [dex, name] of [['0384', 'Front'], ['0384', 'Fly'], ['0384-0001', 'Front']]) {
    assert.equal(JSON.parse(read(`public/baked2/shiny/${dex}.json`))[name].offs.length, 8);
    assert.ok(fs.existsSync(path.join(ROOT, `public/baked2/shiny/${dex}/${name}.png`)), `shiny ${name}: without it the whole shiny is dropped`);
  }
});

test('it stretches out as it flies, and its body follows where the head turned a while later', () => {
  const f = rayquaza('Idle'); // (whatever its sheet: what counts is that it moves)
  run(f, 60, 2);
  assert.ok(E.pbRqPast(f.pbRq, TAIL)[1] > 0.9, 'stretched to the tail');
  assert.equal(E.pbRqFrontNow(f, 2).frame, 1, 'head and neck too');
  f.ang = Math.PI / 2;
  run(f, 12, 2);
  assert.ok(E.pbRqPast(f.pbRq, 0)[0] > 1.2, 'the head has turned');
  assert.ok(E.pbRqPast(f.pbRq, TAIL)[0] < 0.1, 'the tail not yet');
  run(f, 60, 2);
  assert.ok(E.pbRqPast(f.pbRq, TAIL)[0] > 1.5);
  run(f, 100);
  assert.ok(E.pbRqPast(f.pbRq, TAIL)[1] < 0.1, 'neck up again as it waits');
  assert.equal(E.pbRqFrontNow(f, 2).frame, 0);
});

test('as it breathes a beam its mouth is open, and the body goes on waving behind it', () => {
  const f = rayquaza('Charge');
  run(f, 60);
  f.anim = 'Shoot';
  f.frame = 2;
  run(f, 40);
  assert.equal(E.pbRqFrontNow(f, 2).frame, 2);
  assert.ok(Math.abs(E.pbRqFrontNow(f, 2).cx) <= 1, 'thrown back: its mouth is where the artists have it');
  assert.equal(E.pbRqRow(f), 2, 'drawn live');
  const { phase } = f.pbRq;
  run(f, 10);
  assert.ok(f.pbRq.phase > phase + 0.5);
  for (let i = 0; i < 40; i++) (f.ang = i % 8 < 4 ? -0.3 : -0.55), run(f, 1);
  assert.equal(f.pbRq.row, 2, 'shaken between two directions its head stays, and the beam at its mouth');
  f.ang = -Math.PI / 4;
  run(f, 20);
  assert.equal(f.pbRq.row, 3);
});

test('a move leads its head for a tick, and the body follows twice as fast (Dragon Ascent)', () => {
  const f = rayquaza('Walk');
  run(f, 60);
  for (let i = 0; i < 28; i++) (f.pbRqLed = -Math.PI / 2), run(f, 1);
  assert.equal(f.pbRq.row, 4, 'looks up the picture');
  assert.ok(E.pbRqPast(f.pbRq, TAIL)[0] < -1.3, 'upright to the tail');
  run(f, 40);
  assert.ok(E.pbRqPast(f.pbRq, 0)[0] > -0.2, 'led no more it looks its own way again');
});

test('out of sight it forgets how it lay, and a cry stays the artists\'', () => {
  const f = rayquaza('Walk');
  run(f, 60);
  f.alpha = 0;
  run(f, 1);
  f.alpha = 1;
  f.ang = Math.PI;
  run(f, 1);
  assert.equal(E.pbRqPast(f.pbRq, TAIL)[0], Math.PI);
  f.anim = 'Roar';
  f.frame = 5;
  assert.equal(E.pbRqRow(f), null);
  f.anim = 'Idle';
  f.frame = 0;
  f.sp = { anims: { Idle: SHEETS[0].Idle } };
  assert.equal(E.pbRqShown(f), null, 'nor is a form without a front drawn so');
});

test('its body is one piece from collar to tail, whichever way it looks', () => {
  for (let i = 0; i < 32; i++) {
    const row = i % 8, flying = (i >> 3) % 2, form = i < 16 ? E.PB_RQ_NORMAL : E.PB_RQ_MEGA;
    const size = 336, room = E.pbRqRoom(size, size), heading = E.pbRqRowHeading(row);
    E.pbRqDrawBody(room, E.pbRqCurve(size / 2, size / 2, () => heading, () => flying, 1, 1, form), form);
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

test('Mega Rayquaza has a body and strands of its own, that begin at its horns and jaws in every pose', () => {
  assert.equal(E.pbRqForm({ sp: { dex: '0384' } }), E.PB_RQ_NORMAL);
  assert.equal(E.pbRqForm({ sp: { dex: '0384-0001' } }), E.PB_RQ_MEGA);
  assert.ok(E.PB_RQ_MEGA.points.length > E.PB_RQ_NORMAL.points.length, '10.8 m, not 7');
  const { offs, shad } = JSON.parse(read('public/baked2/shiny/0384-0001.json')).Front, size = 336;
  for (let row = 0; row < 8; row++)
    for (const frame of [0, 1, 2]) {
      const roots = E.pbRqRoots({ offs, shad }, row, frame, (x, y) => [x, y]), heading = E.pbRqRowHeading(row), room = E.pbRqRoom(size, size);
      assert.ok(roots.every(({ dx, dy }) => Math.hypot(dx, dy) > 8 && Math.hypot(dx, dy) < 60), `row ${row}, frame ${frame}`);
      for (const kind of ['horn', 'jaw']) {
        const [left, right] = [-1, 1].map((side) => roots.find((root) => root.kind === kind && root.side === side));
        assert.ok((left.dx - right.dx) * Math.sin(heading) + (right.dy - left.dy) * Math.cos(heading) > 0, `row ${row}, frame ${frame}: each ${kind}'s strand is on its own side, none cross behind the neck`);
      }
      const curve = E.pbRqCurve(size / 2, size / 2, () => heading, () => 1, 1, 1, E.PB_RQ_MEGA), body = E.pbRqDrawBody(room, curve, E.PB_RQ_MEGA), before = room.inks.filter(Boolean).length;
      const [left, top, right, bottom] = E.pbRqDrawStrands(room, body, roots, curve, () => heading, () => 1, 1, 1);
      assert.ok(room.inks.filter(Boolean).length > before + 250);
      room.inks.forEach((ink, i) => ink && assert.ok(i % size >= left && i % size <= right && i / size >= top && i / size < bottom + 1, 'all of it is inside what it says it drew in'));
    }
});

test("Mega Rayquaza's arms sway with its body from the shoulders, and its hands' marks go with them", () => {
  const { offs, shad } = JSON.parse(read('public/baked2/shiny/0384-0001.json')).Front, quarter = Math.PI / 2;
  for (let row = 0; row < 8; row++)
    for (const frame of [0, 1, 2]) {
      const beats = [0, 1, 2, 3].map((i) => E.pbRqArms(row, frame, i * quarter, 1)), calm = [0, 1, 2, 3].map((i) => E.pbRqArms(row, frame, i * quarter, 0));
      beats[0].forEach(({ hand }, arm) => {
        const swayOf = (moments, joint) => Math.max(...moments.map((arms) => Math.hypot(arms[arm].joints[joint][0] - moments[0][arm].joints[joint][0], arms[arm].joints[joint][1] - moments[0][arm].joints[joint][1])));
        const name = `row ${row}, frame ${frame}, arm ${arm}`;
        assert.equal(swayOf(beats, 0), 0, name);
        assert.ok(swayOf(beats, 2) > 1.5 && swayOf(beats, 2) < 9, `${name}: its wrist sways ${swayOf(beats, 2)} px`);
        assert.equal(swayOf(calm, 3), 0, name);
        const { centroid } = shad[row][frame];
        assert.ok(['lh', 'rh'].some((side) => Math.hypot(offs[row][frame][side].x - centroid.x - hand[0], offs[row][frame][side].y - centroid.y - hand[1]) < 1), `${name}: a mark for its hand`);
      });
    }
});

test('it strikes, is hit and leaps in the body it flies in: it draws its head back, then lunges down with its jaws open', () => {
  for (const [dex, anims] of [['0384', SHEETS[0]], ['0384-0002', SHEETS[1]], ['0384-0001', SHEETS[2]]]) {
    const f = Object.assign(rayquaza('Idle'), { sp: { dex, anims } });
    run(f, 60);
    const waits = E.pbRqFrontNow(f, 2);
    for (const [name, frames] of Object.entries({ ...E.PB_RQ_BLOWS, ...E.PB_RQ_LEAPS })) if (anims[name]) assert.equal(frames.length, anims[name].durations.length, `${dex} ${name}`);
    f.anim = 'Attack', f.frame = 1;
    run(f, 6);
    const back = E.pbRqFrontNow(f, 2);
    assert.equal(back.frame, 0, 'its neck up');
    assert.ok(back.cx < waits.cx - 8 && back.cy < waits.cy - 6, 'back and up');
    f.frame = 3;
    run(f, 4);
    const strikes = E.pbRqFrontNow(f, 2);
    assert.equal(strikes.frame, 2, 'its jaws open');
    assert.ok(strikes.cy > back.cy + 20, 'down at the foe');
    for (const anim of ['Attack', 'QuickStrike', 'Hurt', 'Hop', 'Double'])
      anims[anim]?.durations.forEach((_, frame) => assert.equal(E.pbRqRow(Object.assign(f, { anim, frame })), 2, `${dex} ${anim}, frame ${frame}: drawn live`));
    f.anim = 'Hop', f.frame = 5;
    run(f, 12);
    assert.ok(f.pbRq.leap > 10, `it leaps: ${f.pbRq.leap} px`);
    f.anim = 'Idle', f.frame = 0;
    run(f, 60);
    assert.ok(Math.abs(f.pbRq.leap) < 0.1 && Math.abs(f.pbRq.lunge) < 0.01, 'and is as before');
  }
});

test('a blow lands where the artists have its mouth, close before it, not past the foe', () => {
  for (const [dex, anims] of [['0384', SHEETS[0]], ['0384-0001', SHEETS[2]]]) {
    const { Front, Attack } = JSON.parse(read(`public/baked2/shiny/${dex}.json`));
    for (let row = 0; row < 8; row++) {
      const f = Object.assign(rayquaza('Idle'), { sp: { dex, anims: { ...anims, Front: { ...anims.Front, ...Front } } }, dir: row, ang: E.pbRqRowHeading(row), z: 0, sx: 1, sy: 1, scale: 1 });
      run(f, 60);
      f.anim = 'Attack';
      for (f.frame = 0; f.frame < 7; f.frame++) run(f, anims.Attack.durations[f.frame]);
      const { x, y } = E.pbRqMark(f, 'head'), { head } = Attack.offs[row][7], { centroid } = Attack.shad[row][7];
      const past = Math.hypot(x - head.x + centroid.x, y - head.y + centroid.y);
      assert.ok(past < 17, `${dex}, row ${row}: ${past} px from there`);
    }
  }
});

test('its basic attacks: poses only ever drawn live, whose hits fall on frames they have and deal one blow in all', () => {
  for (const [dex, anims] of [['0384', SHEETS[0]], ['0384-0002', SHEETS[1]], ['0384-0001', SHEETS[2]]]) {
    const f = Object.assign(rayquaza('Idle'), { sp: { dex, anims: { ...anims } } });
    run(f, 1);
    for (const { anim, hits } of E.PB_BASIC_ATTACKS[dex].strikes) {
      const { durations, total } = f.sp.anims[anim];
      assert.equal(total, durations.reduce((sum, ticks) => sum + ticks), anim);
      assert.ok(Math.abs(hits.reduce((sum, [, share]) => sum + share, 0) - 1) < 1e-9, anim);
      for (const [frame] of hits) assert.ok(frame < durations.length, `${dex} ${anim} frame ${frame}`);
      durations.forEach((_, frame) => assert.equal(E.pbRqRow(Object.assign(f, { anim, frame })), 2, `${dex} ${anim}, frame ${frame}: drawn live`));
    }
  }
});

test('it turns once round and its tail is at the foe as that is hit, on either side; it bites down at a small foe', () => {
  for (const [dex, anims] of [['0384', SHEETS[0]], ['0384-0001', SHEETS[2]]])
    for (const side of [1, -1]) {
      const { Front } = JSON.parse(read(`public/baked2/shiny/${dex}.json`));
      const f = Object.assign(rayquaza('Idle'), { sp: { dex, anims: { ...anims, Front: { ...anims.Front, ...Front } } }, ang: side > 0 ? 0 : Math.PI, dir: side > 0 ? 2 : 6, z: 0, sx: 1, sy: 1, scale: 3, opp: { x: side * 110, y: 0, z: 0, bodyH: 48 } });
      run(f, 60);
      const plays = (anim, until) => {
        f.anim = anim;
        const starts = f.sp.anims[anim].durations.map((_, i, all) => all.slice(0, i).reduce((sum, ticks) => sum + ticks, 0));
        for (f.animT = 0; f.animT < until(starts); f.animT++) (f.frame = starts.findLastIndex((start) => start <= f.animT)), run(f, 1);
      };
      plays('TailWhip', (starts) => starts[5]);
      const tail = E.pbRqWhippedTo(f, f.animT, E.pbRqForm(f).along.length), [turned] = f.pbRq.past[0];
      assert.ok(tail.x * side > 90 && Math.abs(tail.y - f.opp.y + 24) < 60, `${dex}: its tail is at ${tail.x}, ${tail.y}`);
      plays('TailWhip', () => 33);
      assert.ok(Math.abs(turned - f.pbRq.past[0][0]) > 0.5 && Math.cos(f.pbRq.past[0][0]) * side > 0.98, 'and it looks at the foe again');
      f.opp.bodyH = 8;
      plays('JawSnap', (starts) => starts[4] + 1);
      const { x, y } = E.pbRqMark(f, 'head');
      assert.ok(x * side > 60 && x * side < 150 && y > -40, `${dex}: its mouth is at ${x}, ${y}`);
      assert.equal(E.pbRqFrontNow(f, f.pbRq.row).frame, 1, 'its jaws shut');
    }
});

test('what shines on Mega Rayquaza does so only while it uses a move', () => {
  const f = rayquaza('Idle');
  run(f, 60);
  assert.equal(f.pbRq.glow, 0);
  f.action = {}; // a quick attack
  run(f, 60);
  assert.equal(f.pbRq.glow, 0);
  f.actionIsMove = true;
  run(f, 60);
  assert.ok(f.pbRq.glow > 0.95);
  f.action = null;
  run(f, 60);
  assert.ok(f.pbRq.glow < 0.03, 'less than pbRqRender shows');
});

test('the player rides on its back through the sky, with a seat in every frame', () => {
  const { Fly } = SHEETS[0], seats = JSON.parse(read('public/adventure/rideanchors.json')).anchors['rayquaza:Fly'];
  assert.match(read('src/adventure/ow.js'), /FLY_ANIM = \{[^}]*rayquaza: 'Fly'/);
  assert.deepEqual([seats.w, seats.h], [Fly.w, Fly.h]);
  for (const row of [0, 2, 4, 6]) assert.equal(seats.rows[row].length, Fly.durations.length);
});
