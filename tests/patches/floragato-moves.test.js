// The leaves of Sprigatito's and Rowlet's lines and Floragato's flower (engine patch 127-floragato-moves) in the engine, in headless Chrome:
// each look is played to its end and leaves its user as it was, also when it is broken off midway, hits as hard as the engine's own playing
// of its move, and strikes small and giant foes from near and far; who runs round its user gets away from most of Leafage, not from Magical Leaf.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

/** Who has which look. (Meowscarada's own Magical Leaf: meowscarada-moves.test.js.) */
const LOOKS = {
  sprigatito: ['Leafage', 'Magical Leaf'],
  floragato: ['Leafage', 'Magical Leaf', 'Seed Bomb'],
  ...Object.fromEntries(['meowscarada', 'rowlet', 'dartrix', 'decidueye'].map((key) => [key, ['Leafage']])),
};
const FOES = ['slowbro', 'ribombee', 'wailord'];

// Runs inside the page (sent as source text): the damage `name` does to each foe from 40 and 175 px away, and to one that runs round
// its user from the moment it is let go.
function strikeInPage(form, name, foes) {
  const { id } = window.poolOf(form).find((move) => move.name === name);
  const strikes = foes.map((foe) =>
    [40, 175].map((apart) => {
      const set = window.duel(form, id, { foes: [foe], chance: false });
      return window.play(set, set.moves[0], { apart: Math.min(apart, set.moves[0].range[1]) }).damage;
    }),
  );
  const { b, user, foe, moves } = window.duel(form, id, { chance: false });
  Object.assign(foe, { maxHp: 1e5, hp: 1e5 });
  Object.assign(user, { x: foe.x - 90, y: foe.y });
  window.start(b, user, foe, moves[0]);
  for (let tick = 0; user.action && tick < 300; tick++) {
    const turned = Math.max(0, tick - 14) * (4.5 / 90);
    Object.assign(foe, { x: user.x + 90 * Math.cos(turned), y: user.y + 90 * Math.sin(turned) });
    b.step();
  }
  return { strikes, fleeing: 1e5 - foe.hp };
}

test('Leafage, Magical Leaf and Seed Bomb, of leaves and a flower', { timeout: 300000 }, async (t) => {
  const server = await startTestServer(), chrome = await launchChrome(); // prettier-ignore
  const duels = async (mons) => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(${JSON.stringify(mons)}, ${JSON.stringify(FOES)})`);
    return page;
  };
  try {
    await Promise.all(
      Object.entries(LOOKS).map(([key, names]) =>
        t.test(key, async () => {
          const page = await duels([key]);
          const { missing, moves } = (await page.evaluate(`(${playAll})(["${key}"], ["${key}"], ${JSON.stringify(names)})`))[key];
          assert.deepEqual(missing, [], 'it can learn them');
          for (const [name, { ended, state, left, poses, damage, now, then }] of Object.entries(moves)) {
            assert.ok(ended && damage > 0, `${name} ends, and hurts`);
            for (const after of [state, ...left]) assert.deepEqual(after, CLEAN, `${name} leaves it as it was`);
            assert.ok(poses.some((pose) => pose !== 'Idle' && pose !== 'Walk'), `${name}: ${poses}`); // prettier-ignore
            assert.deepEqual(now, then, `${name} keeps its type, category, power and cooldown`);
          }
          for (const [name, throws] of Object.entries(await page.evaluate(`(${compareLooks})("${key}", ${JSON.stringify(names)})`)))
            for (const [{ damage, ...effects }, { damage: ownDamage, ...ownEffects }] of throws) {
              assert.ok(Math.abs(damage - ownDamage) <= Math.max(5, damage * 0.03), `${name}: ${ownDamage} of ${damage}`);
              assert.deepEqual(ownEffects, effects, name);
            }
          for (const name of names) {
            const { strikes, fleeing } = await page.evaluate(`(${strikeInPage})("${key}", "${name}", ${JSON.stringify(FOES)})`);
            strikes.forEach(([near, far], n) => assert.ok(near > 0 && far > 0, `${name} strikes ${FOES[n]}: ${near} near, ${far} far`));
            const [[whole]] = strikes; // prettier-ignore
            if (name === 'Magical Leaf') assert.ok(fleeing > whole * 0.9, `it follows its foe: ${fleeing} of ${whole}`);
            if (name === 'Leafage') assert.ok(fleeing < whole * 0.5, `one can run out of it: ${fleeing} of ${whole}`);
          }
          assert.deepEqual(page.pageErrors, []);
        }),
      ),
    );
  } finally {
    server.stop();
    await chrome.close();
  }
});
