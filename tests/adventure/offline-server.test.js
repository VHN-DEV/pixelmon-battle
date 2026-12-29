// The Adventure's offline server (src/offline/js/adventure-offline.js), asked directly over its stand-in WebSocket, in headless Chrome.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

// Runs inside the page (sent as source text): battles won one after another, and the save after each.
async function winInPage(save, battles) {
  const { newSave, xpForLevel } = await import('/adventure/data.js');
  const party = save.party.map((mon, i) => ({ id: i + 1, hp: 1, moves: [], xp: xpForLevel(mon.level), ...mon }));
  localStorage.setItem('pbrdemo.adv.slot1', JSON.stringify({ ...newSave(), nextId: 10, ...save, party }));
  localStorage.setItem('pbrdemo.adv.cur', '"1"');
  await new Promise((resolve) => {
    document.head.append(Object.assign(document.createElement('script'), { src: '/offline/js/adventure-offline.js', onload: resolve }));
  });
  const socket = new WebSocket(`ws://${location.host}`);
  await new Promise((resolve) => (socket.onopen = resolve));
  const ask = (message) =>
    new Promise((resolve) => {
      socket.onmessage = ({ data }) => resolve(JSON.parse(data));
      socket.send(JSON.stringify(message));
    });
  const saves = [];
  for (const id of battles) {
    const battle = await ask({ t: 'advTrainer', id, map: 'home', rematch: true });
    saves.push((await ask({ t: 'advResult', id: battle.id, won: true, used: [1] })).save);
  }
  return saves;
}

async function win(save, battles) {
  const server = await startTestServer();
  const chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(server.url + '/roster.json'); // (any page of the game's origin)
    return await page.evaluate(`(${winInPage})(${JSON.stringify(save)}, ${JSON.stringify(battles)})`);
  } finally {
    await chrome.close();
    server.stop();
  }
}

test('each League rerun won owes the Hall of Fame again and starts a new round', async () => {
  const saves = await win({ party: [{ key: 'charizard', level: 70 }] }, ['elite_petra', 'champion_calder', 'champion_calder']);
  assert.deepStrictEqual(
    saves.map(({ flags }) => [flags.leagueAgain, flags['league2:elite_petra']]),
    [
      [undefined, true],
      [1, undefined],
      [2, undefined],
    ],
  );
});

test('Nincada leaves a Shedinja when it evolves, for a Poké Ball and a place in the party', async () => {
  const nincada = { key: 'nincada', level: 19 };
  const partyAfter = async (bag, others = []) => {
    const [{ party, bag: left }] = await win({ party: [nincada, ...others], bag }, ['champion_calder']);
    return [party.map(({ key }) => key).filter((key) => key !== 'charizard'), left.pokeball];
  };
  assert.deepStrictEqual(await partyAfter({ pokeball: 2 }), [['ninjaskAP', 'shedinjaNM'], 1]);
  assert.deepStrictEqual(await partyAfter({}), [['ninjaskAP'], undefined]);
  assert.deepStrictEqual(await partyAfter({ pokeball: 2 }, Array(5).fill({ key: 'charizard', level: 70 })), [['ninjaskAP'], 2]);
});

test("the looks our engine patch puts right are left out of the adventure, whose engine is the site's own", async () => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  try {
    const page = await chrome.newPage();
    await page.goto(server.url + '/roster.json');
    const [game, adventure] = await page.evaluate(`(async () => {
      const pinMissiles = async () => {
        const [roster, species] = await Promise.all(['/roster.json', '/adventure/species.json'].map(async (list) => (await fetch(list)).json()));
        return [roster.find((mon) => mon.key === 'beedrill'), species.beedrillmega].map((mon) => mon.pool.find((move) => move.id.endsWith(':Pin Missile')).id);
      };
      const before = await pinMissiles();
      await new Promise((resolve) => document.head.append(Object.assign(document.createElement('script'), { src: '/offline/js/adventure-offline.js', onload: resolve })));
      return [before, await pinMissiles()];
    })()`);
    assert.deepStrictEqual(game, ['beedrill:Pin Missile', 'beedrill:Pin Missile']);
    assert.deepStrictEqual(adventure, ['jolteon:Pin Missile', 'jolteon:Pin Missile']);
  } finally {
    await chrome.close();
    server.stop();
  }
});

test("a move only this game's own engine has is neither learned nor kept: the site's engine, which fights here, leaves it out", async () => {
  const party = [
    { key: 'onix', level: 20, moves: ['pbCommonMoves:Bind', 'steelix:Iron Tail'] },
    { key: 'glaceon', level: 20, moves: ['pbLugiaMoves:Secret Power'] },
    { key: 'rockruff', level: 5 }, // (learns on the way up)
  ];
  const [save] = await win({ party }, ['champion_calder']);
  for (const { key, moves } of save.party) assert.ok(!moves.some((id) => id.startsWith('pb')), `${key}: ${moves}`);
  assert.ok(save.party[0].moves.includes('steelix:Iron Tail'));
  assert.ok(save.party[1].moves.length > 0, 'Glaceon has none left');
  assert.ok(!(save.learn || []).some(({ move }) => move.startsWith('pb')));
});
