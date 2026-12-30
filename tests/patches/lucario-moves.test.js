// Lucario's moves (engine patch 97-lucario-moves) in the engine, in headless Chrome: the engine's own playing, acted out in the poses of its
// sheet, by Alternate Lucario too, by Mega Lucario in its own; all of them end and leave it as it was, also when they are broken off
// midway; what it fires out of its paws hits as hard as before; and it acts out both drawings the engine has of four of them.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const POSES = require('../../public/assets/sprites/anims.json')['0448s'].anims, ALTERNATE = require('../../public/adventure/anims.json')['0448-0003s'].anims; // prettier-ignore
const species = require('../../public/adventure/species.json'),
  roster = require('../../public/roster.json');
const known = (key) => (species[key] || roster.find((entry) => entry.key === key)).pool.map(({ name }) => name);
const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/97-lucario-moves/acted-looks.js'), 'utf8');
const ACTS = new Function('PB_LC_LOOKS', 'pbZrActing', `${source}; return PB_LC_ACTS;`)({}, () => {});
const FIRED = [
  'Aura Sphere',
  'Flash Cannon',
  'Focus Blast',
  'Shadow Ball',
  'Water Pulse',
  'Dark Pulse',
  'Dragon Pulse',
  'Hyper Beam',
  'Steel Beam',
  'Bone Rush',
];
const DRAWN_TWICE = ['Aura Sphere', 'Bullet Punch', 'Close Combat', 'Extreme Speed'];
const parts = (names, count) => Array.from({ length: count }, (_, part) => names.filter((_, n) => n % count === part));

test('the parts of poses that act out a move are there, and every move it has but Sleep Talk is acted out', () => {
  for (const [name, moveActs] of Object.entries(ACTS))
    for (const act of (Array.isArray(moveActs) ? moveActs : Object.values(moveActs).flat()).filter(Boolean)) {
      assert.ok(0 in act, `${name}: something to do from the start`);
      for (const [pose, first, last] of Object.values(act))
        assert.ok(first <= last && last < POSES[pose]?.durations.length, `${name}: ${pose} ${first}-${last}`);
    }
  assert.deepEqual(Object.keys(ACTS).sort(), known('lucario').filter((name) => name !== 'Sleep Talk').sort()); // prettier-ignore
  assert.deepEqual(
    known('lucarioalternate').filter((name) => !(name in ACTS) && name !== 'Sleep Talk'),
    [],
  );
  assert.deepEqual(Object.keys(ALTERNATE), Object.keys(POSES), 'Alternate Lucario has them all');
});

test("Lucario's moves", { timeout: 600000 }, async (t) => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  /** A page of its own, ready for duels; drawing: which of the engine's two drawings of a move it plays. */
  const duels = async (drawing) => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["lucario", "lucarioalternate", "lucariomega"], ["slowbro"])`);
    await page.evaluate(`globalThis.RK_ALT_FORCE = ${JSON.stringify(drawing)}`);
    return page;
  };
  const playsThem = async (form, names, drawing = 'old') => {
    const page = await duels(drawing),
      { missing, moves } = (await page.evaluate(`(${playAll})(["${form}"], ["lucario"], ${JSON.stringify(names)})`))[form];
    assert.deepEqual(page.pageErrors, []);
    assert.deepEqual(missing, [], `${form} can learn them all`);
    for (const [name, { ended, state, left, poses, now, then, told, own }] of Object.entries(moves)) {
      const what = `${form}: ${name}`;
      assert.ok(ended, `${what} ends`);
      for (const after of [state, ...left]) assert.deepEqual(after, CLEAN, `${what} leaves it as it was`);
      if (form === 'lucariomega')
        assert.deepEqual(
          poses.filter((pose) => pose in POSES),
          [],
          `${what}: ${poses}`,
        );
      else
        assert.ok(
          poses.some((pose) => pose in POSES),
          `${what}: ${poses}`,
        );
      assert.equal(own, false, `${what} is drawn as the engine draws it`);
      assert.deepEqual(now, then, `${what} keeps its type, category, power and cooldown`);
      assert.deepEqual(told, now, `the pool tells what ${what} is`);
    }
  };
  // (a Counter that nobody strikes waits as the engine has it)
  const acted = (form) => known(form).filter((name) => name !== 'Sleep Talk' && name !== 'Counter');
  try {
    await t.test('each is played to its end in its poses, and leaves it as it was', () =>
      Promise.all(parts(acted('lucario'), 4).map((names) => playsThem('lucario', names))),
    );
    await t.test('by its other forms too, and in the other drawing', () =>
      Promise.all([
        playsThem('lucario', DRAWN_TWICE, 'new'),
        ...['lucarioalternate', 'lucariomega'].map((form) => playsThem(form, parts(acted(form), 5)[0])),
      ]),
    );

    await t.test("what leaves its paws hits as hard as the engine's own", async () => {
      await Promise.all(
        parts(FIRED, 2).map(async (names) => {
          const page = await duels('old'),
            compared = await page.evaluate(`(${compareLooks})("lucario", ${JSON.stringify(names)})`);
          for (const [name, throws] of Object.entries(compared))
            for (const [{ damage, ...effects }, { damage: ownDamage, ...ownEffects }] of throws) {
              assert.ok(Math.abs(damage - ownDamage) <= Math.max(4, damage * 0.03), `${name}: ${ownDamage} of ${damage}`);
              assert.deepEqual(ownEffects, effects, name);
            }
        }),
      );
    });
  } finally {
    server.stop();
    await chrome.close();
  }
});
