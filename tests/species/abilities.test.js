// Every ability on a card is told (src/shared/abilities.js), and does something in battle: one of the engine's own list, of engine patch
// 107-more-abilities, or of the game's own mechanics (main.js SIGS, weather.js).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { buildEngine } = require('../../engine/build');

const ROOT = path.join(__dirname, '../..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
/** The object or list that begins after `start` in `source`, up to `end`. */
const literal = (source, start, end) => {
  const from = source.indexOf(start) + start.length;
  assert.ok(from >= start.length, `${start} is there`);
  return new Function(`return ${source.slice(from, source.indexOf(end, from) + 1)}`)();
};

test('every ability on a card is told, and does something in battle', () => {
  const engine = buildEngine();
  const runs = new Set([
    ...Object.keys(literal(engine, 'var jja=', '};')),
    ...literal(engine, 'const PB_ABILITIES = new Set(', ']);'),
    ...Object.keys(literal(read('src/offline/js/weather.js'), 'export const WEATHER_ABILITY_TEXT = ', '};')),
    // (the game's own mechanics)
    ...['Multitype', 'RKS System', 'Commander', 'Color Change', 'Gulp Missile', 'Flower Gift', 'Shields Down', 'Hunger Switch'],
    ...['Wimp Out', 'Ice Face', 'Dancer', 'Power Construct', 'Tera Shift', 'Embody Aspect', 'Zero to Hero', 'Zen Mode'],
  ]);
  const told = {
    ...literal(read('src/shared/abilities.js'), 'ABILITIES = ', '},'),
    ...literal(read('src/offline/js/weather.js'), 'export const WEATHER_ABILITY_TEXT = ', '};'),
  };
  const cards = { ...JSON.parse(read('public/adventure/species.json')), ...JSON.parse(read('public/roster.json')) };
  const untold = new Set(), idle = new Set(); // prettier-ignore
  for (const { ability, megaAbility, altMegaAbility } of Object.values(cards)) {
    for (const name of [ability, megaAbility, altMegaAbility].filter(Boolean)) {
      if (!told[name]) untold.add(name);
      if (!runs.has(name)) idle.add(name);
    }
  }
  assert.deepStrictEqual([...untold], []);
  assert.deepStrictEqual([...idle], []);
});
