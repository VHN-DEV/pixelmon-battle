// Engine patch 79-more-gmax and src/offline/js/gmax-forms.js, in headless Chrome: twenty-three more Pokémon Gigantamax in battle,
// strike with a G-Max Move of their own and shrink back after three attacks, and what those moves do besides their damage; the trainer's
// Dynamax Band leaves them their held item (patch 03).
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');
const { setUpDuels, CLEAN } = require('../browser/duels');

/** Every one of them, with the type of its G-Max Move. */
const TYPES = {
  ...{ meowth: 'normal', eevee: 'normal', garbodor: 'poison', cinderace: 'fire', orbeetle: 'psychic', drednaw: 'water' },
  ...{ coalossal: 'rock', flapple: 'grass', appletun: 'grass', hatterene: 'fairy', alcremie: 'fairy', pikachu: 'electric' },
  ...{ kingler: 'water', melmetal: 'steel', rillaboomL: 'grass', inteleonM8: 'water', corviknightM: 'flying', sandaconda: 'ground' },
  ...{ grimmsnarl: 'dark', copperajah: 'steel', duraludon: 'dragon', urshifu: 'dark', urshifurapidstrike: 'water' },
};

// Runs inside the page: `key`, holding a Choice Band and a move of `type`, Gigantamaxes against Snorlax.
async function gigantamax(key, type) {
  const { engine, poolOf } = window,
    { INFO } = await import('/shared/roster.js');
  const own = poolOf(key).find((move) => move.type === type && move.power > 0);
  const team = (name, mon, moves, more) => ({
    name,
    trainer: 'red',
    mons: [mon],
    moves: [moves],
    monBoons: [['ownmoves']],
    gimmick: null,
    gimmicks: [],
    bot: false,
    ...more,
  });
  const teams = [
    team('A', key, [own.id, 'persian:Bite', 'typhlosion:Flamethrower', 'espeon:Psychic'], {
      gimmicks: [{ kind: 'mega', mon: 0, form: 'gmax' }],
      items: ['choiceband'],
    }),
    team('B', 'snorlax', INFO.snorlax.defaults),
  ];
  const b = engine.createBattle(await engine.loadRankedAssets(engine.battleKeys(teams)), 7, teams, engine.ARENAS[0].key);
  const steps = (many, until = () => false) => {
    for (let i = 0; i < many && !until(); i++) engine.stepRanked(b, []);
  };
  steps(3000, () => b.phase === 'fight');
  const [user, foe] = b.fighters;
  for (const f of b.fighters) f.think = () => {};
  foe.maxHp = foe.hp = 1e5;
  const usual = { dex: user.spec.dex, atk: user.st.atk, hp: user.maxHp };
  steps(5);
  user.rkLock = own.name;
  b.rk.sides[0].wantMega = true;
  steps(1500, () => user.spec.dex !== usual.dex && !user.megaing && !b.cinematic);
  steps(5);
  const gmax = user.moves.find((move) => move.name.startsWith('G-Max')),
    strike = (move) => {
      Object.assign(foe, { x: user.x + 120, y: user.y, hp: 1e5, action: null });
      user.face(0);
      window.start(b, user, foe, move);
      steps(900, () => !user.action);
    };
  return { b, user, foe, own, usual, gmax, steps, strike };
}

// Runs inside the page: `key` Gigantamaxes and attacks three times, first with its G-Max Move.
async function attackThrice(key, type) {
  const { user, foe, own, usual, gmax, steps, strike } = await window.gigantamax(key, type),
    blows = [];
  const giant = {
    dex: user.spec.dex,
    move: gmax?.name,
    hp: user.maxHp / usual.hp,
    free: user.moves.every((move) => !window.rkItemHold(user, move)),
    item: user.rkItem,
    plainAtk: user.st.atk < usual.atk * 1.9,
  };
  for (let i = 0; i < 3; i++) {
    strike(i ? user.moves.filter((move) => move !== gmax)[i - 1] : gmax);
    blows.push(1e5 - foe.hp > 0);
    steps(10);
  }
  const state = {
    alpha: user.alpha ?? 1,
    sink: user.sink || 0,
    freezeFrame: user.freezeFrame ?? null,
    hidden: !!(user.underground || user.ghost),
    melee: !!user.melee,
    tilt: user.tilt || 0,
  };
  steps(900, () => user.spec.dex === usual.dex);
  steps(120);
  const isStuck = user.moves.every((move) => window.rkItemHold(user, move));
  return {
    usual,
    giant,
    blows,
    state,
    after: { dex: user.spec.dex, move: user.moves[0].name, first: own.name, foeFree: !foe.ghost && !foe.scripted, isStuck },
  };
}

// Runs inside the page: what `key`'s G-Max Move leaves on Snorlax, which stands behind a Protect, over sharp stones, on Electric Terrain.
async function sideEffects(key, type) {
  const { b, user, foe, gmax, steps, strike } = await window.gigantamax(key, type);
  b.rng.chance = () => true;
  const [last] = foe.moves,
    rocks = { cx: 0, cy: 0, stones: [], darts: [] };
  Object.assign(foe, { lastMove: last, lastUsed: {}, protecting: /^urshifu/.test(key) });
  if (key === 'corviknightM') b.stealthRock = [null, rocks];
  const terrain = { kind: 'electric', until: b.tick + 1e5, x: user.x, y: user.y, r: 1 };
  if (key === 'corviknightM') b.rkTerrains = [terrain];
  strike(gmax);
  const hurt = 1e5 - foe.hp,
    isAsleep = () => (foe.status?.k || foe.status) === 'slp';
  const left = {
    hurt: hurt > 0,
    status: foe.status?.k || foe.status || null,
    speed: foe.stages?.spe || 0,
    torment: foe.rkTormentUntil > b.tick,
    trap: foe.rkTrap?.kind || null,
    steel: !!b.stealthRock?.[foe.side]?.pbSteel,
    rocks: !!b.stealthRock?.[foe.side],
    terrain: terrain.until > b.tick,
    drained: foe.lastUsed[last.name] > 0,
    power: gmax.power,
  };
  steps(200, isAsleep);
  return { ...left, slept: isAsleep() };
}

