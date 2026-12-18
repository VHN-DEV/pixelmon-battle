// The Hydro Pumps the engine only drew (engine patch 27-hydro-pump-clash), each used once in the engine, in headless Chrome: against a
// foe's beam they struggle, whichever is fired first; they leave no beam behind, also when broken off midway; and the user fires in a
// pose of its own, not standing idle (patch 29-stand-in-poses).
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

// Whose jet each of them uses: Pelipper's, Ludicolo's, Greninja's, Kyogre's and Wailord's
const USERS = ['lugia', 'lombre', 'greninja', 'kyogre', 'palkia'];

// Runs inside the page (sent as source text).
async function useHydroPumpsInPage(users) {
  const engine = await import('/engine.bundle.js'), roster = await import('/shared/roster.js');
  const species = await (await fetch('/adventure/species.json')).json();
  for (const key in species) roster.INFO[key] ||= species[key];
  const arena = engine.ARENAS[0].key, flamethrower = 'charizard:Flamethrower';
  const results = {};
  for (const key of users) {
    const team = (name, trainer, mon) => ({ name, trainer, mons: [mon], moves: [roster.INFO[mon].defaults], monBoons: [['ownmoves']], gimmick: null, gimmicks: [], bot: true, level: 3 });
    const teams = [team('A', 'red', key), team('B', 'blue', 'charizard')];
    await Promise.all([engine.loadRankedAssets(engine.battleKeys(teams)), engine.loadTrainers(['red', 'blue']), engine.loadArena(arena)]);
    const assets = await engine.loadRankedAssets([]);

    /** The Pokémon uses Hydro Pump 150 px from Charizard, which fires back `foeAt` ticks later (before it, if negative), if given. */
    const use = ({ foeAt = null, breakAt = null } = {}) => {
      const b = engine.createBattle(assets, 11, teams, arena);
      while (b.phase !== 'fight') b.step();
      const [user, foe] = b.fighters;
      for (const f of b.fighters) f.think = () => {};
      for (let i = 0; i < 60 || (i < 600 && b.teams.some((t) => t.ctl)); i++) b.step(); // (until the trainers are done sending out)
      Object.assign(user, { x: foe.x - 150, y: foe.y });
      const fire = (from, to, move) => {
        from.lastMove = move;
        from.lastUsed[move.name] = b.tick;
        from.actionSerial = (from.actionSerial || 0) + 1; // (the engine numbers each action)
        from.face(Math.atan2(to.y - from.y, to.x - from.x));
        from.action = move.run(b, from, to);
        from.actionIsMove = true;
      };
      const pump = user.spec.moves.find((m) => m.name === 'Hydro Pump') || engine.moveObj(roster.INFO[key].pool.find((m) => m.name === 'Hydro Pump').id);
      const userAt = Math.max(0, -(foeAt ?? 0)), hp = foe.hp;
      const result = { clash: 0, firing: {} };
      for (let tick = 0; tick < 500; tick++) {
        if (tick === userAt) fire(user, foe, pump);
        if (foeAt != null && tick === Math.max(0, foeAt)) fire(foe, user, engine.moveObj(flamethrower));
        if (tick === breakAt) b.abort(user);
        b.step();
        const beam = b.beams.some((x) => x.alive && x.owner === user);
        if (beam) result.firing[user.anim] = (result.firing[user.anim] || 0) + 1;
        if (b.clashes.size) result.clash++;
        if (tick > userAt && !user.action) { result.ended = true; break; }
      }
      return Object.assign(result, { damage: hp - foe.hp, left: b.beams.filter((x) => x.alive && x.owner === user).length });
    };
    results[key] = { alone: use(), clash: use({ foeAt: 14 }), foeFirst: use({ foeAt: -4 }), broken: use({ breakAt: 45 }) };
  }
  return results;
}

test('Hydro Pump struggles against a beam, whoever uses it', { timeout: 300000 }, async () => {
  const server = await startTestServer(), chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    const results = await page.evaluate(`(${useHydroPumpsInPage})(${JSON.stringify(USERS)})`);
    assert.deepEqual(page.pageErrors, []);
    for (const key of USERS) {
      const { alone, clash, foeFirst, broken } = results[key];
      assert.ok(alone.ended && alone.damage > 0 && !alone.clash, `${key}: it hits a foe that does not fire back: ${JSON.stringify(alone)}`);
      assert.ok(!alone.firing.Idle, `${key} does not stand idle while it fires: ${JSON.stringify(alone.firing)}`);
      assert.ok(clash.ended && clash.clash > 60, `${key}: the two beams struggle: ${JSON.stringify(clash)}`);
      assert.ok(foeFirst.ended && foeFirst.clash > 60, `${key}: so they do if the foe fires first: ${JSON.stringify(foeFirst)}`);
      for (const used of [alone, clash, foeFirst, broken]) assert.equal(used.left, 0, `${key}: no beam is left behind`);
    }
  } finally {
    server.stop();
    await chrome.close();
  }
});
