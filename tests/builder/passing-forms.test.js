// Forms a Pokémon only takes in battle, in headless Chrome: nobody picks them before it. Eternatus turns into Eternamax by its button, for
// a while, once; Xerneas comes out Neutral and turns Active by itself; Tatsugiri Mega Evolves by its button, no longer by a skin.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

// Runs inside the page (sent as source text): `name` goes into a 1v1; `press`: its button is pressed.
// Its dexes one after another, and what the builder offered.
async function fightInPage(name, press) {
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
  $('search').value = name;
  $('search').dispatchEvent(new Event('input'));
  const cards = document.querySelectorAll('#roster .card').length;
  document.querySelector('#roster .card').click();
  document.querySelector('#team li button').click();
  const tabs = [...document.querySelectorAll('#detail [role=tab]')].map((tab) => tab.dataset.f.replace('tab-', ''));
  const pictures = [];
  for (const tab of tabs.filter((tab) => ['forms', 'skins'].includes(tab))) {
    document.querySelector(`[data-f=tab-${tab}]`).click();
    pictures.push(...[...document.querySelectorAll('#detail [data-f^=art-]')].map((art) => art.dataset.f.replace('art-', '')));
  }
  dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

  await until(() => !$('findBtn').disabled);
  $('findBtn').click();
  const wheel = await until(() => $('mapWheel'));
  await until(() => (wheel.click(), $('mapIntro')));
  document.querySelector('#mapIntro button.primary').click();
  const { b, forms } = await until(() => window.__game);
  const mon = b.teams[0].mons[0],
    dexes = [mon.spec.dex];
  const { stepRanked } = await import('/engine.bundle.js');
  while (b.phase !== 'fight') stepRanked(b, []); // (the entry, at once)
  for (const f of b.fighters) f.maxHp = f.hp = 1e6;
  const next = async () => dexes.push(await until(() => mon.spec.dex !== dexes.at(-1) && !mon.megaing && !b.cinematic && mon.spec.dex));
  if (press) $('megaBtn').click();
  await next();
  const own = forms.get(mon);
  if (own?.sig?.lasts) {
    const lasts = own.sig.lasts;
    own.last -= lasts - 30; // (its time nearly over)
    await next();
    return {
      cards,
      tabs,
      pictures,
      dexes,
      lasts,
      over: await until(() => $('megaBtn').getAttribute('aria-disabled') === 'true' && $('megaBtn').textContent),
    };
  }
  return { cards, tabs, pictures, dexes };
}

/** Those with forms they only take in battle, and what the builder offered of them before. */
const BATTLE_FORMS = {
  necrozma: ['necrozmaultra'],
  zygarde: ['zygardecomplete', 'zygardecompleteskytemple'],
  palafin: ['palafinhero'],
  zacian: ['zaciancrownedsword'],
  zamazenta: ['zamazentacrownedshield'],
  terapagos: ['terapagosterastal', 'terapagosstellar'],
  ogerpon: ['ogerpontealtera', 'ogerponwellspringtera', 'ogerponhearthflametera', 'ogerponcornerstonetera'],
  meloetta: ['meloettapirouette'],
  darmanitan: ['darmanitanzen'],
  'darmanitan (galar)': ['darmanitangalarzen'],
  eiscue: ['eiscuenoice'],
  castform: ['castformsunny', 'castformrainy', 'castformsnowy'],
  cherrim: ['cherrimsunshine'],
  morpeko: ['morpekohangry'],
  aegislash: ['aegislashblade'],
};

// Runs inside the page: the pictures of forms and skins the builder offers of each of these, and how many cards `search` finds
async function offersInPage(names, search) {
  const $ = (id) => document.getElementById(id);
  while (!document.querySelector('#roster .card')) await new Promise((done) => setTimeout(done, 20));
  const find = (name) => {
    $('search').value = name;
    $('search').dispatchEvent(new Event('input'));
    return document.querySelectorAll('#roster .card').length;
  };
  const offers = {};
  for (const name of names) {
    find(name);
    document.querySelector('#roster .card').click();
    document.querySelector('#team li button').click();
    offers[name] = ['forms', 'skins'].flatMap((tab) => {
      document.querySelector(`[data-f=tab-${tab}]`)?.click();
      return [...document.querySelectorAll('#detail [data-f^=art-]')].map((art) => art.dataset.f.replace('art-', ''));
    });
    [...document.querySelectorAll('#detail button')].find((b) => b.textContent.includes('Bỏ khỏi đội')).click();
  }
  return { offers, found: find(search) };
}

test('no form that is only taken in battle is offered before it', { timeout: 120_000 }, async () => {
  const server = await startTestServer();
  const chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(server.url);
    const { offers, found } = await page.evaluate(`(${offersInPage})(${JSON.stringify(Object.keys(BATTLE_FORMS))}, 'crowned')`);
    for (const [name, forms] of Object.entries(BATTLE_FORMS))
      assert.deepStrictEqual(
        offers[name].filter((art) => forms.includes(art)),
        [],
        name,
      );
    assert.ok(offers.zygarde.includes('zygarde10'), 'its other forms still are');
    assert.strictEqual(found, 2, 'the name of such a form finds the two that take it');
    assert.deepStrictEqual(page.pageErrors, []);
  } finally {
    await chrome.close();
    server.stop();
  }
});

test('Eternamax, Active Xerneas and Mega Tatsugiri come about in battle, not in the builder', { timeout: 300_000 }, async () => {
  const server = await startTestServer();
  const chrome = await launchChrome();
  const fight = async (...asked) => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/?debug=1`);
    const result = await page.evaluate(`(${fightInPage})(${asked.map((value) => JSON.stringify(value)).join(', ')})`);
    assert.deepStrictEqual(page.pageErrors, []);
    await page.close();
    return result;
  };
  try {
    const [eternatus, xerneas, tatsugiri] = await Promise.all([
      fight('eternatus', true),
      fight('xerneas', false),
      fight('tatsugiri', true),
    ]);
    assert.deepStrictEqual(eternatus.dexes, ['0890', '0890-0001', '0890'], 'Eternamax for a while');
    assert.deepStrictEqual([eternatus.cards, eternatus.lasts, eternatus.over], [1, 900, 'Darkest Day ✓']);
    assert.ok(!eternatus.tabs.includes('forms'), 'Eternamax is not picked before the battle');
    assert.deepStrictEqual(xerneas.dexes, ['0716-0001', '0716'], 'Neutral, then Active');
    assert.deepStrictEqual([xerneas.cards, xerneas.pictures.includes('xerneasneutral')], [1, false]);
    assert.deepStrictEqual(tatsugiri.dexes, ['0978', '0978-0003'], 'Mega Evolved');
    assert.deepStrictEqual([tatsugiri.cards, tatsugiri.pictures.includes('tatsugirimega')], [1, false]);
  } finally {
    await chrome.close();
    server.stop();
  }
});
