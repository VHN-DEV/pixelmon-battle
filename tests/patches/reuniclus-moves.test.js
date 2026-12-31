// Reuniclus's looks of its moves (engine patch 117-reuniclus-moves) in the engine, in headless Chrome: they hit as hard and do the same as the
// engine's; all but the two it does asleep are played in its sheet's poses; all of them end and leave it as it was, also when they are broken
// off midway; Strength slams a foe it can lift on either side of it, and strikes one too large. Solosis and Duosion share two of them.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const POSES = require('../../public/adventure/anims.json')['0579s'].anims;
const POOL = require('../../public/adventure/species.json').reuniclus.pool.map(({ name }) => name);
const NO_BLOW = ['Future Sight', 'Light Screen', 'Reflect']; // (Future Sight's falls later)
const DRAWN = ['Shadow Ball', 'Psybeam', 'Psychic', 'Focus Blast', 'Thunder', 'Strength', 'Dizzy Punch', 'Thunder Punch', 'Ice Punch', 'Fire Punch', ...NO_BLOW];
/** The engine has two versions of it, 1 and 12% paralysis or 1.1 and 20%, and the dice pick: this is as strong as they are together. */
const APART = { 'Thunder Punch': 0.06 };
/** Those that stay as the engine has them: it does them asleep. */
const KEPT = ['Rest', 'Sleep Talk'];
/** It faints as it ends. */
const LAST = ['Explosion'];
const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/117-reuniclus-moves/acted-looks.js'), 'utf8');
const ACTS = new Function('PB_RC_LOOKS', 'pbZrActing', `${source}; return PB_RC_ACTS;`)({}, () => {});
const parts = (names, count) => Array.from({ length: count }, (_, part) => names.filter((_, n) => n % count === part));

/** Runs in the page: Strength on `rival`; where the foe is beside Reuniclus (-1 behind it, 1 before it) at each blow it takes, and what they do. */
function slams(rival) {
  const { b, user, foe, moves } = window.duel('reuniclus', window.poolOf('reuniclus').find(({ name }) => name === 'Strength').id, { foes: [rival] });
  for (let i = 0; i < 60; i++) b.step();
  const { minX, maxX, minY, maxY } = b.bounds;
  Object.assign(foe, { maxHp: 1e5, hp: 1e5, x: (minX + maxX) / 2, y: (minY + maxY) / 2 });
  Object.assign(user, { x: foe.x - 80, y: foe.y });
  const blows = [], poses = new Set();
  let { hp } = foe;
  window.start(b, user, foe, moves[0]);
  for (let i = 0; i < 300 && user.action; i++) {
    b.step();
    poses.add(user.anim);
    if (foe.hp < hp) blows.push(Math.sign(foe.x - user.x));
    ({ hp } = foe);
  }
  return { blows, poses: [...poses], left: [foe.tilt || 0, foe.z] };
}

test('the parts of poses that act out a move are there, and every move it has is drawn, acted out or kept', () => {
  for (const [name, acts] of Object.entries(ACTS))
    for (const act of Object.values(acts).flat()) {
      assert.ok(0 in act, `${name}: something to do from the start`);
      for (const [pose, first, last] of Object.values(act)) assert.ok(first <= last && last < POSES[pose]?.durations.length, `${name}: ${pose} ${first}-${last}`);
    }
  assert.deepEqual([...DRAWN, ...Object.keys(ACTS), ...KEPT].sort(), [...POOL].sort());
});

