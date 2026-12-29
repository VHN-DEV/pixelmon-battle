// Engine patch 03-held-gimmicks: a trainer has one Dynamax Band, so only one of its team Gigantamaxes in a battle, whoever else could; Mega
// Stones and Orbs are each their holder's own.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const PRELUDE = fs.readFileSync(path.join(__dirname, '../../engine/patches/03-held-gimmicks/prelude.js'), 'utf8');
const { pbSide, pbOneBand, pbChooseForm } = vm.runInNewContext(`${PRELUDE}; ({ pbSide, pbOneBand, pbChooseForm })`);
const LIST = [{ mon: 0, form: 'gmax' }, { mon: 1, form: 'gmax' }, { mon: 2 }, { mon: 3 }];

test('singles: once one has Gigantamaxed the others cannot, a Mega Stone still works', () => {
  let out = 0;
  const side = pbSide(
    {},
    LIST,
    () => out,
    () => false,
  );
  const done = () => [0, 1, 2, 3].map((mon) => ((out = mon), side.megaDone));
  assert.deepStrictEqual(done(), [false, false, false, false]);
  out = 2;
  side.megaDone = true;
  assert.deepStrictEqual(done(), [false, false, true, false], 'a Mega Evolution leaves the band');
  out = 0;
  side.megaDone = true;
  assert.deepStrictEqual(done(), [true, true, true, false]);
});

test('singles: one that faints before it does so leaves the band to the others', () => {
  let out = 0;
  const side = pbSide(
    {},
    LIST,
    () => out,
    () => out === 0,
  );
  side.megaDone = true;
  assert.ok(side.megaDone);
  out = 1;
  assert.ok(!side.megaDone);
});

test('battles of places: the same, for the Pokémon of one trainer', () => {
  const mons = [{ fainted: true }, {}, {}, {}],
    listOf = () => pbOneBand(mons.map((mon, i) => ({ mon, form: i < 3 ? 'gmax' : undefined, done: false, want: false }))),
    list = listOf(),
    partner = listOf(),
    done = (items) => Array.from(items, (item) => item.done);
  list[0].done = true;
  assert.deepStrictEqual(done(list), [true, false, false, false], 'it fainted before it did');
  list[1].done = true;
  assert.deepStrictEqual(done(list), [true, true, true, false]);
  assert.deepStrictEqual(done(partner), [false, false, false, false], "another trainer's band is its own");
});

test('a form picked in the battle: its spec turns into that one, and only a Gigantamax takes the band', () => {
  const plain = { dex: '0006', mega: 'X', megaAlt: 'Y', gmaxForm: 'G' },
    mon = { spec: { ...plain, mega: 'G', megaAlt: undefined, gmaxForm: undefined } },
    list = pbOneBand([
      { mon, form: 'gmax', pbPlain: plain },
      { mon: {}, form: 'gmax' },
    ]);
  pbChooseForm(list[0], mon, 'alt');
  assert.strictEqual(mon.spec.mega, 'Y');
  list[0].done = true;
  assert.deepStrictEqual(
    list.map((item) => item.done),
    [true, false],
    'Mega Charizard Y leaves the band to the other',
  );
  pbChooseForm(list[0], mon, '');
  assert.strictEqual(mon.spec.mega, 'X');
  pbChooseForm(list[0], mon, 'gmax');
  assert.strictEqual(mon.spec.mega, 'G');
});
