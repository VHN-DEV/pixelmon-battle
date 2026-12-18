// Lugia's own moves (engine patch 21-lugia-moves), each used once in the engine, in headless Chrome: it ends, does what it says, and
// leaves Lugia as it was, also when it is broken off midway; and the move pools describe them as the engine has them.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

// Runs inside the page (sent as source text): uses every move once, then breaks every move off midway.
async function useMovesInPage() {
  const engine = await import('/engine.bundle.js'), roster = await import('/shared/roster.js');
  const species = await (await fetch('/adventure/species.json')).json();
  const pool = species.lugia.pool.filter((move) => move.id.startsWith('pbLugiaMoves:'));
  Object.assign(roster.INFO, { lugia: roster.INFO.lugia || species.lugia });
  const team = (name, trainer, mons) => ({ name, trainer, mons, moves: mons.map((key) => roster.INFO[key].defaults), monBoons: mons.map(() => ['ownmoves']), gimmick: null, gimmicks: [], bot: true, level: 3 });
  const teams = [team('A', 'red', ['lugia']), team('B', 'blue', ['slowbro', 'snorlax', 'pikachu'])];
  await Promise.all([engine.loadRankedAssets(engine.battleKeys(teams)), engine.loadTrainers(['red', 'blue']), engine.loadArena(engine.ARENAS[0].key)]);

  /** Lugia uses `id` on Slowbro 110 px away; broken off after `breakAt` ticks, if given. */
  const use = async (id, { breakAt, prepare } = {}) => {
    const b = engine.createBattle(await engine.loadRankedAssets([]), 7, teams, engine.ARENAS[0].key), move = engine.moveObj(id);
    while (b.phase !== 'fight') b.step();
    const [user, foe] = b.fighters;
    for (const f of b.fighters) f.think = () => {};
    for (let i = 0; i < 60; i++) b.step();
    Object.assign(user, { x: foe.x - 110, y: foe.y });
    prepare?.(b, user, foe);
    user.lastMove = move;
    user.lastUsed[move.name] = b.tick;
    user.actionSerial = (user.actionSerial || 0) + 1; // (the engine numbers each action)
    user.action = move.run(b, user, foe);
    user.actionIsMove = true;
    const hp = foe.hp;
    let ticks = 0, highest = 0;
    while (user.action && ticks < 500) {
      b.step();
      highest = Math.max(highest, foe.z);
      if (++ticks === breakAt) b.abort(user);
    }
    const state = { alpha: user.alpha ?? 1, sink: user.sink || 0, freezeFrame: user.freezeFrame ?? null, hidden: !!(user.underground || user.ghost), melee: !!user.melee };
    const result = { ended: !user.action, ticks, damage: hp - foe.hp, state, user: { ...user.stages }, foe: { ...foe.stages } };
    if (!breakAt) {
      const low = (foe.hp = Math.min(foe.hp, foe.maxHp / 2));
      for (let i = 0; i < 2; i++) b.step();
      foe.hp += 30;
      for (let i = 0; i < 4; i++) b.step();
      result.healed = foe.hp > low;
      result.paralysed = b.applyStatus(b, user, 'par');
      for (const t of [...b.teams, ...(b.rk?.sides || [])]) t.lastSwitch = t.enteredAt = 1e12; // no switching of their own
      for (let i = 0; i < 200; i++) {
        engine.stepRanked(b, []); // (the one that brings in another for a Pokémon blown away)
        highest = Math.max(highest, foe.z);
      }
      Object.assign(result, { highest, landed: foe.z < 2, foeNow: b.fighters[1].name });
    }
    return result;
  };
  const used = {}, broken = {};
  for (const { id, name } of pool) {
    used[name] = await use(id, { prepare: (b, user, foe) => name === 'Psych Up' && (foe.stages = { atk: 2, spe: 1 }) });
    broken[name] = [];
    for (const breakAt of [12, 30, 50]) broken[name].push((await use(id, { breakAt })).state);
  }
  const won = engine.createBattle(await engine.loadRankedAssets([]), 7, teams, engine.ARENAS[0].key);
  while (won.phase !== 'fight') won.step();
  won.fighters[1].fainted = true;
  won.ko(...won.fighters);
  while (won.tick - won.koTick < 40) won.step();
  const brine = engine.moveObj('pbLugiaMoves:Brine'), punishment = engine.moveObj('pbLugiaMoves:Punishment');
  return {
    used,
    broken,
    winPose: won.fighters[0].anim,
    pool: pool.map((entry) => {
      const move = engine.moveObj(entry.id);
      return { name: entry.name, pool: [entry.type, entry.cat, entry.power, entry.cd], engine: [move.type, move.cat, move.power, move.cooldown] };
    }),
    shadow: species.lugiashadow.pool.filter((move) => move.id.startsWith('pbLugiaMoves:')).length,
    repeated: species.lugia.pool.map((move) => move.name).filter((name, i, names) => names.indexOf(name) !== i),
    brine: [1, 0.5].map((share) => brine.powerFor({ opp: { hp: share * 100, maxHp: 100 } })),
    punishment: [{}, { atk: 2, spe: 1, def: -2 }, { atk: 6, spa: 6 }].map((stages) => punishment.powerFor({ opp: { stages } })),
  };
}

