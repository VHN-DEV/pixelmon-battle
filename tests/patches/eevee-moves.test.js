// Eevee's looks of its moves (engine patch 114-eevee-moves) in the engine, in headless Chrome: they hit as hard and do the same as the engine's,
// Swift and Hyper Beam at 175 px too; all are played in its sheet's poses, end, and leave it as it was, also when they are broken off midway;
// Refresh cures it; of the two moves the engine lacked, Extreme Evoboost raises all its stats, once a stay, and Last Resort works only once it
// has used its other moves.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const POSES = require('../../public/adventure/anims.json')['0133s'].anims;
const SPECIES = require('../../public/adventure/species.json');
const POOL = SPECIES.eevee.pool.map(({ name }) => name);
const NEW = ['Extreme Evoboost', 'Last Resort'];
/** Those drawn anew, and of them those that strike. */
const STRIKES = ['Swift', 'Take Down', 'Hyper Beam'];
const DRAWN = [...STRIKES, 'Refresh', 'Reflect'];
const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/114-eevee-moves/acted-looks.js'), 'utf8');
const ACTS = new Function('PB_EV_LOOKS', 'pbZrActing', `${source}; return PB_EV_ACTS;`)({}, () => () => {});
const parts = (names, count) => Array.from({ length: count }, (_, part) => names.filter((_, n) => n % count === part));

// Runs inside the page (sent as source text): Refresh, poisoned or not, its own and the engine's: whether it is cured, and what it says.
function refreshInPage(status) {
  return [true, false].map((isOwn) => {
    const { id } = window.poolOf('eevee').find(({ name }) => name === 'Refresh'), set = window.duel('eevee', id); // prettier-ignore
    set.user.status = status;
    const { ended, poses, state } = window.play(set, isOwn ? set.moves[0] : window.engine.moveObj(id));
    return { ended, poses, state, status: set.user.status };
  });
}

// Runs inside the page (sent as source text): Extreme Evoboost: its stats afterwards, and when it could use it again.
function evoboostInPage() {
  const set = window.duel('eevee', window.poolOf('eevee').find(({ name }) => name === 'Extreme Evoboost').id);
  window.engine.stepRanked(set.b, []); // (the ranked rules count what it uses)
  const { ended, state } = window.play(set, set.moves[0]);
  window.engine.stepRanked(set.b, []);
  return { ended, state, stages: { ...set.user.stages }, usedAt: set.user.lastUsed['Extreme Evoboost'] };
}

// Runs inside the page (sent as source text): Last Resort beside Tackle, which it `hasUsed` or not; from `apart` px away.
function lastResortInPage(hasUsed, apart) {
  const ids = ['Last Resort', 'Tackle'].map((move) => window.poolOf('eevee').find(({ name }) => name === move).id),
    set = window.duel('eevee', ids),
    [lastResort] = set.moves;
  if (hasUsed) set.user.lastUsed.Tackle = set.b.tick;
  const isAllowed = lastResort.finisher(set.user, set.foe, lastResort);
  return { isAllowed, ...window.play(set, lastResort, { apart }) };
}

test('the parts of poses that act out a move are there, and every move it has is drawn or acted out', () => {
  for (const [name, moveActs] of Object.entries(ACTS))
    for (const act of Object.values(moveActs).flat().filter(Boolean)) {
      assert.ok(0 in act, `${name}: something to do from the start`);
      for (const [pose, first, last] of Object.values(act))
        assert.ok(first <= last && last < POSES[pose]?.durations.length, `${name}: ${pose} ${first}-${last}`);
    }
  assert.deepEqual([...DRAWN, ...Object.keys(ACTS), ...NEW].sort(), [...POOL].sort());
  for (const key of ['eeveefemale', 'eeveealternate', 'eeveealternatefemale', 'eeveestarter'])
    assert.deepEqual(SPECIES[key].pool, SPECIES.eevee.pool, key);
});

