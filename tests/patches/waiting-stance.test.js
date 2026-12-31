// How a Pokémon waits to be struck in Counter and Mirror Coat (engine patch 124-waiting-stance): every pose named for it is in its sheet; and in
// the engine, in headless Chrome: each waits in its own guard, in the same one for both moves, its edge shining silver on and off, until it
// is struck and strikes back; broken off, nothing of it is left.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { launchChrome } = require('../browser/chrome');
const { setUpDuels, CLEAN } = require('../browser/duels');
const { startTestServer } = require('../browser/test-server');

const repoFile = (...parts) => path.join(__dirname, '../..', ...parts);
const readJson = (file) => JSON.parse(fs.readFileSync(repoFile(file), 'utf8'));
const source = fs.readFileSync(repoFile('engine/patches/124-waiting-stance/prelude.js'), 'utf8');
const { own, stances } = new Function(`${source}\nreturn { own: PB_WS_OWN, stances: PB_WS_STANCES };`)();

test('every guard is a pose of its sheet', () => {
  const table = { ...readJson('public/adventure/anims.json'), ...readJson('public/assets/sprites/anims.json') };
  const sheets = [...Object.entries(own).map(([number, stance]) => [`${number}s`, stance]), ...Object.entries(stances)];
  for (const [dex, [pose, first, last = first]] of sheets) {
    const { anims } = table[dex];
    assert.ok(anims[pose], `${dex} has no ${pose}`);
    const { durations } = anims[anims[pose].copyOf || pose];
    assert.ok(first <= last && last < durations.length, `${dex}: frame ${last} of ${pose}`);
  }
});

// Runs inside the page (sent as source text): `species` waits with the move `id`; struck by a tackle after 60 ticks (by none: broken off then).
function waitInPage(species, id, isStruck) {
  const set = window.duel(species, id), { b, user, foe, moves } = set, rims = new Set(), poses = new Set(); // prettier-ignore
  const { afterimage } = user;
  let lit = 0;
  user.afterimage = function (rgb, life, how) {
    if (how?.rim) (rims.add(rgb.join()), lit++);
    return afterimage.call(this, rgb, life, how);
  };
  Object.assign(user, { x: foe.x - 60, y: foe.y, maxHp: 1e5, hp: 1e5 });
  Object.assign(foe, { maxHp: 1e5, hp: 1e5 });
  window.start(b, user, foe, moves[0]);
  for (let i = 0; i < 60; i++) {
    b.step();
    if (i) poses.add(`${user.anim} ${user.freezeFrame}`);
  }
  const wait = { isWaiting: !!user.rkStance, poses: [...poses], rims: [...rims], lit: lit / 4 };
  if (isStruck)
    window.start(b, foe, user, window.engine.moveObj(window.poolOf('machamp').find(({ cat, power }) => cat === 'phys' && power > 50).id));
  else b.abort(user);
  let ticks = 0;
  while ((user.action || foe.action) && ticks++ < 500) b.step();
  for (let i = 0; i < 30; i++) b.step();
  const state = { alpha: user.alpha ?? 1, sink: user.sink || 0, freezeFrame: user.freezeFrame ?? null, hidden: !!(user.underground || user.ghost), melee: !!user.melee, tilt: user.tilt || 0 }; // prettier-ignore
  return { ...wait, ended: !user.action, state, returned: 1e5 - foe.hp, hurt: 1e5 - user.hp };
}

test('it waits in its guard, silver, and strikes back', { timeout: 300000 }, async () => {
  const server = await startTestServer(), chrome = await launchChrome(); // prettier-ignore
  try {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    await page.evaluate(`(${setUpDuels})(["squirtle", "wobbuffet", "machamp", "graveler", "weavile", "milotic"], ["slowbro"])`);
    const wait = (...args) => page.evaluate(`(${waitInPage})(...${JSON.stringify(args)})`);

    const GUARDS = {
      squirtle: ['Withdraw 0'],
      wobbuffet: ['Double 0'],
      machamp: ['GuardArms 0'],
      graveler: ['Attack 0'],
      weavile: ['Charge null'], // (its claws are crossed in that already)
    };
    for (const [species, poses] of Object.entries(GUARDS)) {
      const id = await page.evaluate(`window.poolOf("${species}").find(({ name }) => name === 'Counter').id`);
      const struck = await wait(species, id, true);
      assert.deepEqual([struck.isWaiting, struck.poses, struck.rims], [true, poses, ['226,234,246']], species);
      assert.ok(struck.lit > 20 && struck.lit < 55, `${species}: its edge shines on and off, ${struck.lit} of 60 ticks`);
      assert.ok(struck.hurt > 0 && struck.returned > 0, `${species} is struck (${struck.hurt}) and strikes back (${struck.returned})`);
      assert.deepEqual([struck.ended, struck.state], [true, CLEAN], `${species} is left as it was`);
      const broken = await wait(species, id, false);
      assert.deepEqual([broken.ended, broken.state, broken.returned], [true, CLEAN, 0], `${species}, broken off`);
    }
    const [counter, coat] = [await wait('wobbuffet', 'wobbuffet:Counter', false), await wait('wobbuffet', 'wobbuffet:Mirror Coat', false)];
    assert.deepEqual(
      [coat.poses, coat.rims, coat.lit],
      [counter.poses, counter.rims, counter.lit],
      'the foe cannot tell the two moves apart',
    );
    // nor in the 2.5D view, which would draw a cross for the one and a mirror for the other
    const flat = await page.evaluate(
      `window.poolOf("wobbuffet").filter(({ name }) => ['Counter', 'Mirror Coat'].includes(name)).map(({ id }) => window.engine.moveObj(id).drawnFlat)`,
    );
    assert.deepEqual(flat, [true, true]);
    assert.deepEqual(page.pageErrors, []);
  } finally {
    server.stop();
    await chrome.close();
  }
});
