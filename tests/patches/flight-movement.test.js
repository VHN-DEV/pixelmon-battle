// How each kind moves through the air (engine/patches/31-flight/movement.js): what sets one way of flying apart from another, and that
// none of it makes a flier stronger. The ways: docs/battle/ke-hoach-bay.md, 3.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const WALKS = 1.4;
/** px a tick: how fast it goes in the air. */
const fliesAt = (f) => WALKS * E.pbFlightPace(f);
/** A frame of 8 by 8 px that is one block, seen from the front: the tips of its wings are its upper corners. */
const FRAME = { w: 8, h: 8, data: new Uint8ClampedArray(8 * 8 * 4).fill(255) };
const read = (name) => fs.readFileSync(path.join(__dirname, '../../engine/patches/31-flight', name), 'utf8');
const E = new Function(
  'pbWalks',
  'pbRunsTo',
  'pbTailOf',
  'pbTailHeight',
  'pbTrickOf',
  'pbIsTold',
  'pbBides',
  'pbTargetOf',
  'v0',
  'Q0',
  'io',
  'document',
  `${read('prelude.js')};${read('styles.js')};${read('movement.js')};${read('situations.js')};${read('touches.js')};
  return { PB_FLYING, PB_FLIGHT_STYLES, pbFlightPace, pbFlightPath, pbFlightStep, pbFliesTo, pbFliesOn, pbComesDown, pbFlightHeight, pbFly, pbBob, pbLeanInto, pbLeanOut,
    PB_SITUATIONS, pbDodgeLook, pbRocks, pbTakesWing, pbRunsUp, pbIdlesOver, pbTipsOn, PB_STREAMS };`,
)(
  (f) => fliesAt(f),
  () => null,
  (f) => f.tail || null, // (80-lively-pace: a chase through the air)
  () => 50,
  (f) => f.tail?.trick || null,
  (b, f) => !!f.isTold,
  (b, { ai }) => Object.assign(ai, { nextAttack: Math.max(ai.nextAttack, b.tick + 2), hop: false }),
  (f) => f.opp,
  { wind: [], steam: [] },
  () => {},
  () => ({ a: { sheet: FRAME, rows: 8, w: FRAME.w, h: FRAME.h }, i: 0, r: 0, sx: 1, sy: 1 }),
  { createElement: () => ({ getContext: () => ({ drawImage() {}, getImageData: () => FRAME }) }) },
);

const turnTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** Someone in the air with its foe 160 px off, in an arena without edges near. */
function flier(dex, { floats = false, bodyH = 30 } = {}) {
  const b = {
    tick: 0,
    phase: 'fight',
    W: 2000,
    H: 2000,
    bounds: { minX: 0, maxX: 2000, minY: 0, maxY: 2000 },
    fx: { add() {} },
    sfx() {},
    visual() {},
  };
  let draws = 0;
  b.rng = { int: (low, high) => low + ((++draws * 7) % (high - low + 1)) };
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
  b.fighters = [f, opp];
  return f;
}

