// Every Pokémon fights with the base stats and the weight on its card (main.js pokemonCard), its Mega forms with theirs (engine patch
// 105-told-stats): read out of the engine's own table of the species it has made ready to fight, in headless Chrome.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

/** Runs in the page. @returns {{checked: number, megas: number, wrong: string[]}} */
async function compareCards() {
  // (the engine, telling its table: a module of its own, so what it imports needs a full address. In it: ca, the species ready to fight;
  // UFa, which fetches the adventure species; hNa, which gives those a battle has their place in the table)
  const source = (await (await fetch('/engine.bundle.js')).text()).replace(/(from|import\()\s*(["'])\//g, (_, word, quote) => word + quote + location.origin + '/');
  const tell = ';globalThis.fighting = ca; globalThis.fetchAdventure = UFa; globalThis.makeReady = hNa;';
  const engine = await import(URL.createObjectURL(new Blob([source, tell], { type: 'text/javascript' })));
  const { INFO: ranked } = await import('/shared/roster.js');
  const adventure = await window.fetchAdventure();
  window.makeReady(Object.keys(adventure));
  const cards = { ...adventure, ...ranked };
  const tableKey = (key) => engine.rankedKey(key, cards[key].defaults, ranked[key] ? [] : ['ownmoves']);
  const wrong = [], hp = (base) => Math.floor((2 * base + 31) / 2) + 60;
  const compare = (name, stats, weight, spec) => {
    if (!spec || !stats) return wrong.push(`${name}: ${spec ? 'no stats on its card' : 'not in the table'}`);
    for (const stat of ['atk', 'def', 'spa', 'spd', 'spe']) if (stats[stat] !== spec.base[stat]) wrong.push(`${name}: ${stat} ${stats[stat]}, fights with ${spec.base[stat]}`);
    // (the engine gives every Pokémon 35 % more HP)
    if (Math.abs(hp(spec.base.hp) / hp(stats.hp) - 1.35) > 0.02) wrong.push(`${name}: HP ${stats.hp}, fights with ${spec.base.hp}`);
    if (weight && weight !== spec.weight) wrong.push(`${name}: ${weight} kg, fights with ${spec.weight}`);
  };
  let megas = 0;
  for (const [key, card] of Object.entries(cards)) {
    const spec = window.fighting[tableKey(key)];
    compare(key, card.stats, card.weight * ({ 'Light Metal': 0.5, 'Heavy Metal': 2 }[card.ability] || 1), spec);
    const { megaStats, megaWeight, altMegaStats, altMegaWeight } = card.megaStats ? card : cards[card.skinOf] || card;
    // (the second Mega of Garchomp and of Lucario is an entry of its own)
    const second = Object.values(adventure).find(({ altMegaOf }) => altMegaOf === (card.skinOf || key));
    for (const [form, stats, weight] of [[spec?.mega, megaStats, megaWeight], [spec?.megaAlt, altMegaStats || second?.stats, altMegaWeight || second?.weight]]) {
      if (form) megas++, compare(`${key}'s ${form}`, stats, weight, window.fighting[form]);
    }
  }
  return { checked: Object.keys(cards).length, megas, wrong };
}

test('every Pokémon fights with the stats and the weight on its card, its Mega forms too', { timeout: 120000 }, async () => {
  const server = await startTestServer(), chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    const { checked, megas, wrong } = await page.evaluate(`(${compareCards})()`);
    assert.ok(checked > 1200 && megas > 40, `${checked} Pokémon and ${megas} Megas checked`);
    assert.deepStrictEqual(wrong, []);
  } finally {
    await chrome.close();
    server.stop();
  }
});
