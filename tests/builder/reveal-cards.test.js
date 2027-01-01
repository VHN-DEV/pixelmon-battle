// The cards dealt before a battle (main.js revealTeams), in headless Chrome: both sides have as many places as the larger team has Pokémon,
// one card alone stands in the middle of its row, and everything has room on every screen.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

const SCREENS = {
  computer: [1280, 800],
  upright: [390, 844],
  'small and upright': [360, 640],
  sideways: [844, 390],
  'small and sideways': [667, 375],
};
/** Sizes of the two teams, and the places each side then has, row by row (e: an empty one, P: a Pokémon). */
const BATTLES = [
  [1, 1, 'P', 'P'],
  [1, 3, 'ePe', 'PPP'],
  [4, 2, 'PP PP', 'PP ee'],
  [5, 3, 'PPP PP', 'PPP ee'],
  [6, 6, 'PPP PPP', 'PPP PPP'],
];

// Both run inside the page (sent as source text)
/** Deals the cards of a Custom battle, `mine` Pokémon against `theirs`. */
async function deal(mine, theirs) {
  const until = async (ready) => {
    for (let waitedMs = 0; waitedMs < 60_000; waitedMs += 50) {
      const value = ready();
      if (value) return value;
      await new Promise((done) => setTimeout(done, 50));
    }
    throw new Error(`timed out: ${ready}`);
  };
  const $ = (id) => document.getElementById(id);
  await until(() => document.querySelector('#roster .card'));
  [...document.querySelectorAll('#formats button')].find((button) => button.textContent.trim() === 'Custom').click();
  const size = (team, count) => {
    const select = [...document.querySelectorAll('select')].filter((one) => /^\d Pokémon$/.test(one.options[0]?.text))[team];
    select.value = count;
    select.dispatchEvent(new Event('change'));
  };
  size(0, mine);
  size(1, theirs);
  for (let i = 0; i < mine; i++) document.querySelectorAll('#roster .card')[i].click();
  await until(() => !$('findBtn').disabled);
  $('findBtn').click();
  const wheel = await until(() => $('mapWheel'));
  await until(() => (wheel.click(), $('mapIntro')));
  document.querySelector('#mapIntro button.primary').click();
  await until(() => document.querySelector('#reveal .rcard'));
}
/** The places of each side, row by row, and what has no room: cards over the edge of the screen, on each other, on the VS or a heading. */
function readCards() {
  const box = document.querySelector('#reveal').cloneNode(true); // (the real one leaves when the battle begins)
  for (const old of document.querySelectorAll('#reveal')) old.remove();
  document.body.append(box);
  box.insertAdjacentHTML('beforeend', '<style>#reveal, #reveal * { animation: none !important; }</style>');
  const sides = [...box.querySelectorAll('.rside')].map((side) => {
    const rows = new Map();
    for (const card of side.querySelectorAll('.rcard')) {
      const top = Math.round(card.getBoundingClientRect().top);
      rows.set(top, (rows.get(top) || '') + (card.matches('.rempty') ? 'e' : 'P'));
    }
    return [...rows.values()].join(' ');
  });
  const parts = [...box.querySelectorAll('.rcard, .vsmark, .rhead b, .rstat')].map((part) => {
    const range = document.createRange();
    range.selectNodeContents(part); // (the text, not the line it is on)
    return [part.className || part.textContent, (part.matches('.rcard') ? part : range).getBoundingClientRect()];
  });
  const crowded = parts.flatMap(([name, a], i) => [
    ...(a.left < 0 || a.top < 0 || a.right > innerWidth || a.bottom > innerHeight ? [`${name} over the edge`] : []),
    ...parts.slice(i + 1).flatMap(([other, b]) => {
      const meet = Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
      return meet ? [`${name} on ${other}`] : [];
    }),
  ]);
  return { sides, crowded };
}
/** Waits until the cards leave; whether the battle's picture is there in that very frame, not a black screen. */
function seeCardsLeave() {
  return new Promise((done) => {
    const look = () => {
      const pixel = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d');
      pixel.drawImage(document.querySelector('#c'), 0, 0, 1, 1);
      done([...pixel.getImageData(0, 0, 1, 1).data.slice(0, 3)].some((light) => light > 0));
    };
    new MutationObserver((changes, watch) => {
      if (document.querySelector('#reveal')) return;
      watch.disconnect();
      requestAnimationFrame(look);
    }).observe(document.body, { childList: true });
  });
}

test('both sides have as many places as the larger team, with room on every screen', { timeout: 240_000 }, async () => {
  const server = await startTestServer();
  const chrome = await launchChrome();
  try {
    for (const [mine, theirs, ...places] of BATTLES) {
      const page = await chrome.newPage();
      await page.goto(server.url);
      await page.evaluate(`(${deal})(${mine}, ${theirs})`);
      for (const [screen, [width, height]] of Object.entries(SCREENS)) {
        await page.send('Emulation.setDeviceMetricsOverride', { width, height, mobile: width < 1000, deviceScaleFactor: 1 });
        const { sides, crowded } = await page.evaluate(`(${readCards})()`);
        assert.deepStrictEqual(sides, places, `${mine} against ${theirs}, ${screen}`);
        assert.deepStrictEqual(crowded, [], `${mine} against ${theirs}, ${screen}`);
      }
      assert.deepStrictEqual(page.pageErrors, []);
      await page.close();
    }
  } finally {
    await chrome.close();
    server.stop();
  }
});

test('the battle is there as soon as the cards leave', { timeout: 120_000 }, async (t) => {
  const server = await startTestServer();
  t.after(server.stop);
  const chrome = await launchChrome();
  t.after(() => chrome.close());
  const page = await chrome.newPage();
  await page.goto(server.url);
  await page.evaluate(`(${deal})(1, 1)`);
  assert.ok(await page.evaluate(`(${seeCardsLeave})()`));
  assert.deepStrictEqual(page.pageErrors, []);
});
