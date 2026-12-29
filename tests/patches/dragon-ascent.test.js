// Dragon Ascent's dive path (engine/patches/05-dragon-ascent/prelude.js): over many spots in a real arena, the dive and pull-out as
// the move travels them tick by tick never go backward, never dip under the floor, stay in the arena, come in level at a ground target and
// never turn the body faster than 40 degrees a tick.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/05-dragon-ascent/prelude.js'), 'utf8');
const { pbDaPlanPath, pbDaPointAt, pbDaHeadingAt, PB_DA_TICKS } = new Function(`${source}; return { pbDaPlanPath, pbDaPointAt, pbDaHeadingAt, PB_DA_TICKS };`)();

const bounds = { minX: 40, maxX: 440, minY: 30, maxY: 228 }; // the battle arena's walkable area
const low = 8;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** The distances along the path the move is at, tick by tick, as its run() schedules them. */
function schedule(route) {
  const T = PB_DA_TICKS, ease = 1.6, speed = (ease * route.impact) / T.dive, rest = route.total - route.impact;
  const brake = Math.min(4, Math.max(1.5, (speed * T.pullout) / rest)), ticks = [0];
  for (let i = 0; i < T.dive; i++) ticks.push(route.impact * ((i + 1) / T.dive) ** ease);
  for (let i = 0; i < T.pullout; i++) ticks.push(route.impact + rest * (1 - (1 - (i + 1) / T.pullout) ** brake));
  return ticks;
}

test('the dive and pull-out stay smooth and in bounds', () => {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 300; n++) {
    const from = { x: 60 + random() * 360, y: 50 + random() * 160, z: 150 }, angle = random() * Math.PI * 2, run = 60 + random() * 160;
    const hit = { x: Math.min(430, Math.max(50, from.x + Math.cos(angle) * run)), y: Math.min(220, Math.max(40, from.y + Math.sin(angle) * run)) };
    const airZ = random() < 0.3 ? 60 : null;
    const route = pbDaPlanPath(hit, from, airZ, { low, bodyH: 40, bounds });
    const at = pbDaPointAt(route, route.impact), label = `case ${n}`;
    assert.ok(Math.hypot(at.x - hit.x, at.y - hit.y) < 1e-6, `${label}: misses the spot`);
    if (airZ == null)
      for (const [d, near] of [[0, 1e-6], [-1, 1]]) assert.ok(Math.abs(pbDaPointAt(route, route.impact + d).z - low) < near, `${label}: not level as it meets a ground target`);
    for (let d = 0; d <= route.total; d += 2) {
      const p = pbDaPointAt(route, d);
      assert.ok(p.z >= low - 1e-6, `${label}: under the floor`);
      if (d > route.impact) assert.ok(p.x >= bounds.minX - 2 && p.x <= bounds.maxX + 2 && p.y >= bounds.minY - 2 && p.y <= bounds.maxY + 2, `${label}: out of the arena`);
    }
    const ticks = schedule(route);
    for (let i = 1; i < ticks.length; i++) {
      assert.ok(ticks[i] >= ticks[i - 1], `${label}: goes backward`);
      if (i > PB_DA_TICKS.dive) {
        const turn = Math.abs(wrap(pbDaHeadingAt(route, ticks[i]) - pbDaHeadingAt(route, ticks[i - 1])));
        assert.ok(turn < (40 * Math.PI) / 180, `${label}: turns ${Math.round((turn * 180) / Math.PI)} degrees in a tick`);
      }
    }
  }
});

test('drawn live, Rayquaza flies by itself to where the film takes over and on from where it leaves it, inside the arena', () => {
  const middle = 24;
  const { run, films } = new Function('pbRqIsLive', 'PB_RQ_LIFT', 'pbRqStep', `${source}; return { run: pbDragonAscentFilm, films: Object.values(PB_DA_FILMS) };`)(() => true, middle, (f) => (f.pbRq = {}));
  const battles = [[60, 160], [420, 330], [100, 400], [240, 240]].flatMap(([from, to]) => films.map((kind) => ({ from, to, kind })));
  for (const { from, to, kind } of battles) {
    const film = { ...JSON.parse(fs.readFileSync(path.join(__dirname, `../../public/assets/fx/dragon-ascent-${kind.name}.json`), 'utf8')), ...kind };
    const nothing = () => {}, fighter = (x) => ({ x, y: 120, z: 30, bodyH: 60, radius: 14, scale: 0.6, alpha: 1, name: 'RAYQUAZA', spec: {}, pbRq: {}, face: nothing, play: nothing });
    const user = fighter(from), target = fighter(to), b = { W: 480, H: 270, bounds, vrng: { range: () => 0 }, fighters: [user, target], visual: () => ({}) };
    for (const name of ['sfx', 'threat', 'addLight', 'flash', 'shakeAdd', 'punch', 'hit', 'splashCrowd', 'changeStage', 'text', 'miss']) b[name] = nothing;
    let last = { ...user }, handovers = 0;
    for (const _ of run(b, user, target, {}, film, {})) {
      const label = `${kind.name} from ${from} to ${to}`, step = Math.hypot(user.x - last.x, user.y - user.z - (last.y - last.z));
      if (user.alpha && last.alpha) assert.ok(step < 28, `${label}: jumps ${step.toFixed(0)} px`);
      if (user.alpha !== last.alpha) handovers++;
      assert.ok(user.alpha === 0 || user.alpha === 1, `${label}: seen through`);
      if (!user.alpha) user.pbRq = null; // (as pbRqStep does out of sight)
      last = { ...user };
    }
    assert.equal(handovers, 2, 'into the film once and out of it once');
  }
});
