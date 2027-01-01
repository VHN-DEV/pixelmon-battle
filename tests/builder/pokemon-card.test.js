// The Pokémon's card in its detail screen (main.js pokemonCard), in headless Chrome: a press turns it over to the hexagon of its base
// stats, a colour each, its facts, the line it evolves in with the items that takes and what it is weak to; everything on it has room on
// every screen. A press on another of that line opens its detail, a Mega Evolution's too, and on a form of one only looked at, that
// form's; a member changes into it.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

const SCREENS = { computer: [1400, 900, false], upright: [390, 844, true], 'small and upright': [360, 640, true], sideways: [844, 390, true], 'small and sideways': [667, 375, true] };
// The most weak spots, the longest name, a stat off the chart, the most evolutions, the longest line with two Megas, three branches
const HARD = ['Abomasnow', 'Ogerpon (Hearthflame Mask)', 'Blissey', 'Eevee', 'Charizard', 'Applin'];

// Both run inside the page (sent as source text)
/** Opens the Pokémon's detail and turns its card over: what its two sides show. */
async function readCard(name) {
  const until = async (ready) => {
    for (let waitedMs = 0; waitedMs < 60_000; waitedMs += 20) {
      const value = ready();
      if (value) return value;
      await new Promise((done) => setTimeout(done, 20));
    }
    throw new Error(`timed out: ${ready}`);
  };
  const $ = (selector) => document.querySelector(selector), all = (selector) => [...document.querySelectorAll(selector)];
  await until(() => $('#roster .card'));
  if (!$('#detail').hidden) {
    const closed = new Promise((done) => addEventListener('popstate', done, { once: true })); // (it closes by going back)
    dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await closed;
    await until(() => $('#detail').hidden);
  }
  while ($('#team .rmx')) $('#team .rmx').click();
  $('#search').value = name;
  $('#search').dispatchEvent(new Event('input'));
  $('#roster .card').click();
  $('#team li button').click();
  $('[data-f=tab-info]').click();
  const { INFO } = await import('/shared/roster.js'), mon = Object.values(INFO).find((info) => info.name === name);
  const front = !$('.pokefront').inert && $('.pokeback').inert;
  $('[data-f=turn]').click();
  await until(() => $('.pokeweak img') && all('.pokeline img').every((img) => img.complete));
  return {
    turnsOver: front && $('.pokefront').inert && !$('.pokeback').inert && $('[data-f=turn]').getAttribute('aria-pressed') === 'true',
    avatar: !!$('#detail .dhead > :is(img, canvas)'),
    stats: mon?.stats,
    shown: Object.fromEntries(all('.stathex text').map((text) => [text.firstChild.data.trim(), Number(text.querySelector('.value').textContent)])),
    colours: new Set(all('.stathex .slice').map((slice) => getComputedStyle(slice).fill)).size,
    line: all('.pokestep').map((step) => {
      const item = step.querySelector('i img'), stage = step.querySelector('.linemon');
      return (item ? `${item.naturalWidth ? '' : 'no picture of '}${item.alt} › ` : '') + stage.textContent + (stage.querySelector('img, canvas') ? '' : ' without a portrait');
    }),
    weak: all('.pokeweak span').map((chip) => chip.title + chip.textContent),
  };
}
/** From Lucario's turned card through its line and back, then through the forms of a Lycanroc not in the team: what each press shows. */
async function walkThroughDetails() {
  const $ = (selector) => document.querySelector(selector);
  const shown = () => `${$('#detailTitle').textContent}, ${$('.rmbtn') ? 'in the team' : 'looked at'}${$('.pokecard.turned') ? ', turned' : ''}`;
  const press = (selector) => ($(selector).click(), shown());
  const seen = {
    riolu: press('.pokeline [data-f=line-riolu]'),
    lucario: press('.pokeline [data-f=line-lucario]'),
    megaZ: press('.pokestage:last-child .pokestep:last-child .linemon'),
    mega: press('.pokestage:last-child .pokestep:first-child .linemon'),
  };
  while (!$('.pokeart canvas') && !$('.pokeart img')?.naturalWidth) await new Promise((done) => setTimeout(done, 20));
  seen.picture = $('.pokeart img')?.getAttribute('src'); // (not the figure it fights as, which is a canvas)
  const texts = (selector) => [...document.querySelectorAll(selector)].map((part) => part.textContent);
  seen.megaCard = [texts('#detail [role=tab]'), texts('.stathex .value'), texts('.pokefacts dd').slice(0, 2), texts('.abil b'), $('.linemon.own').title].flat().join(', ');
  seen.back = press('[data-f=ofbtn]');
  history.back();
  await new Promise((done) => addEventListener('popstate', done, { once: true }));
  seen.closed = $('#detail').hidden;
  $('#search').value = 'lycanroc';
  $('#search').dispatchEvent(new Event('input'));
  $('#roster .card .infobtn').click();
  $('[data-f=tab-forms]').click();
  seen.formPictures = [...document.querySelectorAll('.artgrid button')].map((form) => form.querySelector('img')?.getAttribute('src'));
  seen.forms = [...document.querySelectorAll('.artgrid button')].map((form) => press(`[data-f=${form.dataset.f}]`));
  seen.added = press('.addbtn');
  seen.changed = press('.artgrid button');
  seen.team = document.querySelectorAll('#team .rmx').length;
  return seen;
}
/** What does not fit: text or pictures over the edge of the card's two sides, or of the screen. */
function overflowing() {
  const card = document.querySelector('.pokecard').getBoundingClientRect(), back = document.querySelector('.pokeback');
  const over = [...document.querySelectorAll('.pokepanel, .pokefacts dd, .pokename')].filter((part) => part.scrollWidth > part.clientWidth + 1 && getComputedStyle(part).display !== 'inline');
  if (back.scrollHeight > back.clientHeight + 1) over.push(back);
  if (card.left < 0 || card.right > innerWidth) over.push(document.querySelector('.pokecard'));
  return over.map((part) => `${part.className || part.tagName} (${part.textContent.replace(/\s+/g, ' ')})`);
}

