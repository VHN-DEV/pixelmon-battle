// What a Pokémon plays for a pose it does not have (engine/patches/29-stand-in-poses/prelude.js).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const prelude = fs.readFileSync(path.join(__dirname, '../../engine/patches/29-stand-in-poses/prelude.js'), 'utf8');
const { PB_STAND_IN_POSES, pbPoseFor, pbHeldPoseFor, pbPlayedPose } = new Function(
  `${prelude}; return { PB_STAND_IN_POSES, pbPoseFor, pbHeldPoseFor, pbPlayedPose };`,
)();

// Its Shoot: frames 0 to 2 wind up, 3 to 5 fire
const fighter = (anims, dex = '0143') => ({ sp: { anims: { Idle: {}, ...anims } }, spec: { dex } });
const shooter = fighter({ Shoot: { hit: 2, ret: 5 }, Attack: { hit: 1, ret: 3 } });

test('a pose of its own is played as asked', () => {
  assert.equal(pbPoseFor(shooter, 'Shoot'), 'Shoot');
  assert.deepEqual(pbHeldPoseFor(shooter, 'Shoot', 7, 9), ['Shoot', 7, 9]);
  const options = { loop: true };
  assert.deepEqual(pbPlayedPose(shooter, 'Shoot', options), ['Shoot', options]);
});

test('a missing one is played by the nearest it has', () => {
  assert.equal(pbPoseFor(shooter, 'SpAttack'), 'Shoot');
  assert.equal(pbPoseFor(shooter, 'MultiStrike'), 'Attack', 'by the stand-in of a stand-in it lacks too');
  assert.equal(pbPoseFor(shooter, 'RearUp'), 'RearUp', 'none fits: the engine plays Idle');
});

test('flying with no Hover of its own, it beats the wings of its Walk; one whose Walk is steps hangs in Idle', () => {
  const walker = { Walk: {} };
  assert.equal(pbPoseFor(fighter(walker, '0144'), 'Hover'), 'Walk');
  assert.equal(pbPoseFor(fighter(walker, '0483-0001'), 'Hover'), 'Idle');
  assert.equal(pbPoseFor(fighter(walker, '0645-0001'), 'Hover'), 'Idle', 'a tiger: its Walk is steps');
  assert.equal(pbPoseFor(fighter({ ...walker, Hover: {} }, '0146'), 'Hover'), 'Hover');
  assert.equal(pbPoseFor(fighter({}, '0733'), 'Hover'), 'Idle', 'no Walk either');
});

test('held, it keeps the wind-up and the shot where its own sheet has them', () => {
  assert.deepEqual(pbHeldPoseFor(shooter, 'SpAttack', 0, 4), ['Shoot', 0, 2]);
  assert.deepEqual(pbHeldPoseFor(shooter, 'SpAttack', 3, 8), ['Shoot', 3, 5]);
  assert.deepEqual(pbHeldPoseFor(shooter, 'SpAttack', 9, 9), ['Shoot', 3, 3]);
  assert.deepEqual(pbPlayedPose(shooter, 'Strike', { holdFrom: 4, holdTo: 6, speed: 2 }), ['Attack', { holdFrom: 2, holdTo: 3, speed: 2 }]);
});

test('no stand-in leads back to itself', () => {
  for (let pose of Object.keys(PB_STAND_IN_POSES)) {
    const seen = new Set();
    while (pose) {
      assert.ok(!seen.has(pose), pose);
      seen.add(pose);
      pose = PB_STAND_IN_POSES[pose];
    }
  }
});
