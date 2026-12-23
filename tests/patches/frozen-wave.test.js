// Ice against Surf's wave (engine/patches/09-water-moves/frozen-wave.js): how strong an Ice move freezes it, what becomes of its rider, and
// when the computer answers a wave that way.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const sourceOf = (file) => fs.readFileSync(path.join(__dirname, '../../engine/patches', file), 'utf8');
// The names of the engine (and of other patches) the code uses: the attacking stat, a beam's length, waits, clamping, dust, …
const ENGINE = {
  t1s: (f, kind) => f[kind],
  V1: (beam) => beam.len,
  OCa: [],
  Y: (v, from, to) => Math.min(to, Math.max(from, v)),
  Q0() {},
  *K(ticks) {
    for (let t = 0; t < ticks; t++) yield;
  },
  pbVisual2D() {}, // (the picture of the ice: only in a browser)
};
const { PbWaveFrost, pbRideIce, pbIceStrikes, pbIceTouches, pbIceAnswer } = new Function(
  ...Object.keys(ENGINE),
  `${sourceOf('10-orb-clash/prelude.js')}\n${sourceOf('09-water-moves/frozen-wave.js').replace(/\.map\(\(rgb\) => pbPacked.*\n/, ';\n')}
  return { PbWaveFrost, pbRideIce, pbIceStrikes, pbIceTouches, pbIceAnswer };`,
)(...Object.values(ENGINE));

const SURF = { name: 'Surf', type: 'water', cat: 'spec', power: 90 };
const BLIZZARD = { name: 'Blizzard', type: 'ice', cat: 'spec', power: 110, range: [40, 200] };
const ICE_SHARD = { name: 'Ice Shard', type: 'ice', cat: 'phys', power: 40, range: [20, 190] };

/** A wave that runs to the right from its rider at (0, 0), at a foe at (150, 0). */
function waveAt(s, { riding = s > -14 } = {}) {
  const fighter = (side, types, more) => ({
    side,
    types,
    phys: 100,
    spec: 100,
    actionSerial: 1,
    action: {},
    z: 0,
    play() {},
    release() {},
    ...more,
  });
  const user = fighter(0, ['water'], { x: riding ? s - 4 : 0, y: 0, z: riding ? 100 : 0, ghost: riding, pbMove: SURF }),
    foe = fighter(1, ['ice'], { x: 150, y: 0, pbMove: BLIZZARD, moves: [BLIZZARD] });
  const b = {
    tick: 100, frame: 100, beams: [], threats: [], audio: [], loops: {}, texts: [], fx: { add() {} }, bounds: { minX: -300, minY: -200, maxX: 300, maxY: 200 },
    vrng: { range: (from) => from, int: (from) => from }, rng: { chance: () => true },
    sfx() {}, flash() {}, shakeAdd() {}, loopStop() {}, text(x, y, text) { this.texts.push(text); },
  }; // prettier-ignore
  const S = { s, h: 120, riding, carry: 0 },
    wave = {
      draw() {},
      wave14: { w: S, ox: 0, oy: 0, ux: 1, uy: 0, nx: 0, ny: 1, half: 400, pos: (across, along = S.s) => ({ x: along, y: across }) },
    };
  return { b, user, foe, S, wave, frost: new PbWaveFrost(b, user, foe, wave) };
}

test('a strong Ice move freezes the wave where it meets it; a weak one does not, but two do', () => {
  const { b, foe, S, frost } = waveAt(60);
  b.actor = foe;
  pbIceTouches(b, 100, 0);
  assert.ok(!S.ice, 'that far before the wave');
  pbIceTouches(b, 65, 30);
  assert.strictEqual(S.ice.across, 30);
  assert.deepStrictEqual(b.texts, ['THE WAVE FROZE!']);
  assert.ok(!frost.isOpen(), 'it freezes once');

  const weak = waveAt(60),
    strike = () => pbIceStrikes(weak.b, weak.foe, weak.user, ICE_SHARD);
  strike();
  strike();
  assert.ok(!weak.S.ice, 'one use counts once, however often it strikes');
  weak.foe.actionSerial++;
  strike();
  assert.ok(weak.S.ice, 'two of them');
});

test('only Ice, of the other side, on the wave or on the Pokémon riding it', () => {
  const isFrozenBy = (move, { side = 1, at = 60 } = {}) => {
    const { b, user, foe, S } = waveAt(at);
    pbIceStrikes(b, { ...foe, side }, user, move);
    return !!S.ice;
  };
  assert.ok(isFrozenBy(BLIZZARD));
  assert.ok(!isFrozenBy({ ...BLIZZARD, type: 'fire' }));
  assert.ok(!isFrozenBy({ ...BLIZZARD, power: 0 }), 'a move that does no damage');
  assert.ok(!isFrozenBy(BLIZZARD, { side: 0 }), 'an ally');
  assert.ok(!isFrozenBy(BLIZZARD, { at: -100 }), 'the rider still waits for the wave');
});

test('an Ice beam freezes the wave it reaches into', () => {
  const { b, foe, S, wave } = waveAt(60),
    beam = { alive: true, owner: foe, x0: 150, y0: 0, ang: Math.PI, len: 80 };
  b.beams.push(beam);
  wave.update();
  assert.ok(!S.ice, 'too short');
  beam.len = 100;
  wave.update();
  assert.ok(S.ice);
});

test('its rider is stuck on it, falls when it shatters, and is dazed', () => {
  const { b, user, foe, S, wave, frost } = waveAt(60);
  pbIceStrikes(b, foe, user, BLIZZARD);
  const rest = pbRideIce(frost);
  let ticks = 0;
  while (!wave.dead) {
    assert.ok(!rest.next().done && ++ticks < 100);
    if (!wave.dead) assert.ok(user.z === 100 && Math.abs(user.x - 56) < 1);
  }
  assert.ok(ticks > 30);
  assert.ok(!user.ghost && !S.riding && user.stagger === undefined, 'falling');
  user.z = 0;
  assert.ok(rest.next().done);
  assert.ok(user.stagger > 30);
});

test('the computer answers a wave with an Ice move that is strong enough, once, and in time', () => {
  const answer = (s, move, isReady = true) => {
    const { b, user, foe } = waveAt(s);
    foe.moves = [SURF, move];
    const first = pbIceAnswer(b, foe, user, () => isReady);
    return [first, pbIceAnswer(b, foe, user, () => isReady)];
  };
  assert.deepStrictEqual(answer(-150, BLIZZARD), [BLIZZARD, undefined]);
  assert.deepStrictEqual(answer(-150, ICE_SHARD), [undefined, undefined], 'too weak');
  assert.deepStrictEqual(answer(-150, BLIZZARD, false), [undefined, undefined], 'not ready');
  assert.deepStrictEqual(answer(-300, BLIZZARD), [undefined, undefined], 'too early');
  assert.deepStrictEqual(answer(-20, BLIZZARD), [undefined, undefined], 'too late');
});
