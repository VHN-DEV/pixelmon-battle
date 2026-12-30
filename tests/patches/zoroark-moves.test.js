// Zoroark's looks of its moves (engine patch 93-zoroark-moves) in the engine, in headless Chrome: they hit as hard and do the same as the
// engine's, on it and on nobody else; they are played in the sheet's poses, also those that only act out the engine's own playing; all of
// them end and leave it as it was, also when they are broken off midway. As another Pokémon by its Illusion it plays them as that one. And
// Fury Swipes, which the engine lacked, strikes 2 to 5 times.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const POSES = require('../../public/assets/sprites/anims.json')['0571s'].anims;
const POOL = require('../../public/roster.json').find(({ key }) => key === 'zoroark').pool.map(({ name }) => name);
const NEW = ['Fury Swipes'];
const DRAWN = ['Night Slash', 'Shadow Claw', 'Dark Pulse', 'Thunderbolt', 'Taunt'];
const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/93-zoroark-moves/acted-looks.js'), 'utf8');
const ACTS = new Function('PB_ZR_LOOKS', 'pbDcActing', 'pbBzHasPoses', 'pbZrNightGathers', 'pbZrNightBursts', `${source}; return PB_ZR_ACTS;`)({}, () => {}, () => {}); // prettier-ignore
const ILLUSIONS = { Flamethrower: 'EnteiForm', 'Rain Dance': 'SuicuneForm', Thunderbolt: 'RaikouForm', Taunt: 'DollForm' };
const parts = (names, count) => Array.from({ length: count }, (_, part) => names.filter((_, n) => n % count === part));

// Runs inside the page (sent as source text): `id` played once, every throw of the dice saying `roll`. blows: the damage of each.
function swipesInPage(id, roll) {
  const set = window.duel('zoroark', id, { chance: false }), { b, foe } = set, blows = [], hit = b.hit;
  b.rng.range = (from, to) => from + (to - from) * roll;
  b.hit = (from, to, ...rest) => {
    const before = foe.hp, dealt = hit.call(b, from, to, ...rest);
    if (to === foe) blows.push(before - foe.hp);
    return dealt;
  };
  return { ...window.play(set, set.moves[0]), blows: blows.filter((damage) => damage > 0) };
}

// Runs inside the page (sent as source text): `id`, its user (`form`) struck at the 20th tick (`isStruck`) and with the sprite of `guise`, if any.
function poseInPage(id, isStruck, guise, form = 'zoroark') {
  const { b, user, foe, moves } = window.duel(form, id), poses = new Set();
  if (guise) user.sp = guise === 'foe' ? foe.sp : user.sp;
  Object.assign(foe, { maxHp: 1e5, hp: 1e5, x: user.x + 60, y: user.y });
  window.start(b, user, foe, moves[0]);
  for (let i = 0; user.action && i < 600; i++) {
    b.step();
    poses.add(user.anim);
    if (isStruck && i === 20) b.hit(foe, user, { name: 'Strike', type: 'normal', cat: 'phys', power: 20 }, { frac: 1, kb: 0, kbAng: 0 });
  }
  return { ended: !user.action, poses: [...poses], damage: 1e5 - foe.hp, tilt: user.tilt };
}

test('the parts of poses that act out a move are there, and every move it has but Sleep Talk is acted out', () => {
  for (const [name, moveActs] of Object.entries(ACTS))
    for (const act of Array.isArray(moveActs) ? moveActs : Object.values(moveActs).flat()) {
      assert.ok(0 in act, `${name}: something to do from the start`);
      for (const [pose, first, last] of Object.values(act)) assert.ok(first <= last && last < POSES[pose]?.durations.length, `${name}: ${pose} ${first}-${last}`);
    }
  const looks = [...NEW, ...DRAWN, ...Object.keys(ACTS), ...Object.keys(ILLUSIONS), 'Counter', 'Sleep Talk'];
  assert.deepEqual(POOL.filter((name) => !looks.includes(name)), []);
  assert.deepEqual(looks.filter((name) => !POOL.includes(name)), []);
});

