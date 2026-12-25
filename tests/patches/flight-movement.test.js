// How each kind moves through the air (engine/patches/31-flight/movement.js): what sets one way of flying apart from another, and that
// none of it makes a flier stronger. The ways: docs/battle/ke-hoach-bay.md, 3.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const WALKS = 1.4;
const read = (name) => fs.readFileSync(path.join(__dirname, '../../engine/patches/31-flight', name), 'utf8');
const E = new Function(
  'pbWalks',
  'pbRunsTo',
  'v0',
  `${read('prelude.js')};${read('styles.js')};${read('movement.js')};
  return { PB_FLYING, PB_FLYING_SAMPLES, PB_FLIGHT_STYLES, pbFlightPath, pbFlightStep, pbFliesTo, pbFliesOn, pbFlightHeight, pbFly, pbBob };`,
)(
  () => WALKS,
  () => null,
  { wind: [] },
);

const turnTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** Someone in the air with its foe 160 px off, in an arena without edges near. */
function flier(dex, { floats = false, bodyH = 30 } = {}) {
  const b = { tick: 0, phase: 'fight', W: 2000, H: 2000, bounds: { minX: 0, maxX: 2000, minY: 0, maxY: 2000 }, fx: { add() {} } };
  const opp = { x: 1160, y: 1000, z: 0, bodyH: 32, radius: 13, action: null };
  const f = {
    b,
    opp,
    x: 1000,
    y: 1000,
    z: 15,
    bodyH,
    radius: 13,
    side: 0,
    ang: 0,
    mvx: 0,
    mvy: 0,
    kvx: 0,
    kvy: 0,
    airborne: !floats,
    action: null,
    stagger: 0,
    spec: { dex, hover: floats ? 12 : 0 },
    ai: { mode: 'normal', plan: null, nextAttack: 1e9 },
  };
  opp.opp = f;
  return f;
}

/** `ticks` of its flight as the engine leads it: it wants to circle its foe at a walk, or at `pace`. @returns {object[]} where it was each tick */
function fly(f, ticks, each = () => {}, pace = WALKS) {
  const track = [];
  for (let i = 0; i < ticks; i++) {
    f.b.tick++;
    each(f);
    const line = Math.atan2(f.opp.y - f.y, f.opp.x - f.x) + Math.PI / 2;
    if (!f.action) {
      const [vx, vy] = E.pbFlightPath(f.b, f, f.opp, Math.cos(line) * pace, Math.sin(line) * pace);
      Object.assign(f, { mvx: vx, mvy: vy, x: f.x + vx, y: f.y + vy });
      const to = E.pbFliesTo(f) ?? Math.atan2(f.opp.y - f.y, f.opp.x - f.x);
      f.ang += Math.max(-0.22, Math.min(0.22, turnTo(f.ang, to)));
    } else E.pbFliesOn(f.b, f);
    E.pbFlightStep(f, 1);
    f.z += (f.pbAir.z - f.z) * 0.1;
    track.push({ x: f.x, y: f.y, z: f.pbAir.z, vx: f.mvx, vy: f.mvy, ang: f.ang, lean: f.pbAir.lean });
  }
  return track;
}
const SAMPLES = {
  hunter: ['0373'],
  bat: ['0169'],
  drifter: ['0426'],
  machine: ['0462', { floats: true }],
  giant: ['0483', { bodyH: 140 }],
};
const tracks = Object.fromEntries(Object.entries(SAMPLES).map(([way, args]) => [way, fly(flier(...args), 900).slice(60)]));
const speeds = (track) => track.map(({ vx, vy }) => Math.hypot(vx, vy));
const turns = (track) => track.slice(1).map((at, i) => turnTo(Math.atan2(track[i].vy, track[i].vx), Math.atan2(at.vy, at.vx)));
const spread = (values) => Math.max(...values) - Math.min(...values);
/** How often it changes from turning one way to turning the other. */
const swerves = (track) => {
  const signs = turns(track)
    .filter((turn) => Math.abs(turn) > 0.02)
    .map(Math.sign);
  return signs.filter((sign, i) => i && sign !== signs[i - 1]).length;
};

test('every sample has a way of flying that is built', () => {
  assert.deepEqual(
    [...E.PB_FLYING_SAMPLES].filter((id) => !E.PB_FLYING[E.PB_FLIGHT_STYLES.get(id)]),
    [],
  );
});

test('one with wings always flies on, the way it looks, and leans into its turns', () => {
  for (const way of ['hunter', 'bat']) {
    assert.ok(Math.min(...speeds(tracks[way])) > 1, `${way} hangs in the air`);
    const ahead = tracks[way].filter(({ vx, vy, ang }) => Math.cos(Math.atan2(vy, vx) - ang) > 0.7).length;
    assert.ok(ahead > tracks[way].length * 0.95, `${way} flies ahead ${ahead} ticks of ${tracks[way].length}`);
    assert.ok(Math.max(...tracks[way].map(({ lean }) => Math.abs(lean))) > 0.2, `${way} hardly leans`);
  }
});

test('a hunter turns in wide curves, a bat swerves all the time', () => {
  assert.ok(Math.max(...turns(tracks.hunter).map(Math.abs)) < 0.12);
  assert.ok(swerves(tracks.bat) > 4 * swerves(tracks.hunter) + 10, `${swerves(tracks.bat)} ${swerves(tracks.hunter)}`);
});

