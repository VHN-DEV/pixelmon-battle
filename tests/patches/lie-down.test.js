// A Pokémon that faints with no Faint animation lies down in a pose it has (engine/patches/45-lie-down/prelude.js).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const prelude = fs.readFileSync(path.join(__dirname, '../../engine/patches/45-lie-down/prelude.js'), 'utf8');
const { pbLieDown, PB_REEL_TICKS } = new Function(`${prelude}; return { pbLieDown, PB_REEL_TICKS };`)();

/** A fighter with these poses, `ticks` after it fainted; plays: the poses it was told to play. */
function fainted(poses, ticks, z = 0) {
  const anims = Object.fromEntries(poses.map((name) => [name, {}]));
  const fighter = {
    sp: { anims },
    anim: 'Hurt',
    z,
    plays: [],
    play(pose) {
      this.anim = pose;
      this.plays.push(pose);
    },
  };
  for (let i = 0; i < ticks; i++) pbLieDown(fighter);
  return fighter;
}

test('it reels in Hurt, then lies down once', () => {
  assert.deepEqual(fainted(['Hurt', 'Sleep'], PB_REEL_TICKS - 1).plays, []);
  const down = fainted(['Hurt', 'Sleep'], 100);
  assert.deepEqual(down.plays, ['Sleep']);
  assert.equal(down.faintT, 100);
});

test('still in the air it does not lie down yet', () => {
  assert.deepEqual(fainted(['Hurt', 'Sleep'], 100, 20).plays, []);
});

test('the best lying pose it has; its own Faint is left alone, and with none it stays in Hurt', () => {
  assert.equal(fainted(['Hurt', 'Sleep', 'Laying'], 100).anim, 'Laying');
  assert.deepEqual(fainted(['Hurt', 'Sleep', 'Faint'], 100).plays, []);
  assert.deepEqual(fainted(['Hurt'], 100).plays, []);
});