test('the card turns over to the stats, the facts and the weak spots of its Pokémon', { timeout: 300_000 }, async () => {
  const server = await startTestServer(), chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    const showOn = ([width, height, mobile]) => page.send('Emulation.setDeviceMetricsOverride', { width, height, mobile, deviceScaleFactor: 1 });
    await showOn(SCREENS.upright);
    await page.goto(`${server.url}/?debug=1`);
    const { stats, shown, ...card } = await page.evaluate(`(${readCard})("Lucario")`);
    assert.deepStrictEqual(shown, { HP: stats.hp, Atk: stats.atk, Def: stats.def, SpA: stats.spa, SpD: stats.spd, Spe: stats.spe });
    assert.deepStrictEqual(card, {
      turnsOver: true,
      avatar: true,
      colours: 6,
      line: ['Riolu', 'Lucario', 'Lucarionite › Mega', 'Lucarionite Z › Mega Z'],
      weak: ['fire×2', 'fighting×2', 'ground×2'],
    });
    assert.deepStrictEqual(await page.evaluate(`(${walkThroughDetails})()`), {
      riolu: 'Riolu, looked at, turned',
      lucario: 'Lucario, in the team, turned',
      megaZ: 'Mega Lucario Z, looked at, turned',
      mega: 'Mega Lucario, looked at, turned',
      picture: '/assets/cards/0448m.gif',
      megaCard: 'Thông tin, 70, 145, 88, 112, 70, 140, 1,3 m, 57,5 kg, Ability: Adaptability, Mega Lucario',
      back: 'Lucario, in the team, turned',
      closed: true,
      formPictures: ['0745m', '0745', '0745-0002'].map((dex) => `/assets/cards/${dex}.gif`),
      forms: ['Lycanroc', 'Lycanroc (Midday)', 'Lycanroc (Dusk)'].map((form) => `${form}, looked at`),
      added: 'Lycanroc (Dusk), in the team',
      changed: 'Lycanroc, in the team',
      team: 2,
    });
    for (const name of HARD) {
      await page.evaluate(`(${readCard})(${JSON.stringify(name)})`);
      for (const [screen, size] of Object.entries(SCREENS)) {
        await showOn(size);
        await page.evaluate('new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))');
        assert.deepStrictEqual({ name, screen, over: await page.evaluate(`(${overflowing})()`) }, { name, screen, over: [] });
      }
    }
    assert.deepStrictEqual(page.pageErrors, []);
  } finally {
    await chrome.close();
    server.stop();
  }
});
