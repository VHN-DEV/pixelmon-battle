// The default-move rule of tools/species/set-defaults.js, on a made-up pool: anime moves come first and missing ones are
// skipped, Hyper Beam is left to Normal types, and a set takes its best own-type move and its signature move, with at most
// two moves of a type.
const test = require('node:test');
const assert = require('node:assert');
const { pickDefaults, moveRarity } = require('../../tools/species/set-defaults.js');

const move = (name, type, power, cd, cat = 'spec') => ({ id: `x:${name}`, name, type, cat, power, cd });
const POOL = [
  move('Hyper Beam', 'normal', 300, 660),
  move('Fire Blast', 'fire', 110, 600),
  move('Overheat', 'fire', 130, 480),
  move('Flamethrower', 'fire', 90, 216),
  move('Ember Rush', 'fire', 60, 150),
  move('Sky Flame', 'fire', 100, 300),       // learned by this species alone: its signature
  move('Air Slash', 'flying', 75, 180),
  move('Thunderbolt', 'electric', 90, 300),
  move('Swords Dance', 'normal', 0, 600, 'status'),
];
const FIRE = { num: 1, types: ['fire'], stats: { atk: 60, spa: 110 }, pool: POOL };
const OTHERS = [2, 3, 4, 5].map((num) => ({ num, pool: POOL.filter((m) => m.name !== 'Sky Flame') }));
const rarity = moveRarity([FIRE, ...OTHERS]);
const names = (ids) => ids.map((id) => id.slice(2));

test('a set made by rule', () => {
  // its best fire move, its signature (two fire moves: no more fire), then other types; no Hyper Beam
  assert.deepStrictEqual(names(pickDefaults(FIRE, rarity)), ['Flamethrower', 'Sky Flame', 'Air Slash', 'Thunderbolt']);
});

test('anime moves come first, missing ones are skipped', () => {
  assert.deepStrictEqual(names(pickDefaults(FIRE, rarity, ['Aeroblast', 'Air Slash', 'Fire Blast'])),
    ['Air Slash', 'Fire Blast', 'Sky Flame', 'Thunderbolt']);
});

test('Hyper Beam stays for Normal types, with one quick move', () => {
  const normal = { ...FIRE, types: ['normal'] };
  assert.deepStrictEqual(names(pickDefaults(normal, rarity)), ['Hyper Beam', 'Sky Flame', 'Ember Rush', 'Air Slash']);
});
