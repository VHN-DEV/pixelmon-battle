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
  return { PB_FLYING, PB_FLIGHT_STYLES, pbFlightPath, pbFlightStep, pbFliesTo, pbFliesOn, pbFlightHeight, pbFly, pbBob };`,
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
  glider: ['0278'],
  smallBird: ['0016', { bodyH: 20 }],
  greatBird: ['0249', { bodyH: 110 }],
  jet: ['0381'],
  bat: ['0169'],
  butterfly: ['0012', { bodyH: 24 }],
  serpent: ['0384', { floats: true, bodyH: 90 }],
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

test('every way of flying is a style that somebody has, and so are the ones who have it so far', () => {
  for (const [way, { only = [] }] of Object.entries(E.PB_FLYING)) {
    assert.ok([...E.PB_FLIGHT_STYLES.values()].includes(way), way);
    assert.deepEqual([...new Set(only.map((id) => E.PB_FLIGHT_STYLES.get(id)))].join(), only.length ? way : '');
  }
});

test('one with wings always flies on, the way it looks, and leans into its turns', () => {
  for (const way of ['hunter', 'glider', 'smallBird', 'jet', 'bat', 'butterfly', 'serpent']) {
    assert.ok(Math.min(...speeds(tracks[way])) > 1, `${way} hangs in the air`);
    const ahead = tracks[way].filter(({ vx, vy, ang }) => Math.cos(Math.atan2(vy, vx) - ang) > 0.7).length;
    assert.ok(ahead > tracks[way].length * 0.95, `${way} flies ahead ${ahead} ticks of ${tracks[way].length}`);
    assert.ok(Math.max(...tracks[way].map(({ lean }) => Math.abs(lean))) > 0.1, `${way} hardly leans`);
  }
});

test('a legendary bird stands in the air 2 s of every 7, looking at its foe, then sweeps on', () => {
  const slow = speeds(tracks.greatBird).filter((speed) => speed < 0.6).length / tracks.greatBird.length;
  assert.ok(slow > 0.1 && slow < 0.35, `it stands ${slow.toFixed(2)} of the time`);
  assert.ok(Math.max(...speeds(tracks.greatBird)) > 1.8);
});

test('a glider turns wider than a hunter, a small bird closer; a small bird leaps, a jet keeps level', () => {
  /** How far it turns in a tick, radians, as its foe is suddenly on its other side. */
  const closest = (way) => {
    const f = flier(...SAMPLES[way]);
    fly(f, 100);
    f.opp.x = 2 * f.x - f.opp.x;
    f.opp.y = 2 * f.y - f.opp.y;
    return Math.max(...turns(fly(f, 60)).map(Math.abs));
  };
  assert.ok(closest('glider') < closest('hunter') && closest('hunter') < closest('smallBird'));
  const rises = (way) =>
    tracks[way].slice(2).filter(({ z }, i) => z > tracks[way][i + 1].z && tracks[way][i + 1].z <= tracks[way][i].z).length;
  assert.ok(rises('smallBird') > 3 * rises('glider'), `${rises('smallBird')} ${rises('glider')}`);
  assert.ok(spread(tracks.jet.slice(-400).map(({ z }) => z)) < 6);
});

test('a hunter turns in wide curves, a bat swerves all the time', () => {
  assert.ok(Math.max(...turns(tracks.hunter).map(Math.abs)) < 0.12);
  assert.ok(swerves(tracks.bat) > 4 * swerves(tracks.hunter) + 10, `${swerves(tracks.bat)} ${swerves(tracks.hunter)}`);
});

test('a butterfly wanders slowly, a serpent swings in even curves and rests a while when nothing takes it anywhere', () => {
  const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
  assert.ok(mean(speeds(tracks.butterfly)) < mean(speeds(tracks.bat)));
  const curves = swerves(tracks.serpent);
  assert.ok(curves >= 10 && curves <= 18, `${curves} curves in 14 s`);
  const waiting = fly(flier(...SAMPLES.serpent), 900, undefined, 0);
  const rests = speeds(waiting).filter((speed) => speed < 0.6).length / 900;
  assert.ok(rests > 0.1 && rests < 0.35, `it rests ${rests.toFixed(2)} of the time`);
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
  for (const way in heights)
    assert.ok(Math.min(...heights[way]) >= 0 && (way === 'jet' || spread(heights[way]) > 4), `${way} ${spread(heights[way])}`);
  assert.ok(Math.max(...heights.hunter) > 45, 'a hunter climbs high while its foe is far off');
});

test('one that glides beats its wings all the way up and holds them still in a dive, and its body never jerks', () => {
  const f = flier('0373');
  Object.assign(f, { mvx: 2, sp: { dex: '0373', anims: { Hover: { durations: Array(9).fill(5) } } }, ensure: (pose) => (f.anim = pose) });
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

test('one whose way is not built yet goes as the engine wants, and nobody has any of it on the ground', () => {
  const f = flier('0092', { floats: true });
  E.pbFlightStep(f, 1);
  assert.deepEqual([f.pbAir, E.pbFlightPath(f.b, f, f.opp, 1, 2)], [null, [1, 2]]);
  const down = flier('0373');
  fly(down, 5);
  down.airborne = false;
  E.pbFlightStep(down, 1);
  assert.equal(down.pbAir, null);
});

test('Reshiram and Zekrom keep the flight the engine gives them and only lean', () => {
  const f = Object.assign(flier('0643'), { airborne: false, z: 16, mvx: 2, mvy: 0, ang: Math.PI / 2 });
  f.spec.soar = true;
  for (let i = 0; i < 40; i++) {
    [f.mvx, f.mvy] = [2 * Math.cos(i * 0.05), 2 * Math.sin(i * 0.05)];
    E.pbFlightStep(f, 1);
  }
  assert.ok(Math.abs(f.pbAir.lean) > 0.1);
  assert.deepEqual([E.pbFlightPath(f.b, f, f.opp, 1, 2), E.pbFliesTo(f)], [[1, 2], null]);
  f.z = 0;
  for (let i = 0; i < 200; i++) E.pbFlightStep(f, 1);
  assert.ok(Math.abs(f.pbAir.lean) < 0.01, 'upright on the ground');
});
