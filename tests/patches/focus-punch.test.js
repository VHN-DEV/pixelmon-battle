// Focus Punch is thrown with the user's own fist (engine patch 104-focus-punch) in the engine, in headless Chrome: only Breloom grows its
// green arm and only Hypno swings its pendulum; everybody else gathers light-blue light and gets to the target itself; the move takes as
// long, strikes from as far away, is lost when its user is struck while it gathers, and leaves its user as it was.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

/** Colours nothing else in the move has: those of Breloom's arm, of Hypno's pendulum, of the light in the fist. */
const ARM = '#1e6400', PENDULUM = '#9a6410', LIGHT = '#2f86dc'; // prettier-ignore
const KINDS = {
  breloomNM: ['breloomNM', 'machamp', 'lopunny', 'pikachu', 'groudon'],
  hypno: ['hypno', 'grumpig', 'mewtwo', 'hoopaunbound'],
};
const USERS = Object.entries(KINDS).flatMap(([kind, users]) => users.map((user) => [user, `${kind}:Focus Punch`]));

// Runs inside the page (sent as source text): `species` uses the move `id` on a foe `apart` px away; `struckAt`: the tick it is struck on.
function focusPunchInPage(species, id, { apart = 90, struckAt } = {}) {
  const { b, user, foe, moves } = window.duel(species, id, { chance: true });
  Object.assign(foe, { maxHp: 1e5, hp: 1e5, x: (b.bounds.minX + b.bounds.maxX) / 2 + apart / 2, y: (b.bounds.minY + b.bounds.maxY) / 2 });
  Object.assign(user, { x: foe.x - apart, y: foe.y, maxHp: 1e5, hp: 1e5 });
  window.start(b, user, foe, moves[0]);
  const colours = new Set(), texts = new Set(), canvas = Object.assign(document.createElement('canvas'), { width: 8, height: 8 }).getContext('2d'); // prettier-ignore
  const ink = new Proxy(canvas, {
    get: (to, name) => (typeof to[name] === 'function' ? to[name].bind(to) : to[name]),
    set: (to, name, value) => (/^(fill|stroke)Style$/.test(name) && colours.add(value), Reflect.set(to, name, value)),
  });
  let ticks = 0, gap = null; // prettier-ignore
  while (user.action && ticks < 400) {
    if (ticks === struckAt) b.hit(foe, user, { name: 'Strike', type: 'normal', cat: 'phys', power: 20 }, { frac: 1, kb: 0, kbAng: 0 });
    b.step();
    ticks++;
    if (foe.hp < 1e5) gap ??= Math.hypot(foe.x - user.x, foe.y - user.y) - foe.radius - user.radius;
    for (const visual of b.visuals) if (visual.own === user && visual.draw) visual.draw(ink, b.frame, visual.age ?? 0);
    for (const { str } of b.texts) texts.add(str);
  }
  const state = {
    alpha: user.alpha ?? 1,
    sink: user.sink || 0,
    freezeFrame: user.freezeFrame ?? null,
    hidden: !!(user.underground || user.ghost),
    melee: !!user.melee,
    tilt: user.tilt || 0,
  };
  return {
    ticks,
    ended: !user.action,
    damage: 1e5 - foe.hp,
    gap,
    size: Math.max(0.7, user.bodyH / 21),
    state,
    colours: [...colours],
    isLost: [...texts].some((text) => /LOST ITS FOCUS/.test(text)),
  };
}

test('Focus Punch', { timeout: 300000 }, async (t) => {
  const server = await startTestServer(), chrome = await launchChrome(); // prettier-ignore
  try {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(${JSON.stringify(USERS.map(([user]) => user))}, ["slowbro"])`);
    const uses = (...args) => page.evaluate(`(${focusPunchInPage})(...${JSON.stringify(args)})`);

    await t.test("Breloom's arm and Hypno's pendulum are theirs alone; the others strike with their own fist", async () => {
      for (const [user, id] of USERS) {
        const { ended, damage, gap, size, state, colours } = await uses(user, id),
          isOwner = id.startsWith(user);
        assert.ok(ended && damage > 0, `${user}: ${damage} damage`);
        assert.deepEqual(state, CLEAN, `${user} is left as it was`);
        assert.equal(colours.includes(ARM), user === 'breloomNM', `${user}: a green arm`);
        assert.equal(colours.includes(PENDULUM), user === 'hypno', `${user}: a pendulum`);
        assert.equal(colours.includes(LIGHT), !isOwner, `${user}: light-blue light`);
        assert.equal(gap < 10 + 2 * size, user !== 'breloomNM', `${user} strikes from ${gap} px away`);
      }
      assert.deepEqual(page.pageErrors, []);
    });

    await t.test("it takes as long as Breloom's, and reaches as far", async () => {
      const [breloom, machamp] = [
        await uses('breloomNM', 'breloomNM:Focus Punch', { apart: 110 }),
        await uses('machamp', 'breloomNM:Focus Punch', { apart: 110 }),
      ];
      assert.equal(machamp.ticks, breloom.ticks);
      assert.ok(breloom.damage > 0 && machamp.damage > 0);
    });

    await t.test('struck while it gathers its light, it loses its focus', async () => {
      for (const user of ['machamp', 'grumpig']) {
        const { ended, damage, state, isLost } = await uses(user, `${user === 'machamp' ? 'breloomNM' : 'hypno'}:Focus Punch`, {
          struckAt: 20,
        });
        assert.ok(ended && isLost, `${user} loses its focus`);
        assert.equal(damage, 0);
        assert.deepEqual(state, CLEAN);
      }
    });
  } finally {
    server.stop();
    await chrome.close();
  }
});
