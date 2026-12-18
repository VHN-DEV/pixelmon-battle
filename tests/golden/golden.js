// The engine's golden runs (docs/restructure-plan.md, check 4.3): play every scenario of scenarios.js in headless Chrome, on the
// engine the dev server serves, and fold the engine's own stateHash (frame, tick, every mon's HP, x, y, fainted) after every tick.
// Any change that keeps the engine's behaviour gives back exactly the recorded checkpoints.
//
// Record the baseline (plays everything twice and refuses to write if the two runs differ):  node tests/golden/golden.js --record
// Check against it:  npm test   (tests/golden/golden.test.js)
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');
const { SCENARIOS } = require('./scenarios');

const BASELINE_FILE = path.join(__dirname, 'baseline.json');
const LIMITS = {
  maxTicks: 60 * 60 * 15, // 15 minutes of game time: a battle still going then is recorded as unfinished
  ticksPerCheckpoint: 60, // one checkpoint per second of game time
  botLevel: 3,
};

// Runs inside the page (sent as source text): plays one scenario to its end and returns its checkpoints.
async function playScenarioInPage(scenario, limits) {
  const engine = await import('/engine.bundle.js');
  const roster = await import('/shared/roster.js');
  const teams = scenario.teams.map((team, index) => {
    const unknown = team.mons.filter((key) => !roster.INFO[key]);
    if (unknown.length) throw new Error(`${scenario.name}: unknown species ${unknown.join(', ')}`);
    // the shape src/offline/js/main.js gives a bot's team
    return {
      name: `Bot ${index}`,
      trainer: team.trainer,
      mons: team.mons,
      moves: team.mons.map((key) => roster.legalMoves(key, [])),
      monBoons: team.mons.map(() => []),
      gimmick: null,
      gimmicks: (team.stones || []).map(({ mon, form }) => ({ kind: 'mega', mon, ...(form ? { form } : {}) })),
      bot: true,
      level: limits.botLevel,
      ...team.place,
    };
  });
  await Promise.all([
    engine.loadRankedAssets(engine.battleKeys(teams)),
    engine.loadTrainers(teams.map((team) => team.trainer)),
    engine.loadArena(scenario.arena),
  ]);
  const battle = engine.createBattle(await engine.loadRankedAssets([]), scenario.seed, teams, scenario.arena);

  const checkpoints = [];
  let windowHash = 0;
  let tick = 0;
  while (!battle.done && tick < limits.maxTicks) {
    engine.stepRanked(battle, []);
    windowHash = Math.imul(windowHash ^ engine.stateHash(battle), 2654435761) >>> 0;
    if (++tick % limits.ticksPerCheckpoint === 0) {
      checkpoints.push(windowHash);
      windowHash = 0;
    }
  }
  checkpoints.push(windowHash);
  return { ticks: tick, finished: !!battle.done, winnerSide: engine.winnerSide(battle), checkpoints };
}

/**
 * Plays every scenario, each in a fresh tab (a fresh copy of the engine's module state).
 * @returns {Promise<Record<string, { ticks: number, finished: boolean, winnerSide: number, checkpoints: number[], pageErrors: string[] }>>}
 */
async function runGolden({ log = () => {} } = {}) {
  const server = await startTestServer();
  const chrome = await launchChrome();
  const results = {};
  try {
    for (const scenario of SCENARIOS) {
      const startedAt = Date.now();
      const page = await chrome.newPage();
      await page.goto(`${server.url}/manifest.json`); // any page of the site's origin, so the engine's root paths resolve
      const result = await page.evaluate(`(${playScenarioInPage})(${JSON.stringify(scenario)}, ${JSON.stringify(LIMITS)})`);
      results[scenario.name] = { ...result, pageErrors: page.pageErrors };
      await page.close();
      log(
        `${scenario.name}: ${result.ticks} ticks, ${result.finished ? `side ${result.winnerSide} won` : 'unfinished'} (${((Date.now() - startedAt) / 1000).toFixed(1)} s)`,
      );
    }
  } finally {
    await chrome.close();
    server.stop();
  }
  return results;
}

const readBaseline = () => JSON.parse(fs.readFileSync(BASELINE_FILE, 'utf8'));

async function recordBaseline() {
  const first = await runGolden({ log: (line) => console.log(`run 1 · ${line}`) });
  const second = await runGolden({ log: (line) => console.log(`run 2 · ${line}`) });
  if (JSON.stringify(first) !== JSON.stringify(second))
    throw new Error('the two runs differ: the engine is not deterministic here, nothing recorded');
  const errors = Object.entries(first).filter(([, result]) => result.pageErrors.length);
  if (errors.length)
    throw new Error(`page errors, nothing recorded:\n${errors.map(([name, r]) => `${name}: ${r.pageErrors.join('\n')}`).join('\n')}`);
  const commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
  fs.writeFileSync(BASELINE_FILE, `${JSON.stringify({ recordedAt: commit, limits: LIMITS, results: first }, null, 1)}\n`);
  console.log(`recorded ${Object.keys(first).length} scenarios at ${commit} → ${path.relative(process.cwd(), BASELINE_FILE)}`);
}

if (require.main === module && process.argv.includes('--record')) {
  recordBaseline().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}

module.exports = { runGolden, readBaseline, LIMITS };
