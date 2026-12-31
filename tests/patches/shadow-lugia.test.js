// Shadow Lugia's Shadow Blast and Shadow Storm, the Recover of both Lugias, and the moves both Lugias act out in the poses of the Shadow Lugia sheet (engine patch 119-shadow-lugia), in
// the engine, in headless Chrome. (How a player gets the move: tests/builder/skin-moves.test.js.)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, playAll, compareLooks, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const read = (file) => fs.readFileSync(path.join(__dirname, '../..', file), 'utf8');
const POSES = JSON.parse(read('public/adventure/anims.json'));
const ACTS = new Function('PB_LS_LOOKS', 'pbPkActing', 'pbBzHasPoses', `${read('engine/patches/119-shadow-lugia/acted-looks.js')}; return PB_SL_ACTS;`)({}, () => {}, () => {}); // prettier-ignore
const SHEET = ['FrontBeat', 'WingsBurst', 'DartFlight'];
const RUSHES = ['Double-Edge', 'Take Down', 'Giga Impact', 'Sky Attack'];

// Runs inside the page (sent as source text): Shadow Blast at a foe `apart` px away in the direction `turn`, and what it leaves behind.
function blastInPage(shots) {
  const { duel, start } = window;
  return shots.map(([rival, apart, turn]) => {
    const { b, user, foe, moves } = duel('lugiashadow', 'pbShadowLugiaMoves:Shadow Blast', { foes: [rival] }),
      { bounds } = b,
      [dx, dy] = [Math.cos(turn) * apart, Math.sin(turn) * apart],
      [x, y] = [(bounds.minX + bounds.maxX) / 2, (bounds.minY + bounds.maxY) / 2],
      isCritical = [],
      { hit } = b;
    b.hit = (by, on, move, how) => (isCritical.push(!!how.highCrit), hit.call(b, by, on, move, how));
    Object.assign(user, { x: x - dx / 2, y: y - dy / 2 });
    Object.assign(foe, { maxHp: 1e5, hp: 1e5, x: x + dx / 2, y: y + dy / 2 });
    const home = user.z,
      poses = new Set();
    let highest = 0;
    start(b, user, foe, moves[0]);
    for (let i = 0; user.action && i < 400; i++) {
      b.step();
      poses.add(user.anim);
      highest = Math.max(highest, user.z);
    }
    const { scripted, z } = user;
    return { ended: !user.action, damage: 1e5 - foe.hp, isCritical, climbed: highest - home, back: Math.abs(z - home), scripted, isWide: !!b.camWide, poses: [...poses] };
  });
} // prettier-ignore

// Runs inside the page (sent as source text): Shadow Storm at a foe `apart` px away, another one of its side standing `aside` px from that.
function stormInPage(shots) {
  const { duel, start } = window;
  return shots.map(([rival, apart, aside]) => {
    const { b, user, foe, moves } = duel('lugiashadow', 'pbShadowLugiaMoves:Shadow Storm', { foes: [rival] }),
      other = duel('lugiashadow', 'pbShadowLugiaMoves:Shadow Storm', { foes: ['slowbro'] }).foe,
      { bounds } = b,
      [x, y] = [(bounds.minX + bounds.maxX) / 2, bounds.minY + 40];
    Object.assign(user, { x: x - apart / 2, y });
    Object.assign(foe, { maxHp: 1e5, hp: 1e5, x: x + apart / 2, y });
    Object.assign(other, { b, maxHp: 1e5, hp: 1e5, x: foe.x, y: y + aside });
    b.fighters.push(other);
    start(b, user, foe, moves[0]);
    let highest = 0;
    for (let i = 0; user.action && i < 400; i++) {
      b.step();
      highest = Math.max(highest, foe.z);
    }
    const ended = !user.action;
    for (let i = 0; i < 90; i++) b.step();
    return { ended, damage: 1e5 - foe.hp, beside: 1e5 - other.hp, highest, isDown: foe.z < 25, isWide: !!b.camWide, held: user.freezeFrame ?? null };
  });
} // prettier-ignore

test('the parts of poses that act out a move are there on both Lugias', () => {
  for (const dex of ['0249s', '0249-0001s'])
    for (const [name, moveActs] of Object.entries(ACTS))
      for (const act of moveActs.filter(Boolean)) {
        assert.ok(0 in act, `${name}: something to do from the start`);
        for (const [pose, first, last] of Object.values(act)) assert.ok(first <= last && last < POSES[dex].anims[pose]?.durations.length, `${dex}: ${name}: ${pose} ${first}-${last}`); // prettier-ignore
      }
});

test('the drawings of the blast are on its sheet', () => {
  const { blast } = JSON.parse(read('public/assets/fx/shadow-lugia-smash.json'));
  assert.deepEqual(Object.fromEntries(Object.entries(blast).map(([part, pieces]) => [part, pieces.length])), { swirl: 4, crown: 1, ball: 4, front: 6, left: 3, right: 3, wisps: 2 }); // prettier-ignore
});