const CLEAN = { alpha: 1, sink: 0, freezeFrame: null, hidden: false, melee: false };

test("Lugia's own moves", { timeout: 400000 }, async () => {
  const server = await startTestServer(), chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    const { used, broken, winPose, pool, shadow, repeated, brine, punishment } = await page.evaluate(`(${useMovesInPage})()`);
    assert.deepEqual(page.pageErrors, []);
    assert.equal(pool.length, 16);
    assert.equal(shadow, 16, 'Shadow Lugia has them too');
    assert.deepEqual(repeated, [], 'no move twice in the pool');
    for (const { name, pool: told, engine } of pool) {
      assert.deepEqual(told, engine, `${name}: the pool tells the engine's type, category, power and cooldown`);
      const { ended, damage, state } = used[name];
      assert.ok(ended, `${name} ends`);
      assert.deepEqual(state, CLEAN, `${name} leaves Lugia as it was`);
      if (engine[2] > 0) assert.ok(damage > 0, `${name} deals damage`);
      else assert.equal(damage, 0, `${name} deals none`);
      for (const left of broken[name]) assert.deepEqual(left, CLEAN, `${name}, broken off, leaves Lugia as it was`);
      if (name !== 'Psychic Noise') assert.ok(used[name].healed, `${name} leaves the target able to heal`);
      if (name !== 'Safeguard') assert.ok(used[name].paralysed, `${name} leaves Lugia open to paralysis`);
      if (name !== 'Whirlwind') assert.equal(used[name].foeNow, 'SLOWBRO', `${name} leaves the target in`);
      assert.ok(used[name].landed, `${name} leaves the target on the ground`);
    }
    assert.equal(used['Chilling Water'].foe.atk, -1);
    assert.equal(used.Bulldoze.foe.spe, -1);
    assert.deepEqual([used['Scale Shot'].user.spe, used['Scale Shot'].user.def], [1, -1]);
    assert.deepEqual([used['Psych Up'].user.atk, used['Psych Up'].user.spe], [2, 1]);
    assert.equal(used['Psychic Noise'].healed, false, 'Psychic Noise: the target cannot heal');
    assert.equal(used.Safeguard.paralysed, false, 'Safeguard: no paralysis');
    assert.notEqual(used.Whirlwind.foeNow, 'SLOWBRO', 'Whirlwind: another comes in');
    assert.ok(used.Telekinesis.highest > 30, 'Telekinesis lifts the target');
    assert.ok(used['Sky Drop'].highest > 100, 'Sky Drop carries the target up');
    assert.equal(winPose, 'Win', 'it celebrates in the pose of its own (patch 25)');
    assert.deepEqual(brine, [65, 130]);
    assert.deepEqual(punishment, [60, 120, 200]);
  } finally {
    server.stop();
    await chrome.close();
  }
});
