// Zygarde's forms in a battle, in headless Chrome: the Zygarde Cube turns it between 50% and 10%, below half its HP it is Complete by
// itself, and only from there it Mega Evolves; as Mega it has Nihil Light.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');
const { setUpDuels } = require('../browser/duels');

// Runs inside the page (sent as source text): Zygarde goes into a 1v1. What the button said and its dex at each step
async function fightInPage() {
  const until = async (ready) => {
    for (let waitedMs = 0; waitedMs < 60_000; waitedMs += 20) {
      const value = ready();
      if (value) return value;
      await new Promise((done) => setTimeout(done, 20));
    }
    throw new Error(`timed out: ${ready}`);
  };
  const $ = (id) => document.getElementById(id);
  const pressText = (selector, text) => [...document.querySelectorAll(selector)].find((b) => b.textContent.trim() === text).click();
  await until(() => document.querySelector('#roster .card'));
  pressText('#formats button', '1v1');
  $('search').value = 'zygarde';
  $('search').dispatchEvent(new Event('input'));
  document.querySelector('#roster .card').click();
  document.querySelector('#team li button').click();
  dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  await until(() => !$('findBtn').disabled);
  $('findBtn').click();
  const wheel = await until(() => $('mapWheel'));
  await until(() => (wheel.click(), $('mapIntro')));
  document.querySelector('#mapIntro button.primary').click();
  const { b } = await until(() => window.__game);
  const { stepRanked } = await import('/engine.bundle.js');
  while (b.phase !== 'fight') stepRanked(b, []); // (the entry, at once)
  for (const f of b.fighters) f.maxHp = f.hp = 1e6;
  const mon = b.teams[0].mons[0],
    steps = [];
  const share = () => Math.round((mon.hp / mon.maxHp) * 100);
  const told = async (sign) =>
    steps.push([mon.spec.dex, await until(() => $('megaBtn').textContent.includes(sign) && $('megaBtn').textContent), share()]);
  const turned = (dex) => until(() => mon.spec.dex === dex && !mon.megaing && !b.cinematic);
  await told('10%');
  $('megaBtn').click();
  await turned('0718-0001');
  await told('50%');
  mon.hp = mon.maxHp * 0.4; // (while the Cube is still cooling down)
  await turned('0718-0002');
  await told('Mega');
  const moves = [mon.moves.map((move) => move.name)];
  $('megaBtn').click();
  await turned('0718-0005');
  await told('✓');
  return { steps, moves: [...moves, mon.moves.map((move) => move.name)] };
}

test('Zygarde: 50% and 10% by the Cube, Complete below half its HP, Mega only from there', { timeout: 280_000 }, async () => {
  const server = await startTestServer();
  const chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/?debug=1`);
    const { steps, moves } = await page.evaluate(`(${fightInPage})()`);
    assert.deepStrictEqual(page.pageErrors, []);
    await page.close();
    assert.deepStrictEqual(
      steps.map(([dex]) => dex),
      ['0718', '0718-0001', '0718-0002', '0718-0005'],
    );
    assert.match(steps[0][1], /^Zygarde Cube/, 'its Mega Evolution waits for the Complete Forme');
    assert.ok(steps[2][2] <= 45, `HP kept in proportion: ${steps[2][2]}%`);
    const [complete, mega] = moves;
    assert.ok(mega.includes('Nihil Light') && !mega.includes("Land's Wrath"), `${mega}`);
    assert.ok(!complete.includes('Nihil Light'), `${complete}`);
  } finally {
    await chrome.close();
    server.stop();
  }
});

// Runs inside the page: Nihil Light whole on a foe that takes it plainly and on one that resists it, then cut short while its beam is on
function nihilLightInPage() {
  const { duel, play, start } = window,
    id = 'pbLegendMoves:Nihil Light';
  const use = (type, options) => {
    const set = duel('zygardemega', id, { chance: true });
    set.foe.types = [type];
    return play(set, set.moves[0], options);
  };
  const { b, user, foe, moves } = duel('zygardemega', id, { chance: true });
  foe.maxHp = foe.hp = 1e5;
  start(b, user, foe, moves[0]);
  for (let i = 0; i < 70; i++) b.step();
  const held = !!foe.scripted;
  b.abort(user);
  for (let i = 0; i < 5; i++) b.step();
  return { plain: use('normal'), resisted: use('steel'), held, freed: !foe.scripted && !foe.ghost && foe.sx === 1 };
}

test('Nihil Light: the damage of its power, and its hold on the target ends with it', { timeout: 120_000 }, async () => {
  const server = await startTestServer();
  const chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(server.url);
    await page.evaluate(`(${setUpDuels})(["zygardemega"], ["slowbro"])`);
    const { plain, resisted, held, freed } = await page.evaluate(`(${nihilLightInPage})()`);
    assert.ok(plain.ended && plain.damage > 0, JSON.stringify(plain));
    assert.ok(Math.abs(resisted.damage / plain.damage - 0.5) < 0.1, `type counts: ${resisted.damage} of ${plain.damage}`);
    assert.ok(plain.damage < 1e5 * 0.15, `not a share of the target's HP: ${plain.damage}`);
    assert.deepStrictEqual([held, freed], [true, true]);
    assert.deepStrictEqual(page.pageErrors, []);
  } finally {
    await chrome.close();
    server.stop();
  }
});
