// What the HP bars at the top of a battle show (engine patch 68-lively-hp-bar): the number and the sparkles, from a fighter's HP alone. The
// patch's code is run by itself on a canvas that only writes down what is drawn.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const PRELUDE = path.join(__dirname, '../../engine/patches/68-lively-hp-bar/prelude.js');

function barOf(fighter) {
  const { pbHpBar, pbHpLost, PB_HP } = vm.runInNewContext(`${fs.readFileSync(PRELUDE, 'utf8')}; ({ pbHpBar, pbHpLost, PB_HP })`);
  const battle = { frame: 0 };
  /** Goes on `frames` frames and draws the bar. @returns the HP it says was lost, the colours in it, and whether there are sparkles */
  const draw = (frames = 1) => {
    battle.frame += frames;
    const drawn = { lost: null, colours: [], sparkles: false };
    const ctx = new Proxy(
      {},
      {
        get: () => () => {},
        set: (target, name, value) => {
          if (name === 'fillStyle') drawn.colours.push(value);
          if (name === 'globalCompositeOperation') drawn.sparkles = true; // (only they are drawn as light)
          return true;
        },
      },
    );
    pbHpBar(ctx, battle, fighter, 0, 0, 500, 18);
    drawn.lost = pbHpLost(battle, fighter)?.amount ?? null;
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
  assert.strictEqual(draw().lost, null, 'nothing before the first blow');
  lose(fighter, 214);
  assert.strictEqual(draw().lost, 214);
  assert.strictEqual(draw(10).lost, 214);
  for (let left = PB_HP.stay + PB_HP.fade; left > 10; left -= 10) draw(10); // (drawn all the while, as in a battle)
  assert.strictEqual(draw(10).lost, null);
});

test('blows close together add up, a later one starts anew', () => {
  const fighter = fighterWith(1000),
    { draw, PB_HP } = barOf(fighter);
  draw();
  lose(fighter, 20);
  draw();
  lose(fighter, 30);
  assert.strictEqual(draw(5).lost, 50);
  draw(PB_HP.join - 1);
  lose(fighter, 40);
  assert.strictEqual(draw(PB_HP.join).lost, 40);
});

test('HP won back sparkles and shows no number; a new maximum (a form change) shows nothing', () => {
  const fighter = fighterWith(400),
    { draw } = barOf(fighter);
  draw();
  Object.assign(fighter, { hp: 600, maxHp: 1500 });
  assert.deepStrictEqual([draw().lost, draw(12).sparkles], [null, false]);
  fighter.hp = 900;
  draw();
  const healing = draw(12);
  assert.deepStrictEqual([healing.lost, healing.sparkles], [null, true]);
  assert.deepStrictEqual([draw(20).sparkles, draw(30).sparkles], [true, false], 'they last a while, and end');
});

test('a fighter back from the bench does not show what happened there', () => {
  const fighter = fighterWith(1000),
    { draw, PB_HP } = barOf(fighter);
  draw();
  lose(fighter, 300);
  assert.strictEqual(draw(PB_HP.away + 1).lost, null);
});

test('green, then yellow, then red', () => {
  const colourAt = (share) => barOf(fighterWith(1000 * share)).draw().colours[2]; // (after the track and what is behind)
  assert.strictEqual(colourAt(1), 'rgb(63,208,106)');
  assert.strictEqual(colourAt(0.42), 'rgb(243,198,58)');
  assert.match(colourAt(0.25), /^rgb\(24[0-3],1\d\d,58\)$/);
});

test('the number of a blow is as large as the share of the HP it took; those of no blow keep their size', () => {
  const { pbNumberSize } = vm.runInNewContext(`${fs.readFileSync(PRELUDE, 'utf8')}; ({ pbNumberSize })`),
    size = (str, style) => pbNumberSize({ str, style });
  const [scratch, blow, heavy, all] = ['15', '250', '800', '2000'].map((str) => size(str, { of: 2000 }));
  assert.ok(scratch < blow && blow < heavy && heavy < all, [scratch, blow, heavy, all].join());
  assert.ok(scratch >= 26 && all <= 72);
  assert.deepStrictEqual([size('+300', { big: true }), size('40', {})], [46, 34]);
});
