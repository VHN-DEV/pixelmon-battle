// What the header of a battle says (engine patch 72-battle-header), worked out from the battle alone: ENERGY, the move last used and its
// hits. The patch's code is run by itself, without a canvas.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const patches = ['68-lively-hp-bar', '72-battle-header'].map((name) => path.join(__dirname, '../../engine/patches', name, 'prelude.js'));
const { pbHeadEnergy, pbHeadLook, pbHeadName } = vm.runInNewContext(
  `${patches.map((file) => fs.readFileSync(file, 'utf8')).join('\n')}; ({ pbHeadEnergy, pbHeadLook, pbHeadName })`,
);

const MOVES = [
  { name: 'Ember', cooldown: 100 },
  { name: 'Bite', cooldown: 200 },
];
const fighterOf = (side) => ({ side, moves: MOVES, lastUsed: {}, actionSerial: 0 });
const battleOf = (...fighters) => ({ frame: 100, tick: 100, fighters });
const goOn = (battle, frames) => Object.assign(battle, { frame: battle.frame + frames, tick: battle.tick + frames });

test('ENERGY is how far the moves have recharged, all together', () => {
  const fighter = fighterOf(0),
    battle = battleOf(fighter);
  assert.strictEqual(pbHeadEnergy(battle, fighter), 1, 'every move ready');
  fighter.lastUsed.Ember = 100;
  assert.strictEqual(pbHeadEnergy(battle, fighter), 0.5, 'a move just used');
  goOn(battle, 50);
  assert.strictEqual(pbHeadEnergy(battle, fighter), 0.75);
  fighter.lastUsed.Bite = 1e9; // (the engine's mark on a move it may not use again)
  assert.strictEqual(pbHeadEnergy(battle, fighter), 0.25);
  assert.strictEqual(pbHeadEnergy(battle, { moves: [], lastUsed: {} }), 1, 'Ditto before it copies anyone');
});

test('the move shown is its own, not one of the Pokémon out there before it', () => {
  const fighter = fighterOf(0),
    battle = battleOf(fighter),
    before = { move: MOVES[1], t: 60 },
    own = { move: MOVES[0], t: 110 };
  assert.strictEqual(pbHeadLook(battle, fighter, before).used, null);
  goOn(battle, 10);
  assert.strictEqual(pbHeadLook(battle, fighter, own).used, own);
  goOn(battle, 10);
  assert.strictEqual(pbHeadLook(battle, fighter, null).used, own, 'it stays when the engine takes its call away');
});

test('hits are counted from one action to the next', () => {
  const [user, foe] = [fighterOf(0), fighterOf(1)],
    battle = battleOf(user, foe);
  const hitsAfter = (lands) => {
    goOn(battle, 5);
    if (lands) Object.assign(foe, { lastHitBy: user, lastHitAt: battle.tick });
    return pbHeadLook(battle, user, null).hits;
  };
  assert.deepStrictEqual([hitsAfter(false), hitsAfter(true), hitsAfter(true), hitsAfter(false)], [0, 1, 2, 2]);
  user.actionSerial++;
  assert.deepStrictEqual([hitsAfter(false), hitsAfter(true)], [0, 1]);
});

test('names are written as names, nicknames as given', () => {
  const names = ['TORRACAT', 'MR. MIME', "FARFETCH'D", 'PORYGON-Z'].map((name) => pbHeadName({ name }));
  assert.deepStrictEqual(names, ['Torracat', 'Mr. Mime', "Farfetch'd", 'Porygon-Z']);
  assert.strictEqual(pbHeadName({ name: 'PIKACHU', rkNick: 'pika PI' }), 'pika PI');
});