test("Reuniclus's looks of its moves", { timeout: 600000 }, async (t) => {
  const server = await startTestServer(), chrome = await launchChrome();
  /** A page of its own, ready for duels. */
  const duels = async () => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["reuniclus"], ["slowbro", "wailord"])`);
    return page;
  };
  try {
    await t.test('each is played to its end in its own poses, and leaves it as it was', () =>
      Promise.all(parts(POOL.filter((name) => !KEPT.includes(name)), 4).map(async (names) => {
        const page = await duels(), { missing, moves } = (await page.evaluate(`(${playAll})(["reuniclus"], ["reuniclus"], ${JSON.stringify(names)})`)).reuniclus;
        assert.deepEqual(page.pageErrors, []);
        assert.deepEqual(missing, [], 'it can learn them all');
        for (const [name, { ended, state, left, poses, damage, now, then, told, own }] of Object.entries(moves)) {
          assert.ok(ended, `${name} ends`);
          if (!LAST.includes(name)) for (const after of [state, ...left]) assert.deepEqual(after, CLEAN, `${name} leaves it as it was`);
          assert.ok(poses.some((pose) => pose in POSES), `${name}: ${poses}`);
          if (DRAWN.includes(name)) assert.equal(damage > 0, !NO_BLOW.includes(name), `${name}: ${damage} damage`);
          assert.equal(own, DRAWN.includes(name), `${name} is drawn anew`);
          assert.deepEqual(now, then, `${name} keeps its type, category, power and cooldown`);
          assert.deepEqual(told, now, `the pool tells what ${name} is`);
        }
      })));

    await t.test("they hit as hard as the engine's own, and do the same", async () => {
      const page = await duels(), compared = await page.evaluate(`(${compareLooks})("reuniclus", ${JSON.stringify(DRAWN)})`);
      for (const [name, throws] of Object.entries(compared))
        throws.forEach(([{ damage, ...effects }, { damage: ownDamage, ...ownEffects }], isLucky) => {
          const what = `${name}${isLucky ? ' at its luckiest' : ' at its unluckiest'}`;
          assert.ok(Math.abs(damage - ownDamage) <= Math.max(4, damage * (APART[name] || 0.03)), `${what}: ${ownDamage} of ${damage}`);
          assert.deepEqual(ownEffects, effects, what);
        });
      const in25D = (name) => `import('/view3d/moves/index.js').then(({ Moves3D }) => !!Moves3D.prototype.defOf.call({ K: { cards: true }, env: {} }, '${name}', { lastMove: window.duel('reuniclus', window.poolOf('reuniclus').find((move) => move.name === '${name}').id).moves[0] }))`;
      for (const name of ['Shadow Ball', 'Thunder', 'Psybeam', 'Dizzy Punch']) assert.equal(await page.evaluate(in25D(name)), false, `the 2.5D view shows its drawing of ${name}`);
      assert.deepEqual(page.pageErrors, []);
    });

    await t.test('Strength slams a foe behind it and before it, and strikes one too large to lift', async () => {
      const page = await duels(), [light, great] = [await page.evaluate(`(${slams})("slowbro")`), await page.evaluate(`(${slams})("wailord")`)];
      assert.deepEqual(light.blows, [1, -1, 1]);
      assert.ok(light.poses.includes('SlamsRound'));
      assert.deepEqual(light.left, [0, 0]);
      assert.deepEqual(great.blows, [1]);
      assert.ok(great.poses.includes('TwinFists') && !great.poses.includes('SlamsRound'), `${great.poses}`);
    });

    await t.test('Solosis and Duosion share two of them, in anims of their own', async () => {
      const page = await chrome.newPage(), names = ['Shadow Ball', 'Psybeam'], forms = ['solosis', 'duosion'];
      await page.goto(`${server.url}/manifest.json`);
      await page.evaluate(`(${setUpDuels})(${JSON.stringify(forms)}, ["slowbro"])`);
      const played = await page.evaluate(`(${playAll})(${JSON.stringify(forms)}, ${JSON.stringify(forms)}, ${JSON.stringify(names)})`);
      for (const form of forms) {
        assert.deepEqual(played[form].missing, [], form);
        for (const [name, { ended, own, state, left, poses, now, told }] of Object.entries(played[form].moves)) {
          assert.ok(ended && own && poses.includes('Charge') && poses.includes('Shoot'), `${form}: ${name}: ${poses}`);
          for (const after of [state, ...left]) assert.deepEqual(after, CLEAN, `${form}: ${name}`);
          assert.deepEqual(told, now, `${form}: the pool tells what ${name} is`);
        }
        for (const [name, throws] of Object.entries(await page.evaluate(`(${compareLooks})("${form}", ${JSON.stringify(names)})`)))
          for (const [{ damage, ...effects }, { damage: ownDamage, ...ownEffects }] of throws) {
            assert.ok(Math.abs(damage - ownDamage) <= Math.max(4, damage * 0.03), `${form}: ${name}: ${ownDamage} of ${damage}`);
            assert.deepEqual(ownEffects, effects, `${form}: ${name} does what the engine's does`);
          }
      }
      assert.deepEqual(page.pageErrors, []);
    });
  } finally {
    server.stop();
    await chrome.close();
  }
}); // prettier-ignore
