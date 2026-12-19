// Who wins a Free-for-all (engine/patches/32-ffa-winner/edits.js): the engine's own end of one, taken out of the bundle and patched.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '../..');
const bundle = fs.readFileSync(path.join(ROOT, 'engine/pb-ranked/engine.bundle.js'), 'utf8');
const start = bundle.indexOf('function hGa(');
const source = require('../../engine/patches/32-ffa-winner/edits').reduce(
  (text, { find, replace }) => text.replace(find, () => replace),
  bundle.slice(start, bundle.indexOf('function u_t(', start)),
);
const endFfa = new Function(`const Dw1 = { standing: 5, last: 25, second: 10 }; ${source}; return hGa;`)();

/** Ends a Free-for-all. @param {number[][]} hp each trainer's Pokémon, HP left (the first is out) @param {number[]} out who is out, in order */
function end(hp, { pts, out, winner }) {
  const teams = hp.map((mons, royale) => ({ royale, fi: royale, mons: mons.map((left) => ({ side: royale, hp: left, maxHp: 100, fainted: left <= 0, hidden: false })) }));
  const battle = { fighters: teams.map((team) => team.mons[0]) };
  const royale = { pts, out, winner, kos: hp.map(() => 0) };
  endFfa(battle, royale, teams);
  return { side: battle.winner?.side, mon: battle.winner, places: royale.places, teams };
}

test('the last one standing wins, whoever has the most points', () => {
  const { side, places } = end([[0, 0], [0, 0], [60, 0], [0, 0]], { pts: [378, 246, 216, 415], out: [0, 1, 3], winner: 2 });
  assert.equal(side, 2);
  assert.deepEqual(places, [2, 3, 0, 1], 'the others by points');
});

test('it wins too between two Pokémon: one just fell, the next is not out yet', () => {
  const { side, mon, teams } = end([[0, 80], [0, 0], [0, 0], [0, 0]], { pts: [10, 500, 20, 30], out: [1, 2, 3], winner: 0 });
  assert.equal(side, 0);
  assert.equal(mon, teams[0].mons[1]);
});

test('the last two falling together still leaves a winner: the one that fell last', () => {
  assert.equal(end([[0], [0], [0], [0]], { pts: [10, 500, 20, 30], out: [1, 2, 3, 0], winner: 0 }).side, 0);
});

test('time up: the one the engine names by the HP left wins', () => {
  assert.equal(end([[30], [90], [0], [50]], { pts: [900, 0, 0, 0], out: [2, 0, 3], winner: 1 }).side, 1);
});