test("Eevee's looks of its moves", { timeout: 600000 }, async (t) => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  /** A page of its own, ready for duels. */
  const duels = async () => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["eevee"], ["slowbro"])`);
    return page;
  };
  const playsThem = async (names) => {
    const page = await duels(),
      { missing, moves } = (await page.evaluate(`(${playAll})(["eevee"], ["eevee"], ${JSON.stringify(names)})`)).eevee;
    assert.deepEqual(page.pageErrors, []);
    assert.deepEqual(missing, [], 'it can learn them all');
    for (const [name, { ended, state, left, poses, damage, now, then, told, own }] of Object.entries(moves)) {
      assert.ok(ended, `${name} ends`);
      for (const after of [state, ...left]) assert.deepEqual(after, CLEAN, `${name} leaves it as it was`);
      assert.ok(
        poses.some((pose) => pose in POSES),
        `${name}: ${poses}`,
      );
      if (STRIKES.includes(name)) assert.ok(damage > 0, `${name} strikes`);
      assert.equal(own, [...DRAWN, ...NEW].includes(name), `${name} is drawn anew`);
      assert.deepEqual(now, then, `${name} keeps its type, category, power and cooldown`);
      assert.deepEqual(told, now, `the pool tells what ${name} is`);
    }
  };
  try {
    await t.test('each is played to its end in its own poses, and leaves it as it was', () => Promise.all(parts(POOL, 4).map(playsThem)));

    await t.test("they hit as hard as the engine's own, and do the same; from 175 px too", async () => {
      const page = await duels(),
        compared = await page.evaluate(`(${compareLooks})("eevee", ${JSON.stringify([...STRIKES, 'Reflect', 'Dig'])})`);
      for (const [name, throws] of Object.entries(compared))
        throws.forEach(([{ damage, ...effects }, { damage: ownDamage, ...ownEffects }], isLucky) => {
          const what = `${name}${isLucky ? ' at its luckiest' : ' at its unluckiest'}`;
          assert.ok(Math.abs(damage - ownDamage) <= Math.max(4, damage * 0.03), `${what}: ${ownDamage} of ${damage}`);
          assert.deepEqual(ownEffects, effects, what);
        });
      const far = await page.evaluate(`(${(names) => names.map((name) => { const set = window.duel('eevee', window.poolOf('eevee').find((move) => move.name === name).id); return [name, window.play(set, set.moves[0], { apart: 175 }).damage]; })})(["Swift", "Hyper Beam"])`); // prettier-ignore
      for (const [name, damage] of far) assert.ok(damage > 0, `${name} at 175 px`);
      assert.deepEqual(page.pageErrors, []);
    });

    await t.test('Refresh cures it, and fails if nothing ails it', async () => {
      const page = await duels();
      for (const status of ['psn', 'brn', 'par', null]) {
        const both = await page.evaluate(`(${refreshInPage})(${JSON.stringify(status)})`);
        for (const { ended, state, status: after } of both) {
          assert.ok(ended && !after, `${status}: ${after}`);
          assert.deepEqual(state, CLEAN);
        }
        assert.ok(both[0].poses.includes('TailShines'), `${both[0].poses}`);
      }
      assert.deepEqual(page.pageErrors, []);
    });

    await t.test('Extreme Evoboost raises all its stats by two, once a stay', async () => {
      const page = await duels(),
        { ended, state, stages, usedAt } = await page.evaluate(`(${evoboostInPage})()`);
      assert.ok(ended);
      assert.deepEqual(state, CLEAN);
      for (const stat of ['atk', 'def', 'spa', 'spd', 'spe']) assert.equal(stages[stat], 2, stat);
      assert.ok(usedAt >= 1e9, `locked until it comes in again: ${usedAt}`);
      assert.deepEqual(page.pageErrors, []);
    });

    await t.test('Last Resort works only once it has used its other moves', async () => {
      const page = await duels(),
        plays = (...args) => page.evaluate(`(${lastResortInPage})(...${JSON.stringify(args)})`);
      const early = await plays(false, 100), late = await plays(true, 100), far = await plays(true, 175); // prettier-ignore
      assert.ok(!early.isAllowed && early.ended && early.damage === 0, 'too early it fails');
      assert.ok(late.isAllowed && late.ended && late.damage > 0, `then it strikes: ${late.damage}`);
      assert.ok(Math.abs(far.damage - late.damage) < late.damage * 0.25, `from 175 px too: ${far.damage} of ${late.damage}`);
      for (const { state } of [early, late, far]) assert.deepEqual(state, CLEAN);
      assert.deepEqual(page.pageErrors, []);
    });
  } finally {
    server.stop();
    await chrome.close();
  }
});