test("Shadow Lugia's moves", { timeout: 600000 }, async (t) => {
  const server = await startTestServer(),
    chrome = await launchChrome();
  /** A page of its own, ready for duels. */
  const duels = async () => {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["lugia", "lugiashadow"], ["slowbro", "wailord", "ribombee"])`);
    return page;
  };
  try {
    await Promise.all([
      t.test('each is played to its end in the poses of the sheet, and leaves it as it was', () =>
        Promise.all(
          [
            ['lugia', ['Recover', ...Object.keys(ACTS)]],
            ['lugiashadow', ['Shadow Blast', 'Shadow Storm', 'Recover', ...Object.keys(ACTS)]],
          ].map(async ([form, names]) => {
            const page = await duels(),
              { missing, moves } = (await page.evaluate(`(${playAll})(["${form}"], ["${form}"], ${JSON.stringify(names)})`))[form];
            assert.deepEqual(page.pageErrors, []);
            assert.deepEqual(missing, [], 'it can learn them all');
            for (const [name, { ended, state, left, poses, now, then, told }] of Object.entries(moves)) {
              assert.ok(ended, `${name} ends`);
              for (const after of [state, ...left]) assert.deepEqual(after, CLEAN, `${name} leaves it as it was`);
              assert.ok(
                poses.some((pose) => SHEET.includes(pose)),
                `${name}: ${poses}`,
              );
              assert.deepEqual(now, then, `${name} keeps its type, category, power and cooldown`);
              assert.deepEqual(told, now, `the pool tells what ${name} is`);
            }
          }),
        ),
      ),

      t.test('its rushes hit as hard as before, and do the same', async () => {
        const compared = await (await duels()).evaluate(`(${compareLooks})("lugia", ${JSON.stringify(RUSHES)})`);
        for (const [name, throws] of Object.entries(compared))
          for (const [{ damage, gained, ...effects }, { damage: ownDamage, gained: ownGained, ...ownEffects }] of throws) {
            assert.ok(damage > 0 && Math.abs(damage - ownDamage) <= Math.max(4, damage * 0.03), `${name}: ${ownDamage} of ${damage}`);
            assert.ok(Math.abs(gained - ownGained) <= 4, `${name}: its own HP ${ownGained}, not ${gained}`);
            assert.deepEqual(ownEffects, effects, name);
          }
      }),

      t.test('Recover heals as much as before', async () => {
        const { Recover } = await (await duels()).evaluate(`(${compareLooks})("lugia", ["Recover"])`);
        for (const [{ gained, ...effects }, { gained: ownGained, ...ownEffects }] of Recover) {
          assert.ok(gained > 0 && gained === ownGained, `${ownGained}, not ${gained}`);
          assert.deepEqual(ownEffects, effects);
        }
      }),

      t.test('Shadow Storm whirls up every foe it runs into, and puts them down again', async () => {
        const shots = [['slowbro', 60, 20], ['ribombee', 180, 20], ['wailord', 240, 300]], page = await duels(); // prettier-ignore
        const results = await page.evaluate(`(${stormInPage})(${JSON.stringify(shots)})`);
        assert.deepEqual(page.pageErrors, []);
        results.forEach(({ ended, damage, beside, highest, isDown, isWide, held }, n) => {
          const what = `${shots[n]}: ${JSON.stringify(results[n])}`;
          assert.ok(ended && damage > 0 && highest > 15 && isDown, what);
          assert.equal(beside > 0, shots[n][2] < 100, what);
          assert.deepEqual([isWide, held], [false, null], what);
        });
      }),

      t.test('Shadow Blast strikes near and far, all round, small and giant, and comes back down', async () => {
        const shots = [60, 180, 280].flatMap((apart) => [0, 0.5, 1, 1.5].map((turn) => [apart > 200 ? 'wailord' : apart > 100 ? 'ribombee' : 'slowbro', turn % 1 ? Math.min(apart, 180) : apart, turn * Math.PI])); // prettier-ignore
        const page = await duels(),
          results = await page.evaluate(`(${blastInPage})(${JSON.stringify(shots)})`);
        assert.deepEqual(page.pageErrors, []);
        results.forEach(({ ended, damage, isCritical, climbed, back, scripted, isWide, poses }, n) => {
          const what = `${shots[n]}: ${JSON.stringify(results[n])}`;
          assert.ok(ended && damage > 0, what);
          assert.deepEqual(isCritical, [true], what);
          assert.ok(climbed > 10 && back < 3, what); // (it sways a little as it hovers)
          assert.deepEqual([scripted, isWide], [false, false], what);
          assert.ok(poses.includes('FrontBeat') && poses.includes('WingsBurst'), what);
        });
      }),
    ]);
  } finally {
    server.stop();
    await chrome.close();
  }
});