test("Zoroark's looks of its moves", { timeout: 600000 }, async (t) => {
  const server = await startTestServer(), chrome = await launchChrome();
  /** A page of its own, ready for duels. */
  const duels = async () => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["zoroark", "heracross"], ["slowbro"])`);
    return page;
  };
  const playsThem = async (names) => {
    const page = await duels(), { missing, moves } = (await page.evaluate(`(${playAll})(["zoroark"], ["zoroark"], ${JSON.stringify(names)})`)).zoroark;
    assert.deepEqual(page.pageErrors, []);
    assert.deepEqual(missing, [], 'it can learn them all');
    for (const [name, { ended, state, left, poses, damage, now, then, told, own }] of Object.entries(moves)) {
      assert.ok(ended, `${name} ends`);
      for (const after of [state, ...left]) assert.deepEqual(after, CLEAN, `${name} leaves it as it was`);
      assert.ok(poses.some((pose) => pose in POSES), `${name}: ${poses}`);
      if (ILLUSIONS[name]) assert.ok(poses.includes(ILLUSIONS[name]), `${name}: ${poses}`);
      const isDrawn = DRAWN.includes(name) || NEW.includes(name);
      if (isDrawn && name !== 'Taunt') assert.ok(damage > 0, `${name} strikes`);
      assert.equal(own, isDrawn, `${name} is drawn anew`);
      assert.deepEqual(now, then, `${name} keeps its type, category, power and cooldown`);
      assert.deepEqual(told, now, `the pool tells what ${name} is`);
    }
  };
  try {
    // (Counter waits for a blow: below; Sucker Punch fails on a foe that does not attack)
    const names = POOL.filter((name) => !['Counter', 'Sleep Talk', 'Sucker Punch'].includes(name));
    await t.test('each is played to its end in its own poses, and leaves it as it was', () => Promise.all(parts(names, 4).map(playsThem)));

    await t.test("they hit as hard as the engine's own, and do the same", async () => {
      const page = await duels(), compared = await page.evaluate(`(${compareLooks})("zoroark", ${JSON.stringify(DRAWN)})`);
      for (const [name, throws] of Object.entries(compared))
        throws.forEach(([engine, own], isLucky) => {
          const { damage, ...effects } = engine, { damage: ownDamage, ...ownEffects } = own, what = `${name}${isLucky ? ' at its luckiest' : ' at its unluckiest'}`;
          assert.ok(Math.abs(damage - ownDamage) <= Math.max(4, damage * 0.02), `${what}: ${ownDamage} of ${damage}`);
          assert.deepEqual(ownEffects, effects, what);
        });
      assert.equal(await page.evaluate(`!!window.duel('heracross', 'heracross:Night Slash').moves[0].pbOwnSize`), false, 'others keep the look they had');
    });

    await t.test('Fury Swipes strikes 2 to 5 times; Counter leaves a doll to be struck; in its Illusion it plays as whom it seems to be', async () => {
      const page = await duels();
      for (const [roll, count] of [[0.1, 2], [0.5, 3], [0.8, 4], [0.95, 5]]) {
        const { blows, ended } = await page.evaluate(`(${swipesInPage})("pbZoroarkMoves:Fury Swipes", ${roll})`);
        assert.ok(ended);
        assert.equal(blows.length, count, `${blows}`);
      } // prettier-ignore
      const pose = (id, isStruck, guise) => page.evaluate(`(${poseInPage})("${id}", ${isStruck}, ${JSON.stringify(guise)})`);
      const counter = await pose('lycanrocM:Counter', true);
      assert.ok(counter.ended && counter.damage > 0 && !counter.tilt, JSON.stringify(counter));
      for (const name of ['GuardArms', 'DollForm', 'SlideKick']) assert.ok(counter.poses.includes(name), `${counter.poses}`);
      for (const id of ['heracross:Night Slash', 'spiritomb:Dark Pulse', 'magneton:Thunderbolt', 'crawdauntYT:Taunt', 'typhlosion:Flamethrower', 'zoroarkG:Night Daze', 'lycanrocM:Counter', 'pbZoroarkMoves:Fury Swipes']) {
        const { ended, poses } = await pose(id, id.endsWith('Counter'), 'foe');
        assert.ok(ended, `${id} ends`);
        assert.deepEqual(poses.filter((name) => name in POSES), [], id);
      }
      assert.deepEqual(page.pageErrors, []);
    });

    await t.test('Fury Swipes of others (Meowth, Sneasel, ...) has its look for all, never standing in Idle', async () => {
      const page = await chrome.newPage();
      await page.goto(`${server.url}/manifest.json`);
      await page.evaluate(`(${setUpDuels})(["meowth", "sneasel"], ["slowbro"])`);
      for (const form of ['meowth', 'sneasel']) {
        const { ended, damage, poses } = await page.evaluate(`(${poseInPage})("pbZoroarkMoves:Fury Swipes", false, null, "${form}")`);
        assert.ok(ended && damage > 0, form);
        assert.equal(poses.indexOf('Idle'), poses.length - 1, `${form} stands only when it is done: ${poses}`);
      } // prettier-ignore
      assert.deepEqual(page.pageErrors, []);
    });
  } finally {
    server.stop();
    await chrome.close();
  }
});
