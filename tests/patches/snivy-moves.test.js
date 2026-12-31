// Snivy's looks of its moves (engine patch 113-snivy-moves) in the engine, in headless Chrome: they hit as hard and do the same as the
// engine's; all of them are played in its sheet's poses, end, and leave it as it was, also when they are broken off midway. The two moves
// the engine lacked, Leaf Tornado and Wrap, on everybody who has them. And Leaf Storm, which tires out all but those with Contrary.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const POSES = require('../../public/adventure/anims.json')['0495s'].anims;
const SPECIES = require('../../public/adventure/species.json');
const POOL = SPECIES.snivy.pool.map(({ name }) => name);
const NEW = ['Leaf Tornado', 'Wrap'];
const DRAWN = ['Vine Whip', 'Leech Seed', 'Leaf Blade', 'Leaf Storm', 'Energy Ball', 'Grass Pledge', 'Attract', 'Taunt', 'Protect'];
/** The engine's playing, with the sheet's seed and vines for its own. */
const SEED = 'Leech Seed';
const STRIKES = [...NEW, 'Vine Whip', 'Leaf Blade', 'Leaf Storm', 'Energy Ball', 'Grass Pledge', 'Aerial Ace', 'Iron Tail', 'Slam', 'Tackle', 'Giga Drain', 'Grass Knot', 'Solar Beam'];
const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/113-snivy-moves/acted-looks.js'), 'utf8');
const ACTS = new Function('PB_SV_LOOKS', 'pbZrActing', `${source}; return PB_SV_ACTS;`)({}, () => {});
const parts = (names, count) => Array.from({ length: count }, (_, part) => names.filter((_, n) => n % count === part));
/** Who else has each new move. */
const OTHERS = Object.keys(SPECIES).filter((key) => key !== 'snivy' && SPECIES[key].pool.some(({ id }) => id.startsWith('pbSnivyMoves:')));

// Runs inside the page (sent as source text): what the new moves do to the foe, at every throw's best and worst, from the ends of their reach.
function newMovesInPage() {
  const did = {};
  for (const name of ['Leaf Tornado', 'Wrap'])
    did[name] = [true, false].flatMap((chance) =>
      [35, 120].map((apart) => {
        const set = window.duel('snivy', window.poolOf('snivy').find((move) => move.name === name).id, { chance });
        const { damage, trapped } = window.play(set, set.moves[0], { apart });
        return { damage, trapped, acc: set.foe.stages?.acc || 0 };
      }),
    );
  return did;
}

// Runs inside the page (sent as source text): the user's Sp. Atk after the engine's Leaf Storm and after its own, and what is said of it.
function leafStormInPage(key) {
  const id = window.poolOf(key).find(({ name }) => name === 'Leaf Storm').id;
  return [true, false].map((isOwn) => {
    const set = window.duel(key, id, { chance: true });
    const said = [], { text } = set.b; // prettier-ignore
    set.b.text = (x, y, words, ...rest) => (said.push(words), text.call(set.b, x, y, words, ...rest));
    window.play(set, isOwn ? set.moves[0] : window.engine.moveObj(id));
    return [set.user.stages.spa, said.find((words) => words.startsWith('SP. ATK'))];
  });
}

test('the parts of poses that act out a move are there, and every move it has is drawn or acted out', () => {
  for (const [name, moveActs] of Object.entries(ACTS))
    for (const act of (Array.isArray(moveActs) ? moveActs : Object.values(moveActs)).filter(Boolean)) {
      assert.ok(0 in act, `${name}: something to do from the start`);
      for (const [pose, first, last] of Object.values(act))
        assert.ok(first <= last && last < POSES[pose]?.durations.length, `${name}: ${pose} ${first}-${last}`);
    }
  assert.deepEqual([...NEW, ...DRAWN, ...Object.keys(ACTS)].sort(), [...POOL].sort());
});

