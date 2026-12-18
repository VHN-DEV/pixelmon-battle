// The arena turned in the middle of a battle (engine/patches/28-turn-arena): where things go, and that they face the same way on it.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const prelude = fs.readFileSync(path.join(__dirname, '../../engine/patches/28-turn-arena/prelude.js'), 'utf8');
const { pbTurnedSpot, pbTurnFighter } = new Function(prelude + '; return { pbTurnedSpot, pbTurnFighter };')();
const WIDE = { W: 720, H: 360 }, UPRIGHT = { W: 405, H: 675 };

test('the left end of the wide arena is the bottom of the upright one, and back again', () => {
  const leftTrainer = { x: 14, y: 180 }, bottom = pbTurnedSpot(leftTrainer, WIDE, UPRIGHT, true);
  assert.ok(bottom.y > 650 && Math.abs(bottom.x - UPRIGHT.W / 2) < 1);
  const back = pbTurnedSpot(bottom, UPRIGHT, WIDE, false);
  assert.ok(Math.hypot(back.x - leftTrainer.x, back.y - leftTrainer.y) < 1e-6);
});

test('a Pokémon goes on facing and moving towards the same thing', () => {
  const foe = { x: 500, y: 90 }, start = { x: 200, y: 260 };
  const fighter = { mvx: 3, mvy: -1.7, kvx: 0, kvy: 2, ang: Math.atan2(foe.y - start.y, foe.x - start.x), face(angle) { this.ang = angle; } };
  const still = { ...fighter };
  pbTurnFighter(fighter, true);
  const from = pbTurnedSpot(start, { W: 1, H: 1 }, { W: 1, H: 1 }, true), to = pbTurnedSpot(foe, { W: 1, H: 1 }, { W: 1, H: 1 }, true);
  assert.ok(Math.abs(Math.atan2(to.y - from.y, to.x - from.x) - fighter.ang) < 1e-6, 'facing the foe');
  assert.deepStrictEqual([fighter.mvx, fighter.mvy], [-1.7, -3], 'walking right is walking up');
  pbTurnFighter(fighter, false);
  assert.ok(Math.abs(fighter.ang - still.ang) < 1e-9 && fighter.mvx === still.mvx && fighter.mvy === still.mvy);
});
