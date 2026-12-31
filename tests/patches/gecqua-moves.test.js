// Gecqua's looks of its moves (engine patch 121-gecqua-moves) in the engine, in headless Chrome: they hit as hard and do the same as the
// engine's; those of its sheet are played in the sheet's poses; all of them end and leave it as it was, also when they are broken off midway;
// its springy ball bounces, its Hydro Pump comes from above, and who is in its whirl is held in it.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const POSES = require('../../public/adventure/anims.json')['1032'].anims;
const POOL = require('../../public/adventure/species.json').gecqua.pool.map(({ name }) => name);
const DRAWN = ['Water Pulse', 'Water Gun', 'Hydro Pump', 'Hydro Cannon', 'Whirlpool', 'Water Pledge', 'Aqua Jet', 'Taunt'];
/** The last of the engine's five blows misses a foe that a lucky first one has pushed out of the beam; the jet from above goes on striking it. */
const APART = { 'Hydro Pump': 0.12 };
/** The engine's playing in the sheet's poses. */
const POSED = ['Chilling Water', 'Dive'];
/** Those that stay as the engine has them, in the poses every Pokémon has. */
const KEPT = [
  'Aqua Tail',
  'Body Slam',
  'Double Team',
  'Facade',
  'Flip Turn',
  'Liquidation',
  'Protect',
  'Quick Attack',
  'Rest',
  'Sleep Talk',
  'Substitute',
  'Waterfall',
];
const source = fs
  .readFileSync(path.join(__dirname, '../../engine/patches/121-gecqua-moves/acted-looks.js'), 'utf8')
  .split('/** Rain Dance:')[0];
const ACTS = new Function(`${source}; return PB_GQ_ACTS;`)();
const parts = (names, count) => Array.from({ length: count }, (_, part) => names.filter((_, n) => n % count === part));

/** Runs in the page: where the ball of Water Pulse is drawn over the ground on its way, and how high Gecqua is as Hydro Pump strikes. */
function flies() {
  const id = (name) => window.poolOf('gecqua').find((move) => move.name === name).id;
  const run = (name, look) => {
    const set = window.duel('gecqua', id(name), { chance: false }),
      { b, user, foe, moves } = set,
      seen = [];
    Object.assign(foe, { maxHp: 1e5, hp: 1e5, x: (b.bounds.minX + b.bounds.maxX) / 2 + 60, y: (b.bounds.minY + b.bounds.maxY) / 2 });
    Object.assign(user, { x: foe.x - 160, y: foe.y });
    window.start(b, user, foe, moves[0]);
    for (let i = 0, rests = 0; rests < 40; i++) {
      b.step();
      seen.push(look(b, user, foe));
      if (!user.action || i > 300) rests++; // (it has to come down)
    }
    return seen;
  };
  const canvas = Object.assign(document.createElement('canvas'), { width: 8, height: 8 }).getContext('2d');
  /** The ball's middle is where its first disc is drawn. */
  const ball = (b, user) => {
    let at = null,
      base = null;
    const ink = new Proxy(canvas, {
      get: (to, name) =>
        name === 'translate'
          ? (x, y) => (base = { x, y })
          : name === 'arc'
            ? (x, y) => {
                if (to.fillStyle === '#1478d2') at = base;
              }
            : typeof to[name] === 'function'
              ? to[name].bind(to)
              : to[name],
      set: (to, name, value) => Reflect.set(to, name, value),
    });
    for (const visual of b.visuals) if (visual.draw) visual.draw(ink, b.frame, visual.age ?? 0);
    return at && { ahead: at.x - user.x, high: user.y - at.y };
  };
  return { ball: run('Water Pulse', ball).filter(Boolean), pump: run('Hydro Pump', (b, user, foe) => [user.z, 1e5 - foe.hp]) };
}

test('the parts of poses that act out a move are there, and every move it has is drawn, acted out or kept', () => {
  for (const [name, acts] of Object.entries(ACTS))
    for (const act of Object.values(acts).filter(Boolean)) {
      assert.ok(0 in act, `${name}: something to do from the start`);
      for (const [pose, first, last] of Object.values(act))
        assert.ok(first <= last && last < POSES[pose]?.durations.length, `${name}: ${pose} ${first}-${last}`);
    }
  assert.deepEqual([...DRAWN, ...POSED, ...Object.keys(ACTS), ...KEPT].sort(), [...POOL].sort());
});

