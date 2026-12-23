// Mewtwo's moves (engine patch 54-mewtwo-moves) in the engine, in headless Chrome: its own looks of the moves it shares with others hit
// as hard and do the same as the engine's, on every Mewtwo and on nobody else; its new moves do what they say; and all of them end and
// leave Mewtwo as it was, also when they are broken off midway.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

/** The moves it has a look of its own for. */
const LOOKS = [
  'Shadow Ball', 'Psychic', 'Psystrike', 'Psycho Cut', 'Expanding Force', 'Psyshock', 'Future Sight', 'Thunder', 'Shock Wave',
  'Thunder Punch', 'Fire Punch', 'Ice Punch', 'Drain Punch', 'Dynamic Punch', 'Iron Tail', 'Zen Headbutt',
  'Barrier', 'Reflect', 'Light Screen', 'Recover', 'Calm Mind',
];
const NEW_MOVES = ['Psywave', 'Teleport', 'Disable'];
/** Those that land one blow up close. */
const BLOWS = ['Thunder Punch', 'Fire Punch', 'Ice Punch', 'Drain Punch', 'Iron Tail', 'Zen Headbutt'];
const FORMS = ['mewtwo', 'mewtwoshadow', 'mewtwoarmored', 'mewtwocloak', 'mewtwomegax', 'mewtwomegay', 'mewtwomegaxshadow', 'mewtwomegayshadow'];

// Runs inside the page (sent as source text).
async function setUpPage(forms) {
  const engine = (window.engine = await import('/engine.bundle.js')), roster = await import('/shared/roster.js');
  const species = (window.species = await (await fetch('/adventure/species.json')).json());
  for (const key in species) roster.INFO[key] ||= species[key];
  const arena = (window.arena = engine.ARENAS[0].key);
  const team = (name, trainer, mons, moves) => ({ name, trainer, mons, moves: moves || mons.map((key) => roster.INFO[key].defaults), monBoons: mons.map(() => ['ownmoves']), gimmick: null, gimmicks: [], bot: true, level: 3 });
  const everyone = [team('A', 'red', [...forms, 'espeon']), team('B', 'blue', ['snorlax', 'umbreon', 'slowbro'])];
  await Promise.all([engine.loadRankedAssets(engine.battleKeys(everyone)), engine.loadTrainers(['red', 'blue']), engine.loadArena(arena)]);
  const assets = await engine.loadRankedAssets([]);

  /** A battle of `form`, holding the moves `ids`, against `foes`; chance: what every throw of the dice says. */
  window.duel = (form, ids, { foes = ['slowbro'], chance } = {}) => {
    const b = engine.createBattle(assets, 7, [team('A', 'red', [form], [[].concat(ids)]), team('B', 'blue', foes)], arena);
    while (b.phase !== 'fight') b.step();
    const [user, foe] = b.fighters;
    for (const f of b.fighters) f.pbThink = f.think, (f.think = () => {});
    for (let i = 0; i < 60; i++) b.step();
    for (const dice of chance == null ? [] : [b.rng, b.vrng]) dice.chance = () => chance;
    if (chance != null) Object.assign(b.rng, { range: (from, to) => (from + to) / 2, next: () => (chance ? 0 : 0.999) });
    return { b, user, foe, moves: user.moves };
  };
  /**
   * The two stand 90 px apart, sound, and the user plays `move` as the engine has it do: to its end, or broken off after `breakAt` ticks.
   * @returns what is left of it on the user, what the target took and has by then, and the user's pose at the first blow: its frame, and the one it strikes on
   */
  window.play = ({ b, user, foe }, move, { breakAt } = {}) => {
    Object.assign(foe, { maxHp: 1e5, hp: 1e5, status: null, frozen: 0, confusedT: 0, kvx: 0, kvy: 0, x: (b.bounds.minX + b.bounds.maxX) / 2, y: (b.bounds.minY + b.bounds.maxY) / 2 });
    Object.assign(user, { x: foe.x - 90, y: foe.y, kvx: 0, kvy: 0 });
    user.face(0);
    foe.face(Math.PI);
    const own = user.hp;
    window.start(b, user, foe, move);
    let ticks = 0, struck = null;
    while (user.action && ticks < 500) {
      b.step();
      if (++ticks === breakAt) b.abort(user);
      if (foe.hp < 1e5) struck ||= [user.anim, user.frameIndex(), user.anim_(user.anim).hit];
    }
    const state = { alpha: user.alpha ?? 1, sink: user.sink || 0, freezeFrame: user.freezeFrame ?? null, hidden: !!(user.underground || user.ghost), melee: !!user.melee, tilt: user.tilt || 0 };
    return { ended: !user.action, state, struck, damage: 1e5 - foe.hp, gained: user.hp - own, status: foe.status?.k || foe.status || null, frozen: foe.frozen > 0, confused: foe.confusedT > 0 };
  };
  /** `user` starts `move`. */
  window.start = (b, user, foe, move) => {
    user.lastMove = move;
    user.lastUsed[move.name] = b.tick;
    user.actionSerial = (user.actionSerial || 0) + 1;
    user.action = move.run(b, user, foe, move);
    user.actionIsMove = true;
  };
}

