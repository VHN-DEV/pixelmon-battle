// Engine patch 03-held-gimmicks: a trainer has one Dynamax Band, so only one of its team Gigantamaxes in a battle, whoever else could; Mega
// Stones and Orbs are each their holder's own. Which of its forms a bot's Pokémon takes goes by the foe. Your partner in Doubles leaves
// the band to you.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const PRELUDE = fs.readFileSync(path.join(__dirname, '../../engine/patches/03-held-gimmicks/prelude.js'), 'utf8');
const { pbSide, pbOneBand, pbChooseForm, pbPickForm } = vm.runInNewContext(`${PRELUDE}; ({ pbSide, pbOneBand, pbChooseForm, pbPickForm })`);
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

test("a bot's Pokémon turns into the form that does best on its foe, into its Gigantamax only while the band is free", () => {
  const move = (type, power = 90) => ({ type, power, cat: 'spec' }),
    specOf = (types, moves, more) => ({ types, moves, base: { atk: 100, def: 100, spa: 100, spd: 100, spe: 100 }, ...more }),
    moves = [move('fire'), move('dragon')],
    WEAK = { 'fire>grass': 2, 'water>fire': 2, 'grass>fire': 0.5, 'fire>water': 0.5, 'water>dragon': 0.5 },
    battle = {
      typeEff: (type, types) => types.reduce((eff, on) => eff * (WEAK[`${type}>${on}`] ?? 1), 1),
      speciesTable: {
        X: specOf(['fire', 'dragon'], moves),
        Y: specOf(['fire', 'flying'], moves, { base: { atk: 100, def: 100, spa: 150, spd: 100, spe: 100 } }),
        G: specOf(['fire', 'flying'], [move('fire', 180)], { rkGmax: true }),
      },
    },
    foeOf = (type) => {
      const foe = specOf([type], [move(type)]);
      return { spec: foe, types: foe.types, moves: foe.moves };
    },
    pick = (foe, others, isBandWorn) => {
      const mon = { spec: {} },
        list = pbOneBand([
          { mon, form: '', others, pbPlain: { mega: 'X', megaAlt: 'Y', gmaxForm: 'G' } },
          { mon: {}, form: 'gmax' },
        ]);
      list[1].done = isBandWorn;
      pbPickForm(battle, list[0], mon, foe);
      return mon.spec.mega;
    };
  assert.strictEqual(pick(foeOf('water'), ['alt']), 'X', 'Dragon halves Water');
  assert.strictEqual(pick(foeOf('grass'), ['alt']), 'Y');
  assert.strictEqual(pick(foeOf('grass'), ['alt', 'gmax']), 'G');
  assert.strictEqual(pick(foeOf('grass'), ['alt', 'gmax'], true), 'Y', 'another has worn the band');
  assert.strictEqual(pick(foeOf('grass'), undefined), undefined, 'the only form it has stays as it is');
});

test('the partner the computer commands leaves the band to you, while another of yours could wear it', () => {
  const spec = { types: ['fire'], moves: [], base: { atk: 100, def: 100, spa: 100, spd: 100, spe: 100 } },
    battle = { typeEff: () => 1, speciesTable: { X: spec, G: { ...spec, base: { ...spec.base, spe: 900 } } } },
    foe = { spec, types: spec.types, moves: [] };
  /** What a partner with these forms turns into, null for nothing; lead: your Pokémon beside it; bot: its trainer is the computer too. */
  const turnsInto = (forms, lead, bot = false) => {
    const mon = { spec: {} },
      [form, ...others] = forms,
      gimmick = pbOneBand([
        { mon, form, others, pbPlain: { mega: 'X', gmaxForm: 'G' } },
        { mon: lead, form: '', others: lead.forms },
      ]);
    return pbPickForm(battle, gimmick[0], mon, foe, { bot: true, player: { bot, gimmick } }) ? mon.spec.mega || form : null;
  };
  const giant = { forms: ['gmax'] };
  assert.strictEqual(turnsInto(['gmax'], giant), null);
  assert.strictEqual(turnsInto(['gmax', ''], giant), 'X', 'its Mega Stone is its own');
  assert.strictEqual(turnsInto(['gmax', ''], giant, true), 'G', "a foe's partner does as it likes");
  assert.strictEqual(turnsInto(['gmax'], { ...giant, fainted: true }), 'gmax');
  assert.strictEqual(turnsInto(['gmax'], { forms: ['alt'] }), 'gmax', 'nobody else could wear it');
});
