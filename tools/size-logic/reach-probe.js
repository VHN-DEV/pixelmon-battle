// Finds the attacks a giant should not use from further than usual: engine patch 38-size-logic lets a big Pokémon reach further, but
// the animation of some attacks covers a set distance and would strike short of the foe. Every attack of the Pokémon drawn taller than
// GIANT_PX, used by the biggest that has it, is tried on a usual-sized foe from near the end of its range (in headless Chrome, on the
// engine the dev server serves). Prints those that mostly miss there but not at the engine's own range, and are not in PB_FIXED_REACH
// yet: add them there (engine/patches/38-size-logic/moves.js). An attack may miss by chance, so one can be printed that did not need it.
// Run: node tools/size-logic/reach-probe.js [species key ...]   (default: every giant, about two minutes)
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { launchChrome } = require('../../tests/browser/chrome');
const { startTestServer } = require('../../tests/browser/test-server');

const ROOT = path.join(__dirname, '../..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
/** From this drawn height, px, a Pokémon's range grows enough for an attack to fall short. */
const GIANT_PX = 60;
/** How many browsers share the work. */
const BROWSERS = 6;

/** Which giant tries which attacks: [species key, pool ids][]. */
function attacksByGiant(onlyKeys) {
  const { pbHeightPx, pbDrawnMetres, PB_FIXED_REACH } = vm.runInNewContext(
    ['02-mon-size/heights.js', '02-mon-size/prelude.js', '38-size-logic/moves.js']
      .map((file) => read(`engine/patches/${file}`))
      .join('\n') + '; ({ pbHeightPx, pbDrawnMetres, PB_FIXED_REACH })',
  );
  const heightOf = (mon) => pbHeightPx(pbDrawnMetres(mon.dex));
  const species = [...JSON.parse(read('public/roster.json')), ...Object.values(JSON.parse(read('public/adventure/species.json')))];
  const giants = species
    .filter((mon) => mon.pool && !mon.skinOf && (onlyKeys.length ? onlyKeys.includes(mon.key) : heightOf(mon) >= GIANT_PX))
    .sort((a, b) => heightOf(b) - heightOf(a));
  const tried = new Set(PB_FIXED_REACH);
  return giants
    .map(({ key, pool }) => [key, pool.filter(({ id, power }) => power > 0 && !tried.has(id) && tried.add(id)).map(({ id }) => id)])
    .filter(([, ids]) => ids.length);
}

// Runs inside the page (sent as source text): the attacks of `jobs` that fall short.
async function probeInPage(jobs) {
  const MOVES_PER_FIGHTER = 4,
    SHARE_OF_RANGE = 0.95,
    TRIES = 2,
    MAX_TICKS = 420;
  const engine = await import('/engine.bundle.js');
  const roster = await import('/shared/roster.js');
  const adventure = await (await fetch('/adventure/species.json')).json();
  for (const key in adventure) roster.INFO[key] ||= adventure[key];
  const team = (trainer, mon, moves) => ({
    name: trainer,
    trainer,
    mons: [mon],
    moves: [moves],
    monBoons: [['ownmoves']],
    gimmick: null,
    gimmicks: [],
    bot: true,
    level: 3,
  });
  const arena = engine.ARENAS[0].key,
    missed = [];
  for (const [giant, ids] of jobs) {
    for (let from = 0; from < ids.length; from += MOVES_PER_FIGHTER) {
      const part = ids.slice(from, from + MOVES_PER_FIGHTER);
      const teams = [team('red', giant, part), team('blue', 'lucario', roster.INFO.lucario.defaults)];
      await Promise.all([engine.loadRankedAssets(engine.battleKeys(teams)), engine.loadTrainers(['red', 'blue']), engine.loadArena(arena)]);
      const battle = engine.createBattle(await engine.loadRankedAssets([]), 11, teams, arena);
      while (battle.phase !== 'fight') battle.step();
      for (const fighter of battle.fighters) fighter.think = () => {};
      battle.rng.chance = () => true; // an accuracy roll (Thunder's 70%) is always won: only the distance decides
      for (let tick = 0; tick < 60 || (tick < 600 && battle.teams.some((side) => side.ctl)); tick++) battle.step();
      const [user, foe] = battle.fighters,
        { minX, maxX, minY, maxY } = battle.bounds;
      const hits = (move, [near, far]) => {
        for (const fighter of [user, foe]) {
          battle.abort?.(fighter);
          Object.assign(fighter, { hp: fighter.maxHp, hpShown: fighter.maxHp, status: null, frozen: 0, stagger: 0, hidden: false });
          Object.assign(fighter, { kvx: 0, kvy: 0, mvx: 0, mvy: 0, z: 0, vz: 0 });
          for (const stat in fighter.stages) fighter.stages[stat] = 0;
        }
        foe.types = ['water']; // (no move does nothing to it)
        user.rechargeUntil = user.recoverUntil = 0;
        const gap = Math.min(maxX - minX - 20, near + (far - near) * SHARE_OF_RANGE);
        user.x = (minX + maxX - gap) / 2;
        foe.x = (minX + maxX + gap) / 2;
        user.y = foe.y = (minY + maxY) / 2 + 30;
        user.face(0);
        user.lastMove = move;
        user.lastUsed[move.name] = battle.tick;
        user.actionSerial = (user.actionSerial || 0) + 1;
        user.action = battle.pbRunMove(user, move);
        user.actionIsMove = true;
        const isHit = () => foe.hp < foe.maxHp - 0.5;
        for (let tick = 0; tick < MAX_TICKS && user.action && !isHit(); tick++) battle.step();
        for (let tick = 0; tick < 20 && !isHit(); tick++) battle.step(); // (a shot still on its way)
        return isHit();
      };
      /** Whether it hits at least twice in three times from there. */
      const reaches = (move, range) => {
        const first = hits(move, range),
          second = hits(move, range);
        return first === second ? first : hits(move, range);
      };
      for (const move of user.moves) {
        if (!move.pbPlain || reaches(move, move.range) || !reaches(move, move.pbPlain.range)) continue;
        missed.push(`${part.find((id) => id.endsWith(`:${move.name}`)) || move.name}   (${giant})`);
      }
    }
  }
  return missed;
}

/** Runs the probe in a browser of its own. */
async function probe(url, jobs) {
  const chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(`${url}/manifest.json`); // any page of the site's origin, so the engine's root paths resolve
    return await page.evaluate(`(${probeInPage})(${JSON.stringify(jobs)})`);
  } finally {
    await chrome.close();
  }
}

async function main() {
  const shares = Array.from({ length: BROWSERS }, () => ({ size: 0, jobs: [] }));
  for (const job of attacksByGiant(process.argv.slice(2)).sort((a, b) => b[1].length - a[1].length)) {
    const share = shares.reduce((least, one) => (one.size < least.size ? one : least));
    share.size += job[1].length + 2; // (2: loading its battle)
    share.jobs.push(job);
  }
  const server = await startTestServer();
  try {
    const busy = shares.filter(({ jobs }) => jobs.length);
    const missed = (await Promise.all(busy.map(({ jobs }) => probe(server.url, jobs)))).flat();
    const count = busy.flatMap(({ jobs }) => jobs).reduce((sum, [, ids]) => sum + ids.length, 0);
    console.log(`${count} attacks tried, ${missed.length} fall short`, ...missed.map((line) => `\n  ${line}`));
  } finally {
    server.stop();
  }
}

main();
