// Electricity finds one that hides under the water (src/offline/js/field.js, engine patch 57-elements) in the real engine, in headless
// Chrome: a special Electric move strikes a diver in the lake and drives it up; Water and an electric punch pass over it.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

/** Runs inside the page (sent as source text): a move against a Milotic that dives. */
async function strikeDiver({ user: key, move: name, away }) {
  const engine = await import('/engine.bundle.js');
  const { INFO } = await import('/shared/roster.js');
  const { installField } = await import('/offline/js/field.js');
  const side = (mon, moves) => ({
    name: mon,
    trainer: 'red',
    mons: [mon],
    moves: [moves],
    monBoons: [['ownmoves']],
    gimmick: null,
    gimmicks: [],
    bot: true,
    level: 1,
  });
  const teams = [side(key, [INFO[key].pool.find((move) => move.name === name).id]), side('milotic', INFO.milotic.defaults)];
  await engine.loadRankedAssets(engine.battleKeys(teams));
  const battle = engine.createBattle(await engine.loadRankedAssets([]), 7, teams, engine.ARENAS[0].key);
  const field = installField(battle, 'water', null);
  const step = () => {
    field.tick();
    engine.stepRanked(battle, []);
  };
  for (let i = 0; i < 1500 && battle.phase !== 'fight'; i++) step();
  const [user, foe] = battle.fighters;
  user.think = foe.think = () => {};
  Object.assign(foe, { hp: 1e5, maxHp: 1e5 });
  const isDeep = (x, y) => [-24, 0, 24].every((d) => battle.pbLakeAt(x + d, y) && battle.pbLakeAt(x, y + d));
  let place;
  for (let y = 60; y < battle.H - 40 && !place; y += 10)
    for (let x = 160; x < battle.W - 80 && !place; x += 10) if (isDeep(x, y)) place = { x, y };
  const hold = () => {
    Object.assign(foe, { ...place, kvx: 0, kvy: 0 });
    Object.assign(user, { x: place.x - away, y: place.y, kvx: 0, kvy: 0 });
  };
  for (let i = 0; i < 400 && !foe.underground; i++) {
    foe.pbHides = true;
    hold();
    step();
  }
  const found = { dived: foe.underground, hurtUnder: 0, upAfter: null };
  user.face(0);
  const [move] = user.moves;
  Object.assign(user, {
    lastMove: move,
    actionSerial: (user.actionSerial || 0) + 1,
    action: move.run(battle, user, foe, move),
    actionIsMove: true,
  });
  user.lastUsed[move.name] = battle.tick;
  for (let i = 0; i < 100 && foe.underground; i++) {
    const { hp } = foe;
    if (!found.hurtUnder) hold();
    step();
    if (foe.underground) found.hurtUnder += hp - foe.hp;
    if (found.hurtUnder) found.upAfter = (found.upAfter ?? -1) + 1;
  }
  found.isUp = !foe.underground;
  return found;
}

test('a special Electric move strikes a diver in the lake and drives it up; Water and an electric punch pass over it', async () => {
  const server = await startTestServer();
  const chrome = await launchChrome({ width: 900, height: 600 });
  try {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    const strike = (user, move, away = 90) => page.evaluate(`(${strikeDiver})(${JSON.stringify({ user, move, away })})`);
    const shocked = await strike('pikachu', 'Thunderbolt');
    assert.ok(shocked.dived && shocked.hurtUnder > 0 && shocked.isUp && shocked.upAfter <= 30, JSON.stringify(shocked));
    for (const [user, move, away] of [
      ['blastoise', 'Hydro Pump'],
      ['electabuzz', 'Thunder Punch', 30],
    ]) {
      const missed = await strike(user, move, away);
      assert.ok(missed.dived && missed.hurtUnder === 0, `${move}: ${JSON.stringify(missed)}`);
    }
    assert.deepStrictEqual(page.pageErrors, []);
  } finally {
    await chrome.close();
    server.stop();
  }
});
