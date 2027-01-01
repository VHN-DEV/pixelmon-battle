// Duels in the engine, for the tests of moves a Pokémon has looks of its own for (tests/patches/mewtwo-moves.test.js,
// talonflame-moves.test.js, pikachu-moves.test.js, blastoise-moves.test.js, ...), in headless Chrome (chrome.js). The functions run
// inside a page, sent there as source text:
//
//   await page.evaluate(`(${setUpDuels})(["mewtwo"], ["snorlax", "slowbro"])`);

/** Loads the Pokémon that will fight, and gives the page duel, play and start, the engine, and poolOf(key): what moves a Pokémon can have. */
async function setUpDuels(mons, foes) {
  const engine = (window.engine = await import('/engine.bundle.js')), { INFO } = await import('/shared/roster.js');
  const species = await (await fetch('/adventure/species.json')).json();
  for (const key in species) INFO[key] ||= species[key];
  window.poolOf = (key) => (INFO[key] || species[key]).pool; // (as the builder: a species of both lists has the ranked pool)
  const arena = engine.ARENAS[0].key;
  const team = (name, trainer, mons, moves) => ({ name, trainer, mons, moves: moves || mons.map((key) => INFO[key].defaults), monBoons: mons.map(() => ['ownmoves']), gimmick: null, gimmicks: [], bot: true, level: 3 });
  await Promise.all([engine.loadRankedAssets(engine.battleKeys([team('A', 'red', mons), team('B', 'blue', foes)])), engine.loadTrainers(['red', 'blue']), engine.loadArena(arena)]);
  const assets = await engine.loadRankedAssets([]);

  /** A battle of `form`, holding the moves `ids`, against `foes`; mates: who waits on its bench; chance: what every throw of the dice says. */
  window.duel = (form, ids, { foes = ['slowbro'], mates = [], chance } = {}) => {
    const b = engine.createBattle(assets, 7, [team('A', 'red', [form, ...mates], [[].concat(ids), ...mates.map((key) => INFO[key].defaults)]), team('B', 'blue', foes)], arena);
    while (b.phase !== 'fight') b.step();
    const [user, foe] = b.fighters;
    for (const f of b.fighters) f.pbThink = f.think, (f.think = () => {});
    for (let i = 0; i < 60; i++) b.step();
    for (const dice of chance == null ? [] : [b.rng, b.vrng]) dice.chance = () => chance;
    if (chance != null) Object.assign(b.rng, { range: (from, to) => (from + to) / 2, next: () => (chance ? 0 : 0.999) });
    return { b, user, foe, moves: user.moves };
  };
  /**
   * The two stand `apart` px apart, sound, and the user plays `move` as the engine has it do: to its end, or broken off after `breakAt` ticks.
   * @returns what is left of it on the user, what the target took and has by then, the poses it was played in (aloft: with their frames,
   *   those it was in up in the air), and its pose at the first blow: its frame, and the one it strikes on
   */
  window.play = ({ b, user, foe }, move, { breakAt, apart = 90 } = {}) => {
    Object.assign(foe, { maxHp: 1e5, hp: 1e5, status: null, frozen: 0, confusedT: 0, kvx: 0, kvy: 0, mvx: 0, mvy: 0, x: (b.bounds.minX + b.bounds.maxX) / 2 + (apart - 90) / 2, y: (b.bounds.minY + b.bounds.maxY) / 2 });
    Object.assign(user, { x: foe.x - apart, y: foe.y, kvx: 0, kvy: 0 });
    user.face(0);
    foe.face(Math.PI);
    const own = user.hp, poses = new Set(), aloft = new Set();
    window.start(b, user, foe, move);
    let ticks = 0, struck = null;
    while (user.action && ticks < 500) {
      b.step();
      if (++ticks === breakAt) b.abort(user);
      if (foe.hp < 1e5) struck ||= [user.anim, user.frameIndex(), user.anim_(user.anim).hit];
      if (user.action) poses.add(user.anim);
      if (user.action && user.z > 10) aloft.add(`${user.anim} ${user.frameIndex()}`);
    }
    const state = { alpha: user.alpha ?? 1, sink: user.sink || 0, freezeFrame: user.freezeFrame ?? null, hidden: !!(user.underground || user.ghost), melee: !!user.melee, tilt: user.tilt || 0 };
    const suffers = { status: foe.status?.k || foe.status || null, frozen: foe.frozen > 0, confused: foe.confusedT > 0, trapped: !!(foe.trap31 || foe.trapYTB || foe.rkTrap), taunted: foe.tauntYT > b.tick };
    return { ended: !user.action, state, struck, poses: [...poses], aloft: [...aloft], damage: 1e5 - foe.hp, gained: user.hp - own, ...suffers };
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

/**
 * Every move of `names` once by each of `forms`, and by `breakers` broken off at some ticks too (left: what each leaves).
 * now, then, told: a move's name, type, category, power and cooldown, as the form has it, as the engine does, as the pool says.
 */
function playAll(forms, breakers, names) {
  const { engine, play, duel, poolOf } = window, results = {};
  const numbers = (move) => [move.name, move.type, move.cat, move.power, move.cooldown];
  for (const form of forms) {
    const known = names.map((name) => poolOf(form).find((move) => move.name === name)).filter(Boolean);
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

/** The engine's own version of each move beside `form`'s look of it, with every throw of the dice the same: all bad, then all good. */
function compareLooks(form, names) {
  const { engine, play, duel, poolOf } = window, results = {};
  for (const name of names) {
    const { id } = poolOf(form).find((move) => move.name === name);
    const run = (chance, isOwn) => {
      const set = duel(form, id, { chance }), { b, user, foe } = set;
      user.hp = Math.round(user.maxHp * 0.4);
      const { state, ended, struck, poses, aloft, ...result } = play(set, isOwn ? set.moves[0] : engine.moveObj(id));
      for (let i = 0; i < 500 && name === 'Future Sight'; i++) b.step(); // (it strikes later)
      const screens = Object.keys(b.screens?.[0] || {}).filter((kind) => b.screens[0][kind] > b.tick);
      return { ...result, damage: 1e5 - foe.hp, foe: { ...foe.stages }, user: { ...user.stages }, screens };
    };
    results[name] = [false, true].map((chance) => [run(chance, false), run(chance, true)]);
  }
  return results;
}

/**
 * Move `id` used once by `mon` on `foe`, `apart` px away: how many blows landed, and what they did. chance: whether what has a chance comes
 * about; leaps: px the foe leaps aside at tick `leapsAt`; guards: it guards, shielded: it uses Protect; terrain: what lies on the field.
 */
function useOnce({ mon, id, foe: foeKey = 'slowbro', apart = 120, chance = true, leaps = 0, leapsAt = 48, guards, shielded, terrain, hp = 1e5 }) {
  const { b, user, foe, moves } = window.duel(mon, id, { foes: [foeKey], chance });
  Object.assign(foe, { maxHp: 1e5, hp });
  Object.assign(user, { x: foe.x - apart, y: foe.y });
  if (terrain) (b.rkTerrains ||= []).push({ kind: terrain, x: user.x, y: user.y, r: 400, born: b.tick - 600, until: b.tick + 1e4 });
  const own = b.hit;
  let blows = 0;
  b.hit = function (...a) {
    const dealt = own.apply(this, a);
    if (dealt) blows++;
    return dealt;
  };
  window.start(b, user, foe, moves[0]);
  for (let tick = 0; user.action && tick < 400; tick++) {
    if (tick === leapsAt) foe.y += leaps;
    if (guards) foe.guarding = true;
    if (shielded && tick === 10) window.start(b, foe, user, window.engine.moveObj('weavile:Protect'));
    b.step();
  }
  return { blows, damage: hp - foe.hp, stages: { ...foe.stages }, status: foe.status?.type ?? foe.status ?? null, isToxic: !!foe.toxic };
}

/** What a move leaves on its user once it has ended. */
const CLEAN = { alpha: 1, sink: 0, freezeFrame: null, hidden: false, melee: false, tilt: 0 };

module.exports = { setUpDuels, playAll, compareLooks, useOnce, CLEAN };
