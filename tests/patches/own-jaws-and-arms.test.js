// Crunch, Hammer Arm and Water Gun without a body part of another Pokémon (engine patch 112-own-jaws-and-arms) in the engine, in headless
// Chrome: only Brute Bonnet bites with its red cap, only Darmanitan strikes with its orange arm and only Buizel swells its float; everybody
// else has jaws of dark energy, and its own arm in white light, which is out of the hand by the time it strikes; the moves take as long and
// leave their user as it was, broken off too.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

/** Of each move: its owner, a colour only the owner's drawing has, one only the others' has, and who else is tried: small, giant, on four legs. */
const MOVES = {
  'bruteBonnet:Crunch': { owner: 'bruteBonnet', theirs: /^#a83a34$/, others: /^rgba\(232, ?96, ?255/, users: ['pawmot', 'gyarados', 'luxrayM', 'umbreon'] }, // prettier-ignore
  'darmanitan:Hammer Arm': { owner: 'darmanitan', theirs: /^#d63e1a$/, others: /^rgba\(206, ?232, ?255/, users: ['kingler', 'golurk', 'graveler', 'metagross'] }, // prettier-ignore
  'buizelAP:Water Gun': { owner: 'buizel', theirs: /^#eea21e$/, users: ['meowthalola', 'poliwag', 'slowpoke'] },
};

// Runs inside the page (sent as source text): `species` uses the move `id` on a foe 90 px away; `breakAt`: the tick it is broken off.
function useInPage(species, id, breakAt) {
  const { b, user, foe, moves } = window.duel(species, id, { chance: true });
  Object.assign(foe, { maxHp: 1e5, hp: 1e5, x: (b.bounds.minX + b.bounds.maxX) / 2 + 45, y: (b.bounds.minY + b.bounds.maxY) / 2 });
  Object.assign(user, { x: foe.x - 90, y: foe.y, maxHp: 1e5, hp: 1e5 });
  window.start(b, user, foe, moves[0]);
  const colours = new Set(), canvas = Object.assign(document.createElement('canvas'), { width: 8, height: 8 }).getContext('2d'); // prettier-ignore
  const ink = new Proxy(canvas, {
    get: (to, name) => (typeof to[name] === 'function' ? to[name].bind(to) : to[name]),
    set: (to, name, value) => (/^(fill|stroke)Style$/.test(name) && colours.add(value), Reflect.set(to, name, value)),
  });
  let ticks = 0;
  while (user.action && ticks < 400) {
    if (ticks === breakAt) b.abort(user);
    b.step();
    ticks++;
    for (const visual of b.visuals) if (visual.own === user && visual.draw) visual.draw(ink, b.frame, visual.age ?? 0);
  }
  const state = {
    alpha: user.alpha ?? 1,
    sink: user.sink || 0,
    freezeFrame: user.freezeFrame ?? null,
    hidden: !!(user.underground || user.ghost),
    melee: !!user.melee,
    tilt: user.tilt || 0,
  };
  return { ticks, damage: 1e5 - foe.hp, state, colours: [...colours].filter((colour) => typeof colour === 'string') };
}

test('Crunch, Hammer Arm and Water Gun', { timeout: 300000 }, async (t) => {
  const server = await startTestServer(), chrome = await launchChrome(); // prettier-ignore
  try {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    const everybody = Object.values(MOVES).flatMap(({ owner, users }) => [owner, ...users]);
    await page.evaluate(`(${setUpDuels})(${JSON.stringify(everybody)}, ["slowbro"])`);
    const use = (...args) => page.evaluate(`(${useInPage})(...${JSON.stringify(args)})`);

    for (const [id, { owner, theirs, others, users }] of Object.entries(MOVES)) {
      await t.test(`${id}: ${owner}'s drawing is its own alone`, async () => {
        for (const user of [owner, ...users]) {
          const { ticks, damage, state, colours } = await use(user, id), has = (kind) => colours.some((colour) => kind.test(colour)); // prettier-ignore
          assert.ok(ticks > 60 && ticks < 130 && damage > 0, `${user}: ${ticks} ticks, ${damage} damage`);
          assert.deepEqual(state, CLEAN, `${user} is left as it was`);
          assert.equal(has(theirs), user === owner, `${user}: ${owner}'s drawing`);
          if (others) assert.equal(has(others), user !== owner, `${user}: the others' drawing`);
        }
        for (const breakAt of [10, 30, 50]) assert.deepEqual((await use(users[0], id, breakAt)).state, CLEAN, `broken off at ${breakAt}`);
      });
    }
    assert.deepEqual(page.pageErrors, []);
  } finally {
    server.stop();
    await chrome.close();
  }
});
