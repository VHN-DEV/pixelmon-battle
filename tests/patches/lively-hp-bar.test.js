// What the HP bars at the top of a battle show (engine patch 68-lively-hp-bar): the number and the sparkles, from a fighter's HP alone. The
// patch's code is run by itself on a canvas that only writes down what is drawn.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const PRELUDE = path.join(__dirname, '../../engine/patches/68-lively-hp-bar/prelude.js');

function barOf(fighter) {
  const { pbHpBar, pbHpDrawNumbers, PB_HP } = vm.runInNewContext(
    `${fs.readFileSync(PRELUDE, 'utf8')}; ({ pbHpBar, pbHpDrawNumbers, PB_HP })`,
  );
  const battle = { frame: 0 };
  /** Goes on `frames` frames and draws the bar. @returns the numbers and the colours in it, and whether there are sparkles */
  const draw = (frames = 1) => {
    battle.frame += frames;
    const drawn = { numbers: [], colours: [], sparkles: false };
    const ctx = new Proxy(
      { getTransform: () => ({ a: 1, b: 0, c: 0, d: 1 }) },
      {
        get: (target, name) =>
          target[name] ??
          ((...args) => {
            if (name === 'fillText') drawn.numbers.push(args[0]);
            if (name === 'lineTo') drawn.sparkles = true;
          }),
        set: (target, name, value) => {
          if (name === 'fillStyle') drawn.colours.push(value);
          return true;
        },
      },
    );
    pbHpBar(ctx, battle, fighter, 0, 0, 500, 18);
    pbHpDrawNumbers(ctx);
    return drawn;
  };
  return { draw, PB_HP };
}
const fighterWith = (hp, maxHp = 1000) => ({
  hp,
  maxHp,
  hpShown: hp,
  hpChip: hp,
});
const lose = (fighter, hp) => (fighter.hp -= hp);

test('a blow shows the HP it took, once, and the number goes away', () => {
  const fighter = fighterWith(1000),
    { draw, PB_HP } = barOf(fighter);
  assert.deepStrictEqual(draw().numbers, [], 'nothing before the first blow');
  lose(fighter, 214);
  assert.deepStrictEqual(draw().numbers, ['-214']);
  assert.deepStrictEqual(draw(10).numbers, ['-214']);
  assert.deepStrictEqual(draw(PB_HP.join + PB_HP.drop).numbers, []);
});

test('blows close together add up, a later one starts anew', () => {
  const fighter = fighterWith(1000),
    { draw, PB_HP } = barOf(fighter);
  draw();
  lose(fighter, 20);
  draw();
  lose(fighter, 30);
  assert.deepStrictEqual(draw(5).numbers, ['-50']);
  draw(PB_HP.join - 1);
  lose(fighter, 40);
  assert.deepStrictEqual(draw(PB_HP.join).numbers, ['-40']);
});

test('HP won back sparkles and shows no number; a new maximum (a form change) shows nothing', () => {
  const fighter = fighterWith(400),
    { draw } = barOf(fighter);
  draw();
  Object.assign(fighter, { hp: 600, maxHp: 1500 });
  assert.deepStrictEqual([draw().numbers, draw(12).sparkles], [[], false]);
  fighter.hp = 900;
  draw();
  const healing = draw(12);
  assert.deepStrictEqual([healing.numbers, healing.sparkles], [[], true]);
  assert.deepStrictEqual([draw(20).sparkles, draw(30).sparkles], [true, false], 'they last a while, and end');
});

test('a fighter back from the bench does not show what happened there', () => {
  const fighter = fighterWith(1000),
    { draw, PB_HP } = barOf(fighter);
  draw();
  lose(fighter, 300);
  assert.deepStrictEqual(draw(PB_HP.away + 1).numbers, []);
});

test('green, then yellow, then red', () => {
  const colourAt = (share) => barOf(fighterWith(1000 * share)).draw().colours[2]; // (after the track and what is behind)
  assert.strictEqual(colourAt(1), 'rgb(63,208,106)');
  assert.strictEqual(colourAt(0.34), 'rgb(243,198,58)');
  assert.match(colourAt(0.21), /^rgb\(24[0-3],1\d\d,58\)$/);
});