test('waiting, a bat flits to and fro instead of spinning on the spot', () => {
  const turned = turns(fly(flier(...SAMPLES.bat), 600, undefined, 0)).reduce((sum, turn) => sum + Math.abs(turn), 0) / 600;
  assert.ok(turned < 0.15, `it turns ${turned.toFixed(2)} radians a tick`); // (0.24 as it spins)
});

test('a machine moves along straight lines at right angles, stops between them, and never leans', () => {
  const moving = tracks.machine.filter(({ vx, vy }) => Math.hypot(vx, vy) > 0.01);
  assert.ok(moving.every(({ vx, vy }) => Math.abs(vx) < 1e-9 || Math.abs(vy) < 1e-9));
  assert.ok(moving.some(({ vx }) => vx) && moving.some(({ vy }) => vy) && moving.length < tracks.machine.length);
  assert.ok(tracks.machine.every(({ lean }) => lean === 0));
});

test('a balloon and a giant never change course at once', () => {
  for (const way of ['drifter', 'giant']) {
    const jerks = tracks[way].slice(1).map(({ vx, vy }, i) => Math.hypot(vx - tracks[way][i].vx, vy - tracks[way][i].vy));
    assert.ok(Math.max(...jerks) < 0.2, `${way} ${Math.max(...jerks)}`);
  }
  assert.ok(Math.max(...tracks.giant.map(({ lean }) => Math.abs(lean))) < 0.09);
});

test('each kind goes up and down in its own measure, never below the ground', () => {
  const heights = Object.fromEntries(Object.entries(tracks).map(([way, track]) => [way, track.map(({ z }) => z)]));
  for (const way in heights) assert.ok(Math.min(...heights[way]) >= 0 && spread(heights[way]) > 4, `${way} ${spread(heights[way])}`);
  assert.ok(Math.max(...heights.hunter) > 45, 'a hunter climbs high while its foe is far off');
});

test('one that glides beats its wings all the way up and holds them still in a dive, and its body never jerks', () => {
  const f = flier('0373');
  Object.assign(f, { sp: { dex: '0373', anims: { Hover: { durations: Array(9).fill(5) } } }, ensure: (pose) => (f.anim = pose) });
  /** The most ticks its wings keep still, over 200 ticks at `vz`. */
  const stillFor = (vz) => {
    f.pbAir = { vz };
    let [still, most, at, bob] = [0, 0, null, E.pbBob(f)];
    for (let i = 0; i < 200; i++) {
      E.pbFly(f, true);
      still = f.animT === at ? still + 1 : 0;
      most = Math.max(most, still);
      assert.ok(Math.abs(E.pbBob(f) - bob) < 1, 'no jerk');
      [at, bob] = [f.animT, E.pbBob(f)];
    }
    return most;
  };
  assert.ok(stillFor(1) < 20, 'up: beat after beat');
  assert.ok(stillFor(0) > 60, 'level: it glides between the beats');
  assert.ok(stillFor(-1.5) > 190, 'down: wings held');
});

test('nobody is much faster than it walks: the engine lets a chase go to 1.9 times', () => {
  for (const way in tracks) assert.ok(Math.max(...speeds(tracks[way])) < 1.9 * WALKS * 1.36, `${way} ${Math.max(...speeds(tracks[way]))}`);
});

test('it comes down on its foe to strike by hand, and shoots from where it is', () => {
  const high = () => {
    const f = flier('0373');
    fly(f, 200);
    f.b.tick++;
    assert.ok(f.pbAir.z > 35);
    return Object.assign(f, { action: {}, actionIsMove: true, actionSerial: 1, x: f.opp.x - 60, y: f.opp.y });
  };
  const striker = high();
  striker.lastMove = { cat: 'phys' };
  assert.ok(fly(striker, 60).at(-1).z < 6);
  const shooter = Object.assign(high(), { x: 1000 - 100, lastMove: { cat: 'spec' } });
  assert.ok(fly(shooter, 60).at(-1).z > 35);
});

test('with a shot on its way to it, it hardly climbs or sinks; one who strikes at it by hand finds it at its cruise height', () => {
  const aimedAt = (cat) => {
    const f = flier('0373');
    Object.assign(f.opp, { action: {}, actionIsMove: true, lastMove: { cat } });
    return fly(f, 120).map(({ z }) => z);
  };
  const climbs = aimedAt('spec');
  assert.ok(Math.max(...climbs.slice(1).map((z, i) => Math.abs(z - climbs[i]))) <= 0.41);
  assert.ok(Math.max(...aimedAt('phys')) < E.pbFlightHeight({ bodyH: 30 }) + 1);
});

test('as it begins a shot it flies on a little and comes to rest', () => {
  const f = flier('0373');
  fly(f, 100);
  const { x, y } = f;
  Object.assign(f, { action: {}, actionIsMove: true, actionSerial: 1, lastMove: { cat: 'spec' } });
  const track = fly(f, 60);
  assert.ok(Math.hypot(f.x - x, f.y - y) > 4 && Math.hypot(f.x - x, f.y - y) < 30);
  assert.ok(Math.hypot(track.at(-1).x - track.at(-10).x, track.at(-1).y - track.at(-10).y) < 0.2);
});

test('one that is no sample goes as the engine wants, and has nothing of it on the ground', () => {
  const f = flier('0006');
  E.pbFlightStep(f, 1);
  assert.deepEqual([f.pbAir, E.pbFlightPath(f.b, f, f.opp, 1, 2)], [null, [1, 2]]);
  const down = flier('0373');
  fly(down, 5);
  down.airborne = false;
  E.pbFlightStep(down, 1);
  assert.equal(down.pbAir, null);
});
