// The way of one that dives round its foe under the water (src/offline/js/field-ambush.js).
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const load = () => import(pathToFileURL(path.join(__dirname, '../../src/offline/js/field-ambush.js')).href);
const POOL = { width: 600, height: 400 };
const FOE = { x: 300, y: 200, ang: Math.PI }; // (it looks west, where the diver is)
const WANTS = { range: [30, 120], round: 1.2, longest: 600 };
const turnFrom = (foe, { x, y }) => {
  const turn = Math.atan2(y - foe.y, x - foe.x) - foe.ang;
  return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
};

test('it comes up beside or behind its foe, within its reach, by water only', async () => {
  const { wayRound } = await load();
  // the foe stands on an island
  const isDeep = (x, y) => Math.hypot(x - 300, y - 200) > 50;
  const from = { x: 160, y: 200 };
  const { spots, far } = wayRound({ isDeep, ...POOL }, from, FOE, WANTS);
  const end = spots.at(-1), gap = Math.hypot(end.x - FOE.x, end.y - FOE.y);
  assert.ok(turnFrom(FOE, end) >= WANTS.round, 'out of its sight');
  assert.ok(gap >= 30 && gap <= 120, `${gap} from it`);
  assert.ok(far <= WANTS.longest);
  let at = from;
  for (const spot of spots) {
    for (let part = 0; part <= 1; part += 0.02)
      assert.ok(isDeep(at.x + (spot.x - at.x) * part, at.y + (spot.y - at.y) * part), 'never over the island');
    at = spot;
  }
});

test('where the water ends before that there is no way, nor one longer than it has time for', async () => {
  const { wayRound } = await load();
  const from = { x: 160, y: 200 };
  assert.equal(wayRound({ isDeep: (x) => x < 250, ...POOL }, from, FOE, WANTS), null);
  assert.equal(wayRound({ isDeep: () => true, ...POOL }, from, FOE, { ...WANTS, longest: 60 }), null);
});

test('one that is there already stays', async () => {
  const { wayRound } = await load();
  const { spots } = wayRound({ isDeep: () => true, ...POOL }, { x: 366, y: 200 }, FOE, WANTS);
  assert.ok(Math.hypot(spots.at(-1).x - 366, spots.at(-1).y - 200) < 40);
});