// Runs inside the page: every look and every new move once by each form, and by `breakers` broken off at some ticks too.
function playAllInPage(forms, breakers, names) {
  const { species, engine, play, duel } = window, results = {};
  const numbers = (move) => [move.name, move.type, move.cat, move.power, move.cooldown];
  for (const form of forms) {
    const known = names.map((name) => species[form].pool.find((move) => move.name === name)).filter(Boolean);
    results[form] = { missing: names.filter((name) => !known.some((move) => move.name === name)), moves: {} };
    for (let from = 0; from < known.length; from += 4) {
      const set = duel(form, known.slice(from, from + 4).map(({ id }) => id), { chance: true }); // (Thunder may miss)
      set.moves.forEach((move, n) => {
        const { id, name, type, cat, power, cd } = known[from + n];
        const whole = play(set, move), left = [];
        for (let i = 0; i < 40; i++) set.b.step();
        for (const breakAt of breakers.includes(form) ? [8, 24, 38, 56] : []) {
          left.push(play(set, move, { breakAt }).state);
          for (let i = 0; i < 20; i++) set.b.step();
        }
        results[form].moves[name] = { ...whole, left, own: !!move.pbOwnSize, now: numbers(move), then: numbers(engine.moveObj(id)), told: [name, type, cat, power, cd] };
      });
    }
  }
  return results;
}

// Runs inside the page: the engine's own version of each move beside Mewtwo's look of it, with every throw of the dice the same.
function compareInPage(names) {
  const { species, engine, play, duel } = window, results = {};
  for (const name of names) {
    const { id } = species.mewtwo.pool.find((move) => move.name === name);
    const run = (chance, isOwn) => {
      const set = duel('mewtwo', id, { chance }), { b, user, foe } = set;
      user.hp = Math.round(user.maxHp * 0.4);
      const { state, ended, struck, ...result } = play(set, isOwn ? set.moves[0] : engine.moveObj(id));
      for (let i = 0; i < 500 && name === 'Future Sight'; i++) b.step(); // (it strikes later)
      const screens = Object.keys(b.screens?.[0] || {}).filter((kind) => b.screens[0][kind] > b.tick);
      return { ...result, damage: 1e5 - foe.hp, foe: { ...foe.stages }, user: { ...user.stages }, screens };
    };
    results[name] = [false, true].map((chance) => [run(chance, false), run(chance, true)]);
  }
  return results;
}

// Runs inside the page: the three new moves' own rules.
function newMovesInPage() {
  const { engine, play, duel, start } = window, id = (name) => `pbMewtwoMoves:${name}`;
  const psywave = ['snorlax', 'snorlax', 'umbreon'].map((foe, n) => {
    const set = duel('mewtwo', id('Psywave'), { foes: [foe] });
    set.b.rng.range = (from, to) => (n ? to : from);
    return +(play(set, set.moves[0]).damage / 1e5).toFixed(2);
  });

  // Teleport, to a target in the middle of the arena and to one in each corner; the target strikes at it all the while
  const teleport = [[0.5, 0.5], [0, 0], [1, 0], [0, 1], [1, 1]].map(([u, v]) => {
    const { b, user, foe, moves } = duel('mewtwo', id('Teleport')), { minX, maxX, minY, maxY } = b.bounds;
    Object.assign(foe, { x: minX + (maxX - minX) * u, y: minY + (maxY - minY) * v });
    start(b, user, foe, moves[0]);
    let away = 0, hurt = 0;
    while (user.action) {
      b.step();
      if (!user.underground) continue;
      const hp = user.hp;
      b.hit(foe, user, foe.moves[0], { frac: 1 });
      away++;
      hurt += hp - user.hp;
    }
    const isInside = user.x >= minX && user.x <= maxX && user.y >= minY && user.y <= maxY, side = Math.atan2(user.y - foe.y, user.x - foe.x);
    return { away, hurt, isInside, gap: Math.round(Math.hypot(user.x - foe.x, user.y - foe.y) - user.radius - foe.radius), behind: +Math.cos(side - foe.ang).toFixed(1) };
  });

  // Disable: the foe fights on for 8 s without the move it used last, and has it back after them
  const { b, user, foe, moves } = duel('mewtwo', id('Disable')), taken = foe.moves[0].name;
  foe.lastMove = foe.moves[0];
  start(b, user, foe, moves[0]);
  while (user.action) b.step();
  const { name, until } = foe.pbDisabled, uses = { during: 0, others: 0, after: 0 };
  foe.think = foe.pbThink;
  let last = null;
  for (let i = 0; i < 3600 && !uses.after; i++) {
    user.maxHp = user.hp = 1e5;
    engine.stepRanked(b, []); // (as a battle runs: it drops a planned move that has been locked)
    if (!foe.action || !foe.actionIsMove || foe.actionSerial === last) continue;
    last = foe.actionSerial;
    uses[foe.lastMove.name !== taken ? 'others' : b.tick < until ? 'during' : 'after']++;
  }
  const idle = duel('mewtwo', id('Disable'));
  idle.foe.lastMove = null;
  play(idle, idle.moves[0]);
  // ... and it is free of it once it has been called back
  const team = duel('mewtwo', id('Disable'), { foes: ['snorlax', 'slowbro'] }), held = team.foe;
  held.lastMove = held.moves[0];
  play(team, team.moves[0]);
  const before = !!held.pbDisabled;
  for (const t of [...team.b.teams, ...(team.b.rk?.sides || [])]) t.lastSwitch = t.enteredAt = 1e12; // (no switching of its own)
  start(team.b, team.user, held, engine.moveObj('pbLugiaMoves:Whirlwind'));
  for (let i = 0; i < 260; i++) engine.stepRanked(team.b, []);
  const now = team.b.fighters[1];
  return { psywave, teleport, disable: { name, taken, uses, idle: !!idle.foe.pbDisabled, calledBack: [before, now.name, !!now.pbDisabled] } };
}

