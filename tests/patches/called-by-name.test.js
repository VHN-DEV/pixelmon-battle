// Engine patch 132-called-by-name: how the trainers call their Pokémon, and what the battle's texts call a side.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

const preludes = ['68-lively-hp-bar', '72-battle-header', '132-called-by-name'].map((name) =>
  fs.readFileSync(path.join(__dirname, '../../engine/patches', name, 'prelude.js'), 'utf8'),
);
const { pbCalledName, pbWhose } = vm.runInNewContext(`${preludes.join('\n')}; ({ pbCalledName, pbWhose })`);

test('a Pokémon is called by its name, whatever form it is in', () => {
  const called = {
    LUCARIO: 'Lucario',
    'MR. MIME': 'Mr. Mime',
    'HO-OH': 'Ho-Oh',
    'KOMMO-O': 'Kommo-o',
    'PORYGON-Z': 'Porygon-Z',
    'TYPE: NULL': 'Type: Null',
    'IRON VALIANT': 'Iron Valiant',
    MEGANIUM: 'Meganium',
    'NIDORAN-F': 'Nidoran',
    'ZYGARDE (MEGA)': 'Zygarde',
    'MR. MIME (GALAR)': 'Mr. Mime',
    'INDEEDEE (ALTERNATE, FEMALE)': 'Indeedee',
    'MEGA LUCARIO': 'Lucario',
    'MEGA CHARIZARD X': 'Charizard',
    'PRIMAL GROUDON': 'Groudon',
    'G-MAX URSHIFU': 'Urshifu',
    'G-ZAPDOS': 'Zapdos',
    'ALOLAN NINETALES': 'Ninetales',
    'ASH-GRENINJA': 'Greninja',
  };
  for (const [name, by] of Object.entries(called)) assert.strictEqual(pbCalledName({ name }), by);
  assert.strictEqual(pbCalledName({ name: 'GENGAR', rkNick: 'Mega boo (x)' }), 'Mega boo (x)', 'a nickname, as it was given');
});

test('your side is yours, the others go by their trainers', () => {
  assert.strictEqual(pbWhose({ trainer: 'BẠN' }), 'YOUR');
  assert.strictEqual(pbWhose({ trainer: 'CYNTHIA' }), "CYNTHIA'S");
});

test('BẠN is written in one font', async (t) => {
  const server = await startTestServer();
  t.after(server.stop);
  const chrome = await launchChrome();
  t.after(() => chrome.close());
  const page = await chrome.newPage();
  await page.goto(`${server.url}/`);
  const [own, plain] = await page.evaluate(`(async () => {
    await (await import('/engine.bundle.js')).loadRankedAssets([]);
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.font = '900 40px Rubik';
    return ['Ạ', 'A'].map((letter) => ctx.measureText(letter).width);
  })()`);
  assert.strictEqual(own, plain, 'the letter with the dot is as wide as the one without: both are Rubik');
});
