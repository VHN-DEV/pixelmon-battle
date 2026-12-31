// Genesect's looks of its moves (engine patch 126-genesect-moves) in the engine, in headless Chrome: they hit as hard and do the same as the
// engine's; all of them are played in its sheet's poses, end, and leave it as it was, also when they are broken off midway. And Magnet Bomb,
// which the engine lacked: it cannot miss, small foe or giant, near or far, whoever has it, but a guard stops it.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const POSES = require('../../public/adventure/anims.json')['0649s'].anims;
/** (It does nothing awake in Sleep Talk, and rests asleep.) */
const POOL = require('../../public/adventure/species.json')
  .genesect.pool.map(({ name }) => name)
  .filter((name) => !['Sleep Talk', 'Rest'].includes(name));
/** It faints as they end. */
const LAST = ['Explosion', 'Self-Destruct'];
const DRAWN = ['Techno Blast', 'Energy Ball', 'Flash Cannon'], NEW = 'Magnet Bomb'; // prettier-ignore
const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/126-genesect-moves/acted-looks.js'), 'utf8');
const ACTS = new Function(`${source.split('\nfor (const name in PB_GN_ACTS)')[0]}; return PB_GN_ACTS;`)();
const parts = (names, count) => Array.from({ length: count }, (_, part) => names.filter((_, n) => n % count === part));

// Runs inside the page (sent as source text): Magnet Bomb of `mon` at foes near and far, all round, one that runs from it, and one that guards.
function bombsInPage([mon, rival, apart, turn, does]) {
  const id = 'pbGenesectMoves:Magnet Bomb', { b, user, foe, moves } = window.duel(mon, id, { foes: [rival], chance: false }), { bounds } = b; // prettier-ignore
  const [x, y] = [(bounds.minX + bounds.maxX) / 2, (bounds.minY + bounds.maxY) / 2];
  Object.assign(foe, { maxHp: 1e5, hp: 1e5, x: x + (Math.cos(turn) * apart) / 2, y: y + (Math.sin(turn) * apart) / 2 });
  Object.assign(user, { x: 2 * x - foe.x, y: 2 * y - foe.y });
  if (does === 'guards') b.blockHit = () => true;
  window.start(b, user, foe, moves[0]);
  let ticks = 0;
  for (; user.action && ticks < 300; ticks++) {
    if (does === 'runs') foe.x += 1.5;
    b.step();
  }
  return { ended: !user.action, damage: 1e5 - foe.hp, ticks };
}

test('the parts of poses that act out a move are there, and every move it has is drawn or acted out', () => {
  for (const [name, moveActs] of Object.entries(ACTS))
    for (const act of moveActs.filter(Boolean)) {
      assert.ok(0 in act, `${name}: something to do from the start`);
      for (const [pose, first, last] of Object.values(act))
        assert.ok(first <= last && last < POSES[pose]?.durations.length, `${name}: ${pose} ${first}-${last}`);
    }
  assert.deepEqual([...DRAWN, NEW, ...Object.keys(ACTS)].sort(), [...POOL].sort());
});

test("Genesect's looks of its moves", { timeout: 600000 }, async (t) => {
  const server = await startTestServer(), chrome = await launchChrome(); // prettier-ignore
  /** A page of its own, ready for duels of `mons`. */
  const duels = async (mons, foes = ['slowbro']) => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(${JSON.stringify(mons)}, ${JSON.stringify(foes)})`);
    return page;
  };
  const playsThem = async (key, names) => {
    const page = await duels([key]), { missing, moves } = (await page.evaluate(`(${playAll})(["${key}"], ["${key}"], ${JSON.stringify(names)})`))[key]; // prettier-ignore
    assert.deepEqual(page.pageErrors, []);
    assert.deepEqual(missing, [], 'it can learn them all');
    for (const [name, { ended, state, left, poses, now, then, told, own }] of Object.entries(moves)) {
      const what = `${key}: ${name}`;
      assert.ok(ended, `${what} ends`);
      if (!LAST.includes(name)) for (const after of [state, ...left]) assert.deepEqual(after, CLEAN, `${what} leaves it as it was`);
      assert.deepEqual(now, then, `${what} keeps its type, category, power and cooldown`);
      assert.deepEqual(told, now, `the pool tells what ${what} is`);
      assert.ok(
        poses.some((pose) => pose in POSES),
        `${what}: ${poses}`,
      );
      assert.equal(own, [...DRAWN, NEW].includes(name), `${what} is drawn anew`);
    }
  };
  try {
    await t.test('each is played to its end in its own poses, and leaves it as it was', () =>
      Promise.all(parts([...POOL.filter((name) => !LAST.includes(name)), ...LAST], 5).map((names) => playsThem('genesect', names))),
    );
    await t.test('and so is Techno Blast with a Drive', () => playsThem('genesectburn', ['Techno Blast']));

    await t.test("they hit as hard as the engine's own, and do the same", async () => {
      const page = await duels(['genesect']), results = await page.evaluate(`(${compareLooks})("genesect", ${JSON.stringify(DRAWN)})`); // prettier-ignore
      assert.deepEqual(page.pageErrors, []);
      for (const [name, throws] of Object.entries(results))
        throws.forEach(([{ damage, ...effects }, { damage: ownDamage, ...ownEffects }], isLucky) => {
          const what = `${name}${isLucky ? ' at its luckiest' : ' at its unluckiest'}`;
          assert.ok(Math.abs(damage - ownDamage) <= Math.max(4, damage * 0.05), `${what}: ${ownDamage} of ${damage}`);
          assert.deepEqual(ownEffects, effects, what);
        });
    });

    await t.test('Magnet Bomb cannot miss, whoever has it, but for a guard', async () => {
      const page = await duels(['genesect', 'magnemite', 'magnezoneD', 'probopass'], ['slowbro', 'ribombee', 'wailord']);
      const shots = [['genesect', 'ribombee', 180, 0], ['genesect', 'ribombee', 40, Math.PI / 2], ['genesect', 'wailord', 150, Math.PI], ['genesect', 'slowbro', 60, 0, 'runs'], ['magnemite', 'slowbro', 120, 0], ['magnezoneD', 'wailord', 160, 0], ['probopass', 'ribombee', 90, Math.PI]]; // prettier-ignore
      for (const shot of shots) {
        const { ended, damage, ticks } = await page.evaluate(`(${bombsInPage})(${JSON.stringify(shot)})`);
        assert.ok(ended && damage > 0 && ticks < 170, `${shot}: ${damage} in ${ticks} ticks`);
      }
      const guarded = await page.evaluate(`(${bombsInPage})(["genesect", "slowbro", 90, 0, "guards"])`);
      assert.ok(guarded.ended && guarded.damage === 0, JSON.stringify(guarded));
      assert.deepEqual(page.pageErrors, []);
    });
  } finally {
    server.stop();
    await chrome.close();
  }
});