test("Snivy's looks of its moves", { timeout: 600000 }, async (t) => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  /** A page of its own, ready for duels of `mons`. */
  const duels = async (...mons) => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(${JSON.stringify(mons)}, ["slowbro"])`);
    return page;
  };
  const playsThem = async (key, names) => {
    const page = await duels(key),
      { missing, moves } = (await page.evaluate(`(${playAll})(["${key}"], ["${key}"], ${JSON.stringify(names)})`))[key];
    assert.deepEqual(page.pageErrors, []);
    if (key === 'snivy') assert.deepEqual(missing, [], 'it can learn them all');
    for (const [name, { ended, state, left, poses, damage, now, then, told, own }] of Object.entries(moves)) {
      const what = `${key}: ${name}`;
      assert.ok(ended, `${what} ends`);
      for (const after of [state, ...left]) assert.deepEqual(after, CLEAN, `${what} leaves it as it was`);
      if (STRIKES.includes(name)) assert.ok(damage > 0, `${what} strikes`);
      assert.deepEqual(now, then, `${what} keeps its type, category, power and cooldown`);
      assert.deepEqual(told, now, `the pool tells what ${what} is`);
      if (key !== 'snivy') continue;
      assert.ok(
        poses.some((pose) => pose in POSES),
        `${what}: ${poses}`,
      );
      assert.equal(own, [...NEW, ...DRAWN].includes(name) && name !== SEED, `${what} is drawn anew`);
    }
  };
  try {
    await t.test('each is played to its end in its own poses, and leaves it as it was', () =>
      Promise.all(parts(POOL, 4).map((names) => playsThem('snivy', names))),
    );

    await t.test("they hit as hard as the engine's own, and do the same", async () => {
      const compared = await Promise.all(
        parts(DRAWN, 3).map(async (names) => {
          const page = await duels('snivy'),
            results = await page.evaluate(`(${compareLooks})("snivy", ${JSON.stringify(names)})`);
          assert.deepEqual(page.pageErrors, []);
          return results;
        }),
      );
      for (const [name, throws] of Object.entries(Object.assign({}, ...compared)))
        throws.forEach(([{ damage, ...effects }, { damage: ownDamage, ...ownEffects }], isLucky) => {
          const what = `${name}${isLucky ? ' at its luckiest' : ' at its unluckiest'}`;
          assert.ok(Math.abs(damage - ownDamage) <= Math.max(4, damage * 0.03), `${what}: ${ownDamage} of ${damage}`);
          assert.deepEqual(ownEffects, effects, what);
        });
    });

    await t.test('Leaf Tornado may take accuracy, Wrap holds the foe, both from near and far', async () => {
      const did = await (await duels('snivy')).evaluate(`(${newMovesInPage})()`);
      for (const [name, plays] of Object.entries(did)) for (const { damage } of plays) assert.ok(damage > 0, name);
      assert.deepEqual(did['Leaf Tornado'].map(({ acc }) => acc), [-1, -1, 0, 0]); // prettier-ignore
      assert.ok(did.Wrap.every(({ trapped }) => trapped));
    });

    await t.test('the others who have the new moves play them too', async () => {
      assert.ok(['servine', 'ekans', 'arbok', 'lickitung', 'lickilicky', 'seviper'].every((key) => OTHERS.includes(key)));
      await Promise.all(parts(OTHERS, 3).map(async (keys) => { for (const key of keys) await playsThem(key, NEW); })); // prettier-ignore
    });

    await t.test('Leaf Storm takes two stages of Sp. Atk, and gives them to Serperior, whose ability is Contrary', async () => {
      const page = await duels('snivy', 'servine', 'serperior');
      const told = { snivy: [-2, 'SP. ATK HARSHLY FELL!'], servine: [-2, 'SP. ATK HARSHLY FELL!'], serperior: [2, 'SP. ATK ROSE SHARPLY!'] };
      for (const key in told) {
        const [own, [engineStage]] = await page.evaluate(`(${leafStormInPage})("${key}")`);
        assert.deepEqual(own, told[key], key);
        assert.equal(engineStage, own[0], key); // (its words differ: of Serperior the engine says only that Contrary is at work)
      }
    });
  } finally {
    server.stop();
    await chrome.close();
  }
});
