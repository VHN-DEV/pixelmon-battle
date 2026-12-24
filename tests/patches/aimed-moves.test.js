// Moves the player aims (engine patch 78-aimed-moves): whom an aimed move goes for, where it ends, and that one aimed past the foe does
// nothing to it. The drag from a move's button is in tests/builder/battle-layout.test.js.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

// The names of the engine (and of other patches) the code uses.
const struck = [];
const ENGINE = {
  PB_BODY_LENGTHS: ['x', 'y', 'z', 'radius', 'bodyH'],
  pbSpace: 1,
  pbInSpace: (_, k, run) => run(),
  pbStrikeGround: (_, user, target) => struck.push([Math.round(target.x), Math.round(target.y)]),
};
const E = new Function(
  ...Object.keys(ENGINE),
  `${fs.readFileSync(path.join(__dirname, '../../engine/patches/78-aimed-moves/prelude.js'), 'utf8')}
  return { pbUsesAimed, pbTargetOf, pbStruckByAim };`,
)(...Object.values(ENGINE));

const RIGHT = 0,
  DOWN = Math.PI / 2;
const FLAME = { name: 'Flamethrower', cat: 'spec', power: 90, range: [40, 160] };

/** A battle of one against others who stand at these spots; aim(ang) uses the move and gives what it ran at. */
function battleOf(...spots) {
  const fighterAt = ({ x, y }, side) => ({ x, y, side, radius: 10, hp: 100, face() {}, moves: [FLAME] }),
    user = fighterAt({ x: 200, y: 200 }, 0),
    foes = spots.map((spot) => fighterAt(spot, 1)),
    b = { tick: 1, fighters: [user, ...foes], bounds: { minX: 20, maxX: 600, minY: 20, maxY: 400 }, doubles: foes.length > 1 };
  user.opp = foes[0];
  const aim = (ang, isReady = true) => {
    let at = null;
    const seat = { wantMove: { name: FLAME.name, f: user, aim: ang } };
    const isUsed = E.pbUsesAimed(
      b,
      user,
      seat,
      () => isReady,
      (f) => {
        at = f.pbAim ?? f.foe ?? f.opp;
        f.action = {};
      },
    );
    return isUsed ? at : null;
  };
  return { b, user, foes, aim };
}

test('aimed at a foe it runs at that one, the nearest on the way, with some room beside it', () => {
  const { foes, aim } = battleOf({ x: 300, y: 200 }, { x: 260, y: 206 }, { x: 200, y: 300 });
  assert.strictEqual(aim(RIGHT), foes[1]);
  assert.strictEqual(aim(DOWN), foes[2]);
  assert.strictEqual(aim(RIGHT, false), null); // (it recharges)
});

test('aimed past the foe it goes to the end of its reach, or to the edge of the arena, and does nothing to the foe', () => {
  const { b, user, foes, aim } = battleOf({ x: 300, y: 200 });
  const standIn = aim(DOWN);
  assert.deepStrictEqual([standIn.x, standIn.y].map(Math.round), [200, 360]);
  assert.strictEqual(E.pbTargetOf(user), standIn);
  standIn.hp = 1;
  assert.strictEqual(foes[0].hp, 100);
  assert.strictEqual(E.pbStruckByAim(b, user, standIn, FLAME), undefined);
  assert.deepStrictEqual(struck, [[200, 360]]); // (the ground)
  user.x = 60;
  assert.strictEqual(Math.round(aim(Math.PI).x), 20);
});

test('it catches a foe that gets in its way, and goes on at that one', () => {
  const { b, user, foes, aim } = battleOf({ x: 300, y: 200 });
  const standIn = aim(DOWN),
    [foe] = foes;
  Object.assign(foe, { x: 204, y: 290 });
  b.tick++;
  assert.strictEqual(E.pbStruckByAim(b, user, standIn, FLAME), foe);
  assert.strictEqual(E.pbTargetOf(user), foe);
  foe.x = 400;
  b.tick++;
  assert.deepStrictEqual([standIn.x, standIn.pbCaught()], [400, foe]);
});

test('one out of its reach is not struck, however well it is aimed', () => {
  const { aim } = battleOf({ x: 500, y: 200 });
  assert.strictEqual(Math.round(aim(RIGHT).x), 360);
});