/** `ticks` of its flight as the engine leads it: it wants to circle its foe at its usual speed, or at `pace`. @returns {object[]} where it was each tick */
function fly(f, ticks, each = () => {}, pace = fliesAt(f)) {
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
  darter: ['0193', { bodyH: 28 }],
  machine: ['0462', { floats: true }],
  solemn: ['0150', { floats: true, bodyH: 44 }],
  playful: ['0151', { floats: true, bodyH: 22 }],
  drifter: ['0426'],
  swimmer: ['0226', { bodyH: 40 }],
  ghost: ['0093', { floats: true }],
  giant: ['0483', { bodyH: 140 }],
  cloudRider: ['0641', { bodyH: 40 }],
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

test('every style has its way of flying', () => {
  assert.deepEqual(Object.keys(E.PB_FLYING).sort(), [...new Set(E.PB_FLIGHT_STYLES.values())].sort());
});

test('one with wings always flies on, the way it looks, and leans into its turns', () => {
  for (const way of ['hunter', 'glider', 'smallBird', 'jet', 'bat', 'butterfly', 'serpent', 'playful', 'swimmer', 'cloudRider']) {
    assert.ok(Math.min(...speeds(tracks[way])) > 0.6, `${way} hangs in the air ${Math.min(...speeds(tracks[way]))}`);
    const ahead = tracks[way].filter(({ vx, vy, ang }) => Math.cos(Math.atan2(vy, vx) - ang) > 0.7).length;
    assert.ok(ahead > tracks[way].length * 0.95, `${way} flies ahead ${ahead} ticks of ${tracks[way].length}`);
    assert.ok(Math.max(...tracks[way].map(({ lean }) => Math.abs(lean))) > 0.1, `${way} hardly leans`);
  }
});

test('one with wings draws off when it wants to, instead of going round all the same', () => {
  const f = flier('0373'); // Salamence
  fly(f, 90);
  const gap = () => Math.hypot(f.opp.x - f.x, f.opp.y - f.y),
    before = gap();
  for (let i = 0; i < 60; i++) {
    f.b.tick++;
    const away = Math.atan2(f.y - f.opp.y, f.x - f.opp.x);
    [f.mvx, f.mvy] = E.pbFlightPath(f.b, f, f.opp, Math.cos(away) * fliesAt(f), Math.sin(away) * fliesAt(f));
    Object.assign(f, { x: f.x + f.mvx, y: f.y + f.mvy });
    E.pbFlightStep(f, 1);
  }
  assert.ok(gap() - before > 60 * fliesAt(f) * 0.8, `${gap() - before} px off`);
});

test('a legendary bird stands in the air 1 s of every 7, looking at its foe, then sweeps on', () => {
  const slow = speeds(tracks.greatBird).filter((speed) => speed < 0.6).length / tracks.greatBird.length;
  assert.ok(slow > 0.05 && slow < 0.25, `it stands ${slow.toFixed(2)} of the time`);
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

/** Its darts and slides, or its stops: how many ticks each lasted. */
const spells = (track, isStop) =>
  speeds(track)
    .map((speed) => (speed < 0.01 === isStop ? 'x' : ' '))
    .join('')
    .split(/ +/)
    .filter(Boolean)
    .map(({ length }) => length);
/** The most its speed changes in a tick. */
const jerk = (track) =>
  Math.max(...track.slice(1).map(({ vx, vy }, i) => Math.abs(Math.hypot(vx, vy) - Math.hypot(track[i].vx, track[i].vy))));

test('a bee hangs still, darts off in a straight line, stops dead; its face to its foe, leaning into the dart', () => {
  const [darts, stops] = [spells(tracks.darter, false), spells(tracks.darter, true)];
  assert.ok(darts.length > 15 && Math.max(...darts) <= 22 && Math.max(...stops) <= 29, `${darts} ${stops}`);
  assert.ok(jerk(tracks.darter) > 1, 'at once');
  const bends = turns(tracks.darter).filter((turn, i) => speeds(tracks.darter)[i] > 0.01 && speeds(tracks.darter)[i + 1] > 0.01);
  assert.ok(Math.max(...bends.map(Math.abs)) < 1e-6, 'straight');
  assert.ok(Math.max(...tracks.darter.map(({ lean }) => Math.abs(lean))) > 0.15);
  const ahead = tracks.darter.filter(({ vx, vy, ang }) => Math.cos(Math.atan2(vy, vx) - ang) > 0.7).length / tracks.darter.length;
  assert.ok(ahead < 0.4, 'sideways and backwards too');
});

test('the wings of an insect that floats beat all the time, hanging still too', () => {
  const played = [];
  const f = flier('0313', { floats: true });
  fly(f, 5);
  E.pbFly(Object.assign(f, { sp: { dex: '0313', anims: { Hover: {} } }, ensure: (...args) => played.push(args) }), false);
  assert.deepEqual(played, [['Hover', { loop: true, speed: 1.6 }]]);
});

test('a solemn one slides far, gets going and stops softly, and stays all but upright', () => {
  const [slides, stops] = [spells(tracks.solemn, false), spells(tracks.solemn, true)];
  assert.ok(Math.max(...slides) > 60 && stops.length >= 5, `${slides} ${stops}`);
  assert.ok(jerk(tracks.solemn) < 0.15, `${jerk(tracks.solemn)}`);
  assert.ok(Math.max(...tracks.solemn.map(({ lean }) => Math.abs(lean))) < 0.14);
});

test('a machine and a bee go from one of three levels to another', () => {
  for (const way of ['machine', 'darter']) {
    const levels = new Set();
    fly(flier(...SAMPLES[way]), 900, (f) => levels.add(f.pbAir?.level || 0));
    assert.deepEqual([...levels].sort(), [0, 1, 2], way);
  }
});

test('in haste they hardly stop: a chase, or a strike that is due', () => {
  for (const way of ['machine', 'darter', 'solemn']) {
    const chasing = fly(flier(...SAMPLES[way]), 600, undefined, 1.9 * fliesAt(flier(...SAMPLES[way])));
    assert.ok(Math.max(...spells(chasing.slice(60), true), 0) <= 8, way);
  }
});

test('a playful one flies small loops, now to the left, now to the right', () => {
  let [left, right, leftmost, rightmost] = [0, 0, 0, 0];
  for (const turn of turns(tracks.playful)) {
    [left, right] = [Math.max(0, left - turn), Math.max(0, right + turn)];
    [leftmost, rightmost] = [Math.max(leftmost, left), Math.max(rightmost, right)];
  }
  assert.ok(Math.min(leftmost, rightmost) > Math.PI, `${leftmost} ${rightmost}`);
});

test('a somersault: only while nobody attacks, looking ahead all the way, over quickly once an attack begins', () => {
  const rolls = (each) => {
    const f = flier(...SAMPLES.playful);
    let ticks = 0;
    fly(f, 900, (it) => {
      if (it.pbAir?.roll) ticks++;
      each?.(it);
    });
    return ticks;
  };
  assert.ok(rolls() > 30 && rolls() < 150, `${rolls()}`);
  assert.equal(
    rolls((f) => (f.opp.action = {})),
    0,
  );
  const f = flier(...SAMPLES.playful);
  while (!(f.pbAir?.roll > 0.2)) fly(f, 1);
  const { ang } = f;
  fly(f, 5);
  assert.equal(f.ang, ang);
  Object.assign(f, { action: {}, actionIsMove: true, actionSerial: 1, lastMove: { cat: 'spec' } });
  fly(f, 12);
  assert.equal(f.pbAir.roll, 0);
});

test('a balloon and a giant never change course at once', () => {
  for (const way of ['drifter', 'giant']) {
    const jerks = tracks[way].slice(1).map(({ vx, vy }, i) => Math.hypot(vx - tracks[way][i].vx, vy - tracks[way][i].vy));
    assert.ok(Math.max(...jerks) < 0.2, `${way} ${Math.max(...jerks)}`);
  }
  assert.ok(Math.max(...tracks.giant.map(({ lean }) => Math.abs(lean))) < 0.09);
});

test('a swimmer glides on from stroke to stroke, slower and slower; it rises with each', () => {
  const pace = speeds(tracks.swimmer),
    strokes = pace.filter((speed, i) => speed > 1.8 && pace[i - 1] <= 1.8).length;
  assert.ok(strokes >= 10 && strokes <= 13, `${strokes} strokes in 14 s`);
  const slowing = pace.filter((speed, i) => speed < pace[i - 1]).length / pace.length;
  assert.ok(slowing > 0.6, `it slows down ${slowing.toFixed(2)} of the time`);
});

test('a ghost turns sharply at full speed, lurks now and then, and glides close over the ground', () => {
  const { ghost } = tracks,
    corners = turns(ghost).filter((turn, i) => Math.abs(turn) > 0.8 && speeds(ghost)[i] > 1.2 && speeds(ghost)[i + 1] > 1.2).length;
  assert.ok(corners >= 4, `${corners} corners`);
  const lurking = ghost.filter(({ vx, vy }) => Math.hypot(vx, vy) < 0.3);
  assert.ok(lurking.length > ghost.length * 0.08 && lurking.length < ghost.length * 0.3, `${lurking.length}`);
  const highest = (track) => Math.max(...track.map(({ z }) => z));
  assert.ok(Math.min(...ghost.map(({ z }) => z)) < 10 && highest(lurking) > 15);
});

/** What the canvas is told as it draws `f`, and how much of it is seen. */
const drawn = (f) => {
  const calls = {},
    canvas = ['save', 'translate', 'rotate', 'transform', 'scale'].map((name) => [name, (...args) => (calls[name] = args)]);
  E.pbLeanInto(f, Object.fromEntries(canvas));
  calls.alpha = f.alpha;
  E.pbLeanOut(f, { restore() {} });
  return calls;
};

test('a ghost fades as it glides and is all there as it attacks; a sword does not fade', () => {
  const glide = (dex) => {
    const f = Object.assign(flier(dex, { floats: true }), { alpha: 1 });
    while (Math.hypot(f.mvx, f.mvy) < 1.4) fly(f, 10);
    fly(f, 25);
    return f;
  };
  const f = glide('0093');
  assert.ok(drawn(f).alpha < 0.72);
  assert.equal(f.alpha, 1, 'only while it is drawn');
  Object.assign(f, { action: {}, actionIsMove: true, actionSerial: 1, lastMove: { cat: 'spec' } });
  fly(f, 60);
  assert.ok(!(drawn(f).alpha < 0.98));
  assert.equal(drawn(glide('0681')).alpha, 1);
});

test('what trails behind a genie is its cloud: it stays upright itself', () => {
  const f = Object.assign(flier(...SAMPLES.cloudRider), { alpha: 1 });
  let most = null;
  fly(f, 400, () => {
    if (Math.abs(f.pbAir?.lean) > 0.1 && Math.abs(f.mvx) > 1) most = [drawn(f), Math.sign(f.mvx)];
  });
  const [{ transform, rotate }, side] = most;
  assert.equal(rotate, undefined);
  assert.equal(Math.sign(transform[2]), -side, 'its feet behind, its head ahead');
});

test('a jellyfish draws together and spreads with each stroke, a manta does not', () => {
  const widths = (dex) => {
    const f = Object.assign(flier(dex, { floats: true }), { alpha: 1 }),
      all = [];
    fly(f, 200, () => all.push(drawn(f).scale?.[0] ?? 1));
    return [Math.min(...all), Math.max(...all)];
  };
  const [narrow, wide] = widths('0593');
  assert.ok(narrow < 0.9 && wide > 1.05, `${narrow} ${wide}`);
  assert.deepEqual(widths('0226'), [1, 1]);
});

test('each kind goes up and down in its own measure, never below the ground', () => {
  const heights = Object.fromEntries(Object.entries(tracks).map(([way, track]) => [way, track.map(({ z }) => z)]));
  for (const way in heights)
    assert.ok(
      Math.min(...heights[way]) >= 0 && (['jet', 'solemn'].includes(way) || spread(heights[way]) > 4),
      `${way} ${spread(heights[way])}`,
    );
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

test('one with wings that circles by the edge of the arena turns before it, instead of sliding along the wall', () => {
  for (const way of ['hunter', 'glider', 'smallBird', 'jet', 'bat', 'butterfly', 'swimmer', 'cloudRider', 'playful']) {
    const f = flier(...SAMPLES[way]);
    f.b.bounds.maxY = 1060;
    let pressed = 0;
    fly(f, 900, () => {
      f.y = Math.min(f.y, f.b.bounds.maxY);
      if (f.y > f.b.bounds.maxY - 3) pressed++;
    });
    assert.ok(pressed < 45, `${way}: ${pressed} ticks of 900 at the wall`);
  }
});

test('everyone is faster in the air than on foot, each by its kind; nobody goes faster than a chase, 1.9 times its usual speed', () => {
  const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
  for (const way in tracks) {
    const usual = fliesAt(flier(...SAMPLES[way]));
    assert.ok(usual > 1.05 * WALKS, way);
    assert.ok(Math.max(...speeds(tracks[way])) < 1.9 * usual * 1.36, `${way} ${Math.max(...speeds(tracks[way]))}`);
  }
  for (const way of ['hunter', 'glider', 'smallBird', 'jet', 'bat', 'cloudRider'])
    assert.ok(mean(speeds(tracks[way])) > 1.1 * WALKS, `${way} ${mean(speeds(tracks[way]))}`);
  assert.ok(mean(speeds(tracks.jet)) > mean(speeds(tracks.hunter)) && mean(speeds(tracks.hunter)) > mean(speeds(tracks.butterfly)));
});

test('one that the Pokédex tells the speed of has its own; on the ground everyone walks', () => {
  const pace = (dex) => E.pbFlightPace(flier(dex));
  assert.ok(pace('0018') > pace('0277') && pace('0277') > pace('0017'), 'Pidgeot (Mach 2), Swellow, Pidgeotto (slow circles)');
  assert.equal(E.pbFlightPace(Object.assign(flier('0018'), { airborne: false })), 1);
});

test('between two quick blows one with wings keeps its eyes on its foe; with time to fly it turns ahead', () => {
  /** How far it turns in all, radians, over the wait of `waits` ticks for its next strike. */
  const turned = (waits) => {
    const f = flier('0373');
    fly(f, 1);
    Object.assign(f.ai, { plan: { range: [0, 400], cat: 'spec' }, nextAttack: f.b.tick + waits });
    Object.assign(f, { ang: Math.atan2(f.opp.y - f.y, f.opp.x - f.x), mvx: 0, mvy: 0 });
    f.pbAir.isAhead = false;
    let last = f.ang;
    return fly(f, waits).reduce((sum, { ang }) => {
      const step = Math.abs(turnTo(last, ang));
      last = ang;
      return sum + step;
    }, 0);
  };
  const f = flier('0373');
  fly(f, 60);
  for (const to of [2, -2, 3]) {
    f.opp.x = f.x + 100 * Math.cos(f.ang + to);
    f.opp.y = f.y + 100 * Math.sin(f.ang + to);
    f.pbAir.isAhead = false;
    f.ai.nextAttack = f.b.tick + 20;
    assert.ok(Math.abs(turnTo(f.ang, E.pbFliesTo(f))) < 0.121, 'never at a jerk');
  }
  assert.ok(turned(25) < 0.7, `${turned(25)}`);
  assert.ok(turned(120) > 1.5, `${turned(120)}`);
});

test('a row of blows does not jerk it to and fro: it is thrown over once at a time', () => {
  const f = flier('0373');
  fly(f, 60);
  const hit = { frac: 0.5, kbAng: 0 };
  E.pbRocks(f, hit);
  const first = f.pbRock;
  fly(f, 6);
  E.pbRocks(f, hit);
  assert.equal(f.pbRock, first);
  fly(f, 40);
  E.pbRocks(f, hit);
  assert.notEqual(f.pbRock, first);
});

test('the engine has it sidestep and weave as on foot: one with wings flies on without rocking', () => {
  for (const way of ['hunter', 'glider', 'jet', 'cloudRider']) {
    const f = flier(...SAMPLES[way]);
    let [rocks, last, side] = [0, 0, 0];
    for (let i = 0; i < 600; i++) {
      f.b.tick++;
      const line = Math.atan2(f.opp.y - f.y, f.opp.x - f.x),
        to = line + (Math.sin(i * 0.2) > 0 ? 1 : -1) * 1.2; // (its 'weave')
      const [vx, vy] = E.pbFlightPath(f.b, f, f.opp, Math.cos(to) * WALKS, Math.sin(to) * WALKS);
      Object.assign(f, { mvx: vx, mvy: vy, x: f.x + vx, y: f.y + vy });
      f.opp.x = f.x + 160 * Math.cos(line);
      f.opp.y = f.y + 160 * Math.sin(line);
      E.pbFlightStep(f, 1);
      const turn = f.pbAir.turns || 0;
      if (Math.abs(turn) > 0.012 && Math.sign(turn) !== side) [rocks, side] = [rocks + 1, Math.sign(turn)];
      last = turn;
    }
    assert.ok(rocks <= 8 && Number.isFinite(last), `${way} rocks ${rocks} times in 10 s`);
  }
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

/** Its strike by hand is due: it dives, strikes its foe from 60 px off, reaches it, and is free again; then it flies for `ticks`. */
function strikes(dex, ticks, { each, ...more } = {}) {
  const f = Object.assign(flier(dex, { floats: ['0151', '0425'].includes(dex) }), more);
  fly(f, 200);
  f.ai = { ...f.ai, plan: { cat: 'phys', range: [0, 80] }, nextAttack: f.b.tick + 20 };
  fly(f, 25);
  Object.assign(f, { x: f.opp.x - 60, y: f.opp.y, mvx: 0, mvy: 0, action: {}, actionIsMove: true, lastMove: { cat: 'phys' } });
  fly(f, 20, () => (f.x += (f.opp.x - 25 - f.x) * 0.2));
  const from = f.pbAir.z;
  Object.assign(f, { action: null, ang: 0, ai: { ...f.ai, plan: null, nextAttack: 1e9, hop: true } });
  return { f, from, track: fly(f, ticks, each) };
}

test('out of its strike by hand one with wings sweeps on past its foe and up, on its right, and comes round again', () => {
  for (const dex of ['0018', '0149', '0381', '0169', '0021', '0249']) {
    const { f, from, track } = strikes(dex, 36);
    assert.ok(from < 14, `${dex} strikes from low down: ${from}`);
    assert.ok(f.x > f.opp.x + 15 && f.y > f.opp.y + 10, `${dex} is past it: ${f.x - f.opp.x}, ${f.y - f.opp.y}`);
    assert.ok(track.at(-1).z > from + 8, `${dex} is up again: ${from} -> ${track.at(-1).z}`);
    assert.equal(f.ai.hop, false);
    fly(f, 5);
    assert.equal(f.pbAir.pass, null, 'and then it goes where the engine leads it');
  }
});

test('one that hovers does not sweep past its foe, nor one that struck from far off, is thrown over, or is steered by the player', () => {
  const passes = (dex, more) => !!strikes(dex, 1, more).f.pbAir.pass;
  assert.ok(passes('0018'));
  assert.ok(!passes('0151') && !passes('0425'), 'Mew, Drifloon');
  assert.ok(!passes('0018', { isTold: true }));
  assert.ok(!passes('0018', { stagger: 20 }));
  assert.ok(!passes('0018', { each: (f) => (f.opp.x += 200) }));
});

test('in a chase through the air it flies and looks where that takes it, as fast, and up, though its next strike is by hand', () => {
  const f = flier('0018');
  fly(f, 60);
  f.tail = { heads: Math.PI / 2, speed: 5 };
  f.ai.plan = { cat: 'phys' };
  const track = fly(f, 60, () => (f.ai.nextAttack = f.b.tick + 2)).slice(40);
  for (const { vx, vy, ang } of track)
    assert.ok(vy > 4.5 && Math.abs(vx) < 1 && Math.abs(turnTo(ang, Math.PI / 2)) < 0.2, `${vx}, ${vy}, ${ang}`);
  assert.ok(track.at(-1).z > E.pbFlightHeight({ bodyH: 30 }) + 20, `${track.at(-1).z} px up`);
});

test('a trick in such a chase takes it exactly where it says, up too: head over heels in a loop, reared up as it brakes', () => {
  const during = (trick, heads, speed) => {
    const f = flier('0018');
    fly(f, 60);
    f.tail = { heads: 0, speed: 5 };
    fly(f, 40);
    Object.assign(f.tail, { heads, speed, trick });
    const [now] = fly(f, 1);
    return { ...now, pose: f.pbPose, height: f.z };
  };
  const over = during({ z: 90, turn: Math.PI }, 0, -5);
  assert.ok(Math.abs(over.vx + 5) < 1e-9 && Math.abs(over.vy) < 1e-9, 'backwards, on its back');
  assert.equal(over.height, 90);
  assert.ok(Math.abs(over.ang) < 0.2, 'it is turned over, not round');
  assert.ok(Math.abs(over.pose.turn + Math.PI) < 0.4, `${over.pose.turn}`);
  const reared = during({ z: 70, rears: 1 }, 0, 0.5);
  assert.equal(reared.height, 70);
  assert.ok(reared.pose.turn < -0.4 && reared.pose.wide > 1, 'its head up, its wings wide');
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

test('a shot drawn for one that walks does not set it on the ground; a blow, or a move that knows of fliers, may', () => {
  const height = (move, more = {}) => {
    const f = flier('0382', { bodyH: 177 });
    fly(f, 200);
    const { z } = f;
    Object.assign(f, { action: {}, actionIsMove: true, actionSerial: 1, lastMove: move, ...more });
    E.pbFliesOn(f.b, f);
    f.z = 4; // (the move's own step)
    E.pbFlightStep(f, 1);
    return f.z / z;
  };
  assert.strictEqual(height({ cat: 'spec' }), 1);
  assert.strictEqual(height({ cat: 'status' }), 1);
  assert.ok(height({ cat: 'phys' }) < 0.1);
  assert.ok(height({ cat: 'spec' }, { hoverTarget: 6 }) < 0.1);
});

test('a blow with the body that sets it on the ground lets it fall there, and strikes as if it were down at once', () => {
  /** A tick of its move, which says where it is now; what the move finds its user at. */
  const goesOn = (f, step) => {
    f.b.tick++;
    E.pbFliesOn(f.b, f);
    const found = f.z;
    Object.assign(f, step);
    E.pbFlightStep(f, 1);
    E.pbComesDown(f);
    return found;
  };
  const strikes = () => {
    const f = flier('0382', { bodyH: 177 });
    fly(f, 200);
    Object.assign(f, { action: {}, actionIsMove: true, actionSerial: 1, lastMove: { cat: 'phys' }, hoverTarget: 0, z: 100 });
    goesOn(f, {});
    return f;
  };
  const f = strikes(),
    seen = [f.z];
  for (let tick = 0; tick < 14; tick++) {
    const found = goesOn(f, { z: 0 });
    assert.strictEqual(found, tick ? 0 : 100);
    seen.push(f.z);
  }
  const steps = seen.slice(1).map((z, i) => seen[i] - z);
  assert.ok(Math.max(...steps) <= 19 && steps.slice(1, 9).every((step, i) => step > steps[i]), `${seen}`);
  assert.deepStrictEqual(seen.slice(10), [0, 0, 0, 0, 0]);

  const dives = strikes(); // (faster and faster, as its move has it)
  for (const z of [96, 88, 74, 52, 20, 0]) (goesOn(dives, { z }), assert.strictEqual(dives.z, z));
  const blinks = strikes();
  goesOn(blinks, { z: 0, x: blinks.x + 200 });
  assert.strictEqual(blinks.z, 0);
  const ends = strikes(); // (its move is over while it falls: it flies on from there)
  goesOn(ends, { z: 0 });
  goesOn(ends, { action: null });
  assert.deepStrictEqual([ends.z, ends.pbAir.z, ends.pbAir.down], [96, 96, null]);
});

test('one that never leaves the ground goes as the engine wants, and nobody has any of it on the ground', () => {
  const f = flier('0009', { floats: true });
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

// ---- what befalls it (situations.js)

/** Every kind in the air for a while, then `change`d; and `ticks` of the engine's own fall after it. @returns {object[]} each tick's pose */
function befalls(kind, change, ticks) {
  const [dex, options] = SAMPLES[kind];
  const f = Object.assign(flier(dex, options), { flies: !options?.floats, hp: 100, maxHp: 100, vz: 0 });
  Object.assign(f.b, { shakeAdd() {}, sfx() {} });
  fly(f, 60);
  f.z = Math.max(20, f.pbAir.z);
  change(f);
  const track = [];
  for (let i = 0; i < ticks; i++) {
    f.b.tick++;
    E.pbFlightStep(f, 1);
    if (f.fainted || f.falling) {
      f.z = Math.max(0, f.z + f.vz);
      f.vz = f.z > 0 ? f.vz - 0.3 : 0;
    }
    track.push({ z: f.z, ...f.pbPose });
  }
  return track;
}
const faints = (f) => Object.assign(f, { fainted: true, airborne: false, hp: 0 });

test('every way of flying has its own ways to dodge, to reel and to fall', () => {
  assert.deepEqual(Object.keys(E.PB_SITUATIONS).sort(), Object.keys(E.PB_FLYING).sort());
});

test('one that faints is on the ground before it is called back, upright, however it falls; a balloon later than a bird of prey', () => {
  const lands = {};
  for (const kind of Object.keys(SAMPLES)) {
    const track = befalls(kind, faints, 75);
    lands[kind] = track.findIndex(({ z }) => z === 0);
    assert.ok(lands[kind] > 0 && lands[kind] < 70, `${kind} lands after ${lands[kind]} ticks`);
    const { turn, wide, high, aside, fade } = track.at(-1);
    assert.deepEqual([turn, wide, high, aside, fade], [0, 1, 1, 0, 0], kind);
  }
  assert.ok(lands.drifter > lands.hunter && lands.hunter > lands.machine);
});

test('knocked down it falls as fast as the engine has it, turning over on the way', () => {
  const isDown = (f) => Object.assign(f, { falling: true, airborne: false, z: 45 });
  const [bird, machine] = [befalls('hunter', isDown, 30), befalls('machine', isDown, 30)];
  assert.deepEqual(
    bird.map(({ z }) => z),
    machine.map(({ z }) => z),
  );
  assert.ok(Math.max(...bird.map(({ turn }) => Math.abs(turn))) > 4);
  assert.equal(Math.max(...machine.map(({ turn }) => Math.abs(turn))), 0);
});

test('a dodge has the look of its kind and leaves nothing behind; it does not move it', () => {
  const dodge = (kind) => {
    const track = [];
    const f = Object.assign(flier(...SAMPLES[kind]), { hp: 100, maxHp: 100 });
    fly(f, 60);
    const at = [f.x, f.y];
    for (let i = 0; i < 14; i++) {
      f.b.tick++;
      if (i < 11) E.pbDodgeLook(f, i / 11, Math.PI / 2);
      E.pbFlightStep(f, 1);
      track.push(f.pbPose);
    }
    assert.deepEqual([[f.x, f.y], track.at(-1).turn, track.at(-1).fade], [at, 0, 0], kind);
    return track;
  };
  const most = (track, of) => Math.max(...track.map(of));
  assert.ok(most(dodge('ghost'), ({ fade }) => fade) > 0.6);
  assert.ok(most(dodge('jet'), ({ wide, high }) => 1 - wide * high) > 0.5);
  assert.ok(most(dodge('bat'), ({ up }) => up) > 5 && most(dodge('bat'), ({ up }) => -up) > 5);
  assert.equal(
    most(dodge('machine'), ({ turn, fade }) => Math.abs(turn) + fade),
    0,
  );
});

test('a blow makes it swing and come to rest; the ticks of a beam do not start it over', () => {
  const rests = befalls('drifter', (f) => E.pbRocks(f, { frac: 0.4, kbAng: 0 }), 240);
  assert.ok(Math.max(...rests.map(({ turn }) => turn)) > 0.3 && rests.at(-1).turn === 0);
  const f = Object.assign(flier('0373'), { hp: 100, maxHp: 100 });
  fly(f, 20);
  E.pbRocks(f, { frac: 1 });
  const { pbRock } = f;
  E.pbRocks(f, { frac: 0.2, stream: true });
  assert.equal(f.pbRock, pbRock);
});

test('one with wings crouches, then leaps up; out of its ball it is in the air at once, unless it was knocked down', () => {
  const f = Object.assign(flier('0373'), { flies: true, z: 0, hp: 100, maxHp: 100 });
  const track = fly(f, 26);
  assert.ok(track[4].z <= 2 && track[16].z > 0.8 * E.pbFlightHeight(f), `${track.map(({ z }) => z.toFixed(0))}`);
  const out = Object.assign(flier('0373'), { flies: true, z: 0, airborne: false });
  E.pbTakesWing(out);
  assert.deepEqual([out.flying, out.z], [true, E.pbFlightHeight(out)]);
  const down = Object.assign(flier('0373'), { flies: true, z: 0, airborne: false, pbUpAt: 100 });
  E.pbTakesWing(down);
  assert.deepEqual([down.flying, down.z], [undefined, 0]);
});

test('worn out it flies lower and wavers; asleep, one that floats hangs low and still', () => {
  const height = (change) => {
    const f = Object.assign(flier('0093', { floats: true }), { hp: 100, maxHp: 100 }, change);
    const track = fly(f, 400).slice(200);
    return { f, z: track.reduce((sum, { z }) => sum + z, 0) / track.length };
  };
  const [well, worn, asleep] = [{}, { hp: 15 }, { status: 'slp' }].map(height);
  assert.ok(worn.z < 0.85 * well.z && Math.abs(worn.f.pbPose.turn) > 0);
  assert.ok(asleep.z < 0.5 * well.z);
});

// ---- the touches of single species (touches.js)

const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
const heights = (track) => track.map(({ z }) => z);

test('Archeops runs up on the ground before it leaps, the others leap at once', () => {
  const start = (dex) => Object.assign(flier(dex), { flies: true, z: 0, hp: 100, maxHp: 100 });
  const ran = [];
  const f = start('0567');
  const track = fly(f, 70, () => ran.push(E.pbRunsUp(f)));
  assert.ok(Math.max(...heights(track).slice(0, 30)) === 0 && ran.slice(2, 30).every(Boolean));
  assert.ok(track[60].z > 0.8 * E.pbFlightHeight(f) && !E.pbRunsUp(f));
  assert.ok(Math.hypot(track[29].x - track[0].x, track[29].y - track[0].y) > 20, 'it does not run on the spot');
  const other = start('0373');
  fly(other, 5);
  assert.equal(E.pbRunsUp(other), false);
});

test('Scyther stays low and Flittle hardly leaves the ground; Scyther rises to strike', () => {
  const scyther = flier('0123');
  const low = mean(heights(fly(scyther, 300).slice(100)));
  assert.ok(low < 0.4 * E.pbFlightHeight(scyther), `${low}`);
  Object.assign(scyther.ai, { plan: {}, nextAttack: scyther.b.tick + 10 });
  assert.ok(fly(scyther, 14).at(-1).z > low + 2);
  assert.ok(Math.max(...heights(fly(flier('0955', { floats: true, bodyH: 18 }), 300).slice(100))) < 6);
});

test('Pelipper skims the water and flies as others do over land', () => {
  const height = (isOver) => mean(heights(fly(Object.assign(flier('0279'), { pbIsOverWater: isOver }), 400).slice(200)));
  assert.ok(height(true) < 8 && height(false) > 14, `${height(true)} ${height(false)}`);
});

test('Vibrava flies in short hops: every two seconds it is down for a moment, but not while its strike is due', () => {
  const down = (plan) =>
    fly(Object.assign(flier('0329'), { ai: { mode: 'normal', plan, nextAttack: 0 } }), 600).filter(({ z }) => z < 4).length / 600;
  assert.ok(down(null) > 0.1 && down(null) < 0.35, `${down(null)}`);
  assert.equal(down({}), 0);
});

test('Volbeat and Illumise on one side fly the same figure, mirrored', () => {
  const [volbeat, illumise] = [flier('0313', { bodyH: 20 }), flier('0314', { bodyH: 20 })];
  for (const f of [volbeat, illumise]) fly(f, 1);
  volbeat.b.fighters = [volbeat, volbeat.opp, illumise];
  illumise.b = volbeat.b;
  volbeat.b.tick = 100;
  const across = [];
  for (; volbeat.b.tick < 300; volbeat.b.tick++) across.push([volbeat, illumise].map((f) => E.pbFlightPath(f.b, f, f.opp, 0, 0.5)));
  const settled = across.slice(20);
  const mirrored = settled.filter(([[a], [b]]) => Math.abs(a + b) < 0.05).length / settled.length;
  assert.ok(mirrored > 0.9, `${mirrored}`);
  assert.ok(spread(settled.map(([[x]]) => x)) > WALKS);
});

test('Minior drops to the ground as it means to flee, lies there a moment, rises, and does not do it again at once; not under attack', () => {
  const flee = (foeStrikes) => {
    const f = flier('0774', { floats: true, bodyH: 14 });
    fly(f, 100);
    if (foeStrikes) Object.assign(f.opp, { action: {}, actionIsMove: true });
    const track = [];
    for (let i = 0; i < 300; i++) {
      f.b.tick++;
      const away = Math.atan2(f.y - f.opp.y, f.x - f.opp.x);
      const [vx, vy] = E.pbFlightPath(f.b, f, f.opp, Math.cos(away) * fliesAt(f), Math.sin(away) * fliesAt(f));
      Object.assign(f, { mvx: vx, mvy: vy });
      E.pbFlightStep(f, 1);
      f.z += (f.pbAir.z - f.z) * 0.1;
      track.push(f.z);
    }
    return track;
  };
  const track = flee(false);
  const [first, last] = [track.indexOf(0), track.lastIndexOf(0)];
  assert.ok(first > 0 && first < 50 && last - first > 20 && last - first < 45, `${first} ${last}`);
  assert.ok(track.at(-1) > 8);
  assert.ok(!flee(true).includes(0));
});

test('Sigilyph, Ninjask, Yanmega and Escavalier go round their foe the same way about, whichever way the engine would have it', () => {
  for (const dex of ['0561', '0291', '0469', '0589']) {
    const f = flier(dex, { bodyH: 40 });
    const about = [];
    for (let i = 0; i < 900; i++) {
      const { x, y } = f;
      fly(f, 1, () => {}, i % 200 < 100 ? WALKS : -WALKS);
      about.push(turnTo(Math.atan2(y - f.opp.y, x - f.opp.x), Math.atan2(f.y - f.opp.y, f.x - f.opp.x)));
    }
    const settled = about.slice(120).filter((turn) => Math.abs(turn) > 1e-3);
    const share = settled.filter((turn) => turn > 0).length / settled.length;
    assert.ok(share > 0.95 || share < 0.05, `${dex}: ${share}`);
  }
});

test('a gust thins Gastly for a moment and swings it harder than another blow', () => {
  const blown = (fx) => {
    const f = Object.assign(flier('0092', { floats: true }), { hp: 100, maxHp: 100 });
    fly(f, 60);
    E.pbRocks(f, { frac: 0.4, kbAng: 0, fx });
    const poses = [];
    for (let i = 0; i < 200; i++) {
      fly(f, 1);
      poses.push({ ...f.pbPose });
    }
    return poses;
  };
  const [gust, blow] = [blown('wind'), blown('ice')];
  assert.ok(gust[2].fade > 0.4 && gust[2].fade > blow[2].fade);
  assert.deepEqual([gust.at(-1).fade, gust.at(-1).turn], [blow.at(-1).fade, blow.at(-1).turn]);
  const most = (poses) => Math.max(...poses.map(({ turn }) => Math.abs(turn)));
  assert.ok(most(gust) > 1.3 * most(blow), `${most(gust)} ${most(blow)}`);
});

test('what they shed is shed in flight only, and only by them', () => {
  const shed = (dex, action = null) => {
    const f = flier(dex, { floats: true });
    let count = 0;
    Object.assign(f.b, { addLight() {}, fx: { add: () => count++ } });
    f.afterimage = () => count++;
    fly(f, 100);
    f.action = action;
    count = 0;
    for (let i = 0; i < 100; i++) {
      f.b.tick++;
      f.mvx = 2 * WALKS;
      E.pbFlightStep(f, 1);
    }
    return count;
  };
  for (const dex of ['0338', '0291', '0785', '0488', '0637', '0313', '0314']) assert.ok(shed(dex) > 10 && !shed(dex, {}), dex);
  assert.equal(shed('0337'), 0);
});

// ---- where they fly: on Manual, in a crowd, over a field (step 9 of the plan)

/** `ticks` of one the player steers, the stick let go. */
function letGo(f, ticks) {
  const track = [];
  for (let i = 0; i < ticks; i++) {
    f.b.tick++;
    const [vx, vy] = E.pbIdlesOver(f, WALKS);
    Object.assign(f, { mvx: vx, mvy: vy, x: f.x + vx, y: f.y + vy });
    E.pbFlightStep(f, 1);
    track.push({ x: f.x, y: f.y, vx, vy });
  }
  return track;
}

test('with the stick let go it flies about the spot in its own way, and the heavy and the solemn hang there', () => {
  for (const [way, args] of Object.entries(SAMPLES)) {
    const f = flier(...args);
    fly(f, 5);
    const [x, y] = [f.x, f.y];
    const track = letGo(f, 600);
    const far = Math.max(...track.map((at) => Math.hypot(at.x - x, at.y - y)));
    if (['greatBird', 'machine', 'solemn', 'giant'].includes(way)) assert.equal(far, 0, way);
    else assert.ok(far > 5 && far < 16 + 0.75 * f.bodyH, `${way} ${far}`);
    assert.ok(Math.max(...speeds(track)) <= 1.9 * WALKS, way);
  }
});

test('the spot it flies about lies inside the arena, and it takes another one when it was moved', () => {
  const f = flier('0373');
  fly(f, 5);
  Object.assign(f, { x: 1, y: 1 });
  assert.ok(
    letGo(f, 400)
      .slice(60)
      .every((at) => at.x > 0 && at.y > 0),
  );
  Object.assign(f, { x: 600, y: 600 });
  assert.ok(letGo(f, 300).every((at) => Math.hypot(at.x - 600, at.y - 600) < 45));
});

test('two of a kind on one side do not move in time', () => {
  const heights = [0, 2].map((dblFi) => fly(Object.assign(flier('0169'), { dblFi }), 300).map(({ z }) => z));
  assert.ok(mean(heights[0].map((z, i) => Math.abs(z - heights[1][i]))) > 1);
});

test('carried high up by a move it comes down again, though a shot is on its way to it', () => {
  const f = flier('0249', { bodyH: 110 });
  fly(f, 60);
  f.z = 400;
  Object.assign(f.opp, { action: {}, actionIsMove: true, lastMove: { cat: 'spec' } });
  assert.ok(fly(f, 240).at(-1).z < 2 * E.pbFlightHeight(f) + 60);
});

test('one that walks and floats only over water has no way of flying: frozen or fainted it just comes down', () => {
  const f = Object.assign(flier('0094', { floats: true }), { hp: 0, maxHp: 100, fainted: true });
  for (let i = 0; i < 40; i++, f.b.tick++) E.pbFlightStep(f, 1);
  assert.equal(f.pbFall, null);
});

/** The pixels of a drawing, one character each: '.' is empty. */
function frameOf(...rows) {
  const px = new Uint8ClampedArray(rows.length * rows[0].length * 4);
  rows.forEach((row, y) => [...row].forEach((c, x) => (px[(y * row.length + x) * 4 + 3] = c === '.' ? 0 : 255)));
  return [px, rows[0].length, rows.length];
}

test('the tips of the wings are found on the sprite: both from the front, the far one from the side, never on the head', () => {
  const front = frameOf('#.........#', '.##.....##.', '...#####...', '....###....', '....#.#....');
  assert.deepEqual(
    E.pbTipsOn(...front, 0),
    [
      [0, 0],
      [10, 0],
    ],
    'towards us its right wing is on our left',
  );
  assert.deepEqual(E.pbTipsOn(...front, 4), [
    [10, 0],
    [0, 0],
  ]);
  const side = frameOf('..#.......#', '..##.....##', '...#######.', '#######....', '...#..#....'); // (its head on the right, as high as its wing)
  assert.deepEqual(E.pbTipsOn(...side, 2), [null, [2, 0]]);
  assert.deepEqual(E.pbTipsOn(...side, 2, { x: 3, y: 1 }), [null, null], 'a crest is no wing');
});

test('wind streams off the wings of a swift one at full speed, in an unbroken line, and off nobody who flies at leisure', () => {
  const streams = (dex, share) => {
    const f = flier(dex);
    let wind = null;
    f.b.visual = (visual) => (wind = visual);
    f.afterimage = () => {};
    for (let i = 0; i < 60; i++) {
      f.b.tick++;
      [f.mvx, f.mvy] = [share * fliesAt(f), 0];
      f.x += f.mvx;
      E.pbFlightStep(f, 1);
      wind?.update();
    }
    return { f, wind, lines: f.pbAir.lines };
  };
  const { f, wind, lines } = streams('0018', 1.2);
  for (const line of lines) {
    assert.ok(line.length > 15 && line.length <= E.PB_STREAMS.lasts, `it does not grow for ever: ${line.length}`);
    line.slice(1).forEach(({ from }, i) => assert.deepEqual(from, [line[i].x, line[i].y], 'each begins where the last one ended'));
    assert.ok(line[0].x < line.at(-1).x, 'behind it');
  }
  f.b.tick += E.PB_STREAMS.lasts;
  assert.ok(wind.update(), 'and it is gone once the wind is');
  assert.equal(streams('0018', 0.7).wind, null, 'Pidgeot at leisure');
  assert.equal(streams('0017', 1.2).wind, null, 'Pidgeotto is not swift');
  assert.equal(streams('0785', 1.2).wind, null, 'Tapu Koko leaves a blur');
});
