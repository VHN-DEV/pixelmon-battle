// What a species pulled from the site, imported, or given new sprites needs to fight, at its real size:
// - its line in the engine's height table (engine patch 02-mon-size): its real height, and for a ranked one the height its idle
//   sprite shows now. Without it, it is drawn at the wrong size;
// - if the anime draws it bigger or smaller than its Pokédex says (a legendary, Snorlax), its line in PB_ANIME_SCALE, as big as the ones the anime shows
//   beside it;
// - an adventure species' `from`, the species the engine copies to build it, is a ranked one: from another adventure species it is
//   never built, and its battles do not start.
// A Mega or Primal picked as a Pokémon of its own has its form's height, not its base species'; a G-Max form is as tall as an arena
// has room for, with a body that still lets two of them reach each other.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '../..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const { PB_SIZE, PB_TALLEST_METRES, PB_WIDEST_RADIUS, pbHeightPx, pbSizeOf, pbDrawnMetres } = vm.runInNewContext(
  ['heights.js', 'prelude.js'].map((file) => read(`engine/patches/02-mon-size/${file}`)).join('\n') +
    '; ({ PB_SIZE, PB_TALLEST_METRES, PB_WIDEST_RADIUS, pbHeightPx, pbSizeOf, pbDrawnMetres })',
);
const roster = JSON.parse(read('public/roster.json'));
const adventure = Object.values(JSON.parse(read('public/adventure/species.json')));

test('every ranked Pokémon has its real height and the height of its sprite in PB_SIZE', () => {
  const wrong = roster
    .filter((mon) => !(PB_SIZE[mon.dex]?.[0] > 0) || PB_SIZE[mon.dex][1] !== mon.idleVis)
    .map((mon) => `${mon.key} '${mon.dex}': table ${JSON.stringify(PB_SIZE[mon.dex])}, sprite ${mon.idleVis} px`);
  assert.deepStrictEqual(wrong, []);
});

test('every form, Mega and adventure species has its real height', () => {
  const dexes = [...roster, ...adventure].flatMap((mon) => [mon.dex, mon.megaDex, mon.altMegaDex]).filter(Boolean);
  assert.deepStrictEqual(
    [...new Set(dexes)].filter((dex) => !(PB_SIZE[dex]?.[0] > 0 && PB_SIZE[dex][1] > 0)),
    [],
  );
});

test("the Adventure's menu cuts each species' picture out of a sheet it has, one frame of it", () => {
  const anims = JSON.parse(read('public/adventure/anims.json'));
  const wrong = adventure.filter(({ dex, icon }) => {
    const sheet = icon && Object.values(anims[dex]?.anims || {}).find(({ file }) => file === path.basename(icon.file));
    return icon && (!fs.existsSync(path.join(ROOT, 'public', icon.file)) || (sheet && (sheet.w !== icon.w || sheet.h !== icon.h)));
  });
  assert.deepStrictEqual(
    wrong.map((mon) => `${mon.key} ${JSON.stringify(mon.icon)}`),
    [],
  );
});

test('a female is as tall as the male', () => {
  const females = adventure.filter((mon) => mon.key.endsWith('female') && PB_SIZE[mon.dex.replace(/-f$/, '')]);
  assert.ok(females.length > 80, 'some to check');
  assert.deepStrictEqual(
    females.filter((mon) => PB_SIZE[mon.dex][0] !== PB_SIZE[mon.dex.replace(/-f$/, '')][0]).map((mon) => `${mon.key} '${mon.dex}'`),
    [],
  );
});

test('every adventure species is built from a ranked one', () => {
  const ranked = new Set(roster.map((mon) => mon.key));
  assert.deepStrictEqual(
    adventure.filter((mon) => !ranked.has(mon.key) && !ranked.has(mon.from)).map((mon) => `${mon.key} from ${mon.from}`),
    [],
  );
});