const CLEAN = { alpha: 1, sink: 0, freezeFrame: null, hidden: false, melee: false, tilt: 0 };

test("Mewtwo's moves", { timeout: 600000 }, async (t) => {
  const server = await startTestServer(), chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpPage})(${JSON.stringify(FORMS)})`);

    await t.test('every Mewtwo plays each of them to its end, and is as before', async () => {
      const played = await page.evaluate(`(${playAllInPage})(${JSON.stringify(FORMS)}, ["mewtwo", "mewtwomegay"], ${JSON.stringify([...LOOKS, ...NEW_MOVES])})`);
      for (const [form, { missing, moves }] of Object.entries(played)) {
        assert.deepEqual(missing, [], `${form} can learn them all`);
        for (const [name, { ended, state, left, own, now, then, told, damage, struck }] of Object.entries(moves)) {
          assert.ok(ended, `${form}: ${name} ends`);
          assert.deepEqual(state, CLEAN, `${form}: ${name} leaves it as it was`);
          for (const broken of left) assert.deepEqual(broken, CLEAN, `${form}: ${name}, broken off, leaves it as it was`);
          assert.ok(own, `${form}: ${name} has the look of its own`);
          assert.deepEqual(now, then, `${form}: ${name} keeps its type, category, power and cooldown`);
          assert.deepEqual(told, now, `${form}: the pool tells what ${name} is`);
          if (now[3] > 0 && name !== 'Future Sight') assert.ok(damage > 0, `${form}: ${name} deals damage`);
          // (these have none of the sheets' poses)
          if (BLOWS.includes(name) && ['mewtwoarmored', 'mewtwocloak'].includes(form)) assert.equal(struck[1], struck[2], `${form}: ${name} lands as its ${struck[0]} strikes`);
        }
      }
    });

    await t.test("its looks hit as hard as the engine's own, and do the same", async () => {
      const compared = await page.evaluate(`(${compareInPage})(${JSON.stringify(LOOKS)})`);
      for (const [name, throws] of Object.entries(compared))
        throws.forEach(([engine, own], isLucky) => {
          const { damage, gained, ...effects } = engine, { damage: ownDamage, gained: ownGained, ...ownEffects } = own, what = `${name}${isLucky ? ' at its luckiest' : ''}`;
          // (4 HP: each of its many small blows is rounded; the engine has two versions of Thunder Punch, 10% apart: Mewtwo's lies between)
          assert.ok(Math.abs(damage - ownDamage) <= Math.max(4, damage * (name === 'Thunder Punch' ? 0.06 : 0.02)), `${what}: ${ownDamage} of ${damage}`);
          assert.ok(Math.abs(gained - ownGained) <= 2, `${what}: heals ${ownGained} of ${gained}`);
          assert.deepEqual(ownEffects, effects, what);
        });
    });

    await t.test('others keep the look they had', async () => {
      assert.equal(await page.evaluate(`!!window.duel('espeon', 'espeon:Shadow Ball').moves[0].pbOwnSize`), false);
    });

    await t.test('Psywave, Teleport and Disable', async () => {
      const { psywave, teleport, disable } = await page.evaluate(`(${newMovesInPage})()`);
      assert.deepEqual(psywave, [0.09, 0.27, 0], 'its weakest, its strongest, and against the Dark type');
      for (const { away, hurt, isInside, gap } of teleport) {
        assert.ok(away >= 14 && hurt === 0, `out of reach on the way: ${away} ticks, ${hurt} HP lost`);
        assert.ok(isInside, 'comes back inside the arena');
        assert.ok(gap > 0 && gap < 60, `beside the target: ${gap}`);
      }
      assert.equal(teleport[0].behind, -1, 'behind its back');
      assert.equal(disable.name, disable.taken);
      assert.equal(disable.uses.during, 0, 'the target does without the move for 8 s');
      assert.ok(disable.uses.others > 0, '... and uses its others');
      assert.ok(disable.uses.after > 0, '... and then has it back');
      assert.equal(disable.idle, false, 'no last move, nothing to disable');
      assert.deepEqual(disable.calledBack, [true, 'SLOWBRO', false], 'the one that comes in for it is free of it');
    });

    assert.deepEqual(page.pageErrors, []);
  } finally {
    server.stop();
    await chrome.close();
  }
});
