// What a Pokémon does where the engine left it standing in Idle in the middle of its own attack (engine/patches/30-acted-moves):
// the steps of a plan on a stand-in fighter, then a few moves of the engine's in headless Chrome.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

const PATCHES = path.join(__dirname, '../../engine/patches');
const sources = ['29-stand-in-poses/prelude.js', '30-acted-moves/prelude.js'].map((file) => fs.readFileSync(path.join(PATCHES, file), 'utf8'));
const { PB_ACTED_MOVES } = new Function(`${fs.readFileSync(path.join(PATCHES, '30-acted-moves/moves.js'), 'utf8')}; return { PB_ACTED_MOVES };`)();

/** Runs a move that plays `poses` ([pose, ticks]) under a plan. @returns {string} what its user is seen in, as 'Charge:3 Shoot:2' */
function seenIn(plan, poses, { airborne = false, breakAt = Infinity } = {}) {
  const user = {
    airborne,
    sp: { anims: { Idle: {}, Hover: {}, Charge: {}, Shoot: { hit: 2, ret: 5 } } },
    play(anim, options = {}) { Object.assign(this, { anim, animOpts: options }); },
  };
  user.play('Idle', { loop: true });
  let cleanedUp = false;
  const move = {
    name: 'Move',
    *run() {
      try {
        for (const [pose, ticks] of poses) {
          if (pose) user.play(pose, { loop: true });
          for (let i = 0; i < ticks; i++) yield;
        }
        return 'done';
      } finally {
        cleanedUp = true;
      }
    },
  };
  new Function('PB_ACTED_MOVES', 'table', `${sources.join('\n')}; pbAddActedMoves(table);`)({ 'one:Move': plan, 'one:Gone': plan }, { one: { moves: [move] } });
  const seen = [], ticks = move.run({}, user, {});
  for (let tick = 0; ; tick++) {
    if (tick === breakAt) { ticks.return(); break; }
    const { done, value } = ticks.next();
    if (done) { assert.equal(value, 'done'); break; }
    if (seen.at(-1)?.[0] === user.anim) seen.at(-1)[1]++;
    else seen.push([user.anim, 1]);
    if (user.anim === 'Shoot') assert.deepEqual([user.animOpts.holdFrom, user.animOpts.holdTo], [3, 5], 'held on the shot');
  }
  assert.ok(cleanedUp, 'the move ended or cleaned up after itself');
  return seen.map((s) => s.join(':')).join(' ');
}

test('a user left standing acts the plan out, then stands', () => {
  const after = { after: [['Charge', 4], ['Shoot', 6]] };
  assert.equal(seenIn(after, [['Attack', 3], ['Idle', 10]]), 'Attack:3 Charge:4 Shoot:2 Idle:4');
  assert.equal(seenIn(after, [['Attack', 3], ['Idle', 10]], { airborne: true }), 'Attack:3 Charge:4 Shoot:2 Hover:4');
  assert.equal(seenIn(after, [['Attack', 3], ['Idle', 2], ['Idle', 8]]), 'Attack:3 Charge:4 Shoot:2 Idle:4', 'Idle played again is the same stretch');
  assert.equal(seenIn(after, [['Attack', 3], ['Idle', 2], ['Attack', 3], ['Idle', 5]]), 'Attack:3 Charge:2 Attack:3 Charge:4 Shoot:1', 'each stretch from its start');
  assert.equal(seenIn(after, [[null, 5]]), 'Idle:5', 'before its first pose there is an opening, not an after');
});

test('the opening is for a move that has not posed its user yet', () => {
  const opening = { opening: [['Charge', 4]] };
  assert.equal(seenIn(opening, [[null, 6], ['Attack', 2], ['Idle', 3]]), 'Charge:4 Idle:2 Attack:2 Idle:3');
  assert.equal(seenIn(opening, [['Attack', 2], ['Idle', 3]]), 'Attack:2 Idle:3');
});

