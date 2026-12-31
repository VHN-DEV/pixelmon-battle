// Each form its own moves (src/offline/js/form-moves.js), on the game's own species data: what a member's four moves become as it
// changes form in battle, for every family whose forms differ in type, Kyurem and Giratina; families of one type keep theirs.
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.join(__dirname, '../..');
const load = () => import(pathToFileURL(path.join(ROOT, 'src/offline/js/form-moves.js')).href);
// every species as main.js has them: the roster, then the legends, then the adventure's species where the key is new
const SPECIES = {};
for (const file of ['public/roster.json', 'public/legends.json', 'public/adventure/species.json']) {
  const list = require(path.join(ROOT, file));
  for (const species of Array.isArray(list) ? list : Object.values(list)) SPECIES[species.key] ||= species;
}
const names = ids => ids.map(id => id.slice(id.indexOf(':') + 1));
const moveOf = (key, id) => SPECIES[key].pool.find(move => move.id === id);

test('Arceus: an attack of the type it gave up turns into the new type, Judgment and the others stay', async () => {
  const { formMoves } = await load();
  const set = ['arceusDW:Judgment', 'gyarados:Hyper Beam', 'espeon:Shadow Ball', 'torkoal:Earth Power'];
  assert.deepStrictEqual(names(formMoves(set, SPECIES.arceus, SPECIES.arceusfire)), ['Judgment', 'Overheat', 'Shadow Ball', 'Earth Power']);
  assert.deepStrictEqual(names(formMoves(set, SPECIES.arceus, SPECIES.arceuswater)), ['Judgment', 'Hydro Pump', 'Shadow Ball', 'Earth Power']);
  const ghost = formMoves(set, SPECIES.arceus, SPECIES.arceusghost);   // (Shadow Ball is a Ghost move already: Hyper Beam takes another)
  assert.strictEqual(moveOf('arceusghost', ghost[1]).type, 'ghost');
  assert.notStrictEqual(names(ghost)[1], 'Shadow Ball');
  assert.strictEqual(formMoves(set, SPECIES.arceus, SPECIES.arceus), set);
});

test('Kyurem: its own moves swap, and the fused form turns the moves to the category its stats favour', async () => {
  const { formMoves } = await load();
  const set = SPECIES.kyurem.defaults; // Glaciate, Ice Beam, Dragon Pulse, Blizzard
  const black = formMoves(set, SPECIES.kyurem, SPECIES.kyuremblack);
  assert.deepStrictEqual(names(black).filter((name, i) => i !== 1), ['Freeze Shock', 'Dragon Claw', 'Fusion Bolt']);
  assert.deepStrictEqual([moveOf('kyuremblack', black[1]).type, moveOf('kyuremblack', black[1]).cat], ['ice', 'phys']);
  assert.deepStrictEqual(names(formMoves(set, SPECIES.kyurem, SPECIES.kyuremwhite)), ['Ice Burn', 'Ice Beam', 'Dragon Pulse', 'Fusion Flare']);
  // from Black to White: the physical moves turn special
  const white = formMoves(SPECIES.kyuremblack.defaults, SPECIES.kyuremblack, SPECIES.kyuremwhite);
  assert.ok(white.every(id => moveOf('kyuremwhite', id).cat === 'spec'), names(white).join(', '));
});

test("Rotom takes each appliance's own move in place of its Ghost move", async () => {
  const { formMoves } = await load();
  const set = ['plusle:Electro Ball', 'espeon:Shadow Ball', 'gardevoirD:Hyper Voice', 'rkMoves1127:Rising Voltage'];
  const own = { rotomheat: 'Overheat', rotomwash: 'Hydro Pump', rotomfrost: 'Blizzard', rotomfan: 'Air Slash', rotommow: 'Leaf Storm' };
  for (const [key, move] of Object.entries(own)) assert.deepStrictEqual(names(formMoves(set, SPECIES.rotom, SPECIES[key])), ['Electro Ball', move, 'Hyper Voice', 'Rising Voltage'], key);
});

test('Hoopa, Meloetta, Darmanitan, Giratina change theirs; their signature moves stay or swap as the games have them', async () => {
  const { formMoves } = await load();
  const hoopa = formMoves(['pbLegendMoves:Hyperspace Hole', 'meowstic:Shadow Ball', 'meowstic:Psychic'], SPECIES.hoopa, SPECIES.hoopaunbound);
  assert.strictEqual(names(hoopa)[0], 'Hyperspace Fury');
  assert.strictEqual(moveOf('hoopaunbound', hoopa[1]).type, 'dark');
  const pirouette = formMoves(SPECIES.meloetta.defaults, SPECIES.meloetta, SPECIES.meloettapirouette);
  assert.strictEqual(names(pirouette)[0], 'Relic Song');   // (its form change needs it)
  assert.deepStrictEqual([moveOf('meloettapirouette', pirouette[1]).type, moveOf('meloettapirouette', pirouette[1]).cat], ['fighting', 'phys']);
  // (Flare Blitz, Hammer Arm turn special; Rock Slide stays, Zen Mode has no special Rock move to take)
  assert.deepStrictEqual(names(formMoves(['infernape:Flare Blitz', 'darmanitan:Hammer Arm', 'darmanitan:Rock Slide', 'espeon:Psychic'], SPECIES.darmanitan, SPECIES.darmanitanzen)), ['Flamethrower', 'Focus Blast', 'Rock Slide', 'Psychic']);
  assert.deepStrictEqual(formMoves(SPECIES.giratina.defaults, SPECIES.giratina, SPECIES.giratinaorigin)[0], 'giratinaODW:Shadow Force');
});

