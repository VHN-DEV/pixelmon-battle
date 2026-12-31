// The Adventure's map screen (src/adventure/ow.js) played in headless Chrome from saves made for it: what the Day-Care says before it asks,
// and Mistral's cliff in a Nuzlocke with no Flying-type left.
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

const PIKACHU = { key: 'pikachu', level: 30 },
  CHARIZARD = { key: 'charizard', level: 30 };

// Runs inside the page (sent as source text): `save`, with what every save has, as the first file; gyms: how many are won.
async function writeSave({ gyms = 0, ...save }) {
  const [{ newSave, xpForLevel }, { GYMS }] = await Promise.all([import('/adventure/data.js'), import('/adventure/world.js')]);
  const whole = (mon, i) => ({ id: i + 1, hp: 1, moves: [], xp: xpForLevel(mon.level), ...mon });
  const badges = Object.keys(GYMS).filter((id) => GYMS[id].order <= gyms);
  const file = { ...newSave(), nextId: 20, starter: 'charmander', badges, ...save, party: save.party.map(whole) };
  if (save.daycare) file.daycare = { steps: 0, mon: whole(save.daycare, 9) };
  localStorage.setItem('pbrdemo.adv.slot1', JSON.stringify(file));
}

// Runs inside the page (sent as source text): opens the first file and puts the player on a tile of its map, as the map's list counts them.
async function openSave(map, x, y, face) {
  const until = async (isSo) => {
    for (let i = 0; i < 400 && !isSo(); i++) await new Promise((resolve) => setTimeout(resolve, 100));
  };
  await until(() => window.__adv);
  window.__adv.send({ t: 'advSlot', slot: '1' });
  await until(() => document.getElementById('advName').textContent && document.getElementById('advParty').children.length);
  await new Promise((resolve) => setTimeout(resolve, 1500)); // (it fades in)
  const [column, row] = window.__adv.MAPS[map].pt?.(x, y) || [x, y];
  Object.assign(window.__adv.P, { x: column * 16 + 8, y: row * 16 + 13, face });
}

// Runs inside the page (sent as source text): holds `code` down until somebody speaks, and goes through what is said, up to a choice.
async function listen(code) {
  const send = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true }));
  const box = document.getElementById('advText'), said = []; // prettier-ignore
  send('keydown', code);
  for (let quiet = 0; quiet < 15;) {
    await new Promise((resolve) => setTimeout(resolve, 120));
    const line = box.hidden ? '' : box.querySelector('span').textContent;
    quiet = line && line !== said.at(-1) ? 0 : quiet + 1;
    if (!line) continue;
    if (quiet === 0) said.push(line);
    send('keyup', code);
    send('keydown', 'KeyZ');
    send('keyup', 'KeyZ');
  }
  send('keyup', code);
  return { said, place: document.getElementById('advName').textContent };
}

/** Plays `saves` one after another on a page of its own. @returns {Promise<{said: string[], place: string}[]>} what is said in each, and where it ends */
async function playAll(chrome, server, saves, [x, y, face], key) {
  const page = await chrome.newPage(), heard = []; // prettier-ignore
  await page.goto(server.url + '/roster.json'); // (any page of the game's origin)
  for (const save of saves) {
    await page.evaluate(`(${writeSave})(${JSON.stringify(save)})`);
    await page.goto(server.url + '/adventure.html?advdebug=1');
    await page.evaluate(`(${openSave})('${save.map}', ${x}, ${y}, '${face}')`);
    heard.push(await page.evaluate(`(${listen})('${key}')`));
  }
  assert.deepStrictEqual(page.pageErrors, []);
  return heard;
}

/** `play` with a server and a browser of its own. */
async function inBrowser(play) {
  const server = await startTestServer(),
    chrome = await launchChrome({ width: 1000, height: 640 });
  try {
    await play((...args) => playAll(chrome, server, ...args));
  } finally {
    await chrome.close();
    server.stop();
  }
}

test('the Day-Care tells of a full party or too little money before it asks, and asks for the whole fee', { timeout: 200000 }, () =>
  inBrowser(async (play) => {
    const care = { map: 'route3', daycare: { key: 'eevee', level: 10 }, steps: 50, money: 50000, party: [PIKACHU] };
    const saves = [{ ...care, party: Array(6).fill(PIKACHU) }, { ...care, money: 5 }, care];
    const [full, poor, fine] = (await play(saves, [33, 13, 'up'], 'KeyZ')).map(({ said }) => said);
    assert.match(full[2], /already have six/);
    assert.match(poor[2], /costs ₽100, and you only have ₽5/);
    assert.strictEqual(fine[2], 'Take back your Eevee? It costs ₽100.');
    assert.ok(![...full, ...poor].some((line) => line.startsWith('Take back')), 'it asked for what cannot be');
  }),
);

test("Mistral's cliff lends a cloud to a Nuzlocke that has no Flying-type left, and to nobody else", { timeout: 200000 }, () =>
  inBrowser(async (play) => {
    const cliff = { map: 'mistral', gyms: 7, bag: { skysaddle: 1, keystone: 1 }, beaten: { rival_5: 1 }, party: [PIKACHU] };
    const lost = { ...cliff, mode: 'nuzlocke', nz: { rules: { cap: true }, areas: {}, fallen: [], over: false } };
    const saves = [lost, { ...lost, box: [{ ...CHARIZARD, id: 7, hp: 1, moves: [] }] }, cliff];
    const [lent, ...others] = await play(saves, [52, 17, 'right'], 'ArrowRight');
    assert.match(lent.said.join(' '), /A small cloud drifts up/);
    assert.strictEqual(lent.place, 'Route 10 Cloudway');
    for (const { said, place } of others) {
      assert.match(said.join(' '), /You would need a Sky Saddle and a Flying-type/);
      assert.strictEqual(place, 'Mistral Heights');
    }
  }),
);