// Runs inside the page: in the builder a Cinderace is given the band and a Life Orb.
async function bandInPage() {
  const until = async (ready) => {
    for (let waitedMs = 0; waitedMs < 60_000; waitedMs += 50) {
      const value = ready();
      if (value) return value;
      await new Promise((done) => setTimeout(done, 50));
    }
    throw new Error(`timed out: ${ready}`);
  };
  const $ = (id) => document.getElementById(id);
  const press = (selector, text) => [...document.querySelectorAll(selector)].find((b) => b.textContent.trim() === text).click();
  await until(() => document.querySelector('#roster .card'));
  press('#formats button', '1v1');
  press('#itemmode button', 'Bật');
  $('search').value = 'cinderace';
  $('search').dispatchEvent(new Event('input'));
  document.querySelector('#roster .card').click();
  document.querySelector('#team li button').click();
  const tabs = [...document.querySelectorAll('#detail [role=tab]')].map((tab) => tab.textContent.trim());
  document.querySelector('[data-f=tab-held]').click();
  press('#detail .heldbtn', 'Dynamax Band');
  press('#detail .heldbtn', 'Life Orb');
  return { tabs, on: [...document.querySelectorAll('#detail .heldbtn.on')].map((b) => b.textContent.trim()) };
}

test('twenty-three more Pokémon Gigantamax in battle and shrink back', { timeout: 600_000 }, async () => {
  const { MORE_GMAX } = await import('../../src/offline/js/gmax-forms.js');
  assert.deepStrictEqual(Object.keys(MORE_GMAX), Object.keys(TYPES));
  const server = await startTestServer();
  const chrome = await launchChrome();
  const open = async () => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/?debug=1`);
    return page;
  };
  const fight = async (keys, play) => {
    const page = await open(),
      results = {};
    await page.evaluate(`(${setUpDuels})(["snorlax"], ["snorlax"])`);
    await page.evaluate(`void (window.gigantamax = ${gigantamax})`);
    for (const key of keys) results[key] = await page.evaluate(`(${play})(${JSON.stringify(key)}, ${JSON.stringify(TYPES[key])})`);
    assert.deepStrictEqual(page.pageErrors, []);
    await page.close();
    return results;
  };
  const pick = async () => {
    const page = await open(),
      result = await page.evaluate(`(${bandInPage})()`);
    assert.deepStrictEqual(page.pageErrors, []);
    await page.close();
    return result;
  };
  try {
    const keys = Object.keys(TYPES),
      side = [
        'pikachu',
        'kingler',
        'melmetal',
        'rillaboomL',
        'corviknightM',
        'sandaconda',
        'grimmsnarl',
        'copperajah',
        'duraludon',
        'urshifu',
      ];
    const [picked, effects, ...parts] = await Promise.all([
      pick(),
      fight(side, sideEffects),
      ...[0, 1, 2, 3].map((part) => fight(keys.filter((_, i) => i % 4 === part), attackThrice)), // prettier-ignore
    ]);
    assert.deepStrictEqual(picked.on, ['Dynamax Band', 'Life Orb'], 'the band is on the trainer: the Pokémon keeps its item');
    assert.ok(!picked.tabs.includes('Skin'), 'its Gigantamax is no skin any more');
    for (const [key, { usual, giant, blows, state, after }] of Object.entries(Object.assign({}, ...parts))) {
      const [dex, move] = MORE_GMAX[key];
      assert.deepStrictEqual([giant.dex, giant.move], [dex, move], key);
      assert.ok(Math.abs(giant.hp - 1.5) < 0.02, `${key}: HP x${giant.hp}`);
      assert.deepStrictEqual([giant.item, giant.free, giant.plainAtk], ['choiceband', true, true], `${key}: its Choice Band rests`);
      assert.deepStrictEqual(blows, [true, true, true], key);
      assert.deepStrictEqual(state, CLEAN, key);
      assert.deepStrictEqual(after, { dex: usual.dex, move: after.first, first: after.first, foeFree: true, isStuck: false }, key);
    }
    for (const key of side) assert.ok(effects[key].hurt, `${key}: its blow lands`); // Urshifu's through a Protect
    assert.strictEqual(effects.pikachu.status, 'par');
    assert.strictEqual(effects.kingler.speed, -2);
    assert.ok(effects.melmetal.torment);
    assert.strictEqual(effects.rillaboomL.power, 200, '160 whatever move it comes from, and a quarter more, as every Max Move here');
    assert.deepStrictEqual([effects.corviknightM.rocks, effects.corviknightM.terrain], [false, false], 'its wind sweeps the field clean');
    assert.strictEqual(effects.sandaconda.trap, 'sand');
    assert.ok(effects.grimmsnarl.slept, 'drowsy, then asleep');
    assert.ok(effects.copperajah.steel);
    assert.ok(effects.duraludon.drained, "the foe's last move has to wait again");
  } finally {
    await chrome.close();
    server.stop();
  }
});
