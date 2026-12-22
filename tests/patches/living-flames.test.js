// The fire of the engine's Fire moves (engine/patches/34-living-flames): which colours of a drawing burn, how the heat lives and dies,
// and which moves have it.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '../..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const {
  pbFlameHeat,
  pbFlameHeatOf,
  pbFlameBurn,
  pbFlameArea,
  pbFlameMove,
  pbMarkFlameMoves,
  PB_FLAME_COLORS,
  PB_FLAME_COLOR_OF,
  PB_FLAMES_AS_DRAWN,
} = new Function(
  ['07-legend-moves/prelude.js', '33-fire-blast/prelude.js', '34-living-flames/moves.js', '34-living-flames/prelude.js']
    .map((file) => read(`engine/patches/${file}`))
    .join('\n') +
    '; return { pbFlameHeat, pbFlameHeatOf, pbFlameBurn, pbFlameArea, pbFlameMove, pbMarkFlameMoves, PB_FLAME_COLORS, PB_FLAME_COLOR_OF, PB_FLAMES_AS_DRAWN };',
)();

test('only the colours of fire burn, the paler the hotter', () => {
  const [red, orange, yellow] = [
    [200, 40, 12],
    [255, 130, 30],
    [255, 235, 140],
  ].map((color) => pbFlameHeat(...color, 'fire'));
  assert.ok(red > 0 && orange > red && yellow > orange, `${red}, ${orange}, ${yellow}`);
  assert.strictEqual(pbFlameHeat(12, 10, 20, 'fire'), 0, 'ink gives heat');
  for (const [what, ...color] of [
    ['white', 255, 255, 255],
    ['smoke', 120, 116, 112],
    ['rock', 120, 84, 60],
    ['blue', 60, 120, 255],
  ])
    assert.strictEqual(pbFlameHeat(...color, 'fire'), null, `${what} burns`);
  assert.ok(pbFlameHeat(60, 120, 255, 'blue') > 0, 'a blue fire does not burn');
  assert.strictEqual(pbFlameHeatOf('rgba(0,0,0,0.3)', 'fire'), null, 'a shadow puts fire out');
});

test('a fire climbs above its fuel while it is fed, then burns out', () => {
  const size = 80,
    field = { heat: new Float32Array(size * size), w: size, h: size, hot: null },
    fuel = { x: 34, y: 56, w: 12, h: 12, heat: new Float32Array(144).fill(0.7) };
  let step = 0;
  for (; step < 40; step++) pbFlameBurn(field, fuel, step);
  const [left, top, right, bottom] = field.hot;
  assert.ok(top < fuel.y - 6, `no flame above the fuel: it starts at ${top}`);
  assert.ok(left > 10 && right < 70 && bottom < 70, `it spreads sideways: ${field.hot}`);
  while (field.hot && step < 100) pbFlameBurn(field, null, step++);
  assert.strictEqual(field.hot, null, 'it never burns out');
  assert.ok(field.heat.every((heat) => heat === 0));
});

test("a usual arena has a field for all of it, Royale's island one for the part in view, which fire is taken along to", () => {
  const seen = { x: 5000, y: 7000, w: 400, h: 250 },
    stadium = pbFlameArea({ W: 880, H: 520 }, seen, null);
  assert.deepStrictEqual(stadium, { x: -40, y: -40, w: 960, h: 600 });
  assert.strictEqual(pbFlameArea({ W: 880, H: 520 }, seen, stadium), stadium);
  assert.strictEqual(pbFlameArea({ W: 520, H: 880 }, seen, stadium).w, 600, 'the arena turned');
  const island = { W: 32000, H: 32000 },
    area = pbFlameArea(island, seen, null);
  assert.ok(area.w * area.h < 1e6);
  assert.strictEqual(pbFlameArea(island, { ...seen, x: 5200 }, area), area, 'still in it');
  const next = pbFlameArea(island, { ...seen, x: 5400 }, area),
    field = { ...area, heat: new Float32Array(area.w * area.h), hot: null },
    // the heat of a point of the arena
    at = ({ x, y, w, heat }, px, py) => heat[(py - y) * w + px - x];
  assert.notStrictEqual(next, area);
  pbFlameBurn(field, { x: 5300 - area.x, y: 7100 - area.y, w: 12, h: 12, heat: new Float32Array(144).fill(0.7) }, 0);
  const moved = pbFlameMove(field, next);
  assert.ok(at(field, 5306, 7106) > 0.3);
  assert.strictEqual(at(moved, 5306, 7106), at(field, 5306, 7106));
  assert.strictEqual(moved.x + moved.hot[0], field.x + field.hot[0]);
  const away = pbFlameMove(field, { ...next, x: 9000 });
  assert.ok(away.hot === null && away.heat.every((heat) => heat === 0));
});

test('each Fire move has one fire, also when species share it; the ones left as drawn have none', () => {
  const shared = { name: 'Flare Blitz', type: 'fire' },
    table = {
      arcanine: { moves: [shared, { name: 'Flamethrower', type: 'fire' }] },
      infernape: { moves: [shared, { name: 'Close Combat', type: 'fighting' }] },
      chandelure: { moves: [{ name: 'Overheat', type: 'fire' }] },
      ditto: {},
    };
  pbMarkFlameMoves(table);
  const marks = Object.values(table).flatMap(({ moves = [] }) => moves.map((move) => move.pbFlame));
  assert.deepStrictEqual(marks, [null, 'fire', null, undefined, 'purple']);
});

test('every move named in the lists exists, in a colour there is', () => {
  const species = [...JSON.parse(read('public/roster.json')), ...Object.values(JSON.parse(read('public/adventure/species.json')))],
    pools = new Set(species.flatMap((mon) => (mon.pool || []).map((move) => move.id))),
    engine = read('engine/pb-ranked/engine.bundle.js'),
    // another mode's Pokémon: `species:["table",…]` in the engine, and that table of moves names it
    inEngineTable = (id) => {
      const [key, name] = id.split(':'),
        table = engine.match(new RegExp(`[,{]${key}:\\["(\\w+)"`))?.[1],
        moves = table && engine.match(new RegExp(`[,{]${table}:\\{([^}]*)\\}`))?.[1];
      return !!moves && `,${moves}`.split(',').some((move) => move.startsWith(`"${name}":`) || move.startsWith(`${name}:`));
    };
  for (const id of [...PB_FLAMES_AS_DRAWN, ...Object.keys(PB_FLAME_COLOR_OF)])
    assert.ok(pools.has(id) || inEngineTable(id), `${id} is in no pool and no table of the engine`);
  for (const [id, fire] of Object.entries(PB_FLAME_COLOR_OF)) assert.ok(PB_FLAME_COLORS[fire], `${id}: no fire ${fire}`);
});
