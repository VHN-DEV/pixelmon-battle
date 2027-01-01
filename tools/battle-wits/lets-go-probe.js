// Measures when every beam and every ball leaves its user, for the computer to know which attacks it can meet with one of its own, and
// whether that is in time (engine/patches/69-battle-wits). Each variant a Pokémon can have, by its pool id, is used once on a foe that
// stands still, in headless Chrome on the engine the dev server serves; so are the own looks of moves (patch 54 and those after it).
// Writes engine/patches/69-battle-wits/lets-go.js. Run it again when a beam or a ball is added or redrawn.
// Run: node tools/battle-wits/lets-go-probe.js   (about a minute)
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../../tests/browser/chrome');
const { startTestServer } = require('../../tests/browser/test-server');

const ROOT = path.join(__dirname, '../..');
const PATCHES = path.join(ROOT, 'engine/patches');
const TABLE = path.join(PATCHES, '69-battle-wits/lets-go.js');
const TABS = 4;
/** An own look is listed when it lets go so many ticks sooner or later than the move it stands for. */
const DIFFERS = 3;
const HEAD = `// When each beam and each ball leaves its user, ticks after the move began, by its pool id; by the number of its species' sprites for a
// look of its own (PB_OWN_LOOKS, patch 54-mewtwo-moves). 0: nothing that can be met in the air, as a ring round its user or a glob in an arc.
// Written by tools/battle-wits/lets-go-probe.js.
`;

const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');

/** The species that have looks of their own: the numbers their sprites' names start with. */
function speciesWithLooks() {
  const files = fs.readdirSync(PATCHES, { recursive: true }).filter((file) => file.endsWith('.js'));
  const code = files.map((file) => fs.readFileSync(path.join(PATCHES, file), 'utf8')).join('\n');
  return [...new Set(['0150', ...[...code.matchAll(/PB_OWN_LOOKS\['(\d{4})'\]/g)].map(([, dex]) => dex)])];
}

/** What is tried: { key: how the table names it, by: who uses it, id, isLook }[]. */
function jobs() {
  const balls = new Function(`${read('engine/patches/69-battle-wits/prelude.js')}\nreturn PB_BALLS;`)();
  const species = [...JSON.parse(read('public/roster.json')), ...Object.values(JSON.parse(read('public/adventure/species.json')))].filter(
    (mon) => mon.pool,
  );
  const regis = new Function(`${read('engine/patches/135-regi-looks/prelude.js')}\nreturn PB_REGI_LOOKS;`)();
  const pools = species.flatMap(({ pool }) => pool.filter(({ power }) => power > 0).map(({ id }) => id));
  const shared = [...new Set([...pools, ...Object.values(regis).flat()])];
  const looks = speciesWithLooks().flatMap((dex) => {
    const mon = species.find((one) => one.dex.startsWith(dex));
    return (mon?.pool || [])
      .filter(({ power }) => power > 0)
      .map(({ id, name }) => ({ key: `${dex}:${name}`, by: mon.key, id, isLook: true }));
  });
  return { balls: [...balls], list: [...shared.map((id) => ({ key: id, by: 'mewtwo', id })), ...looks] };
}

