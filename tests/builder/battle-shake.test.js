// When the phone shakes in a battle (shakeOnHits in src/offline/js/battle-controls.js): on a hard blow or several in quick succession, and on
// the first one a Guard stops; not for poison, small hits, or a Pokémon that has just come out, nor when the player has switched it off.
const test = require('node:test');
const assert = require('node:assert');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

const shaken = [];
/** The module as a phone's browser has it, with what the player has set before. */
async function controlsOf(saved = {}) {
  const page = {
    document: { documentElement: { lang: 'vi' }, fullscreenEnabled: false },
    navigator: { vibrate: (pattern) => shaken.push(pattern) },
    matchMedia: () => ({ matches: true }),
    localStorage: { getItem: () => JSON.stringify(saved) },
  };
  for (const [name, value] of Object.entries(page)) Object.defineProperty(globalThis, name, { value, configurable: true });
  const url = pathToFileURL(path.join(__dirname, '../../src/offline/js/battle-controls.js'));
  return import(`${url}?${JSON.stringify(saved)}`);
}
/** A Pokémon of 100 HP; passes(ticks, change) moves the battle on, and gives how the phone has shaken. */
function fighterOf(shakeOnHits) {
  const f = { b: { tick: 1 }, hp: 100, maxHp: 100 };
  shakeOnHits(f);
  const passes = (ticks, change = {}) => {
    shaken.length = 0;
    f.b.tick += ticks;
    shakeOnHits(Object.assign(f, change));
    return [...shaken];
  };
  const isHit = (ticks, hp) => passes(ticks, { hp, lastHitAt: f.b.tick + ticks });
  return { passes, isHit };
}

test('the harder the blow the longer it shakes, and small ones only in quick succession', async () => {
  const { shakeOnHits } = await controlsOf();
  const { passes, isHit } = fighterOf(shakeOnHits);
  assert.deepStrictEqual(isHit(1, 80), [100]);
  assert.deepStrictEqual(passes(1), []); // (once)
  assert.deepStrictEqual(isHit(1, 20), [160]);
  assert.deepStrictEqual(passes(100, { hp: 100 }), []);
  assert.deepStrictEqual(isHit(1, 93), []);
  assert.deepStrictEqual(isHit(100, 86), []);
  assert.strictEqual(isHit(4, 79).length, 1);
  assert.deepStrictEqual(passes(100, { hp: 50 }), []); // (poison)
});

test('a Guard shakes it on the first blow it stops, each time', async () => {
  const { shakeOnHits } = await controlsOf();
  const { passes } = fighterOf(shakeOnHits);
  assert.deepStrictEqual(passes(1, { guardHits: 1 }), [[18, 40, 18]]);
  assert.deepStrictEqual(passes(1, { guardHits: 2 }), []);
  assert.deepStrictEqual(passes(60, { guardHits: 0 }), []);
  assert.strictEqual(passes(9, { guardHits: 1 }).length, 1);
});

test('it stays still for another Pokémon that is weaker, and when the player has switched it off', async () => {
  const { shakeOnHits } = await controlsOf();
  fighterOf(shakeOnHits);
  shaken.length = 0;
  shakeOnHits({ b: { tick: 2 }, hp: 20, maxHp: 100, lastHitAt: 2 });
  assert.deepStrictEqual(shaken, []);
  const off = await controlsOf({ shakes: false });
  assert.deepStrictEqual(fighterOf(off.shakeOnHits).isHit(1, 10), []);
});