test('Silvally, Zacian, Zamazenta: Multi-Attack stays (its type is the form\'s), Iron Head turns crowned', async () => {
  const { formMoves } = await load();
  const fire = formMoves(SPECIES.silvally.defaults, SPECIES.silvally, SPECIES.silvallyfire);   // Multi-Attack, Crush Claw, Air Slash, Iron Head
  assert.deepStrictEqual(names(fire).filter((name, i) => i !== 1), ['Multi-Attack', 'Air Slash', 'Iron Head']);
  assert.deepStrictEqual([moveOf('silvallyfire', fire[1]).type, moveOf('silvallyfire', fire[1]).cat], ['fire', 'phys']);
  assert.strictEqual(names(formMoves(SPECIES.zacian.defaults, SPECIES.zacian, SPECIES.zaciancrownedsword))[0], 'Behemoth Blade');
  assert.deepStrictEqual(names(formMoves(SPECIES.zamazenta.defaults, SPECIES.zamazenta, SPECIES.zamazentacrownedshield)),
    ['Heavy Slam', 'Close Combat', 'Behemoth Bash', 'Crunch']);
});

test('families whose forms share their types keep their moves', async () => {
  const { formMoves } = await load();
  for (const [from, to] of [['landorus', 'landorustherian'], ['deoxys', 'deoxysattack'], ['zygarde10', 'zygarde'], ['dialga', 'dialgaorigin'], ['palkia', 'palkiaorigin']]) {
    if (!SPECIES[from] || !SPECIES[to]) continue;
    assert.strictEqual(formMoves(SPECIES[from].defaults, SPECIES[from], SPECIES[to]), SPECIES[from].defaults, `${from} → ${to}`);
  }
});

test("Mega Zygarde: Nihil Light in the place of Land's Wrath, or of its last move", async () => {
  const { withNihilLight } = await load();
  assert.deepStrictEqual(names(withNihilLight(SPECIES.zygarde.defaults)), ['Thousand Arrows', 'High Horsepower', 'Nihil Light', 'Earth Power']);
  assert.deepStrictEqual(names(withNihilLight(['a:Bite', 'b:Dig'])), ['Bite', 'Nihil Light']);
});

test('every form gets legal moves, no move twice, from any form it came out in', async () => {
  const { formMoves } = await load();
  const families = [['arceus', ...Object.keys(SPECIES).filter(k => /^arceus./.test(k) && !SPECIES[k].skinOf)], ['kyurem', 'kyuremblack', 'kyuremwhite'],
    ['rotom', 'rotomheat', 'rotomwash', 'rotomfrost', 'rotomfan', 'rotommow'], ['oricorio', 'oricoriopompom', 'oricoriopau', 'oricoriosensu'],
    ['castform', 'castformsunny', 'castformrainy', 'castformsnowy'], ['shaymin', 'shayminsky'], ['hoopa', 'hoopaunbound'], ['meloetta', 'meloettapirouette'],
    ['darmanitan', 'darmanitanzen'], ['darmanitangalar', 'darmanitangalarzen'], ['necrozma', 'necrozmaduskmane', 'necrozmadawnwings', 'necrozmaultra'], ['giratina', 'giratinaorigin'],
    ['silvally', ...Object.keys(SPECIES).filter(k => /^silvally./.test(k) && !SPECIES[k].skinOf)],
    ['zacian', 'zaciancrownedsword'], ['zamazenta', 'zamazentacrownedshield']];
  for (const family of families) for (const from of family) for (const to of family) {
    const moves = formMoves(SPECIES[from].defaults, SPECIES[from], SPECIES[to]);
    assert.strictEqual(new Set(names(moves)).size, moves.length, `${from} → ${to}: ${names(moves)}`);
    for (const id of moves) assert.ok(SPECIES[to].pool.some(move => move.id === id) || SPECIES[from].defaults.includes(id), `${from} → ${to}: ${id}`);
  }
});

test("Judgment, Multi-Attack, Ivy Cudgel take the type of the Plate, Memory, mask held", async () => {
  const { withFormTypedMoves } = await load();
  const judgment = { name: 'Judgment', type: 'normal', power: 100 }, other = { name: 'Recover', type: 'normal' };
  const fire = withFormTypedMoves({ types: ['fire'], moves: [judgment, other] });
  assert.deepStrictEqual(fire.moves.map(move => move.type), ['fire', 'normal']);
  assert.strictEqual(judgment.type, 'normal', 'the shared move is not changed');
  const normal = { types: ['normal'], moves: [judgment] };
  assert.strictEqual(withFormTypedMoves(normal), normal);
  const multiAttack = { name: 'Multi-Attack', type: 'normal', power: 120 }, ivyCudgel = { name: 'Ivy Cudgel', type: 'grass', power: 100 };
  assert.strictEqual(withFormTypedMoves({ types: ['dragon'], moves: [multiAttack] }).moves[0].type, 'dragon');
  assert.strictEqual(withFormTypedMoves({ types: ['grass', 'water'], moves: [ivyCudgel] }).moves[0].type, 'water');
  const teal = { types: ['grass'], moves: [ivyCudgel] };
  assert.strictEqual(withFormTypedMoves(teal), teal);
});