// Runs inside the page (sent as source text): [key, id, ticks or 0, isLook][] of this tab's share of the jobs.
async function probeInPage({ balls, list }, tab, tabs) {
  const MOVES_PER_FIGHTER = 4,
    GAP = 160,
    MAX_TICKS = 200,
    FLIES = 1.5; // (a ball that goes so far in a tick has left)
  const engine = await import('/engine.bundle.js');
  const { INFO } = await import('/shared/roster.js');
  const arena = engine.ARENAS[0].key,
    results = [];
  const wanted = list.filter(({ id }) => {
    const move = engine.moveObj(id);
    return move && (move.beam || balls.includes(move.name));
  });
  const groups = [];
  for (const job of wanted) {
    const open = groups.at(-1);
    if (open?.[0].by === job.by && open[0].isLook === job.isLook && open.length < MOVES_PER_FIGHTER) open.push(job);
    else groups.push([job]);
  }
  const team = (trainer, mon, moves) => ({
    ...{ name: trainer, trainer, mons: [mon], moves: [moves], monBoons: [['ownmoves']] },
    ...{ gimmick: null, gimmicks: [], bot: true, level: 3 },
  });
  for (const group of groups.filter((_, n) => n % tabs === tab)) {
    const teams = [
      team(
        'red',
        group[0].by,
        group.map(({ id }) => id),
      ),
      team('blue', 'slowbro', INFO.slowbro.defaults),
    ];
    await Promise.all([engine.loadRankedAssets(engine.battleKeys(teams)), engine.loadTrainers(['red', 'blue']), engine.loadArena(arena)]);
    const b = engine.createBattle(await engine.loadRankedAssets([]), 5, teams, arena);
    while (b.phase !== 'fight') b.step();
    for (const f of b.fighters) f.think = () => {};
    b.rng.chance = () => true;
    for (let tick = 0; tick < 60; tick++) b.step();
    const [user, foe] = b.fighters,
      x = (b.bounds.minX + b.bounds.maxX) / 2,
      y = (b.bounds.minY + b.bounds.maxY) / 2;
    group.forEach(({ key, id, isLook }, n) => {
      const move = isLook ? user.moves[n] : engine.moveObj(id),
        began = b.tick;
      for (const f of [user, foe]) Object.assign(f, { y, kvx: 0, kvy: 0, status: null, frozen: 0, stagger: 0, maxHp: 1e5, hp: 1e5 });
      Object.assign(foe, { x: x + GAP / 2, types: ['water'] }); // (no move does nothing to it)
      Object.assign(user, { x: x - GAP / 2, rechargeUntil: 0, recoverUntil: 0, lastMove: move });
      user.face(0);
      user.lastUsed[move.name] = began;
      user.actionSerial = (user.actionSerial || 0) + 1;
      user.action = b.pbRunMove(user, move);
      user.actionIsMove = true;
      let ticks = 0,
        last = null;
      while (user.action && b.tick - began < MAX_TICKS && !ticks) {
        b.step();
        const ball = b.threats.findLast((one) => one.owner === user && one.kind === 'proj' && one.t0 >= began && one.obj?.x != null)?.obj,
          hasFlown = ball && last?.ball === ball && Math.hypot(ball.x - last.x, ball.y - last.y) >= FLIES;
        if (hasFlown || b.beams.some((beam) => beam.alive && beam.owner === user && beam.len > 0)) ticks = b.tick - began;
        last = ball && { ball, x: ball.x, y: ball.y };
      }
      results.push([key, id, ticks, !!isLook]);
      b.abort(user);
      for (let tick = 0; tick < 30; tick++) b.step();
    });
  }
  return results;
}

async function main() {
  const server = await startTestServer(),
    chrome = await launchChrome();
  try {
    const work = JSON.stringify(jobs());
    const results = await Promise.all(
      Array.from({ length: TABS }, async (_, tab) => {
        const page = await chrome.newPage();
        await page.goto(`${server.url}/manifest.json`); // any page of the site's origin, so the engine's root paths resolve
        return page.evaluate(`(${probeInPage})(${work}, ${tab}, ${TABS})`);
      }),
    );
    const all = results.flat(),
      table = Object.fromEntries(all.filter(([, , , isLook]) => !isLook).map(([key, , ticks]) => [key, ticks]));
    for (const [key, id, ticks, isLook] of all)
      if (isLook && (!ticks !== !table[id] || Math.abs(ticks - table[id]) > DIFFERS)) table[key] = ticks;
    const lines = Object.keys(table)
      .sort()
      .map((key) => `  ${JSON.stringify(key).replace(/^"(.*)"$/, key.includes("'") ? '$&' : "'$1'")}: ${table[key]},`);
    fs.writeFileSync(TABLE, `${HEAD}const PB_LETS_GO = {\n${lines.join('\n')}\n};\n`);
    console.log(`${lines.length} written to ${path.relative(ROOT, TABLE)}`);
  } finally {
    await chrome.close();
    server.stop();
  }
}

main();