test("Gecqua's looks of its moves", { timeout: 600000 }, async (t) => {
  const server = await startTestServer(), chrome = await launchChrome();
  /** A page of its own, ready for duels. */
  const duels = async () => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["gecqua"], ["slowbro", "wailord"])`);
    return page;
  };
  try {
    await t.test('each is played to its end in its own poses, and leaves it as it was', () =>
      Promise.all(parts(POOL.filter((name) => !KEPT.includes(name)), 3).map(async (names) => {
        const page = await duels(), { missing, moves } = (await page.evaluate(`(${playAll})(["gecqua"], ["gecqua"], ${JSON.stringify(names)})`)).gecqua;
        assert.deepEqual(page.pageErrors, []);
        assert.deepEqual(missing, [], 'it can learn them all');
        for (const [name, { ended, state, left, poses, damage, now, then, told, own }] of Object.entries(moves)) {
          assert.ok(ended, `${name} ends`);
          for (const after of [state, ...left]) assert.deepEqual(after, CLEAN, `${name} leaves it as it was`);
          assert.ok(poses.some((pose) => pose.startsWith('Gq')), `${name}: ${poses}`);
          if (DRAWN.includes(name)) assert.equal(damage > 0, name !== 'Taunt', `${name}: ${damage} damage`);
          assert.equal(own, DRAWN.includes(name), `${name} is drawn anew`);
          assert.deepEqual(now, then, `${name} keeps its type, category, power and cooldown`);
          assert.deepEqual(told, now, `the pool tells what ${name} is`);
        }
      })));

    await t.test("they hit as hard as the engine's own, and do the same", async () => {
      const page = await duels(), compared = await page.evaluate(`(${compareLooks})("gecqua", ${JSON.stringify([...DRAWN, ...POSED])})`);
      for (const [name, throws] of Object.entries(compared))
        throws.forEach(([{ damage, ...effects }, { damage: ownDamage, ...ownEffects }], isLucky) => {
          const what = `${name}${isLucky ? ' at its luckiest' : ' at its unluckiest'}`;
          assert.ok(Math.abs(damage - ownDamage) <= Math.max(4, damage * (APART[name] || 0.03)), `${what}: ${ownDamage} of ${damage}`);
          assert.deepEqual(ownEffects, effects, what);
        });
      const in25D = (name) => `import('/view3d/moves/index.js').then(({ Moves3D }) => !!Moves3D.prototype.defOf.call({ K: { cards: true }, env: {} }, '${name}', { lastMove: window.duel('gecqua', window.poolOf('gecqua').find((move) => move.name === '${name}').id).moves[0] }))`;
      for (const name of ['Water Pulse', 'Hydro Cannon', 'Whirlpool']) assert.equal(await page.evaluate(in25D(name)), false, `the 2.5D view shows its drawing of ${name}`);
      assert.deepEqual(page.pageErrors, []);
    });

    await t.test('its ball bounces to the target, and its Hydro Pump comes from above', async () => {
      const page = await duels(), { ball, pump } = await page.evaluate(`(${flies})()`);
      assert.deepEqual(page.pageErrors, []);
      assert.ok(ball[0].ahead < 0, `it swells behind it, on its tail: ${ball[0].ahead}`);
      const way = ball.filter(({ ahead }) => ahead > 10).map(({ high }) => high);
      const lows = way.filter((high, i) => i && i < way.length - 1 && high < way[i - 1] && high <= way[i + 1]);
      assert.ok(lows.length >= 2, `it touches the ground on its way: ${way.map(Math.round)}`);
      const struck = pump.findIndex(([, damage]) => damage > 0);
      assert.ok(struck > 0 && pump[struck][0] > 15, `${pump[struck]}`);
      assert.ok(pump.at(-1)[0] < 1, `it comes down again: ${pump.at(-1)}`);
    });
  } finally {
    server.stop();
    await chrome.close();
  }
}); // prettier-ignore