test('broken off, the move cleans up after itself', () => {
  assert.equal(seenIn({ after: [['Charge', 9]] }, [['Attack', 1], ['Idle', 9]], { breakAt: 3 }), 'Attack:1 Charge:2');
});

test('the plans go forward in time', () => {
  for (const [id, plan] of Object.entries(PB_ACTED_MOVES))
    for (const steps of Object.values(plan)) steps.reduce((from, [, until]) => (assert.ok(until > from, id), until), 0);
});

// Runs inside the page (sent as source text).
async function useMovesInPage(ids, uses) {
  const engine = await import('/engine.bundle.js'), roster = await import('/shared/roster.js');
  const species = await (await fetch('/adventure/species.json')).json();
  for (const key in species) roster.INFO[key] ||= species[key];
  const missing = ids.filter((id) => !engine.moveObj(id));
  const arena = engine.ARENAS[0].key, results = {};
  for (const [key, id] of uses) {
    const team = (name, trainer, mon) => ({ name, trainer, mons: [mon], moves: [roster.INFO[mon].defaults], monBoons: [[]], gimmick: null, gimmicks: [], bot: true, level: 3 });
    const teams = [team('A', 'red', key), team('B', 'blue', 'snorlax')];
    await Promise.all([engine.loadRankedAssets(engine.battleKeys(teams)), engine.loadTrainers(['red', 'blue']), engine.loadArena(arena)]);
    const assets = await engine.loadRankedAssets([]);
    const use = (breakAt) => {
      const b = engine.createBattle(assets, 11, teams, arena);
      while (b.phase !== 'fight') b.step();
      const [user, foe] = b.fighters, move = engine.moveObj(id);
      for (const f of b.fighters) f.think = () => {};
      for (let i = 0; i < 60 || (i < 600 && b.teams.some((t) => t.ctl)); i++) b.step(); // (until the trainers are done sending out)
      Object.assign(user, { x: foe.x - 85, y: foe.y, lastMove: move, actionSerial: (user.actionSerial || 0) + 1, actionIsMove: true });
      user.face(0);
      user.action = move.run(b, user, foe);
      const seen = {};
      for (let tick = 0; tick < 500 && user.action; tick++) {
        if (tick === breakAt) b.abort(user);
        b.step();
        seen[user.anim] = (seen[user.anim] || 0) + 1;
      }
      for (let i = 0; i < 60; i++) b.step();
      return { seen, ended: !user.action, then: user.anim, held: !!user.holding };
    };
    results[`${key} ${id}`] = { whole: use(), broken: use(60) };
  }
  return { missing, results };
}

test("the engine's own moves", { timeout: 180000 }, async () => {
  const server = await startTestServer(), chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    const uses = [['metang', 'metagrossA:Rock Slide'], ['torkoal', 'torkoal:Earth Power'], ['lugia', 'pbLugiaMoves:Chilling Water']];
    const { missing, results } = await page.evaluate(`(${useMovesInPage})(${JSON.stringify(Object.keys(PB_ACTED_MOVES))}, ${JSON.stringify(uses)})`);
    assert.deepEqual(page.pageErrors, []);
    assert.deepEqual(missing, [], 'every move of the list is in the engine');
    for (const [use, { whole, broken }] of Object.entries(results)) {
      assert.ok(whole.ended && broken.ended, `${use}: ends`);
      assert.ok((whole.seen.Idle || 0) + (whole.seen.Hover || 0) < 5, `${use}: hardly a moment of standing idle (${JSON.stringify(whole.seen)})`);
      assert.ok(['Idle', 'Hover'].includes(whole.then), `${use}: stands, or flies on, after it (${whole.then})`);
      assert.ok(!whole.held && !broken.held, `${use}: no pose is held on after it, broken off or not`);
    }
  } finally {
    server.stop();
    await chrome.close();
  }
});
