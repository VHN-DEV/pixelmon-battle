// The site's newest looks of old moves keep the rules of the move (engine patch 75-new-own-looks): each is used beside the kind it is a
// look of, by the same Pokémon on a foe that stands still, in the engine, in headless Chrome.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');
const { setUpDuels } = require('../browser/duels');

const PIN_MISSILES = ['beedrill', 'rkW2drapionAP', 'rkW2chesnaughtM8N'].map((species) => `${species}:Pin Missile`);
const DRAGON_TAILS = ['rkMoves1127', 'rkW2druddigonI', 'arbok'].map((species) => `${species}:Dragon Tail`);

// Runs inside the page (sent as source text)
function measureInPage(pinMissiles, dragonTails) {
  const { engine, duel, play } = window;
  /** One use of a move; every chance comes true, but nothing is burned or frozen. */
  const use = (id, { foeType = 'normal', guards = false } = {}) => {
    const set = duel('mew', id, { chance: true }),
      { b, user, foe } = set,
      hit = b.hit;
    let blows = 0,
      dragged = false;
    foe.types = [foeType];
    b.applyStatus = () => false;
    b.hit = (from, target, ...rest) => {
      blows += from === user;
      if (guards) target.guarding = true;
      return hit(from, target, ...rest);
    };
    const step = b.step.bind(b);
    b.step = () => {
      if (guards) foe.guarding = true;
      step();
      dragged ||= foe.rkDragOut != null;
    };
    let ticks = 0,
      lastBlow = 0;
    const { damage, ended } = play(
      {
        ...set,
        b: Object.assign(b, {
          step: ((next) => () => {
            const had = foe.hp;
            next();
            ticks++;
            if (foe.hp < had) lastBlow = ticks;
          })(b.step),
        }),
      },
      engine.moveObj(id),
    );
    return {
      damage,
      ended,
      blows,
      dragged,
      idle: ticks - lastBlow,
      foe: { ...foe.stages },
      user: { ...user.stages },
    };
  };
  return {
    pins: ['jolteon:Pin Missile', ...pinMissiles].map((id) => use(id)),
    drags: dragonTails.map((id) => [use(id).dragged, use(id, { guards: true }).dragged]),
    freezeDry: ['aurorusM8:Freeze-Dry', 'cryogonal:Freeze-Dry'].map((id) => use(id, { foeType: 'water' }).damage),
    ironTail: use('aggronW4L:Iron Tail').foe.def,
    rapidSpin: use('cryogonal:Rapid Spin').user.spe,
    heatWave: use('ninetalesW4L:Heat Wave'),
  };
}

test('the newest looks of old moves keep the rules of the move', { timeout: 5 * 60_000 }, async (t) => {
  const server = await startTestServer();
  t.after(() => server.stop());
  const chrome = await launchChrome();
  t.after(() => chrome.close());
  const page = await chrome.newPage();
  await page.goto(`${server.url}/manifest.json`);
  await page.evaluate(`(${setUpDuels})(["mew"], ["slowbro"])`);
  const seen = await page.evaluate(`(${measureInPage})(${JSON.stringify(PIN_MISSILES)}, ${JSON.stringify(DRAGON_TAILS)})`);

  // Pin Missile: 2 to 5 volleys, three of which are its whole power
  const [whole, ...own] = seen.pins;
  PIN_MISSILES.forEach((id, i) => {
    const { damage, blows } = own[i];
    const volleys = blows / (id.startsWith('beedrill') ? 2 : 1);
    assert.ok(volleys >= 2 && volleys <= 5, `${id}: ${volleys} volleys`);
    const ratio = damage / ((whole.damage * volleys) / 3);
    assert.ok(Math.abs(ratio - 1) < 0.12, `${id} deals ${damage} in ${volleys} volleys, the common kind ${whole.damage} in three`);
  });
  seen.drags.forEach((drags, i) =>
    assert.deepStrictEqual(drags, [true, false], `${DRAGON_TAILS[i]}: [drags the foe out, and through a Guard]`),
  );
  assert.ok(Math.abs(seen.freezeDry[1] / seen.freezeDry[0] - 1) < 0.2, `Freeze-Dry on Water: ${seen.freezeDry}`);
  assert.strictEqual(seen.ironTail, -1, "Iron Tail's Defense drop");
  assert.strictEqual(seen.rapidSpin, 1, "Rapid Spin's Speed raise");
  assert.ok(seen.heatWave.ended && seen.heatWave.idle < 75, `Heat Wave ends ${seen.heatWave.idle} ticks after its last blow`);
  assert.deepStrictEqual(page.pageErrors, []);
});