test('a Mega picked as a Pokémon of its own is as tall as the one its stone gives', () => {
  const megaOf = new Map(roster.filter((mon) => mon.megaDex && !mon.altMegaDex).map((mon) => [mon.num, mon.megaDex]));
  const own = adventure.filter((mon) => /\(Mega\b/.test(mon.name) && megaOf.has(mon.num));
  assert.ok(own.length > 5, 'some to check');
  assert.deepStrictEqual(
    own.filter((mon) => PB_SIZE[mon.dex][0] !== PB_SIZE[megaOf.get(mon.num)][0]).map((mon) => `${mon.key} '${mon.dex}'`),
    [],
  );
});

test('Primal Kyogre and Groudon outgrow their base forms', () => {
  assert.ok(PB_SIZE['0382-0001'][0] > 2 * PB_SIZE['0382'][0]);
  assert.ok(PB_SIZE['0383-0001'][0] > PB_SIZE['0383'][0]);
});

test('the Pokémon the anime shows side by side are as big as each other', () => {
  const groups = {
    'creation trio': ['0483', '0484', '0487'],
    'tower duo': ['0249', '0250'],
    'Tao trio': ['0643', '0644', '0646'],
    'rivals Electivire and Magmortar': ['0466', '0467'],
    'wolves of Galar': ['0888', '0889'],
  };
  for (const [group, dexes] of Object.entries(groups)) {
    const drawn = dexes.map((dex) => pbHeightPx(pbDrawnMetres(dex)));
    assert.ok(Math.max(...drawn) / Math.min(...drawn) < 1.25, `${group}: ${drawn.map(Math.round)} px`);
  }
  assert.deepEqual(PB_SIZE['0888-0001'], PB_SIZE['0888'], 'Zacian grows no smaller as it takes up its sword');
  assert.equal(pbDrawnMetres('0025'), PB_SIZE['0025'][0], 'Pikachu: its Pokédex height');
  assert.ok(pbDrawnMetres('0383') > 3 * pbDrawnMetres('0006'), 'Groudon towers over Charizard');
  assert.ok(Math.abs(pbDrawnMetres('0143') - 2.9) < 0.01, 'Snorlax: 2.9 m, as the anime draws it');
});

test('the weather trio is as big beside each other as in the anime', () => {
  // What is seen of them from the side, in px of their sheets: how high Groudon stands, how long Kyogre and the stretched out Rayquaza are.
  const metres = (dex, px) => (pbDrawnMetres(dex) * px) / PB_SIZE[dex][1];
  const trios = [
    [metres('0383', 47), metres('0382', 47), metres('0384', 143), 'Groudon, Kyogre, Rayquaza'],
    [metres('0383-0001', 47), metres('0382-0001', 47), metres('0384-0001', 164), 'their Primal and Mega forms'],
  ];
  for (const [groudon, kyogre, rayquaza, name] of trios) {
    assert.ok(kyogre > 1.2 * groudon && kyogre < 1.5 * groudon, `${name}: Kyogre ${kyogre} m long, Groudon ${groudon} m tall`);
    assert.ok(rayquaza > 1.4 * kyogre && rayquaza < 2.3 * groudon, `${name}: Rayquaza ${rayquaza} m long`);
  }
  assert.ok(Math.abs(trios[0][0] - 9.1) < 0.2 && Math.abs(trios[1][0] - 13) < 0.2, 'Groudon and Primal Groudon stand 9.1 m and 13 m tall');
});

test('an evolution the anime resizes is never drawn smaller than what it evolves from', () => {
  const lines = [
    '0001 0002', '0007 0008 0009', '0016 0017 0018', '0033 0034', '0173 0035 0036', '0041 0042 0169', '0052 0053',
    '0066 0067 0068', '0074 0075 0076', '0092 0093 0094', '0111 0112 0464', '0118 0119', '0239 0125 0466', '0240 0126 0467',
    '0446 0143', '0152 0153 0154', '0194 0195', '0216 0217 0901', '0440 0113 0242', '0246 0247 0248', '0252 0253 0254',
    '0255 0256 0257', '0406 0315 0407', '0396 0397 0398', '0418 0419', '0198 0430', '0451 0452', '0498 0499 0500',
    '0613 0614', '0653 0654 0655', '0656 0657 0658', '0696 0697', '0921 0922 0923',
  ];
  for (const line of lines) {
    const metres = line.split(' ').map(pbDrawnMetres);
    metres.slice(1).forEach((m, i) => assert.ok(m >= metres[i] - 1e-9, `${line}: ${metres.map((x) => +x.toFixed(2))} m`));
  }
});

test('every G-Max form is drawn as a giant, at most as tall as an arena has room for', async () => {
  const { GMAX_DEX } = await import('../../src/shared/gmax.js');
  for (const dex of Object.values(GMAX_DEX)) {
    const { scale, radius } = pbSizeOf({ dex, scale: 1, radius: 40, bodyH: 70 });
    const drawn = scale * PB_SIZE[dex][1];
    assert.ok(drawn >= pbHeightPx(17) - 0.01 && drawn <= pbHeightPx(PB_TALLEST_METRES) + 0.01, `${dex}: ${drawn} px`);
    assert.ok(radius <= PB_WIDEST_RADIUS, `${dex}: its body ${radius}`);
  }
});
