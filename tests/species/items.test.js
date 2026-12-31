// Every item the game shows has its picture (public/assets/items, tools/sprites/item-icons.js): what a team may hold, what an evolution or
// a Mega Evolution takes on the back of a card (public/pokedex.json), Silvally's Memories, the Dynamax Band.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const PUBLIC = path.join(__dirname, '../../public');

test('every item shown has a picture', async () => {
  const { itemIconURL } = await import('../../src/shared/itemicons.js'), { HELD_KEYS } = await import('../../src/shared/helditems.js');
  const pokedex = Object.values(JSON.parse(fs.readFileSync(path.join(PUBLIC, 'pokedex.json'), 'utf8')));
  const taken = pokedex.flatMap(({ needs, stones }) => [...Object.values(needs || {}), ...Object.values(stones || {})]);
  assert.ok(new Set(taken).size > 130, 'the items evolutions take');
  const memories = fs.readdirSync(path.join(PUBLIC, 'assets', 'types')).filter((file) => file.endsWith('.svg') && file !== 'normal.svg').map((file) => `${path.parse(file).name} Memory`);
  const shown = [...new Set([...HELD_KEYS, ...taken, ...memories, 'Dynamax Band'])];
  assert.deepStrictEqual(shown.filter((item) => !fs.existsSync(path.join(PUBLIC, itemIconURL(item)))), []);
});
