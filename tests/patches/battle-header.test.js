// What the header of a battle says (engine patch 72-battle-header), worked out from the battle alone: ENERGY, the move last used and its
// hits, the time left. The patch's code is run by itself, without a canvas.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// The engine's own rule: from sdFrame on hits land harder, four times as hard at the end.
const hitsAt = ({ frame, rk }) => (frame < rk.sdFrame ? 1 : 1 + 3 * Math.min(1, (frame - rk.sdFrame) / (rk.limitFrame - rk.sdFrame)));

const patches = ['68-lively-hp-bar', '72-battle-header'].map((name) => path.join(__dirname, '../../engine/patches', name, 'prelude.js'));
const { pbHeadClock, pbHeadEnergy, pbHeadLook, pbHeadName } = vm.runInNewContext(
  `${patches.map((file) => fs.readFileSync(file, 'utf8')).join('\n')}; ({ pbHeadClock, pbHeadEnergy, pbHeadLook, pbHeadName })`,
  { UGa: hitsAt },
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
  const names = ['TORRACAT', 'MR. MIME', "FARFETCH'D", 'PORYGON-Z', 'HO-OH', 'KOMMO-O'].map((name) => pbHeadName({ name }));
  assert.deepStrictEqual(names, ['Torracat', 'Mr. Mime', "Farfetch'd", 'Porygon-Z', 'Ho-Oh', 'Kommo-o']);
  assert.strictEqual(pbHeadName({ name: 'PIKACHU', rkNick: 'pika PI' }), 'pika PI');
});

test('the clock counts down, and tells how much harder hits land and when the end is near', () => {
  const battle = { frame: 0, fightStart: 112, koFrame: null, over: false, rk: { limitFrame: 112 + 240 * 60, sdFrame: 112 + 180 * 60 } };
  const at = (secondsIn) => {
    const { text, hits, stage } = pbHeadClock({ ...battle, frame: 112 + secondsIn * 60 });
    return [text, +hits.toFixed(2), stage];
  };
  assert.deepStrictEqual(at(-1), ['4:00', 1, 'calm'], 'before the fight');
  assert.deepStrictEqual(at(0.5), ['4:00', 1, 'calm']);
  assert.deepStrictEqual(at(90), ['2:30', 1, 'calm']);
  assert.deepStrictEqual(at(180), ['1:00', 1, 'calm']);
  assert.deepStrictEqual(at(190), ['0:50', 1.5, 'rising']);
  assert.deepStrictEqual(at(231), ['0:09', 3.55, 'last']);
  assert.deepStrictEqual(at(250), ['0:00', 4, 'last']);
  const thrown = { ...battle, frame: 600, fightStart: 1e9, pbSendOut: { fightStart: 112 } };
  assert.strictEqual(pbHeadClock(thrown).text, '4:00', 'while the balls are thrown');
  const won = { ...battle, frame: 112 + 100 * 60, over: true, koFrame: 112 + 60 * 60 };
  assert.strictEqual(pbHeadClock(won).text, '3:00', 'it stands still once the battle is won');
});
