// A Custom battle's make-up (src/offline/js/custom-battle.js) and its seats in the engine (engine/patches/46-uneven-sides): however
// the settings are pressed there are two to four teams with a foe among them, and every seat of the battle is taken once.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const rules = import(pathToFileURL(path.join(__dirname, '../../src/offline/js/custom-battle.js')).href);
const prelude = fs.readFileSync(path.join(__dirname, '../../engine/patches/46-uneven-sides/prelude.js'), 'utf8');
const { pbFillSeats } = new Function(`${prelude}; return { pbFillSeats };`)();

const LINEUPS = [
  [0, 1],
  [0, 2],
  [0, 3],
  [1, 1],
  [1, 2],
  [2, 1],
].map(([allies, foes]) => ({ allies, foes }));

test('each setting is kept as pressed, and the others give way to four teams', async () => {
  const { MAX_TEAMS, withTeams, withAllies, withFoes } = await rules;
  const allowed = (lineup) => LINEUPS.some((l) => l.allies === lineup.allies && l.foes === lineup.foes);
  for (const from of LINEUPS) {
    for (let teams = 2; teams <= MAX_TEAMS; teams++) {
      const to = withTeams(from, teams);
      assert.ok(allowed(to) && 1 + to.allies + to.foes === teams, `${JSON.stringify(from)}, ${teams} teams`);
    }
    for (let allies = 0; allies <= MAX_TEAMS - 2; allies++)
      assert.ok(allowed(withAllies(from, allies)) && withAllies(from, allies).allies === allies);
    for (let foes = 1; foes < MAX_TEAMS; foes++) assert.ok(allowed(withFoes(from, foes)) && withFoes(from, foes).foes === foes);
  }
});

test('every seat up to the last one is taken once, the empty ones by ghosts', async () => {
  const { seatOfBot } = await rules;
  for (const lineup of LINEUPS.filter((l) => l.allies + l.foes > 1)) {
    const bots = Array.from({ length: lineup.allies + lineup.foes }, (_, bot) => ({ mons: ['pikachu'], ...seatOfBot(lineup, bot) }));
    const teams = [{ mons: ['pikachu'], side: 0, slots: [0] }, ...bots],
      seated = pbFillSeats(teams);
    const seats = seated.map((t) => t.slots[0] * 2 + t.side).sort((a, b) => a - b),
      what = `${1 + lineup.allies} against ${lineup.foes}`;
    assert.deepStrictEqual(
      seats,
      Array.from({ length: Math.max(1 + lineup.allies, lineup.foes) * 2 }, (_, i) => i),
      what,
    );
    assert.strictEqual(seated.filter((t) => t.side === 1 && !t.ghost).length, lineup.foes, what);
    assert.strictEqual(seated.filter((t) => !t.ghost).length, teams.length, what);
  }
});
